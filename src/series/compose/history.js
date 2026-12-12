// The source provides every historical shape. A missing geometry frame has an empty map.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  function project(series, w, h, extent) {
    if (extent) {
      const [west, south, east, north] = extent;
      const span = east - west + (east < west ? 360 : 0);
      const scale = Math.min((0.88 * w) / span, (0.84 * h) / (north - south));
      return ([lon, lat]) => [
        w / 2 + (lon + (lon < west ? 360 : 0) - west - span / 2) * scale,
        h / 2 + ((north + south) / 2 - lat) * scale,
      ];
    }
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
  function lineStyle(status, route) {
    if (status === "disputed")
      return 'stroke="#972f23" stroke-width="7" stroke-dasharray="16 6 4 6"';
    if (status === "reconstruction")
      return 'stroke="#31598a" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 10"';
    return (
      'stroke="currentColor" stroke-width="5"' +
      (route
        ? ' stroke-dasharray="13 7"'
        : status === "approximate"
          ? ' stroke-dasharray="12 7"'
          : "")
    );
  }
  function journey(frames, index, w, h, extent) {
    const points = frames.map((f) =>
      f.status === "unavailable" ? undefined : f.point,
    );
    const xy = project([points.filter(Boolean)], w, h, extent);
    let segments = "",
      marks = "";
    let last;
    for (let i = 0; i <= index; i++) {
      if (!points[i]) {
        // A gap breaks the line even on a later, documented frame.
        last = undefined;
        continue;
      }
      const [x, y] = xy(points[i]);
      const status = frames[i].status;
      if (last) {
        segments += `<path data-segment="${i}" data-status="${status}" d="M${last}L${x} ${y}" fill="none" ${lineStyle(status, true)}/>`;
      }
      const fill =
        status === "disputed"
          ? "#972f23"
          : status === "reconstruction"
            ? "#31598a"
            : "var(--land)";
      marks += `<circle cx="${x}" cy="${y}" r="${i === index ? 12 : 7}" fill="${fill}" stroke="currentColor" stroke-width="3"/>`;
      last = x + " " + y;
    }
    return segments + marks;
  }
  function scene(data, index, w, h, esc) {
    const f = data.frames[index];
    if (data.kind === "family") return family(data, f, w, h, esc);
    const territory = data.kind === "territory";
    if (f.status === "unavailable" || !(territory ? f.outline : f.point)) {
      const subject = territory ? "outline" : "location";
      return `<text data-history-gap="" x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="${Math.min(w / 19, h / 8)}">Historical ${subject} unavailable</text>`;
    }
    if (!territory)
      return journey(data.frames, index, w, h, data.comparison?.extent);
    const xy = project(
      data.frames.map((frame) => frame.outline ?? []),
      w,
      h,
      data.comparison?.extent,
    );
    return `<path data-boundary d="${boundary(f, xy)}" fill="var(--land)" ${lineStyle(f.status, false)}/>`;
  }
  const boundary = (f, xy) =>
    "M" + f.outline.map((p) => xy(p).join(" ")).join("L") + "Z";
  function comparison(d, i, w, h, esc) {
    const { extent, reducedMotion } = d.comparison;
    const mode = reducedMotion ? "split" : d.comparison.mode;
    const split = mode === "split",
      stack = split && w < h;
    const first = d.frames[0],
      current = d.frames[i];
    const gap = Math.min(w, h) * 0.035;
    const width = split && !stack ? (w - gap) / 2 : w;
    const height = stack ? (h - gap) / 2 : h;
    const size = Math.min(width / 10, height / 5, w > 1000 ? 56 : 42);
    const top = size * 1.25;
    function pane(index, role) {
      const year = d.frames[index].year;
      const paper = role === "before" ? "#ffffff70" : "#ffffff36";
      const origin = role === "before";
      const dx = origin ? 0 : w - width,
        dy = origin ? 0 : h - height;
      const title = split
        ? year
        : i === 0
          ? "Baseline · " + year
          : first.year + "  →  " + current.year;
      const header =
        split || !origin
          ? `<rect width="${width}" height="${height}" rx="12" fill="${paper}"/><text x="${width / 2}" y="${size}" font-size="${size}" text-anchor="middle" font-weight="800">${title}</text>`
          : "";
      const render =
        origin &&
        !split &&
        (current.status === "unavailable" || first.status === "unavailable")
          ? ""
          : scene(d, index, width, height - top, esc);
      const opacity = !split && origin ? (i ? 0.52 : 0) : 1;
      return `<g data-${role}="" transform="translate(${dx} ${dy})">${header}<g transform="translate(0 ${top})" opacity="${opacity}">${render}</g></g>`;
    }
    let difference = "";
    if (mode === "highlight" && current.outline && first.outline) {
      const xy = project([], width, height - top, extent);
      difference = `<path data-change="" transform="translate(0 ${top})" d="${boundary(first, xy)}${boundary(current, xy)}" fill-rule="evenodd" fill="#f18436" opacity=".76"/>`;
    }
    const source = (f) =>
      esc(
        [
          f.year,
          f.status.toUpperCase(),
          f.from === undefined ? "" : f.from + "–" + f.to,
          f.sourceId + " / " + f.excerptId,
        ]
          .filter(Boolean)
          .join(" · "),
      );
    const note = current.annotation ?? current.label;
    const badge =
      d.kind === "journey"
        ? "Illustrative route"
        : mode === "highlight"
          ? "Change"
          : "";
    return `<article data-history-frame="${i}" data-comparison="${mode}" data-extent="${extent.join(",")}" hidden>
      <h3 data-annotation="" style="font-size:.64em;overflow-wrap:anywhere">${badge ? badge + " · " : ""}${esc(note)}</h3>
      <svg role="img" aria-label="${esc(current.label).replace(/"/g, "&quot;")}" viewBox="0 0 ${w} ${h}">
        ${pane(i, "current")}${difference}${pane(0, "before")}
      </svg>
      <footer style="font-size:${w > 1000 ? 0.63 : 0.48}em;line-height:1.24"><div data-origin="">${i === 0 ? "Opening record" : source(first)}</div><div data-source="">${source(current)}</div></footer>
    </article>`;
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
          .map((f, i) =>
            d.comparison
              ? comparison(d, i, w, ht, h.esc)
              : '<article data-history-frame="' +
                i +
                '" hidden><h3>' +
                f.year +
                " · " +
                h.esc(f.label) +
                '</h3><svg role="img" aria-label="' +
                h.esc(f.label).replace(/"/g, "&quot;") +
                '" viewBox="0 0 ' +
                w +
                " " +
                ht +
                '">' +
                scene(d, i, w, ht, h.esc) +
                "</svg><footer>" +
                h.esc(
                  f.status.toUpperCase() +
                    (d.kind === "journey" && f.status !== "unavailable"
                      ? " · illustrative route"
                      : "") +
                    (f.from !== undefined && f.to !== undefined
                      ? " · " + f.from + "–" + f.to
                      : ""),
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
      if (e.history.comparison) {
        // Reserve the tallest wrapped heading and citation for every date.
        // Otherwise a longer source line can shrink the map between cues.
        for (const el of els) {
          el.hidden = false;
          el.style.gridArea = "2 / 1";
        }
        for (const selector of ["h3", "footer"]) {
          const rows = els.map((el) => el.querySelector(selector));
          const tallest = Math.max(...rows.map((row) => row.offsetHeight));
          if (tallest)
            for (const row of rows) row.style.minHeight = tallest + "px";
        }
        for (const el of els) el.hidden = true;
      }
      return (t) => {
        let index = 0;
        times.forEach((v, i) => {
          if (t >= v) index = i;
        });
        if (e.history.comparison?.reducedMotion) index = els.length - 1;
        els.forEach((el, i) => (el.hidden = i !== index));
      };
    },
  };
})();
