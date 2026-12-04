/* The whiteboard pack: a `sketch` element and a `whiteboard` set. Only pages of episodes that
   use one load this file, so other projects are unchanged.
   - sketch: marker drawings that appear stroke by stroke, one item after another: handwritten
     `text` (written left to right), an `icon` (its strokes traced in turn), an `arrow`, a
     `circle` around something, an `underline`, a rough `box`, a `check` or a `cross`. A hand
     holding a marker follows the tip while it draws and moves between items (`hand: false`
     leaves it out). Every item's x, y is its centre, in the element's box.
   - whiteboard: a white board with a thin aluminium frame and faint ghosts of erased marker.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const S = (window.COMPOSE_SETS = window.COMPOSE_SETS || {});
  const MARKER = {
    black: "#22232a",
    blue: "#1f5fd1",
    red: "#d9362f",
    green: "#2b8a3e",
    orange: "#e8590c",
    purple: "#7048e8",
  };
  const ink = (c, h, fallback) => MARKER[c] || h.color(c, fallback);
  const f = (v) => v.toFixed(1);
  // a deterministic wobble, so the same item always draws the same line
  const wob = (i, k) => Math.sin(i * 12.9898 + k * 78.233) * 0.5;

  // ---------- the paths of the overlay strokes ----------
  const ring = (it, i) => {
    const rx = (it.w || 160) / 2,
      ry = (it.h || it.w || 160) / 2;
    const pts = [];
    for (let s = 0; s <= 44; s++) {
      const a = -1.9 + (s / 44) * Math.PI * 2.15;
      const g = 1 + 0.07 * (s / 44) + 0.02 * wob(i, s);
      pts.push([it.x + Math.cos(a) * rx * g, it.y + Math.sin(a) * ry * g]);
    }
    return pts.map((q, s) => `${s ? "L" : "M"}${f(q[0])} ${f(q[1])}`).join(" ");
  };
  const under = (it, i) => {
    const w = it.w || 300,
      x0 = it.x - w / 2;
    const pts = [];
    for (let s = 0; s <= 12; s++)
      pts.push([x0 + (w * s) / 12, it.y + Math.sin(s * 1.3 + i) * 3]);
    return pts.map((q, s) => `${s ? "L" : "M"}${f(q[0])} ${f(q[1])}`).join(" ");
  };
  const rough = (it, i) => {
    const w = it.w || 240,
      hh = it.h || 140,
      x0 = it.x - w / 2,
      y0 = it.y - hh / 2,
      o = 8;
    const j = (k) => wob(i, k) * 6;
    return `M${f(x0 - o)} ${f(y0 + j(1))} L${f(x0 + w + o)} ${f(y0 + j(2))} M${f(x0 + w + j(3))} ${f(y0 - o)} L${f(x0 + w + j(4))} ${f(y0 + hh + o)} M${f(x0 + w + o)} ${f(y0 + hh + j(5))} L${f(x0 - o)} ${f(y0 + hh + j(6))} M${f(x0 + j(7))} ${f(y0 + hh + o)} L${f(x0 + j(8))} ${f(y0 - o)}`;
  };
  const arrow = (it) => {
    const [x1, y1] = it.to || [it.x + 200, it.y];
    const dx = x1 - it.x,
      dy = y1 - it.y,
      len = Math.hypot(dx, dy) || 1;
    const bend = (it.bend != null ? it.bend : 0.12) * len;
    const mx = (it.x + x1) / 2 - (dy / len) * bend,
      my = (it.y + y1) / 2 + (dx / len) * bend;
    // the head follows the shaft's direction at its end
    const ax = x1 - mx,
      ay = y1 - my,
      al = Math.hypot(ax, ay) || 1;
    const hd = Math.min(34, len * 0.3),
      ux = ax / al,
      uy = ay / al;
    const wing = (s) =>
      `M${f(x1)} ${f(y1)} L${f(x1 - hd * (ux * 0.87 - s * uy * 0.5))} ${f(y1 - hd * (uy * 0.87 + s * ux * 0.5))}`;
    return [
      `M${f(it.x)} ${f(it.y)} Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}`,
      wing(1),
      wing(-1),
    ];
  };
  const tick = (it) => {
    const s = (it.w || 80) / 2;
    return `M${f(it.x - s)} ${f(it.y)} L${f(it.x - s * 0.25)} ${f(it.y + s * 0.7)} L${f(it.x + s)} ${f(it.y - s * 0.8)}`;
  };
  const cross = (it) => {
    const s = (it.w || 80) / 2;
    return [
      `M${f(it.x - s)} ${f(it.y - s)} L${f(it.x + s)} ${f(it.y + s)}`,
      `M${f(it.x + s)} ${f(it.y - s)} L${f(it.x - s)} ${f(it.y + s)}`,
    ];
  };
  const strokesOf = (it, i) => {
    switch (it.draw) {
      case "arrow":
        return arrow(it);
      case "circle":
        return [ring(it, i)];
      case "underline":
        return [under(it, i)];
      case "box":
        return [rough(it, i)];
      case "check":
        return [tick(it)];
      case "cross":
        return cross(it);
      default:
        return [];
    }
  };
  const DUR = {
    icon: 1.1,
    arrow: 0.6,
    circle: 0.7,
    underline: 0.45,
    box: 0.8,
    check: 0.35,
    cross: 0.45,
  };

  // the hand: a marker held from above, its tip at (0, 0)
  const handSvg = (col, k) =>
    `<svg width="${f(260 * k)}" height="${f(300 * k)}" viewBox="-60 -270 260 300" style="position:absolute;left:${f(-60 * k)}px;top:${f(-270 * k)}px;overflow:visible"><g transform="rotate(28)">
      <path d="M0 0 L-8 -20 L8 -20 Z" fill="#33343c"/>
      <rect x="-13" y="-34" width="26" height="16" rx="3" fill="${col}"/>
      <rect x="-15" y="-150" width="30" height="120" rx="8" fill="#f2f3f5" stroke="#b8bcc6" stroke-width="2"/>
      <rect x="-15" y="-112" width="30" height="34" fill="${col}"/>
      <rect x="-17" y="-206" width="34" height="60" rx="9" fill="${col}"/>
      <ellipse cx="-14" cy="-62" rx="14" ry="25" fill="#f2c49b" stroke="#a9754d" stroke-width="2.5" transform="rotate(-18 -14 -62)"/>
      <ellipse cx="16" cy="-58" rx="13" ry="28" fill="#f2c49b" stroke="#a9754d" stroke-width="2.5" transform="rotate(10 16 -58)"/>
      <path d="M-30 -96 C-40 -150 10 -176 54 -150 C82 -132 78 -88 46 -70 C20 -58 -20 -64 -30 -96 Z" fill="#f2c49b" stroke="#a9754d" stroke-width="2.5"/>
      <path d="M18 -160 L60 -250 L130 -214 L82 -128 Z" fill="#3b5bdb"/>
      <path d="M18 -160 L82 -128" stroke="#2f4ab8" stroke-width="10" stroke-linecap="round"/>
    </g></svg>`;

  X.sketch = {
    css: (p) => `
      .${p}-xsk { position: relative; font-family: Caveat, "Segoe Print", cursive; font-weight: 700; }
      .${p}-xskt { position: absolute; left: 0; top: 0; white-space: nowrap; line-height: 1; }
      .${p}-xski { position: absolute; left: 0; top: 0; }
      .${p}-xskh { position: absolute; left: 0; top: 0; width: 0; height: 0; filter: drop-shadow(6px 10px 8px rgba(0,0,0,0.22)); }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 800;
      const def = e.color || "black";
      const sw = e.stroke || 6;
      const items = e.items || [];
      const svg = items
        .map((it, i) =>
          strokesOf(it, i)
            .map(
              (d) =>
                `<path data-ks="${i}" d="${d}" fill="none" stroke="${ink(it.color || def, h, "#22232a")}" stroke-width="${it.weight || sw}" stroke-linecap="round" stroke-linejoin="round"/>`,
            )
            .join(""),
        )
        .join("");
      const html = items
        .map((it, i) => {
          const col = ink(it.color || def, h, "#22232a");
          if (it.draw === "text") {
            const size = it.size || e.size || 56;
            return `<div class="${p}-xskt" data-kt="${i}" style="font-size:${size}px;color:${col};transform:translate(${f(it.x)}px,${f(it.y)}px) translate(-50%,-55%)">${h.esc(it.text || "")}</div>`;
          }
          if (it.draw === "icon") {
            const px = it.size || 120;
            return `<div class="${p}-xski" data-ki="${i}" style="color:${col};transform:translate(${f(it.x - px / 2)}px,${f(it.y - px / 2)}px)">${h.icon(it.icon || "post", px, it.weight ? (it.weight * 24) / px : 2.1)}</div>`;
          }
          return "";
        })
        .join("");
      const hk =
        e.handSize || Math.max(0.45, Math.min(1.1, Math.min(W, H) / 900));
      const hand =
        e.hand === false
          ? ""
          : `<div class="${p}-xskh" data-kh style="opacity:0">${handSvg(ink(def, h, "#22232a"), hk)}</div>`;
      return `<div class="${p}-xsk" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible">${svg}</svg>${html}${hand}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1600,
        H = e.h || 800;
      const items = (e.items || []).map((it, i) => {
        const o = { it, i, strokes: [], text: null, w: 0 };
        if (it.draw === "text") {
          o.text = node.querySelector(`[data-kt="${i}"]`);
          o.w = o.text ? o.text.offsetWidth : 0;
          o.hgt = o.text ? o.text.offsetHeight : 0;
        } else {
          const host =
            it.draw === "icon" ? node.querySelector(`[data-ki="${i}"]`) : node;
          const shapes =
            it.draw === "icon"
              ? host
                ? Array.from(
                    host.querySelectorAll(
                      "path,circle,line,rect,polyline,polygon,ellipse",
                    ),
                  )
                : []
              : Array.from(node.querySelectorAll(`[data-ks="${i}"]`));
          const px = it.size || 120;
          let acc = 0;
          shapes.forEach((el) => {
            let len = 0;
            try {
              len = el.getTotalLength();
            } catch {
              len = 0;
            }
            const filled =
              el.getAttribute("fill") && el.getAttribute("fill") !== "none";
            o.strokes.push({ el, len, a: acc, filled });
            acc += Math.max(1, len);
            el.style.strokeDasharray = `${f(len + 1)} ${f(len + 2)}`;
            el.style.strokeDashoffset = f(len + 1);
            if (filled) el.style.fillOpacity = "0";
          });
          o.total = Math.max(1, acc);
          // a point along the drawing, in the element's box
          o.map =
            it.draw === "icon"
              ? (q) => [
                  it.x - px / 2 + (q.x * px) / 24,
                  it.y - px / 2 + (q.y * px) / 24,
                ]
              : (q) => [q.x, q.y];
        }
        const n = (it.text || "").length;
        o.dur =
          it.dur ||
          (it.draw === "text"
            ? Math.max(0.5, Math.min(2.4, n * 0.07))
            : DUR[it.draw] || 0.6);
        return o;
      });
      // one after another: an item starts at its beat, but never before the one before ends
      let prev = c.tIn + 0.3;
      items.forEach((o) => {
        o.s = Math.max(c.T(o.it.at, prev), prev);
        o.e = o.s + o.dur;
        prev = o.e + 0.12;
      });
      const tip = (o, k) => {
        if (o.text) {
          const x0 = o.it.x - o.w / 2;
          return [x0 + o.w * k, o.it.y + o.hgt * 0.12];
        }
        if (!o.strokes.length) return [o.it.x, o.it.y];
        const d = o.total * Math.max(0, Math.min(1, k));
        let s = o.strokes[0];
        for (const q of o.strokes) if (q.a <= d) s = q;
        try {
          return o.map(s.el.getPointAtLength(Math.min(s.len, d - s.a)));
        } catch {
          return [o.it.x, o.it.y];
        }
      };
      items.forEach((o) => {
        o.p0 = tip(o, 0);
        o.p1 = tip(o, 1);
      });
      const hand = node.querySelector("[data-kh]");
      const off = [W + 160, H + 260];
      const lerp = (a, b, k) => [
        a[0] + (b[0] - a[0]) * k,
        a[1] + (b[1] - a[1]) * k,
      ];
      return (t) => {
        let pos = null;
        items.forEach((o) => {
          const k = c.tw(t, o.s, o.e, o.text ? c.E.lin : c.E.io3);
          if (o.text) {
            o.text.style.clipPath = `inset(-20% ${f(100 - 115 * k)}% -30% -8%)`;
          } else {
            const d = o.total * k;
            o.strokes.forEach((q) => {
              const kk = Math.max(
                0,
                Math.min(1, (d - q.a) / Math.max(1, q.len)),
              );
              q.el.style.strokeDashoffset = f((q.len + 1) * (1 - kk));
              if (q.filled) q.el.style.fillOpacity = kk >= 1 ? "1" : "0";
            });
          }
          if (t >= o.s && t <= o.e) {
            pos = tip(o, k);
            // a writing hand bobs with the letters
            if (o.text) pos = [pos[0], pos[1] + Math.sin(t * 34) * 5];
          }
        });
        if (!hand || !items.length) return;
        if (!pos) {
          const fst = items[0],
            lst = items[items.length - 1];
          if (t < fst.s) {
            const k = c.E.io3(
              Math.max(0, Math.min(1, (t - (fst.s - 0.6)) / 0.6)),
            );
            pos = lerp(off, fst.p0, k);
          } else if (t > lst.e) {
            const k = c.E.io3(Math.max(0, Math.min(1, (t - lst.e) / 0.7)));
            pos = lerp(lst.p1, off, k);
          } else {
            const i = items.findIndex((o) => o.s > t);
            const a = items[i - 1],
              b = items[i];
            const gap = Math.min(0.45, b.s - a.e);
            const k = c.E.io3(
              Math.max(0, Math.min(1, (t - (b.s - gap)) / Math.max(0.05, gap))),
            );
            pos = lerp(a.p1, b.p0, k);
            pos[1] -= Math.sin(Math.PI * k) * 40;
          }
        }
        const live =
          t > items[0].s - 0.6 && t < items[items.length - 1].e + 0.7;
        hand.style.opacity = live ? "1" : "0";
        hand.style.transform = `translate(${f(pos[0])}px,${f(pos[1])}px)`;
      };
    },
  };

  // ---------- whiteboard: a white board in a thin aluminium frame ----------
  S.whiteboard = (p) => ({
    world: "",
    screen: "",
    under: `<div class="${p}-xwb"></div><svg class="${p}-xwg" viewBox="0 0 1920 1080" preserveAspectRatio="none"><path d="M220 260 C420 200 640 330 860 250" /><path d="M1180 760 C1320 700 1500 820 1680 740"/><path d="M300 820 L620 790"/><path d="M1300 210 C1380 180 1460 260 1540 220"/></svg><div class="${p}-xwf"></div>`,
    css: `
      .${p}-xwb { position: absolute; inset: 0; background:
        linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.65) 42%, rgba(255,255,255,0) 54%),
        radial-gradient(ellipse 90% 85% at 50% 45%, #fcfcfa 0%, #f3f4f1 65%, #e7e8e4 100%); }
      .${p}-xwg { position: absolute; inset: 0; width: 100%; height: 100%; }
      .${p}-xwg path { fill: none; stroke: rgba(80,90,110,0.06); stroke-width: 26; stroke-linecap: round; filter: blur(6px); }
      .${p}-xwf { position: absolute; inset: 0; box-shadow: inset 0 0 0 14px #c8cbd1, inset 0 0 0 16px #a9adb5, inset 0 0 40px 18px rgba(0,0,0,0.08); }`,
    bg: "#f3f4f1",
    ambience: false,
  });
})();
