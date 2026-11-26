/* COMPOSE element library: scene building blocks written as data.
   Each entry registers markup, CSS and a per-frame update for one element type:
     { absolute?, enter?, css(p), markup(e, p, h), setup(node, e, c) -> (t, vis) => void }
   `h` holds helpers (esc, color, icon); `c` is the scene context (T, tw, E, K, DUR, tIn,
   tOut, r, shake). Everything is a pure function of t, so frames render in any order.
   Loaded before runtime.js, which places, fades and times every element. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const stagger = (c, i, step) => c.tIn + i * (step == null ? 0.12 : step);
  // Icons the series kit does not have, in its 24-unit stroke style (runtime's h.icon looks here first).
  window.COMPOSE_ICONS = Object.assign(window.COMPOSE_ICONS || {}, {
    // a phone with a pill-shaped camera cut-out
    iphone: `<rect x="6.5" y="2" width="11" height="20" rx="2.8"/><rect x="10" y="4" width="4" height="1.6" rx="0.8" fill="currentColor" stroke="none"/><path d="M10.5 19.2h3"/>`,
    // the robot head of the open-source mobile platform
    android: `<path d="M4.5 17a7.5 7.5 0 0 1 15 0Z"/><path d="M7.6 9.6 5.8 7M16.4 9.6 18.2 7"/><circle cx="9.3" cy="13.6" r="0.9" fill="currentColor" stroke="none"/><circle cx="14.7" cy="13.6" r="0.9" fill="currentColor" stroke="none"/>`,
    // code brackets for the web
    web: `<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.6 4.5l-3.2 15"/>`,
    globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>`,
    laptop: `<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>`,
    // identity and sign-in props
    fingerprint: `<path d="M6.2 7.4A7.5 7.5 0 0 1 19.4 11"/><path d="M4.6 11.4a7.5 7.5 0 0 1 .5-2"/><path d="M8.6 20a11 11 0 0 1-2-6.6 5.4 5.4 0 0 1 10.8 0v.6"/><path d="M12 13.4c0 3.2.9 5.6 2.4 7.2"/><path d="M9.4 13.4a2.6 2.6 0 0 1 5.2 0c0 1.6.3 3 .9 4.2"/><path d="M19.6 14.6a14 14 0 0 1-.4 3.4"/>`,
    key: `<circle cx="7.5" cy="12" r="4.5"/><path d="M12 12h9M18 12v3.5M21 12v2.5"/>`,
    lock: `<rect x="5" y="10.5" width="14" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/><circle cx="12" cy="15.2" r="1.3" fill="currentColor" stroke="none"/><path d="M12 16.4v2"/>`,
    mail: `<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.6 6.5 8.4 6.6 8.4-6.6"/>`,
    faceid: `<path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16"/><path d="M9 9v1.5M15 9v1.5M12 9v4h-1M9 15.5a4.2 4.2 0 0 0 6 0"/>`,
    // a hand-cranked meat grinder: hopper, drum, crank, outlet
    grinder: `<path d="M6.5 3h9l-2.5 5h-4Z"/><rect x="5" y="8" width="13" height="6" rx="3"/><path d="M18 11h2.5v4M20.5 15h1.5M10 14v4M7 21h8l-1.5-3h-5Z"/>`,
    bell: `<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0M12 3v2"/>`,
    person: `<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>`,
    // a hooded figure with a mask band: a thief or an attacker
    thief: `<path d="M5 21a7 7 0 0 1 14 0"/><path d="M6.5 11.5a5.5 5.5 0 0 1 11 0v1a5.5 5.5 0 0 1-11 0Z"/><path d="M6.8 10.6h10.4v2.6H6.8Z" fill="currentColor" stroke="none"/>`,
  });

  // Big condensed heading; words can be highlighted or struck through.
  X.title = {
    css: (p) => `
      .${p}-title { line-height: 0.95; white-space: nowrap; }
      .${p}-title em { font-style: normal; }
      .${p}-title s { text-decoration: none; position: relative; }
      .${p}-title s i { position: absolute; left: -4%; top: 46%; width: 108%; height: 0.09em; border-radius: 0.05em; background: #ff4d5e; box-shadow: 0 0 18px rgba(255,77,94,0.7); transform-origin: 0 50%; }
      .${p}-tkick { font-size: 26px; letter-spacing: 0.3em; margin-bottom: 18px; }`,
    markup: (e, p, h) => {
      const hl = new Set((e.highlight || []).map((w) => w.toUpperCase()));
      const st = new Set((e.strike || []).map((w) => w.toUpperCase()));
      const words = String(e.text)
        .toUpperCase()
        .split(/(\s+)/)
        .map((w) => {
          const k = w.replace(/[^\p{L}\p{N}]/gu, "");
          if (st.has(k))
            return `<s style="color:${h.color(e.strikeColor, "#ff4d5e")}">${h.esc(w)}<i></i></s>`;
          if (hl.has(k))
            return `<em style="${h.ink(e.accent, "#ffc857")}">${h.esc(w)}</em>`;
          return h.esc(w);
        })
        .join("");
      return `<div style="width:${e.w || 1920}px;text-align:${e.align || "center"}">
        ${e.kicker ? `<div class="${p}-tkick mono" style="color:${h.color(e.kickerColor, "#ffc857")}">${h.esc(e.kicker)}</div>` : ""}
        <div class="${p}-title bebas" style="font-size:${e.size || 110}px;${h.ink(e.color, "#f2f3f7")}">${words.replace(/\n/g, "<br>")}</div></div>`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll("s i"));
      const at = c.T(e.strikeAt, c.tIn + 0.5);
      return (t) =>
        bars.forEach((b, i) => {
          b.style.transform = `scaleX(${c.tw(t, at + i * 0.15, at + i * 0.15 + 0.3, c.E.out3).toFixed(3)})`;
        });
    },
  };

  // A small letter-spaced label with an optional italic aside: "BUSINESS MODEL  how Glimpse pays".
  X.kicker = {
    enter: "left",
    css: (p) => `
      .${p}-kick { display: flex; align-items: baseline; gap: 22px; white-space: nowrap; }
      .${p}-kick b { font-size: 26px; letter-spacing: 0.32em; font-weight: 500; }
      .${p}-kick span { font-size: 40px; color: #c9ccd8; }`,
    markup: (e, p, h) =>
      `<div class="${p}-kick"><b class="mono" style="color:${h.color(e.color, "#ffc857")}">${h.esc(e.label)}</b>${e.text ? `<span class="serif">${h.esc(e.text)}</span>` : ""}</div>`,
  };

  // A speech bubble with a quote in it.
  X.quote = {
    enter: "pop",
    css: (p) => `
      .${p}-quote { position: relative; padding: 34px 56px 40px; border-radius: 40px; background: #f2f3f7; color: #10131d; font-size: 78px; line-height: 1.1; text-align: center; box-shadow: 0 40px 90px rgba(0,0,0,0.55); }
      .${p}-quote i { position: absolute; bottom: -30px; width: 0; height: 0; border-left: 26px solid transparent; border-right: 26px solid transparent; border-top: 34px solid #f2f3f7; }
      .${p}-qby { margin-top: 26px; font-size: 26px; letter-spacing: 0.2em; color: #a9aec0; text-align: center; }`,
    markup: (e, p, h) =>
      `<div style="width:${e.w || 900}px;text-align:center"><div class="${p}-quote serif" style="display:inline-block;${e.size ? `font-size:${e.size}px;` : ""}${String(e.text).length <= 34 ? "white-space:nowrap;" : ""}">${h.esc(e.text).replace(/\n/g, "<br>")}<i style="${e.tail === "right" ? "right:120px" : e.tail === "center" ? "left:calc(50% - 26px)" : "left:120px"}"></i></div>${e.by ? `<div class="${p}-qby mono">${h.esc(e.by)}</div>` : ""}</div>`,
  };

  // A phone with an app screen: a wordmark, a badge and a list of rows; one row can light up.
  X.phone = {
    enter: "rise",
    css: (p) => `
      .${p}-ph { position: relative; width: 340px; height: 640px; border-radius: 46px; border: 9px solid; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-ph .${p}-isl { position: absolute; left: 50%; top: 10px; width: 90px; height: 24px; margin-left: -45px; border-radius: 12px; background: #000; }
      .${p}-ph .${p}-wm { position: absolute; left: 22px; top: 44px; font-family: "Archivo Black", sans-serif; font-size: 32px; letter-spacing: -0.02em; white-space: nowrap; }
      .${p}-ph .${p}-bell { position: absolute; right: 22px; top: 48px; width: 34px; height: 34px; border-radius: 50%; background: #ff4d5e; color: #fff; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-row { position: absolute; left: 11px; width: 300px; height: 64px; border-radius: 16px; display: flex; align-items: center; gap: 14px; padding: 0 16px; border: 2px solid; opacity: 0; }
      .${p}-row i { width: 30px; height: 30px; border-radius: 9px; flex: none; }
      .${p}-row b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 40px; padding-top: 4px; letter-spacing: 0.03em; white-space: nowrap; }
      .${p}-row u { margin-left: auto; text-decoration: none; height: 26px; min-width: 26px; padding: 0 7px; border-radius: 13px; background: #ff4d5e; color: #fff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-plab { position: absolute; left: 0; top: -70px; width: 340px; text-align: center; font-size: 26px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const warm = e.theme !== "cool";
      const bg = warm
        ? "linear-gradient(180deg, #1d1712, #120d09)"
        : "linear-gradient(180deg, #141824, #0b0d14)";
      const frame = warm ? "#3a2f26" : "#20242f";
      const rowBg = warm ? "#2a2119" : "#1b2133";
      const rowBd = warm ? "#4a3b2e" : "#2f3650";
      const ink = warm ? "#f2e6d6" : "#f2f3f7";
      const step = e.rowGap || 74;
      return `${e.label ? `<div class="${p}-plab mono" style="color:${h.color(e.labelColor, "#ffcf9a")}">${h.esc(e.label)}</div>` : ""}
        <div class="${p}-ph" style="background:${bg};border-color:${frame}"><div class="${p}-isl"></div>
        <div class="${p}-wm" style="color:${h.color(e.color, warm ? "#ffb35c" : "#4f8cff")}">${h.esc(e.title || "")}</div>
        ${e.badge != null ? `<div class="${p}-bell">${h.esc(e.badge)}</div>` : ""}
        ${(e.items || []).map((it, i) => `<div class="${p}-row" data-i="${i}" style="top:${110 + i * step}px;background:${rowBg};border-color:${rowBd}"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b style="color:${ink}">${h.esc(it.text)}</b>${it.count != null ? `<u>${h.esc(it.count)}</u>` : ""}</div>`).join("")}
        </div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll(`[data-i]`));
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const hiItem = e.highlight ? e.highlight.item : -1;
      const hiColor = c.color(e.highlight && e.highlight.color, "#ff5c8a");
      // each row arrives on its own cue, or in turn after the phone
      const rowT = (e.items || []).map((it, i) =>
        c.T(it.at, stagger(c, i, 0.1) + 0.2),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, rowT[i], rowT[i] + 0.4, c.E.outExpo);
          const h = hi != null ? c.tw(t, hi, hi + 0.35, c.E.out3) : 0;
          const lit = i === hiItem;
          row.style.opacity = (k * (lit ? 1 : 1 - 0.65 * h)).toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -30).toFixed(1)}px) scale(${(lit ? 1 + 0.06 * h : 1).toFixed(3)})`;
          if (lit)
            row.style.boxShadow =
              h > 0
                ? `0 0 0 ${(3 * h).toFixed(2)}px ${hiColor}, 0 0 ${(40 * h).toFixed(0)}px ${hiColor}`
                : "";
        });
    },
  };

  // A bar chart: bars grow in turn and their values count up; one bar can be highlighted.
  X.bars = {
    css: (p) => `
      .${p}-bch { font-size: 26px; white-space: nowrap; }
      .${p}-bbase { position: absolute; height: 3px; }
      .${p}-bbar { position: absolute; border-radius: 12px 12px 0 0; transform-origin: 50% 100%; transform: scaleY(0); }
      .${p}-bv { position: absolute; text-align: center; font-size: 40px; color: #f2f3f7; white-space: nowrap; }
      .${p}-bl { position: absolute; text-align: center; font-size: 22px; font-weight: 700; color: #c9b8a4; letter-spacing: 0.02em; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 960,
        H = e.h || 500,
        n = e.items.length;
      const slot = W / n,
        bw = Math.min(e.barWidth || 96, slot * 0.7);
      const total = (it) =>
        it.segments ? it.segments.reduce((a, g) => a + g.value, 0) : it.value;
      const max = e.max || Math.max(...e.items.map(total), 1);
      return `${e.title ? `<div class="${p}-bch mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <div class="${p}-bbase" style="left:0;top:${100 + H}px;width:${W}px;background:${e.baseColor || "#4a3b2e"}"></div>
        ${e.items
          .map((it, i) => {
            const bh = Math.max(4, (H * total(it)) / max),
              x = i * slot + (slot - bw) / 2;
            return `<div class="${p}-bbar" data-i="${i}" style="left:${x}px;top:${100 + H - bh}px;width:${bw}px;height:${bh}px;background:${it.segments ? "none" : h.color(it.color, "#4f8cff")};display:flex;flex-direction:column-reverse;overflow:hidden">${it.segments ? it.segments.map((g) => `<span style="display:block;flex:none;width:100%;border-radius:0;height:${((g.value / total(it)) * 100).toFixed(2)}%;background:${h.color(g.color, "#4f8cff")}"></span>`).join("") : ""}</div>
            <div class="${p}-bv bebas" data-v="${i}" style="left:${i * slot}px;top:${100 + H - bh - 52}px;width:${slot}px">0</div>
            <div class="${p}-bl mono" style="left:${i * slot}px;top:${100 + H + 16}px;width:${slot}px">${h.esc(it.label)}</div>`;
          })
          .join("")}`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll(`[data-i]`));
      const vals = Array.from(node.querySelectorAll(`[data-v]`));
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const unit = e.unit || "";
      return (t) =>
        bars.forEach((b, i) => {
          const s = stagger(c, i, e.step != null ? e.step : 0.12) + 0.2;
          const k = c.tw(t, s, s + 0.8, c.E.out3);
          b.style.transform = `scaleY(${k.toFixed(4)})`;
          const lit = e.highlight && e.highlight.item === i;
          const dim = hi != null && !lit ? 1 - 0.6 * c.tw(t, hi, hi + 0.4) : 1;
          b.style.opacity = dim.toFixed(3);
          vals[i].style.opacity = (
            e.showValues === false ? 0 : c.tw(t, s, s + 0.3) * dim
          ).toFixed(3);
          const v = e.items[i].segments
            ? e.items[i].segments.reduce((a, g) => a + g.value, 0)
            : e.items[i].value;
          vals[i].textContent =
            e.items[i].display != null && k >= 1
              ? e.items[i].display
              : `${Number.isInteger(v) ? Math.round(v * k) : (v * k).toFixed(1)}${unit}`;
          if (lit && hi != null)
            b.style.filter = `drop-shadow(0 0 ${(30 * c.tw(t, hi, hi + 0.4)).toFixed(0)}px ${c.color(e.items[i].color, "#ff5c8a")})`;
        });
    },
  };

  // A big number that counts up, with a label above and a note below.
  X.stat = {
    enter: "rise",
    css: (p) => `
      .${p}-stat { white-space: nowrap; }
      .${p}-sk { font-size: 26px; letter-spacing: 0.3em; margin-bottom: 14px; }
      .${p}-sn { line-height: 0.9; }
      .${p}-ss { margin-top: 16px; font-size: 40px; color: #c9ccd8; }`,
    markup: (e, p, h) =>
      `<div class="${p}-stat" style="text-align:${e.align || "left"}">${e.label ? `<div class="${p}-sk mono" style="color:${h.color(e.labelColor, "#ffc857")}">${h.esc(e.label)}</div>` : ""}<div class="${p}-sn bebas" style="font-size:${e.size || 200}px;${h.ink(e.color, "#f2f3f7")}">${h.esc(e.prefix || "")}<b style="font-weight:400">0</b>${h.esc(e.suffix || "")}</div>${e.note ? `<div class="${p}-ss serif">${h.esc(e.note)}</div>` : ""}</div>`,
    setup: (node, e, c) => {
      const b = node.querySelector("b");
      const dec = e.decimals || 0;
      return (t) => {
        const k = c.tw(t, c.tIn, c.tIn + (e.countDur || 1.4), c.E.out3);
        const v = (e.from || 0) + (e.value - (e.from || 0)) * k;
        b.textContent = dec ? v.toFixed(dec) : c.K.fmt(Math.round(v));
      };
    },
  };

  // Cards in a row or grid: pricing tiers, roles, options. Each card can arrive on its own cue.
  X.cards = {
    absolute: false,
    css: (p) => `
      .${p}-card { position: absolute; border-radius: 26px; background: linear-gradient(180deg, rgba(28,32,48,0.96), rgba(14,16,26,0.96)); border: 2px solid rgba(255,255,255,0.12); box-shadow: 0 30px 70px rgba(0,0,0,0.5); padding: 26px 28px; opacity: 0; overflow: hidden; }
      .${p}-card .${p}-ci { position: absolute; left: 24px; top: 26px; width: 64px; height: 64px; border-radius: 18px; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 42px; color: #fff; }
      .${p}-card .${p}-ct { font-size: 52px; line-height: 1; white-space: nowrap; padding-top: 4px; }
      .${p}-card .${p}-cs { margin-top: 8px; font-size: 26px; color: #e6e8f0; white-space: nowrap; }
      .${p}-card .${p}-cn { margin-top: 10px; font-size: 26px; color: #8a90a2; white-space: nowrap; }
      .${p}-card .${p}-ctag { position: absolute; right: 22px; top: 22px; height: 34px; padding: 0 14px; border-radius: 17px; font-size: 18px; display: flex; align-items: center; letter-spacing: 0.2em; }
      .${p}-card ul { list-style: none; margin-top: 18px; }
      .${p}-card li { display: flex; align-items: center; gap: 12px; font-size: 26px; color: #d9dbe5; margin-top: 10px; white-space: nowrap; }
      .${p}-card li i { width: 22px; height: 22px; border-radius: 50%; flex: none; }
      .${p}-card .${p}-cg { position: absolute; inset: -2px; border-radius: 26px; border: 3px solid; opacity: 0; }`,
    markup: (e, p, h) => {
      const kickRow = e.items.some((it) => it.kicker);
      const cols = e.cols || e.items.length,
        w = e.w || 520,
        ch = e.h || 220,
        gap = e.gap || 40;
      return e.items
        .map((it, i) => {
          const col = i % cols,
            row = Math.floor(i / cols);
          const x = it.x != null ? it.x : col * (w + gap),
            y = it.y != null ? it.y : row * (ch + gap);
          const accent = h.color(it.color, "#ffc857");
          const pad = it.icon || it.letter ? (e.letterSize || 64) + 42 : 28;
          return `<div class="${p}-card" data-i="${i}" style="left:${x}px;top:${y}px;width:${w}px;min-height:${ch}px;padding-left:${pad}px">
          ${it.letter ? `<div class="${p}-ci" style="background:${accent}${e.letterSize ? `;width:${e.letterSize}px;height:${e.letterSize}px;font-size:${Math.round(e.letterSize * 0.66)}px;border-radius:${Math.round(e.letterSize * 0.28)}px` : ""}">${h.esc(it.letter)}</div>` : it.icon ? `<div class="${p}-ci" style="background:color-mix(in srgb, ${accent} 16%, transparent);color:${accent};border:2px solid ${accent}">${h.icon(it.icon, 36)}</div>` : ""}
          ${it.tag ? `<div class="${p}-ctag mono" style="color:${accent};border:1.5px solid ${accent}">${h.esc(it.tag)}</div>` : ""}
          ${kickRow ? `<div class="mono" style="font-size:20px;line-height:1.2;height:24px;color:#8a90a2;margin-bottom:10px;white-space:nowrap">${it.kicker ? h.esc(it.kicker) : ""}</div>` : ""}
          <div class="${p}-ct bebas" style="${h.ink(it.titleColor || e.titleColor || it.color, "#ffc857")}">${h.esc(it.title)}</div>
          ${it.sub ? `<div class="${p}-cs">${h.esc(it.sub)}</div>` : ""}
          ${it.bullets ? `<ul>${it.bullets.map((b) => `<li><i style="background:${accent}"></i>${h.esc(b)}</li>`).join("")}</ul>` : ""}
          ${it.note ? `<div class="${p}-cn serif">${h.esc(it.note)}</div>` : ""}
          <div class="${p}-cg" style="border-color:${accent};box-shadow:0 0 50px ${accent}"></div></div>`;
        })
        .join("");
    },
    setup: (node, e, c) => {
      const cards = Array.from(node.querySelectorAll(`.${c.p}-card`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.18)),
      );
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      return (t) =>
        cards.forEach((card, i) => {
          const k = c.tw(t, times[i], times[i] + 0.55, c.E.outExpo);
          const lit = e.highlight && e.highlight.item === i;
          const g = hi != null && lit ? c.tw(t, hi, hi + 0.4) : 0;
          const dim = hi != null && !lit ? 1 - 0.5 * c.tw(t, hi, hi + 0.4) : 1;
          card.style.opacity = (k * dim).toFixed(3);
          card.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px) scale(${(0.96 + 0.04 * k + 0.04 * g).toFixed(3)})`;
          card.lastElementChild.style.opacity = g.toFixed(3);
        });
    },
  };

  // A board: chips start in a pool and are sorted into columns on cue (MoSCoW, kanban).
  X.board = {
    absolute: true,
    css: (p) => `
      .${p}-col { position: absolute; border-radius: 24px; background: linear-gradient(180deg, rgba(24,30,48,0.92), rgba(12,15,25,0.92)); border: 2px solid rgba(255,255,255,0.1); opacity: 0; }
      .${p}-colh { position: absolute; left: 24px; right: 24px; top: 20px; display: flex; justify-content: space-between; align-items: baseline; white-space: nowrap; }
      .${p}-colh b { font-size: 52px; font-weight: 400; line-height: 1; }
      .${p}-colh span { font-size: 20px; color: #a9aec0; letter-spacing: 0.16em; }
      .${p}-chip { position: absolute; left: 0; top: 0; height: 50px; padding: 0 18px; border-radius: 12px; background: #1b2133; border: 2px solid #2f3650; display: flex; align-items: center; gap: 10px; font-size: 25px; font-weight: 600; color: #e6e8f0; white-space: nowrap; opacity: 0; }
      .${p}-chip i { width: 10px; height: 10px; border-radius: 50%; flex: none; }
      .${p}-chip.${p}-card2 { height: auto; display: block; padding: 12px 18px 10px 26px; border-radius: 14px; background: #f6f1e4; border: none; color: #1c1f2a; box-shadow: 0 14px 34px rgba(0,0,0,0.45); overflow: hidden; }
      .${p}-chip.${p}-card2 i { position: absolute; left: 0; top: 0; bottom: 0; width: 9px; height: auto; border-radius: 0; }
      .${p}-chip.${p}-card2 small { display: block; margin-top: 4px; font-size: 17px; color: #8a8270; letter-spacing: 0.16em; font-weight: 500; }
      .${p}-colg { position: absolute; inset: -3px; border-radius: 26px; border: 3px solid; opacity: 0; }`,
    markup: (e, p, h) => {
      const cols = e.columns,
        n = cols.length;
      const L = e.x != null ? e.x : 130,
        top = e.y != null ? e.y : 470,
        W = e.w || 1660,
        H = e.h || 440,
        gap = 24;
      const cw = (W - gap * (n - 1)) / n;
      const pool = e.poolY != null ? e.poolY : 230;
      return (
        cols
          .map(
            (col, i) =>
              `<div class="${p}-col" data-c="${i}" style="left:${L + i * (cw + gap)}px;top:${top}px;width:${cw}px;height:${H}px"><div class="${p}-colh"><b class="bebas" style="color:${h.color(col.color, "#3ddc84")}">${h.esc(col.title)}</b><span class="mono">${h.esc(col.label || "")}</span></div><div class="${p}-colg" style="border-color:${h.color(col.color, "#3ddc84")};box-shadow:0 0 50px ${h.color(col.color, "#3ddc84")}"></div></div>`,
          )
          .join("") +
        e.chips
          .map(
            (ch, i) =>
              `<div class="${p}-chip${e.chipStyle === "card" ? ` ${p}-card2` : ""}" data-i="${i}" data-pool="${pool}"${e.chipStyle === "card" && e.chipW ? ` style="width:${e.chipW}px"` : ""}><i style="background:${h.color(ch.color, h.color((cols[ch.col] || {}).color, "#4f8cff"))}"></i>${h.esc(ch.text)}${ch.sub ? `<small class="mono">${h.esc(ch.sub)}</small>` : ""}</div>`,
          )
          .join("")
      );
    },
    setup: (node, e, c) => {
      const cols = e.columns,
        n = cols.length;
      const L = e.x != null ? e.x : 130,
        top = e.y != null ? e.y : 470,
        W = e.w || 1660,
        gap = 24;
      const cw = (W - gap * (n - 1)) / n;
      const pool = e.poolY != null ? e.poolY : 230;
      const colEls = Array.from(node.querySelectorAll(`[data-c]`));
      const chips = Array.from(node.querySelectorAll(`.${c.p}-chip`));
      // pool layout: rows centred across the frame, wrapped by measured width
      const widths = chips.map((ch) => ch.offsetWidth || 160);
      const poolPos = [];
      let row = [],
        rw = 0,
        y = pool;
      const flush = () => {
        let x = (1920 - rw + 16) / 2;
        row.forEach((i) => {
          poolPos[i] = [x, y];
          x += widths[i] + 16;
        });
        row = [];
        rw = 0;
        y += 66;
      };
      widths.forEach((w, i) => {
        if (rw + w + 16 > (e.poolW || 1660)) flush();
        row.push(i);
        rw += w + 16;
      });
      flush();
      // column slots, in the order chips are sorted
      const filled = cols.map(() => 0);
      const order = e.chips
        .map((ch, i) => ({
          i,
          t: c.T(ch.at, c.T(cols[ch.col] && cols[ch.col].at, null)),
        }))
        .filter((o) => o.t != null && e.chips[o.i].col != null)
        .sort((a, b) => a.t - b.t);
      const dest = [];
      order.forEach(({ i }) => {
        const ci = e.chips[i].col,
          k = filled[ci]++;
        dest[i] = [
          L + ci * (cw + gap) + 22,
          top + 92 + k * (e.chipStyle === "card" ? e.chipGap || 96 : 62),
        ];
      });
      const sortT = e.chips.map(
        (_, i) => (order.find((o) => o.i === i) || {}).t,
      );
      const colT = cols.map((col, i) => c.T(col.at, c.tIn + 0.4 + i * 0.12));
      const hiT = e.highlight ? c.T(e.highlight.at, null) : null;
      const glows = colEls.map((el) => el.querySelector(`.${c.p}-colg`));
      return (t) => {
        const hk = hiT != null ? c.tw(t, hiT, hiT + 0.4) : 0;
        colEls.forEach((el, i) => {
          const k = c.tw(t, colT[i], colT[i] + 0.5, c.E.outExpo);
          const lit = e.highlight && e.highlight.col === i;
          el.style.opacity = (
            k * (lit || !e.highlight ? 1 : 1 - 0.6 * hk)
          ).toFixed(3);
          if (glows[i]) glows[i].style.opacity = (lit ? hk : 0).toFixed(3);
          el.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px)`;
        });
        chips.forEach((ch, i) => {
          const a = c.tw(
            t,
            stagger(c, i, 0.05),
            stagger(c, i, 0.05) + 0.4,
            c.E.outExpo,
          );
          const st = sortT[i];
          const m = st != null ? c.tw(t, st, st + 0.6, c.E.io3) : 0;
          const [px, py] = poolPos[i] || [0, pool];
          const [dx, dy] = dest[i] || [px, py];
          const x = px + (dx - px) * m,
            yy = py + (dy - py) * m - Math.sin(Math.PI * m) * 60;
          // chips that never get a column fade out once sorting is done
          const gone =
            st == null && e.fadeUnsorted !== false && order.length
              ? c.tw(
                  t,
                  order[order.length - 1].t + 0.4,
                  order[order.length - 1].t + 1,
                )
              : 0;
          const dimC =
            e.highlight &&
            e.chips[i].col != null &&
            e.chips[i].col !== e.highlight.col
              ? 1 - 0.6 * hk
              : 1;
          ch.style.opacity = (a * (1 - 0.85 * gone) * dimC).toFixed(3);
          ch.style.transform = `translate(${x.toFixed(1)}px,${(yy + (1 - a) * -20).toFixed(1)}px)`;
        });
      };
    },
  };

  // An architecture diagram: boxes that appear on cue and links that draw between them.
  X.diagram = {
    absolute: true,
    css: (p) => `
      .${p}-dn { position: absolute; height: 64px; padding: 0 20px; border-radius: 8px; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 26px; white-space: nowrap; opacity: 0; }
      .${p}-dn small { display: block; font-size: 18px; opacity: 0.7; }
      .${p}-dsub { position: absolute; width: 260px; text-align: center; font-size: 24px; color: #9fdcf0; opacity: 0; }
      .${p}-dsvg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-dn > .${p}-dt { position: absolute; inset: -1px; border-radius: 8px; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); opacity: 0; }
      .${p}-dn > .${p}-dx { position: relative; display: flex; align-items: center; gap: 12px; }
      .${p}-dn > .${p}-dl { position: absolute; right: -15px; top: -17px; width: 34px; height: 34px; border-radius: 50%; background: #061430; border: 2px solid #ffc857; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-dfl { position: absolute; font-size: 20px; letter-spacing: 0.3em; color: #9beeff; white-space: nowrap; padding: 2px 14px; background: #061430; transform: translateX(-50%); opacity: 0; }`,
    markup: (e, p, h) => {
      const bp = e.style !== "dark";
      const lock = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path data-sh d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
      const box = frameBox(e);
      return (
        `<svg class="${p}-dsvg" width="1920" height="1080">${box ? `<rect data-frame x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="10" fill="none" stroke="rgba(155,238,255,0.55)" stroke-width="2" stroke-dasharray="10 9"/>` : ""}${(e.links || []).map((_, i) => `<path data-l="${i}" fill="none" stroke="${bp ? "rgba(34,211,238,0.75)" : "rgba(255,255,255,0.35)"}" stroke-width="3" stroke-linecap="round"/>`).join("")}</svg>` +
        (box && e.frame.label
          ? `<div class="${p}-dfl mono" style="left:${box.x + box.w / 2}px;top:${box.y + box.h - 14}px">${h.esc(e.frame.label)}</div>`
          : "") +
        e.nodes
          .map(
            (n, i) =>
              `<div class="${p}-dn ${n.display ? "bebas" : n.mono === false ? "" : "mono"}" data-n="${i}" style="left:${n.x}px;top:${n.y}px;${n.w ? `width:${n.w}px;` : ""}${n.h ? `height:${n.h}px;` : ""}${n.display ? `font-size:${n.size || 34}px;padding-top:4px;` : n.size ? `font-size:${n.size}px;` : ""}${bp ? `background:rgba(6,20,48,0.88);border:2px solid ${h.color(n.color, "#22d3ee")};color:#e8fbff;box-shadow:0 0 24px rgba(34,211,238,0.25)` : `background:#151a28;border:2px solid ${h.color(n.color, "#2f3650")};color:#f2f3f7`}"><i class="${p}-dt"></i><span class="${p}-dx"${n.icon && !n.text.trim() ? ` style="color:${h.color(n.color, bp ? "#22d3ee" : "#f2f3f7")}"` : ""}>${n.icon ? (n.text.trim() ? h.icon(n.icon, 28) : h.icon(n.icon, Math.round(Math.min(n.w || 64, n.h || 64) * 0.72), 1.5)) : ""}${n.text.trim() ? h.esc(n.text) : ""}</span>${e.locks ? `<b class="${p}-dl">${lock}</b>` : ""}</div>${n.sub ? `<div class="${p}-dsub serif" data-s="${i}" style="left:${n.x + (n.w || 200) / 2 - 130}px;top:${n.y + 74}px">${h.esc(n.sub)}</div>` : ""}`,
          )
          .join("")
      );
    },
    setup: (node, e, c) => {
      const nodes = Array.from(node.querySelectorAll(`[data-n]`));
      const subs = {};
      node.querySelectorAll(`[data-s]`).forEach((s) => (subs[s.dataset.s] = s));
      const byId = {};
      e.nodes.forEach((n, i) => (byId[n.id || n.text] = i));
      const nT = e.nodes.map((n, i) =>
        c.T(n.at, stagger(c, i, e.step != null ? e.step : 0.1)),
      );
      const paths = Array.from(node.querySelectorAll(`[data-l]`));
      const links = (e.links || []).map((l, i) => {
        const a = byId[l.from],
          b = byId[l.to];
        if (a == null || b == null)
          throw new Error(
            `COMPOSE diagram: link ${i} names a missing box (${l.from} -> ${l.to})`,
          );
        const A = nodes[a],
          B = nodes[b];
        const aw = A.offsetWidth || e.nodes[a].w || 200,
          bw = B.offsetWidth || e.nodes[b].w || 200;
        const ah = A.offsetHeight || e.nodes[a].h || 64,
          bh = B.offsetHeight || e.nodes[b].h || 64;
        const ax = e.nodes[a].x + aw / 2,
          ay = e.nodes[a].y + ah + (e.nodes[a].sub ? 48 : 0),
          bx = e.nodes[b].x + bw / 2,
          by = e.nodes[b].y;
        // side by side only when the two boxes share a row; otherwise a curve from bottom to top
        const flat = by < ay - 4 && e.nodes[b].y + bh > e.nodes[a].y + 4;
        const left = e.nodes[b].x < e.nodes[a].x;
        const d = flat
          ? `M${left ? e.nodes[a].x : e.nodes[a].x + aw} ${e.nodes[a].y + ah / 2} L${left ? e.nodes[b].x + bw : e.nodes[b].x} ${e.nodes[b].y + bh / 2}`
          : `M${ax} ${ay} C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`;
        paths[i].setAttribute("d", d);
        const len = paths[i].getTotalLength ? paths[i].getTotalLength() : 400;
        paths[i].setAttribute("stroke-dasharray", `${len}`);
        return { len, t: c.T(l.at, Math.max(nT[a], nT[b]) + 0.3) };
      });
      // frame, padlocks that snap on, then open one by one into the gradient
      const frame = node.querySelector("[data-frame]");
      const flab = node.querySelector(`.${c.p}-dfl`);
      let fLen = 0;
      if (frame) {
        fLen = frame.getTotalLength ? frame.getTotalLength() : 4000;
        frame.style.strokeDasharray = `${fLen}`;
      }
      const fT = e.frame ? c.T(e.frame.at, Math.max(...nT) + 0.4) : 0;
      const L = e.locks || null;
      const lockT = L ? c.T(L.at, Math.max(...nT) + 0.5) : 0;
      const openT = L && L.open != null ? c.T(L.open, null) : null;
      const step = L ? (L.step != null ? L.step : 0.085) : 0;
      const locks = nodes.map((n) => n.querySelector(`.${c.p}-dl`));
      // a box with its own `open` opens on that beat; with no diagram-wide `open` the rest stay locked
      const nOpen = e.nodes.map((n) =>
        n.open != null ? c.T(n.open, null) : null,
      );
      const tints = nodes.map((n) => n.querySelector(`.${c.p}-dt`));
      return (t) => {
        if (frame) {
          const k = c.tw(t, fT, fT + 1.2, c.E.io3);
          frame.style.strokeDashoffset = (fLen * (1 - k)).toFixed(1);
          if (k >= 1) frame.style.strokeDasharray = "10 9";
          else frame.style.strokeDasharray = `${fLen}`;
          if (flab) flab.style.opacity = c.tw(t, fT + 0.8, fT + 1.2).toFixed(3);
        }
        if (L)
          nodes.forEach((n, i) => {
            const on = c.tw(
              t,
              lockT + i * 0.04,
              lockT + i * 0.04 + 0.25,
              c.E.outBack,
            );
            const o0 =
              nOpen[i] != null
                ? nOpen[i]
                : openT != null
                  ? openT + i * step
                  : null;
            const op = o0 != null ? c.tw(t, o0, o0 + 0.35, c.E.out3) : 0;
            if (locks[i]) {
              locks[i].style.opacity = (Math.min(1, on) * (1 - op)).toFixed(3);
              locks[i].style.transform =
                `scale(${(1.6 - 0.6 * Math.min(1, on) + 0.4 * op).toFixed(3)}) rotate(${(op * 25).toFixed(1)}deg)`;
            }
            if (tints[i]) tints[i].style.opacity = op.toFixed(3);
          });
        nodes.forEach((n, i) => {
          const k = c.tw(t, nT[i], nT[i] + 0.45, c.E.outExpo);
          n.style.opacity = k.toFixed(3);
          n.style.transform = `translateY(${((1 - k) * 16).toFixed(1)}px) scale(${(0.92 + 0.08 * k).toFixed(3)})`;
          if (subs[i])
            subs[i].style.opacity = c
              .tw(t, nT[i] + 0.3, nT[i] + 0.8)
              .toFixed(3);
        });
        links.forEach((l, i) => {
          paths[i].setAttribute(
            "stroke-dashoffset",
            (l.len * (1 - c.tw(t, l.t, l.t + 0.6, c.E.out3))).toFixed(1),
          );
        });
      };
    },
  };

  // The box around every node of a diagram, padded, for its dashed frame.
  function frameBox(e) {
    if (!e.frame) return null;
    // an explicit rectangle wins: a frame meant to hold labels and notes as well as the boxes
    const f = e.frame;
    if (f.x != null && f.y != null && f.w != null && f.h != null)
      return { x: f.x, y: f.y, w: f.w, h: f.h };
    const pad = e.frame.pad != null ? e.frame.pad : 40;
    const xs = e.nodes.map((n) => n.x),
      ys = e.nodes.map((n) => n.y),
      xe = e.nodes.map((n) => n.x + (n.w || 200)),
      ye = e.nodes.map((n) => n.y + (n.h || 64));
    const x = Math.min(...xs) - pad,
      y = Math.min(...ys) - pad;
    return { x, y, w: Math.max(...xe) + pad - x, h: Math.max(...ye) + pad - y };
  }

  // A browser window with a simple landing page: logo, headline, line, email box and button.
  X.browser = {
    enter: "rise",
    css: (p) => `
      .${p}-br { position: relative; border-radius: 20px; background: #0d1018; border: 1.5px solid #2a3042; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-brb { height: 50px; display: flex; align-items: center; gap: 9px; padding: 0 20px; border-bottom: 1px solid #222838; }
      .${p}-brb i { width: 13px; height: 13px; border-radius: 50%; }
      .${p}-url { margin-left: 18px; height: 30px; padding: 0 16px; border-radius: 15px; background: #161b28; font-size: 18px; color: #8a90a2; display: flex; align-items: center; }
      .${p}-pg { height: calc(100% - 50px); box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px 32px 36px; }
      .${p}-lg { width: 96px; height: 96px; border-radius: 26px; display: flex; align-items: center; justify-content: center; color: #fff; }
      .${p}-h1 { margin-top: 28px; font-family: "Archivo Black", sans-serif; font-size: 76px; color: #f2f3f7; letter-spacing: -0.02em; }
      .${p}-h2 { margin-top: 10px; font-size: 34px; color: #c9ccd8; }
      .${p}-fm { margin-top: 44px; display: flex; gap: 16px; }
      .${p}-in { width: 340px; height: 64px; border-radius: 32px; background: #161b28; border: 1.5px solid #2f3650; font-size: 22px; color: #6b7186; display: flex; align-items: center; padding: 0 26px; }
      .${p}-bt { height: 64px; padding: 0 34px; border-radius: 32px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 24px; font-weight: 700; display: flex; align-items: center; white-space: nowrap; }`,
    markup: (e, p, h) =>
      `<div class="${p}-br" style="width:${e.w || 1200}px;height:${e.h || 640}px"><div class="${p}-brb"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="${p}-url code">${h.esc(e.url || "")}</span></div>
        <div class="${p}-pg"><div class="${p}-lg" style="background:${h.color(e.color, "linear-gradient(135deg, #ff9f43, #ff5c8a)")}">${h.icon(e.icon || "post", 56)}</div>
        <div class="${p}-h1">${h.esc(e.title || "")}</div>${e.text ? `<div class="${p}-h2">${h.esc(e.text)}</div>` : ""}
        ${e.button ? `<div class="${p}-fm">${e.input ? `<div class="${p}-in">${h.esc(e.input)}</div>` : ""}<div class="${p}-bt">${h.esc(e.button)}</div></div>` : ""}</div></div>`,
  };

  // Rows of name, explanation and tag: a stack, a feature list, a cost breakdown.
  X.list = {
    css: (p) => `
      .${p}-li { position: absolute; left: 0; height: 74px; border-radius: 12px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(255,255,255,0.08); display: flex; align-items: center; gap: 22px; padding: 0 24px; white-space: nowrap; opacity: 0; }
      .${p}-li > i { width: 8px; height: 40px; border-radius: 4px; flex: none; }
      .${p}-li b { font-size: 44px; font-weight: 400; padding-top: 4px; min-width: 300px; }
      .${p}-li span { font-size: 26px; color: #c9ccd8; }
      .${p}-li em { margin-left: auto; font-style: normal; font-size: 20px; }`,
    markup: (e, p, h) =>
      e.items
        .map(
          (it, i) =>
            `<div class="${p}-li" data-i="${i}" style="top:${i * (e.gap || 90)}px;width:${e.w || 1300}px"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b class="bebas">${h.esc(it.title)}</b>${it.text ? `<span>${h.esc(it.text)}</span>` : ""}${it.tag ? `<em class="mono" style="color:${h.color(it.color, "#4f8cff")}">${h.esc(it.tag)}</em>` : ""}</div>`,
        )
        .join(""),
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll(`[data-i]`));
      // a row never squeezes its tag against the edge: widen every row to the widest content
      const need = Math.max(
        ...rows.map((r) => {
          const w = r.style.width;
          r.style.width = "max-content";
          const m = r.offsetWidth;
          r.style.width = w;
          return m;
        }),
      );
      if (need > (e.w || 1300))
        rows.forEach((r) => (r.style.width = `${need + 8}px`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.2)),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, times[i], times[i] + 0.5, c.E.outExpo);
          row.style.opacity = k.toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -40).toFixed(1)}px)`;
        });
    },
  };

  // ---------- second batch ----------

  // The series app's logo (the kit's gradient tile with its mark).
  X.logo = {
    enter: "pop",
    markup: (e) => (window.GLIMPSE ? window.GLIMPSE.logo(e.size || 120) : ""),
  };

  // A semicircle gauge: a red-to-green arc fills and the needle swings to the value.
  X.gauge = {
    css: (p) =>
      `.${p}-gval { position: absolute; font-size: 56px; color: #f2f3f7; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const pt = (a, rad) => [
        cx + rad * Math.cos(Math.PI * (1 + a)),
        cy + rad * Math.sin(Math.PI * (1 + a)),
      ];
      const arc = (rad) => {
        const [x0, y0] = pt(0, rad),
          [x1, y1] = pt(1, rad);
        return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rad} ${rad} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      };
      const ticks = Array.from({ length: 21 }, (_, k) => {
        const a = Math.PI * (1 + k / 20),
          r0 = R - 50,
          r1 = R - (k % 5 ? 64 : 78);
        return `<line x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy + r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy + r1 * Math.sin(a)).toFixed(1)}" stroke="#4a5068" stroke-width="${k % 5 ? 2 : 4}"/>`;
      }).join("");
      const id = `${p}-gg${e.__i}`;
      return `<svg width="${2 * cx}" height="${cy + 90}" style="overflow:visible"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#ff4d5e"/><stop offset="0.5" stop-color="#ffc857"/><stop offset="1" stop-color="#3ddc84"/></linearGradient></defs>
        <path d="${arc(R)}" fill="none" stroke="#1e2232" stroke-width="54" stroke-linecap="round"/>
        <path data-fill d="${arc(R)}" fill="none" stroke="url(#${id})" stroke-width="54" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
        ${ticks}
        <text x="${cx - R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.from || "NOISE")}</text>
        <text x="${cx + R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.to || "PROOF")}</text>
        <g data-needle transform="translate(${cx} ${cy}) rotate(-90)"><path d="M-10 0 L0 -${R - 80} L10 0 Z" fill="#f2f3f7"/><circle r="22" fill="#f2f3f7"/><circle r="9" fill="#1e2232"/></g></svg>
        ${
          e.showValue === false
            ? ""
            : (() => {
                // the value sits just outside the arc, where the needle lands
                const a = Math.PI * (1 + e.value / 100),
                  vr = R + 80;
                return `<div class="${p}-gval bebas" data-v style="left:${(cx + vr * Math.cos(a)).toFixed(0)}px;top:${(cy + vr * Math.sin(a)).toFixed(0)}px;transform:translate(-50%,-50%)">0%</div>`;
              })()
        }`;
    },
    setup: (node, e, c) => {
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const fill = node.querySelector("[data-fill]"),
        needle = node.querySelector("[data-needle]"),
        val = node.querySelector("[data-v]");
      const until = c.T(e.until, c.tIn + 1.6);
      return (t) => {
        const k =
          c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3) *
          (e.value / 100);
        // a small settle wobble once it lands
        const after = Math.max(0, t - until);
        const wob =
          t > until ? Math.sin(after * 9) * Math.exp(-after * 4) * 0.02 : 0;
        fill.setAttribute("stroke-dashoffset", (100 - 100 * k).toFixed(2));
        needle.setAttribute(
          "transform",
          `translate(${cx} ${cy}) rotate(${(-90 + 180 * (k + wob)).toFixed(2)})`,
        );
        if (val) val.textContent = `${Math.round(100 * k)}%`;
      };
    },
  };

  // A grid of cartoon avatars (interviewees, users, a crowd), popping in one by one.
  const SKIN = [
    "#f1c27d",
    "#c68642",
    "#8d5524",
    "#e0ac69",
    "#ffdbac",
    "#a0674b",
  ];
  const HAIR = ["#2b1d14", "#5a3a1e", "#111", "#7a4a26", "#d9a441", "#3b2a20"];
  const SHIRT = [
    "#4f8cff",
    "#ff5c8a",
    "#3ddc84",
    "#a78bff",
    "#ff9f43",
    "#22d3ee",
    "#ffc857",
  ];
  const avatar = (p, i, mood, px) => {
    const sk = SKIN[i % 6],
      hr = HAIR[(i * 5 + 1) % 6],
      sh = SHIRT[(i * 3) % 7];
    const mouth =
      mood === "smile"
        ? `<path d="M41 58 Q50 67 59 58" fill="none" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`
        : mood === "sad"
          ? `<path d="M41 63 Q50 55 59 63" fill="none" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`
          : `<path d="M43 61 L57 61" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`;
    const brow =
      mood === "smile"
        ? ""
        : `<path d="M36 40 L45 41 M55 41 L64 40" stroke="#3a2010" stroke-width="2.5" stroke-linecap="round"/>`;
    const cp = `${p}-av${i}${mood}${px}`;
    return `<svg width="${px}" height="${px}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#1d2234"/><clipPath id="${cp}"><circle cx="50" cy="50" r="49"/></clipPath><g clip-path="url(#${cp})">
      <path d="M14 104 C14 78 30 70 50 70 C70 70 86 78 86 104 Z" fill="${sh}"/><circle cx="50" cy="47" r="21" fill="${sk}"/><path d="M28 44 C28 24 72 24 72 44 C66 34 40 32 28 44 Z" fill="${hr}"/>
      <circle cx="42" cy="48" r="2.6" fill="#2a1a10"/><circle cx="58" cy="48" r="2.6" fill="#2a1a10"/>${brow}${mouth}</g></svg>`;
  };
  X.people = {
    markup: (e, p) => {
      const cols = e.cols || 5,
        px = e.size || 108,
        gap = e.gap != null ? e.gap : 20;
      return Array.from({ length: e.count || 20 }, (_, i) => {
        const mood =
          (e.moods && e.moods[i % e.moods.length]) ||
          e.mood ||
          (i % 3 ? "neutral" : "smile");
        return `<div data-i="${i}" style="position:absolute;left:${(i % cols) * (px + gap)}px;top:${Math.floor(i / cols) * (px + gap)}px;opacity:0">${avatar(p, i + (e.seed || 6), mood, px)}</div>`;
      }).join("");
    },
    setup: (node, e, c) => {
      const items = Array.from(node.querySelectorAll(`[data-i]`));
      return (t) =>
        items.forEach((el, i) => {
          const s = stagger(c, i, e.step != null ? e.step : 0.05);
          const k = c.tw(t, s, s + 0.4, c.E.outBack);
          el.style.opacity = c.tw(t, s, s + 0.2).toFixed(3);
          el.style.transform = `scale(${(0.4 + 0.6 * k).toFixed(3)})`;
        });
    },
  };

  // Hand-written sticky notes, slapped on one after another.
  const NOTE_COLORS = ["#ffe58a", "#ffd0a8", "#c9f2a8", "#ffc2d6", "#c8dcff"];
  X.notes = {
    css: (p) => `
      .${p}-stk { position: absolute; width: 150px; min-height: 96px; border-radius: 4px; padding: 8px 10px; font-size: 30px; line-height: 0.95; color: #2a2210; display: flex; align-items: center; justify-content: center; text-align: center; box-shadow: 0 10px 18px rgba(0,0,0,0.45); opacity: 0; }`,
    markup: (e, p, h) =>
      e.items
        .map(
          (n, i) =>
            `<div class="${p}-stk hand" data-i="${i}" style="left:${n.x}px;top:${n.y}px;background:${h.color(n.color, NOTE_COLORS[i % 5])}">${h.esc(n.text)}</div>`,
        )
        .join(""),
    setup: (node, e, c) => {
      const els = Array.from(node.querySelectorAll(`[data-i]`));
      const rot = e.items.map((n) =>
        n.rotate != null ? n.rotate : (c.r() - 0.5) * 12,
      );
      const times = e.items.map((n, i) =>
        c.T(n.at, stagger(c, i, e.step != null ? e.step : 0.15)),
      );
      return (t) =>
        els.forEach((el, i) => {
          const k = c.tw(t, times[i], times[i] + 0.3, c.E.outBack);
          el.style.opacity = c.tw(t, times[i], times[i] + 0.12).toFixed(3);
          el.style.transform = `translateY(${((1 - k) * -40).toFixed(1)}px) rotate(${rot[i].toFixed(2)}deg) scale(${(1.25 - 0.25 * k).toFixed(3)})`;
        });
    },
  };

  // A line chart that draws itself, with a glowing head, axis labels and an optional area fill.
  X["line-chart"] = {
    css: (p) => `
      .${p}-lct { font-size: 26px; white-space: nowrap; }
      .${p}-lcx { position: absolute; font-size: 20px; color: #8a90a2; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 900,
        H = e.h || 360,
        v = e.values,
        max = e.max || Math.max(...v),
        min = e.min != null ? e.min : 0;
      const pts = v.map((y, i) => [
        (i / (v.length - 1)) * W,
        60 + H - ((y - min) / (max - min || 1)) * H,
      ]);
      const d = pts
        .map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`)
        .join(" ");
      const col = h.color(e.color, "#ff9f43");
      return `${e.title ? `<div class="${p}-lct mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <svg width="${W}" height="${H + 80}" style="position:absolute;left:0;top:0;overflow:visible">
          <defs><linearGradient id="${p}-lg${e.__i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
          <clipPath id="${p}-lc${e.__i}"><rect data-clip x="0" y="0" width="0" height="${H + 80}"/></clipPath></defs>
          <line x1="0" y1="${60 + H}" x2="${W}" y2="${60 + H}" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
          ${e.area === false ? "" : `<path d="${d} L${W} ${60 + H} L0 ${60 + H} Z" fill="url(#${p}-lg${e.__i})" clip-path="url(#${p}-lc${e.__i})"/>`}
          <path data-line d="${d}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 10px ${col})"/>
          <circle data-head r="9" fill="#fff" stroke="${col}" stroke-width="4"/></svg>
        ${(e.labels || []).map((l, i, a) => `<div class="${p}-lcx mono" style="left:${(i / Math.max(1, a.length - 1)) * W}px;top:${H + 76}px">${h.esc(l)}</div>`).join("")}`;
    },
    setup: (node, e, c) => {
      const line = node.querySelector("[data-line]"),
        head = node.querySelector("[data-head]"),
        clip = node.querySelector("[data-clip]");
      const len = line.getTotalLength ? line.getTotalLength() : 1000;
      line.setAttribute("stroke-dasharray", `${len}`);
      const until = c.T(e.until, c.tIn + 2.4);
      return (t) => {
        const k = c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3);
        line.setAttribute("stroke-dashoffset", (len * (1 - k)).toFixed(1));
        const q = line.getPointAtLength
          ? line.getPointAtLength(len * k)
          : { x: 0, y: 0 };
        head.setAttribute("cx", q.x.toFixed(1));
        head.setAttribute("cy", q.y.toFixed(1));
        head.style.opacity = k > 0 ? "1" : "0";
        if (clip) clip.setAttribute("width", q.x.toFixed(1));
      };
    },
  };

  // A matrix of dots that fills up: "11,195 signed up on day one".
  X.dots = {
    markup: (e) => {
      const cols = e.cols || 30,
        n = e.count || 300,
        s = e.size || 10,
        g = e.gap != null ? e.gap : 6;
      return `<svg width="${cols * (s + g)}" height="${Math.ceil(n / cols) * (s + g)}" style="overflow:visible">${Array.from({ length: n }, (_, i) => `<rect data-i="${i}" x="${(i % cols) * (s + g)}" y="${Math.floor(i / cols) * (s + g)}" width="${s}" height="${s}" rx="${s / 4}" fill="#2a3042"/>`).join("")}</svg>`;
    },
    setup: (node, e, c) => {
      const dots = Array.from(node.querySelectorAll(`[data-i]`));
      const on = c.color(e.color, "#ff5c8a");
      const fill = e.fill != null ? e.fill : 1;
      const until = c.T(e.until, c.tIn + 2);
      return (t) => {
        const lit = Math.floor(
          dots.length * fill * c.tw(t, c.tIn + 0.2, until, c.E.io3),
        );
        dots.forEach((d, i) =>
          d.setAttribute("fill", i < lit ? on : "#2a3042"),
        );
      };
    },
  };

  // A time axis whose marker moves to each stop on cue: OCT 2010 -> DEC 2010 -> APR 2011.
  X.timeline = {
    css: (p) => `
      .${p}-tlx { position: absolute; top: 26px; font-size: 22px; color: #8a90a2; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 1200,
        col = h.color(e.color, "#ff5c8a");
      return `<div style="position:absolute;left:0;top:0;width:${W}px;height:3px;background:#2a3042"></div>
        <div data-fill style="position:absolute;left:0;top:0;width:${W}px;height:3px;background:${col};transform-origin:0 50%;transform:scaleX(0)"></div>
        ${e.stops.map((s, i) => `<div style="position:absolute;left:${(s.pos != null ? s.pos : i / Math.max(1, e.stops.length - 1)) * W - 5}px;top:-4px;width:10px;height:10px;border-radius:50%;background:#2a3042"></div><div class="${p}-tlx mono" data-s="${i}" style="left:${(s.pos != null ? s.pos : i / Math.max(1, e.stops.length - 1)) * W}px">${h.esc(s.label)}</div>`).join("")}
        <div data-dot style="position:absolute;left:-9px;top:-8px;width:18px;height:18px;border-radius:50%;background:${col};box-shadow:0 0 18px ${col}"></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1200,
        n = e.stops.length;
      const pos = e.stops.map((s, i) =>
        s.pos != null ? s.pos : i / Math.max(1, n - 1),
      );
      const times = e.stops.map((s, i) => c.T(s.at, c.tIn + 0.3 + i * 0.8));
      const fill = node.querySelector("[data-fill]"),
        dot = node.querySelector("[data-dot]"),
        labs = Array.from(node.querySelectorAll("[data-s]"));
      return (t) => {
        let x = pos[0];
        for (let i = 1; i < n; i++)
          x +=
            (pos[i] - pos[i - 1]) * c.tw(t, times[i] - 0.5, times[i], c.E.io3);
        fill.style.transform = `scaleX(${x.toFixed(4)})`;
        dot.style.transform = `translateX(${(x * W).toFixed(1)}px)`;
        labs.forEach(
          (l, i) =>
            (l.style.color = t >= times[i] - 0.1 ? "#f2f3f7" : "#8a90a2"),
        );
      };
    },
  };

  // A printed receipt: a kicker, a headline, line items and a total, fed out of a printer slot.
  X.receipt = {
    enter: "fade",
    css: (p) => `
      .${p}-rc { position: relative; padding: 28px 34px 40px; background: #f4f1ea; color: #1a1c24; box-shadow: 0 30px 70px rgba(0,0,0,0.55);
        -webkit-mask-image: linear-gradient(#000, #000), conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0); -webkit-mask-size: 100% calc(100% - 14px), 28px 14px; -webkit-mask-position: top, bottom; -webkit-mask-repeat: no-repeat, repeat-x; }
      .${p}-rck { text-align: center; font-size: 22px; letter-spacing: 0.16em; color: #6d6a62; }
      .${p}-ru { text-align: center; font-size: 76px; margin-top: 14px; }
      .${p}-rl { display: flex; justify-content: space-between; font-size: 26px; margin-top: 14px; white-space: nowrap; }
      .${p}-rt { display: flex; justify-content: space-between; margin-top: 22px; padding-top: 16px; border-top: 2px dashed #9a958a; font-size: 50px; }`,
    markup: (e, p, h) =>
      `<div class="${p}-rc" style="width:${e.w || 460}px">${e.kicker ? `<div class="${p}-rck mono">${h.esc(e.kicker)}</div>` : ""}${e.title ? `<div class="${p}-ru bebas">${h.esc(e.title)}</div>` : ""}
        ${(e.items || []).map((it) => `<div class="${p}-rl code"><span>${h.esc(it.label)}</span><span>${h.esc(it.value)}</span></div>`).join("")}
        ${e.total ? `<div class="${p}-rt bebas"><span>${h.esc(e.total.label)}</span><span style="color:${h.color(e.total.color, "#d62436")}">${h.esc(e.total.value)}</span></div>` : ""}</div>`,
    setup: (node, e, c) => {
      const paper = node.firstElementChild;
      return (t) => {
        const k = c.tw(t, c.tIn, c.tIn + (e.printDur || 1.6), c.E.out2);
        paper.style.clipPath = `inset(0 0 ${((1 - k) * 100).toFixed(2)}% 0)`;
        paper.style.transform = `translateY(${((1 - k) * -60).toFixed(1)}px)`;
      };
    },
  };

  // A user-story ticket on lined paper; its lines type out on cue.
  X.ticket = {
    enter: "pop",
    css: (p) => `
      .${p}-tk { position: relative; border-radius: 18px; background: #f6f1e4; box-shadow: 0 40px 90px rgba(0,0,0,0.55); overflow: hidden; }
      .${p}-tk .${p}-tm { position: absolute; left: 96px; top: 0; bottom: 0; width: 2px; background: rgba(255,77,94,0.55); }
      .${p}-tk .${p}-tg { position: absolute; right: 26px; top: 16px; font-size: 22px; letter-spacing: 0.2em; color: #9a8f74; }
      .${p}-tk .${p}-tr { position: absolute; left: 122px; font-size: 46px; font-weight: 600; color: #1c1f2a; white-space: nowrap; line-height: 1; }
      .${p}-tk .${p}-tr u { text-decoration: none; color: #a39d8c; }`,
    markup: (e, p, h) => {
      const W = e.w || 1130,
        gap = e.gap || 84,
        H = e.h || 80 + gap * e.lines.length;
      return `<div class="${p}-tk" style="width:${W}px;height:${H}px;background-image:repeating-linear-gradient(0deg, transparent 0, transparent ${gap - 2}px, rgba(79,140,255,0.22) ${gap - 2}px, rgba(79,140,255,0.22) ${gap}px)">
        <div class="${p}-tm"></div>${e.tag ? `<div class="${p}-tg mono">${h.esc(e.tag)}</div>` : ""}
        ${e.lines.map((l, i) => `<div class="${p}-tr" data-i="${i}" style="top:${54 + i * gap}px">${l.pre ? `<u>${h.esc(l.pre)} </u>` : ""}<span></span></div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll("[data-i] span"));
      const times = e.lines.map((l, i) => c.T(l.at, c.tIn + 0.4 + i * 1.2));
      return (t) =>
        rows.forEach((s, i) => {
          const text = e.lines[i].text;
          const n = Math.round(
            text.length *
              c.tw(
                t,
                times[i],
                times[i] + Math.max(0.4, text.length * 0.035),
                c.E.lin,
              ),
          );
          s.textContent = text.slice(0, n);
        });
    },
  };

  // A checklist whose boxes tick on cue.
  X.checklist = {
    css: (p) => `
      .${p}-ckh { font-size: 24px; letter-spacing: 0.3em; margin-bottom: 14px; white-space: nowrap; }
      .${p}-ck { height: 60px; border-radius: 14px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(47,209,197,0.25); display: flex; align-items: center; gap: 20px; padding: 0 22px; font-size: 32px; white-space: nowrap; margin-top: 12px; opacity: 0; color: #e6e8f0; }
      .${p}-ckb { width: 36px; height: 36px; border-radius: 9px; border: 2.5px solid #5b6275; flex: none; position: relative; }
      .${p}-ckb svg { position: absolute; left: -2px; top: -4px; width: 38px; height: 38px; overflow: visible; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#2fd1c5");
      return `<div style="width:${e.w || 1130}px">${e.title ? `<div class="${p}-ckh mono" style="color:${col}">${h.esc(e.title)}</div>` : ""}
        ${e.items.map((it, i) => `<div class="${p}-ck" data-i="${i}"><div class="${p}-ckb"><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="${col}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="26" stroke-dashoffset="26"/></svg></div>${h.esc(it.text)}</div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll("[data-i]"));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.5)),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, times[i] - 0.3, times[i] + 0.2, c.E.outExpo);
          row.style.opacity = k.toFixed(3);
          row.style.transform = `translateY(${((1 - k) * 20).toFixed(1)}px)`;
          row
            .querySelector("path")
            .setAttribute(
              "stroke-dashoffset",
              (
                26 *
                (1 - c.tw(t, times[i] + 0.2, times[i] + 0.5, c.E.out3))
              ).toFixed(1),
            );
        });
    },
  };

  // A pill, a round badge ("VS") or a gradient call-to-action button.
  X.badge = {
    enter: "pop",
    css: (p) => `
      .${p}-bd { display: inline-flex; align-items: center; justify-content: center; gap: 12px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#ffc857");
      const size = e.size || 24;
      const blank = !String(e.text).trim();
      const tint = e.style === "circle" && e.color;
      const style =
        e.style === "circle"
          ? `box-sizing:border-box;width:${size * 4}px;height:${size * 4}px;border-radius:50%;background:${tint ? `color-mix(in srgb, ${col} 16%, #0e0c18)` : "#0e0c18"};border:2px solid ${tint ? `color-mix(in srgb, ${col} 70%, transparent)` : "rgba(255,255,255,0.25)"};font-size:${size * 2}px;font-family:'Bebas Neue',sans-serif;padding-top:${blank ? 0 : 6}px;color:${tint ? col : "#f2f3f7"}`
          : e.style === "cta"
            ? `height:${size * 2.7}px;padding:0 ${size * 1.2}px;border-radius:${size * 1.35}px;background:linear-gradient(90deg, #c2410c, #be185d 55%, #6d28d9);color:#fff;font-size:${size * 1.25}px;font-weight:700;box-shadow:0 0 40px rgba(190,24,93,0.45)`
            : `height:${size * 2.1}px;padding:0 ${size * 0.9}px;border-radius:${size * 1.05}px;background:color-mix(in srgb, ${col} 14%, transparent);border:2px solid color-mix(in srgb, ${col} 70%, transparent);color:${col};font-size:${size}px;letter-spacing:0.14em`;
      return `<div class="${p}-bd ${e.font === "sans" ? "" : e.style === "pill" || !e.style ? "mono" : ""}" style="${style}">${e.dot ? `<i style="width:10px;height:10px;border-radius:50%;background:${col};box-shadow:0 0 12px ${col}"></i>` : ""}${e.icon ? h.icon(e.icon, e.style === "circle" && blank ? size * 2 : size * 1.2) : ""}${blank && e.icon ? "" : h.esc(e.text)}</div>`;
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
          }).replace('class="nt', 'style="position:relative" class="nt')
        : "",
  };
  X["app-phone"] = {
    enter: "rise",
    markup: (e, p) =>
      window.GLIMPSE
        ? `<div style="transform:scale(${e.scale || 1});transform-origin:0 0">${window.GLIMPSE.phone(e.screen || "feed", { id: `${p}ph${e.__i}`, seed: e.seed, likes: e.likes, live: e.live, glitch: e.glitch, btn: e.button })}</div>`
        : "",
  };
  X.iceberg = {
    css: (p) => `.${p}-ice text { opacity: 0; }`,
    markup: (e, p) => {
      if (!window.ICE) return "";
      const keep = window.ICE.LABELS;
      if (e.labels)
        window.ICE.LABELS = e.labels
          .concat(keep.slice(e.labels.length))
          .slice(0, 5);
      const html = window.ICE.html(`${p}i${e.__i}`);
      window.ICE.LABELS = keep;
      return `<div class="${p}-ice" style="width:${e.w || 1100}px;height:${((e.w || 1100) * 1320) / 1600}px">${html}</div>`;
    },
    setup: (node, e, c) => {
      const q = `${c.p}i${e.__i}`;
      const labs = Array.from(node.querySelectorAll(`.${q}-lab`));
      const nodes = Array.from(node.querySelectorAll(`.${q}-node`));
      const sweep = node.querySelector(`#${q}-sweep`);
      const n = (e.labels || window.ICE.LABELS).length;
      const times = labs.map((_, i) =>
        c.T(e.reveal && e.reveal[i], c.tIn + 0.8 + i * 0.6),
      );
      return (t) => {
        labs.forEach((l, i) => {
          const k = i < n ? c.tw(t, times[i], times[i] + 0.4) : 0;
          l.style.opacity = k.toFixed(3);
          const tx = l.querySelector("text");
          if (tx) tx.style.opacity = k.toFixed(3);
          if (nodes[i]) nodes[i].style.opacity = (0.3 + 0.7 * k).toFixed(3);
        });
        if (sweep)
          sweep.setAttribute("y", (1300 - ((t * 260) % 1700)).toFixed(0));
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

  // ---------- backdrops ----------
  const TINTS = {
    navy: ["#171c36", "#0c0f1d"],
    blue: ["#16203a", "#0a0e1a"],
    violet: ["#1d1830", "#0c0c18"],
    warm: ["#2b1c12", "#150d08"],
    green: ["#10261f", "#08130f"],
    rose: ["#2a1420", "#120a10"],
    ink: ["#14161f", "#0a0b10"],
  };
  const glows = (p, list) =>
    (list || [])
      .map(
        (g) =>
          `<div class="${p}-glw" style="left:${g.x}px;top:${g.y}px;width:${g.w || 900}px;height:${g.h || 700}px;background:${COLOR(g.color, "#4f8cff")};opacity:${g.opacity != null ? g.opacity : 0.14}"></div>`,
      )
      .join("");
  let COLOR = (c, f) => c || f;
  const glowCss = (p) =>
    `.${p}-glw { position: absolute; border-radius: 50%; filter: blur(120px); }`;
  window.COMPOSE_SETS = {
    /** A dark night backdrop with a tinted centre, optional grid, vertical lines and colour glows. */
    night: (p, o, color) => {
      COLOR = color;
      const [a, b] =
        TINTS[o.tint] ||
        (/^#/.test(o.tint || "") ? [o.tint, "#0a0b12"] : TINTS.navy);
      return {
        world: "",
        screen: "",
        under: `${o.grid ? `<div class="${p}-grd"></div>` : ""}${o.lines ? `<div class="${p}-lns"></div>` : ""}${glows(p, o.glows)}`,
        css: `
          .${p}-grd { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px); background-size: 60px 60px; -webkit-mask-image: radial-gradient(ellipse 70% 65% at 50% 50%, #000 30%, transparent 100%); }
          .${p}-lns { position: absolute; left: -100px; top: 0; width: 2120px; height: 1080px; background: repeating-linear-gradient(90deg, rgba(255,210,160,0.025) 0px, rgba(255,210,160,0.025) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 120px); }
          ${glowCss(p)}`,
        bg: `radial-gradient(ellipse 80% 75% at 50% 45%, ${a} 0%, ${b} 56%, #05060b 100%)`,
        ambience: false,
      };
    },
    /** A blueprint: deep blue with a cyan grid, for architecture diagrams. */
    blueprint: (p, o, color) => {
      COLOR = color;
      return {
        world: "",
        screen: "",
        under: `<div class="${p}-bpg"></div><div class="${p}-bpm"></div>${glows(p, o.glows)}`,
        css: `
          .${p}-bpg { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,211,238,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.10) 1px, transparent 1px); background-size: 48px 48px; }
          .${p}-bpm { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,211,238,0.16) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(34,211,238,0.16) 1.5px, transparent 1.5px); background-size: 240px 240px; }
          ${glowCss(p)}`,
        bg: "radial-gradient(ellipse 85% 75% at 50% 45%, #10305c 0%, #0a2147 42%, #061430 78%, #040c1f 100%)",
        ambience: false,
      };
    },
  };
})();
