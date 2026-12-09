/* The documentary pack: `archival`, `dateline`, `atlas` and `chronicle` elements and an
   `archive` set. Only pages of episodes that use one load this file, so other projects are
   unchanged.
   - archival: a film overlay over its box (default the whole frame): a sepia or black and white
     tone of what is under it, film grain, dust, a scratch now and then, a soft flicker and a
     vignette. Put it last so it covers the picture.
   - dateline: a date typed out letter by letter, then the place (and a note) under it, as a
     lower third (`style` "lower") or a museum label pinned to the picture ("card").
   - atlas: a dotted map that flies from the whole world to each of its `stops` (lon, lat,
     zoom) in turn, drawing a route and dropping a labelled pin on arrival.
   - chronicle: a timeline spine: dated events appear on their beats and the spine slides so
     the newest sits in view; across in a wide box, down in a tall one.
   - archive: a warm dark backdrop for documentary scenes.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const S = (window.COMPOSE_SETS = window.COMPOSE_SETS || {});
  const f = (v) => v.toFixed(1);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  // a seeded random stream (mulberry32), so a frame always draws the same grain
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---------- archival: a film overlay ----------
  const TONE = {
    sepia: "sepia(0.85) contrast(1.08) brightness(0.94)",
    bw: "grayscale(1) contrast(1.18) brightness(0.96)",
  };
  X.archival = {
    css: (p) => `
      .${p}-xav { position: relative; overflow: hidden; pointer-events: none; }
      .${p}-xav > * { position: absolute; inset: 0; width: 100%; height: 100%; }`,
    markup: (e, p) => {
      const W = e.w || 1920,
        H = e.h || 1080;
      const tone = e.tone || "sepia";
      const v = e.vignette != null ? e.vignette : 0.6;
      return `<div class="${p}-xav" style="width:${W}px;height:${H}px">${TONE[tone] ? `<div style="backdrop-filter:${TONE[tone]};-webkit-backdrop-filter:${TONE[tone]}"></div>` : ""}<canvas data-ag width="${Math.round(W / 3)}" height="${Math.round(H / 3)}" style="opacity:${e.grain != null ? e.grain : 0.5}"></canvas><div data-af style="background:#000;opacity:0"></div><div style="background:radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(20,12,4,${v}) 100%)"></div></div>`;
    },
    setup: (node, e) => {
      const cv = node.querySelector("[data-ag]"),
        fl = node.querySelector("[data-af]");
      const ctx = cv.getContext("2d");
      const w = cv.width,
        h = cv.height;
      const img = ctx.createImageData(w, h);
      const fps = e.fps || 12;
      let last = -1;
      return (t) => {
        const n = Math.floor(t * fps);
        if (n === last) return;
        last = n;
        const r = rng(9001 + n * 7919);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const g = r() * 255;
          d[i] = d[i + 1] = d[i + 2] = g;
          d[i + 3] = 34;
        }
        ctx.putImageData(img, 0, 0);
        // dust: a few specks, dark or light
        const specks = Math.floor(r() * 4);
        for (let k = 0; k < specks; k++) {
          ctx.fillStyle =
            r() < 0.5 ? "rgba(0,0,0,0.7)" : "rgba(255,250,235,0.75)";
          ctx.beginPath();
          ctx.ellipse(
            r() * w,
            r() * h,
            0.6 + r() * 2.2,
            0.6 + r() * 1.6,
            r() * 3,
            0,
            6.3,
          );
          ctx.fill();
        }
        // a scratch now and then
        if (e.scratches !== false && r() < 0.28) {
          const x = r() * w;
          ctx.strokeStyle = `rgba(255,248,230,${(0.25 + r() * 0.3).toFixed(2)})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + (r() - 0.5) * 6, h);
          ctx.stroke();
        }
        fl.style.opacity =
          e.flicker === false ? "0" : (0.03 + r() * 0.05).toFixed(3);
      };
    },
  };

  // ---------- dateline: a typed date and a place ----------
  X.dateline = {
    css: (p) => `
      .${p}-xdl { position: relative; }
      .${p}-xdld { font-family: "JetBrains Mono", monospace; font-weight: 500; letter-spacing: 0.16em; white-space: nowrap; }
      .${p}-xdld b { display: inline-block; width: 0.55em; height: 1em; margin-left: 0.08em; vertical-align: -0.12em; }
      .${p}-xdlp { font-family: "Instrument Serif", serif; font-style: italic; line-height: 1.05; }
      .${p}-xdln { font-family: "JetBrains Mono", monospace; letter-spacing: 0.12em; text-transform: uppercase; }
      .${p}-xdlr { height: 3px; transform-origin: 0 50%; }
      .${p}-xdlc { padding: 0.9em 1.1em 1em; background: #efe6d0; box-shadow: 0 0.4em 1.4em rgba(0,0,0,0.45); background-image: repeating-linear-gradient(0deg, rgba(120,90,40,0.05) 0 1px, rgba(0,0,0,0) 1px 4px); }`,
    markup: (e, p, h) => {
      const size = e.size || 40;
      const card = e.style === "card";
      const ink = card ? "#3a2a16" : h.color(e.color, "#e8c27a");
      const chars = Array.from(e.date || "")
        .map((ch) => `<span style="visibility:hidden">${h.esc(ch)}</span>`)
        .join("");
      const w = e.w ? `width:${e.w}px;` : "";
      const body = `${card ? "" : `<div class="${p}-xdlr" data-dr style="width:${Math.round(size * 3)}px;background:${ink};margin-bottom:${Math.round(size * 0.45)}px"></div>`}<div class="${p}-xdld" data-dd style="font-size:${size}px;color:${ink}">${chars}<b data-dc style="background:${ink}"></b></div>${e.place ? `<div class="${p}-xdlp" data-dp style="font-size:${Math.round(size * 1.7)}px;color:${card ? "#22180c" : "#fbf6ec"};margin-top:${Math.round(size * 0.25)}px;opacity:0">${h.esc(e.place)}</div>` : ""}${e.note ? `<div class="${p}-xdln" data-dn style="font-size:${Math.round(size * 0.5)}px;color:${card ? "#6b5434" : "#b9ad98"};margin-top:${Math.round(size * 0.4)}px;opacity:0">${h.esc(e.note)}</div>` : ""}`;
      return card
        ? `<div class="${p}-xdl ${p}-xdlc" style="${w}transform:rotate(${e.tilt != null ? e.tilt : -2}deg)">${body}</div>`
        : `<div class="${p}-xdl" style="${w}isolation:isolate">${e.shade === false ? "" : `<div style="position:absolute;left:${-size * 3}px;top:${-size * 2.2}px;right:${-size * 5}px;bottom:${-size * 1.6}px;z-index:-1;background:radial-gradient(ellipse 60% 60% at 40% 55%, rgba(12,8,3,0.78) 0%, rgba(12,8,3,0.5) 50%, rgba(12,8,3,0) 100%)"></div>`}${body}</div>`;
    },
    setup: (node, e, c) => {
      const chars = Array.from(node.querySelectorAll("[data-dd] span"));
      const caret = node.querySelector("[data-dc]"),
        rule = node.querySelector("[data-dr]"),
        place = node.querySelector("[data-dp]"),
        note = node.querySelector("[data-dn]");
      const t0 = c.tIn + 0.25,
        rate = e.rate || 0.06;
      const typed = t0 + chars.length * rate;
      const tp = c.T(e.placeAt, typed + 0.15);
      return (t) => {
        const n = Math.max(
          0,
          Math.min(chars.length, Math.floor((t - t0) / rate) + 1),
        );
        chars.forEach(
          (s, i) =>
            (s.style.visibility = t >= t0 && i < n ? "visible" : "hidden"),
        );
        // the caret blinks once the date is out, and goes when the place has settled
        const on = t < typed ? true : Math.floor((t - typed) / 0.45) % 2 === 0;
        caret.style.opacity = t >= t0 - 0.2 && t < tp + 1.6 && on ? "1" : "0";
        if (rule)
          rule.style.transform = `scaleX(${c.tw(t, c.tIn, c.tIn + 0.5, c.E.out3).toFixed(3)})`;
        if (place) {
          const k = c.tw(t, tp, tp + 0.7, c.E.outExpo);
          place.style.opacity = k.toFixed(2);
          place.style.transform = `translateY(${f((1 - k) * 18)}px)`;
        }
        if (note) note.style.opacity = c.tw(t, tp + 0.5, tp + 1.1).toFixed(2);
      };
    },
  };

  // ---------- atlas: a dotted map that flies to places ----------
  // the world as ellipses of land (lon, lat, rx, ry), as in the world-map element
  const LAND = [
    [-100, 45, 30, 14],
    [-115, 60, 26, 9],
    [-85, 33, 12, 9],
    [-42, 72, 12, 5],
    [-90, 17, 8, 5],
    [-103, 26, 9, 7],
    [-78, 50, 14, 8],
    [-60, -10, 15, 17],
    [-66, -33, 8, 15],
    [-72, 6, 8, 6],
    [15, 50, 17, 7],
    [25, 60, 13, 8],
    [-4, 40, 5, 4],
    [-2, 54, 3, 4],
    [20, 8, 22, 17],
    [26, -18, 11, 14],
    [8, 25, 21, 9],
    [90, 50, 44, 14],
    [102, 30, 24, 11],
    [78, 20, 7, 10],
    [46, 27, 12, 8],
    [105, 12, 7, 8],
    [138, 37, 3, 6],
    [115, -3, 14, 4],
    [130, 63, 30, 9],
    [134, -25, 17, 10],
    [172, -41, 3, 5],
  ];
  const isLand = (lon, lat) =>
    LAND.some(
      ([a, b, rx, ry]) => ((lon - a) / rx) ** 2 + ((lat - b) / ry) ** 2 < 1,
    );
  const LOOK = {
    archive: {
      sea: "#d8c7a0",
      land: "#6b4f2a",
      grid: "rgba(90,60,20,0.16)",
      route: "#9c2f1f",
      pin: "#9c2f1f",
      tag: "#efe6d0",
      tagInk: "#2a1d0e",
    },
    night: {
      sea: "#0b1226",
      land: "#5c7cfa",
      grid: "rgba(120,150,255,0.12)",
      route: "#ffcf57",
      pin: "#ff5c8a",
      tag: "#0e1530",
      tagInk: "#f2f3f7",
    },
  };
  X.atlas = {
    css: (p) => `
      .${p}-xat { position: relative; overflow: hidden; }
      .${p}-xat canvas { position: absolute; left: 0; top: 0; }
      .${p}-xatp { position: absolute; left: 0; top: 0; width: 0; height: 0; opacity: 0; }
      .${p}-xatp i { position: absolute; left: -0.5em; top: -0.5em; width: 1em; height: 1em; border-radius: 50%; border: 0.18em solid #fff; box-sizing: border-box; }
      .${p}-xatp u { position: absolute; left: -1em; top: -1em; width: 2em; height: 2em; border-radius: 50%; border: 0.08em solid; box-sizing: border-box; }
      .${p}-xatp span { position: absolute; left: 0.9em; top: -1.7em; padding: 0.3em 0.65em; white-space: nowrap; font-family: "JetBrains Mono", monospace; font-size: 0.7em; letter-spacing: 0.14em; text-transform: uppercase; box-shadow: 0 0.3em 0.9em rgba(0,0,0,0.3); }`,
    markup: (e, p, h) => {
      const W = e.w || 1920,
        H = e.h || 1080;
      const L = LOOK[e.style] || LOOK.archive;
      const size = e.size || Math.round(Math.min(W, H) / 24);
      const pins = (e.stops || [])
        .map(
          (s, i) =>
            `<div class="${p}-xatp" data-ap="${i}" style="font-size:${size}px"><u style="border-color:${L.pin}"></u><i style="background:${L.pin}"></i>${s.label ? `<span style="background:${L.tag};color:${L.tagInk}">${h.esc(s.label)}</span>` : ""}</div>`,
        )
        .join("");
      return `<div class="${p}-xat" style="width:${W}px;height:${H}px;background:${L.sea}"><canvas data-ac width="${W}" height="${H}"></canvas>${pins}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1920,
        H = e.h || 1080;
      const L = LOOK[e.style] || LOOK.archive;
      const ctx = node.querySelector("[data-ac]").getContext("2d");
      const stops = (e.stops || []).map((s, i) => ({
        ...s,
        zoom: s.zoom || 6,
        el: node.querySelector(`[data-ap="${i}"]`),
      }));
      stops.forEach((s) => {
        s.tag = s.el && s.el.querySelector("span");
        s.tagW = s.tag ? s.tag.offsetWidth : 0;
        s.tagX = s.tag ? s.tag.offsetLeft : 0;
        s.tagH = s.tag ? -s.tag.offsetTop : 0;
      });
      const start = e.from || {
        lon: stops.length ? stops[0].lon : 0,
        lat: 20,
        zoom: 1,
      };
      // each flight starts on its stop's beat (never before the last one lands)
      let prev = c.tIn + 0.4;
      stops.forEach((s) => {
        s.t0 = Math.max(c.T(s.at, prev), prev);
        s.dur = s.dur || 2.6;
        prev = s.t0 + s.dur;
      });
      const kx = W / 360;
      const cam = (t) => {
        let a = { lon: start.lon, lat: start.lat, zoom: start.zoom || 1 };
        for (const s of stops) {
          if (t <= s.t0) return { ...a, fly: null };
          const k = clamp((t - s.t0) / s.dur);
          const b = { lon: s.lon, lat: s.lat, zoom: s.zoom };
          if (k < 1) {
            const q = c.E.io3(k);
            const dist = Math.hypot(b.lon - a.lon, b.lat - a.lat);
            // a long hop rises (zooms out) in the middle, like a plane
            const dip =
              Math.log(Math.max(1, Math.min(a.zoom, b.zoom))) *
              Math.min(1, dist / 30) *
              0.9;
            const lz =
              Math.log(a.zoom) +
              (Math.log(b.zoom) - Math.log(a.zoom)) * q -
              dip * Math.sin(Math.PI * q);
            return {
              lon: a.lon + (b.lon - a.lon) * q,
              lat: a.lat + (b.lat - a.lat) * q,
              zoom: Math.exp(lz),
              fly: { s, k: q },
            };
          }
          a = b;
        }
        return { ...a, fly: null };
      };
      const step = Math.max(8, Math.round(Math.min(W, H) / 84));
      return (t) => {
        const v = cam(t);
        const z = v.zoom * kx;
        const px = (lon, lat) => [
          W / 2 + (lon - v.lon) * z,
          H / 2 - (lat - v.lat) * z,
        ];
        ctx.clearRect(0, 0, W, H);
        // graticule: finer as the map zooms in
        const gd = v.zoom > 24 ? 1 : v.zoom > 6 ? 5 : 15;
        ctx.strokeStyle = L.grid;
        ctx.lineWidth = 1;
        const lon0 = v.lon - W / 2 / z,
          lon1 = v.lon + W / 2 / z,
          lat0 = v.lat - H / 2 / z,
          lat1 = v.lat + H / 2 / z;
        ctx.beginPath();
        for (let g = Math.ceil(lon0 / gd) * gd; g <= lon1; g += gd) {
          const x = px(g, 0)[0];
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
        }
        for (let g = Math.ceil(lat0 / gd) * gd; g <= lat1; g += gd) {
          const y = px(0, g)[1];
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
        }
        ctx.stroke();
        // land dots on a world grid, two levels blended so they never swim or pop
        const lv = Math.log2(v.zoom);
        const lo = Math.floor(lv);
        ctx.fillStyle = L.land;
        [lo, lo + 1].forEach((level) => {
          const alpha = level === lo ? 1 - (lv - lo) : lv - lo;
          if (alpha < 0.02) return;
          const gdeg = step / kx / 2 ** level;
          const r = Math.max(1, gdeg * z * 0.24);
          ctx.globalAlpha = alpha;
          for (
            let lon = Math.floor(lon0 / gdeg) * gdeg;
            lon <= lon1;
            lon += gdeg
          )
            for (
              let lat = Math.floor(lat0 / gdeg) * gdeg;
              lat <= lat1;
              lat += gdeg
            ) {
              if (lat > 82 || lat < -58 || !isLand(lon, lat)) continue;
              const [x, y] = px(lon, lat);
              ctx.beginPath();
              ctx.arc(x, y, r, 0, 6.2832);
              ctx.fill();
            }
        });
        ctx.globalAlpha = 1;
        // routes between stops, drawn as the camera flies
        if (e.route !== false) {
          ctx.strokeStyle = L.route;
          ctx.lineWidth = Math.max(2, step * 0.28);
          ctx.setLineDash([step * 0.8, step * 0.6]);
          stops.forEach((s, i) => {
            if (!i || t <= s.t0) return;
            const a = stops[i - 1];
            const k = v.fly && v.fly.s === s ? v.fly.k : 1;
            const [x0, y0] = px(a.lon, a.lat),
              [x1, y1] = px(s.lon, s.lat);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
            ctx.stroke();
          });
          ctx.setLineDash([]);
        }
        stops.forEach((s) => {
          if (!s.el) return;
          const land = s.t0 + s.dur * 0.85;
          const k = c.tw(t, land, land + 0.4, c.E.outBack);
          const [x, y] = px(s.lon, s.lat);
          // a pin out of view (or its label cut at the edge) is not drawn
          const seen = x > 12 && x < W - 12 && y > 12 && y < H - 12;
          s.el.style.opacity = seen ? Math.min(1, k * 2).toFixed(2) : "0";
          if (s.tag)
            s.tag.style.opacity =
              x + s.tagW + s.tagX < W - 8 && y - s.tagH > 0 ? "1" : "0";
          s.el.style.transform = `translate(${f(x)}px,${f(y)}px) scale(${(0.4 + 0.6 * Math.min(1.1, k)).toFixed(3)})`;
          const ring = s.el.querySelector("u");
          const ph = ((t - land) % 1.6) / 1.6;
          ring.style.transform = `scale(${(0.6 + ph * 1.6).toFixed(2)})`;
          ring.style.opacity = t > land ? (1 - ph).toFixed(2) : "0";
        });
      };
    },
  };

  // ---------- chronicle: a timeline spine ----------
  X.chronicle = {
    css: (p) => `
      .${p}-xch { position: relative; overflow: hidden; }
      .${p}-xch.${p}-xcha { -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 14%, #000 86%, rgba(0,0,0,0) 100%); mask-image: linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 14%, #000 86%, rgba(0,0,0,0) 100%); }
      .${p}-xch.${p}-xchd { -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 16%, #000 88%, rgba(0,0,0,0) 100%); mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 16%, #000 88%, rgba(0,0,0,0) 100%); }
      .${p}-xchs { position: absolute; left: 0; top: 0; }
      .${p}-xchl { position: absolute; }
      .${p}-xche { position: absolute; opacity: 0; }
      .${p}-xche i { position: absolute; border-radius: 50%; box-sizing: border-box; }
      .${p}-xche b { display: block; font-family: "Bebas Neue", sans-serif; font-weight: 400; line-height: 0.95; letter-spacing: 0.02em; white-space: nowrap; }
      .${p}-xche div { font-family: "Instrument Serif", serif; font-style: italic; line-height: 1.15; color: #efe6d6; }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 700;
      const down = e.direction ? e.direction === "down" : H > W * 1.1;
      const size = e.size || Math.round(Math.min(W, H) / (down ? 13 : 11));
      const col = h.color(e.color, "#e8c27a");
      const ev = e.events || [];
      const gap = down
        ? Math.max(H * 0.34, size * 5.2)
        : Math.max(W * 0.34, size * 7);
      const len = gap * (ev.length - 1);
      const items = ev
        .map((v, i) => {
          const d = size * 0.6;
          if (down) {
            const y = i * gap;
            return `<div class="${p}-xche" data-ce="${i}" style="left:${f(W * 0.12)}px;top:${f(y)}px;width:${f(W * 0.8)}px"><i style="left:${f(-d / 2)}px;top:${f(-d / 2)}px;width:${f(d)}px;height:${f(d)}px;background:${col}"></i><div style="position:absolute;left:${f(size * 0.9)}px;top:${f(-size * 0.62)}px;width:${f(W * 0.8 - size)}px"><b style="font-size:${size * 1.4}px;color:${col}">${h.esc(v.date)}</b><div style="font-size:${Math.round(size * 0.82)}px;margin-top:${f(size * 0.2)}px">${h.esc(v.text)}</div></div></div>`;
          }
          const x = i * gap;
          const up = i % 2 === 0;
          const tw = gap * 0.92;
          return `<div class="${p}-xche" data-ce="${i}" style="left:${f(x)}px;top:${f(H / 2)}px"><i style="left:${f(-d / 2)}px;top:${f(-d / 2)}px;width:${f(d)}px;height:${f(d)}px;background:${col}"></i><div style="position:absolute;left:${f(-tw / 2)}px;width:${f(tw)}px;text-align:center;${up ? `bottom:${f(size * 0.8)}px` : `top:${f(size * 0.8)}px`}"><b style="font-size:${size * 1.5}px;color:${col}">${h.esc(v.date)}</b><div style="font-size:${Math.round(size * 0.78)}px;margin-top:${f(size * 0.15)}px">${h.esc(v.text)}</div></div></div>`;
        })
        .join("");
      const line = down
        ? `<div class="${p}-xchl" data-cl style="left:${f(W * 0.12 - 2)}px;top:0;width:4px;height:${f(len)}px;background:${col};transform-origin:50% 0"></div><div class="${p}-xchl" style="left:${f(W * 0.12 - 1)}px;top:${f(-H)}px;width:2px;height:${f(len + 2 * H)}px;background:${col};opacity:0.18"></div>`
        : `<div class="${p}-xchl" data-cl style="left:0;top:${f(H / 2 - 2)}px;width:${f(len)}px;height:4px;background:${col};transform-origin:0 50%"></div><div class="${p}-xchl" style="left:${f(-W)}px;top:${f(H / 2 - 1)}px;width:${f(len + 2 * W)}px;height:2px;background:${col};opacity:0.18"></div>`;
      return `<div class="${p}-xch ${p}-xch${down ? "d" : "a"}" style="width:${W}px;height:${H}px"><div class="${p}-xchs" data-cs>${line}${items}</div></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1600,
        H = e.h || 700;
      const down = e.direction ? e.direction === "down" : H > W * 1.1;
      const size = e.size || Math.round(Math.min(W, H) / (down ? 13 : 11));
      const ev = e.events || [];
      const gap = down
        ? Math.max(H * 0.34, size * 5.2)
        : Math.max(W * 0.34, size * 7);
      const strip = node.querySelector("[data-cs]"),
        line = node.querySelector("[data-cl]");
      const els = Array.from(node.querySelectorAll("[data-ce]"));
      let prev = c.tIn + 0.2;
      const at = ev.map((v) => {
        const s = Math.max(c.T(v.at, prev), prev);
        prev = s + 0.4;
        return s;
      });
      // where the strip rests: the newest event a little before the middle
      const rest = (i) => (down ? H * 0.56 : W * 0.6) - i * gap;
      return (t) => {
        let pos = rest(0);
        at.forEach((s, i) => {
          if (i && t >= s) {
            const k = c.tw(t, s, s + 0.9, c.E.io3);
            pos = rest(i - 1) + (rest(i) - rest(i - 1)) * k;
          }
        });
        strip.style.transform = down
          ? `translateY(${f(pos)}px)`
          : `translateX(${f(pos)}px)`;
        // the spine grows to the newest event
        let reach = 0;
        at.forEach((s, i) => {
          if (i && t >= s) reach = i - 1 + c.tw(t, s, s + 0.9, c.E.io3);
        });
        const len = gap * Math.max(1, ev.length - 1);
        line.style.transform = down
          ? `scaleY(${((Math.max(0, reach) * gap) / len).toFixed(4)})`
          : `scaleX(${((Math.max(0, reach) * gap) / len).toFixed(4)})`;
        els.forEach((el, i) => {
          const k = c.tw(t, at[i] + 0.3, at[i] + 0.9, c.E.outExpo);
          // the newest in full, the one before dimmed, older ones gone (the spine has moved on)
          const d = Math.max(0, reach) - i;
          const dim =
            d <= 0
              ? 1
              : d <= 1
                ? 1 - 0.55 * d
                : Math.max(0, 0.45 * (2 - d) * 2 - 0.45);
          el.style.opacity = (k * Math.max(0, dim)).toFixed(2);
        });
      };
    },
  };

  // ---------- archive: a warm dark backdrop ----------
  S.archive = (p) => ({
    world: "",
    screen: "",
    under: `<div class="${p}-xar"></div>`,
    css: `
      .${p}-xar { position: absolute; inset: 0; background:
        repeating-linear-gradient(90deg, rgba(255,230,190,0.015) 0 2px, rgba(0,0,0,0) 2px 9px),
        radial-gradient(ellipse 85% 75% at 50% 42%, #3a2c1d 0%, #21180f 60%, #120c07 100%); }`,
    bg: "#1a130c",
    ambience: false,
  });
})();
