  // A wedding photo: guests either side of a couple under a flowered arch; `hi` marks one guest
  // (0-4, left to right) with a red hat and a red outline.
  const wedding = (w, h, seed, hi) => {
    const BG = [
      "#f6d9c4",
      "#d5e2f0",
      "#f1e3c8",
      "#d8ecd6",
      "#f6d6de",
      "#e4dcf2",
    ];
    const SHIRTS = ["#4f8cff", "#3ddc84", "#a78bff", "#ff9f43", "#2f3a5c"];
    const r = seeded(seed + 3);
    const shirts = SHIRTS.slice();
    for (let i = shirts.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [shirts[i], shirts[j]] = [shirts[j], shirts[i]];
    }
    const u = Math.min(w, h * 1.4) / 100;
    const head = 3.4 * u,
      bw = 7 * u,
      bh = 0.3 * h,
      hy = 0.4 * h;
    const person = (x, body) =>
      `<circle cx="${x.toFixed(1)}" cy="${hy.toFixed(1)}" r="${head.toFixed(1)}" fill="#e9b98c"/>${body}`;
    const guestX = [0.12, 0.23, 0.69, 0.8, 0.91].map((f) => f * w);
    const guests = guestX
      .map((x, i) =>
        person(
          x,
          `<rect x="${(x - bw / 2).toFixed(1)}" y="${(hy + head * 1.3).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(bw * 0.4).toFixed(1)}" fill="${shirts[i]}"/>`,
        ),
      )
      .join("");
    const gx = 0.43 * w,
      bx = 0.57 * w;
    const couple =
      person(
        gx,
        `<rect x="${(gx - bw / 2).toFixed(1)}" y="${(hy + head * 1.3).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(bw * 0.4).toFixed(1)}" fill="#1c2030"/>`,
      ) +
      person(
        bx,
        `<path d="M${bx.toFixed(1)} ${(hy + head * 1.2).toFixed(1)} L${(bx + bw * 0.95).toFixed(1)} ${(hy + head * 1.3 + bh).toFixed(1)} L${(bx - bw * 0.95).toFixed(1)} ${(hy + head * 1.3 + bh).toFixed(1)} Z" fill="#fff" stroke="#d8d8e0" stroke-width="${(0.4 * u).toFixed(1)}"/>`,
      );
    const ax0 = 0.3 * w,
      ax1 = 0.7 * w,
      atop = 0.2 * h,
      afoot = 0.9 * h,
      aw = Math.max(2, 1.6 * u);
    const arch = `<path d="M${ax0} ${afoot} V${(atop + 0.14 * h).toFixed(1)} Q${ax0} ${atop} ${(w / 2).toFixed(1)} ${atop} Q${ax1} ${atop} ${ax1} ${(atop + 0.14 * h).toFixed(1)} V${afoot}" fill="none" stroke="#c8a46a" stroke-width="${aw.toFixed(1)}"/>${Array.from(
      { length: 7 },
      (_, k) => {
        const a = Math.PI * (1 - k / 6);
        const fx = w / 2 + Math.cos(a) * (ax1 - ax0) * 0.42,
          fy = atop + 0.05 * h - Math.sin(a) * 0.05 * h;
        return `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="${(1.8 * u).toFixed(1)}" fill="${["#ff5c8a", "#fff", "#ffc857"][k % 3]}"/>`;
      },
    ).join("")}`;
    let mark = "";
    if (hi != null && guestX[hi] != null) {
      const x = guestX[hi];
      mark = `<g data-hl="translate(${x.toFixed(1)} ${(hy + bh / 2).toFixed(1)})" transform="translate(${x.toFixed(1)} ${(hy + bh / 2).toFixed(1)})" style="opacity:0"><rect x="${(-bw * 0.95).toFixed(1)}" y="${(-bh / 2 - head * 3.2).toFixed(1)}" width="${(bw * 1.9).toFixed(1)}" height="${(bh + head * 4.6).toFixed(1)}" rx="${(bw * 0.5).toFixed(1)}" fill="none" stroke="#ff4d5e" stroke-width="${Math.max(2, 0.9 * u).toFixed(1)}"/><path d="M${(-head * 1.5).toFixed(1)} ${(-bh / 2 - head * 1.1).toFixed(1)} h${(head * 3).toFixed(1)} M${(-head * 0.9).toFixed(1)} ${(-bh / 2 - head * 1.1).toFixed(1)} v${(-head * 1.4).toFixed(1)} h${(head * 1.8).toFixed(1)} v${(head * 1.4).toFixed(1)}" fill="#ff4d5e" stroke="#ff4d5e" stroke-width="${(head * 0.7).toFixed(1)}" stroke-linejoin="round"/></g>`;
    }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><rect width="${w}" height="${h}" fill="${BG[seed % 6]}"/><rect y="${(0.88 * h).toFixed(1)}" width="${w}" height="${(0.12 * h).toFixed(1)}" fill="#000" fill-opacity="0.06"/>${arch}${guests}${couple}${mark}</svg>`;
  };
  X.photo = {
    enter: "pop",
    css: (p) => `
      .${p}-pho { display: flex; flex-direction: column; align-items: center; }
      .${p}-phl { font-size: 24px; letter-spacing: 0.3em; white-space: nowrap; margin-bottom: 16px; }
      .${p}-phf { position: relative; box-shadow: 0 24px 60px rgba(0,0,0,0.5); }
      .${p}-phi { position: relative; overflow: hidden; background: #0d0f16; }
      .${p}-phc { position: absolute; top: 0; bottom: 0; background: #0d0f16; }
      .${p}-phg { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.13) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.13) 1px, transparent 1px); }
      .${p}-phh { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 4px; font-family: "DM Sans", sans-serif; font-size: 22px; color: #10131d; white-space: nowrap; }
      .${p}-phh i { width: 30px; height: 30px; border-radius: 50%; background: linear-gradient(135deg, #ff9f43, #ff5c8a); }
      .${p}-phh u { text-decoration: none; color: #8a8d98; font-weight: 400; }
      .${p}-phb { display: flex; align-items: center; gap: 14px; height: 50px; padding: 0 6px; color: #10131d; }
      .${p}-php { position: absolute; left: 50%; top: 50%; border-radius: 50%; background: rgba(10,12,20,0.55); border: 3px solid rgba(255,255,255,0.85); transform: translate(-50%,-50%); display: flex; align-items: center; justify-content: center; }
      .${p}-phr { position: absolute; left: 4%; right: 4%; bottom: 5%; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.25); overflow: hidden; }
      .${p}-phr b { position: absolute; left: 0; top: 0; bottom: 0; width: 34%; background: #ff4d5e; }
      .${p}-phm { display: flex; justify-content: space-between; align-items: baseline; height: 70px; border-bottom: 3px solid #1a1c24; margin-bottom: 14px; color: #1a1c24; white-space: nowrap; }
      .${p}-phm b { font-size: 56px; font-weight: 400; letter-spacing: 0.04em; }
      .${p}-phm u { text-decoration: none; font-size: 18px; letter-spacing: 0.2em; color: #6d6a62; }
      .${p}-phk { height: 14px; border-radius: 7px; background: #c9c4b6; margin-top: 12px; }
      .${p}-pht { margin-top: 14px; padding: 4px 16px 0; border-radius: 10px; font-size: 40px; line-height: 1.15; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 280,
        H = e.h || W,
        fr = e.frame || "polaroid";
      const pad =
        fr === "polaroid"
          ? Math.max(4, Math.round(W * 0.035))
          : fr === "post"
            ? 16
            : fr === "video"
              ? 4
              : fr === "magazine"
                ? 26
                : 0;
      const iw = W - pad * 2,
        ih =
          fr === "post"
            ? H - pad - 46 - 50
            : fr === "magazine"
              ? H - pad * 2 - 84 - 92
              : H - pad * 2;
      const art =
        e.subject === "wedding"
          ? wedding(iw, ih, e.seed || 0, e.highlight)
          : window.GLIMPSE
            ? window.GLIMPSE.art(
                e.seed == null ? 5 : e.seed,
                iw,
                ih,
                `${p}p${e.__i}`,
              )
            : "";
      const n = e.chunks || 8;
      const chunks = e.fill
        ? Array.from(
            { length: n },
            (_, i) =>
              `<div class="${p}-phc" data-c="${i}" style="left:${((i / n) * 100).toFixed(3)}%;width:${(100 / n + 0.2).toFixed(3)}%"></div>`,
          ).join("")
        : "";
      const glow = e.glow
        ? `,0 0 0 3px ${h.color(e.glow)},0 0 46px ${h.color(e.glow)}`
        : "";
      const frame =
        fr === "post"
          ? `background:#f4f1ea;padding:0 ${pad}px;border-radius:16px`
          : fr === "magazine"
            ? `background:#f4f1ea;padding:${pad}px;border-radius:6px`
            : fr === "video"
              ? `background:#151826;padding:${pad}px;border-radius:14px;border:2px solid #3a4058`
              : fr === "polaroid"
                ? `background:#f4f1ea;padding:${pad}px;border-radius:${Math.max(3, pad * 0.5)}px`
                : `border-radius:10px;overflow:hidden`;
      const heart = `<svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.2 1.7-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="#ff5c8a"/></svg>`;
      const play = Math.round(Math.min(iw, ih) * 0.22);
      return `<div class="${p}-pho" style="width:${W}px">
        ${e.label ? `<div class="${p}-phl mono" style="color:${h.color(e.labelColor, "#e6e8f0")}">${h.esc(e.label)}</div>` : ""}
        <div class="${p}-phf" style="${frame};box-shadow:0 24px 60px rgba(0,0,0,0.5)${glow}">
          ${fr === "magazine" ? `<div class="${p}-phm"><b class="bebas">${h.esc(e.title || "MAGAZINE")}</b><u class="mono">${h.esc(e.kicker || "")}</u></div>` : ""}
          ${fr === "post" ? `<div class="${p}-phh"><i></i><b>${h.esc(e.user || "mira.lens")}</b><u>· just now</u></div>` : ""}
          <div class="${p}-phi" data-img style="width:${iw}px;height:${ih}px;border-radius:${fr === "none" ? 10 : fr === "video" ? 10 : 3}px">
            <div data-art>${art}</div>${e.grid ? `<div class="${p}-phg" style="background-size:${Math.max(6, Math.round(iw / 24))}px ${Math.max(6, Math.round(iw / 24))}px"></div>` : ""}${chunks}
            ${e.play ? `<div class="${p}-php" style="width:${play}px;height:${play}px"><svg width="${play * 0.42}" height="${play * 0.42}" viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5Z" fill="#fff"/></svg></div><div class="${p}-phr"><b></b></div>` : ""}
          </div>
          ${fr === "post" ? `<div class="${p}-phb">${heart}${h.icon("chat", 26, 1.8)}</div>` : ""}
          ${fr === "magazine" ? `<div style="padding-top:8px"><div class="${p}-phk" style="width:92%;background:#1a1c24;height:18px"></div><div class="${p}-phk" style="width:70%"></div><div class="${p}-phk" style="width:84%"></div></div>` : ""}
        </div>
        ${e.tag ? `<div class="${p}-pht bebas" data-tag style="color:${h.color(e.tagColor, "#ffc857")};border:2px solid ${h.color(e.tagColor, "#ffc857")};background:color-mix(in srgb, ${h.color(e.tagColor, "#ffc857")} 12%, #0e0c18)">${h.esc(e.tag)}</div>` : ""}
      </div>`;
    },
    setup: (node, e, c) => {
      const img = node.querySelector("[data-art]");
      const tag = node.querySelector("[data-tag]");
      const chunks = Array.from(node.querySelectorAll("[data-c]"));
      const n = chunks.length;
      const blurAt = e.blur != null ? c.T(e.blur, c.tIn + 1) : null;
      const blurPx = Math.max(6, (e.w || 280) * 0.06);
      const tagAt = c.T(e.tagAt, c.tIn + 0.3);
      const hl = node.querySelector("[data-hl]");
      const hlAt = c.T(e.highlightAt, c.tIn + 0.4);
      // fill keyframes: an anchor (fill completely by then) or [{ at, to }]
      const keys = e.fill
        ? (Array.isArray(e.fill) ? e.fill : [{ at: e.fill, to: 1 }]).map(
            (k) => ({
              t: c.T(k.at, c.tIn + 1),
              to: k.to == null ? 1 : k.to,
            }),
          )
        : [];
      const fillAt = (t) => {
        let v = 0,
          from = c.tIn;
        for (const k of keys) {
          // each level is reached on its beat, moving steadily from the previous beat
          v = v + (k.to - v) * c.tw(t, from, k.t, c.E.lin);
          from = k.t;
        }
        return v;
      };
      return (t) => {
        if (img && blurAt != null) {
          const b = blurPx * (1 - c.tw(t, blurAt - 0.2, blurAt + 0.5, c.E.io3));
          img.style.filter =
            b > 0.05 ? `blur(${b.toFixed(2)}px) saturate(1.15)` : "none";
          img.style.transform = `scale(${(1 + (b / blurPx) * 0.08).toFixed(3)})`;
        }
        if (n) {
          const k = fillAt(t) * n;
          chunks.forEach(
            (ch, i) =>
              (ch.style.opacity = (1 - Math.max(0, Math.min(1, k - i))).toFixed(
                3,
              )),
          );
        }
        if (tag) tag.style.opacity = c.tw(t, tagAt, tagAt + 0.3).toFixed(3);
        if (hl) {
          // the marked guest: a red hat drops on and a red outline pops around them
          const k = c.tw(t, hlAt, hlAt + 0.35, c.E.outBack);
          hl.style.opacity = Math.min(1, k * 1.5).toFixed(3);
          hl.setAttribute(
            "transform",
            `${hl.dataset.hl} scale(${(0.7 + 0.3 * Math.min(1.1, k)).toFixed(3)})`,
          );
        }
      };
    },
  };

  // A dotted world map with pins (a data centre, warehouses, people, dots), arcs that carry
  // packets between pins, and an optional wave of lit nodes spreading from the first pin.
  X["world-map"] = {
    enter: "fade",
    css: (p) => `
      .${p}-wmap { position: relative; }
      .${p}-wmap svg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-wmapl { position: absolute; transform: translate(-50%, 0); height: 34px; padding: 0 14px; border-radius: 8px; display: flex; align-items: center; font-size: 19px; letter-spacing: 0.2em; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 620,
        id = `${p}w${e.__i}`;
      const PX = (lon) => ((lon + 180) / 360) * W,
        PY = (lat) => ((75 - lat) / 130) * H;
      const BL = WORLD_BL;
      const land = (lon, lat) =>
        BL.some(
          ([a, b, rx, ry]) => ((lon - a) / rx) ** 2 + ((lat - b) / ry) ** 2 < 1,
        );
      const step = e.dot || Math.max(8, Math.round(W / 106));
      const dots = [];
      for (let y = step / 2; y < H; y += step)
        for (let x = step / 2; x < W; x += step) {
          const lon = (x / W) * 360 - 180,
            lat = 75 - (y / H) * 130;
          if (land(lon, lat)) dots.push([x, y]);
        }
      e.__dots = dots;
      const pins = (e.pins || []).map((q) => [PX(q.lon), PY(q.lat)]);
      e.__pins = pins;
      const dotCol = h.color(e.color, "#8f9bd8");
      const arcD = (a, b, lift) => {
        const mx = (a[0] + b[0]) / 2,
          my = (a[1] + b[1]) / 2 - lift;
        return {
          d: `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`,
          c: [mx, my],
        };
      };
      e.__arcs = (e.arcs || []).map((a) => {
        const A = pins[a.from] || [0, 0],
          B = pins[a.to] || [0, 0];
        const near = a.style === "near";
        return {
          ...arcD(
            A,
            B,
            a.lift != null
              ? a.lift
              : near
                ? 0
                : 60 + Math.abs(B[0] - A[0]) * 0.12,
          ),
          A,
          B,
          near,
        };
      });
      const pin = (q, i) => {
        const [x, y] = pins[i];
        const col = h.color(
          q.color,
          q.kind === "datacenter"
            ? "#ff4d5e"
            : q.kind === "person"
              ? "#ffc857"
              : "#22d3ee",
        );
        let g = "";
        if (q.kind === "datacenter")
          g = `<circle r="66" fill="${col}" fill-opacity="0.16"/><rect x="-30" y="-32" width="60" height="64" rx="12" fill="#1a0c14" stroke="${col}" stroke-width="3"/>${[-22, -5, 12].map((yy) => `<rect x="-19" y="${yy}" width="38" height="11" rx="3" fill="${col}" fill-opacity="0.6"/>`).join("")}`;
        else if (q.kind === "warehouse")
          g = `<circle r="40" fill="${col}" fill-opacity="0.18"/><g transform="translate(-26 0)"><path d="M0 -18 L24 -36 L48 -18 L48 10 L0 10 Z" fill="#102a3a" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><rect x="16" y="-6" width="16" height="16" fill="${col}" fill-opacity="0.5"/>
            <rect x="30" y="-58" width="40" height="50" rx="6" fill="#0d1022" stroke="#6f7690" stroke-width="2"/>${q.sign ? `<text x="50" y="-19" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="40" fill="url(#${id}g)">${h.esc(q.sign)}</text>` : `<rect x="38" y="-46" width="24" height="5" rx="2.5" fill="${col}" fill-opacity="0.7"/><rect x="38" y="-36" width="16" height="5" rx="2.5" fill="${col}" fill-opacity="0.45"/><rect x="38" y="-26" width="20" height="5" rx="2.5" fill="${col}" fill-opacity="0.45"/>`}</g>`;
        else if (q.kind === "person")
          g = `<circle r="34" fill="${col}" fill-opacity="0.18"/><circle r="20" fill="#2a1c00" stroke="${col}" stroke-width="3"/><circle cy="-5" r="6" fill="${col}"/><path d="M-10 11 Q0 -1 10 11" fill="${col}"/>`;
        else
          g = `<circle r="18" fill="${col}" fill-opacity="0.2"/><circle r="7" fill="${col}"/>`;
        return `<g data-pin="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity="0">${g}</g>`;
      };
      const labels = (e.pins || [])
        .map((q, i) => {
          if (!q.label) return "";
          const col = h.color(
            q.labelColor,
            q.kind === "datacenter"
              ? "#ff4d5e"
              : q.kind === "person"
                ? "#ffc857"
                : "#22d3ee",
          );
          const [x, y] = pins[i];
          const dy =
            q.labelDy != null ? q.labelDy : q.kind === "datacenter" ? 46 : -84;
          return `<div class="${p}-wmapl mono" data-lab="${i}" style="left:${(x + (q.labelDx || 0)).toFixed(1)}px;top:${(y + dy).toFixed(1)}px;color:${col};border:2px solid color-mix(in srgb, ${col} 70%, transparent);background:color-mix(in srgb, ${col} 14%, #0b0d18);opacity:0">${h.esc(q.label)}</div>`;
        })
        .join("");
      return `<div class="${p}-wmap" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>
        <g>${dots.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(step * 0.18).toFixed(2)}" fill="${dotCol}" fill-opacity="0.38"/>`).join("")}</g>
        <g data-lights></g>
        ${e.__arcs.map((a, i) => `<path data-arc="${i}" d="${a.d}" fill="none" stroke="${h.color((e.arcs[i] || {}).color, a.near ? "#3ddc84" : "#ff8a96")}" stroke-width="${a.near ? 5 : 3}" ${a.near ? 'stroke-linecap="round"' : 'stroke-dasharray="8 10"'} opacity="0"/><circle data-pk="${i}" r="7" fill="${h.color((e.arcs[i] || {}).color, a.near ? "#c9f7dc" : "#ff8a96")}" opacity="0"/>`).join("")}
        ${(e.pins || []).map(pin).join("")}
      </svg>${labels}</div>`;
    },
    setup: (node, e, c) => {
      const pins = Array.from(node.querySelectorAll("[data-pin]"));
      const labs = Array.from(node.querySelectorAll("[data-lab]"));
      const arcs = Array.from(node.querySelectorAll("[data-arc]"));
      const pks = Array.from(node.querySelectorAll("[data-pk]"));
      const pt = (e.pins || []).map((q, i) => c.T(q.at, c.tIn + 0.3 + i * 0.2));
      const at = (e.arcs || []).map((a, i) =>
        c.T(a.at, c.tIn + 0.6 + i * 0.25),
      );
      const out = (e.arcs || []).map((a) =>
        a.out != null ? c.T(a.out, 1e9) : 1e9,
      );
      const pout = (e.pins || []).map((q) =>
        q.out != null ? c.T(q.out, 1e9) : 1e9,
      );
      // the lights: a share of land dots, lit as a wave from the first pin
      const lg = node.querySelector("[data-lights]");
      const lightAt = e.lights != null ? c.T(e.lights, c.tIn + 1) : null;
      let lights = [];
      if (lightAt != null && lg) {
        const o = e.__pins[0] || [0, 0];
        const W = e.w || 1600;
        lights = e.__dots
          .filter(() => c.r() < 0.3)
          .map(([x, y]) => ({
            x,
            y,
            d: Math.hypot(x - o[0], y - o[1]) / (W / 3),
          }));
        lg.innerHTML = lights
          .map(
            (l) =>
              `<circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="${Math.max(3, (W / 106) * 0.3).toFixed(1)}" fill="#7ff0ff" opacity="0"/>`,
          )
          .join("");
      }
      const lnodes = lg ? Array.from(lg.children) : [];
      const bez = (a, m, b, u) => [
        (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * m[0] + u * u * b[0],
        (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * m[1] + u * u * b[1],
      ];
      return (t) => {
        pins.forEach((g, i) => {
          const k =
            c.tw(t, pt[i], pt[i] + 0.45, c.E.outBack) *
            (1 - c.tw(t, pout[i], pout[i] + 0.4));
          g.setAttribute(
            "opacity",
            Math.max(0, Math.min(1, k * 1.4)).toFixed(3),
          );
          const [x, y] = e.__pins[i];
          g.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.6 + 0.4 * Math.max(0, k)).toFixed(3)})`,
          );
        });
        labs.forEach((l) => {
          const i = +l.dataset.lab;
          const k =
            c.tw(t, pt[i] + 0.25, pt[i] + 0.6) *
            (1 - c.tw(t, pout[i], pout[i] + 0.4));
          l.style.opacity = k.toFixed(3);
        });
        arcs.forEach((a, i) => {
          const k =
            c.tw(t, at[i], at[i] + 0.5) * (1 - c.tw(t, out[i], out[i] + 0.4));
          a.setAttribute("opacity", (k * 0.9).toFixed(3));
          const A = e.__arcs[i];
          const u = t < at[i] ? 0 : ((t - at[i]) / (A.near ? 0.9 : 1.6)) % 1;
          const [x, y] = bez(A.A, A.c, A.B, u);
          pks[i].setAttribute("cx", x.toFixed(1));
          pks[i].setAttribute("cy", y.toFixed(1));
          pks[i].setAttribute(
            "opacity",
            (k * Math.sin(Math.PI * u)).toFixed(3),
          );
        });
        if (lightAt != null)
          lnodes.forEach((n, i) => {
            const k = c.tw(
              t,
              lightAt + lights[i].d,
              lightAt + lights[i].d + 0.35,
            );
            n.setAttribute(
              "opacity",
              (k * (0.55 + 0.35 * Math.sin(t * 2 + i))).toFixed(3),
            );
          });
      };
    },
  };

  // Kit wrappers: the series' own notification, phone screens, iceberg and skyline.
  X.notification = {
    enter: "drop",
    markup: (e) =>
      window.NOTIF
        ? window.NOTIF.html({
            app: e.app || "Glimpse",
            title: e.title,
            body: e.body,
            when: e.when,
            icon: e.icon,
            tone: e.tone,
          }).replace(
            'class="nt',
            `style="position:relative;width:${e.w || 760}px" class="nt`,
          )
        : "",
  };
  X["app-phone"] = {
    enter: "rise",
    markup: (e, p, h) => {
      if (!window.GLIMPSE) return "";
      const screen = window.GLIMPSE.phone(e.screen || "feed", {
        id: `${p}ph${e.__i}`,
        seed: e.seed,
        likes: e.likes,
        live: e.live,
        glitch: e.glitch,
        btn: e.button,
      });
      // a stalled download: the screen dims, a spinner turns and a size ("40 MB") sits under it
      const stall = e.stall
        ? `<div data-stall style="position:absolute;left:9px;top:9px;width:282px;height:602px;border-radius:36px;background:rgba(5,6,10,0.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;opacity:0;z-index:9"><svg width="96" height="96" viewBox="-48 -48 96 96"><circle r="38" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="8"/><path data-spin d="M0 -38 A38 38 0 0 1 38 0" fill="none" stroke="#ff9f43" stroke-width="8" stroke-linecap="round"/></svg><div class="bebas" style="font-size:64px;line-height:1;color:#fff">${h.esc(e.stall.text || "40 MB")}</div>${e.stall.label ? `<div class="mono" style="font-size:14px;color:#b9bdcc;letter-spacing:0.14em">${h.esc(e.stall.label)}</div>` : ""}</div>`
        : "";
      // an orange call-to-action button at the foot of the screen
      const cta = e.cta
        ? `<div data-cta style="position:absolute;left:30px;bottom:78px;width:240px;height:50px;border-radius:25px;background:linear-gradient(90deg,#ff9f43,#ff7a1a);color:#2a1200;font-weight:700;font-size:20px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(255,122,26,0.45);opacity:0;z-index:8">${h.esc(e.cta.text)}</div>`
        : "";
      // a singer on a lit stage over the screen: a handle and followers, side counts and a caption bar
      const sg = e.singer
        ? `<div data-sg style="position:absolute;left:9px;top:9px;width:282px;height:602px;border-radius:36px;overflow:hidden;background:linear-gradient(180deg,#1a1240,#0b0a1c 72%);z-index:7;opacity:0;font-family:'DM Sans',sans-serif;color:#fff">
          <div style="position:absolute;left:50%;top:70px;width:270px;height:540px;margin-left:-135px;background:linear-gradient(180deg,rgba(190,160,255,0.5),rgba(190,160,255,0) 88%);clip-path:polygon(40% 0,60% 0,100% 100%,0 100%)"></div>
          <svg viewBox="0 0 282 602" width="282" height="602" style="position:absolute;left:0;top:0"><defs><linearGradient id="${p}sgg${e.__i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9b7bff"/><stop offset="1" stop-color="#5b3fd0"/></linearGradient></defs>
            <circle cx="141" cy="236" r="48" fill="url(#${p}sgg${e.__i})"/><path d="M36 602 C 36 440, 88 366, 141 366 C 194 366, 246 440, 246 602 Z" fill="url(#${p}sgg${e.__i})"/>
            <path d="M141 322 V404" stroke="#1a1240" stroke-width="7" stroke-linecap="round"/><circle cx="141" cy="318" r="9" fill="#d8d3ee"/></svg>
          <div style="position:absolute;left:34px;top:48px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:17px"><i style="width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,#ff9f43,#ff5c8a);display:block"></i>${h.esc(e.singer.handle || "@nova.sings")}<b style="width:17px;height:17px;border-radius:50%;background:#3b82f6;font-size:11px;line-height:17px;text-align:center">✓</b></div>
          <div style="position:absolute;left:34px;top:78px;font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:0.14em;color:#c9c3ee">${h.esc(e.singer.followers || "48M FOLLOWERS")}</div>
          <div style="position:absolute;right:14px;top:210px;display:flex;flex-direction:column;gap:18px;align-items:center;font-size:13px;font-weight:700"><div>♥<br/>1.2K</div><div>▭<br/>340</div><div>➦<br/><span data-sgn>${h.esc(e.singer.shares ? "0" : "1")}</span></div></div>
          ${e.singer.caption ? `<div data-sgc style="position:absolute;left:18px;right:18px;bottom:64px;padding:10px 14px;border-radius:14px;background:rgba(10,8,28,0.9);border:1.5px solid rgba(255,255,255,0.18);font-size:19px;line-height:1.25;font-weight:600;opacity:0">${h.esc(e.singer.caption)}</div>` : ""}
        </div>`
        : "";
      return `<div style="position:relative;transform:scale(${e.scale || 1});transform-origin:0 0">${screen}${stall}${cta}${sg}</div>`;
    },
    setup: (node, e, c) => {
      const stall = node.querySelector("[data-stall]"),
        spin = node.querySelector("[data-spin]"),
        cta = node.querySelector("[data-cta]"),
        sgEl = node.querySelector("[data-sg]"),
        sgc = node.querySelector("[data-sgc]"),
        sgn = node.querySelector("[data-sgn]");
      const sgIn = e.singer ? c.tIn : 0,
        sgCap =
          e.singer && e.singer.captionAt ? c.T(e.singer.captionAt, null) : 0,
        shA =
          e.singer && e.singer.shares ? c.T(e.singer.shares.at, c.tIn + 1) : 0,
        shB =
          e.singer && e.singer.shares && e.singer.shares.until
            ? c.T(e.singer.shares.until, shA + 2)
            : shA + 2;
      const sAt = e.stall ? c.T(e.stall.at, c.tIn + 1) : 0,
        sOut = e.stall && e.stall.until ? c.T(e.stall.until, null) : null,
        cAt = e.cta ? c.T(e.cta.at, c.tIn + 1) : 0;
      return (t) => {
        if (sgEl) {
          sgEl.style.opacity = c.tw(t, sgIn, sgIn + 0.4).toFixed(3);
          if (sgc) sgc.style.opacity = c.tw(t, sgCap, sgCap + 0.4).toFixed(3);
          if (sgn && e.singer.shares) {
            const v = e.singer.shares.to * c.tw(t, shA, shB, c.E.out3);
            const txt =
              v >= 1e6
                ? `${(v / 1e6).toFixed(1)}M`
                : v >= 1e3
                  ? `${(v / 1e3).toFixed(1)}K`
                  : String(Math.round(v));
            if (sgn.textContent !== txt) sgn.textContent = txt;
          }
        }
        if (stall) {
          let a = c.tw(t, sAt, sAt + 0.3);
          if (sOut != null) a *= 1 - c.tw(t, sOut, sOut + 0.3);
          stall.style.opacity = a.toFixed(3);
          spin.setAttribute(
            "transform",
            `rotate(${((t * 400) % 360).toFixed(1)})`,
          );
        }
        if (cta) {
          const k = c.tw(t, cAt, cAt + 0.4, c.E.outBack);
          cta.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          cta.style.transform = `scale(${(0.8 + 0.2 * Math.max(0, k)).toFixed(3)})`;
        }
      };
    },
  };
  // A round vault door (radius R, centred on 0 0), for the vault element and the iceberg's core:
