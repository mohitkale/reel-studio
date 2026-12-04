/* The data race pack: a `race` element. Only pages of episodes that use it load this file, so
   other projects are unchanged.
   A table of (entity, period, value) rows, from `rows` or `csv`, plays over the scene: the
   periods pass from `in` to `until` (default the end of the last line), values grow smoothly
   between them and the entities overtake each other. `style` "bars" (default): the top `top`
   as ranked bars with value labels, flags or icons, a big period counter and a commentary line
   per period. `style` "map": a dotted world map whose land fills around each entity's point
   (`lon`, `lat`) in its colour, brighter as its value grows, beside a small leaderboard.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const PAL = [
    "#4f8cff",
    "#ff5c8a",
    "#ffd43b",
    "#3ddc84",
    "#a78bff",
    "#ff9f43",
    "#22d3ee",
    "#f783ac",
    "#94d82d",
    "#e599f7",
    "#ffa8a8",
    "#63e6be",
  ];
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

  /** The table: periods in order of first appearance, and each entity's value per period. */
  const table = (e) => {
    let rows = e.rows || [];
    if (!rows.length && e.csv) {
      const lines = e.csv.trim().split(/\r?\n/);
      const head = lines[0].split(",").map((s) => s.trim().toLowerCase());
      const ix = (k) => head.indexOf(k);
      rows = lines.slice(1).map((l) => {
        const cells = l.split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
        return {
          entity: cells[ix("entity")],
          period: cells[ix("period")],
          value: +cells[ix("value")],
        };
      });
    }
    const periods = [],
      names = [];
    rows.forEach((r) => {
      const p = String(r.period);
      if (!periods.includes(p)) periods.push(p);
      if (!names.includes(r.entity)) names.push(r.entity);
    });
    const meta = Object.fromEntries((e.entities || []).map((m) => [m.name, m]));
    const ents = names.map((name, k) => {
      const vals = periods.map(() => null);
      rows.forEach((r) => {
        if (r.entity === name)
          vals[periods.indexOf(String(r.period))] = +r.value || 0;
      });
      // a gap carries the last value on (0 before the first)
      let last = 0;
      for (let i = 0; i < vals.length; i++)
        vals[i] = vals[i] == null ? last : (last = vals[i]);
      const m = meta[name] || {};
      return {
        name,
        vals,
        color: m.color,
        icon: m.icon,
        flag: m.flag,
        lon: m.lon,
        lat: m.lat,
        k,
      };
    });
    // each entity's rank at every period (0 is first)
    const ranks = periods.map((_, i) => {
      const order = ents
        .map((x, k) => k)
        .sort((a, b) => ents[b].vals[i] - ents[a].vals[i] || a - b);
      const r = [];
      order.forEach((k, pos) => (r[k] = pos));
      return r;
    });
    return { periods, ents, ranks };
  };
  const fmt = (v, e) =>
    `${e.prefix || ""}${v.toLocaleString("en-US", { minimumFractionDigits: e.decimals || 0, maximumFractionDigits: e.decimals || 0 })}${e.suffix || ""}`;
  const smooth = (q) => q * q * (3 - 2 * q);

  X.race = {
    css: (p) => `
      .${p}-xrc { position: relative; font-family: Inter, "Segoe UI", Roboto, sans-serif; color: #f4f5fa; }
      .${p}-xrcr { position: absolute; left: 0; display: flex; align-items: center; will-change: transform; }
      .${p}-xrcn { flex: none; text-align: right; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .${p}-xrcb { position: relative; height: 100%; border-radius: 0 0.3em 0.3em 0; display: flex; align-items: center; justify-content: flex-end; }
      .${p}-xrcf { position: absolute; right: 0.25em; display: flex; align-items: center; justify-content: center; }
      .${p}-xrcv { margin-left: 0.45em; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .${p}-xrcp { position: absolute; right: 0; font-family: "Bebas Neue", sans-serif; line-height: 0.85; opacity: 0.85; text-align: right; }
      .${p}-xrcc { position: absolute; left: 0; right: 0; font-style: italic; color: #c9ccd8; text-align: center; }
      .${p}-xrcl { position: absolute; display: flex; flex-direction: column; gap: 0.35em; font-size: 1em; }
      .${p}-xrcl div { display: flex; align-items: center; gap: 0.5em; white-space: nowrap; }
      .${p}-xrcl i { width: 0.8em; height: 0.8em; border-radius: 50%; flex: none; }`,
    markup: (e, p, h) => {
      const W = e.w || 1500,
        H = e.h || 760,
        size = e.size || Math.round(Math.min(W, H) / 26);
      const T = table(e);
      e.__t = T;
      const colOf = (x) => h.color(x.color, PAL[x.k % PAL.length]);
      const comm =
        e.commentary && e.commentary.length ? Math.round(size * 2.2) : 0;
      if (e.style === "map") {
        // tall boxes stack the map over the leaderboard; wide ones put them side by side
        const tall = H > W * 0.9;
        const mapW = tall ? W : Math.round(W * 0.72),
          mapH = Math.round(Math.min(H - comm, mapW / 2.2));
        const step = Math.max(8, Math.round(mapW / 110));
        const dots = [];
        for (let y = step / 2; y < mapH; y += step)
          for (let x = step / 2; x < mapW; x += step) {
            const lon = (x / mapW) * 360 - 180,
              lat = 75 - (y / mapH) * 130;
            if (!isLand(lon, lat)) continue;
            // the entity whose point is nearest, within its reach
            let own = -1,
              best = (e.reach || 14) ** 2;
            T.ents.forEach((x0, k) => {
              if (x0.lon == null) return;
              const d = (lon - x0.lon) ** 2 + ((lat - x0.lat) * 1.3) ** 2;
              if (d < best) {
                best = d;
                own = k;
              }
            });
            dots.push(
              `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(step * 0.36).toFixed(1)}" fill="${own >= 0 ? colOf(T.ents[own]) : "#2b3146"}"${own >= 0 ? ` data-md="${own}" opacity="0.15"` : ""}/>`,
            );
          }
        const board = T.ents
          .map(
            (x, k) =>
              `<div data-lb="${k}"><i style="background:${colOf(x)}"></i>${x.flag ? `${h.esc(x.flag)} ` : ""}<b>${h.esc(x.name)}</b><span data-lv style="margin-left:auto;padding-left:0.6em;opacity:0.85"></span></div>`,
          )
          .join("");
        return `<div class="${p}-xrc" style="width:${W}px;height:${H}px;font-size:${size}px"><svg width="${mapW}" height="${mapH}" style="position:absolute;left:0;top:${tall ? 0 : Math.round((H - comm - mapH) / 2)}px">${dots.join("")}</svg><div class="${p}-xrcl" data-lbs style="${tall ? `left:0;top:${mapH + size}px;width:${Math.round(W * 0.6)}px` : `left:${mapW + size}px;top:${size}px;width:${W - mapW - size}px`}">${board}</div><div class="${p}-xrcp" data-pc style="bottom:${comm + size * 0.2}px;font-size:${size * 3.2}px"></div>${comm ? `<div class="${p}-xrcc" data-cm style="bottom:0;font-size:${size}px"></div>` : ""}</div>`;
      }
      const top = Math.min(e.top || 8, T.ents.length);
      const rowH = Math.floor((H - comm) / top);
      const nameW = Math.round(W * (e.nameWidth || 0.2));
      const rows = T.ents
        .map((x) => {
          const col = colOf(x);
          const badge = x.flag
            ? `<span style="font-size:${Math.round(rowH * 0.5)}px">${h.esc(x.flag)}</span>`
            : x.icon
              ? h.icon(x.icon, Math.round(rowH * 0.48), 2)
              : "";
          return `<div class="${p}-xrcr" data-rr style="top:0;height:${Math.round(rowH * 0.78)}px;width:${W}px;opacity:0"><div class="${p}-xrcn" style="width:${nameW}px;padding-right:0.5em">${h.esc(x.name)}</div><div class="${p}-xrcb" data-rb style="background:${col};width:0"><div class="${p}-xrcf" style="color:#14151c">${badge}</div></div><div class="${p}-xrcv" data-rv></div></div>`;
        })
        .join("");
      e.__rowH = rowH;
      e.__nameW = nameW;
      return `<div class="${p}-xrc" style="width:${W}px;height:${H}px;font-size:${size}px">${rows}<div class="${p}-xrcp" data-pc style="bottom:${comm + rowH * 0.3}px;font-size:${Math.round(Math.min(rowH * 1.6, size * 4.2))}px"></div>${comm ? `<div class="${p}-xrcc" data-cm style="bottom:0;font-size:${size}px"></div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const T = e.__t;
      const P = T.periods.length;
      const t0 = c.tIn + 0.4;
      const last = c.lines[c.lines.length - 1];
      const t1 = Math.max(t0 + 0.5, c.T(e.until, last ? last.end : c.DUR - 1));
      // the period position at t: 0 .. P-1, with a short hold on each period
      const pos = (t) => {
        const q = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) * (P - 1);
        const i = Math.floor(q),
          f = q - i;
        return i + smooth(Math.max(0, Math.min(1, (f - 0.15) / 0.85)));
      };
      const valAt = (x, q) => {
        const i = Math.min(P - 1, Math.floor(q)),
          j = Math.min(P - 1, i + 1);
        return x.vals[i] + (x.vals[j] - x.vals[i]) * (q - i);
      };
      const rankAt = (k, q) => {
        const i = Math.min(P - 1, Math.floor(q)),
          j = Math.min(P - 1, i + 1);
        return T.ranks[i][k] + (T.ranks[j][k] - T.ranks[i][k]) * smooth(q - i);
      };
      const pc = node.querySelector("[data-pc]"),
        cm = node.querySelector("[data-cm]");
      const notes = (e.commentary || []).map((n) => ({
        i: T.periods.indexOf(String(n.period)),
        text: n.text,
      }));
      const counter = (q) => {
        const i = Math.min(P - 1, Math.round(q));
        if (pc) pc.textContent = T.periods[i];
        if (cm) {
          const n = notes.filter((x) => x.i >= 0 && x.i <= i).pop();
          cm.textContent = n ? n.text : "";
          // a new note fades in as its period arrives
          cm.style.opacity = n
            ? Math.max(0, Math.min(1, (q - n.i + 0.4) / 0.4)).toFixed(2)
            : "0";
        }
      };
      if (e.style === "map") {
        const dots = Array.from(node.querySelectorAll("[data-md]"));
        const board = Array.from(node.querySelectorAll("[data-lb]"));
        return (t) => {
          const q = pos(t);
          const vals = T.ents.map((x) => valAt(x, q));
          const max = Math.max(1e-9, ...vals);
          dots.forEach((d) => {
            const v = vals[+d.dataset.md] / max;
            d.setAttribute("opacity", (0.15 + 0.85 * v).toFixed(3));
          });
          const order = T.ents
            .map((_, k) => k)
            .sort((a, b) => vals[b] - vals[a]);
          board.forEach((b) => {
            const k = +b.dataset.lb,
              r = order.indexOf(k);
            b.style.order = String(r);
            b.style.opacity = r < (e.top || 6) ? "1" : "0";
            b.style.display = r < (e.top || 6) ? "flex" : "none";
            b.querySelector("[data-lv]").textContent = fmt(vals[k], e);
          });
          counter(q);
        };
      }
      const rows = Array.from(node.querySelectorAll("[data-rr]")).map((el) => ({
        el,
        bar: el.querySelector("[data-rb]"),
        val: el.querySelector("[data-rv]"),
      }));
      const top = Math.min(e.top || 8, T.ents.length);
      const rowH = e.__rowH,
        barW = (e.w || 1500) - e.__nameW - (e.w || 1500) * 0.14;
      return (t) => {
        const q = pos(t);
        const vals = T.ents.map((x) => valAt(x, q));
        const shown = T.ents.map((_, k) => rankAt(k, q));
        const max = Math.max(1e-9, ...vals);
        rows.forEach((r, k) => {
          const rank = shown[k];
          const a = c.tw(t, c.tIn + k * 0.04, c.tIn + 0.4 + k * 0.04);
          r.el.style.transform = `translateY(${(rank * rowH).toFixed(1)}px)`;
          r.el.style.opacity = (
            a * Math.max(0, Math.min(1, top - rank))
          ).toFixed(3);
          r.bar.style.width = `${Math.max(2, (vals[k] / max) * barW).toFixed(1)}px`;
          r.val.textContent = fmt(vals[k], e);
        });
        counter(q);
      };
    },
  };
})();
