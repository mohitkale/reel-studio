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
    if (map.fit === "auto") {
      const highlighted = new Set(map.regions);
      for (const row of map.data?.rows ?? []) {
        if (row.point) include(...row.point);
        if (row.region) highlighted.add(row.region);
      }
      for (const id of highlighted)
        for (const ring of regions[id][1])
          for (let i = 0; i < ring.length; i += 2)
            include(ring[i] / 1000, ring[i + 1] / 1000);
    }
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
    return { xy, lon, lat, zoom: map.zoom, scale, w, h };
  }
  function firstView(map, w, h) {
    if (
      map.reducedMotion &&
      map.journey &&
      map.camera?.some((c) => c.kind === "fit-route")
    )
      return mapFrame({ ...map, fit: "route" }, w, h, window.ATLAS_REGIONS);
    if (map.flight)
      return {
        projection: map.projection,
        center: map.stops[map.flight.stop].point,
        zoom: map.zoom,
      };
    return mapFrame(map, w, h, window.ATLAS_REGIONS);
  }
  function flightTimes(map, c) {
    if (!map.flight) return { arrival: c.tIn, leave: Infinity };
    const { at, returnAt, dur } = map.flight;
    const start = Math.max(c.tIn, c.T(at, c.tIn));
    return {
      start,
      arrival: start + dur,
      leave:
        returnAt == null
          ? Infinity
          : Math.max(start + dur, c.T(returnAt, Infinity)),
    };
  }
  function globeSetup(node, map, c) {
    const globe = node.querySelector("[data-globe]"),
      flat = node.querySelector("[data-flat]");
    const { start, leave } = flightTimes(map, c);
    const [, , w, h] = globe.ownerSVGElement
      .getAttribute("viewBox")
      .split(" ")
      .map(Number);
    const ease = (x) => (x < 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const scale = (element, k) =>
      element.setAttribute(
        "transform",
        `translate(${w / 2} ${h / 2}) scale(${k}) translate(${-w / 2} ${-h / 2})`,
      );
    return (t) => {
      const u = Math.min(
        (t - start) / map.flight.dur,
        1 - (t - leave) / map.flight.dur,
      );
      const travel = map.reducedMotion ? Number(u >= 0.5) : ease(u);
      const mix = ease((travel - 0.4) / 0.38);
      const ocean = palettes[map.style]?.water ?? "#abcfd4";
      globe.ownerSVGElement.style.background = `color-mix(in srgb, ${ocean} ${mix * 100}%, #071328)`;
      flat.setAttribute("opacity", mix);
      globe.setAttribute("opacity", 1 - mix);
      scale(globe, 1 + travel * travel * 2.6);
      scale(flat, Math.pow(0.3, 1 - travel));
    };
  }
  function cameraAt(map, w, h, c) {
    const frame = firstView(map, w, h);
    const { arrival, leave } = flightTimes(map, c);
    const limit = map.projection === "mercator" ? 85.05113 : 90;
    const clamp = ([lon, lat]) => [
      near(lon, 0),
      Math.max(-limit, Math.min(limit, lat)),
    ];
    const start = { ...frame, center: clamp(frame.center) };
    const cues = (map.camera ?? [])
      .map((cue) => ({
        ...cue,
        t: Math.max(arrival, c.T(cue.at, c.tIn)),
      }))
      .sort((a, b) => a.t - b.t);
    if (map.reducedMotion || !cues.length) return () => start;
    const moves = [];
    function sample(t) {
      const move = moves.findLast((m) => m.t <= t);
      if (!move) return start;
      const { from, to, end } = move;
      if (t >= end) return to;
      const u = (t - move.t) / (end - move.t);
      const k = u * u * (3 - 2 * u);
      const [x, y] = from.center;
      return {
        projection: map.projection,
        center: clamp([
          x + (near(to.center[0], x) - x) * k,
          y + (to.center[1] - y) * k,
        ]),
        zoom: from.zoom * (to.zoom / from.zoom) ** k,
      };
    }
    for (const cue of cues) {
      const from = sample(cue.t);
      const to = { ...from };
      if (cue.kind === "focus") to.center = clamp(map.stops[cue.stop].point);
      if (cue.kind === "pan") to.center = clamp(cue.center);
      if (
        cue.zoom !== undefined &&
        (cue.kind === "zoom" || cue.kind === "focus")
      )
        to.zoom = Math.min(48, Math.max(1, cue.zoom));
      if (cue.kind === "fit-route") {
        const fit = mapFrame(
          { ...map, fit: "route" },
          w,
          h,
          window.ATLAS_REGIONS,
        );
        to.center = clamp(fit.center);
        to.zoom = fit.zoom;
      }
      moves.push({
        from,
        to,
        t: cue.t,
        end: Math.min(c.DUR ?? c.tOut, c.tOut, cue.t + cue.dur),
      });
    }
    if (!Number.isFinite(leave)) return sample;
    const last = sample(leave);
    return (t) => {
      if (t <= leave) return sample(t);
      const k = Math.min(1, ((t - leave) / map.flight.dur) * 2);
      return {
        ...start,
        center: clamp([
          last.center[0] +
            (near(start.center[0], last.center[0]) - last.center[0]) * k,
          last.center[1] + (start.center[1] - last.center[1]) * k,
        ]),
        zoom: last.zoom * (start.zoom / last.zoom) ** k,
      };
    };
  }
  // Pre-project one world at 10 px per degree. Wrapped copies share the
  // same paths, image and clip so crossing 180 degrees costs one transform.
  function worldTransform(v) {
    const [x, y] = v.xy(-180, 0);
    return `translate(${x} ${y - 180 * v.scale}) scale(${v.scale / 10})`;
  }
  function movingBase(base, v, id) {
    const paths = base.replaceAll(
      "<path ",
      '<path vector-effect="non-scaling-stroke" ',
    );
    return `<defs><clipPath id="${id}-window"><rect width="3600" height="3600"/></clipPath><g id="${id}-tile" clip-path="url(#${id}-window)">${paths}</g></defs><g data-world transform="${worldTransform(v)}"><use href="#${id}-tile" x="-3600"/><use href="#${id}-tile"/><use href="#${id}-tile" x="3600"/></g>`;
  }
  const attrs = (node, fields) => {
    for (const [key, value] of Object.entries(fields))
      node.setAttribute(key, value);
  };
  function cameraSetup(node, e, c, stops, numbers, pins, legs) {
    const svg = node.querySelector('svg[aria-label="Offline atlas"]');
    const world = svg.querySelector("[data-world]");
    const [, , w, h] = svg.getAttribute("viewBox").split(" ").map(Number);
    const sample = cameraAt(e.map, w, h, c);
    const labels = [...svg.querySelectorAll("[data-map-label]")];
    const font = Math.min(e.w / 17, e.h / 10, 64) * 0.58;
    return (t, active) => {
      const frame = sample(t);
      const v = canvas(frame, w, h);
      attrs(svg, {
        "data-center": frame.center.join(","),
        "data-zoom": frame.zoom,
      });
      if (!world) return v;
      world.setAttribute("transform", worldTransform(v));
      const points = e.map.stops.map(({ point }) => [
        near(point[0], v.lon),
        point[1],
      ]);
      const boxes = points.map(([lon, lat], i) => {
        const [x, y] = v.xy(lon, lat);
        const r = pins[i][2];
        pins[i] = [x, y, r];
        attrs(stops[i], { cx: x, cy: y });
        attrs(numbers[i], { x, y });
        return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
      });
      legs.forEach((leg, index) => {
        const i = Number(leg.dataset.leg);
        const [lon, lat] = points[i],
          [a, b] = points[i - 1];
        const k = ((index % 3) - 1) * 360;
        leg.setAttribute(
          "d",
          "M" + pos(v.xy(near(a, lon) + k, b)) + "L" + pos(v.xy(lon + k, lat)),
        );
      });
      // Rebuild collision boxes in a stable order for each absolute seek.
      for (let j = 0; j < labels.length; j++) {
        const i = (active + j) % labels.length;
        const [x, y, r] = pins[i];
        const box =
          x >= 0 &&
          x <= w &&
          y >= 0 &&
          y <= h &&
          labelBox(x, y, w, h, e.map.stops[i].label, font, boxes, r + 4);
        labels[i].style.visibility = box ? "visible" : "hidden";
        if (!box) {
          attrs(labels[i].querySelector("rect"), {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
          });
          attrs(labels[i].querySelector("text"), { x: 0, y: 0 });
          continue;
        }
        attrs(labels[i].querySelector("rect"), {
          x: box.x,
          y: box.y,
          width: box.w,
          height: box.h,
        });
        attrs(labels[i].querySelector("text"), {
          x: box.x + box.w / 2,
          y: box.y + box.h * 0.72,
        });
      }
      return v;
    };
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
  function labelBox(x, y, w, h, text, size, boxes, offset) {
    const width = Math.max(
        size * 1.7,
        Array.from(text).length * size * 0.67 + size * 0.6,
      ),
      height = size * 1.5;
    for (const [dx, dy] of [
      [offset, -height - 4],
      [offset, 5],
      [-width - offset, -height - 4],
      [-width - offset, 5],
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
  // Keep a stable line for the current stop. Changing stops must never resize the map.
  function mapKey(m, h, size, w, height, credit) {
    const entries = m.stops.map(
      (s, i) =>
        `<span data-key="${i}" dir="auto">${h.esc(i + 1 + ". " + s.label)}</span>`,
    );
    const longest = Math.max(
      0,
      ...m.stops.map((s) => Array.from(s.label).length),
    );
    const chars =
      m.stops.reduce((a, s) => a + Array.from(s.label).length + 5, 0) +
      credit.length +
      42;
    const columns = Math.min(entries.length || 1, w > 1000 ? 4 : 2);
    const font = Math.min(
      size * 0.61,
      Math.sqrt((w * height * 0.36) / (Math.max(1, chars) * 1.12)),
    );
    const current =
      m.reducedMotion || m.flow || !entries.length
        ? ""
        : `<strong data-active-name dir="auto" style="display:block;line-height:1.25;height:${Math.min(3, Math.ceil(((longest + 6) * font * 0.74) / w)) * 1.25}em;overflow-wrap:anywhere"></strong>`;
    const key = `<div style="display:grid;grid-template-columns:repeat(${columns},minmax(0,1fr));gap:.08em .45em;margin:.12em 0">${entries.join("")}</div>`;
    return `<div data-geo-key style="font-size:${font}px">${current}${key}</div>`;
  }
  ext["geo-map"] = {
    css: (p) =>
      `.${p}-geo{box-sizing:border-box;height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;overflow:hidden;background:#dae8e4;color:#193e45;font-family:"DM Sans",sans-serif;border:3px solid #376269}.${p}-geo h2{overflow-wrap:anywhere;font-size:1.12em;line-height:1.08;margin:.36em .45em}.${p}-geo footer{min-width:0;background:#edf1e8;padding:.4em .7em;font-size:.55em;line-height:1.18;overflow-wrap:anywhere}.${p}-geo svg{display:block;width:100%;height:100%;background:#abcfd4}.${p}-geo [data-key]{font-variant-numeric:tabular-nums}.${p}-geo [aria-current=step]{text-decoration:underline;text-underline-offset:.09em}.${p}-geo [data-active-name]{font-weight:800}`,
    markup: (e, p, h) => {
      const m = e.map,
        size = Math.min(e.w / 17, e.h / 10, 64);
      const w = e.w - 6,
        ht = Math.max(
          180,
          e.h - size * (3.1 + Math.ceil(m.stops.length / 4) * 0.8),
        ),
        frame = firstView(m, w, ht),
        v = canvas(frame, w, ht);
      const theme = palettes[m.style];
      const moving = !!m.camera?.length && !m.reducedMotion;
      const world = moving
        ? canvas(
            { center: [0, 0], zoom: 1, projection: m.projection },
            3600,
            3600,
          )
        : v;
      const id = `${p}-geo-${e.__i ?? 0}`;
      const keyed = Boolean(
        theme ||
        m.flow ||
        m.data ||
        m.journey ||
        m.flight ||
        m.camera?.length ||
        m.labels ||
        m.raster ||
        m.sources ||
        m.fit === "auto" ||
        m.fit === "route",
      );
      const radius = Math.min(size * 0.39, 20);
      const land = landPaths(
        world,
        moving ? 3 : frame.zoom,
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
      const base = raster ? imageBase(raster, world, land, id, h.esc) : land;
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
      if (keyed)
        for (const s of m.stops) {
          const [x, y] = v.xy(near(s.point[0], v.lon), s.point[1]);
          boxes.push({
            x: x - radius,
            y: y - radius,
            w: radius * 2,
            h: radius * 2,
          });
        }
      let prev;
      m.stops.forEach((s, i) => {
        const [lon, lat] = s.point,
          xlon = near(lon, v.lon),
          [x, y] = v.xy(xlon, lat);
        if (prev && !m.flow) {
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
        const box =
          m.labels === "compact"
            ? undefined
            : labelBox(
                x,
                y,
                w,
                ht,
                s.label,
                size * 0.58,
                boxes,
                keyed ? radius + 4 : 9,
              );
        if (moving && m.labels !== "compact")
          labels.push(
            `<g data-map-label style="visibility:hidden"><rect rx="5" fill="#fffcf0"/><text text-anchor="middle" font-size="${size * 0.58}" fill="#193e45">${h.esc(s.label)}</text></g>`,
          );
        else if (box)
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
            '" r="' +
            (keyed ? radius : 8) +
            '" stroke="#fff8e9" stroke-width="3"/>',
        );
        if (keyed)
          markers.push(
            `<text data-pin="${i}" x="${x}" y="${y}" text-anchor="middle" dy=".35em" fill="white" stroke="#112036" stroke-width="2" paint-order="stroke" font-size="${radius * 1.37}" font-weight="800">${i + 1}</text>`,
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
        'px"><h2' +
        (keyed
          ? ' style="font-size:' +
            Math.max(0.68, Math.min(1.12, 38 / m.title.length)) +
            'em"'
          : "") +
        ">" +
        h.esc(m.title) +
        '</h2><svg viewBox="0 0 ' +
        w +
        " " +
        ht +
        '" aria-label="Offline atlas"' +
        (theme ? ' style="background:' + theme.water + '"' : "") +
        ">" +
        (m.flight ? '<g data-flat opacity="0">' : "") +
        decor +
        (moving ? movingBase(base, v, id) : base) +
        (m.data ? "<g data-readings></g>" : "") +
        (m.flow ? "<g data-flows></g>" : "") +
        legs.join("") +
        labels.join("") +
        markers.join("") +
        (m.flight
          ? '</g><g data-globe opacity="1">' +
            window.seriesGeoGlobe({
              map: m,
              theme,
              w,
              h: ht,
              id,
              point: m.stops[m.flight.stop].point,
            }) +
            "</g>"
          : "") +
        "</svg><footer" +
        (theme ? ' style="background:' + theme.paper + '"' : "") +
        ">" +
        (m.flow ? "<div data-flow-key></div>" : "") +
        (m.data ? "<div data-geo-legend></div>" : "") +
        (keyed
          ? mapKey(m, h, size, w, e.h, imageCredit + (m.citation ?? ""))
          : m.stops.map((s, i) => h.esc(i + 1 + ". " + s.label)).join(" · ")) +
        (m.journey?.legs.length
          ? (m.journey.kind === "recorded"
              ? "Recorded track"
              : "Illustrative route") +
            (imageCredit || m.style === "physical" ? " · " : "")
          : "") +
        (m.style === "physical" ? "Illustrative relief" : "") +
        (imageCredit
          ? (keyed && m.style !== "physical" ? "" : "<br>") + h.esc(imageCredit)
          : "") +
        (m.citation ? "<br>" + h.esc(m.citation) : "") +
        "<br>Natural Earth 5.1.2 · 2022 · public domain</footer></section>"
      );
    },
    setup: (node, e, c) => {
      const stops = [...node.querySelectorAll("[data-stop]")],
        legs = [...node.querySelectorAll("[data-leg]")],
        keys = [...node.querySelectorAll("[data-key]")],
        now = node.querySelector("[data-active-name]");
      // Fit dense keys after the browser has shaped the actual writing system.
      const numbers = [...node.querySelectorAll("[data-pin]")];
      const pins = stops.map((n) => [
        Number(n.getAttribute("cx")),
        Number(n.getAttribute("cy")),
        Number(n.getAttribute("r")),
      ]);
      const route = e.map.journey
        ? window.seriesGeoRoute(node, e.map, c)
        : null;
      const flow = e.map.flow ? window.seriesGeoFlow(node, e.map, c) : null;
      const readings = e.map.data ? window.seriesGeoData(node, e.map, c) : null;
      const fly = e.map.flight ? globeSetup(node, e.map, c) : null;
      const project =
        e.map.camera?.length || fly || readings || flow
          ? cameraSetup(node, e, c, stops, numbers, pins, legs)
          : null;
      if (readings) readings(project(c.tIn, 0), c.tIn);
      const panel = node.querySelector("section") ?? node;
      const footer = panel.querySelector("footer");
      const key = panel.querySelector("[data-geo-key]");
      if (key && footer) {
        let scale = 1;
        const original = parseFloat(key.style.fontSize);
        while (footer.offsetHeight > e.h * 0.45 && scale > 0.54) {
          scale -= 0.05;
          key.style.fontSize = original * scale + "px";
          footer.style.fontSize = 0.55 * scale + "em";
        }
      }
      const end = project ? Math.min(c.tOut, c.DUR ?? c.tOut) : c.tOut;
      const duration = Math.max(0.1, end - c.tIn);
      return (t) => {
        const elapsed = Math.max(0, t - c.tIn);
        const active = route
          ? route.active(t)
          : e.map.reducedMotion || flow
            ? stops.length - 1
            : Math.min(
                stops.length - 1,
                Math.floor((elapsed * stops.length) / duration),
              );
        const view = project?.(t, active);
        if (readings) readings(view, t);
        if (flow) flow(view, t);
        if (fly) fly(t);
        if (now) {
          now.textContent =
            "◆ " + (active + 1) + "  " + e.map.stops[active].label;
          keys.forEach((key, i) =>
            i === active
              ? key.setAttribute("aria-current", "step")
              : key.removeAttribute("aria-current"),
          );
        }
        // Keep each pin at its geographic point. Only the active number or the
        // first unobstructed number is drawn in a cluster. The key stays complete.
        const visible = [];
        if (numbers.length && now) visible.push(active);
        stops.forEach((n, i) => {
          if (numbers.length) {
            const [x, y, r] = pins[i];
            const show =
              visible.includes(i) ||
              !visible.some(
                (j) => Math.hypot(x - pins[j][0], y - pins[j][1]) < 2 * r + 2,
              );
            if (show && !visible.includes(i)) visible.push(i);
            numbers[i].style.visibility = n.style.visibility = show
              ? "visible"
              : "hidden";
            n.setAttribute("stroke-width", now && active === i ? "5" : "3");
          }
          n.setAttribute(
            "fill",
            i <= active ? (palettes[e.map.style]?.pin ?? "#ad482d") : "#677c7a",
          );
        });
        if (route) route.draw(t);
        else
          legs.forEach(
            (n) =>
              (n.style.visibility =
                Number(n.dataset.leg) <= active ? "visible" : "hidden"),
          );
      };
    },
  };
})();
