// The source provides every historical shape. A missing geometry frame has an empty map.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  function project(series, w, h) {
    const points = series.flat();
    if (!points.length) return () => [w / 2, h / 2];
    const origin = points[0][0],
      lon = (x) => x + 360 * Math.round((origin - x) / 360),
      xs = points.map((p) => lon(p[0])),
      ys = points.map((p) => p[1]);
    const bounds = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    const scale = Math.min(
      (w * 0.83) / Math.max(0.1, bounds[1] - bounds[0]),
      (h * 0.77) / Math.max(0.1, bounds[3] - bounds[2]),
    );
    return (p) => [
      w / 2 + (lon(p[0]) - (bounds[0] + bounds[1]) / 2) * scale,
      h / 2 + ((bounds[2] + bounds[3]) / 2 - p[1]) * scale,
    ];
  }
  function family(data, f, w, h, esc) {
    const gen = new Map(),
      nodes = new Map(data.people.map((p) => [p.id, p]));
    function level(p) {
      if (!gen.has(p.id))
        gen.set(
          p.id,
          p.parents.length
            ? 1 + Math.max(...p.parents.map((id) => level(nodes.get(id))))
            : 0,
        );
      return gen.get(p.id);
    }
    const ranks = [];
    data.people.forEach((p) => (ranks[level(p)] ??= []).push(p));
    const pos = new Map(),
      size = Math.min(w / 13, h / (ranks.length * 3), 44);
    ranks.forEach((row, i) =>
      row.forEach((p, j) =>
        pos.set(p.id, [
          ((j + 0.5) * w) / row.length,
          ((i + 0.5) * h) / ranks.length,
        ]),
      ),
    );
    let links = "",
      labels = "";
    for (const p of data.people) {
      if (p.born > f.year) continue;
      const [x, y] = pos.get(p.id),
        col = w / ranks[level(p)].length;
      for (const id of p.parents) {
        const [a, b] = pos.get(id);
        links +=
          '<path d="M' +
          a +
          " " +
          b +
          "L" +
          x +
          " " +
          y +
          '" stroke="currentColor" stroke-width="3"/>';
      }
      const nameSize = Math.min(
        size,
        (col * 1.45) / Math.max(3, Array.from(p.name).length),
      );
      labels +=
        '<g><rect x="' +
        (x - col * 0.46) +
        '" y="' +
        (y - size * 1.02) +
        '" rx="8" width="' +
        col * 0.92 +
        '" height="' +
        size * 2.1 +
        '" fill="var(--paper)" stroke="currentColor" stroke-width="2"/><text x="' +
        x +
        '" y="' +
        y +
        '" font-size="' +
        nameSize +
        '" text-anchor="middle">' +
        esc(p.name) +
        '</text><text x="' +
        x +
        '" y="' +
        (y + size * 0.75) +
        '" font-size="' +
        size * 0.6 +
        '" text-anchor="middle">' +
        p.born +
        (p.died !== undefined && p.died <= f.year ? " – " + p.died : "") +
        "</text></g>";
    }
    return links + labels;
  }
  function scene(data, index, w, h, esc) {
    const f = data.frames[index];
    if (data.kind === "family") return family(data, f, w, h, esc);
    if (data.kind === "territory" && !f.outline)
      return (
        '<text x="50%" y="50%" text-anchor="middle" font-size="' +
        Math.min(w / 19, h / 8) +
        '">Historical outline unavailable</text>'
      );
    const coords =
      data.kind === "territory"
        ? data.frames.map((x) => x.outline ?? [])
        : [data.frames.map((x) => x.point)];
    const xy = project(coords, w, h);
    const pts = (
      data.kind === "territory"
        ? f.outline
        : data.frames.slice(0, index + 1).map((x) => x.point)
    ).map(xy);
    const d = "M" + pts.map((p) => p.join(" ")).join("L");
    if (data.kind === "territory")
      return (
        '<path data-boundary d="' +
        d +
        'Z" fill="var(--land)" stroke="currentColor" stroke-width="5" ' +
        (f.status === "documented" ? "" : 'stroke-dasharray="12 7"') +
        "/>"
      );
    return (
      '<path d="' +
      d +
      '" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="13 7"/>' +
      pts
        .map(
          ([x, y], i) =>
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="' +
            (i === index ? 12 : 7) +
            '" fill="var(--land)" stroke="currentColor" stroke-width="3"/>',
        )
        .join("")
    );
  }
  ext["historical-panel"] = {
    css: (p) =>
      `.${p}-history{box-sizing:border-box;--paper:#f3e9d2;--land:#c69d65;display:grid;grid-template-rows:auto minmax(0,1fr);background:var(--paper);color:#473c30;font:600 var(--hs)/1.12 "DM Sans",sans-serif;overflow:hidden;padding:.46em .55em}.${p}-history[data-style="editorial"]{--paper:#e7efeb;--land:#55a899;color:#193b4a}.${p}-history h2{margin:0;font-size:1em}.${p}-history article{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0}.${p}-history article[hidden]{display:none}.${p}-history h3{font-size:.85em;margin:.35em 0 .15em}.${p}-history svg{width:100%;height:100%;fill:currentColor;background:#ffffff38;border-block:2px solid currentColor}.${p}-history footer{font-size:.59em;margin-top:.45em;overflow-wrap:anywhere}`,
    markup: (e, p, h) => {
      const d = e.history,
        size = Math.min(e.w / 13, e.h / 9, 68),
        w = e.w - size * 1.1,
        ht = e.h - size * 3.8;
      return (
        '<section class="' +
        p +
        '-history" data-style="' +
        (d.style || "vintage") +
        '" style="width:' +
        e.w +
        "px;height:" +
        e.h +
        "px;--hs:" +
        size +
        'px"><h2>' +
        h.esc(d.title) +
        "</h2>" +
        d.frames
          .map(
            (f, i) =>
              '<article data-history-frame="' +
              i +
              '" hidden><h3>' +
              f.year +
              " · " +
              h.esc(f.label) +
              '</h3><svg role="img" aria-label="' +
              h.esc(f.label) +
              '" viewBox="0 0 ' +
              w +
              " " +
              ht +
              '">' +
              scene(d, i, w, ht, h.esc) +
              "</svg><footer>" +
              h.esc(
                f.status.toUpperCase() +
                  (d.kind === "journey" ? " · illustrative route" : "") +
                  ("from" in f ? " · " + f.from + "–" + f.to : ""),
              ) +
              "<br>Source · " +
              h.esc(f.sourceId + " / " + f.excerptId) +
              "</footer></article>",
          )
          .join("") +
        "</section>"
      );
    },
    setup: (node, e, c) => {
      const els = [...node.querySelectorAll("[data-history-frame]")],
        times = e.history.frames.map((f) => c.tIn + f.at * (c.DUR - c.tIn));
      return (t) => {
        let index = 0;
        times.forEach((v, i) => {
          if (t >= v) index = i;
        });
        els.forEach((el, i) => (el.hidden = i !== index));
      };
    },
  };
})();
