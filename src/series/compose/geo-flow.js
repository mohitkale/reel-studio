// An illustrative connection between stops. The playback clock describes
// the drawing, not an observed travel speed or a navigable path.
(function () {
  const near = (x, center) => x + 360 * Math.round((center - x) / 360);
  function svg(parent, name, attributes) {
    const el = parent.ownerDocument.createElementNS(
      "http://www.w3.org/2000/svg",
      name,
    );
    for (const [key, value] of Object.entries(attributes))
      el.setAttribute(key, value);
    parent.append(el);
    return el;
  }

  function connection(layer, map, link, index, max, id) {
    const from = map.stops[link.from],
      to = map.stops[link.to];
    const width = 3 + (13 * link.amount) / max;
    const [outbound, inbound, edge] =
      map.style === "dark" || map.style === "physical"
        ? ["#ffda67", "#73fcf1", "#112238"]
        : ["#8f1952", "#005c86", "#fffdf3"];
    const ink = link.from < link.to ? outbound : inbound;
    const group = svg(layer, "g", { id });
    const outline = svg(group, "path", {
      stroke: edge,
      "stroke-width": width + 3,
      fill: "none",
    });
    const track = svg(group, "path", {
      "data-flow": index,
      "data-amount": link.amount,
      "aria-label":
        from.label +
        " → " +
        to.label +
        " · " +
        link.amount +
        " " +
        map.flow.unit,
      stroke: ink,
      "stroke-width": width,
      "stroke-linecap": "round",
      fill: "none",
    });
    const arrow = svg(group, "path", {
      "data-flow-arrow": index,
      d: "M14 0L-11 -12L-6 0L-11 12Z",
      fill: ink,
      stroke: edge,
      "stroke-width": 2,
    });
    // Only the parts inside this map's SVG viewport are visible.
    const west = svg(layer, "use", { href: "#" + id });
    const east = svg(layer, "use", { href: "#" + id });
    const [a, b] = from.point,
      [x, y] = to.point;
    const span = near(x, a) - a;
    return (v, p) => {
      const lon = near(a + span / 2, v.lon) - span / 2;
      const [x0, y0] = v.xy(lon, b),
        [x1, y1] = v.xy(lon + span, y);
      const dx = x1 - x0,
        dy = y1 - y0;
      const length = Math.hypot(dx, dy);
      // Bend left relative to the direction of travel. Reverse flows then
      // separate naturally, with the same offset on either side of the line.
      const bend = Math.min(
        0.36,
        (0.24 * Math.min(v.w, v.h)) / Math.max(1, length),
      );
      const cx = (x0 + x1) / 2 + dy * bend,
        cy = (y0 + y1) / 2 - dx * bend;
      const at = (t) => [
        x0 + t * dx + 2 * t * (1 - t) * dy * bend,
        y0 + t * dy - 2 * t * (1 - t) * dx * bend,
      ];
      // Split the quadratic at p. The arrow stops short of the destination
      // pin so both direction and endpoint remain visible on a held frame.
      const control = [x0 + p * (cx - x0), y0 + p * (cy - y0)];
      const d = `M${x0} ${y0} Q${control.join(" ")} ${at(p).join(" ")}`;
      outline.setAttribute("d", d);
      track.setAttribute("d", d);
      track.dataset.progress = p;
      group.style.visibility = length && p ? "visible" : "hidden";
      const t = Math.min(p, 0.64);
      const slope = 2 * (1 - 2 * t) * bend;
      const angle =
        (Math.atan2(dy - dx * slope, dx + dy * slope) * 180) / Math.PI;
      arrow.setAttribute(
        "transform",
        `translate(${at(t).join(" ")}) rotate(${angle})`,
      );
      arrow.style.display = length * t > 22 ? "" : "none";
      west.setAttribute("x", -360 * v.scale);
      east.setAttribute("x", 360 * v.scale);
    };
  }

  window.seriesGeoFlow = (node, map, c) => {
    const layer = node.querySelector("[data-flows]");
    const key = node.querySelector("[data-flow-key]");
    const { kind, unit, at, dur, links } = map.flow;
    const start = Math.max(c.tIn, c.T(at, c.tIn));
    const max = Math.max(...links.map((l) => l.amount));
    const routes = links.map((link, i) =>
      connection(
        layer,
        map,
        link,
        i,
        max,
        (node.id || c.p || "geo") + "-flow-" + i,
      ),
    );
    const seconds = (t) => Number(t.toFixed(3)) + "s";
    const clock = map.reducedMotion
      ? "held"
      : seconds(start) +
        "–" +
        seconds(start + dur) +
        " · 1 pass/" +
        seconds(dur);
    const heading = node.ownerDocument.createElement("strong");
    heading.textContent = "Illustrative " + kind + " · " + unit;
    key.append(heading, " · " + clock, node.ownerDocument.createElement("br"));
    key.append(
      "Width · " +
        links
          .map(
            ({ from, to, amount }) => from + 1 + "→" + (to + 1) + " " + amount,
          )
          .join(" · "),
    );
    return (v, t) => {
      const p = map.reducedMotion
        ? 1
        : Math.max(0, Math.min(1, (t - start) / dur));
      for (const route of routes) route(v, p);
    };
  };
})();
