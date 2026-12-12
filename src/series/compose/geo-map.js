// Each map has its own viewport. Longitudes are unwrapped relative to the previous point
// before clipping, so a short Pacific crossing never draws a line across the Atlantic.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const near = (lon, ref) => lon + 360 * Math.round((ref - lon) / 360);
  const ordinate = (lat, proj) => {
    if (proj === "equirectangular") return lat;
    const rad = (Math.max(-85.05113, Math.min(85.05113, lat)) * Math.PI) / 180;
    return (Math.log(Math.tan(Math.PI / 4 + rad / 2)) * 180) / Math.PI;
  };
  function mapFrame(map, w, h, regions) {
    if (map.fit !== "route" && map.fit !== "auto") return map;
    const xs = [];
    let south = Infinity,
      north = -Infinity;
    function include(lon, lat) {
      xs.push(lon);
      const y = ordinate(lat, map.projection);
      south = Math.min(south, y);
      north = Math.max(north, y);
    }
    for (const { point } of map.stops) include(...point);
    if (map.fit === "auto")
      for (const id of new Set(map.regions))
        for (const ring of regions[id][1])
          for (let i = 0; i < ring.length; i += 2)
            include(ring[i] / 1000, ring[i + 1] / 1000);
    if (!xs.length) return map;

    // Cutting at the largest empty arc keeps Pacific islands together.
    xs.sort((a, b) => a - b);
    let west = xs[0],
      gap = 360 - (xs[xs.length - 1] - west);
    for (let i = 1; i < xs.length; i++) {
      const distance = xs[i] - xs[i - 1];
      if (distance > gap) {
        gap = distance;
        west = xs[i];
      }
    }
    const span = 360 - gap,
      mid = (south + north) / 2;
    const lat =
      map.projection === "equirectangular"
        ? mid
        : (Math.atan(Math.sinh((mid * Math.PI) / 180)) * 180) / Math.PI;
    // Reserve 10% on each edge. Only this computed view may fit below
    // world width, e.g. to show both Mercator limits on a wide screen.
    const zoom = Math.min(
      48,
      span ? (360 * 0.8) / span : Infinity,
      north > south ? (360 * 0.8 * h) / (w * (north - south)) : Infinity,
    );
    return {
      center: [near(west + span / 2, 0), lat],
      zoom,
      projection: map.projection,
    };
  }
  function canvas(map, w, h) {
    const [lon, lat] = map.center,
      scale = (w * map.zoom) / 360,
      mid = ordinate(lat, map.projection);
    const xy = (x, y) => [
      w / 2 + (x - lon) * scale,
      h / 2 + (mid - ordinate(y, map.projection)) * scale,
    ];
    return { xy, lon, scale, w, h };
  }
  const pos = (point) => point.map((n) => n.toFixed(2)).join(" ");
  function ringsPath(rings, view) {
    const paths = [];
    for (const ring of rings) {
      let ref = view.lon;
      const points = [];
      for (let i = 0; i < ring.length; i += 2) {
        ref = near(ring[i] / 1000, ref);
        points.push(view.xy(ref, ring[i + 1] / 1000));
      }
      const xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]);
      if (Math.max(...ys) < 0 || Math.min(...ys) > view.h) continue;
      for (const wrap of [-1, 0, 1]) {
        const shift = wrap * 360 * view.scale;
        if (Math.max(...xs) + shift < 0 || Math.min(...xs) + shift > view.w)
          continue;
        paths.push(
          "M" + points.map(([x, y]) => pos([x + shift, y])).join("L") + "Z",
        );
      }
    }
    return paths.join("");
  }
  function intersects(a, b) {
    return (
      a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
    );
  }
  function labelBox(x, y, w, h, text, size, boxes) {
    const width = Math.max(
        size * 1.7,
        Array.from(text).length * size * 0.67 + size * 0.6,
      ),
      height = size * 1.5;
    for (const [dx, dy] of [
      [9, -height - 4],
      [9, 5],
      [-width - 9, -height - 4],
      [-width - 9, 5],
    ]) {
      const box = { x: x + dx, y: y + dy, w: width, h: height };
      if (
        box.x >= 0 &&
        box.y >= 0 &&
        box.x + width <= w &&
        box.y + height <= h &&
        !boxes.some((b) => intersects(b, box))
      ) {
        boxes.push(box);
        return box;
      }
    }
  }
  // Map ink and paper stay paired even when the episode changes brands.
  const palettes = {
    political: {
      paper: "#fcfaf1",
      ink: "#122c4b",
      water: "#b9dff3",
      shore: "#556a80",
      land: ["#fee1af", "#bfd7ae", "#e7cbea", "#e8df9b"],
      focus: "#fe9168",
      line: "#923346",
      pin: "#bc243e",
    },
    physical: {
      paper: "#103d3e",
      ink: "#fff4d3",
      water: "#287587",
      shore: "#194f42",
      land: ["#abd087"],
      focus: "#efd680",
      line: "#fff8bd",
      pin: "#e14422",
    },
    vintage: {
      paper: "#f5e7bf",
      ink: "#422a20",
      water: "#dad2ad",
      shore: "#7d583b",
      land: ["#f3d79a"],
      focus: "#d48754",
      line: "#8d321f",
      pin: "#8d321f",
    },
    dark: {
      paper: "#0c172b",
      ink: "#ecfbff",
      water: "#102440",
      shore: "#6a95af",
      land: ["#234869"],
      focus: "#21bfaf",
      line: "#ffd376",
      pin: "#ee7740",
    },
  };
  function mapDecoration(style, theme, p, w, h) {
    if (!theme) return "";
    const pitch = Math.round(Math.min(w, h) / 7);
    const grid =
      style === "vintage"
        ? '<path d="M0 0l6 6 M6 0L0 6" stroke-width="1.5"/>'
        : '<path d="M0 ' +
          pitch +
          "V0H" +
          pitch +
          '" fill="none" stroke-width="1.5"/>';
    const rose =
      style !== "vintage"
        ? ""
        : `<g transform="translate(${w - 58} 61)" fill="${theme.ink}" stroke="${theme.ink}" opacity=".75"><circle r="29" fill="none"/><path d="M-34 0H34M0-42L-9 12L0 4L9 12Z"/><path d="M0 35V-30L7 10L0 3" fill="${theme.paper}"/></g>`;
    return `<defs><pattern id="${p}-grid" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse" stroke="${theme.ink}">${grid}</pattern></defs><rect width="100%" height="100%" opacity=".16" fill="url(#${p}-grid)"/>${rose}`;
  }
  function landPaths(v, zoom, fill, theme, relief = false) {
    return Object.entries(window.ATLAS_REGIONS)
      .map(([id, levels]) => {
        const path = ringsPath(levels[zoom >= 3 ? 1 : 0], v);
        if (relief && path) {
          // Decorative coastal terraces follow the real coastline. No elevations.
          return `<path data-region="${id}" d="${path}" fill="${fill(id)}" fill-rule="evenodd" stroke="#65b5b3" stroke-width="12" stroke-linejoin="round" paint-order="stroke"/><path d="${path}" fill="none" stroke="#376b44" stroke-width="4" stroke-linejoin="round"/>`;
        }
        return path
          ? '<path data-region="' +
              id +
              '" d="' +
              path +
              '" fill="' +
              fill(id) +
              '" fill-rule="evenodd" stroke="' +
              (theme?.shore ?? "#768f87") +
              '" stroke-width="1.5"/>'
          : "";
      })
      .join("");
  }
  function imageBase(image, v, land, id, esc) {
    const [west, south, east, north] = image.extent;
    // The PNG runs west to east in one continuous interval, even across 180°.
    const span = east - west + (east < west ? 360 : 0);
    const start = near(west + span / 2, v.lon) - span / 2;
    const [left, top] = v.xy(start, north);
    const [right, bottom] = v.xy(start + span, south);
    const href = esc(image.src).replace(/"/g, "&quot;");
    const copies = [];
    for (const turn of [-1, 0, 1]) {
      const shift = turn * 360 * v.scale;
      if (right + shift <= 0 || left + shift >= v.w) continue;
      copies.push(
        `<image data-raster="" x="${left + shift}" y="${top}" width="${right - left}" height="${bottom - top}" href="${href}" preserveAspectRatio="none"/>`,
      );
    }
    // Keep vector context beyond the extent and redraw only a faint tint and
    // the original coastlines over the pixels. Each map owns its own clip.
    return `<defs><clipPath id="${id}-clip"><rect width="${v.w}" height="${v.h}"/></clipPath><g id="${id}-land">${land}</g></defs><use href="#${id}-land"/><g clip-path="url(#${id}-clip)">${copies.join("")}</g><use href="#${id}-land" fill-opacity=".12"/>`;
  }
  window.seriesWorldLand = (w, h) =>
    landPaths(
      canvas({ center: [0, 0], projection: "equirectangular", zoom: 1 }, w, h),
      1,
      () => "#e2e1d2",
    );
  ext["geo-map"] = {
    css: (p) =>
      `.${p}-geo{box-sizing:border-box;height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;overflow:hidden;background:#dae8e4;color:#193e45;font-family:"DM Sans",sans-serif;border:3px solid #376269}.${p}-geo h2{font-size:1.12em;line-height:1.08;margin:.36em .45em}.${p}-geo footer{background:#edf1e8;padding:.4em .7em;font-size:.55em;line-height:1.18;overflow-wrap:anywhere}.${p}-geo svg{display:block;width:100%;height:100%;background:#abcfd4}`,
    markup: (e, p, h) => {
      const m = e.map,
        size = Math.min(e.w / 17, e.h / 10, 64);
      const w = e.w - 6,
        ht = Math.max(
          180,
          e.h - size * (3.1 + Math.ceil(m.stops.length / 4) * 0.8),
        ),
        frame = mapFrame(m, w, ht, window.ATLAS_REGIONS),
        v = canvas(frame, w, ht);
      const theme = palettes[m.style];
      const land = landPaths(
        v,
        frame.zoom,
        (id) => {
          if (m.regions.includes(id)) return theme?.focus ?? "#dbab60";
          const group =
            id.charCodeAt(0) + id.charCodeAt(1) * 3 + id.charCodeAt(2);
          return theme ? theme.land[group % theme.land.length] : "#f2edd4";
        },
        theme,
        m.style === "physical",
      );
      const raster =
        !m.vectorFallback && m.raster?.projection === m.projection
          ? m.raster
          : undefined;
      const base = raster
        ? imageBase(raster, v, land, `${p}-geo-${e.__i ?? 0}`, h.esc)
        : land;
      const imageCredit = raster
        ? [
            raster.kind === "synthetic"
              ? "Synthetic imagery"
              : raster.kind === "satellite"
                ? "Satellite"
                : "Shaded relief",
            raster.credit,
            raster.rights,
          ]
            .filter(Boolean)
            .join(" · ")
        : m.vectorFallback || m.raster
          ? "Vector fallback"
          : "";
      const decor = mapDecoration(m.style, theme, p, w, ht);
      const boxes = [],
        labels = [],
        legs = [],
        markers = [];
      let prev;
      m.stops.forEach((s, i) => {
        const [lon, lat] = s.point,
          xlon = near(lon, v.lon),
          [x, y] = v.xy(xlon, lat);
        if (prev) {
          const a = near(prev[0], xlon);
          for (const k of [-360, 0, 360])
            legs.push(
              '<path data-leg="' +
                i +
                '" d="M' +
                pos(v.xy(a + k, prev[1])) +
                "L" +
                pos(v.xy(xlon + k, lat)) +
                '" fill="none" stroke="' +
                (theme?.line ?? "#924426") +
                '" stroke-width="4" stroke-dasharray="9 5"/>',
            );
        }
        prev = s.point;
        const box = labelBox(x, y, w, ht, s.label, size * 0.58, boxes);
        if (box)
          labels.push(
            '<g data-map-label><rect x="' +
              box.x +
              '" y="' +
              box.y +
              '" width="' +
              box.w +
              '" height="' +
              box.h +
              '" rx="5" fill="#fffcf0"/><text x="' +
              (box.x + box.w / 2) +
              '" y="' +
              (box.y + box.h * 0.72) +
              '" text-anchor="middle" font-size="' +
              size * 0.58 +
              '" fill="#193e45">' +
              h.esc(s.label) +
              "</text></g>",
          );
        markers.push(
          '<circle data-stop="' +
            i +
            '" cx="' +
            x +
            '" cy="' +
            y +
            '" r="8" stroke="#fff8e9" stroke-width="3"/>',
        );
      });
      return (
        "<section " +
        (theme ? 'data-style="' + m.style + '" ' : "") +
        'class="' +
        p +
        '-geo" style="' +
        (theme
          ? "background:" +
            theme.paper +
            ";color:" +
            theme.ink +
            ";border-color:" +
            theme.shore +
            ";" +
            (m.style === "vintage" ? "font-family:Georgia,serif;" : "")
          : "") +
        "width:" +
        e.w +
        "px;height:" +
        e.h +
        "px;font-size:" +
        size +
        'px"><h2>' +
        h.esc(m.title) +
        '</h2><svg viewBox="0 0 ' +
        w +
        " " +
        ht +
        '" aria-label="Offline atlas"' +
        (theme ? ' style="background:' + theme.water + '"' : "") +
        ">" +
        decor +
        base +
        legs.join("") +
        labels.join("") +
        markers.join("") +
        "</svg><footer" +
        (theme ? ' style="background:' + theme.paper + '"' : "") +
        ">" +
        m.stops.map((s, i) => h.esc(i + 1 + ". " + s.label)).join(" · ") +
        (m.style === "physical" ? " · Illustrative relief" : "") +
        (imageCredit ? "<br>" + h.esc(imageCredit) : "") +
        (m.citation ? "<br>" + h.esc(m.citation) : "") +
        "<br>Natural Earth 5.1.2 · 2022 · public domain</footer></section>"
      );
    },
    setup: (node, e, c) => {
      const stops = [...node.querySelectorAll("[data-stop]")],
        legs = [...node.querySelectorAll("[data-leg]")];
      return (t) => {
        const elapsed = Math.max(0, t - c.tIn),
          duration = Math.max(0.1, c.tOut - c.tIn);
        const active = e.map.reducedMotion
          ? stops.length - 1
          : Math.min(
              stops.length - 1,
              Math.floor((elapsed * stops.length) / duration),
            );
        stops.forEach((n, i) =>
          n.setAttribute(
            "fill",
            i <= active ? (palettes[e.map.style]?.pin ?? "#ad482d") : "#677c7a",
          ),
        );
        legs.forEach(
          (n) =>
            (n.style.visibility =
              Number(n.dataset.leg) <= active ? "visible" : "hidden"),
        );
      };
    },
  };
})();
