  // a housing, an interior with shelves (seen while the door is open), a gold-rimmed door with
  // bolts, a three-spoke handle and a cyan dial, and an optional ring of cipher characters.
  const CIPHER = "x9$Kq2#vB7·mZ4!pR8&amp;tL1%wY6·Hc3@nF5*eJ0·";
  const vaultG = (q, R, ring) => {
    const f = (v) => (+v).toFixed(1);
    const bolts = Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * Math.PI * 2;
      return `<circle cx="${f(Math.cos(a) * R * 0.83)}" cy="${f(Math.sin(a) * R * 0.83)}" r="${f(R * 0.03)}" fill="url(#${q}-vk)"/>`;
    }).join("");
    const ticks = Array.from({ length: 36 }, (_, k) => {
      const a = (k / 36) * Math.PI * 2,
        r0 = R * (k % 3 ? 0.27 : 0.22);
      return `<line x1="${f(Math.cos(a) * r0)}" y1="${f(Math.sin(a) * r0)}" x2="${f(Math.cos(a) * R * 0.3)}" y2="${f(Math.sin(a) * R * 0.3)}"/>`;
    }).join("");
    const spokes = [-90, 30, 150]
      .map((d) => {
        const a = (d * Math.PI) / 180,
          x = Math.cos(a) * R * 0.56,
          y = Math.sin(a) * R * 0.56;
        return `<line x1="0" y1="0" x2="${f(x)}" y2="${f(y)}" stroke="#c9ccd8" stroke-width="${f(R * 0.06)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(R * 0.075)}" fill="url(#${q}-vk)"/>`;
      })
      .join("");
    const shelf = (y) =>
      `<rect x="${f(-R * 0.52)}" y="${f(y)}" width="${f(R * 1.04)}" height="${f(R * 0.035)}" rx="${f(R * 0.017)}" fill="#24506a"/>`;
    const boxes = [-0.33, 0, 0.33]
      .flatMap((x) =>
        [-0.46, -0.18].map(
          (y) =>
            `<rect x="${f((x - 0.12) * R)}" y="${f(y * R)}" width="${f(R * 0.24)}" height="${f(R * 0.15)}" rx="${f(R * 0.03)}" fill="none" stroke="#22d3ee" stroke-width="${f(R * 0.014)}"/>`,
        ),
      )
      .join("");
    const rr = R * 1.22;
    const ringG = ring
      ? `<g data-vring><circle r="${f(R * 1.36)}" fill="none" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="${f(Math.max(1.5, R * 0.008))}" stroke-dasharray="${f(R * 0.02)} ${f(R * 0.03)}"/><path id="${q}-vr" d="M0 ${f(-rr)} A${f(rr)} ${f(rr)} 0 1 1 -0.1 ${f(-rr)}" fill="none"/><text style="opacity:1;white-space:normal" font-family="JetBrains Mono" font-size="${f(R * 0.085)}" fill="#22d3ee" fill-opacity="0.85" letter-spacing="${f(R * 0.012)}"><textPath href="#${q}-vr">${CIPHER.repeat(5)}</textPath></text></g>`
      : "";
    return `<defs><linearGradient id="${q}-vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="0.5" stop-color="#d9a032"/><stop offset="1" stop-color="#f6c862"/></linearGradient><radialGradient id="${q}-vd" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#5a6284"/><stop offset="1" stop-color="#262b40"/></radialGradient><radialGradient id="${q}-vi" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#1b5563"/><stop offset="1" stop-color="#0b1d26"/></radialGradient><radialGradient id="${q}-vk" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffe7a0"/><stop offset="1" stop-color="#d49a2a"/></radialGradient></defs>
      ${ringG}<ellipse cx="0" cy="${f(R * 1.1)}" rx="${f(R * 0.85)}" ry="${f(R * 0.06)}" fill="#000" fill-opacity="0.35"/>
      <circle r="${f(R * 1.04)}" fill="#141826" stroke="#353c58" stroke-width="${f(R * 0.035)}"/>
      <circle r="${f(R * 0.86)}" fill="url(#${q}-vi)"/>${shelf(-R * 0.26)}${shelf(R * 0.02)}${shelf(R * 0.3)}${boxes}
      <rect x="${f(-R * 1.1)}" y="${f(-R * 0.38)}" width="${f(R * 0.14)}" height="${f(R * 0.2)}" rx="${f(R * 0.03)}" fill="#3a4260" stroke="#59628a" stroke-width="2"/><rect x="${f(-R * 1.1)}" y="${f(R * 0.18)}" width="${f(R * 0.14)}" height="${f(R * 0.2)}" rx="${f(R * 0.03)}" fill="#3a4260" stroke="#59628a" stroke-width="2"/>
      <g data-door><circle r="${f(R * 0.93)}" fill="url(#${q}-vd)" stroke="url(#${q}-vg)" stroke-width="${f(R * 0.075)}"/><circle r="${f(R * 0.72)}" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="${f(Math.max(1, R * 0.006))}"/>${bolts}<g data-vhandle>${spokes}</g><circle r="${f(R * 0.33)}" fill="#0d1220" stroke="#22d3ee" stroke-width="${f(R * 0.025)}"/><g data-vdial stroke="#22d3ee" stroke-width="${f(Math.max(1, R * 0.012))}">${ticks}<path d="M0 ${f(R * 0.2)} l${f(-R * 0.04)} ${f(R * 0.07)} h${f(R * 0.08)} Z" fill="#22d3ee" stroke="none"/></g><circle r="${f(R * 0.1)}" fill="url(#${q}-vk)"/><circle r="${f(R * 0.035)}" fill="#0d1220"/></g>`;
  };
  // The vault's motion: from `closeAt` the door swings shut on its hinge, then the handle spins
  // and the dial turns; the cipher ring (if any) drifts round all the time.
  const vaultMotion = (node, R, closeAt, c) => {
    const door = node.querySelector("[data-door]"),
      handle = node.querySelector("[data-vhandle]"),
      dial = node.querySelector("[data-vdial]"),
      ring = node.querySelector("[data-vring]");
    return (t) => {
      let sx = 1,
        hr = 0,
        dr = 0;
      if (closeAt != null) {
        sx = 0.13 + 0.87 * c.tw(t, closeAt, closeAt + 0.8, c.E.io3);
        hr = 360 * c.tw(t, closeAt + 0.8, closeAt + 1.7, c.E.io3);
        dr = -240 * c.tw(t, closeAt + 0.9, closeAt + 1.9, c.E.io3);
      }
      door.setAttribute(
        "transform",
        `translate(${(-R * 0.93).toFixed(1)} 0) scale(${sx.toFixed(3)} 1) translate(${(R * 0.93).toFixed(1)} 0)`,
      );
      handle.setAttribute("transform", `rotate(${hr.toFixed(1)})`);
      dial.setAttribute("transform", `rotate(${dr.toFixed(1)})`);
      if (ring)
        ring.setAttribute("transform", `rotate(${((t * 9) % 360).toFixed(2)})`);
    };
  };
  // The berg's right edge (its own coordinates), for price tags beside it.
  const ICE_RIGHT = [
    [935, 150],
    [1010, 190],
    [1120, 215],
    [1215, 290],
    [1300, 330],
    [1390, 440],
    [1420, 560],
    [1385, 640],
    [1430, 760],
    [1350, 880],
    [1260, 930],
    [1180, 1010],
  ];
  const iceRight = (y) => {
    for (let i = 0; i < ICE_RIGHT.length - 1; i++) {
      const a = ICE_RIGHT[i],
        b = ICE_RIGHT[i + 1];
      if (y >= a[1] && y <= b[1])
        return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    }
    return 1180;
  };
  // A small gauge face (radius r) with a green-to-red arc, a needle (data-gn) and a value, centred on 0 0.
  const gaugeG = (r, value, col) => {
    const arc = (rad, a0, a1) => {
      const pt = (a) => [
        Math.cos((a * Math.PI) / 180) * rad,
        Math.sin((a * Math.PI) / 180) * rad,
      ];
      const [x0, y0] = pt(a0),
        [x1, y1] = pt(a1);
      return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rad} ${rad} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    };
    const ticks = Array.from({ length: 7 }, (_, k) => {
      const a = ((-225 + 45 * k) * Math.PI) / 180;
      return `<line x1="${(Math.cos(a) * r * 0.62).toFixed(1)}" y1="${(Math.sin(a) * r * 0.62).toFixed(1)}" x2="${(Math.cos(a) * r * 0.72).toFixed(1)}" y2="${(Math.sin(a) * r * 0.72).toFixed(1)}"/>`;
    }).join("");
    return `<circle r="${r}" fill="#141a2a" stroke="#e8b44a" stroke-width="${(r * 0.1).toFixed(1)}"/><circle r="${(r * 1.06).toFixed(1)}" fill="none" stroke="#ffe08a" stroke-width="${(r * 0.03).toFixed(1)}" stroke-dasharray="2 4"/>
      <g fill="none" stroke-width="${(r * 0.07).toFixed(1)}"><path d="${arc(r * 0.8, -225, -135)}" stroke="#3ddc84"/><path d="${arc(r * 0.8, -135, -45)}" stroke="#ffc857" stroke-opacity="0.6"/><path d="${arc(r * 0.8, -45, 45)}" stroke="#ff4d5e"/></g>
      <g stroke="#c9ccd8" stroke-width="${(r * 0.025).toFixed(1)}">${ticks}</g>
      <line data-gn x1="0" y1="0" x2="0" y2="${(-r * 0.66).toFixed(1)}" stroke="#ffe7a0" stroke-width="${(r * 0.035).toFixed(1)}" stroke-linecap="round"/><circle r="${(r * 0.08).toFixed(1)}" fill="#e8b44a"/>
      ${value ? `<text y="${(r * 0.62).toFixed(1)}" text-anchor="middle" font-family="Bebas Neue" font-size="${(r * 0.5).toFixed(1)}" fill="${col}" style="opacity:1;white-space:normal">${value}</text>` : ""}`;
  };
  X.iceberg = {
    css: (p) =>
      `.${p}-ice text { opacity: 0; } .${p}-icegh [class$="-lab"] { display: none; }`,
    markup: (e, p, h) => {
      if (!window.ICE) return "";
      const keep = window.ICE.LABELS;
      if (e.labels)
        window.ICE.LABELS = e.labels
          .concat(keep.slice(e.labels.length))
          .slice(0, 5);
      const html = window.ICE.html(`${p}i${e.__i}`);
      window.ICE.LABELS = keep;
      // the armour plate shares the berg's viewBox (keel around y 1000-1090)
      const q = `${p}i${e.__i}`;
      const col = h.color(e.armour && e.armour.color, "#ff4d5e");
      const rivets = (y0, yc) =>
        Array.from({ length: 13 }, (_, k) => {
          const u = (k + 1) / 14,
            x = (1 - u) * (1 - u) * 330 + 2 * u * (1 - u) * 790 + u * u * 1250,
            y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * yc + u * u * y0;
          return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="6" fill="#fff" fill-opacity="0.85"/>`;
        }).join("");
      const armour = e.armour
        ? `<svg class="${p}-icearm" data-arm viewBox="0 ${-120} 1600 1320" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;opacity:0">
          <defs><linearGradient id="${q}-ag" x1="0" x2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.5" stop-color="${col}"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>
          <g style="filter:drop-shadow(0 0 26px ${col})"><path d="M330 960 Q790 1060 1250 960 Q790 1230 330 960 Z" fill="url(#${q}-ag)" fill-opacity="0.92" stroke="#ffe3e6" stroke-width="5"/></g>
          ${rivets(975, 1068)}${rivets(985, 1150)}
          <g transform="translate(790 1062)"><path d="M0 -52 L44 -36 V2 C44 30 24 48 0 56 C-24 48 -44 30 -44 2 V-36 Z" fill="#14101c" stroke="#fff" stroke-width="6"/><path d="M-18 2 L-4 16 L20 -12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
        : "";
      // the twin: a green band under the keel, a tether, and a ghost of the berg beside it (a second region)
      const tc = h.color(e.twin && e.twin.color, "#3ddc97");
      // where the ghost berg sits, as a share of the berg's width from its left (default 0.92)
      const gx = +(
          ((e.twin && e.twin.x) != null ? e.twin.x : 0.92) * 100
        ).toFixed(2),
        gs = +((gx - 92) * 16).toFixed(1);
      const twin = e.twin
        ? `<svg class="${p}-icetw" data-twin viewBox="0 ${-120} 1600 1320" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;opacity:0">
          <g data-twband style="filter:drop-shadow(0 0 22px ${tc})"><path d="M420 1120 Q790 1175 1160 1120 Q790 1250 420 1120 Z" fill="${tc}" fill-opacity="0.55" stroke="#e6fff3" stroke-width="5"/>${Array.from(
            { length: 11 },
            (_, k) => {
              const u = (k + 1) / 12,
                x = 420 + 740 * u,
                y = 1120 + 4 * u * (1 - u) * 46;
              return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="6" fill="#fff" fill-opacity="0.85"/>`;
            },
          ).join("")}</g>
          <path data-twline data-gs="${gs}" d="M1120 1170 C${1300 + gs} 1300 ${1450 + gs} 1000 ${1560 + gs} 860" fill="none" stroke="${tc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 0" style="filter:drop-shadow(0 0 12px ${tc})"/>
          <g transform="translate(1080 1166)"><circle r="52" fill="#0b1a16" stroke="${tc}" stroke-width="6"/><path d="M-30 18 L-12 -22 L6 18 Z M2 18 L18 -12 L34 18 Z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></g></svg>
          <div class="${p}-icegh" data-ghost style="position:absolute;left:${gx}%;top:52%;width:46%;height:46%;opacity:0;filter:hue-rotate(-48deg) saturate(1.5) drop-shadow(0 0 24px ${tc})">${window.ICE.html(`${q}t`)}</div>
          ${e.twin.label ? `<div class="${p}-icetl mono" data-twlab style="position:absolute;left:${gx}%;top:${(52 + 46 * 0.92).toFixed(1)}%;width:46%;text-align:center;font-size:${Math.max(16, Math.round((e.w || 1100) / 46))}px;letter-spacing:0.22em;color:#d8fff0;white-space:nowrap;opacity:0">${h.esc(e.twin.label)}</div>` : ""}`
        : "";
      // later layers of armour: an eye band (watching), a core vault, and a meter (a gold orbit
      // round the middle, a small gauge and price tags down the right edge)
      const ec = h.color(e.eye && e.eye.color, "#22d3ee");
      const eye = e.eye
        ? `<g data-eye style="opacity:0"><g style="filter:drop-shadow(0 0 22px ${ec})"><path d="M255 347 L1351 347 L1415 434 L167 434 Z" fill="${ec}" fill-opacity="0.5" stroke="#e6fbff" stroke-width="5"/></g>${Array.from(
            { length: 22 },
            (_, k) =>
              `<circle cx="${(270 + k * 51).toFixed(0)}" cy="353" r="5" fill="#fff" fill-opacity="0.8"/><circle cx="${(185 + k * 59).toFixed(0)}" cy="428" r="5" fill="#fff" fill-opacity="0.8"/>`,
          ).join(
            "",
          )}<g transform="translate(791 391)"><circle r="40" fill="#0d1220" stroke="${ec}" stroke-width="5"/><path d="M-24 0 Q0 -22 24 0 Q0 22 -24 0 Z" fill="none" stroke="#fff" stroke-width="5"/><circle r="8" fill="${ec}"/></g></g>`
        : "";
      const core = e.core
        ? `<g data-core style="opacity:0" transform="translate(790 640)">${vaultG(`${q}v`, 170, e.core.ring)}</g>`
        : "";
      const mc = h.color(e.meter && e.meter.color, "#ffc857");
      const tags = (e.meter && e.meter.tags) || [];
      const meter = e.meter
        ? `<g data-meter style="opacity:0"><g transform="rotate(-4 790 470)" style="filter:drop-shadow(0 0 14px ${mc})"><ellipse data-orbit cx="790" cy="470" rx="900" ry="170" pathLength="1" fill="none" stroke="${mc}" stroke-width="9"/><ellipse data-oticks cx="790" cy="470" rx="935" ry="190" fill="none" stroke="${mc}" stroke-opacity="0.6" stroke-width="5" stroke-dasharray="4 46"/></g>
          ${e.meter.gauge === false ? "" : `<g data-mg transform="translate(800 620)">${gaugeG(130, h.esc(e.meter.value || ""), "#3ddc84")}</g>`}
          ${tags
            .map((tg, i) => {
              const y =
                tags.length > 1 ? 190 + (696 * i) / (tags.length - 1) : 470;
              const x0 = iceRight(y),
                x = x0 + 70;
              return `<line x1="${(x0 + 6).toFixed(0)}" y1="${y.toFixed(0)}" x2="${x.toFixed(0)}" y2="${y.toFixed(0)}" stroke="${mc}" stroke-width="4" data-tl="${i}"/><g data-tag="${i}" data-x="${(x + 92).toFixed(0)}" data-y="${y.toFixed(0)}"><rect x="-92" y="-38" width="184" height="76" rx="30" fill="#1a1408" stroke="${mc}" stroke-width="5"/><text data-tq style="white-space:normal" y="16" text-anchor="middle" font-family="Bebas Neue" font-size="50" fill="${mc}">$</text><text data-tv y="16" text-anchor="middle" font-family="Bebas Neue" font-size="50" fill="#ffe7a0" style="opacity:0;white-space:normal">${h.esc(tg.text)}</text></g>`;
            })
            .join("")}</g>`
        : "";
      // the passport: a lower orbit that draws round the berg, stamps landing along it one by one,
      // and a Glimpse passport booklet at its left end
      const pc = h.color(e.passport && e.passport.color, "#ffe7a8");
      const PS = [
        ["#ff9f43", "#ff9f43"],
        ["#3ddc84", "#3ddc84"],
        ["#ff4d5e", "#ff4d5e"],
        ["#22d3ee", "#22d3ee"],
      ];
      const passport = e.passport
        ? `<g data-pass style="opacity:0"><g transform="rotate(3 790 790)"><g style="filter:drop-shadow(0 0 12px ${pc})"><ellipse data-porbit cx="790" cy="790" rx="860" ry="150" pathLength="1" fill="none" stroke="${pc}" stroke-width="8"/></g>
          <ellipse cx="790" cy="790" rx="860" ry="150" fill="none" stroke="${pc}" stroke-opacity="0.55" stroke-width="4" stroke-dasharray="3 22"/>
          ${Array.from({ length: 9 }, (_, i) => {
            const a = Math.PI * (0.05 + (i / 8) * 0.95) + Math.PI * 0.0,
              x = 790 + 860 * Math.cos(a + Math.PI * 0.0),
              y = 790 + 150 * Math.sin(a);
            const [c1] = PS[i % PS.length];
            return `<g data-pst="${i}" data-x="${x.toFixed(0)}" data-y="${y.toFixed(0)}" style="opacity:0"><circle r="30" fill="#14101c" stroke="${c1}" stroke-width="6"/><circle r="17" fill="none" stroke="${c1}" stroke-width="3"/><path d="M0 -9 L3 -3 L9 -3 L4 1 L6 8 L0 4 L-6 8 L-4 1 L-9 -3 L-3 -3 Z" fill="${c1}"/></g>`;
          }).join("")}</g>
          <g data-pbook style="opacity:0"><g transform="translate(150 820) rotate(-9)"><rect x="-90" y="-120" width="180" height="240" rx="14" fill="url(#${q}-pbg)" stroke="#ffe3e6" stroke-width="4" style="filter:drop-shadow(0 12px 22px rgba(0,0,0,0.55))"/>
            <circle cy="-30" r="44" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="5"/><path d="M0 -62 L8 -38 L32 -30 L8 -22 L0 2 L-8 -22 L-32 -30 L-8 -38 Z" fill="#fff" fill-opacity="0.9"/>
            <text y="62" text-anchor="middle" font-family="Bebas Neue" font-size="40" letter-spacing="3" fill="#fff" style="opacity:1;white-space:normal">GLIMPSE</text><rect x="-22" y="86" width="44" height="14" rx="4" fill="#fff" fill-opacity="0.6"/></g></g>
          <defs><linearGradient id="${q}-pbg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs></g>`
        : "";
      // the lens: a glass prism ring round the peak with signal icons orbiting it, a FEED tag and a caption
      const isc = (e.w || 1100) / 1600,
        px = (n) => +(n / isc).toFixed(1);
      const LCX = 768,
        LCY = 40,
        LRR = px(96);
      const LPAL = ["#22d3ee", "#ff5c8a", "#ffc857", "#3ddc84", "#a78bff"];
      // The lens' captions stand outside its signal orbit (x 436 to 1100) in one column right of it:
      // caption, then the watchtower plate (when it has a label), then FEED, then the fine-print tag.
      // Each is a top-left [x, y] in the berg's 1600-wide units; `labelPos`, `captionPos`,
      // `tagPos` move one of them.
      const LCOLX = +(LCX + LRR * 1.95 + px(56)).toFixed(1);
      const lensCol = (() => {
        const o = {};
        if (!e.lens) return o;
        const gap = 22,
          fh = px(34),
          lh = px(38),
          tl = e.watchtower && e.watchtower.label;
        const capLen = (e.lens.caption || "").length;
        let y = LCY - px(48);
        if (capLen) {
          if (tl) y = -40 - fh - gap;
          o.cap = [LCOLX, y];
          y += fh + gap;
        }
        if (tl)
          y = Math.max(y, -40 + (String(tl).includes(" · ") ? 118 : 70) + gap);
        if (e.lens.label) {
          o.lab = [LCOLX, y];
          y += lh + gap;
        }
        o.tag = [LCOLX, y];
        return o;
      })();
      const lensG = e.lens
        ? (() => {
            const circ = 2 * Math.PI * LRR;
            const pt = (ang, rr) => [
              (LCX + Math.cos(ang) * rr).toFixed(1),
              (LCY + Math.sin(ang) * rr).toFixed(1),
            ];
            const fac = Array.from({ length: 16 }, (_, k) => {
              const a = (k / 16) * Math.PI * 2,
                ro = LRR + px(12),
                ri = LRR - px(12);
              const [x0, y0] = pt(a, ro),
                [x1, y1] = pt(a + Math.PI / 16, ri),
                [x2, y2] = pt(a + Math.PI / 8, ro);
              return `<path data-lfc="${k}" d="M${x0} ${y0} L${x1} ${y1} L${x2} ${y2} Z" fill="${k % 2 ? "rgba(34,211,238,0.55)" : "rgba(255,92,138,0.45)"}" opacity="0"/>`;
            }).join("");
            const sig = (e.lens.signals || [])
              .map((ic, i) => {
                const cc = LPAL[i % LPAL.length];
                return `<g data-lsg="${i}" style="opacity:0"><circle r="${px(26)}" fill="#0b1224" stroke="${cc}" stroke-width="${px(3)}"/><g transform="translate(${-px(15)} ${-px(15)})" color="${cc}">${h.icon(ic, px(30), 2)}</g></g>`;
              })
              .join("");
            const fs = px(16),
              cap = e.lens.caption || "",
              capW = cap.length * (fs * 0.62 + px(1)) + px(34);
            return `<defs><linearGradient id="${q}-lgr" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.3" stop-color="#ff5c8a"/><stop offset="0.5" stop-color="#a78bff"/><stop offset="0.72" stop-color="#22d3ee"/><stop offset="1" stop-color="#bff4ff"/></linearGradient>
            <radialGradient id="${q}-lgl" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="#bff4ff" stop-opacity="0.10"/><stop offset="0.75" stop-color="#22d3ee" stop-opacity="0.06"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0.22"/></radialGradient></defs>
          <g data-lens>
            <circle data-lglass cx="${LCX}" cy="${LCY}" r="${LRR}" fill="url(#${q}-lgl)" opacity="0"/>
            <circle data-lglow cx="${LCX}" cy="${LCY}" r="${LRR}" fill="none" stroke="#22d3ee" stroke-width="${px(30)}" stroke-opacity="0" style="filter:blur(${px(10)}px)"/>
            <circle data-lring cx="${LCX}" cy="${LCY}" r="${LRR}" fill="none" stroke="url(#${q}-lgr)" stroke-width="${px(22)}" transform="rotate(-90 ${LCX} ${LCY})" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}"/>
            ${fac}
            <circle data-lwave cx="${LCX}" cy="${LCY}" r="${LRR}" fill="none" stroke="#22d3ee" stroke-width="${px(3)}" opacity="0"/>
            <path data-lhl d="M${LCX - px(70)} ${LCY - px(34)} A ${px(76)} ${px(76)} 0 0 1 ${LCX - px(30)} ${LCY - px(72)}" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="${px(5)}" stroke-linecap="round" opacity="0"/>
            ${sig}
            ${
              e.lens.label
                ? (() => {
                    const [lx, ly] = e.lens.labelPos || lensCol.lab;
                    const lw = Math.max(
                      px(104),
                      e.lens.label.length * (px(20) * 0.62 + px(1)) + px(34),
                    );
                    return `<g data-llab style="opacity:0"><rect x="${lx}" y="${ly}" width="${lw}" height="${px(38)}" rx="${px(19)}" fill="rgba(6,10,20,0.95)" stroke="#22d3ee" stroke-width="${px(2)}"/><text x="${lx + lw / 2}" y="${ly + px(27)}" text-anchor="middle" font-family="JetBrains Mono" font-size="${px(20)}" fill="#bff4ff" style="opacity:1">${h.esc(e.lens.label)}</text></g>`;
                  })()
                : ""
            }
            ${
              cap
                ? (() => {
                    const [cx0, cy0] = e.lens.captionPos || lensCol.cap;
                    return `<g data-lcap style="opacity:0"><rect x="${cx0}" y="${cy0}" width="${capW}" height="${px(34)}" rx="${px(17)}" fill="rgba(6,10,20,0.95)" stroke="rgba(255,200,87,0.55)" stroke-width="${px(2)}"/><text x="${cx0 + px(17)}" y="${cy0 + px(23)}" font-family="JetBrains Mono" font-size="${fs}" letter-spacing="${px(1)}" fill="#ffe2a0" style="opacity:1">${h.esc(cap)}</text></g>`;
                  })()
                : ""
            }
          </g>`;
          })()
        : "";
      // the fine print: a parchment band round the tip, a red wax seal on its front and a name plate
      const FPT = [
        [600, 150],
        [645, 92],
        [688, 58],
        [728, -8],
        [775, -60],
        [808, -4],
        [852, 40],
        [893, 98],
        [935, 150],
      ];
      const spanT = (y) => {
        const xs = [];
        for (let i = 0; i < FPT.length - 1; i++) {
          const a = FPT[i],
            b = FPT[i + 1];
          if ((y >= a[1] && y < b[1]) || (y >= b[1] && y < a[1]))
            xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
        }
        return [Math.min(...xs), Math.max(...xs)];
      };
      const printG = e.print
        ? (() => {
            const y0 = 44,
              y1 = 132,
              PADV = 40,
              BUL = 10,
              N = 28;
            const [l0, r0] = spanT(y0),
              [l1, r1] = spanT(y1);
            const top = [],
              bot = [];
            for (let k = 0; k <= N; k++) {
              const u = k / N,
                b = BUL * Math.sin(Math.PI * u);
              top.push([l0 - PADV + (r0 - l0 + 2 * PADV) * u, y0 + b]);
              bot.push([l1 - PADV + (r1 - l1 + 2 * PADV) * u, y1 + b]);
            }
            const pl = (a) =>
              a
                .map(
                  (v, i) =>
                    `${i ? "L" : "M"}${v[0].toFixed(1)} ${v[1].toFixed(1)}`,
                )
                .join(" ");
            const d = `${pl(top)} ${bot
              .slice()
              .reverse()
              .map((v) => `L${v[0].toFixed(1)} ${v[1].toFixed(1)}`)
              .join(" ")} Z`;
            const X0 = Math.min(top[0][0], bot[0][0]),
              X1 = Math.max(top[N][0], bot[N][0]);
            const CX = (X0 + X1) / 2,
              CY = (y0 + y1) / 2 + BUL;
            let lines = "";
            for (let j = 0; j < 6; j++)
              for (let x = X0 - 10, n = 0; x < X1 + 10; n++) {
                lines += `<rect x="${x.toFixed(1)}" y="${(y0 + 8 + j * 12).toFixed(1)}" width="${(10 + ((n * 5 + j * 3) % 9)).toFixed(0)}" height="4" rx="2" fill="#8a7448" opacity="0.7"/>`;
                x += 22 + ((j * 7 + n * 3) % 11);
              }
            const R = px(32);
            let wax = "";
            for (let k = 0; k < 18; k++) {
              const a = (k / 18) * Math.PI * 2;
              wax += `<circle cx="${(Math.cos(a) * R).toFixed(1)}" cy="${(Math.sin(a) * R).toFixed(1)}" r="${(R * 0.22).toFixed(1)}" fill="#b3122a"/>`;
            }
            wax += `<circle r="${R}" fill="#c8102e"/><circle r="${(R * 0.78).toFixed(1)}" fill="none" stroke="#7a0a1c" stroke-width="${px(2)}"/><circle r="${(R * 0.52).toFixed(1)}" fill="#2a0a10"/><circle r="${(R * 0.36).toFixed(1)}" fill="none" stroke="rgba(255,200,200,0.3)" stroke-width="${px(1.2)}"/><circle r="${(R * 0.18).toFixed(1)}" fill="#ff8a96"/><path d="M${(-R * 0.6).toFixed(1)} ${(-R * 0.45).toFixed(1)} A ${(R * 0.75).toFixed(1)} ${(R * 0.75).toFixed(1)} 0 0 1 ${(-R * 0.1).toFixed(1)} ${(-R * 0.72).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="${px(2.5)}" stroke-linecap="round"/>`;
            const tag = e.print.tag === "" ? "" : e.print.tag || "GLIMPSE ✓";
            const PW = px(176),
              PH = px(40),
              [PX, PY] = e.print.tagPos || (e.lens ? lensCol.tag : [560, 196]);
            return `<defs><linearGradient id="${q}-fpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fbf1d6"/><stop offset="1" stop-color="#e2cd98"/></linearGradient>
            <clipPath id="${q}-fpc"><path d="${d}"/></clipPath><clipPath id="${q}-fpr"><rect data-fprr x="${(X0 - 40).toFixed(1)}" y="${y0 - 40}" width="0" height="${y1 - y0 + 100}"/></clipPath></defs>
          <g data-print data-cx="${CX.toFixed(1)}" data-cy="${CY.toFixed(1)}" data-w="${(X1 - X0 + 80).toFixed(1)}">
            <g clip-path="url(#${q}-fpr)">
              <path data-fpglow d="${d}" fill="none" stroke="#fff0cc" stroke-width="${px(22)}" stroke-opacity="0.3" style="filter:blur(${px(9)}px)"/>
              <path d="${d}" fill="url(#${q}-fpg)"/>
              <g clip-path="url(#${q}-fpc)">${lines}</g>
              <path d="${d}" fill="none" stroke="#b9a06a" stroke-width="${px(3)}" stroke-linejoin="round"/>
            </g>
            <g data-seal style="opacity:0"><g data-sealg>${wax}</g></g>
            <circle data-sring cx="${CX.toFixed(1)}" cy="${CY.toFixed(1)}" r="${px(40)}" fill="none" stroke="#ff4d5e" stroke-width="${px(3)}" opacity="0"/>
            ${tag ? `<g data-plate style="opacity:0"><rect x="${PX}" y="${PY}" width="${PW + px(30)}" height="${PH}" rx="${px(8)}" fill="#0b0f1c" stroke="#ffc857" stroke-width="${px(2.5)}"/><text x="${PX + px(14)}" y="${PY + px(28)}" font-family="Bebas Neue" font-size="${px(30)}" fill="#fff4d6" letter-spacing="${px(2)}" style="opacity:1">${h.esc(tag)}</text></g>` : ""}
          </g>`;
          })()
        : "";
      // the halo: a small glowing AI core ringed by two guard rails (posts and a front and back rail) with a green glow
      const HX = 790,
        HY = 640,
        HRX = 250,
        HRY = 58;
      const haloG = e.halo
        ? (() => {
            const hc = h.color(e.halo.color, "#3ddc84");
            const hpt = (th, dy) => [
              HX + HRX * Math.cos(th),
              HY + HRY * Math.sin(th) + (dy || 0),
            ];
            const harc = (a0, a1, dy) => {
              let d = "";
              for (let k = 0; k <= 48; k++) {
                const [x, y] = hpt(a0 + ((a1 - a0) * k) / 48, dy);
                d += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
              }
              return d;
            };
            const rail = (sd, a0, a1) =>
              `<path data-hr="${sd}g" d="${harc(a0, a1, -2)}" pathLength="100" fill="none" stroke="${hc}" stroke-width="40" stroke-opacity="0.25" style="filter:blur(10px)"/>
              <path data-hr="${sd}lo" d="${harc(a0, a1, 12)}" pathLength="100" fill="none" stroke="#7d8ea6" stroke-width="7" stroke-linecap="round"/>
              <path data-hr="${sd}hi" d="${harc(a0, a1, -16)}" pathLength="100" fill="none" stroke="#e8f4f8" stroke-width="10" stroke-linecap="round"/>
              <path data-hr="${sd}st" d="${harc(a0, a1, -16)}" pathLength="100" fill="none" stroke="${hc}" stroke-width="4" stroke-dasharray="1 5" stroke-linecap="round"/>`;
            const posts = (front) =>
              Array.from({ length: 24 }, (_, k) => {
                const th = (k / 24) * Math.PI * 2;
                if (Math.sin(th) > 0 !== front) return "";
                const [x0, y0] = hpt(th, -26),
                  [x1, y1] = hpt(th, 30);
                return `<g data-hp="${k}" style="opacity:0"><line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#5f6f86" stroke-width="7" stroke-linecap="round"/><circle cx="${x0.toFixed(1)}" cy="${(y0 + 5).toFixed(1)}" r="5" fill="#9ff5c3"/></g>`;
              }).join("");
            return `<defs><radialGradient id="${q}-hog" cx="0.38" cy="0.34" r="0.75"><stop offset="0" stop-color="#ffe0b8"/><stop offset="0.35" stop-color="#ff9f43"/><stop offset="0.7" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></radialGradient>
              <radialGradient id="${q}-hoh"><stop offset="0" stop-color="#ff8fb0" stop-opacity="0.6"/><stop offset="0.5" stop-color="#a78bff" stop-opacity="0.2"/><stop offset="1" stop-color="#a78bff" stop-opacity="0"/></radialGradient></defs>
            <g data-halo style="opacity:0">
              <ellipse data-hfl cx="${HX}" cy="${HY}" rx="${HRX}" ry="${HRY}" fill="${hc}" fill-opacity="0.08" opacity="0"/>
              ${rail("b", Math.PI, Math.PI * 2)}${posts(false)}
              <g data-aic style="opacity:0"><circle data-aiw cx="${HX}" cy="${HY - 8}" r="110" fill="url(#${q}-hoh)"/>
                <circle cx="${HX}" cy="${HY - 8}" r="46" fill="url(#${q}-hog)" stroke="rgba(255,240,230,0.75)" stroke-width="4"/>
                <path data-aisp d="M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z" fill="#fff" transform="translate(${HX} ${HY - 8})"/></g>
              ${rail("f", 0, Math.PI)}${posts(true)}
              ${[0, 1].map((k) => `<ellipse data-hw="${k}" cx="${HX}" cy="${HY}" rx="${HRX}" ry="${HRY}" fill="none" stroke="${hc}" stroke-width="${6 - 2 * k}" opacity="0"/>`).join("")}
            </g>`;
          })()
        : "";
      // the watchtower: a small lit lifeguard tower on the left of the crest, a lamp, and a beam that sweeps the water
      const TWX = 640,
        TWY = 95,
        TWS = 2;
      const TWL = [TWX, TWY - 88 * TWS];
      const towerG = e.watchtower
        ? (() => {
            const wc = h.color(e.watchtower.color, "#22d3ee");
            const toks = String(e.watchtower.label || "").split(" · ");
            const half = Math.ceil(toks.length / 2);
            // right of the crest, or in the lens' caption column when there is a lens
            const [TLX, TLY] = e.watchtower.labelPos || [
              e.lens ? LCOLX : 900,
              -40,
            ];
            const l1 = toks.slice(0, half).join(" · "),
              l2 = toks.slice(half).join(" · ");
            return `<defs><radialGradient id="${q}-tlg"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.35" stop-color="#bff4ff" stop-opacity="0.6"/><stop offset="1" stop-color="${wc}" stop-opacity="0"/></radialGradient>
              <radialGradient id="${q}-tpl"><stop offset="0" stop-color="#e6fbff" stop-opacity="0.7"/><stop offset="0.5" stop-color="${wc}" stop-opacity="0.25"/><stop offset="1" stop-color="${wc}" stop-opacity="0"/></radialGradient></defs>
            <g data-tower style="opacity:0">
              <g data-tbeam opacity="0" style="mix-blend-mode:screen"><path data-bm d="" fill="rgba(160,236,255,0.16)" style="filter:blur(3px)"/><path data-bm2 d="" fill="rgba(230,251,255,0.26)"/><ellipse data-bpool cx="0" cy="0" rx="80" ry="18" fill="url(#${q}-tpl)"/></g>
              <g data-twr><g transform="translate(${TWX} ${TWY}) scale(${TWS}) translate(-680.5 -188)">
                <path d="M654 188 L668 118 M707 188 L693 118 M658 166 L700 146 M703 166 L661 146 M661 146 L700 146" stroke="#8fa3bb" stroke-width="4" stroke-linecap="round" fill="none"/>
                <rect x="652" y="112" width="57" height="8" rx="3" fill="#2a3450" stroke="#bff4ff" stroke-width="2"/>
                <rect x="664" y="88" width="33" height="24" rx="4" fill="#06141c" stroke="${wc}" stroke-width="2.5"/>
                <rect data-tgl x="667" y="91" width="27" height="18" rx="2" fill="${wc}" opacity="0.2"/>
                <path d="M658 89 L680.5 72 L703 89 Z" fill="#1a2238" stroke="#bff4ff" stroke-width="2" stroke-linejoin="round"/>
                <circle cx="680.5" cy="70" r="3" fill="#ff4d5e"/></g></g>
              <circle data-tlamp cx="${TWL[0]}" cy="${TWL[1]}" r="40" fill="url(#${q}-tlg)" opacity="0"/>
              ${[0, 1].map((k) => `<circle data-tring="${k}" cx="${TWL[0]}" cy="${TWL[1]}" r="20" fill="none" stroke="${k ? "#3ddc84" : "#bff4ff"}" stroke-width="${5 - 2 * k}" opacity="0"/>`).join("")}
              ${
                e.watchtower.label
                  ? `<g data-tlab style="opacity:0"><rect x="${TLX}" y="${TLY}" width="640" height="${l2 ? 118 : 70}" rx="22" fill="rgba(6,14,24,0.88)" stroke="${wc}" stroke-width="3"/>
                <text x="${TLX + 320}" y="${TLY + 48}" text-anchor="middle" font-family="JetBrains Mono" font-size="29" letter-spacing="2" fill="#bff4ff" style="opacity:1;white-space:normal">${h.esc(l1)}</text>
                ${l2 ? `<text x="${TLX + 320}" y="${TLY + 96}" text-anchor="middle" font-family="JetBrains Mono" font-size="29" letter-spacing="2" fill="#bff4ff" style="opacity:1;white-space:normal">${h.esc(l2)}</text>` : ""}</g>`
                  : ""
              }</g>`;
          })()
        : "";
      // the circuit breaker: a steel panel with hazard stripes, four small breakers and a big main switch on the left flank
      const BKP = [95, 470],
        BKW = 210,
        BKH = 236,
        BKS = 1.25;
      const breakerG = e.breaker
        ? (() => {
            const HZ = Array.from(
              { length: 12 },
              (_, i) =>
                `<path d="M${-BKW / 2 + i * 22 - 20} ${-BKH / 2 + 30} L${-BKW / 2 + i * 22} ${-BKH / 2} L${-BKW / 2 + i * 22 + 11} ${-BKH / 2} L${-BKW / 2 + i * 22 - 9} ${-BKH / 2 + 30} Z" fill="#14161c"/>`,
            ).join("");
            return `<defs><linearGradient id="${q}-stl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fb0c4"/><stop offset="0.45" stop-color="#5d6b80"/><stop offset="1" stop-color="#323b4c"/></linearGradient>
              <clipPath id="${q}-bkc"><rect x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="${BKH}" rx="16"/></clipPath></defs>
            <g data-brk style="opacity:0"><g data-bkw transform="translate(${BKP[0]} ${BKP[1]}) scale(${BKS})">
              <rect data-bkg x="${-BKW / 2 - 8}" y="${-BKH / 2 - 8}" width="${BKW + 16}" height="${BKH + 16}" rx="22" fill="none" stroke="#3ddc84" stroke-width="14" stroke-opacity="0.3" style="filter:blur(8px)"/>
              <rect x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="${BKH}" rx="16" fill="url(#${q}-stl)" stroke="#d6e0ec" stroke-width="3"/>
              <g clip-path="url(#${q}-bkc)"><rect x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="30" fill="#ffc857"/>${HZ}
                <rect data-bksh x="-200" y="${-BKH / 2}" width="60" height="${BKH}" fill="rgba(255,255,255,0.35)" transform="skewX(-20)"/></g>
              <rect x="${-BKW / 2 + 12}" y="${-BKH / 2 + 38}" width="${BKW - 24}" height="34" rx="6" fill="#151a26" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
              <text x="0" y="${-BKH / 2 + 65}" text-anchor="middle" font-family="Bebas Neue" font-size="28" fill="#f2f3f7" letter-spacing="1" style="opacity:1;white-space:normal">${h.esc(e.breaker.label || "CIRCUIT BREAKER")}</text>
              ${[0, 1, 2, 3].map((k) => `<g transform="translate(${-BKW / 2 + 22} ${-BKH / 2 + 88 + k * 34})"><rect width="44" height="26" rx="5" fill="#151a26" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><rect data-bt="${k}" x="4" y="4" width="18" height="18" rx="4" fill="#5d6b80"/><circle data-bl="${k}" cx="56" cy="13" r="6" fill="#2a3040"/></g>`).join("")}
              <rect x="18" y="${-BKH / 2 + 84}" width="62" height="128" rx="12" fill="#0e1119" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
              <text x="49" y="${-BKH / 2 + 104}" text-anchor="middle" font-family="JetBrains Mono" font-size="14" fill="#9fe8b8" style="opacity:1;white-space:normal">ON</text>
              <text x="49" y="${-BKH / 2 + 204}" text-anchor="middle" font-family="JetBrains Mono" font-size="14" fill="#ffb3bb" style="opacity:1;white-space:normal">OFF</text>
              <g data-lev transform="translate(49 ${-BKH / 2 + 148})"><rect x="-6" y="-44" width="12" height="44" rx="5" fill="#c9d3e0" stroke="#5d6b80" stroke-width="1.5"/><rect x="-24" y="-60" width="48" height="24" rx="10" fill="#ff4d5e" stroke="#ffd6da" stroke-width="2.5"/><rect x="-24" y="-60" width="48" height="8" rx="4" fill="rgba(255,255,255,0.35)"/></g>
              <circle cx="49" cy="${-BKH / 2 + 148}" r="9" fill="#323b4c" stroke="#d6e0ec" stroke-width="2"/>
              <circle data-bon cx="${BKW / 2 - 16}" cy="${-BKH / 2 + 46}" r="0" fill="#3ddc84"/>
              ${[
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
              ]
                .map(
                  ([a, b], k) =>
                    `<g data-bb="${k}" opacity="0" transform="translate(${a * (BKW / 2 - 12)} ${b * (BKH / 2 - 12) + (b < 0 ? 26 : 0)})"><circle r="6.5" fill="#d6e0ec" stroke="#323b4c" stroke-width="2"/><path d="M-4 0 H4" stroke="#323b4c" stroke-width="2"/></g>`,
                )
                .join("")}
              <rect data-bkf x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="${BKH}" rx="16" fill="#fff" opacity="0"/></g>
              ${[0, 1].map((k) => `<rect data-bkr="${k}" x="0" y="0" width="10" height="10" rx="20" fill="none" stroke="${k ? "#ff4d5e" : "#3ddc84"}" stroke-width="5" opacity="0"/>`).join("")}</g>`;
          })()
        : "";
      const ext =
        eye ||
        core ||
        meter ||
        passport ||
        lensG ||
        printG ||
        haloG ||
        towerG ||
        breakerG
          ? `<svg data-ext viewBox="0 ${-120} 1600 1320" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">${eye}${core}${meter}${passport}${printG}${lensG}${haloG}${breakerG}${towerG}</svg>`
          : "";
      // a clear water line across the berg (its waterline sits at 20.5% of the box) with a cool wash below it
      const water = e.water
        ? `<div data-layout-ignore style="position:absolute;left:-35%;width:170%;top:20.45%;height:79.5%;pointer-events:none;background:linear-gradient(180deg, rgba(60,160,230,0.22), rgba(6,14,34,0) 90%);-webkit-mask-image:linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent);mask-image:linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)"></div>
          <div data-layout-ignore style="position:absolute;left:-35%;width:170%;top:20.45%;height:4px;margin-top:-2px;background:linear-gradient(90deg, rgba(155,238,255,0), rgba(155,238,255,0.95) 18%, rgba(155,238,255,0.95) 82%, rgba(155,238,255,0));box-shadow:0 0 18px rgba(155,238,255,0.7)"></div>`
        : "";
      return `<div class="${p}-ice" style="position:relative;width:${e.w || 1100}px;height:${((e.w || 1100) * 1320) / 1600}px">${html}${water}${ext}${armour}${twin}</div>`;
    },
    setup: (node, e, c) => {
      const q = `${c.p}i${e.__i}`;
      const labs = Array.from(node.querySelectorAll(`.${q}-lab`));
      const nodes = Array.from(node.querySelectorAll(`.${q}-node`));
      const sweep = node.querySelector(`#${q}-sweep`);
      const n = (e.labels || window.ICE.LABELS).length;
      const arm = node.querySelector("[data-arm]");
      const armAt = e.armour ? c.T(e.armour.at, c.tIn + 1) : 0;
      const twin = node.querySelector("[data-twin]"),
        twLine = node.querySelector("[data-twline]"),
        ghost = node.querySelector("[data-ghost]"),
        twLab = node.querySelector("[data-twlab]");
      const twinAt = e.twin ? c.T(e.twin.at, c.tIn + 1.5) : 0;
      const eyeG = node.querySelector("[data-eye]"),
        eyeAt = e.eye ? c.T(e.eye.at, c.tIn + 0.5) : 0;
      const coreG = node.querySelector("[data-core]"),
        coreAt = e.core ? c.T(e.core.at, c.tIn + 0.5) : 0,
        coreMove = coreG
          ? vaultMotion(
              coreG,
              170,
              e.core.close != null ? c.T(e.core.close, null) : null,
              c,
            )
          : null;
      const meterG = node.querySelector("[data-meter]"),
        meterAt = e.meter ? c.T(e.meter.at, c.tIn + 0.5) : 0,
        orbit = node.querySelector("[data-orbit]"),
        oticks = node.querySelector("[data-oticks]"),
        mg = node.querySelector("[data-mg]"),
        needle = node.querySelector("[data-gn]");
      const mtags = Array.from(node.querySelectorAll("[data-tag]")).map(
        (g, i) => ({
          g,
          line: node.querySelector(`[data-tl="${i}"]`),
          q: g.querySelector("[data-tq]"),
          v: g.querySelector("[data-tv]"),
          x: +g.dataset.x,
          y: +g.dataset.y,
          in: meterAt + 0.5 + i * 0.08,
          flip: c.T(e.meter.tags[i].at, meterAt + 1 + i * 0.2),
        }),
      );
      const lensG = node.querySelector("[data-lens]"),
        lensAt = e.lens ? c.T(e.lens.at, c.tIn + 0.5) : 0,
        lring = node.querySelector("[data-lring]"),
        lglass = node.querySelector("[data-lglass]"),
        lglow = node.querySelector("[data-lglow]"),
        lwave = node.querySelector("[data-lwave]"),
        lhl = node.querySelector("[data-lhl]"),
        llab = node.querySelector("[data-llab]"),
        lcap = node.querySelector("[data-lcap]"),
        lfac = Array.from(node.querySelectorAll("[data-lfc]")),
        lsig = Array.from(node.querySelectorAll("[data-lsg]"));
      const printG = node.querySelector("[data-print]"),
        printAt = e.print ? c.T(e.print.at, c.tIn + 0.5) : 0,
        fprr = node.querySelector("[data-fprr]"),
        fpglow = node.querySelector("[data-fpglow]"),
        seal = node.querySelector("[data-seal]"),
        sealg = node.querySelector("[data-sealg]"),
        sring = node.querySelector("[data-sring]"),
        plate = node.querySelector("[data-plate]");
      const passG = node.querySelector("[data-pass]"),
        passAt = e.passport ? c.T(e.passport.at, c.tIn + 0.5) : 0,
        porbit = node.querySelector("[data-porbit]"),
        pbook = node.querySelector("[data-pbook]"),
        pstamps = Array.from(node.querySelectorAll("[data-pst]"));
      const haloEl = node.querySelector("[data-halo]"),
        haloAt = e.halo ? c.T(e.halo.at, c.tIn + 0.5) : 0,
        hrails = Array.from(node.querySelectorAll("[data-hr]")),
        hposts = Array.from(node.querySelectorAll("[data-hp]")),
        haic = node.querySelector("[data-aic]"),
        haiw = node.querySelector("[data-aiw]"),
        haisp = node.querySelector("[data-aisp]"),
        hfl = node.querySelector("[data-hfl]"),
        hws = Array.from(node.querySelectorAll("[data-hw]"));
      const BKC = ["#22d3ee", "#a78bff", "#ffc857", "#3ddc84"];
      const wtEl = node.querySelector("[data-tower]"),
        wtAt = e.watchtower ? c.T(e.watchtower.at, c.tIn + 0.5) : 0,
        wtr = node.querySelector("[data-twr]"),
        wtLamp = node.querySelector("[data-tlamp]"),
        wtGl = node.querySelector("[data-tgl]"),
        wtBm = node.querySelector("[data-bm]"),
        wtBm2 = node.querySelector("[data-bm2]"),
        wtPool = node.querySelector("[data-bpool]"),
        wtBeam = node.querySelector("[data-tbeam]"),
        wtLab = node.querySelector("[data-tlab]"),
        wtRings = Array.from(node.querySelectorAll("[data-tring]"));
      const brEl = node.querySelector("[data-brk]"),
        brAt = e.breaker ? c.T(e.breaker.at, c.tIn + 0.5) : 0,
        brFlip = e.breaker ? c.T(e.breaker.flip, brAt + 1.2) : 0,
        brOff =
          e.breaker && e.breaker.off != null ? c.T(e.breaker.off, null) : null,
        brLights = e.breaker
          ? (e.breaker.lights || []).map((a) => c.T(a, null))
          : [],
        brW = node.querySelector("[data-bkw]"),
        brLev = node.querySelector("[data-lev]"),
        brOn = node.querySelector("[data-bon]"),
        brGlow = node.querySelector("[data-bkg]"),
        brSh = node.querySelector("[data-bksh]"),
        brFl = node.querySelector("[data-bkf]"),
        brBolts = Array.from(node.querySelectorAll("[data-bb]")),
        brBt = Array.from(node.querySelectorAll("[data-bt]")),
        brBl = Array.from(node.querySelectorAll("[data-bl]")),
        brRings = Array.from(node.querySelectorAll("[data-bkr]"));
      const times = labs.map((_, i) =>
        c.T(e.reveal && e.reveal[i], c.tIn + 0.8 + i * 0.6),
      );
      return (t) => {
        if (wtEl) {
          const tp = (t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
          const rise = c.tw(t, wtAt - 0.9, wtAt - 0.05, c.E.outBack),
            lit = c.tw(t, wtAt, wtAt + 0.25),
            flick =
              t > wtAt && t < wtAt + 0.3
                ? Math.floor((t - wtAt) * 30) % 3
                  ? 1
                  : 0.3
                : 1;
          wtEl.style.opacity = c.tw(t, wtAt - 0.9, wtAt - 0.6).toFixed(3);
          wtr.setAttribute(
            "transform",
            `translate(0 ${((1 - Math.min(1.05, rise)) * 130).toFixed(1)})`,
          );
          wtLamp.setAttribute(
            "opacity",
            (lit * flick * (0.85 + 0.15 * Math.sin(t * 5))).toFixed(3),
          );
          wtLamp.setAttribute("r", (40 + 36 * tp(wtAt, 3)).toFixed(1));
          wtGl.setAttribute("opacity", (0.2 + 0.7 * lit * flick).toFixed(3));
          wtRings.forEach((r, k) => {
            const t0 = wtAt + k * 0.9,
              u = Math.min(1, Math.max(0, (t - t0) / 1));
            r.setAttribute("r", (20 + 200 * c.E.out3(u)).toFixed(1));
            r.setAttribute(
              "opacity",
              (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
            );
          });
          const LX = 640,
            LY = 95 - 88 * 2;
          const ph = 0.4 + (t - wtAt) * 1.15,
            ex = 775 + 760 * Math.cos(ph),
            ey = 235 + 60 * Math.sin(ph);
          const dx = ex - LX,
            dy = ey - LY,
            len = Math.max(1, Math.hypot(dx, dy)),
            nx = -dy / len,
            ny = dx / len,
            h0 = 8,
            h1 = 30 + len * 0.07,
            h2 = h1 * 0.35;
          const qq = (s, hh) =>
              `${(LX + nx * hh * s).toFixed(1)} ${(LY + ny * hh * s).toFixed(1)}`,
            ee = (s, hh) =>
              `${(ex + nx * hh * s).toFixed(1)} ${(ey + ny * hh * s).toFixed(1)}`;
          wtBm.setAttribute(
            "d",
            `M${qq(1, h0)} L${ee(1, h1)} L${ee(-1, h1)} L${qq(-1, h0)} Z`,
          );
          wtBm2.setAttribute(
            "d",
            `M${qq(1, 3)} L${ee(1, h2)} L${ee(-1, h2)} L${qq(-1, 3)} Z`,
          );
          wtPool.setAttribute("cx", ex.toFixed(1));
          wtPool.setAttribute("cy", ey.toFixed(1));
          wtPool.setAttribute("rx", (60 + len * 0.06).toFixed(1));
          const back = 0.55 + 0.45 * Math.max(0, Math.sin(ph));
          wtBeam.setAttribute(
            "opacity",
            (lit * flick * back * (0.9 + 0.1 * Math.sin(t * 7))).toFixed(3),
          );
          const al = c.tw(t, wtAt + 0.8, wtAt + 1.3, c.E.outExpo);
          if (wtLab) wtLab.style.opacity = al.toFixed(3);
          if (wtLab)
            wtLab.setAttribute(
              "transform",
              `translate(0 ${((1 - al) * -16).toFixed(1)})`,
            );
        }
        if (brEl) {
          const bp = (t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
          const sl = c.tw(t, brAt - 0.5, brAt + 0.05, c.E.outBack),
            sm = Math.min(1, sl),
            land = bp(brAt + 0.05, 6);
          brEl.style.opacity = Math.min(1, Math.max(0, sl) * 2).toFixed(3);
          brW.setAttribute(
            "transform",
            `translate(${(95 - (1 - sm) * 260).toFixed(1)} ${(470 - (1 - sm) * 60 + 6 * land).toFixed(1)}) rotate(${((1 - sm) * -14).toFixed(2)}) scale(${((0.7 + 0.3 * Math.min(1.05, sl)) * 1.25).toFixed(3)})`,
          );
          brBolts.forEach((b, k) => {
            const u = c.tw(
              t,
              brAt + 0.05 + k * 0.06,
              brAt + 0.2 + k * 0.06,
              c.E.outBack,
            );
            b.setAttribute(
              "opacity",
              Math.min(1, Math.max(0, u) * 2).toFixed(3),
            );
          });
          brFl.setAttribute("opacity", (0.5 * bp(brAt + 0.05, 5)).toFixed(3));
          const up =
            c.tw(t, brFlip - 0.12, brFlip + 0.06, c.E.in3) *
            (brOff != null
              ? 1 - c.tw(t, brOff - 0.1, brOff + 0.08, c.E.in3)
              : 1);
          brLev.setAttribute(
            "transform",
            `translate(49 ${(-236 / 2 + 148).toFixed(1)}) scale(1 ${(-1 + 2 * up).toFixed(3)})`,
          );
          const on = up > 0.5,
            isOff = brOff != null && t > brOff,
            armed = t > brFlip;
          brOn.setAttribute("r", armed ? "7" : "0");
          brOn.setAttribute("fill", on ? "#3ddc84" : "#ff4d5e");
          brOn.style.filter = `drop-shadow(0 0 ${(6 + 10 * Math.max(bp(brFlip, 2), brOff != null ? bp(brOff, 2) : 0)).toFixed(0)}px ${on ? "#3ddc84" : "#ff4d5e"})`;
          brBt.forEach((b, k) => {
            const lk = brLights[k] != null && t > brLights[k] && !isOff;
            b.setAttribute("x", armed && !isOff ? "22" : "4");
            b.setAttribute(
              "fill",
              lk ? BKC[k] : armed && !isOff ? "#9fb0c4" : "#5d6b80",
            );
            brBl[k].setAttribute(
              "fill",
              isOff ? "#2a3040" : lk ? BKC[k] : armed ? "#2f6a48" : "#2a3040",
            );
          });
          const gl = 0.25 + 0.1 * Math.sin(t * 2.6) + 0.6 * bp(brFlip, 1.6);
          brGlow.setAttribute("stroke", isOff ? "#ff4d5e" : "#3ddc84");
          brGlow.setAttribute(
            "stroke-opacity",
            (isOff ? 0.3 + 0.5 * bp(brOff, 1.2) : gl).toFixed(3),
          );
          brSh.setAttribute(
            "x",
            (-200 + (((t - brAt) * 260) % 700)).toFixed(1),
          );
          [
            [0, brFlip],
            [1, brOff != null ? brOff + 0.05 : 1e9],
          ].forEach(([k, t0]) => {
            const u = Math.min(1, Math.max(0, (t - t0) / 0.9)),
              r = brRings[k],
              w = 210 * 1.25 + 260 * c.E.out3(u),
              hh = 236 * 1.25 + 200 * c.E.out3(u);
            r.setAttribute("x", (95 - w / 2).toFixed(1));
            r.setAttribute("y", (470 - hh / 2).toFixed(1));
            r.setAttribute("width", w.toFixed(1));
            r.setAttribute("height", hh.toFixed(1));
            r.setAttribute(
              "opacity",
              (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
            );
          });
        }
        if (haloEl) {
          const hp = (t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
          const hd = c.tw(t, haloAt, haloAt + 1.2, c.E.io3),
            hb = Math.min(1, hd * 2),
            hf = Math.max(0, Math.min(1, hd * 2 - 1)),
            lock = haloAt + 1.3,
            lk = t >= lock;
          haloEl.style.opacity = c.tw(t, haloAt - 0.1, haloAt + 0.2).toFixed(3);
          const ac = c.tw(t, haloAt, haloAt + 0.5, c.E.outBack);
          haic.style.opacity = Math.min(1, Math.max(0, ac) * 1.4).toFixed(3);
          haiw.setAttribute(
            "r",
            (110 + 10 * Math.sin(t * 3) + 50 * hp(lock, 2)).toFixed(1),
          );
          haisp.setAttribute(
            "transform",
            `translate(790 632) rotate(${((t * 40) % 360).toFixed(1)}) scale(${(Math.max(0, ac) * (1 + 0.2 * hp(lock, 3))).toFixed(3)})`,
          );
          const glow =
            (lk ? 0.3 + 0.1 * Math.sin(t * 2.6) : 0.2 * hd) +
            0.6 * hp(lock, 1.8);
          hrails.forEach((r) => {
            const sd = r.dataset.hr,
              u = sd[0] === "b" ? hb : hf;
            if (sd.endsWith("g")) {
              r.setAttribute(
                "stroke-opacity",
                (glow * (sd[0] === "b" ? 0.6 : 1)).toFixed(3),
              );
              r.style.strokeDasharray = "100 100";
              r.style.strokeDashoffset = (100 * (1 - u)).toFixed(2);
            } else if (sd.endsWith("st") && hd >= 1) {
              r.style.strokeDasharray = "1 5";
              r.style.strokeDashoffset = (-t * 8).toFixed(1);
            } else {
              r.style.strokeDasharray = "100 100";
              r.style.strokeDashoffset = (100 * (1 - u)).toFixed(2);
            }
          });
          hposts.forEach((g, k) => {
            const u = k / 24,
              a = c.tw(
                t,
                haloAt + u * 1.3,
                haloAt + 0.3 + u * 1.3,
                c.E.outBack,
              ),
              kk = Math.min(1, Math.max(0, a));
            g.style.opacity = Math.min(1, kk * 2).toFixed(3);
            g.setAttribute(
              "transform",
              `translate(0 ${((1 - kk) * -28).toFixed(1)})`,
            );
          });
          hfl.setAttribute(
            "opacity",
            c.tw(t, lock - 0.3, lock + 0.3).toFixed(3),
          );
          hws.forEach((w, k) => {
            const u = Math.max(0, Math.min(1, (t - lock - k * 0.16) / 1));
            w.setAttribute("rx", (250 + 190 * c.E.out3(u)).toFixed(1));
            w.setAttribute("ry", (58 + 44 * c.E.out3(u)).toFixed(1));
            w.setAttribute(
              "opacity",
              (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
            );
          });
        }
        if (printG) {
          const cx = +printG.dataset.cx,
            cy = +printG.dataset.cy;
          const fu = c.tw(t, printAt, printAt + 0.9, c.E.io3);
          fprr.setAttribute("width", (+printG.dataset.w * fu).toFixed(1));
          const lockT = printAt + 1,
            pulse = Math.max(0, 1 - Math.abs(t - lockT) / 1.2);
          fpglow.setAttribute(
            "stroke-opacity",
            (0.25 + 0.1 * Math.sin(t * 2.4) + 0.5 * pulse).toFixed(3),
          );
          const se = c.tw(t, lockT - 0.2, lockT, c.E.in3);
          seal.style.opacity = se.toFixed(3);
          sealg.setAttribute(
            "transform",
            `translate(${cx} ${cy}) rotate(-14) scale(${(t < lockT ? 2 - se : 1 + 0.04 * Math.sin((t - lockT) * 3) * (t - lockT < 3 ? 1 : 0)).toFixed(3)})`,
          );
          const u = Math.max(0, Math.min(1, (t - lockT) / 0.9));
          sring.setAttribute(
            "opacity",
            (u > 0 && u < 1 ? (1 - u) * 0.8 : 0).toFixed(3),
          );
          sring.setAttribute(
            "transform",
            `translate(${cx} ${cy}) scale(${(1 + 1.2 * c.E.out3(u)).toFixed(3)}) translate(${-cx} ${-cy})`,
          );
          if (plate)
            plate.style.opacity = c.tw(t, lockT + 0.2, lockT + 0.6).toFixed(3);
        }
        if (lensG) {
          const lf = c.tw(t, lensAt, lensAt + 0.9, c.E.io3),
            lock = lensAt + 1,
            lk = t >= lock,
            pop = Math.max(0, 1 - Math.abs(t - lock) / 1.2);
          lring.setAttribute(
            "stroke-dashoffset",
            ((1 - lf) * 2 * Math.PI * +lring.getAttribute("r")).toFixed(1),
          );
          lglass.setAttribute(
            "opacity",
            (
              c.tw(t, lensAt, lock, c.E.out3) *
              (0.9 + 0.1 * Math.sin(t * 2))
            ).toFixed(3),
          );
          lfac.forEach((f, k) => {
            const a = c.tw(t, lensAt + k * 0.05, lensAt + 0.25 + k * 0.05);
            f.setAttribute(
              "opacity",
              (
                a *
                (0.55 + 0.35 * Math.sin(t * 3 + k * 0.8)) *
                (1 + 0.6 * pop)
              ).toFixed(3),
            );
          });
          lhl.setAttribute("opacity", c.tw(t, lock - 0.3, lock).toFixed(3));
          lglow.setAttribute(
            "stroke-opacity",
            (
              (lk ? 0.22 + 0.08 * Math.sin(t * 2.6) : 0.12 * lf) +
              0.6 * pop
            ).toFixed(3),
          );
          const u = Math.max(0, Math.min(1, (t - lock) / 1));
          lwave.setAttribute(
            "r",
            (+lring.getAttribute("r") * (1 + 0.8 * c.E.out3(u))).toFixed(1),
          );
          lwave.setAttribute(
            "opacity",
            (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
          );
          if (llab) llab.style.opacity = c.tw(t, lock, lock + 0.4).toFixed(3);
          if (lcap)
            lcap.style.opacity = c.tw(t, lock + 0.1, lock + 0.5).toFixed(3);
          const R = +lring.getAttribute("r");
          lsig.forEach((g, i) => {
            const a = c.tw(
              t,
              lock + 0.2 + i * 0.12,
              lock + 0.5 + i * 0.12,
              c.E.outBack,
            );
            const ang =
              (i / lsig.length) * Math.PI * 2 + t * 0.45 - Math.PI / 2;
            g.style.opacity = Math.min(1, Math.max(0, a) * 1.6).toFixed(3);
            g.setAttribute(
              "transform",
              `translate(${(768 + Math.cos(ang) * R * 1.95).toFixed(1)} ${(40 + Math.sin(ang) * R * 1.25).toFixed(1)}) scale(${Math.max(0.001, a).toFixed(3)})`,
            );
          });
        }
        if (passG) {
          passG.style.opacity = c.tw(t, passAt, passAt + 0.3).toFixed(3);
          porbit.setAttribute(
            "stroke-dasharray",
            `${c.tw(t, passAt, passAt + 1.2, c.E.io3).toFixed(4)} 1`,
          );
          const kb = c.tw(t, passAt + 0.2, passAt + 0.8, c.E.outBack);
          pbook.style.opacity = Math.min(1, kb * 1.5).toFixed(3);
          pbook.setAttribute(
            "transform",
            `translate(0 ${((1 - kb) * 50).toFixed(1)})`,
          );
          pstamps.forEach((g, i) => {
            const a = passAt + 0.7 + i * 0.16,
              k = c.tw(t, a, a + 0.25, c.E.outBack);
            g.style.opacity = Math.min(1, k * 2).toFixed(3);
            g.setAttribute(
              "transform",
              `translate(${g.dataset.x} ${g.dataset.y}) scale(${Math.max(0.001, k * (1 + 0.15 * Math.max(0, 1 - (t - a) * 4))).toFixed(3)})`,
            );
          });
        }
        labs.forEach((l, i) => {
          const k = i < n ? c.tw(t, times[i], times[i] + 0.4) : 0;
          l.style.opacity = k.toFixed(3);
          const tx = l.querySelector("text");
          if (tx) tx.style.opacity = k.toFixed(3);
          if (nodes[i]) nodes[i].style.opacity = (0.3 + 0.7 * k).toFixed(3);
        });
        if (sweep)
          sweep.setAttribute("y", (1300 - ((t * 260) % 1700)).toFixed(0));
        if (twin) {
          // band first, then the tether draws out, then the ghost berg surfaces beside it
          const kb = c.tw(t, twinAt, twinAt + 0.6, c.E.out3);
          twin.style.opacity = kb.toFixed(3);
          twin.style.transform = `translateY(${((1 - kb) * 50).toFixed(1)}px)`;
          const kl = c.tw(t, twinAt + 0.3, twinAt + 1.2, c.E.out3);
          if (twLine) {
            twLine.setAttribute(
              "stroke-dasharray",
              `${(kl * (700 + 1.2 * +(twLine.dataset.gs || 0))).toFixed(1)} 4000`,
            );
          }
          const kg = c.tw(t, twinAt + 0.9, twinAt + 1.8, c.E.out3);
          if (ghost) {
            ghost.style.opacity = (0.75 * kg).toFixed(3);
            ghost.style.transform = `translateY(${((1 - kg) * 40 + Math.sin(t * 1.3) * 4).toFixed(1)}px)`;
          }
          if (twLab)
            twLab.style.opacity = c
              .tw(t, twinAt + 1.6, twinAt + 2.1)
              .toFixed(3);
        }
        if (eyeG) {
          // the band unfolds from its middle line
          const k = c.tw(t, eyeAt, eyeAt + 0.6, c.E.out3);
          eyeG.style.opacity = k.toFixed(3);
          eyeG.setAttribute(
            "transform",
            `translate(0 ${(390 * (1 - k)).toFixed(1)}) scale(1 ${Math.max(0.001, k).toFixed(3)})`,
          );
        }
        if (coreG) {
          const k = c.tw(t, coreAt, coreAt + 0.6, c.E.outBack);
          coreG.style.opacity = Math.min(1, k * 1.6).toFixed(3);
          coreG.setAttribute(
            "transform",
            `translate(790 640) scale(${Math.max(0.001, 0.4 + 0.6 * k).toFixed(3)})`,
          );
          coreMove(t);
        }
        if (meterG) {
          // the orbit draws round, its ticks drift; the gauge needle settles; each tag flips $ -> its price
          meterG.style.opacity = c.tw(t, meterAt, meterAt + 0.3).toFixed(3);
          const ko = c.tw(t, meterAt, meterAt + 1, c.E.io3);
          orbit.setAttribute("stroke-dasharray", `${ko.toFixed(4)} 1`);
          oticks.setAttribute("stroke-dashoffset", (-t * 60).toFixed(1));
          oticks.style.opacity = ko.toFixed(3);
          if (mg) {
            const kg = c.tw(t, meterAt + 0.3, meterAt + 0.8, c.E.outBack);
            // when the core vault arrives it takes the gauge's place
            const gone = coreG ? 1 - c.tw(t, coreAt - 0.3, coreAt + 0.1) : 1;
            mg.style.opacity = (Math.min(1, kg * 1.5) * gone).toFixed(3);
            mg.setAttribute(
              "transform",
              `translate(800 620) scale(${Math.max(0.001, 0.5 + 0.5 * kg).toFixed(3)})`,
            );
            const nv = e.meter.needle != null ? e.meter.needle : 0.3;
            const a =
              -135 +
              270 * nv * c.tw(t, meterAt + 0.5, meterAt + 1.6, c.E.outBack);
            needle.setAttribute("transform", `rotate(${a.toFixed(1)})`);
          }
          mtags.forEach((m) => {
            const k = c.tw(t, m.in, m.in + 0.35, c.E.out3);
            const f = c.tw(t, m.flip - 0.15, m.flip + 0.15, c.E.lin);
            const sy = Math.abs(Math.cos(Math.PI * f));
            m.g.setAttribute(
              "transform",
              `translate(${(m.x + (1 - k) * 40).toFixed(1)} ${m.y}) scale(1 ${Math.max(0.02, sy).toFixed(3)})`,
            );
            m.g.style.opacity = k.toFixed(3);
            if (m.line) m.line.style.opacity = k.toFixed(3);
            m.q.style.opacity = f < 0.5 ? "1" : "0";
            m.v.style.opacity = f < 0.5 ? "0" : "1";
          });
        }
        if (arm) {
          // rises up from below, then settles under the keel with a soft glow pulse
          const k = c.tw(t, armAt, armAt + 0.7, c.E.out3);
          arm.style.opacity = k.toFixed(3);
          arm.style.transform = `translateY(${((1 - k) * 60).toFixed(1)}px) scale(${(0.9 + 0.1 * k).toFixed(3)})`;
          arm.style.transformOrigin = "50% 85%";
        }
      };
    },
  };
  X.skyline = {
    absolute: true,
    markup: (e, p) =>
      window.SKY
        ? `<div style="position:absolute;left:0;top:${e.y != null ? e.y : 560}px">${window.SKY.html(`${p}k${e.__i}`, e.seed || 7)}</div>`
        : "",
    setup: (node, e, c) => {
      const wins = Array.from(node.querySelectorAll(`.${c.p}k${e.__i}-win`));
      const base = wins.map((w) => +w.getAttribute("opacity"));
      const ph = wins.map(() => c.r() * 6.28);
      return (t) =>
        wins.forEach((w, i) => {
          w.setAttribute(
            "opacity",
            (base[i] * (0.75 + 0.25 * Math.sin(t * 1.3 + ph[i]))).toFixed(2),
          );
        });
    },
  };

  // A shopfront on a street: a fascia sign, an awning, a window and a door with a hanging sign.
  // "lit" (default) glows warm; "dim" is a dark neighbour. The window shows app screenshots
  // ("photos") or two paned windows either side of the door ("panes", a restaurant). The door
  // can swing open on a beat as its sign flips (CLOSED -> OPEN); a small letter can hide on the fascia.
  X.shopfront = {
    enter: "rise",
    css: (p) => `
      .${p}-sfo { position: relative; }
      .${p}-sfrb { position: absolute; left: 50%; top: 0; transform: translateX(-50%); height: 66px; padding: 4px 56px 0; border-radius: 10px 10px 40px 40px / 10px 10px 18px 18px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 48px; letter-spacing: 0.04em; white-space: nowrap; display: flex; align-items: center; box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
      .${p}-sfbd { position: absolute; left: 0; right: 0; bottom: 0; background: linear-gradient(180deg, #1d1a46, #17143a); border: 3px solid #3a3580; border-bottom: none; }
      .${p}-sffa { position: absolute; display: flex; align-items: center; gap: 16px; padding: 0 26px; border-radius: 16px; white-space: nowrap; overflow: hidden; box-sizing: border-box; }
      .${p}-sfnm { font-family: "DM Sans", sans-serif; font-weight: 800; color: #fff; letter-spacing: -0.01em; }
      .${p}-sfsb { font-size: 22px; letter-spacing: 0.16em; color: #ffc857; padding-top: 6px; }
      .${p}-sflt { margin-left: auto; line-height: 1.1; opacity: 0.85; }
      .${p}-sfaw { position: absolute; }
      .${p}-sfwn { position: absolute; border-radius: 10px; overflow: hidden; box-sizing: border-box; border: 8px solid #2c2860; background: #2c2760; }
      .${p}-sfwl { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 30%, #ffdca3 0%, #ffb067 45%, #b9573a 100%); }
      .${p}-sfph { position: absolute; border-radius: 12px; overflow: hidden; border: 3px solid #1a1840; box-shadow: 0 10px 20px rgba(0,0,0,0.35); }
      .${p}-sfpn { position: absolute; inset: 0; background: linear-gradient(#2c2860, #2c2860) 50% 0 / 6px 100% no-repeat, linear-gradient(#2c2860, #2c2860) 0 50% / 100% 6px no-repeat; }
      .${p}-sfdf { position: absolute; bottom: 0; background: #2a1d3a; border: 4px solid #3a3580; border-bottom: none; border-radius: 6px 6px 0 0; box-sizing: border-box; perspective: 900px; }
      .${p}-sfdr { position: absolute; inset: 4px 4px 0 4px; background: #4a2e3e; border-radius: 4px 4px 0 0; transform-origin: 0 50%; }
      .${p}-sfdg { position: absolute; left: 12%; right: 12%; top: 6%; height: 44%; border-radius: 6px; background: rgba(255,207,138,0.5); }
      .${p}-sfdk { position: absolute; right: 10%; top: 56%; width: 14px; height: 14px; border-radius: 50%; background: #ffc857; }
      .${p}-sfds { position: absolute; left: 50%; top: 64%; transform: translateX(-50%); padding: 6px 12px 3px; border-radius: 6px; background: #1a0f20; border: 2px solid #ffc857; color: #ffc857; font-size: 22px; letter-spacing: 0.12em; white-space: nowrap; }
      .${p}-sfgl { position: absolute; left: 4%; right: 4%; height: 48px; border-radius: 50%; background: #ffb067; filter: blur(14px); }`,
    markup: (e, p, h) => {
      const W = e.w || 760,
        H = e.h || 520,
        dim = e.style === "dim";
      const top = e.banner ? 96 : 0;
      const body = H - top;
      const faH = Math.round(Math.max(64, Math.min(110, body * 0.18)));
      const faY = top + 28;
      const awY = faY + faH + 18;
      const awning = dim ? "none" : e.awning || "gradient";
      const awH = awning === "none" ? 0 : 50;
      const winY = awY + awH + (awning === "none" ? 6 : 34);
      const winH = Math.max(80, H - winY - 40);
      const panes = e.window === "panes" || dim;
      const doorW = Math.round(Math.max(90, W * 0.2));
      const doorH = Math.max(120, H - awY - awH - 26);
      const doorX =
        panes && !dim ? Math.round((W - doorW) / 2) : W - doorW - 36;
      const id = `${p}s${e.__i}`;
      const col = h.color(e.color, dim ? "#4f8cff" : "#ffc857");
      // the awning: a sloped band (the series gradient, or candy stripes), then a row of scallops
      const nS = Math.max(6, Math.round((W - 60) / 70));
      const sw = (W - 60) / nS;
      const stripes = awning === "stripes";
      const stripe = (k) => (k % 2 ? "#ffffff" : "#ff5c8a");
      const band = stripes
        ? Array.from(
            { length: nS },
            (_, k) =>
              `<path d="M${(20 + (k * (W - 40)) / nS).toFixed(1)} 0 H${(20 + ((k + 1) * (W - 40)) / nS).toFixed(1)} L${(30 + (k + 1) * sw).toFixed(1)} ${awH} H${(30 + k * sw).toFixed(1)} Z" fill="${stripe(k)}"/>`,
          ).join("")
        : `<path d="M20 0 H${W - 20} L${W - 30} ${awH} H30 Z" fill="url(#${id}g)"/>`;
      const scallops = Array.from(
        { length: nS },
        (_, k) =>
          `<path d="M${(30 + k * sw).toFixed(1)} ${awH} q${(sw / 2).toFixed(1)} 26 ${sw.toFixed(1)} 0" fill="${stripes ? stripe(k) : k % 2 ? "#ff5c8a" : "#ff9f43"}"/>`,
      ).join("");
      const aw =
        awning === "none"
          ? ""
          : `<svg class="${p}-sfaw" style="left:0;top:${awY}px" width="${W}" height="${awH + 28}" viewBox="0 0 ${W} ${awH + 28}"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>${band}${scallops}</svg>`;
      // the window(s): warm light inside a lit shop, dull panes in a dim one
      const win = (x, w, inner) =>
        `<div class="${p}-sfwn" style="left:${x}px;top:${winY}px;width:${w}px;height:${winH}px">${dim ? "" : `<div class="${p}-sfwl" data-light></div>`}${inner}</div>`;
      let windows = "";
      if (dim) {
        const ww = (W - 100) / 3;
        windows = [0, 1, 2]
          .map((k) =>
            win(Math.round(40 + k * (ww + 10)), Math.round(ww - 10), ""),
          )
          .join("");
      } else if (panes) {
        const ww = Math.round(doorX - 70);
        windows =
          win(36, ww, `<div class="${p}-sfpn"></div>`) +
          win(doorX + doorW + 34, ww, `<div class="${p}-sfpn"></div>`);
      } else {
        const ww = doorX - 36 - 30;
        const n = 5,
          gap = Math.round(ww * 0.035),
          tw = Math.floor((ww - 16 - gap * (n + 1)) / n),
          th = Math.round(Math.min(winH - 16 - 50, tw * 1.95));
        const tiles = Array.from(
          { length: n },
          (_, k) =>
            `<div class="${p}-sfph" style="left:${gap + k * (tw + gap)}px;top:${Math.round((winH - 16 - th) / 2)}px;width:${tw}px;height:${th}px">${window.GLIMPSE ? window.GLIMPSE.art([1, 2, 3, 0, 5][k], tw, th, `${id}a${k}`) : ""}</div>`,
        ).join("");
        windows = win(36, ww, tiles);
      }
      const door = dim
        ? ""
        : `<div class="${p}-sfdf" style="left:${doorX}px;width:${doorW}px;height:${doorH}px"><div class="${p}-sfdr" data-door><div class="${p}-sfdg"></div><div class="${p}-sfdk"></div>${e.door ? `<div class="${p}-sfds mono" data-sign>${h.esc(e.door)}</div><div class="${p}-sfds mono" data-sign2 style="opacity:0;color:#3ddc84;border-color:#3ddc84">${h.esc(e.openText || "OPEN")}</div>` : ""}</div></div>`;
      const fascia = dim
        ? `<div class="${p}-sffa" style="left:30px;top:${faY}px;width:${W - 60}px;height:${Math.round(faH * 0.7)}px;justify-content:center;background:#0e0c26;border:2px solid color-mix(in srgb, ${col} 50%, transparent)"><span class="mono" style="font-size:22px;letter-spacing:0.2em;color:${col};opacity:0.8">${h.esc(e.name || "")}</span></div>`
        : `<div class="${p}-sffa" style="left:40px;top:${faY}px;width:${W - 80}px;height:${faH}px;background:linear-gradient(180deg, #1e1b48, #120f30);border:3px solid rgba(255,200,87,0.6);box-shadow:0 0 40px rgba(255,159,67,0.35)"><span class="${p}-sfnm" style="font-size:${Math.round(faH * 0.48)}px">${h.esc(e.name || "")}</span>${e.sub ? `<span class="${p}-sfsb mono">${h.esc(e.sub)}</span>` : ""}${e.letter ? `<span class="${p}-sflt serif" style="font-size:${Math.round(faH * 0.42)}px;${h.ink("gradient")}">${h.esc(e.letter)}</span>` : ""}</div>`;
      return `<div class="${p}-sfo" style="width:${W}px;height:${H}px">
        ${dim ? "" : `<div class="${p}-sfgl" data-glow style="top:${H - 26}px"></div>`}
        <div class="${p}-sfbd" style="top:${top}px"></div>
        ${e.banner ? `<div class="${p}-sfrb bebas">${h.esc(e.banner)}</div>` : ""}
        ${fascia}${aw}${windows}${door}
      </div>`;
    },
    setup: (node, e, c) => {
      const lights = Array.from(node.querySelectorAll("[data-light]"));
      const glow = node.querySelector("[data-glow]");
      const door = node.querySelector("[data-door]");
      const s1 = node.querySelector("[data-sign]");
      const s2 = node.querySelector("[data-sign2]");
      const lightAt = e.light != null ? c.T(e.light, c.tIn) : null;
      const openAt = e.open != null ? c.T(e.open, c.tIn + 1) : null;
      return (t) => {
        const k = lightAt == null ? 1 : c.tw(t, lightAt, lightAt + 0.6);
        lights.forEach((l) => (l.style.opacity = k.toFixed(3)));
        if (glow) glow.style.opacity = (0.18 * k).toFixed(3);
        if (openAt != null) {
          const o = c.tw(t, openAt, openAt + 0.7, c.E.io3);
          if (door)
            door.style.transform = `rotateY(${(-62 * o).toFixed(2)}deg)`;
          const f = c.tw(t, openAt - 0.1, openAt + 0.2);
          if (s1) s1.style.opacity = (1 - f).toFixed(3);
          if (s2) s2.style.opacity = f.toFixed(3);
        }
      };
    },
  };

  // A crack: a jagged hairline that shoots out from (x, y) along `angle` on a beat, with a few
  // branches. Seeded, so the same every render.
  X.crack = {
    enter: "fade",
    markup: (e, p, h) => {
      const r = seeded(e.seed != null ? e.seed : 11);
      const L = e.length || 900,
        a0 = ((e.angle || 0) * Math.PI) / 180,
        jag = e.jag != null ? e.jag : 40,
        w = e.width || 3;
      const col = h.color(e.color, "#ff4d5e");
      const line = (x0, y0, ang, len, amp) => {
        const n = Math.max(3, Math.round(len / 70));
        const pts = [[x0, y0]];
        const nx = -Math.sin(ang),
          ny = Math.cos(ang);
        for (let k = 1; k <= n; k++) {
          const d = (len * k) / n,
            off = k < n ? (r() - 0.5) * amp : (r() - 0.5) * amp * 0.5;
          pts.push([
            x0 + Math.cos(ang) * d + nx * off,
            y0 + Math.sin(ang) * d + ny * off,
          ]);
        }
        return pts;
      };
      const main = line(0, 0, a0, L, jag);
      const parts = [{ pts: main, w, k0: 0, share: 1 }];
      const nb = e.branches != null ? e.branches : 3;
      for (let b = 0; b < nb; b++) {
        const at = 0.2 + r() * 0.65;
        const i = Math.max(
          1,
          Math.min(main.length - 2, Math.round(at * (main.length - 1))),
        );
        const side = b % 2 ? 1 : -1;
        const ang = a0 + side * (0.5 + r() * 0.6);
        parts.push({
          pts: line(
            main[i][0],
            main[i][1],
            ang,
            L * (0.14 + r() * 0.2),
            jag * 0.7,
          ),
          w: Math.max(1, w * 0.62),
          k0: i / (main.length - 1),
          share: 0.45,
        });
      }
      e.__crack = parts.map((q) => ({ k0: q.k0, share: q.share }));
      const d = (pts) =>
        "M" +
        pts.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" L");
      return `<svg width="2" height="2" style="position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 0 6px ${col})">${parts
        .map(
          (q, i) =>
            `<path data-ck="${i}" d="${d(q.pts)}" fill="none" stroke="${col}" stroke-width="${q.w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join("")}</svg>`;
    },
    setup: (node, e, c) => {
      const paths = Array.from(node.querySelectorAll("[data-ck]"));
      const at = c.T(e.at, c.tIn);
      const dur = e.dur || 0.16;
      const meta = e.__crack || [];
      const lens = paths.map((q) =>
        q.getTotalLength ? q.getTotalLength() : 1000,
      );
      paths.forEach((q, i) => q.setAttribute("stroke-dasharray", `${lens[i]}`));
      return (t) =>
        paths.forEach((q, i) => {
          const m = meta[i] || { k0: 0, share: 1 };
          const s = at + m.k0 * dur;
          const k = c.tw(t, s, s + dur * m.share, c.E.out2);
          q.setAttribute("stroke-dashoffset", (lens[i] * (1 - k)).toFixed(1));
          q.style.opacity = k > 0 ? "1" : "0";
        });
    },
  };

  // A labelled switch that slides on or off on beats: a settings row, or a row on a card.
  X.toggle = {
    enter: "rise",
    css: (p) => `
      .${p}-tgo { display: flex; align-items: center; gap: 22px; white-space: nowrap; box-sizing: border-box; }
      .${p}-tgo.${p}-tgc { justify-content: space-between; padding: 18px 26px; border-radius: 18px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(255,255,255,0.1); }
      .${p}-tgk { position: relative; flex: none; width: 88px; height: 48px; border-radius: 24px; background: #2a3042; }
      .${p}-tgk i { position: absolute; left: 5px; top: 5px; width: 38px; height: 38px; border-radius: 50%; background: #c9ccd8; box-shadow: 0 3px 8px rgba(0,0,0,0.4); }
      .${p}-tgl b { position: relative; display: inline-block; font-size: 32px; font-weight: 600; color: #f2f3f7; }
      .${p}-tgl b u { position: absolute; left: -2px; right: -2px; top: 52%; height: 3px; border-radius: 2px; background: #8a90a2; transform-origin: 0 50%; transform: scaleX(0); }
      .${p}-tgl small { display: block; margin-top: 4px; font-size: 18px; color: #8a90a2; }`,
    markup: (e, p, h) => {
      const card = e.style === "card";
      // `size` (the label's pixels, default 32) scales the switch with it
      const z = e.size ? e.size / 32 : 1;
      const sw = `<div class="${p}-tgk" data-track${e.size ? ` style="width:${Math.round(88 * z)}px;height:${Math.round(48 * z)}px;border-radius:${Math.round(24 * z)}px"` : ""}><i data-knob${e.size ? ` style="left:${Math.round(5 * z)}px;top:${Math.round(5 * z)}px;width:${Math.round(38 * z)}px;height:${Math.round(38 * z)}px"` : ""}></i></div>`;
      const lab = `<div class="${p}-tgl"><b${e.size ? ` style="font-size:${e.size}px"` : ""}>${h.esc(e.label || "")}<u data-strike></u></b>${e.sub ? `<small class="mono">${h.esc(e.sub)}</small>` : ""}</div>`;
      return `<div class="${p}-tgo${card ? ` ${p}-tgc` : ""}" style="${e.w ? `width:${e.w}px;` : ""}">${card ? lab + sw : sw + lab}</div>`;
    },
    setup: (node, e, c) => {
      const track = node.querySelector("[data-track]"),
        knob = node.querySelector("[data-knob]"),
        strike = node.querySelector("[data-strike]"),
        label = node.querySelector(`.${c.p}-tgl b`);
      const on = rgbOf(c.color(e.color, "#3ddc84"));
      const z = e.size ? e.size / 32 : 1;
      const flips = (e.flips || [])
        .map((a) => c.T(a, null))
        .filter((v) => v != null)
        .sort((a, b) => a - b);
      return (t) => {
        // each flip slides the switch to the other side, from wherever it is
        let v = e.on ? 1 : 0;
        flips.forEach((f) => {
          const target = v > 0.5 ? 0 : 1;
          v += (target - v) * c.tw(t, f, f + 0.28, c.E.io3);
        });
        knob.style.transform = `translateX(${(40 * z * v).toFixed(1)}px)`;
        knob.style.background = rgba(
          mixRgb([201, 204, 216], [255, 255, 255], v),
        );
        track.style.background = rgba(mixRgb([42, 48, 66], on, v));
        track.style.boxShadow =
          v > 0.01 ? `0 0 ${(22 * v).toFixed(0)}px ${rgba(on, 0.5 * v)}` : "";
        if (e.strike) {
          strike.style.transform = `scaleX(${(1 - v).toFixed(3)})`;
          label.style.color = rgba(mixRgb([138, 144, 162], [242, 243, 247], v));
        }
      };
    },
  };

  // A heart-monitor trace that sweeps left to right: a beat at `bpm` (rising to `bpmTo`), big
  // spikes on given beats, and an optional flatline from a beat.
  X.ekg = {
    css: (p) => `
      .${p}-ekgg { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,77,94,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,77,94,0.07) 1px, transparent 1px); background-size: 40px 40px; }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 260;
      const col = h.color(e.color, "#ff4d5e");
      const sw = e.width || 4;
      return `<div style="position:relative;width:${W}px;height:${H}px">${e.grid ? `<div class="${p}-ekgg"></div>` : ""}<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible"><g style="filter:drop-shadow(0 0 8px ${col})"><path data-ea fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/><path data-eb fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/></g><circle data-eh r="7" fill="#fff" style="filter:drop-shadow(0 0 10px ${col})"/></svg></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1600,
        H = e.h || 260;
      const A = node.querySelector("[data-ea]"),
        B = node.querySelector("[data-eb]"),
        head = node.querySelector("[data-eh]");
      const t0 = c.tIn,
        end = Math.min(c.DUR, c.tOut);
      const sweep = e.sweep || 3;
      const b0 = e.bpm != null ? e.bpm : 72,
        b1 = e.bpmTo != null ? e.bpmTo : b0;
      const flat = e.flat != null ? c.T(e.flat, null) : null;
      // the beats, laid out once: the rate moves from bpm to bpmTo across the element's life
      const beats = [];
      if (b0 > 0)
        for (let s = t0 + 0.25; s < end + 0.5 && beats.length < 2000;) {
          beats.push({ t: s, a: 1 });
          const q = Math.max(
            0,
            Math.min(1, (s - t0) / Math.max(0.1, end - t0)),
          );
          s += 60 / Math.max(20, b0 + (b1 - b0) * q);
        }
      (e.spikes || []).forEach((a) => {
        const s = c.T(a, null);
        if (s != null) beats.push({ t: s, a: e.spikeSize || 1.7 });
      });
      const g = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
      // one beat: P wave, Q dip, R spike, S dip, T wave (seconds from the R peak)
      const shape = (d) =>
        0.12 * g(d, -0.17, 0.03) -
        0.12 * g(d, -0.025, 0.008) +
        g(d, 0, 0.011) -
        0.32 * g(d, 0.024, 0.01) +
        0.24 * g(d, 0.2, 0.045);
      const sig = (s) => {
        if (flat != null && s >= flat) return 0;
        let v = 0;
        for (const b of beats)
          if (Math.abs(s - b.t) < 0.4 && (flat == null || b.t < flat))
            v += b.a * shape(s - b.t);
        return v;
      };
      const Y = (v) => (H / 2 - v * H * 0.42).toFixed(1);
      const gap = Math.max(24, W * 0.03);
      return (t) => {
        const run = t - t0;
        if (run <= 0) {
          A.setAttribute("d", "");
          B.setAttribute("d", "");
          head.setAttribute("opacity", "0");
          return;
        }
        const hx = ((run % sweep) / sweep) * W;
        // left of the head: this sweep; right of the gap: what the last sweep wrote
        const seg = (x0, x1, back) => {
          let d = "";
          for (let x = x0; x <= x1; x += 2) {
            const s = t - ((back ? hx + W - x : hx - x) / W) * sweep;
            if (s < t0) continue;
            d += `${d ? " L" : "M"}${x.toFixed(0)} ${Y(sig(s))}`;
          }
          return d;
        };
        A.setAttribute("d", seg(0, hx, false));
        B.setAttribute("d", hx + gap < W ? seg(hx + gap, W, true) : "");
        head.setAttribute("cx", hx.toFixed(1));
        head.setAttribute("cy", Y(sig(t)));
        head.setAttribute("opacity", "1");
      };
    },
  };

  // A rotating dotted globe: land as dots, a light graticule, and regions (glowing clusters with
  // labels) that can go dark on beats, one after another as a wave.
  X.globe = {
    enter: "fade",
    css: (p) => `
      .${p}-glb { position: relative; }
      .${p}-glb svg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-glbl { position: absolute; left: 0; top: 0; height: 34px; padding: 0 14px; border-radius: 17px; display: flex; align-items: center; gap: 8px; font-size: 19px; letter-spacing: 0.18em; white-space: nowrap; background: rgba(8,12,26,0.85); opacity: 0; }
      .${p}-glbl i { width: 9px; height: 9px; border-radius: 50%; flex: none; }
      .${p}-glba { position: absolute; left: 0; top: 0; opacity: 0; }`,
    markup: (e, p, h) => {
      const R = e.r || 260,
        S = 2 * R + 80,
        cx = S / 2;
      const col = h.color(e.color, "#22d3ee");
      const id = `${p}g${e.__i}`;
      const land = (lon, lat) =>
        WORLD_BL.some(
          ([a, b, rx, ry]) => ((lon - a) / rx) ** 2 + ((lat - b) / ry) ** 2 < 1,
        );
      const pts = [];
      const step = e.dot || 3.4;
      for (let lat = -56; lat <= 74; lat += step) {
        const dl = step / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
        for (let lon = -180; lon < 180; lon += dl)
          if (land(lon, lat)) pts.push([lon, lat]);
      }
      e.__globe = pts;
      const rs = seeded(e.seed != null ? e.seed : 5);
      const regions = (e.regions || [])
        .map((q, i) => {
          const rc = h.color(q.color, col);
          const cl = Array.from({ length: 7 }, () => {
            const a = rs() * 6.28,
              d = 4 + rs() * 16;
            return `<circle cx="${(Math.cos(a) * d).toFixed(1)}" cy="${(Math.sin(a) * d).toFixed(1)}" r="${(2 + rs() * 2).toFixed(1)}" fill="#ffd27a"/>`;
          }).join("");
          return `<g data-rg="${i}" opacity="0"><circle data-rglow r="30" fill="${rc}" fill-opacity="0.28"/><circle data-rring r="34" fill="none" stroke="#ff4d5e" stroke-width="3" opacity="0"/><g data-rcl>${cl}</g></g>`;
        })
        .join("");
      const labels = (e.regions || [])
        .map((q, i) =>
          q.label
            ? `<div class="${p}-glbl mono" data-rl="${i}" style="color:${h.color(q.color, col)};border:2px solid color-mix(in srgb, ${h.color(q.color, col)} 60%, transparent)"><i style="background:#3ddc84;box-shadow:0 0 8px #3ddc84"></i><span>${h.esc(q.label)}</span></div>`
            : "",
        )
        .join("");
      // the series app's tile sitting in a region (it blinks out when the region goes dark)
      const apps = (e.regions || [])
        .map((q, i) =>
          q.app && window.GLIMPSE
            ? `<div class="${p}-glba" data-ra="${i}">${window.GLIMPSE.logo(46)}</div>`
            : "",
        )
        .join("");
      return `<div class="${p}-glb" style="width:${S}px;height:${S}px"><svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
        <defs><radialGradient id="${id}s" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#1b2a5a"/><stop offset="0.7" stop-color="#0c1430"/><stop offset="1" stop-color="#070b1c"/></radialGradient></defs>
        <circle cx="${cx}" cy="${cx}" r="${R + 26}" fill="none" stroke="${col}" stroke-opacity="0.18" stroke-width="18" style="filter:blur(10px)"/>
        <circle cx="${cx}" cy="${cx}" r="${R}" fill="url(#${id}s)" stroke="${col}" stroke-opacity="0.55" stroke-width="2.5"/>
        <path data-grat fill="none" stroke="${col}" stroke-opacity="0.16" stroke-width="1.5"/>
        <g data-dots>${pts.map(() => `<circle r="${Math.max(1.6, R * 0.0085).toFixed(2)}" fill="${col}"/>`).join("")}</g>
        <path data-arcs fill="none" stroke="${col}" stroke-opacity="0.75" stroke-width="2.5" stroke-dasharray="7 9"/>
        ${regions}</svg>${labels}${apps}</div>`;
    },
    setup: (node, e, c) => {
      const R = e.r || 260,
        cx = R + 40;
      const tilt = ((e.tilt != null ? e.tilt : 18) * Math.PI) / 180;
      const spin = e.spin != null ? e.spin : 8;
      const lon0 = e.lon || 0;
      const dots = Array.from(node.querySelectorAll("[data-dots] circle"));
      const grat = node.querySelector("[data-grat]"),
        arcs = node.querySelector("[data-arcs]");
      const rg = Array.from(node.querySelectorAll("[data-rg]"));
      const rl = {};
      node.querySelectorAll("[data-rl]").forEach((l) => (rl[l.dataset.rl] = l));
      const ra = {};
      node.querySelectorAll("[data-ra]").forEach((l) => (ra[l.dataset.ra] = l));
      const regs = (e.regions || []).map((q, i) => ({
        q,
        at: c.T(q.at, c.tIn + 0.4 + i * 0.2),
        dark: q.dark != null ? c.T(q.dark, null) : null,
        g: rg[i],
        glow: rg[i].querySelector("[data-rglow]"),
        ring: rg[i].querySelector("[data-rring]"),
        cl: rg[i].querySelector("[data-rcl]"),
        lab: rl[i],
        app: ra[i] || null,
        appAt:
          q.app && q.app !== true
            ? c.T(q.app, null)
            : c.T(q.at, c.tIn + 0.4 + i * 0.2) + 0.3,
        dot: rl[i] ? rl[i].querySelector("i") : null,
        txt: rl[i] ? rl[i].querySelector("span") : null,
        base: rgbOf(c.color(q.color, c.color(e.color, "#22d3ee"))),
      }));
      const D = Math.PI / 180;
      const proj = (lon, lat, rot, rad) => {
        const l = (lon - rot) * D,
          f = lat * D,
          r0 = rad || R;
        const x = r0 * Math.cos(f) * Math.sin(l),
          y0 = r0 * Math.sin(f),
          z0 = r0 * Math.cos(f) * Math.cos(l);
        return [
          cx + x,
          cx - (y0 * Math.cos(tilt) - z0 * Math.sin(tilt)),
          y0 * Math.sin(tilt) + z0 * Math.cos(tilt),
        ];
      };
      const curve = (list) => {
        let d = "",
          pen = false;
        list.forEach(([x, y, z]) => {
          if (z > 0) {
            d += `${pen ? " L" : " M"}${x.toFixed(1)} ${y.toFixed(1)}`;
            pen = true;
          } else pen = false;
        });
        return d;
      };
      const RED = [255, 77, 94],
        GREEN = [61, 220, 132];
      return (t) => {
        // the globe turns west to east: the centre longitude grows with time
        const rot = lon0 + spin * (t - c.tIn);
        // dots: front side only, dimmer toward the rim
        e.__globe.forEach(([lon, lat], i) => {
          const [x, y, z] = proj(lon, lat, rot);
          const d = dots[i];
          if (z <= 0) d.setAttribute("opacity", "0");
          else {
            d.setAttribute("cx", x.toFixed(1));
            d.setAttribute("cy", y.toFixed(1));
            d.setAttribute("opacity", (0.2 + 0.7 * (z / R)).toFixed(2));
          }
        });
        let g = "";
        for (let m = -180; m < 180; m += 30)
          g += curve(
            Array.from({ length: 37 }, (_, k) => proj(m, -90 + k * 5, rot)),
          );
        for (let f = -60; f <= 60; f += 30)
          g += curve(
            Array.from({ length: 73 }, (_, k) => proj(-180 + k * 5, f, rot)),
          );
        grat.setAttribute("d", g);
        // dashed arcs between neighbouring regions, lifted a little off the surface
        let a = "";
        if (e.arcs)
          for (let i = 0; i + 1 < regs.length; i++) {
            const A = regs[i].q,
              B = regs[i + 1].q;
            if (t < Math.max(regs[i].at, regs[i + 1].at) + 0.3) continue;
            a += curve(
              Array.from({ length: 31 }, (_, k) => {
                const u = k / 30;
                return proj(
                  A.lon + (B.lon - A.lon) * u,
                  A.lat + (B.lat - A.lat) * u,
                  rot,
                  R * (1 + 0.12 * Math.sin(Math.PI * u)),
                );
              }),
            );
          }
        arcs.setAttribute("d", a);
        regs.forEach((s) => {
          const [x, y, z] = proj(s.q.lon, s.q.lat, rot, R * 1.01);
          const face = Math.max(0, Math.min(1, z / (R * 0.25)));
          const k = c.tw(t, s.at, s.at + 0.5, c.E.outBack);
          const dk =
            s.dark != null ? c.tw(t, s.dark, s.dark + 0.5, c.E.out3) : 0;
          s.g.setAttribute(
            "opacity",
            (Math.min(1, Math.max(0, k)) * face).toFixed(3),
          );
          s.g.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.6 + 0.4 * Math.min(1.2, Math.max(0, k))).toFixed(3)})`,
          );
          // going dark: the lights go out, the glow turns red and a ring flashes out
          const lc = mixRgb(s.base, RED, dk);
          s.glow.setAttribute("fill", rgba(lc));
          s.cl.setAttribute("opacity", (1 - 0.9 * dk).toFixed(3));
          const rk =
            s.dark != null ? c.tw(t, s.dark, s.dark + 1.1, c.E.out3) : 0;
          s.ring.setAttribute(
            "opacity",
            (dk > 0 ? 0.25 + 0.75 * (1 - rk) : 0).toFixed(3),
          );
          s.ring.setAttribute("r", (34 + 30 * rk).toFixed(1));
          if (s.app) {
            // pops in on its beat; when the region dies it flickers, greys and goes out
            const ak = c.tw(t, s.appAt, s.appAt + 0.4, c.E.outBack);
            const blink =
              dk > 0 && dk < 1
                ? Math.sin((t - s.dark) * 40) > 0
                  ? 1
                  : 0.25
                : 1;
            s.app.style.opacity = (
              Math.min(1, Math.max(0, ak)) *
              face *
              (1 - dk) *
              blink
            ).toFixed(3);
            s.app.style.filter = `grayscale(${dk.toFixed(2)})`;
            s.app.style.transform = `translate(${(x - 23).toFixed(1)}px, ${(y - 23).toFixed(1)}px) scale(${(0.5 + 0.5 * Math.min(1.15, Math.max(0, ak))).toFixed(3)})`;
          }
          if (s.lab) {
            const lk = c.tw(t, s.at + 0.25, s.at + 0.6) * face;
            s.lab.style.opacity = lk.toFixed(3);
            s.lab.style.transform = `translate(${(x - s.lab.offsetWidth / 2).toFixed(1)}px, ${(y - 78).toFixed(1)}px)`;
            s.lab.style.color = rgba(lc);
            s.lab.style.borderColor = rgba(lc, 0.6);
            if (s.dot) {
              const dc = rgba(mixRgb(GREEN, RED, dk));
              s.dot.style.background = dc;
              s.dot.style.boxShadow = `0 0 8px ${dc}`;
            }
            if (s.txt && s.q.darkLabel)
              s.txt.textContent = dk > 0.5 ? s.q.darkLabel : s.q.label;
          }
        });
      };
    },
  };

