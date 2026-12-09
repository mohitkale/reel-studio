  // ---------- cloud-bill and breach props ----------

  // A run of pipe with flanges: an optional elbow down to the floor, a valve wheel that turns shut
  // on a beat, a burst (a crack spraying water until the valve closes) with a growing puddle, a
  // drip, flow dashes, and a plug that snaps on as its pill turns from LEAK FOUND to PLUGGED.
  X.pipe = {
    css: (p) => `
      .${p}-ppl { position: absolute; left: 0; height: 48px; padding: 0 22px; border-radius: 24px; display: flex; align-items: center; gap: 12px; font-size: 22px; white-space: nowrap; background: rgba(13,16,24,0.9); border: 2px solid; }
      .${p}-ppl i { width: 10px; height: 10px; border-radius: 50%; background: currentColor; flex: none; }`,
    markup: (e, p, h) => {
      const W = e.w || 1500,
        S = e.size || 56,
        m = S / 2;
      const drop = e.elbow ? e.drop || 340 : 0;
      const er = S * 0.9;
      const d =
        e.elbow === "left"
          ? `M${m} ${drop} L${m} ${m + er} Q${m} ${m} ${m + er} ${m} L${W} ${m}`
          : e.elbow === "right"
            ? `M0 ${m} L${W - m - er} ${m} Q${W - m} ${m} ${W - m} ${m + er} L${W - m} ${drop}`
            : `M${m} ${m} L${W - m} ${m}`;
      const cap = e.elbow ? "butt" : "round";
      const metal = h.color(e.color, "#a3abc6");
      const nf =
        e.flanges != null ? e.flanges : Math.max(2, Math.round(W / 320));
      const flanges = Array.from({ length: nf }, (_, k) => {
        const x = (W * (k + 0.5)) / nf;
        return `<rect x="${(x - S * 0.15).toFixed(1)}" y="-9" width="${(S * 0.3).toFixed(1)}" height="${S + 18}" rx="4" fill="#5b6486" stroke="#2c3247" stroke-width="2"/>`;
      }).join("");
      const floor = e.elbow ? drop : e.floor || S + 300;
      const floorLine = e.elbow
        ? `<line x1="-60" y1="${drop}" x2="${W + 80}" y2="${drop}" stroke="#2e3550" stroke-width="3"/>`
        : "";
      let valve = "";
      if (e.valve) {
        const vx = (e.valve.x != null ? e.valve.x : 0.18) * W,
          R = S * 1.25,
          cy = -S * 0.7 - R;
        const vc = h.color(e.valve.color, "#ff4d5e");
        const spokes = Array.from({ length: 5 }, (_, k) => {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          return `<line x1="0" y1="0" x2="${(Math.cos(a) * R).toFixed(1)}" y2="${(Math.sin(a) * R).toFixed(1)}"/>`;
        }).join("");
        valve = `<rect x="${(vx - S * 0.2).toFixed(1)}" y="${(-S * 0.7).toFixed(1)}" width="${(S * 0.4).toFixed(1)}" height="${(S * 0.7 + 4).toFixed(1)}" fill="#5b6486" stroke="#2c3247" stroke-width="2"/>
          <path data-varrow d="M${(vx - R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} Q${vx.toFixed(1)} ${(cy - R * 2.1).toFixed(1)} ${(vx + R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} M${(vx + R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} l-22 -4 M${(vx + R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} l2 -22" fill="none" stroke="#3ddc84" stroke-width="5" stroke-linecap="round" style="opacity:0"/>
          <g data-wheel="${vx.toFixed(1)} ${cy.toFixed(1)}" transform="translate(${vx.toFixed(1)} ${cy.toFixed(1)})"><circle r="${R.toFixed(1)}" fill="none" stroke="${vc}" stroke-width="${(S * 0.22).toFixed(1)}"/><g stroke="${vc}" stroke-width="${(S * 0.13).toFixed(1)}" stroke-linecap="round">${spokes}</g><circle r="${(S * 0.22).toFixed(1)}" fill="#c9ccd8"/></g>`;
      }
      let burst = "";
      if (e.burst) {
        const bx = (e.burst.x != null ? e.burst.x : 0.66) * W;
        burst = `<path data-crk d="M${bx - 3} -3 L${bx + 7} ${(S * 0.3).toFixed(1)} L${bx - 6} ${(S * 0.56).toFixed(1)} L${bx + 7} ${(S * 0.82).toFixed(1)} L${bx + 2} ${S + 5}" fill="none" stroke="#10131d" stroke-width="4" stroke-linejoin="round" style="opacity:0"/>
          <g data-spray>${Array.from({ length: 70 }, (_, k) => `<circle r="${(2 + (k % 5)).toFixed(0)}" fill="${["#8fd8ff", "#4f8cff", "#c8f0ff", "#5ab4ff"][k % 4]}" style="opacity:0"/>`).join("")}</g>`;
      }
      const puddle =
        e.puddle && e.burst
          ? `<ellipse data-pud cx="${((e.burst.x != null ? e.burst.x : 0.66) * W).toFixed(1)}" cy="${floor}" rx="0" ry="0" fill="rgba(79,140,255,0.45)" stroke="#8fb6ff" stroke-width="2"/>`
          : "";
      const drip = e.drip
        ? `<path data-drop d="M0 -9 C5 -2 7 3 0 9 C-7 3 -5 -2 0 -9 Z" fill="#5ab4ff" style="opacity:0"/>`
        : "";
      let plug = "";
      if (e.plug) {
        const px = (e.plug.x != null ? e.plug.x : 0.5) * W;
        plug = `<g data-plug="${px.toFixed(1)} ${m}" style="opacity:0"><rect x="${(px - S * 0.75).toFixed(1)}" y="${(-S * 0.18).toFixed(1)}" width="${(S * 0.22).toFixed(1)}" height="${(S * 1.36).toFixed(1)}" rx="4" fill="#5b6486" stroke="#2c3247" stroke-width="2"/><rect x="${(px + S * 0.53).toFixed(1)}" y="${(-S * 0.18).toFixed(1)}" width="${(S * 0.22).toFixed(1)}" height="${(S * 1.36).toFixed(1)}" rx="4" fill="#5b6486" stroke="#2c3247" stroke-width="2"/><rect x="${(px - S * 0.48).toFixed(1)}" y="${(-S * 0.3).toFixed(1)}" width="${(S * 0.96).toFixed(1)}" height="${(S * 1.6).toFixed(1)}" rx="${(S * 0.22).toFixed(1)}" fill="#3ddc84" stroke="#c8ffe0" stroke-width="3" style="filter:drop-shadow(0 0 14px #3ddc84)"/><line x1="${(px - S * 0.22).toFixed(1)}" y1="${m}" x2="${(px + S * 0.22).toFixed(1)}" y2="${m}" stroke="#0d2a1a" stroke-width="5" stroke-linecap="round"/></g>`;
      }
      const flow = e.flow
        ? `<path data-flow d="${d}" fill="none" stroke="#22d3ee" stroke-opacity="0.75" stroke-width="${Math.max(3, S * 0.09).toFixed(1)}" stroke-dasharray="${(S * 0.45).toFixed(1)} ${(S * 0.55).toFixed(1)}"/>`
        : "";
      const pill = e.label
        ? `<div class="${p}-ppl mono" data-pill style="top:-${e.valve ? S * 3.6 + 72 : 78}px"><i></i><span>${h.esc(e.label)}</span></div>`
        : "";
      return `<div style="position:relative;width:${W}px;height:${S}px">${pill}<svg width="${W}" height="${S}" style="position:absolute;left:0;top:0;overflow:visible">${floorLine}${puddle}
        <path d="${d}" fill="none" stroke="#2c3247" stroke-width="${S + 6}" stroke-linecap="${cap}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="${metal}" stroke-width="${S}" stroke-linecap="${cap}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="#000" stroke-opacity="0.16" stroke-width="${(S * 0.3).toFixed(1)}" stroke-linecap="${cap}" transform="translate(0 ${(S * 0.3).toFixed(1)})"/>
        <path d="${d}" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="${(S * 0.2).toFixed(1)}" stroke-linecap="${cap}" transform="translate(0 ${(-S * 0.22).toFixed(1)})"/>
        ${flow}${flanges}${valve}${burst}${drip}${plug}</svg></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1500,
        S = e.size || 56;
      const r = seeded(e.seed != null ? e.seed : 4);
      const floor = e.elbow ? e.drop || 340 : e.floor || S + 300;
      const vAt = e.valve ? c.T(e.valve.at, null) : null;
      const pAt = e.plug ? c.T(e.plug.at, null) : null;
      const stop = vAt != null ? vAt + 0.9 : Infinity;
      const wheel = node.querySelector("[data-wheel]"),
        arrow = node.querySelector("[data-varrow]");
      const crk = node.querySelector("[data-crk]"),
        pud = node.querySelector("[data-pud]"),
        drop = node.querySelector("[data-drop]"),
        plug = node.querySelector("[data-plug]"),
        flow = node.querySelector("[data-flow]"),
        pill = node.querySelector("[data-pill]");
      const bAt = e.burst ? c.T(e.burst.at, c.tIn + 0.3) : 0,
        bx = e.burst ? (e.burst.x != null ? e.burst.x : 0.66) * W : 0;
      const P = 1;
      const drops = Array.from(
        node.querySelectorAll("[data-spray] circle"),
      ).map((el) => ({
        el,
        ph: r() * P,
        vx: (r() - 0.5) * 640,
        vy: -(120 + r() * 420),
      }));
      const pw =
        e.puddle && e.puddle !== true && e.puddle.w ? e.puddle.w : W * 0.4;
      const dx = e.drip ? (e.drip.x != null ? e.drip.x : 0.5) * W : 0,
        dAt = e.drip ? c.T(e.drip.at, c.tIn + 0.3) : 0,
        fallD = e.elbow ? floor - S : e.drip && e.drip.fall ? e.drip.fall : 90;
      const label = e.label || "",
        fixed = e.plugLabel || `${label} · PLUGGED ✓`;
      const alarm = [255, 77, 94],
        ok = [61, 220, 132];
      return (t) => {
        if (wheel) {
          // the wheel turns shut over 1.2 s; a green arrow shows the way
          const k = vAt != null ? c.tw(t, vAt, vAt + 1.2, c.E.io3) : 0;
          wheel.setAttribute(
            "transform",
            `translate(${wheel.dataset.wheel}) rotate(${(300 * k).toFixed(1)})`,
          );
          if (arrow)
            arrow.style.opacity =
              vAt != null
                ? (
                    c.tw(t, vAt - 0.3, vAt) *
                    (1 - c.tw(t, vAt + 1.5, vAt + 1.9))
                  ).toFixed(3)
                : "0";
        }
        if (crk) crk.style.opacity = t >= bAt ? "1" : "0";
        drops.forEach((q) => {
          // each drop leaves the crack every P seconds (from its phase) until the valve shuts
          const k = Math.floor((t - bAt - q.ph) / P);
          const e0 = bAt + q.ph + k * P,
            age = t - e0;
          const y = S * 0.3 + q.vy * age + 450 * age * age;
          const on = k >= 0 && e0 < stop && y < floor;
          q.el.style.opacity = on ? (1 - 0.6 * (age / P)).toFixed(3) : "0";
          if (on) {
            q.el.setAttribute("cx", (bx + q.vx * age).toFixed(1));
            q.el.setAttribute("cy", y.toFixed(1));
          }
        });
        if (pud) {
          const k = c.tw(
            t,
            bAt + 0.3,
            stop === Infinity ? bAt + 8 : stop + 0.5,
            c.E.out2,
          );
          pud.setAttribute("rx", ((pw / 2) * k).toFixed(1));
          pud.setAttribute("ry", ((pw / 20) * k).toFixed(1));
        }
        if (drop) {
          // a drop every 0.9 s from the underside, until the plug goes on
          const k = Math.floor((t - dAt) / 0.9),
            e0 = dAt + k * 0.9,
            age = t - e0;
          const fall = 700 * age * age;
          const on = k >= 0 && (pAt == null || e0 < pAt) && fall < fallD;
          drop.style.opacity = on ? (1 - (fall / fallD) * 0.6).toFixed(3) : "0";
          drop.setAttribute(
            "transform",
            `translate(${dx.toFixed(1)} ${(S + 10 + fall).toFixed(1)}) scale(${(0.6 + Math.min(0.4, age)).toFixed(2)})`,
          );
        }
        const plugged = pAt != null ? c.tw(t, pAt, pAt + 0.3) : 0;
        if (plug) {
          const k = c.tw(t, pAt, pAt + 0.35, c.E.outBack);
          const [px, py] = plug.dataset.plug.split(" ");
          plug.style.opacity = Math.min(1, k * 2).toFixed(3);
          plug.setAttribute(
            "transform",
            `translate(${px} ${py}) scale(${(1.6 - 0.6 * Math.min(1.05, k)).toFixed(3)}) translate(${-px} ${-py})`,
          );
        }
        if (flow) {
          flow.setAttribute("stroke-dashoffset", (-t * S * 2).toFixed(1));
          flow.setAttribute(
            "stroke",
            rgba(mixRgb([34, 211, 238], ok, plugged)),
          );
        }
        if (pill) {
          const col = rgba(mixRgb(alarm, ok, plugged));
          pill.style.color = col;
          pill.style.borderColor = col;
          pill.style.background = rgba(
            mixRgb([13, 16, 24], ok, 0.12 * plugged),
            0.9,
          );
          const txt = pAt != null && t >= pAt + 0.15 ? fixed : label;
          const sp = pill.lastElementChild;
          if (sp.textContent !== txt) sp.textContent = txt;
          pill.style.transform = `scale(${(1 + 0.08 * Math.sin(Math.PI * c.tw(t, pAt == null ? 1e9 : pAt + 0.1, pAt == null ? 1e9 : pAt + 0.5))).toFixed(3)})`;
        }
      };
    },
  };

  // A side-view bus or car that drives in along a road line; on `swap` one turns into the other
  // (a 50-seat bus becomes a small car). Riders sit in lit windows.
  const wheelG = (x, y, r) =>
    `<g data-whl="${x.toFixed(1)} ${y.toFixed(1)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#1a1d2a" stroke="#3a4058" stroke-width="${(r * 0.1).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 0.45).toFixed(1)}" fill="#7c84a0"/><g stroke="#2a2f42" stroke-width="${(r * 0.12).toFixed(1)}" stroke-linecap="round">${[0, 120, 240].map((a) => `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + Math.cos((a * Math.PI) / 180) * r * 0.42).toFixed(1)}" y2="${(y + Math.sin((a * Math.PI) / 180) * r * 0.42).toFixed(1)}"/>`).join("")}</g></g>`;
  const rider = (x, y, s) =>
    `<circle cx="${x.toFixed(1)}" cy="${(y - s * 0.3).toFixed(1)}" r="${(s * 0.26).toFixed(1)}" fill="#ff9f43" stroke="#fff" stroke-width="${Math.max(1.5, s * 0.03).toFixed(1)}"/><path d="M${(x - s * 0.32).toFixed(1)} ${(y + s * 0.32).toFixed(1)} Q${x.toFixed(1)} ${(y - s * 0.12).toFixed(1)} ${(x + s * 0.32).toFixed(1)} ${(y + s * 0.32).toFixed(1)} Z" fill="#e8963c"/>`;
  const busSvg = (q, W, col, n, riders, sign) => {
    const H = W * 0.25,
      wr = H * 0.18;
    const x0 = W * 0.035,
      x1 = W * 0.86,
      gap = W * 0.013,
      ww = (x1 - x0 - gap * (n - 1)) / n,
      wy = H * 0.14,
      wh = H * 0.36;
    const wins = Array.from({ length: n }, (_, i) => {
      const x = x0 + i * (ww + gap);
      const on = riders.includes(i);
      return `<rect x="${x.toFixed(1)}" y="${wy.toFixed(1)}" width="${ww.toFixed(1)}" height="${wh.toFixed(1)}" rx="${(ww * 0.14).toFixed(1)}" fill="${on ? "#2c3550" : "#1f2638"}" stroke="rgba(0,0,0,0.35)" stroke-width="3"/>${on ? rider(x + ww / 2, wy + wh * 0.62, Math.min(ww, wh) * 0.9) : `<rect x="${(x + ww * 0.18).toFixed(1)}" y="${(wy + wh * 0.58).toFixed(1)}" width="${(ww * 0.64).toFixed(1)}" height="${(wh * 0.34).toFixed(1)}" rx="5" fill="#2b3550"/>`}`;
    }).join("");
    return `<defs><linearGradient id="${q}-bus" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>
      <rect width="${W}" height="${H.toFixed(1)}" rx="${(H * 0.13).toFixed(1)}" fill="${col}" stroke="#fff4d6" stroke-width="3"/><rect width="${W}" height="${H.toFixed(1)}" rx="${(H * 0.13).toFixed(1)}" fill="url(#${q}-bus)"/>
      <rect y="${(H * 0.7).toFixed(1)}" width="${W}" height="${(H * 0.07).toFixed(1)}" fill="#000" fill-opacity="0.25"/>${wins}
      <rect x="${(W * 0.885).toFixed(1)}" y="${(H * 0.14).toFixed(1)}" width="${(W * 0.06).toFixed(1)}" height="${(H * 0.74).toFixed(1)}" rx="8" fill="#1f2638" stroke="rgba(0,0,0,0.35)" stroke-width="3"/><line x1="${(W * 0.915).toFixed(1)}" y1="${(H * 0.16).toFixed(1)}" x2="${(W * 0.915).toFixed(1)}" y2="${(H * 0.86).toFixed(1)}" stroke="${col}" stroke-opacity="0.6" stroke-width="2"/>
      <circle cx="${(W - 8).toFixed(1)}" cy="${(H * 0.78).toFixed(1)}" r="${(H * 0.035).toFixed(1)}" fill="#fff7d6" style="filter:drop-shadow(0 0 8px #fff7d6)"/>
      ${sign ? `<rect x="${(W * 0.865).toFixed(1)}" y="${(H * 0.03).toFixed(1)}" width="${(W * 0.1).toFixed(1)}" height="${(H * 0.085).toFixed(1)}" rx="5" fill="#1a1d2a"/><text x="${(W * 0.915).toFixed(1)}" y="${(H * 0.1).toFixed(1)}" text-anchor="middle" font-family="Bebas Neue" font-size="${(H * 0.08).toFixed(1)}" fill="${col}">${sign}</text>` : ""}
      ${wheelG(W * 0.17, H, wr)}${wheelG(W * 0.82, H, wr)}`;
  };
  const carSvg = (W, col, withRider) => {
    const H = W * 0.42;
    const P = (pts) =>
      pts
        .map((q, i) =>
          typeof q === "string"
            ? q
            : `${i && typeof pts[i - 1] !== "string" ? "L" : ""}${(q[0] * W).toFixed(1)} ${(q[1] * H).toFixed(1)}`,
        )
        .join(" ");
    const body = `M0 ${(0.88 * H).toFixed(1)} L0 ${(0.5 * H).toFixed(1)} Q0 ${(0.4 * H).toFixed(1)} ${(0.08 * W).toFixed(1)} ${(0.39 * H).toFixed(1)} L${(0.26 * W).toFixed(1)} ${(0.36 * H).toFixed(1)} L${(0.42 * W).toFixed(1)} ${(0.06 * H).toFixed(1)} Q${(0.45 * W).toFixed(1)} 0 ${(0.52 * W).toFixed(1)} 0 L${(0.76 * W).toFixed(1)} 0 Q${(0.81 * W).toFixed(1)} 0 ${(0.84 * W).toFixed(1)} ${(0.06 * H).toFixed(1)} L${(0.93 * W).toFixed(1)} ${(0.36 * H).toFixed(1)} Q${W} ${(0.42 * H).toFixed(1)} ${W} ${(0.56 * H).toFixed(1)} L${W} ${(0.88 * H).toFixed(1)} Z`;
    const wr = H * 0.24;
    return `<path d="${body}" fill="${col}" stroke="#e6fff3" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${P([
        [0.33, 0.36],
        [0.45, 0.1],
        [0.6, 0.1],
        [0.6, 0.36],
      ])} Z" fill="#1f2638"/><path d="M${P([
        [0.65, 0.36],
        [0.65, 0.1],
        [0.77, 0.1],
        [0.87, 0.36],
      ])} Z" fill="#1f2638"/>
      ${withRider ? rider(0.5 * W, 0.28 * H, 0.26 * H) : ""}${wheelG(W * 0.22, H * 0.88, wr)}${wheelG(W * 0.78, H * 0.88, wr)}`;
  };
  X.vehicle = {
    markup: (e, p, h) => {
      const q = `${p}v${e.__i}`;
      const kind = e.kind || "bus";
      const BW = e.w || 1080,
        CW = e.carW || Math.round(BW * 0.34);
      const bH = BW * 0.25,
        bBottom = bH + bH * 0.18,
        cH = CW * 0.42,
        cBottom = cH * 0.88 + cH * 0.24;
      const busCol = h.color(kind === "bus" ? e.color : e.toColor, "#f4b942"),
        carCol = h.color(kind === "car" ? e.color : e.toColor, "#3ddc84");
      const showBus = kind === "bus" || e.swap,
        showCar = kind === "car" || e.swap;
      const ground = kind === "bus" || e.swap ? bBottom : cBottom;
      const x0 = e.x || 0;
      const road = e.road
        ? `<rect x="${-x0}" y="${ground.toFixed(1)}" width="1920" height="44" fill="#141826" fill-opacity="0.85"/><line x1="${-x0}" y1="${ground.toFixed(1)}" x2="${1920 - x0}" y2="${ground.toFixed(1)}" stroke="#3a4058" stroke-width="3"/><line x1="${-x0 - 30}" y1="${(ground + 24).toFixed(1)}" x2="${1950 - x0}" y2="${(ground + 24).toFixed(1)}" stroke="#c9ccd8" stroke-opacity="0.5" stroke-width="4" stroke-dasharray="44 36"/>`
        : "";
      const riders = e.riders || [3];
      return `<div style="position:relative;width:${kind === "car" && !e.swap ? CW : BW}px;height:${ground.toFixed(0)}px"><svg width="2" height="2" style="position:absolute;left:0;top:0;overflow:visible">${road}
        ${showBus ? `<g data-bus>${busSvg(q, BW, busCol, e.windows || 11, riders, e.sign ? h.esc(e.sign) : "")}</g>` : ""}
        ${showCar ? `<g data-car transform="translate(0 ${(ground - cBottom).toFixed(1)})">${carSvg(CW, carCol, e.rider !== false)}</g>` : ""}</svg></div>`;
    },
    setup: (node, e, c) => {
      const kind = e.kind || "bus";
      const BW = e.w || 1080,
        CW = e.carW || Math.round(BW * 0.34);
      const bus = node.querySelector("[data-bus]"),
        car = node.querySelector("[data-car]");
      const carY = car ? car.getAttribute("transform") : "";
      const sw = e.swap ? c.T(e.swap, null) : null;
      const first = kind === "bus" ? bus : car,
        second = kind === "bus" ? car : bus;
      const firstW = kind === "bus" ? BW : CW;
      const firstR = kind === "bus" ? BW * 0.25 * 0.18 : CW * 0.42 * 0.24,
        secondR = kind === "bus" ? CW * 0.42 * 0.24 : BW * 0.25 * 0.18;
      const d0 = -((e.x || 0) + firstW + 80);
      const dur = e.driveDur || 1.6;
      const spin = (g, dist, r) =>
        g.querySelectorAll("[data-whl]").forEach((w) => {
          const [x, y] = w.dataset.whl.split(" ");
          w.lastElementChild.setAttribute(
            "transform",
            `rotate(${(((dist / r) * 180) / Math.PI).toFixed(1)} ${x} ${y})`,
          );
        });
      return (t) => {
        // drive in from off the left edge, wheels turning with the distance covered
        const k = e.drive === false ? 1 : c.tw(t, c.tIn, c.tIn + dur, c.E.out3);
        const off = d0 * (1 - k);
        const ks = sw != null ? c.tw(t, sw, sw + 0.6, c.E.io3) : 0;
        first.style.opacity = (1 - ks).toFixed(3);
        first.setAttribute(
          "transform",
          `${first === car ? carY + " " : ""}translate(${off.toFixed(1)} 0) scale(${(1 - 0.6 * ks).toFixed(3)} 1)`,
        );
        spin(first, off, firstR);
        if (second) {
          // the new vehicle rolls in from just behind as the first one shrinks away
          const k2 = sw != null ? c.tw(t, sw + 0.1, sw + 1, c.E.out3) : 0;
          const o2 = -180 * (1 - k2);
          second.style.opacity =
            sw != null ? Math.min(1, k2 * 1.5).toFixed(3) : "0";
          second.setAttribute(
            "transform",
            `${second === car ? carY + " " : ""}translate(${o2.toFixed(1)} 0)`,
          );
          spin(second, o2, secondR);
        }
      };
    },
  };

  // A progress bar: fills to `value` of `max` (counting up), threshold `marks` with labels, red
  // past `limit`, and `steps` that move it again on later beats (back under the budget line).
  X.progress = {
    css: (p) => `
      .${p}-pgc { position: relative; box-sizing: border-box; }
      .${p}-pgk { padding: 28px 34px 26px; border-radius: 24px; background: linear-gradient(180deg, rgba(28,32,48,0.94), rgba(14,16,26,0.94)); border: 2px solid; box-shadow: 0 30px 70px rgba(0,0,0,0.45); }
      .${p}-pgh { display: flex; justify-content: space-between; align-items: center; font-size: 22px; color: #c9ccd8; white-space: nowrap; margin-bottom: 26px; height: 44px; }
      .${p}-pgt { position: relative; border-radius: 14px; background: #1f2433; border: 2px solid rgba(255,255,255,0.08); }
      .${p}-pgf { position: absolute; left: 4px; top: 4px; bottom: 4px; border-radius: 10px; overflow: hidden; }
      .${p}-pgr { position: absolute; inset: 0; background: #ff4d5e; opacity: 0; }
      .${p}-pgi { position: absolute; left: 28px; top: 50%; transform: translateY(-50%); font-size: 26px; color: #f2f3f7; white-space: nowrap; }
      .${p}-pgm { position: absolute; top: -16px; bottom: -16px; width: 0; border-left: 3px dashed; }
      .${p}-pgml { position: absolute; transform: translateX(-50%); font-size: 20px; white-space: nowrap; }
      .${p}-pgv { margin-top: 12px; font-size: 44px; line-height: 1; white-space: nowrap; height: 44px; }`,
    markup: (e, p, h) => {
      const W = e.w || 1400,
        H = e.h || 56,
        card = e.card !== false;
      const tw = card ? W - 68 : W;
      const max = e.max || 100;
      // one bar with its header, track, marks and value; `r` holds its own fields, `k` is "" or "2"
      const row = (r, k) => {
        const col = h.color(r.color, "#4f8cff");
        const marks = (r.marks || [])
          .map((mk, i) => {
            const x = Math.min(1, mk.value / max) * (tw - 8) + 4;
            const mc = h.color(mk.color, "#f2f3f7");
            return `<div class="${p}-pgm" style="left:${x.toFixed(1)}px;border-color:${mc}"></div>${mk.label ? `<div class="${p}-pgml mono" data-ml="${i}" style="left:${x.toFixed(1)}px;${mk.top ? "bottom:calc(100% + 20px)" : "top:calc(100% + 22px)"};color:${mc}">${h.esc(mk.label)}</div>` : ""}`;
          })
          .join("");
        const fill = e.gradient
          ? `background:linear-gradient(90deg, #3ddc84, #ffc857 72%, #ff9f43);background-size:${tw - 8}px 100%`
          : `background:linear-gradient(90deg, ${rgba(mixRgb(rgbOf(col), [10, 14, 30], 0.35))}, ${col})`;
        const show = e.show || "below";
        const val = `<span data-pv${k} class="bebas" style="font-size:${show === "header" ? 60 : 44}px;line-height:1;color:${h.color(r.valueColor, "#f2f3f7")}"></span>`;
        const head =
          r.label || r.note || show === "header"
            ? `<div class="${p}-pgh mono"><span>${h.esc(r.label || "")}</span>${show === "header" ? val : `<span>${h.esc(r.note || "")}</span>`}</div>`
            : "";
        return `${head}
        <div class="${p}-pgt" style="height:${H}px"><div class="${p}-pgf" data-pf${k} style="width:0;${fill}"><div class="${p}-pgr" data-pr${k}></div></div>${r.text ? `<div class="${p}-pgi mono">${h.esc(r.text)}</div>` : ""}${marks}</div>
        ${show === "below" ? `<div class="${p}-pgv">${val}</div>` : r.marks && r.marks.some((m) => m.label && !m.top) ? `<div style="height:40px"></div>` : ""}`;
      };
      const second = e.pair
        ? `<div data-prow style="margin-top:${(e.show || "below") === "below" ? 12 : 8}px">${row(e.pair, "2")}</div>`
        : "";
      return `<div class="${p}-pgc${card ? ` ${p}-pgk` : ""}" style="width:${W}px;${card ? `border-color:${rgba(rgbOf(h.color(e.border || e.color, "#ffc857")), 0.45)}` : ""}">${row(e, "")}${second}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1400,
        tw = (e.card !== false ? W - 68 : W) - 8,
        max = e.max || 100;
      const dec = e.decimals || 0;
      const fmt = (v) =>
        `${e.prefix || ""}${v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${e.suffix || ""}`;
      // one bar's update: `r` holds its fields, `k` is "" or "2" (the data-attribute suffix)
      const rowUpdate = (r, k, startAt) => {
        const fill = node.querySelector(`[data-pf${k}]`),
          red = node.querySelector(`[data-pr${k}]`),
          val = node.querySelector(`[data-pv${k}]`);
        const from = r.from || 0,
          until = c.T(r.until, startAt + 1.6);
        const steps = (r.steps || []).map((s) => ({
          t: c.T(s.at, startAt + 2),
          v: s.value,
          d: s.dur || 1.2,
        }));
        const col0 = rgbOf(c.color(r.valueColor, "#f2f3f7"));
        return (t) => {
          let v =
            from +
            ((r.value != null ? r.value : max) - from) *
              c.tw(t, startAt + 0.2, until, c.E.io3);
          steps.forEach(
            (s) => (v += (s.v - v) * c.tw(t, s.t, s.t + s.d, c.E.io3)),
          );
          fill.style.width = `${(Math.max(0, Math.min(1, v / max)) * tw).toFixed(1)}px`;
          const over =
            r.limit != null
              ? Math.max(0, Math.min(1, (v - r.limit) / (max * 0.02)))
              : 0;
          red.style.opacity = over.toFixed(3);
          fill.style.boxShadow =
            over > 0
              ? `0 0 ${(30 * over).toFixed(0)}px rgba(255,77,94,${(0.6 * over).toFixed(2)})`
              : "";
          if (val) {
            const pct = e.pct
              ? ` · ${Math.round((v / (r.limit || max)) * 100)}%`
              : "";
            val.textContent = fmt(dec ? +v.toFixed(dec) : Math.round(v)) + pct;
            val.style.color = rgba(mixRgb(col0, [255, 92, 106], over));
          }
        };
      };
      const first = rowUpdate(e, "", c.tIn);
      const pairRow = node.querySelector("[data-prow]");
      const pairAt = e.pair ? c.T(e.pair.in, c.tIn) : 0;
      const second = e.pair ? rowUpdate(e.pair, "2", pairAt) : null;
      return (t) => {
        first(t);
        if (second) {
          second(t);
          pairRow.style.opacity = c.tw(t, pairAt, pairAt + 0.4).toFixed(3);
        }
      };
    },
  };

  // A kitchen pass: plates slide in under heat lamps, each with a hanging price tag; `alert`
  // flips one tag red with a new price and a "!" over its plate; a chef stands at the end.
  X.pass = {
    css: (p) => `
      .${p}-psw { position: absolute; left: 40px; top: 0; height: 400px; border-radius: 22px; border: 2px solid rgba(255,255,255,0.08); background-color: #161b29; background-image: linear-gradient(rgba(255,255,255,0.05) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.05) 2px, transparent 2px); background-size: 44px 44px; overflow: hidden; }
      .${p}-psc { position: absolute; left: 0; top: 400px; height: 64px; border-radius: 10px; background: linear-gradient(180deg, #c9ccd8, #7d8398); box-shadow: 0 24px 50px rgba(0,0,0,0.5); }
      .${p}-pst { position: absolute; top: 504px; width: 170px; height: 118px; margin-left: -85px; border-radius: 10px; background: #f4f1ea; color: #1a1c24; text-align: center; box-shadow: 0 16px 34px rgba(0,0,0,0.45); transform-origin: 50% -40px; }
      .${p}-pst b { display: block; font-size: 52px; font-weight: 400; line-height: 1; padding-top: 30px; }
      .${p}-pst small { display: block; font-size: 19px; letter-spacing: 0.16em; color: #6d6a62; margin-top: 4px; }
      .${p}-psx { position: absolute; width: 100px; height: 100px; margin-left: -50px; border-radius: 50%; background: #ff4d5e; color: #fff; font-size: 84px; line-height: 104px; text-align: center; box-shadow: 0 0 40px rgba(255,77,94,0.8); opacity: 0; }`,
    markup: (e, p, h) => {
      const W = e.w || 1380,
        n = e.plates.length,
        chefW = e.chef === false ? 0 : 300;
      const xs = e.plates.map(
        (_, i) => 40 + ((W - 80 - chefW) * (i + 0.5)) / n,
      );
      const lamps = xs
        .map(
          (x) =>
            `<div style="position:absolute;left:${(x - 160).toFixed(1)}px;top:32px;width:320px;height:368px;background:linear-gradient(180deg, rgba(255,200,110,0.4), rgba(255,200,110,0.06));clip-path:polygon(38% 0, 62% 0, 100% 100%, 0 100%)"></div><svg width="100" height="40" style="position:absolute;left:${(x - 50).toFixed(1)}px;top:0"><rect x="46" y="0" width="8" height="10" fill="#5b6486"/><path d="M22 10 H78 L96 34 H4 Z" fill="#3a4260" stroke="#6b7496" stroke-width="2"/><ellipse cx="50" cy="35" rx="30" ry="5" fill="#ffd27a"/></svg>`,
        )
        .join("");
      const food = [
        "#3ddc84",
        "#ffc857",
        "#ff8a5c",
        "#a78bff",
        "#22d3ee",
        "#ff5c8a",
      ];
      const plates = e.plates
        .map(
          (pl, i) =>
            `<svg data-plate="${i}" width="200" height="60" style="position:absolute;left:${(xs[i] - 100).toFixed(1)}px;top:346px;overflow:visible"><ellipse cx="100" cy="36" rx="100" ry="24" fill="#000" fill-opacity="0.25"/><ellipse cx="100" cy="28" rx="100" ry="26" fill="#e9ebf2"/><ellipse cx="100" cy="27" rx="70" ry="16" fill="#cfd3de"/><ellipse cx="88" cy="22" rx="30" ry="12" fill="${h.color(pl.color, food[i % food.length])}"/><ellipse cx="114" cy="25" rx="24" ry="10" fill="${h.color(pl.color, food[i % food.length])}" style="filter:brightness(0.8)"/><circle cx="102" cy="17" r="6" fill="#fff" fill-opacity="0.6"/></svg>
            <div data-str="${i}" style="position:absolute;left:${(xs[i] - 1).toFixed(1)}px;top:432px;width:2px;height:78px;background:#c9ccd8;transform-origin:50% 0"></div>
            <div class="${p}-pst" data-pt="${i}" style="left:${xs[i].toFixed(1)}px"><i style="position:absolute;left:79px;top:10px;width:12px;height:12px;border-radius:50%;background:#1a1c24"></i><b class="bebas" data-pp>${h.esc(pl.price)}</b><small class="mono">${h.esc(e.label || "PER PLATE")}</small></div>`,
        )
        .join("");
      const ax = e.alert && xs[e.alert.item] != null ? xs[e.alert.item] : null;
      const alert =
        ax != null
          ? `<div class="${p}-psx bebas" data-px style="left:${ax.toFixed(1)}px;top:130px">!</div>`
          : "";
      const chef =
        e.chef === false
          ? ""
          : `<svg width="260" height="330" viewBox="0 0 260 330" style="position:absolute;left:${W - 290}px;top:70px;overflow:visible"><rect x="14" y="260" width="232" height="70" rx="8" fill="#232a3c" stroke="#3a4260" stroke-width="2"/><rect x="74" y="214" width="84" height="48" rx="4" fill="#4a5270"/><ellipse cx="116" cy="262" rx="50" ry="6" fill="#d97b4a"/>
              <g fill="none" stroke="#f2f3f7" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><circle cx="116" cy="98" r="30" fill="#141826"/><path d="M116 128 V222 M116 150 L84 176 M116 150 L150 168 L176 136 M116 222 L100 300 M116 222 L132 300"/></g>
              <path d="M98 158 H134 L142 230 H90 Z" fill="#f2f3f7" fill-opacity="0.9"/>
              <path d="M88 66 a22 22 0 0 1 8 -40 a26 26 0 0 1 44 -4 a22 22 0 0 1 10 44 Z" fill="#f2f3f7"/><rect x="92" y="60" width="50" height="14" rx="3" fill="#f2f3f7"/>
              <circle cx="106" cy="96" r="3.5" fill="#f2f3f7"/><circle cx="126" cy="96" r="3.5" fill="#f2f3f7"/><path d="M106 108 Q116 116 126 108" fill="none" stroke="#f2f3f7" stroke-width="3.5" stroke-linecap="round"/>
              <rect x="168" y="112" width="12" height="40" rx="3" transform="rotate(38 174 132)" fill="#8a90a8"/><text x="176" y="40" font-family="JetBrains Mono" font-size="22" fill="#8fd8ff">zz</text></svg>`;
      return `<div style="position:relative;width:${W}px;height:630px"><div class="${p}-psw" style="width:${W - 80}px">${lamps}</div>${chef}<div class="${p}-psc" style="width:${W}px"></div>${plates}${alert}</div>`;
    },
    setup: (node, e, c) => {
      const times = e.plates.map((pl, i) => c.T(pl.at, c.tIn + 0.4 + i * 0.5));
      const plates = Array.from(node.querySelectorAll("[data-plate]")),
        strs = Array.from(node.querySelectorAll("[data-str]")),
        tags = Array.from(node.querySelectorAll("[data-pt]"));
      const xs = plates.map((pl) => parseFloat(pl.style.left));
      const aAt = e.alert ? c.T(e.alert.at, null) : null,
        ai = e.alert ? e.alert.item : -1;
      const bang = node.querySelector("[data-px]");
      const price =
        ai >= 0 && tags[ai] ? tags[ai].querySelector("[data-pp]") : null;
      return (t) => {
        plates.forEach((pl, i) => {
          // each plate slides along the pass from the left edge into its lamp
          const k = c.tw(t, times[i], times[i] + 0.8, c.E.out3);
          pl.style.transform = `translateX(${((-xs[i] - 220) * (1 - k)).toFixed(1)}px)`;
          pl.style.opacity = k > 0 ? "1" : "0";
          const kt = c.tw(t, times[i] + 0.6, times[i] + 1.1, c.E.outBack);
          const swing =
            Math.sin((t - times[i] - 0.6) * 6) *
            6 *
            (1 - c.tw(t, times[i] + 0.6, times[i] + 2));
          strs[i].style.transform =
            `scaleY(${Math.max(0, Math.min(1, kt)).toFixed(3)})`;
          let flip = 0;
          if (i === ai && aAt != null) flip = c.tw(t, aAt, aAt + 0.4, c.E.lin);
          const sy = Math.abs(Math.cos(Math.PI * flip));
          tags[i].style.opacity = Math.min(1, kt * 1.5).toFixed(3);
          tags[i].style.transform =
            `rotate(${(kt > 0 ? swing : 0).toFixed(2)}deg) scale(${(0.6 + 0.4 * Math.min(1.1, kt) + (flip >= 1 ? 0.08 : 0)).toFixed(3)}, ${(sy * (0.6 + 0.4 * Math.min(1.1, kt))).toFixed(3)})`;
          if (i === ai && price) {
            const red = flip >= 0.5;
            const txt = red ? e.alert.value : e.plates[i].price;
            if (price.textContent !== txt) price.textContent = txt;
            price.style.color = red ? "#d62436" : "";
            tags[i].style.background = red ? "#ffe3e6" : "";
            tags[i].style.boxShadow = red
              ? "0 0 0 3px #ff4d5e, 0 0 40px rgba(255,77,94,0.6)"
              : "";
          }
        });
        if (bang) {
          const k = c.tw(t, aAt + 0.2, aAt + 0.6, c.E.outBack);
          bang.style.opacity = Math.min(1, k * 1.5).toFixed(3);
          bang.style.transform = `scale(${Math.max(0.01, k).toFixed(3)})`;
        }
      };
    },
  };

  // Cardboard boxes with handwritten label stickers: a neat stack (labels written on their beats)
  // or a jumbled `pile` with red "?" stickers.
  X.boxes = {
    css: (p) => `
      .${p}-bxo { position: absolute; border-radius: 6px; background: linear-gradient(180deg, #ddaa66, #c48a46); box-shadow: inset 0 -8px 0 rgba(0,0,0,0.12), 0 14px 26px rgba(0,0,0,0.45); }
      .${p}-bxt { position: absolute; top: 0; height: 40%; background: rgba(255,240,210,0.45); }
      .${p}-bxf { position: absolute; left: 0; right: 0; height: 2px; background: rgba(0,0,0,0.16); }
      .${p}-bxs { position: absolute; left: 10%; width: 80%; height: 40%; background: #f6f2e8; border-radius: 3px; display: flex; align-items: center; justify-content: center; white-space: nowrap; overflow: hidden; transform: rotate(-1.5deg); box-shadow: 0 2px 4px rgba(0,0,0,0.2); }`,
    markup: (e, p, h) => {
      const B = e.size || 200,
        bh = Math.round(B * 0.75),
        n = e.items.length;
      const pile = e.style === "pile";
      // a stack: rows of k, k-1, ... boxes; a pile: the same heap, jumbled and tilted (seeded)
      const pos = [];
      const r = seeded(e.seed != null ? e.seed : 9);
      let k = 1;
      while ((k * (k + 1)) / 2 < n) k++;
      let i = 0;
      for (let row = 0; row < k && i < n; row++)
        for (let j = 0; j < k - row && i < n; j++, i++)
          pos.push(
            pile
              ? {
                  x:
                    (row * (B + 10)) / 2 +
                    j * (B + 10) +
                    (r() - 0.5) * B * 0.36,
                  y:
                    (k - 1 - row) * bh * 0.82 +
                    (r() - 0.5) * bh * 0.24 +
                    bh * 0.2,
                  rot: (r() - 0.5) * 28,
                  q: r() < 0.55,
                }
              : {
                  x: (row * (B + 10)) / 2 + j * (B + 10),
                  y: (k - 1 - row) * bh,
                  rot: 0,
                },
          );
      pos.forEach((q) => (q.x = Math.max(0, q.x)));
      e.__bx = pos;
      const hgt = Math.max(...pos.map((q) => q.y)) + bh;
      const wid = Math.max(...pos.map((q) => q.x)) + B;
      return `<div style="position:relative;width:${wid.toFixed(0)}px;height:${hgt.toFixed(0)}px">${e.items
        .map((it, i) => {
          const q = pos[i];
          const ink = h.color(it.color, "#1a1c24");
          const sticker = pile
            ? !q.q
              ? ""
              : `<div class="${p}-bxs hand" style="top:46%;left:34%;width:32%;height:44%;border-radius:50%;background:#ff4d5e;color:#fff;font-size:${Math.round(bh * 0.4)}px">?</div>`
            : `<div class="${p}-bxs hand" style="top:46%;font-size:${Math.round(bh * 0.26)}px;color:${ink}"><span data-bl style="display:inline-block;clip-path:inset(0 100% 0 0)">${h.esc(it.label || "")}</span></div>`;
          return `<div class="${p}-bxo" data-bx="${i}" style="left:${q.x.toFixed(1)}px;top:${q.y.toFixed(1)}px;width:${B}px;height:${bh}px"><div class="${p}-bxt" style="left:${(B * 0.43).toFixed(0)}px;width:${(B * 0.14).toFixed(0)}px"></div><div class="${p}-bxf" style="top:${(bh * 0.17).toFixed(0)}px"></div>${sticker}</div>`;
        })
        .join("")}</div>`;
    },
    setup: (node, e, c) => {
      const boxes = Array.from(node.querySelectorAll("[data-bx]"));
      const pos = e.__bx || [];
      const times = e.items.map(
        (_, i) => c.tIn + i * (e.step != null ? e.step : 0.15),
      );
      const labs = boxes.map((b) => b.querySelector("[data-bl]"));
      const writes = e.items.map((it, i) => c.T(it.at, times[i] + 0.5));
      return (t) =>
        boxes.forEach((b, i) => {
          // dropped in from above, landing with a little bounce; then the label is written left to right
          const k = c.tw(t, times[i], times[i] + 0.5, c.E.outBack);
          b.style.opacity = t >= times[i] ? "1" : "0";
          b.style.transform = `translateY(${((1 - k) * -260).toFixed(1)}px) rotate(${(pos[i] ? pos[i].rot : 0).toFixed(1)}deg)`;
          if (labs[i]) {
            const len = (e.items[i].label || "").length;
            const kw = c.tw(
              t,
              writes[i],
              writes[i] + 0.12 + 0.07 * len,
              c.E.lin,
            );
            labs[i].style.clipPath =
              `inset(0 ${((1 - kw) * 100).toFixed(1)}% 0 0)`;
          }
        });
    },
  };

  // An open hotel minibar: a lit mini-fridge with priced snacks on its shelves; `take` lifts one
  // out of the room on a beat (its price goes with it).
  const SNACK = {
    water: (col) =>
      `<rect x="-11" y="-62" width="22" height="58" rx="9" fill="${col || "#5b8dff"}"/><rect x="-11" y="-42" width="22" height="16" fill="#c8dcff"/><rect x="-5" y="-74" width="10" height="13" rx="2" fill="#dfe8ff"/>`,
    chocolate: (col) =>
      `<rect x="-36" y="-40" width="72" height="38" rx="4" fill="${col || "#6b3a24"}"/><rect x="-36" y="-40" width="26" height="38" rx="4" fill="#d6d8e2"/><path d="M-4 -40 v38 M12 -40 v38" stroke="#4a2616" stroke-width="3"/>`,
    nuts: (col) =>
      `<rect x="-28" y="-72" width="56" height="70" rx="8" fill="#f6d08a" fill-opacity="0.35" stroke="${col || "#f6c862"}" stroke-width="4"/><rect x="-30" y="-80" width="60" height="14" rx="3" fill="#8a5a2a"/><g fill="#c98a4a"><ellipse cx="-10" cy="-44" rx="8" ry="5"/><ellipse cx="10" cy="-36" rx="8" ry="5"/><ellipse cx="-4" cy="-22" rx="8" ry="5"/><ellipse cx="14" cy="-16" rx="8" ry="5"/></g>`,
    chips: (col) =>
      `<path d="M-30 -70 H30 L26 -2 H-26 Z" fill="${col || "#ff9f43"}"/><rect x="-30" y="-74" width="60" height="10" rx="2" fill="#ffc857"/><circle cy="-36" r="12" fill="#ffe08a"/>`,
    soda: (col) =>
      `<rect x="-17" y="-56" width="34" height="54" rx="6" fill="${col || "#ff4d5e"}"/><rect x="-14" y="-60" width="28" height="6" rx="2" fill="#c9ccd8"/><path d="M-17 -34 H17" stroke="#fff" stroke-width="4"/>`,
    wine: (col) =>
      `<path d="M-10 -84 h20 v22 q12 8 12 24 v36 h-44 v-36 q0 -16 12 -24 Z" fill="${col || "#7a1f3a"}"/><rect x="-22" y="-34" width="44" height="18" fill="#f4f1ea"/>`,
  };
  X.minibar = {
    css: (p) => `
      .${p}-mbp { position: absolute; height: 34px; padding: 4px 12px 0; border-radius: 8px; background: #ff4d5e; color: #fff; font-size: 30px; line-height: 30px; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 500,
        H = Math.round(W * 1.2),
        pad = Math.round(W * 0.055);
      const iw = W - pad * 2,
        ih = H - pad * 2;
      const shelves = [0.34, 0.64, 0.9];
      const items = (e.items || [])
        .map((it, i) => {
          const row = Math.floor(i / 2),
            col = i % 2;
          const x = pad + iw * (0.27 + 0.46 * col),
            y = pad + ih * shelves[Math.min(2, row)];
          const draw = (SNACK[it.kind] || SNACK.soda)(
            it.color ? h.color(it.color) : null,
          );
          return `<div data-mi="${i}" style="position:absolute;left:0;top:0;width:0;height:0"><svg width="2" height="2" style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;overflow:visible">${draw}</svg><div class="${p}-mbp bebas" style="left:${x.toFixed(1)}px;top:${(y + 10).toFixed(1)}px">${h.esc(it.price || "")}</div></div>`;
        })
        .join("");
      return `<div style="position:relative;width:${W}px;height:${H}px">
        <div style="position:absolute;left:${W - 8}px;top:4px;width:${Math.round(W * 0.2)}px;height:${H - 8}px;background:linear-gradient(90deg, #2a3148, #1e2436);border:3px solid #56608a;border-radius:0 18px 18px 0;transform:perspective(600px) rotateY(-28deg);transform-origin:0 50%"></div>
        <div style="position:absolute;inset:0;border-radius:30px;background:#1d2333;border:4px solid #56608a;box-shadow:0 30px 60px rgba(0,0,0,0.5)"></div>
        <div style="position:absolute;left:${pad}px;top:${pad}px;width:${iw}px;height:${ih}px;border-radius:18px;background:linear-gradient(180deg, #d9d2c2, #b9ae98);box-shadow:inset 0 0 40px rgba(255,240,200,0.5)">${shelves.map((s) => `<div style="position:absolute;left:8px;right:8px;top:${(ih * s + 2).toFixed(0)}px;height:8px;border-radius:4px;background:rgba(160,140,100,0.5)"></div>`).join("")}</div>
        ${items}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 500;
      const items = Array.from(node.querySelectorAll("[data-mi]"));
      const times = (e.items || []).map((it, i) =>
        c.T(it.at, c.tIn + 0.4 + i * 0.12),
      );
      const take = e.take ? c.T(e.take.at, null) : null;
      return (t) =>
        items.forEach((el, i) => {
          const k = c.tw(t, times[i], times[i] + 0.4, c.E.outBack);
          let x = 0,
            y = (1 - Math.min(1, k)) * 20,
            o = Math.min(1, k * 1.5),
            rot = 0;
          if (take != null && e.take.item === i) {
            // lifted, then carried off to the right, out of the room
            const kl = c.tw(t, take, take + 0.35, c.E.out3);
            const kx = c.tw(t, take + 0.25, take + 1.1, c.E.in3);
            y -= 50 * kl;
            x = kx * W * 1.4;
            rot = 12 * kx;
            o *= 1 - c.tw(t, take + 0.8, take + 1.1);
          }
          el.style.opacity = o.toFixed(3);
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
        });
    },
  };

  // A round vault door: gold rim, bolts, a three-spoke handle and a cyan dial. With `close` it
  // starts open (shelves inside) and swings shut on that beat, the handle spinning to lock;
  // `ring` adds a ring of cipher characters drifting round it.
  X.vault = {
    enter: "pop",
    markup: (e, p) => {
      const D = e.size || 520,
        R = D / 2;
      return `<div style="position:relative;width:${D}px;height:${D}px"><svg width="${D}" height="${D}" viewBox="${-R} ${-R} ${D} ${D}" style="position:absolute;left:0;top:0;overflow:visible">${vaultG(`${p}vt${e.__i}`, R, e.ring)}</svg></div>`;
    },
    setup: (node, e, c) =>
      vaultMotion(
        node,
        (e.size || 520) / 2,
        e.close != null ? c.T(e.close, null) : null,
        c,
      ),
  };

  // An email being written: a window with To, From and Subject rows, body sections with numbered
  // coloured headers whose text types out on their beats, one section highlighted, and a Send
  // button that pulses.
  X.email = {
    css: (p) => `
      .${p}-em { position: relative; border-radius: 26px; overflow: hidden; background: linear-gradient(180deg, #f2f3f7, #dcdfe8); box-shadow: 0 40px 90px rgba(0,0,0,0.55); color: #1a1c24; }
      .${p}-emb { height: 62px; background: #1b1f2c; display: flex; align-items: center; gap: 10px; padding: 0 24px; }
      .${p}-emb i { width: 14px; height: 14px; border-radius: 50%; }
      .${p}-emb span { margin-left: 18px; font-size: 22px; color: #c9ccd8; white-space: nowrap; flex: 1; }
      .${p}-ems { height: 40px; padding: 0 20px; border-radius: 20px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 22px; font-weight: 700; display: flex; align-items: center; }
      .${p}-emr { display: flex; align-items: center; height: 54px; margin: 0 36px; border-bottom: 1.5px solid #c9ccd6; white-space: nowrap; font-size: 24px; }
      .${p}-emr u { text-decoration: none; width: 130px; flex: none; font-size: 20px; color: #5d6274; }
      .${p}-emto { padding: 4px 14px; border-radius: 16px; background: #ffe0e4; color: #d62436; font-weight: 700; }
      .${p}-emx { position: relative; margin: 16px 24px 0; padding: 10px 12px 10px; border-radius: 12px; border-left: 5px solid transparent; }
      .${p}-emh { display: flex; align-items: center; gap: 12px; font-size: 44px; line-height: 1; white-space: nowrap; }
      .${p}-emn { width: 34px; height: 34px; border-radius: 8px; color: #fff; font-family: "DM Sans", sans-serif; font-size: 21px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex: none; }
      .${p}-emp { margin-top: 8px; font-size: 26px; color: #3a3e4c; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 980;
      const row = (k, v) =>
        v ? `<div class="${p}-emr"><u class="mono">${k}</u>${v}</div>` : "";
      const COLS = ["#e0384a", "#e8892e", "#2f9e5e", "#4f6cff", "#8a5cf0"];
      return `<div class="${p}-em" style="width:${W}px;min-height:${e.h || 720}px">
        <div class="${p}-emb"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="mono">${h.esc(e.title || "NEW MESSAGE")}</span><div class="${p}-ems" data-send>Send</div></div>
        <div style="height:8px"></div>
        ${row("TO", e.to ? `<span class="${p}-emto">${h.esc(e.to)}</span>` : "")}${row("FROM", e.from ? h.esc(e.from) : "")}${row("SUBJECT", e.subject ? `<b style="font-weight:700">${h.esc(e.subject)}</b>` : "")}
        <div style="height:10px"></div>
        ${(e.sections || [])
          .map(
            (s, i) =>
              `<div class="${p}-emx" data-es="${i}"><div class="${p}-emh bebas"><span class="${p}-emn" style="background:${h.color(s.color, COLS[i % COLS.length])}">${i + 1}</span>${h.esc(s.title)}</div>${s.text ? `<div class="${p}-emp" data-et>${h.esc(s.text)}</div>` : ""}</div>`,
          )
          .join("")}</div>`;
    },
    setup: (node, e, c) => {
      const secs = Array.from(node.querySelectorAll("[data-es]"));
      const times = (e.sections || []).map((s, i) =>
        c.T(s.at, c.tIn + 0.6 + i * 1.2),
      );
      const typers = secs.map((s, i) =>
        typer(
          s.querySelector("[data-et]"),
          { typed: { at: times[i] + 0.25, cps: 45 }, color: "#1a1c24" },
          c,
        ),
      );
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const hiCol = rgbOf(c.color(e.highlight && e.highlight.color, "#e8892e"));
      const send = node.querySelector("[data-send]");
      const pulses = (
        Array.isArray(e.send) ? e.send : e.send != null ? [e.send] : []
      )
        .map((a) => c.T(a, null))
        .filter((v) => v != null);
      return (t) => {
        secs.forEach((s, i) => {
          const k = c.tw(t, times[i], times[i] + 0.35, c.E.out3);
          s.style.opacity = k.toFixed(3);
          s.style.transform = `translateY(${((1 - k) * 16).toFixed(1)}px)`;
          if (typers[i]) typers[i](t);
          const g =
            hi != null && e.highlight.section === i ? c.tw(t, hi, hi + 0.4) : 0;
          s.style.background = g ? rgba(hiCol, 0.14 * g) : "";
          s.style.borderLeftColor = g ? rgba(hiCol, g) : "transparent";
        });
        let b = 0;
        pulses.forEach((p0) => {
          const q = c.tw(t, p0, p0 + 0.6, c.E.lin);
          if (q > 0 && q < 1) b = Math.max(b, Math.sin(Math.PI * q));
        });
        send.style.transform = `scale(${(1 + 0.18 * b).toFixed(3)})`;
        send.style.boxShadow = b
          ? `0 0 ${(30 * b).toFixed(0)}px rgba(255,92,138,${(0.8 * b).toFixed(2)})`
          : "";
      };
    },
  };

  // A house front: a gable roof, two windows, a front and a back door, each with a padlock in a
  // ring that turns green with a tick on its beat (left window, right window, front door, back door).
  const padlock = (s, col) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="${col}" stroke-width="2.4"/><rect x="5.5" y="11" width="13" height="10" rx="2" fill="${col}"/><circle cx="12" cy="16" r="1.6" fill="#141826"/></svg>`;
  X.house = {
    css: (p) => `
      .${p}-hsl { position: absolute; width: 90px; height: 90px; margin: -45px 0 0 -45px; border-radius: 50%; background: #141826; border: 4px solid #3a4260; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
      .${p}-hsl b { position: absolute; right: -8px; top: -8px; width: 32px; height: 32px; border-radius: 50%; background: #3ddc84; display: flex; align-items: center; justify-content: center; opacity: 0; }`,
    markup: (e, p, h) => {
      const W = e.w || 800,
        z = W / 800,
        col = h.color(e.color, "#6b7496");
      const S = (v) => (v * z).toFixed(1);
      const locks = [
        [190, 452],
        [580, 452],
        [390, 712],
        [700, 712],
      ];
      return `<div style="position:relative;width:${W}px;height:${S(680)}px"><svg width="${W}" height="${S(680)}" viewBox="0 170 800 680" style="position:absolute;left:0;top:0">
        <path d="M0 380 L390 180 L780 380 Z" fill="#1d2234" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>
        <rect x="40" y="380" width="700" height="450" fill="#191d2b" stroke="${col}" stroke-width="5"/>
        <rect x="110" y="398" width="160" height="110" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect x="480" y="398" width="200" height="130" rx="6" fill="#1d2234" stroke="${col}" stroke-width="4"/><path d="M480 420 H680 M480 446 H680 M480 472 H680 M480 498 H680" stroke="${col}" stroke-opacity="0.5" stroke-width="3"/>
        <rect x="110" y="648" width="160" height="120" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect x="330" y="598" width="120" height="232" rx="4" fill="#3346a8" stroke="#5b8dff" stroke-width="4"/>
        <rect x="640" y="598" width="100" height="232" rx="4" fill="#262c40" stroke="${col}" stroke-width="4"/>
        <rect x="20" y="828" width="780" height="12" fill="#2a3048"/></svg>
        ${locks.map(([x, y], i) => `<div class="${p}-hsl" data-hl="${i}" style="left:${S(x)}px;top:${S(y - 170)}px;transform:scale(${z.toFixed(3)})">${padlock(46, "#f4c04e")}<b><svg width="20" height="20" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#0d2a1a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></b></div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const z = (e.w || 800) / 800;
      const locks = Array.from(node.querySelectorAll("[data-hl]"));
      const checks = (e.checks || []).map((a) => c.T(a, null));
      return (t) =>
        locks.forEach((l, i) => {
          const at = checks[i];
          const k = at != null ? c.tw(t, at, at + 0.35, c.E.out3) : 0;
          const pop =
            at != null ? Math.sin(Math.PI * c.tw(t, at, at + 0.5, c.E.lin)) : 0;
          l.style.borderColor = rgba(mixRgb([58, 66, 96], [61, 220, 132], k));
          l.style.boxShadow = k
            ? `0 0 ${(24 * k).toFixed(0)}px rgba(61,220,132,${(0.5 * k).toFixed(2)})`
            : "";
          l.style.transform = `scale(${(z * (1 + 0.12 * pop)).toFixed(3)})`;
          l.lastElementChild.style.opacity = k.toFixed(3);
        });
    },
  };

  // A see-through highlight over existing content (a row of code, a column): an outlined,
  // translucent band that sweeps in left to right on its beat.
  X.highlight = {
    markup: (e, p, h) => {
      const col = h.color(e.color, "#ffc857");
      // `scan`: a fingerprint scanner: a beam sweeps along the band and a fingerprint glyph sits at its right end
      const sc = e.scan
        ? `<i data-hsb style="position:absolute;top:0;bottom:0;left:0;width:8px;background:linear-gradient(90deg,rgba(255,255,255,0),${col},rgba(255,255,255,0));box-shadow:0 0 18px ${col};opacity:0"></i><span style="position:absolute;right:14px;top:50%;margin-top:-17px;color:${col};display:block;line-height:0">${h.icon(e.scan.icon || "fingerprint", 34, 2)}</span>`
        : "";
      return `<div style="position:relative;width:${e.w || 600}px;height:${e.h || 60}px;box-sizing:border-box;border-radius:${e.radius != null ? e.radius : 10}px;border:3px solid ${col};background:${rgba(rgbOf(col), e.fill != null ? e.fill : 0.14)};box-shadow:0 0 26px ${rgba(rgbOf(col), 0.45)}">${sc}</div>`;
    },
    setup: (node, e, c) => {
      const band = node.firstElementChild;
      const at = c.T(e.at, c.tIn);
      const beam = node.querySelector("[data-hsb]"),
        bw = e.w || 600;
      return (t) => {
        const k = c.tw(t, at, at + 0.4, c.E.out3);
        if (beam) {
          const u = ((((t - at) * 0.9) % 1) + 1) % 1;
          beam.style.left = `${((bw - 40) * u).toFixed(1)}px`;
          beam.style.opacity = (t > at + 0.3 ? 0.9 : 0).toFixed(2);
        }
        band.style.clipPath = `inset(-30px calc(${((1 - k) * 100).toFixed(2)}% - ${(30 * k).toFixed(1)}px) -30px -30px)`;
      };
    },
  };

  // A round clock: ticks, a short hour hand and a long minute hand. It shows `from` ("12:00") and
  // each step turns the hands forward to its `time` on its beat (the shortest way round, always
  // forward); `label` sits on the face ("UTC") and `ring` adds a second glowing ring.
  const clockMins = (s) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ""));
    return m ? (+m[1] % 12) * 60 + +m[2] : 0;
  };
  X.clock = {
    css: (p) => `.${p}-clk { position: relative; }`,
    markup: (e, p, h) => {
      const S = e.size || 360,
        col = h.color(e.color, "#ffc857");
      const ticks = Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 * Math.PI) / 180,
          big = i % 5 === 0,
          r0 = big ? 80 : 88,
          r1 = 94;
        return `<line x1="${(100 + Math.sin(a) * r0).toFixed(1)}" y1="${(100 - Math.cos(a) * r0).toFixed(1)}" x2="${(100 + Math.sin(a) * r1).toFixed(1)}" y2="${(100 - Math.cos(a) * r1).toFixed(1)}" stroke="${big ? "#e6e8f0" : "#6b7496"}" stroke-width="${big ? 3 : 1.5}"/>`;
      }).join("");
      return `<div class="${p}-clk" style="width:${S}px;height:${S}px"><svg viewBox="0 0 200 200" width="${S}" height="${S}" style="overflow:visible">
        ${e.ring ? `<circle cx="100" cy="100" r="108" fill="none" stroke="${col}" stroke-opacity="0.55" stroke-width="3" style="filter:drop-shadow(0 0 8px ${col})"/>` : ""}
        <circle cx="100" cy="100" r="100" fill="#0d1120" stroke="${col}" stroke-width="4" style="filter:drop-shadow(0 0 10px ${col})"/>${ticks}
        ${e.label ? `<text x="100" y="64" text-anchor="middle" font-family="JetBrains Mono" font-size="13" letter-spacing="3" fill="${col}">${h.esc(e.label)}</text>` : ""}
        <line data-hh x1="100" y1="100" x2="100" y2="58" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
        <line data-mh x1="100" y1="100" x2="100" y2="28" stroke="${col}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="100" cy="100" r="6" fill="#fff"/></svg></div>`;
    },
    setup: (node, e, c) => {
      const hh = node.querySelector("[data-hh]"),
        mh = node.querySelector("[data-mh]");
      const start = clockMins(e.from || "12:00");
      let cur = start;
      const steps = (e.steps || []).map((s) => {
        const diff = (((clockMins(s.time) - cur) % 720) + 720) % 720;
        const k = {
          at: c.T(s.at, c.tIn),
          dur: s.dur || 1.2,
          from: cur,
          to: cur + diff,
        };
        cur += diff;
        return k;
      });
      return (t) => {
        let v = start;
        steps.forEach((s) => {
          v = s.from + (s.to - s.from) * c.tw(t, s.at, s.at + s.dur, c.E.io3);
        });
        hh.setAttribute(
          "transform",
          `rotate(${((v / 720) * 360).toFixed(2)} 100 100)`,
        );
        mh.setAttribute(
          "transform",
          `rotate(${((v * 6) % 360).toFixed(2)} 100 100)`,
        );
      };
    },
  };

  // A QR code on a white card with orange corner brackets and a scan line that sweeps up and down
  // from `scan`. Seeded, so the same code draws every render.
  X.qr = {
    markup: (e, p, h) => {
      const S = e.size || 300,
        N = 25,
        r = seeded(e.seed || 7),
        col = h.color(e.color, "#10131f");
      const finder = (x, y) =>
        x < 8 && y < 8
          ? [0, 0]
          : x >= N - 8 && y < 8
            ? [N - 7, 0]
            : x < 8 && y >= N - 8
              ? [0, N - 7]
              : null;
      let rects = "";
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const f = finder(x, y);
          let on;
          if (f) {
            const dx = x - f[0],
              dy = y - f[1];
            if (dx < 0 || dy < 0 || dx > 6 || dy > 6) on = false;
            else
              on =
                dx === 0 ||
                dy === 0 ||
                dx === 6 ||
                dy === 6 ||
                (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
          } else on = r() > 0.5;
          if (on)
            rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
        }
      const pad = S * 0.1,
        q = S - pad * 2,
        o = "#ff9f43";
      const br = (x, y, sx, sy) =>
        `<path d="M${x} ${y + sy * 34} V${y} H${x + sx * 34}" fill="none" stroke="${o}" stroke-width="6" stroke-linecap="round"/>`;
      return `<div style="position:relative;width:${S}px;height:${S}px"><svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" style="position:absolute;left:0;top:0;overflow:visible">
        <rect x="${pad * 0.5}" y="${pad * 0.5}" width="${S - pad}" height="${S - pad}" rx="10" fill="#f6f6f2"/>
        <g transform="translate(${pad} ${pad}) scale(${(q / N).toFixed(4)})" fill="${col}">${rects}</g>
        ${br(2, 2, 1, 1)}${br(S - 2, 2, -1, 1)}${br(2, S - 2, 1, -1)}${br(S - 2, S - 2, -1, -1)}
        <g data-scan style="filter:drop-shadow(0 0 8px ${o})"><rect x="${pad * 0.5}" y="-3" width="${S - pad}" height="6" rx="3" fill="${o}"/></g></svg></div>`;
    },
    setup: (node, e, c) => {
      const S = e.size || 300,
        scan = node.querySelector("[data-scan]");
      const at = c.T(e.scan, c.tIn + 0.4);
      return (t) => {
        const u = Math.max(0, t - at);
        const ph = (u / 1.6) % 1;
        const y =
          S * 0.08 + S * 0.84 * (0.5 - 0.5 * Math.cos(ph * Math.PI * 2));
        scan.setAttribute("transform", `translate(0 ${y.toFixed(1)})`);
        scan.style.opacity = c.tw(t, at, at + 0.2).toFixed(3);
      };
    },
  };

  // A formal paper letter: a letterhead (a record's disc, the sender, a department, a tag), a
  // subject line, a highlighted `quote` line that sweeps in with a red underline, grey body lines,
  // a scribbled signature and a round red `seal` that stamps down on its beat.
  X.letter = {
    css: (p) => `
      .${p}-lt { position: relative; box-sizing: border-box; border-radius: 6px; background: linear-gradient(180deg, #f6efdf, #ece3cf); color: #2a2418; box-shadow: 0 40px 80px rgba(0,0,0,0.55); padding: 30px 44px 28px; overflow: visible; }
      .${p}-lth { display: flex; align-items: center; gap: 18px; padding-bottom: 16px; border-bottom: 2px solid rgba(60,45,20,0.25); }
      .${p}-lth b { font-size: 20px; letter-spacing: 0.22em; font-weight: 500; }
      .${p}-lth i { display: block; font-size: 24px; font-style: italic; color: #5a4e38; margin-top: 2px; }
      .${p}-ltg { margin-left: auto; font-size: 17px; letter-spacing: 0.2em; color: #5a4e38; align-self: flex-start; }
      .${p}-ltr { margin-top: 20px; font-family: "DM Sans", sans-serif; font-size: 24px; font-weight: 700; white-space: nowrap; }
      .${p}-ltq { position: relative; margin-top: 18px; height: 72px; display: flex; align-items: center; padding: 0 14px; }
      .${p}-ltq span { position: relative; font-size: 46px; color: #8a1020; white-space: nowrap; }
      .${p}-lta { margin-top: 14px; text-align: center; font-size: 70px; line-height: 1.1; color: #1b1b24; white-space: nowrap; }
      .${p}-ltw { position: relative; display: inline-block; margin: 0 0.12em; }
      .${p}-ltw u { position: absolute; left: 50%; top: 100%; width: 30px; height: 30px; margin: 2px 0 0 -15px; border-radius: 50%; background: #d62436; color: #fff; font: 700 19px "DM Sans", sans-serif; text-decoration: none; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-ltb { height: 11px; border-radius: 6px; background: rgba(60,45,20,0.2); margin-top: 17px; }
      .${p}-ltsig { position: absolute; left: 44px; bottom: 26px; }
      .${p}-ltse { position: absolute; right: 40px; bottom: 22px; width: 118px; height: 118px; }`,
    markup: (e, p, h) => {
      const W = e.w || 780,
        H = e.h || 460,
        n = e.lines != null ? e.lines : 4;
      const disc = `<svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#14110d"/><circle cx="32" cy="32" r="20" fill="none" stroke="#3a342a" stroke-width="2"/><circle cx="32" cy="32" r="11" fill="#d62436"/><circle cx="32" cy="32" r="3" fill="#f6efdf"/></svg>`;
      const widths = [96, 88, 92, 70, 84, 60];
      return `<div class="${p}-lt" style="width:${W}px;height:${H}px">
        <div class="${p}-lth">${disc}<div><b class="mono">${h.esc(e.org || "RECORD LABEL")}</b><i class="serif">${h.esc(e.dept || "Legal Department")}</i></div><div class="${p}-ltg mono">${h.esc(e.tag || "FORMAL NOTICE")}</div></div>
        ${e.re ? `<div class="${p}-ltr">${h.esc(e.re)}</div>` : ""}
        ${e.amount ? `<div class="${p}-lta serif"${e.amount.size ? ` style="font-size:${e.amount.size}px"` : ""}>${h.esc(e.amount.text)}${e.amount.accent ? ` for <span style="${h.ink("gradient")}">${h.esc(e.amount.accent)}</span>` : ""}</div>` : ""}
        ${
          e.quote
            ? `<div class="${p}-ltq"><i data-lq style="position:absolute;inset:0;border-radius:6px;background:rgba(214,36,54,0.13)"></i><span class="serif" data-lqt style="opacity:0">${
                e.nums != null
                  ? h
                      .esc(e.quote.text)
                      .split(" ")
                      .map(
                        (w, k) =>
                          `<span class="${p}-ltw">${w}<u data-ln="${k}">${k + 1}</u></span>`,
                      )
                      .join(" ")
                  : h.esc(e.quote.text)
              }</span><u data-lqu style="position:absolute;left:14px;right:14px;bottom:6px;height:4px;border-radius:2px;background:#d62436;transform-origin:left;transform:scaleX(0)"></u></div>`
            : ""
        }
        <div style="margin-top:6px">${Array.from({ length: n }, (_, i) => `<div class="${p}-ltb" style="width:${widths[i % widths.length]}%"></div>`).join("")}</div>
        <svg class="${p}-ltsig" width="170" height="70" viewBox="0 0 170 70"><path d="M6 46 C 22 6, 38 6, 42 34 S 62 62, 78 30 S 100 6, 112 36 S 140 54, 164 24" fill="none" stroke="#243a8f" stroke-width="3" stroke-linecap="round"/><text x="6" y="66" font-family="JetBrains Mono" font-size="12" letter-spacing="2" fill="#5a4e38">${h.esc(e.sign || "FOR THE LABEL")}</text></svg>
        ${e.seal != null ? `<svg class="${p}-ltse" data-ls viewBox="0 0 118 118" style="opacity:0"><circle cx="59" cy="59" r="55" fill="rgba(214,36,54,0.1)" stroke="#d62436" stroke-width="5"/><circle cx="59" cy="59" r="46" fill="none" stroke="#d62436" stroke-width="2" stroke-dasharray="3 5"/><circle cx="59" cy="59" r="30" fill="#14110d"/><circle cx="59" cy="59" r="19" fill="none" stroke="#3a342a" stroke-width="2"/><circle cx="59" cy="59" r="10" fill="#d62436"/><circle cx="59" cy="59" r="2.6" fill="#f6efdf"/></svg>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const q = node.querySelector("[data-lq]"),
        qt = node.querySelector("[data-lqt]"),
        qu = node.querySelector("[data-lqu]"),
        seal = node.querySelector("[data-ls]");
      const qa = e.quote ? c.T(e.quote.at, c.tIn + 0.8) : 0;
      const nums = Array.from(node.querySelectorAll("[data-ln]")),
        na = e.nums != null ? c.T(e.nums, qa + 0.9) : 0;
      const sa = e.seal != null ? c.T(e.seal, c.tIn + 1.5) : 0;
      return (t) => {
        if (q) {
          const k = c.tw(t, qa, qa + 0.45, c.E.out3);
          q.style.clipPath = `inset(0 ${((1 - k) * 100).toFixed(2)}% 0 0)`;
          qt.style.opacity = c.tw(t, qa + 0.15, qa + 0.45).toFixed(3);
          qu.style.transform = `scaleX(${c.tw(t, qa + 0.4, qa + 0.8, c.E.out3).toFixed(3)})`;
        }
        nums.forEach((n, k) => {
          const a = c.tw(t, na + k * 0.3, na + k * 0.3 + 0.3, c.E.outBack);
          n.style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
          n.style.transform = `scale(${(0.4 + 0.6 * Math.min(1.1, Math.max(0, a))).toFixed(3)})`;
        });
        if (seal) {
          const k = c.tw(t, sa, sa + 0.22, c.E.in3);
          seal.style.opacity = Math.min(1, k * 1.6).toFixed(3);
          seal.style.transform = `rotate(${(-14 * (1 - k)).toFixed(1)}deg) scale(${(t < sa + 0.22 ? 2.2 - 1.2 * k : 1 + 0.03 * Math.sin((t - sa) * 3)).toFixed(3)})`;
        }
      };
    },
  };

