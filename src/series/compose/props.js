/* General-purpose props for series scenes, so a new idea needs JSON rather than a new one-off
   element. Only pages of episodes that use one load this file, so other projects are unchanged.
   - meter:  a bar, ring or dial that fills to `value` of `max` by `until`, moves again on
             `steps`, turns red past `limit`, with `marks` (rebuilds gauge and progress).
   - device: a phone, tablet, laptop, TV or watch with any content on its screen: a title and
             badge, rows that arrive on beats (one can light up), a big line of text or an icon,
             and a notification that drops in (rebuilds phone).
   - place:  a house, shop, office or tower with lit windows and named spots that carry a
             badge (lock, check, cross, alert, dot) which turns green with a tick (`check`) or red
             with a cross (`cross`) on its beat (rebuilds house).
   - prop:   any icon with a label, states that change its icon, colour or label on beats, and
             a motion (float, spin, shake, pulse, bounce, swing).
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const GREEN = "#3ddc84",
    RED = "#ff4d5e",
    AMBER = "#ffc857";
  const hex = (c) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(c || "");
    if (!m) return [79, 140, 255];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mix = (a, b, k) => {
    const x = hex(a),
      y = hex(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`;
  };
  const fmt = (v, unit) =>
    `${Math.round(v).toLocaleString("en-US")}${unit == null ? "" : unit}`;
  const TICK = `<svg width="60%" height="60%" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#0d2a1a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const CROSS = `<svg width="55%" height="55%" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#2a0d12" stroke-width="3.4" stroke-linecap="round"/></svg>`;
  const LOCK = (s, col) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>`;

  // ---------- meter ----------
  // the value at t: from `start` to `value` by `until`, then each step in turn
  const meterValue = (e, c) => {
    const until = c.T(e.until, c.tIn + 1.6);
    const steps = (e.steps || []).map((s) => ({
      t: c.T(s.at, 0),
      v: s.value,
      d: s.dur || 0.8,
    }));
    const v0 = e.start || 0,
      v1 = e.value != null ? e.value : 0;
    return (t) => {
      let v =
        v0 +
        (v1 - v0) * c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3);
      steps.forEach((s) => {
        v += (s.v - v) * c.tw(t, s.t, s.t + s.d, c.E.io3);
      });
      return v;
    };
  };
  X.meter = {
    css: (p) => `
      .${p}-mtl { font-size: 30px; color: #f2f3f7; letter-spacing: 0.04em; white-space: nowrap; }
      .${p}-mtv { color: #f2f3f7; white-space: nowrap; }
      .${p}-mtk { position: absolute; font-size: 20px; color: #9aa3b8; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const style = e.style || "bar";
      const col = h.color(e.color, "#4f8cff");
      const max = e.max || 100;
      const label = e.label
        ? `<div class="${p}-mtl mono">${h.esc(e.label)}</div>`
        : "";
      if (style === "bar") {
        const W = e.w || 800,
          H = e.h || 56;
        const marks = (e.marks || [])
          .map(
            (m) =>
              `<i style="position:absolute;left:${((W * m.value) / max).toFixed(1)}px;top:-8px;width:3px;height:${H + 16}px;background:#9aa3b8;opacity:0.7"></i>${m.label ? `<span class="${p}-mtk mono" style="left:${((W * m.value) / max).toFixed(1)}px;top:${H + 14}px">${h.esc(m.label)}</span>` : ""}`,
          )
          .join("");
        return `<div style="width:${W + 180}px">${label}<div style="display:flex;align-items:center;gap:24px;margin-top:${e.label ? 16 : 0}px"><div style="position:relative;width:${W}px;height:${H}px;border-radius:${H / 2}px;background:#1b2030;box-shadow:inset 0 0 0 2px #2c3348"><div data-mf style="position:absolute;left:0;top:0;height:100%;width:0;border-radius:${H / 2}px;background:${col}"></div>${marks}</div>${e.showValue === false ? "" : `<div class="${p}-mtv bebas" data-mv style="font-size:${Math.max(40, H)}px">0</div>`}</div></div>`;
      }
      if (style === "ring") {
        const R = e.r || 160,
          sw = Math.max(14, R * 0.16);
        return `<div style="position:relative;width:${2 * R}px;height:${2 * R}px"><svg width="${2 * R}" height="${2 * R}" style="position:absolute;left:0;top:0;transform:rotate(-90deg)"><circle cx="${R}" cy="${R}" r="${R - sw / 2}" fill="none" stroke="#1b2030" stroke-width="${sw}"/><circle data-mf cx="${R}" cy="${R}" r="${R - sw / 2}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>${e.showValue === false ? "" : `<div class="${p}-mtv bebas" data-mv style="position:absolute;left:0;top:0;width:100%;line-height:${2 * R}px;text-align:center;font-size:${Math.round(R * 0.5)}px">0</div>`}</div>${e.label ? `<div class="${p}-mtl mono" style="width:${2 * R}px;text-align:center;margin-top:18px">${h.esc(e.label)}</div>` : ""}`;
      }
      // dial: a half arc with a needle (green to red when `scale` is "down")
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const pt = (k, rad) => [
        cx + rad * Math.cos(Math.PI * (1 + k)),
        cy + rad * Math.sin(Math.PI * (1 + k)),
      ];
      const [x0, y0] = pt(0, R),
        [x1, y1] = pt(1, R);
      const arc = `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      const id = `${p}-mg${e.__i}`;
      const stops =
        e.scale === "down" ? [GREEN, AMBER, RED] : [RED, AMBER, GREEN];
      const ticks = Array.from({ length: 21 }, (_, k) => {
        const [a0, b0] = pt(k / 20, R - 50),
          [a1, b1] = pt(k / 20, R - (k % 5 ? 64 : 78));
        return `<line x1="${a0.toFixed(1)}" y1="${b0.toFixed(1)}" x2="${a1.toFixed(1)}" y2="${b1.toFixed(1)}" stroke="#4a5068" stroke-width="${k % 5 ? 2 : 4}"/>`;
      }).join("");
      const marks = (e.marks || [])
        .map((m, i) => {
          const k = m.value / max,
            [a0, b0] = pt(k, R - 40),
            [a1, b1] = pt(k, R + 34),
            [lx, ly] = pt(k, R + 70);
          const c0 = i ? "#9aa3b8" : RED;
          return `<line x1="${a0.toFixed(1)}" y1="${b0.toFixed(1)}" x2="${a1.toFixed(1)}" y2="${b1.toFixed(1)}" stroke="${c0}" stroke-width="8" stroke-linecap="round"/>${m.label ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="26" font-weight="700" fill="${c0}">${h.esc(m.label)}</text>` : ""}`;
        })
        .join("");
      const ls = 40;
      return `<svg width="${2 * cx}" height="${cy + 90 + (e.label ? ls + 30 : 0)}" style="overflow:visible"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="0.5" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></linearGradient></defs>
        <path d="${arc}" fill="none" stroke="#1e2232" stroke-width="54" stroke-linecap="round"/>
        <path data-mf d="${arc}" fill="none" stroke="${e.color ? col : `url(#${id})`}" stroke-width="54" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
        ${ticks}${marks}
        ${e.from ? `<text x="${cx - R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.from)}</text>` : ""}
        ${e.to ? `<text x="${cx + R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.to)}</text>` : ""}
        <g data-mn transform="translate(${cx} ${cy}) rotate(-90)"><path d="M-10 0 L0 -${R - 80} L10 0 Z" fill="#f2f3f7"/><circle r="22" fill="#f2f3f7"/><circle r="9" fill="#1e2232"/></g>
        ${e.label ? `<text x="${cx}" y="${cy + 100 + ls}" text-anchor="middle" font-family="Bebas Neue" font-size="${ls}" letter-spacing="2" fill="#f2f3f7">${h.esc(e.label)}</text>` : ""}</svg>
        ${
          e.showValue === false
            ? ""
            : (() => {
                // beside the arc, where the needle lands
                const [vx, vy] = pt(Math.min(1, (e.value || 0) / max), R + 80);
                return `<div class="${p}-mtv bebas" data-mv style="position:absolute;left:${vx.toFixed(0)}px;top:${vy.toFixed(0)}px;transform:translate(-50%,-50%);font-size:56px">0</div>`;
              })()
        }`;
    },
    setup: (node, e, c) => {
      const style = e.style || "bar";
      const max = e.max || 100;
      const fill = node.querySelector("[data-mf]"),
        val = node.querySelector("[data-mv]"),
        needle = node.querySelector("[data-mn]");
      const col = c.color(e.color, "#4f8cff");
      const R = e.r || 310;
      const unit = e.unit != null ? e.unit : max === 100 ? "%" : "";
      const at = meterValue(e, c);
      return (t) => {
        const v = at(t),
          k = Math.max(0, Math.min(1, v / max));
        const over = e.limit != null && v > e.limit;
        if (style === "bar") {
          fill.style.width = `${(k * 100).toFixed(2)}%`;
          fill.style.background = over ? RED : col;
          fill.style.boxShadow = over ? `0 0 24px ${RED}` : "";
        } else {
          fill.setAttribute("stroke-dashoffset", (100 - 100 * k).toFixed(2));
          if (over) fill.setAttribute("stroke", RED);
          else if (style === "ring" || e.color)
            fill.setAttribute("stroke", col);
        }
        if (needle)
          needle.setAttribute(
            "transform",
            `translate(${R + 40} ${R + 40}) rotate(${(-90 + 180 * k).toFixed(2)})`,
          );
        if (val) {
          val.textContent = (e.prefix || "") + fmt(v, unit);
          val.style.color = over ? RED : "";
        }
      };
    },
  };

  // ---------- device ----------
  const DEV = {
    phone: { w: 340, h: 640, r: 46, b: 9 },
    tablet: { w: 560, h: 760, r: 34, b: 14 },
    laptop: { w: 760, h: 470, r: 14, b: 12 },
    tv: { w: 960, h: 540, r: 10, b: 14 },
    watch: { w: 220, h: 260, r: 60, b: 12 },
  };
  const THEMES = {
    dark: {
      bg: "linear-gradient(180deg, #141824, #0b0d14)",
      frame: "#20242f",
      row: "#1b2133",
      rowBd: "#2f3650",
      ink: "#f2f3f7",
      accent: "#4f8cff",
    },
    warm: {
      bg: "linear-gradient(180deg, #1d1712, #120d09)",
      frame: "#3a2f26",
      row: "#2a2119",
      rowBd: "#4a3b2e",
      ink: "#f2e6d6",
      accent: "#ffb35c",
    },
    light: {
      bg: "linear-gradient(180deg, #f6f7fb, #e8ebf3)",
      frame: "#1b1f2a",
      row: "#ffffff",
      rowBd: "#d5dae6",
      ink: "#1b1f2a",
      accent: "#2f6bff",
    },
  };
  X.device = {
    enter: "rise",
    css: (p) => `
      .${p}-dv { position: relative; border-style: solid; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; box-sizing: content-box; }
      .${p}-dvisl { position: absolute; left: 50%; top: 10px; width: 90px; height: 24px; margin-left: -45px; border-radius: 12px; background: #000; z-index: 3; }
      .${p}-dvt { position: absolute; left: 22px; top: 44px; font-family: "Archivo Black", sans-serif; font-size: 32px; letter-spacing: -0.02em; white-space: nowrap; }
      .${p}-dvb { position: absolute; right: 22px; top: 48px; width: 34px; height: 34px; border-radius: 50%; background: #ff4d5e; color: #fff; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-dvr { position: absolute; left: 11px; height: 64px; border-radius: 16px; display: flex; align-items: center; gap: 14px; padding: 0 16px; border: 2px solid; opacity: 0; box-sizing: border-box; }
      .${p}-dvr i { width: 30px; height: 30px; border-radius: 9px; flex: none; }
      .${p}-dvr b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 40px; padding-top: 4px; letter-spacing: 0.03em; white-space: nowrap; }
      .${p}-dvr u { margin-left: auto; text-decoration: none; height: 26px; min-width: 26px; padding: 0 7px; border-radius: 13px; background: #ff4d5e; color: #fff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-dvn { position: absolute; left: 12px; right: 12px; top: 12px; border-radius: 18px; padding: 14px 16px; background: rgba(40,44,58,0.96); color: #f2f3f7; display: flex; gap: 12px; align-items: center; box-shadow: 0 16px 40px rgba(0,0,0,0.5); z-index: 4; }
      .${p}-dvn b { display: block; font-size: 18px; } .${p}-dvn span { display: block; font-size: 20px; opacity: 0.85; }
      .${p}-dvlab { position: absolute; left: 0; top: -70px; width: 100%; text-align: center; font-size: 26px; white-space: nowrap; }
      .${p}-dvoff { position: absolute; inset: 0; background: #05060a; z-index: 5; }`,
    markup: (e, p, h) => {
      const d = DEV[e.kind || "phone"];
      const th = THEMES[e.theme || "dark"];
      const s = e.screen || {};
      const W = e.w || d.w,
        H = Math.round((W * d.h) / d.w);
      const step = s.rowGap || 74;
      const accent = h.color(s.color, th.accent);
      const rows = (s.rows || [])
        .map(
          (it, i) =>
            `<div class="${p}-dvr" data-dr="${i}" style="top:${(s.title ? 110 : 30) + i * step}px;width:${W - 22}px;background:${th.row};border-color:${th.rowBd}"><i style="background:${h.color(it.color, accent)}"></i><b style="color:${th.ink}">${h.esc(it.text)}</b>${it.count != null ? `<u>${h.esc(it.count)}</u>` : ""}</div>`,
        )
        .join("");
      const big =
        s.icon || s.text
          ? `<div style="position:absolute;left:0;right:0;top:${s.title ? 90 : 0};bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:${accent};text-align:center;padding:0 24px">${s.icon ? h.icon(s.icon, Math.round(Math.min(W, H) * 0.32), 1.6) : ""}${s.text ? `<div class="bebas" style="font-size:${Math.round(Math.min(W, H) * 0.14)}px;color:${th.ink};line-height:1.05">${h.esc(s.text)}</div>` : ""}</div>`
          : "";
      const n = e.notify
        ? `<div class="${p}-dvn" data-dn>${h.icon(e.notify.icon || "bell", 34, 2)}<div><b>${h.esc(e.notify.title || "Now")}</b><span>${h.esc(e.notify.text)}</span></div></div>`
        : "";
      const screen = `<div class="${p}-dv" style="width:${W}px;height:${H}px;border-radius:${d.r}px;border-width:${d.b}px;border-color:${th.frame};background:${th.bg}">${e.kind === "phone" || !e.kind ? `<div class="${p}-dvisl"></div>` : ""}
        ${s.title ? `<div class="${p}-dvt" style="color:${accent}">${h.esc(s.title)}</div>` : ""}
        ${s.badge != null ? `<div class="${p}-dvb">${h.esc(s.badge)}</div>` : ""}${big}${rows}${n}${e.on ? `<div class="${p}-dvoff" data-doff></div>` : ""}</div>`;
      // a laptop sits on its base; a TV on a stand
      const base =
        e.kind === "laptop"
          ? `<div style="width:${W + 2 * d.b + 120}px;height:22px;margin-left:-60px;border-radius:0 0 18px 18px;background:linear-gradient(180deg,#2a2f3e,#151821)"></div>`
          : e.kind === "tv"
            ? `<div style="width:220px;height:46px;margin:0 auto;background:linear-gradient(180deg,#20242f,#0c0e14);clip-path:polygon(30% 0,70% 0,100% 100%,0 100%)"></div>`
            : "";
      return `<div style="position:relative;width:${W + 2 * d.b}px">${e.label ? `<div class="${p}-dvlab mono" style="color:${h.color(e.labelColor, "#ffcf9a")}">${h.esc(e.label)}</div>` : ""}${screen}${base}</div>`;
    },
    setup: (node, e, c) => {
      const s = e.screen || {};
      const rows = Array.from(node.querySelectorAll("[data-dr]"));
      const rowT = (s.rows || []).map((it, i) =>
        c.T(it.at, c.tIn + 0.35 + i * 0.12),
      );
      const hi = s.highlight ? c.T(s.highlight.at, null) : null;
      const hiItem = s.highlight ? s.highlight.item : -1;
      const hiCol = c.color(s.highlight && s.highlight.color, "#ff5c8a");
      const nt = node.querySelector("[data-dn]"),
        ntAt = e.notify ? c.T(e.notify.at, c.tIn + 1) : 0;
      const off = node.querySelector("[data-doff]"),
        onAt = e.on ? c.T(e.on, c.tIn) : 0;
      return (t) => {
        rows.forEach((row, i) => {
          const k = c.tw(t, rowT[i], rowT[i] + 0.4, c.E.outExpo);
          const hk = hi != null ? c.tw(t, hi, hi + 0.35, c.E.out3) : 0;
          const lit = i === hiItem;
          row.style.opacity = (k * (lit ? 1 : 1 - 0.65 * hk)).toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -30).toFixed(1)}px) scale(${(lit ? 1 + 0.06 * hk : 1).toFixed(3)})`;
          if (lit)
            row.style.boxShadow =
              hk > 0
                ? `0 0 0 ${(3 * hk).toFixed(2)}px ${hiCol}, 0 0 ${(40 * hk).toFixed(0)}px ${hiCol}`
                : "";
        });
        if (nt) {
          const k = c.tw(t, ntAt, ntAt + 0.45, c.E.outBack);
          nt.style.opacity = Math.min(1, k * 1.5).toFixed(3);
          nt.style.transform = `translateY(${((1 - k) * -120).toFixed(1)}px)`;
        }
        if (off) off.style.opacity = (1 - c.tw(t, onAt, onAt + 0.3)).toFixed(3);
      };
    },
  };

  // ---------- place ----------
  // each kind: its drawing (viewBox 800 wide) and its named spots
  const PLACES = {
    house: {
      h: 680,
      top: 170,
      draw: (col) => `
        <path d="M0 380 L390 180 L780 380 Z" fill="#1d2234" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>
        <rect x="40" y="380" width="700" height="450" fill="#191d2b" stroke="${col}" stroke-width="5"/>
        <rect data-win x="110" y="398" width="160" height="110" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect data-win x="480" y="398" width="200" height="130" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect data-win x="110" y="648" width="160" height="120" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect x="330" y="598" width="120" height="232" rx="4" fill="#3346a8" stroke="#5b8dff" stroke-width="4"/>
        <rect x="640" y="598" width="100" height="232" rx="4" fill="#262c40" stroke="${col}" stroke-width="4"/>
        <rect x="20" y="828" width="780" height="12" fill="#2a3048"/>`,
      spots: {
        "window-left": [190, 452],
        "window-right": [580, 452],
        door: [390, 712],
        "back-door": [700, 712],
        "window-low": [190, 708],
        roof: [390, 290],
      },
    },
    shop: {
      h: 600,
      top: 240,
      draw: (col) => `
        <rect x="60" y="300" width="680" height="530" fill="#191d2b" stroke="${col}" stroke-width="5"/>
        <path d="M40 300 H760 L730 380 H70 Z" fill="#ff5c8a" opacity="0.85"/>
        <path d="M130 300 L120 380 M250 300 L245 380 M370 300 L370 380 M490 300 L495 380 M610 300 L620 380" stroke="#fff" stroke-opacity="0.35" stroke-width="8"/>
        <rect data-win x="110" y="420" width="360" height="260" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect x="530" y="440" width="160" height="390" rx="4" fill="#262c40" stroke="${col}" stroke-width="4"/>
        <rect x="20" y="828" width="780" height="12" fill="#2a3048"/>`,
      spots: {
        window: [290, 550],
        door: [610, 620],
        sign: [400, 340],
      },
    },
    office: {
      h: 760,
      top: 80,
      draw: (col) => {
        let w = "";
        for (let f = 0; f < 5; f++)
          for (let k = 0; k < 4; k++)
            w += `<rect data-win x="${150 + k * 130}" y="${150 + f * 120}" width="90" height="70" rx="4" fill="#141826" stroke="${col}" stroke-width="3"/>`;
        return `<rect x="110" y="100" width="580" height="730" fill="#191d2b" stroke="${col}" stroke-width="5"/>${w}<rect x="350" y="760" width="100" height="70" fill="#262c40" stroke="${col}" stroke-width="4"/><rect x="20" y="828" width="780" height="12" fill="#2a3048"/>`;
      },
      spots: {
        roof: [400, 110],
        door: [400, 760],
        top: [400, 185],
        lobby: [400, 680],
      },
    },
    tower: {
      h: 800,
      top: 40,
      draw: (col) => {
        let w = "";
        for (let f = 0; f < 9; f++)
          for (let k = 0; k < 3; k++)
            w += `<rect data-win x="${290 + k * 80}" y="${120 + f * 72}" width="50" height="44" rx="3" fill="#141826" stroke="${col}" stroke-width="3"/>`;
        return `<path d="M400 40 V80" stroke="${col}" stroke-width="5"/><rect x="260" y="80" width="280" height="750" fill="#191d2b" stroke="${col}" stroke-width="5"/>${w}<rect x="20" y="828" width="780" height="12" fill="#2a3048"/>`;
      },
      spots: { roof: [400, 70], top: [400, 150], door: [400, 790] },
    },
  };
  X.place = {
    css: (p) => `
      .${p}-pls { position: absolute; width: 90px; height: 90px; margin: -45px 0 0 -45px; border-radius: 50%; background: #141826; border: 4px solid #3a4260; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
      .${p}-pls > b { position: absolute; right: -8px; top: -8px; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-pll { position: absolute; transform: translateX(-50%); font-size: 22px; color: #c9cfdd; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const P = PLACES[e.kind || "house"];
      const W = e.w || 800,
        z = W / 800,
        col = h.color(e.color, "#6b7496");
      const S = (v) => (v * z).toFixed(1);
      const spots = (e.spots || [])
        .map((s, i) => {
          const [x, y] = P.spots[s.spot] || [s.x || 400, s.y || 400];
          const badge = s.badge || "lock";
          const inner =
            badge === "lock"
              ? LOCK(46, "#f4c04e")
              : badge === "alert"
                ? `<span class="bebas" style="font-size:54px;color:${AMBER}">!</span>`
                : badge === "dot"
                  ? `<i style="width:28px;height:28px;border-radius:50%;background:${h.color(s.color, "#4f8cff")}"></i>`
                  : badge === "check"
                    ? `<span style="width:56px;height:56px;border-radius:50%;background:${GREEN};display:flex;align-items:center;justify-content:center">${TICK}</span>`
                    : badge === "cross"
                      ? `<span style="width:56px;height:56px;border-radius:50%;background:${RED};display:flex;align-items:center;justify-content:center">${CROSS}</span>`
                      : `<span class="bebas" style="font-size:40px;color:#f2f3f7">${h.esc(badge)}</span>`;
          return `<div class="${p}-pls" data-ps="${i}" style="left:${S(x)}px;top:${S(y - P.top)}px;transform:scale(${z.toFixed(3)})">${inner}<b data-pk style="background:${GREEN}">${TICK}</b><b data-px style="background:${RED}">${CROSS}</b></div>${s.label ? `<div class="${p}-pll mono" style="left:${S(x)}px;top:${S(y - P.top + 60)}px">${h.esc(s.label)}</div>` : ""}`;
        })
        .join("");
      return `<div style="position:relative;width:${W}px;height:${S(P.h)}px"><svg width="${W}" height="${S(P.h)}" viewBox="0 ${P.top} 800 ${P.h}" style="position:absolute;left:0;top:0">${P.draw(col)}</svg>${spots}</div>`;
    },
    setup: (node, e, c) => {
      const z = (e.w || 800) / 800;
      const wins = Array.from(node.querySelectorAll("[data-win]"));
      const lit = (e.lit || []).map((l) => ({
        t: c.T(l.at, c.tIn),
        set:
          l.windows === "all" || l.windows == null
            ? wins.map((_, i) => i)
            : l.windows,
        col: c.color(l.color, AMBER),
        off: !!l.off,
      }));
      const spots = (e.spots || []).map((s, i) => ({
        el: node.querySelector(`[data-ps="${i}"]`),
        at: c.T(s.at, null),
        check: c.T(s.check, null),
        cross: c.T(s.cross, null),
      }));
      return (t) => {
        wins.forEach((w, i) => {
          let k = 0,
            col = AMBER;
          lit.forEach((l) => {
            if (l.set.includes(i)) {
              const q = c.tw(t, l.t, l.t + 0.3);
              k = l.off ? k * (1 - q) : Math.max(k, q);
              if (!l.off && q > 0) col = l.col;
            }
          });
          w.setAttribute(
            "fill",
            k > 0 ? mix("#141826", col, k * 0.85) : "#141826",
          );
        });
        spots.forEach((s) => {
          const show =
            s.at != null ? c.tw(t, s.at, s.at + 0.35, c.E.outBack) : 1;
          const kc =
            s.check != null ? c.tw(t, s.check, s.check + 0.35, c.E.out3) : 0;
          const kx =
            s.cross != null ? c.tw(t, s.cross, s.cross + 0.35, c.E.out3) : 0;
          const hit = s.check != null ? s.check : s.cross;
          const pop =
            hit != null
              ? Math.sin(Math.PI * c.tw(t, hit, hit + 0.5, c.E.lin))
              : 0;
          s.el.style.opacity = show.toFixed(3);
          s.el.style.borderColor =
            kx > 0 ? mix("#3a4260", RED, kx) : mix("#3a4260", GREEN, kc);
          const glow = Math.max(kc, kx);
          s.el.style.boxShadow = glow
            ? `0 0 ${(24 * glow).toFixed(0)}px ${kx > 0 ? "rgba(255,77,94,0.5)" : "rgba(61,220,132,0.5)"}`
            : "";
          s.el.style.transform = `scale(${(z * show * (1 + 0.12 * pop)).toFixed(3)})`;
          s.el.querySelector("[data-pk]").style.opacity = kc.toFixed(3);
          s.el.querySelector("[data-px]").style.opacity = kx.toFixed(3);
        });
      };
    },
  };

  // ---------- prop ----------
  X.prop = {
    css: (p) => `
      .${p}-pr { position: relative; display: flex; flex-direction: column; align-items: center; gap: 16px; }
      .${p}-prc { position: relative; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
      .${p}-prc > span { position: absolute; display: flex; align-items: center; justify-content: center; }
      .${p}-prb { position: absolute; right: 0; top: 0; min-width: 44px; height: 44px; padding: 0 10px; border-radius: 22px; background: #ff4d5e; color: #fff; font-size: 24px; font-weight: 700; display: flex; align-items: center; justify-content: center; box-sizing: border-box; opacity: 0; }
      .${p}-prl { font-size: 30px; color: #f2f3f7; letter-spacing: 0.04em; white-space: nowrap; position: relative; }
      .${p}-prl > span { position: absolute; left: 50%; top: 0; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const S = e.size || 160;
      const col = h.color(e.color, "#4f8cff");
      const states = e.states || [];
      // every look the prop takes: its own, then each state's
      const looks = [
        { icon: e.icon, color: col, label: e.label },
        ...states.map((s, i) => ({
          icon: s.icon || null,
          color: s.color ? h.color(s.color, col) : null,
          label: s.label != null ? s.label : null,
          i,
        })),
      ];
      let cur = { ...looks[0] };
      const resolved = looks.map((l) => {
        cur = {
          icon: l.icon || cur.icon,
          color: l.color || cur.color,
          label: l.label != null ? l.label : cur.label,
        };
        return { ...cur };
      });
      const ring = e.ring !== false;
      return `<div class="${p}-pr"><div class="${p}-prc" data-pm style="width:${Math.round(S * 1.5)}px;height:${Math.round(S * 1.5)}px;${ring ? `background:radial-gradient(circle, rgba(255,255,255,0.06), rgba(255,255,255,0.02) 70%);box-shadow:inset 0 0 0 3px rgba(255,255,255,0.08)` : ""}">${resolved.map((r, i) => `<span data-pl="${i}" style="inset:0;color:${r.color};opacity:${i ? 0 : 1}">${h.icon(r.icon || "post", S, 1.6)}</span>`).join("")}${states.some((s) => s.badge != null) ? `<div class="${p}-prb" data-pb></div>` : ""}</div>${resolved.some((r) => r.label) ? `<div class="${p}-prl mono" style="height:40px;width:${Math.max(S * 1.5, 360)}px">${resolved.map((r, i) => `<span data-pt="${i}" style="opacity:${i ? 0 : 1}">${h.esc(r.label || "")}</span>`).join("")}</div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const m = node.querySelector("[data-pm]");
      const icons = Array.from(node.querySelectorAll("[data-pl]"));
      const labels = Array.from(node.querySelectorAll("[data-pt]"));
      const badge = node.querySelector("[data-pb]");
      const st = (e.states || []).map((s) => ({
        t: c.T(s.at, 0),
        badge: s.badge,
      }));
      const motion = e.motion || "none";
      const m0 = c.T(e.motionAt, c.tIn);
      return (t) => {
        // the state showing: the last whose beat has come, cross-fading in
        const w = [1, ...st.map((s) => c.tw(t, s.t, s.t + 0.35, c.E.out3))];
        const op = w.map(
          (k, i) => k * w.slice(i + 1).reduce((a, b) => a * (1 - b), 1),
        );
        icons.forEach((el, i) => (el.style.opacity = op[i].toFixed(3)));
        labels.forEach((el, i) => (el.style.opacity = op[i].toFixed(3)));
        let pop = 0;
        st.forEach((s) => {
          pop = Math.max(
            pop,
            Math.sin(Math.PI * c.tw(t, s.t, s.t + 0.4, c.E.lin)),
          );
        });
        if (badge) {
          let b = null,
            bk = 0;
          st.forEach((s, i) => {
            if (s.badge != null && t >= s.t) {
              b = s.badge;
              bk = c.tw(t, s.t, s.t + 0.3, c.E.outBack);
            } else if (s.badge === null && t >= s.t) b = null;
            void i;
          });
          if (badge.textContent !== String(b == null ? "" : b))
            badge.textContent = b == null ? "" : String(b);
          badge.style.opacity =
            b == null ? "0" : Math.min(1, bk * 1.4).toFixed(3);
          badge.style.transform = `scale(${(0.6 + 0.4 * bk).toFixed(3)})`;
        }
        const u = Math.max(0, t - m0);
        let tf = "";
        if (motion === "float")
          tf = `translateY(${(Math.sin(u * 1.6) * 12).toFixed(1)}px)`;
        else if (motion === "spin")
          tf = `rotate(${((u * 90) % 360).toFixed(1)}deg)`;
        else if (motion === "shake")
          tf = `rotate(${(Math.sin(u * 28) * 6 * Math.exp(-((u % 2.2) * 2))).toFixed(2)}deg)`;
        else if (motion === "pulse")
          tf = `scale(${(1 + 0.06 * Math.sin(u * 4)).toFixed(4)})`;
        else if (motion === "bounce")
          tf = `translateY(${(-Math.abs(Math.sin(u * 3.2)) * 26).toFixed(1)}px)`;
        else if (motion === "swing")
          tf = `rotate(${(Math.sin(u * 2.2) * 10).toFixed(2)}deg)`;
        if (pop > 0) tf += ` scale(${(1 + 0.12 * pop).toFixed(4)})`;
        m.style.transform = tf;
      };
    },
  };
})();
