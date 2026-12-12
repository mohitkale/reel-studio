// Reuse the projected and wrapped paths from geo-map. All animation is sampled
// from scene time so the same frame can be rendered in any order.
(function () {
  function shape(after, name, attributes) {
    const el = after.ownerDocument.createElementNS(
      "http://www.w3.org/2000/svg",
      name,
    );
    for (const [key, value] of Object.entries(attributes))
      el.setAttribute(key, value);
    after.after(el);
    return el;
  }
  function trace(path) {
    path.setAttribute("pathLength", "1");
    path.setAttribute("stroke-dasharray", "1 1");
    return (progress) => {
      path.setAttribute("data-progress", progress);
      path.setAttribute("stroke-dashoffset", 1 - progress);
      path.style.visibility = progress ? "visible" : "hidden";
    };
  }
  function routeLeg(path, arrows) {
    const ink = path.getAttribute("stroke");
    const reveal = trace(path);
    const marker = shape(path, "circle", {
      "data-traveller": path.dataset.leg,
      fill: ink,
      r: 9,
      stroke: "white",
      "stroke-width": 3,
    });
    const arrow =
      arrows &&
      shape(path, "path", {
        "data-arrow": path.dataset.leg,
        fill: ink,
        d: "M10 0L-8 -8L-4 0L-8 8Z",
        stroke: "white",
        "stroke-width": 1.5,
      });
    return (progress) => {
      // Each rendered copy is a straight M x y L x y segment. Read it after
      // the camera updates so the route never takes a second projection.
      const [x, y, endX, endY] = path
        .getAttribute("d")
        .slice(1)
        .split(/[L ]/)
        .map(Number);
      const dx = endX - x,
        dy = endY - y;
      const length = Math.hypot(dx, dy);
      reveal(progress);
      marker.setAttribute("cx", x + progress * dx);
      marker.setAttribute("cy", y + progress * dy);
      marker.style.visibility =
        length && progress > 0 && progress < 1 ? "visible" : "hidden";
      if (arrow) {
        arrow.style.visibility =
          length > 56 && progress >= 0.55 ? "visible" : "hidden";
        arrow.setAttribute(
          "transform",
          `translate(${x + 0.55 * dx} ${y + 0.55 * dy}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`,
        );
      }
    };
  }

  window.seriesGeoRoute = (node, map, c) => {
    const svg = node.querySelector('svg[aria-label="Offline atlas"]');
    const { legs, arrows, borders } = map.journey;
    const progress = (t, start, duration) =>
      map.reducedMotion ? 1 : Math.min(1, Math.max(0, (t - start) / duration));
    let ready = c.tIn;
    const moves = legs.map((cue, i) => {
      const start = Math.max(ready, c.T(cue.at, ready));
      const end = start + cue.dur;
      ready = end + (cue.hold ?? 0);
      const copies = [...svg.querySelectorAll(`[data-leg="${i + 1}"]`)].map(
        (path) => routeLeg(path, arrows),
      );
      return {
        end,
        draw(t) {
          const distance = progress(t, start, cue.dur);
          for (const copy of copies) copy(distance);
        },
      };
    });
    const ink =
      svg.querySelector("[data-leg]")?.getAttribute("stroke") ?? "#ca4a29";
    const outlines = (borders ?? []).map((cue) => {
      const start = c.T(cue.at, c.tIn);
      const region = svg.querySelector(`[data-region="${cue.region}"]`);
      if (!region) return () => {};
      // Start each island and interior ring separately, with no connecting
      // strokes. Keep the paths inside the same camera group as the region.
      const rings = region
        .getAttribute("d")
        .split("M")
        .slice(1)
        .map((ring) =>
          trace(
            shape(region, "path", {
              "data-border": cue.region,
              d: "M" + ring,
              fill: "none",
              stroke: ink,
              "stroke-width": 4,
              "stroke-linejoin": "round",
              "vector-effect": "non-scaling-stroke",
            }),
          ),
        );
      return (t) => {
        const fraction = progress(t, start, cue.dur);
        for (const draw of rings) draw(fraction);
      };
    });
    return {
      active: (t) =>
        map.reducedMotion
          ? moves.length
          : moves.filter((leg) => t >= leg.end).length,
      draw(t) {
        for (const leg of moves) leg.draw(t);
        for (const border of outlines) border(t);
      },
    };
  };
})();
