/* COMPOSE: build and animate a scene from JSON, with no scene code.
   A scene is a backdrop (set), an optional camera, and elements. Every element is
   placed in 1920 x 1080 pixels and appears and leaves on a spoken line or word:
     anchor: { line: 3, word: "nobody", offset: -0.1 }   or   { t: 2.5 }   or   { end: -0.8 }
   COMPOSE(id, spec) renders into #<id>-root and registers window.__timelines[id].
   Pure function of time: everything is computed from t (seconds into the scene). */
(function () {
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const COLORS = {
    alarm: "#ff4d5e",
    money: "#3ddc84",
    cyan: "#22d3ee",
    sun: "#ff9f43",
    pink: "#ff5c8a",
    violet: "#a78bff",
    gold: "#ffc857",
    paper: "#f2f3f7",
    warm: "#ffcf9a",
  };
  // "gradient" is the series' orange-pink-violet: as text it is clipped type, elsewhere its pink.
  const color = (c, fallback) =>
    c === "gradient" ? "#ff5c8a" : COLORS[c] || c || fallback;
  const ink = (c, fallback) =>
    c === "gradient"
      ? "background:linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff);-webkit-background-clip:text;background-clip:text;color:transparent;padding:0.1em 0.04em 0.22em;margin:-0.1em -0.04em -0.22em;-webkit-box-decoration-break:clone;box-decoration-break:clone"
      : `color:${color(c, fallback)}`;

  // ---------- backdrops ----------
  const SETS = {
    desk: (p, o) => ({
      world: `
        <div class="${p}-table"></div><div class="${p}-plank"></div><div class="${p}-lamp"></div>
        ${
          o.cup === false
            ? ""
            : `<div class="${p}-cup" style="left:${o.cup && o.cup.x != null ? o.cup.x : 1490}px;top:${o.cup && o.cup.y != null ? o.cup.y : 760}px"></div>
        <div class="${p}-steams">${[0, 1, 2].map((i) => `<div class="${p}-steam" style="left:${(o.cup && o.cup.x != null ? o.cup.x : 1490) + 70 + i * 34}px;top:${(o.cup && o.cup.y != null ? o.cup.y : 760) - 140}px"></div>`).join("")}</div>`
        }
        ${o.pen === false ? "" : `<div class="${p}-pen" style="left:${o.pen && o.pen.x != null ? o.pen.x : 1130}px;top:${o.pen && o.pen.y != null ? o.pen.y : 280}px"><i></i></div>`}`,
      screen: `<div class="${p}-shade"></div><div class="${p}-motes"></div>`,
      css: `
        .${p}-table { position: absolute; left: -900px; top: -700px; width: 3720px; height: 2480px;
          background: repeating-linear-gradient(92deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0.22) 3px, rgba(0,0,0,0) 9px, rgba(255,190,120,0.025) 17px, rgba(0,0,0,0) 26px),
            repeating-linear-gradient(88deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0) 60px, rgba(255,200,140,0.03) 140px, rgba(0,0,0,0) 210px),
            linear-gradient(180deg, #1c120c, #160e09 50%, #120b07); }
        .${p}-plank { position: absolute; left: -900px; top: -700px; width: 3720px; height: 2480px;
          background: repeating-linear-gradient(0deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 318px, rgba(0,0,0,0.55) 320px, rgba(0,0,0,0) 324px); }
        .${p}-lamp { position: absolute; left: 20px; top: -300px; width: 1600px; height: 1600px; border-radius: 50%;
          background: radial-gradient(circle, rgba(255,186,110,0.42) 0%, rgba(255,150,70,0.16) 32%, rgba(255,120,40,0.0) 62%); }
        .${p}-shade { position: absolute; inset: 0; background: radial-gradient(ellipse 60% 62% at 43% 46%, rgba(0,0,0,0) 30%, rgba(3,2,6,0.82) 100%); }
        .${p}-cup { position: absolute; width: 250px; height: 250px; border-radius: 50%; background: radial-gradient(circle, #2a1608 0%, #3d200c 52%, #f2ebe0 54%, #e6dccb 66%, #cfc3ae 68%, rgba(0,0,0,0) 70%); box-shadow: 0 30px 50px rgba(0,0,0,0.6); }
        .${p}-steam { position: absolute; width: 90px; height: 220px; border-radius: 50%; background: radial-gradient(ellipse, rgba(255,240,220,0.16), rgba(255,240,220,0) 70%); filter: blur(14px); }
        .${p}-pen { position: absolute; width: 22px; height: 420px; border-radius: 11px; background: linear-gradient(90deg, #12151d, #3a4152 45%, #161a24); transform: rotate(14deg); box-shadow: 10px 16px 18px rgba(0,0,0,0.55); }
        .${p}-pen i { position: absolute; left: 5px; top: -26px; width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 28px solid #c9b48e; }
        .${p}-mote { position: absolute; left: 0; top: 0; width: 4px; height: 4px; border-radius: 50%; background: rgba(255,220,170,0.7); }`,
      bg: "#07050a",
      ambience: true,
    }),
    dark: () => ({
      world: "",
      screen: "",
      css: "",
      bg: "transparent",
      ambience: false,
    }),
  };

  // ---------- element markup ----------
  const MARKUP = {
    note: (
      e,
      p,
    ) => `<div class="${p}-note" style="width:${e.w || 520}px;height:${e.h || 520}px"><div class="${p}-paper"></div>${e.ring === false ? "" : `<div class="${p}-ring"></div>`}
        ${e.title ? `<div class="${p}-ink hand" style="top:26px;font-size:${e.titleSize || 64}px">${esc(e.title)}</div><svg class="${p}-ul" width="360" height="30" viewBox="0 0 360 30"><path d="M4 18 C80 8 180 26 352 12" fill="none" stroke="#23283a" stroke-width="5" stroke-linecap="round"/></svg>` : ""}
        ${(e.items || []).map((it, i) => `<div class="${p}-ink hand" data-item="${i}" style="top:${(e.itemTop || 132) + i * (e.itemGap || 120)}px;font-size:${e.itemSize || 50}px">${esc(it)}</div>`).join("")}
        ${(e.stamps || []).map((s, i) => `<div class="${p}-stamp bebas" data-stamp="${i}" style="top:${s.y != null ? s.y : (e.itemTop || 132) + (s.item != null ? s.item : i) * (e.itemGap || 120) + 8}px">${esc(s.text)}</div>`).join("")}
      </div>`,
    "icon-grid": (
      e,
      p,
    ) => `${e.label ? `<div class="${p}-glabel mono" style="left:${e.labelX != null ? e.labelX : 140}px;top:${e.labelY != null ? e.labelY : 132}px">${esc(e.label)}</div>` : ""}
      ${(e.items || []).map((it, i) => `<div class="${p}-gv" data-i="${i}" style="left:${it.x - 85}px;top:${it.y - 48}px"><div class="${p}-gi">${HELP.icon(it.icon || "post", 54, 1.6)}${e.cracked === false ? "" : `<svg class="${p}-crack" width="96" height="96" viewBox="0 0 96 96"><path d="" fill="none" stroke="rgba(10,10,14,0.85)" stroke-width="3"/><path d="" fill="none" stroke="rgba(200,200,210,0.35)" stroke-width="1" transform="translate(2,0)"/></svg>`}</div><div class="${p}-gn mono">${esc(it.name)}</div></div>`).join("")}`,
    code: (
      e,
      p,
    ) => `<div class="${p}-code" style="width:${e.w || 600}px;height:${e.h || 430}px">
        <div class="${p}-bar"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="${p}-fn code">${esc(e.file || "")}</span></div>
        <div class="${p}-lines code">${(e.lines || []).map((l, i) => `<div><span class="${p}-n">${i + 1}</span>${highlight(l)}</div>`).join("")}</div>
        ${e.status ? `<div class="${p}-ok mono"${e.status.color ? ` style="border-color:${color(e.status.color)};color:${color(e.status.color)};background:transparent"` : ""}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${color(e.status.color, "#3ddc84")}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>${esc(e.status.text)}</div>` : ""}
        <div class="${p}-dim"></div>${e.strike ? `<div class="${p}-strike"></div>` : ""}
      </div>`,
    counter: (e, p) =>
      `<div class="${p}-counter mono" style="border-color:${color(e.color, "#22d3ee")}">${esc(e.label || "")} <b>${esc(e.value != null ? e.value : "")}</b></div>`,
    aside: (
      e,
      p,
    ) => `<div class="${p}-aside" style="width:${e.w || 380}px"><div class="${p}-ak mono" style="color:${color(e.color, "#ffcf9a")}">${esc(e.kicker || "")}</div><div class="${p}-at serif">${esc(e.text || "").replace(/\n/g, "<br>")}</div></div>
      ${e.arrow ? `<svg class="${p}-arrow" style="left:${e.arrow.x}px;top:${e.arrow.y}px" width="200" height="80" viewBox="0 0 200 80"><path d="M6 40 C60 10 120 70 186 38" fill="none" stroke="${color(e.color, "#ffcf9a")}" stroke-width="4" stroke-linecap="round" stroke-dasharray="240" stroke-dashoffset="240"/><path d="M170 26 L188 38 L172 52" fill="none" stroke="${color(e.color, "#ffcf9a")}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ""}`,
    slam: (e, p) =>
      `<div class="${p}-slam bebas" style="font-size:${e.size || 118}px;${ink(e.color, "#ff5c6a")};border-color:${color(e.color, "#ff4d5e")};${e.w ? `width:${e.w}px;` : ""}">${esc(e.text)}</div>`,
    roadmap: (
      e,
      p,
    ) => `<div class="${p}-rhd mono" style="left:${e.x || 190}px;top:${(e.y || 712) - 48}px">${esc(e.title || "")}</div>
      <div class="${p}-rline" style="left:${(e.x || 190) + 130}px;top:${(e.y || 712) + 43}px;width:${((e.steps || []).length - 1) * (e.gap || 320)}px"></div>
      <div class="${p}-rfill" style="left:${(e.x || 190) + 130}px;top:${(e.y || 712) + 43}px;width:${((e.steps || []).length - 1) * (e.gap || 320)}px"></div>
      ${(e.steps || []).map((s, i) => `<div class="${p}-rn" data-i="${i}" style="left:${(e.x || 190) + i * (e.gap || 320)}px;top:${e.y || 712}px"><div class="${p}-rg"></div><div class="${p}-rx"><span class="${p}-rk mono">0${i + 1}</span><span class="${p}-rw bebas">${esc(s)}</span></div></div>`).join("")}`,
    text: (e, p) =>
      `<div class="${p}-text ${e.font === "serif" ? "serif" : e.font === "mono" ? "mono" : e.font === "hand" ? "hand" : e.font === "sans" ? "" : "bebas"}" style="font-size:${e.size || 72}px;${ink(e.color, "#f2f3f7")};${e.w ? `width:${e.w}px;` : ""}text-align:${e.align || "left"}${e.font === "sans" ? `;font-family:'DM Sans',sans-serif;font-weight:500;line-height:1.3` : ""}">${esc(e.text || "").replace(/\n/g, "<br>")}</div>`,
  };

  // Plain code colouring for any C-like or Python snippet: keywords, calls, strings, comments.
  function highlight(line) {
    const s = esc(line);
    if (/^\s*(\/\/|#)/.test(line)) return `<span class="c">${s}</span>`;
    // One pass, so a later rule never rewrites markup an earlier one added
    // (the keyword "class" inside <span class="s">, a keyword inside a string).
    return s.replace(
      /("|')(.*?)\1|\b(async|await|function|const|let|var|return|if|else|for|while|def|class|import|from|export|new|true|false|null)\b|\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\()/g,
      (m, q, str, kw, fn) =>
        q
          ? `<span class="s">${m}</span>`
          : kw
            ? `<span class="k">${kw}</span>`
            : `<span class="f">${fn}</span>`,
    );
  }

  const CSS = (p) => `
    .${p}-el { position: absolute; left: 0; top: 0; }
    .${p}-note { position: relative; filter: drop-shadow(0 26px 34px rgba(0,0,0,0.65)); }
    .${p}-paper { position: absolute; inset: 0; background:
        linear-gradient(90deg, rgba(0,0,0,0) 49.6%, rgba(120,100,70,0.16) 50%, rgba(255,255,255,0.35) 50.4%, rgba(0,0,0,0) 51%),
        linear-gradient(0deg, rgba(0,0,0,0) 49.6%, rgba(120,100,70,0.14) 50%, rgba(255,255,255,0.3) 50.4%, rgba(0,0,0,0) 51%),
        radial-gradient(ellipse 80% 80% at 40% 35%, #fbf7ee, #ece4d4 70%, #dfd5c2); }
    .${p}-ring { position: absolute; left: 380px; top: 360px; width: 170px; height: 170px; border-radius: 50%; border: 9px solid rgba(140,90,40,0.16); box-shadow: inset 0 0 12px rgba(140,90,40,0.12); }
    .${p}-ink { position: absolute; left: 44px; color: #23283a; white-space: nowrap; }
    .${p}-ul { position: absolute; left: 40px; top: 96px; }
    .${p}-stamp { position: absolute; left: 50%; padding: 6px 18px 2px; border: 5px solid #d62436; border-radius: 10px; color: #d62436; font-size: 44px; white-space: nowrap; letter-spacing: 0.06em; opacity: 0;
      background: rgba(248,236,226,0.94); box-shadow: 0 4px 14px rgba(120,20,30,0.25); -webkit-mask-image: repeating-linear-gradient(115deg, #000 0px, #000 7px, rgba(0,0,0,0.7) 8px, #000 10px); }
    .${p}-gv { position: absolute; width: 170px; height: 160px; display: flex; flex-direction: column; align-items: center; gap: 12px; opacity: 0; }
    .${p}-gi { position: relative; width: 96px; height: 96px; border-radius: 26px; background: linear-gradient(145deg, #5a5e6a, #343743); border: 2px solid #6d7282; display: flex; align-items: center; justify-content: center; color: #b4b9c6; box-shadow: 0 14px 30px rgba(0,0,0,0.6); }
    .${p}-crack { position: absolute; inset: 0; }
    .${p}-gn { font-size: 22px; color: #c4bab0; white-space: nowrap; letter-spacing: 0.12em; }
    .${p}-glabel { position: absolute; font-size: 24px; color: #a59a8e; opacity: 0; white-space: nowrap; }
    .${p}-code { position: relative; border-radius: 20px; background: rgba(13,16,24,0.94); border: 1.5px solid #2a3042; box-shadow: 0 40px 90px rgba(0,0,0,0.7); overflow: hidden; }
    .${p}-bar { height: 50px; display: flex; align-items: center; gap: 9px; padding: 0 20px; border-bottom: 1px solid #222838; }
    .${p}-bar i { width: 13px; height: 13px; border-radius: 50%; }
    .${p}-fn { margin-left: 16px; font-size: 22px; color: #8a90a2; }
    .${p}-lines { padding: 18px 24px; font-size: 22px; line-height: 36px; white-space: pre; color: #c9d1e6; }
    .${p}-lines .k { color: #c792ea; } .${p}-lines .f { color: #82aaff; } .${p}-lines .s { color: #c3e88d; } .${p}-lines .c { color: #5c6680; }
    .${p}-n { color: #4b536a; display: inline-block; width: 34px; }
    .${p}-ok { position: absolute; right: 22px; bottom: 20px; height: 54px; padding: 0 22px; border-radius: 27px; background: rgba(61,220,132,0.14); border: 2px solid #3ddc84; color: #8ff0b9; display: flex; align-items: center; gap: 12px; font-size: 24px; white-space: nowrap; }
    .${p}-dim { position: absolute; inset: 0; background: rgba(6,7,12,0); }
    .${p}-strike { position: absolute; left: 30px; top: 205px; width: 540px; height: 10px; border-radius: 5px; background: #ff4d5e; box-shadow: 0 0 24px rgba(255,77,94,0.8); transform-origin: 0 50%; transform: rotate(-14deg) scaleX(0); }
    .${p}-counter { height: 64px; padding: 0 26px; border-radius: 32px; background: rgba(13,16,24,0.88); border: 2px solid #22d3ee; display: flex; align-items: center; gap: 14px; color: #bfeff8; font-size: 22px; white-space: nowrap; }
    .${p}-counter b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 44px; color: #fff; padding-top: 4px; letter-spacing: 0.02em; }
    .${p}-ak { font-size: 24px; letter-spacing: 0.16em; white-space: nowrap; }
    .${p}-at { margin-top: 12px; font-size: 52px; color: #f2f3f7; line-height: 1.05; }
    .${p}-arrow { position: absolute; }
    .${p}-slam { padding: 10px 0 4px; text-align: center; border: 9px solid; border-radius: 18px; white-space: nowrap; background: rgba(20,6,10,0.85); box-shadow: 0 0 60px rgba(255,77,94,0.45); padding-left: 30px; padding-right: 30px; }
    .${p}-rhd { position: absolute; font-size: 24px; color: #ffcf9a; white-space: nowrap; }
    .${p}-rline { position: absolute; height: 4px; background: #262b3a; }
    .${p}-rfill { position: absolute; height: 4px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); transform-origin: 0 50%; transform: scaleX(0); box-shadow: 0 0 16px rgba(255,92,138,0.6); }
    .${p}-rn { position: absolute; width: 260px; height: 90px; border-radius: 45px; background: #121520; border: 2px solid #2a3042; display: flex; align-items: center; justify-content: center; }
    .${p}-rk { font-size: 22px; color: #8a90a2; }
    .${p}-rw { font-size: 46px; color: #8a90a2; padding-top: 5px; }
    .${p}-rg { position: absolute; inset: -2px; border-radius: 45px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); opacity: 0; box-shadow: 0 0 40px rgba(255,92,138,0.55); }
    .${p}-rx { position: relative; display: flex; align-items: center; gap: 14px; }
    .${p}-text { line-height: 1.05; }
    .${p}-blk { position: absolute; inset: 0; background: #000; }`;

  // Elements whose parts are laid out in frame pixels themselves sit at the origin.
  const ABSOLUTE = new Set(["roadmap", "icon-grid"]);
  // Element plug-ins from elements.js (loaded first).
  const XT = () => window.COMPOSE_ELEMENTS || {};
  const HELP = {
    esc,
    color,
    ink,
    icon: (k, px, sw) => {
      const extra = window.COMPOSE_ICONS && window.COMPOSE_ICONS[k];
      if (extra)
        return `<svg width="${px || 32}" height="${px || 32}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 1.8}" stroke-linecap="round" stroke-linejoin="round">${extra}</svg>`;
      return window.ICON
        ? ICON(k, px || 32, sw || 1.8) || ICON("post", px || 32, sw || 1.8)
        : "";
    },
  };
  const origin = (e) =>
    ABSOLUTE.has(e.type) || (XT()[e.type] && XT()[e.type].absolute)
      ? { x: 0, y: 0, rotate: 0 }
      : { x: e.x || 0, y: e.y || 0, rotate: e.rotate || 0 };

  window.COMPOSE = function (ID, spec) {
    const K = window.KIT,
      tw = K.tw,
      E = K.E;
    const { DUR, sc, at: lineAt, end: lineEnd } = K.scene(ID);
    const p = ID + "c";
    // The scene renders into its stage; HyperFrames keeps the stage id when it inlines the scene.
    const root =
      document.querySelector(`#${ID}-stage`) ||
      document.querySelector(`#${ID}-root`);
    if (!root) throw new Error(`COMPOSE ${ID}: no #${ID}-stage in the page`);
    const r = K.rng(spec.seed || 202);

    // anchor -> seconds into the scene
    const T = (a, fallback) => {
      if (a == null) return fallback;
      if (typeof a === "number") return a;
      const off = a.offset || 0;
      if (a.t != null) return a.t + off;
      if (a.end != null) return DUR + a.end + off;
      if (a.line != null && sc.lines[a.line]) {
        if (a.at === "end") return lineEnd(a.line) + off;
        if (!a.word) return lineAt(a.line) + off;
        const L = sc.lines[a.line].text,
          i = L.indexOf(a.word);
        return +(
          lineAt(a.line) +
          (sc.lines[a.line].words?.find((w) => w.text === a.word)
            ?.startSeconds ??
            (Math.max(0, i) / L.length) * (lineEnd(a.line) - lineAt(a.line))) +
          off
        ).toFixed(3);
      }
      return fallback;
    };

    const setType = spec.set && spec.set.type;
    const storySet = spec.director?.illustration && setType === "blueprint" &&
      !spec.set.then?.length && XT()["illustrated-title"]?.storySet;
    const set = (
      storySet ||
      SETS[setType] ||
      (window.COMPOSE_SETS || {})[setType] ||
      SETS.dark
    )(p, spec.set || {}, color);
    // set.then: more backdrops that fade in over the first on beats ([{ at, dur, type, ...that set's fields }]),
    // each stacked above the one before it (desk, dusk sea, desk again).
    const layers = ((spec.set && spec.set.then) || []).map((o) => ({
      o,
      at: T(o.at, 0),
      dur: o.dur || 1.2,
      s: (SETS[o.type] || (window.COMPOSE_SETS || {})[o.type] || SETS.dark)(
        p,
        o,
        color,
      ),
    }));
    const layerWorld = layers
      .map(
        (l, k) =>
          `<div data-layer="${k}" style="position:absolute;left:0;top:0;width:1920px;height:1080px;opacity:0"><div style="position:absolute;left:-1600px;top:-1100px;width:5120px;height:3280px;background:${l.s.bg && l.s.bg !== "transparent" ? l.s.bg : "#05060b"}"></div>${l.s.under || ""}${l.s.world}</div>`,
      )
      .join("");
    const screens = layers.length
      ? `<div data-bgs="0">${set.screen}</div>${layers.map((l, k) => `<div data-bgs="${k + 1}">${l.s.screen}</div>`).join("")}`
      : set.screen;
    const els = (spec.elements || []).map((e, i) => ({
      e,
      i,
      id: `${p}-e${i}`,
    }));
    const style = document.createElement("style");
    style.textContent =
      CSS(p) +
      Object.values(XT())
        .map((x) => (x.css ? x.css(p) : ""))
        .join("") +
      set.css +
      layers.map((l) => l.s.css).join("");
    document.head.appendChild(style);
    root.style.background = set.bg;
    const place = (x) => {
      // a per-element index for ids inside element markup (gradients, clip paths)
      x.e.__i = x.i;
      const g = origin(x.e);
      return `<div class="${p}-el" id="${x.id}"${x.e.overlay || (x.e.overlay !== false && (x.e.type === "slam" || x.e.type === "highlight" || x.e.type === "confetti" || (x.e.type === "badge" && x.e.style !== "cta" && x.e.overlay))) ? " data-overlay" : ""} style="transform:translate(${g.x}px,${g.y}px) rotate(${g.rotate}deg)">${MARKUP[x.e.type] ? MARKUP[x.e.type](x.e, p) : XT()[x.e.type] ? XT()[x.e.type].markup(x.e, p, HELP) : ""}</div>`;
    };
    // an element type can ask to live in the world by default (a skit stands on the set's floor)
    const inWorld = (x) =>
      x.e.layer === "world" ||
      (x.e.layer == null && XT()[x.e.type] && XT()[x.e.type].layer === "world");
    root.innerHTML = `${set.under || ""}<div id="${p}-world" style="position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0">${spec.parallax ? '<div data-depth style="position:absolute;inset:0">' + set.world + layerWorld + "</div>" : set.world + layerWorld}${els
      .filter(inWorld)
      .map(place)
      .join("")}</div>
      ${screens}${els
        .filter((x) => !inWorld(x))
        .map(place)
        .join("")}<div class="${p}-blk" id="${p}-blk"></div>`;
    // A grid's label is a screen caption: it sits above the vignette even when
    // the tiles move with the camera.
    const shadeTop = root.querySelector(`#${p}-blk`);
    root.querySelectorAll(`#${p}-world .${p}-glabel`).forEach((label) => {
      label.dataset.owner = label.closest(`.${p}-el`).id;
      root.insertBefore(label, shadeTop);
    });

    // cracks on icon tiles (seeded, so the same every render)
    root.querySelectorAll(`.${p}-crack`).forEach((svg) => {
      let d = "M48 4",
        px = 48;
      for (let k = 1; k <= 5; k++) {
        px += (r() - 0.5) * 26;
        d += ` L${px.toFixed(0)} ${k * 18}`;
      }
      svg.querySelectorAll("path").forEach((path) => path.setAttribute("d", d));
    });

    // motes for sets with ambience
    const MO = set.ambience
      ? Array.from({ length: 34 }, () => ({
          x: 200 + r() * 1500,
          y: 140 + r() * 760,
          v: 6 + r() * 14,
          a: r() * 6.28,
          o: 0.15 + r() * 0.5,
          s: 0.6 + r() * 1.4,
        }))
      : [];
    const motesBox = root.querySelector(`.${p}-motes`);
    if (motesBox)
      motesBox.innerHTML = MO.map(
        (_, i) => `<div class="${p}-mote" id="${p}-m${i}"></div>`,
      ).join("");
    const motes = MO.map((_, i) => root.querySelector(`#${p}-m${i}`));
    const steams = Array.from(root.querySelectorAll(`.${p}-steam`));
    const lamp = root.querySelector(`.${p}-lamp`),
      shade = root.querySelector(`.${p}-shade`),
      cup = root.querySelector(`.${p}-cup`);
    const layerEls = Array.from(root.querySelectorAll("[data-layer]")),
      screenEls = Array.from(root.querySelectorAll("[data-bgs]"));
    const world = root.querySelector(`#${p}-world`),
      blk = root.querySelector(`#${p}-blk`);
    if (!world || !blk)
      throw new Error(
        `COMPOSE ${ID}: the scene markup did not mount (world ${!!world}, fade ${!!blk})`,
      );

    // camera keyframes: [{ at, zoom, focus: [x, y], dur }]; the first sets the start
    const cam = (spec.camera || []).map((k) => ({
      t: T(k.at, 0),
      zoom: k.zoom || 1,
      fx: (k.focus || [960, 540])[0],
      fy: (k.focus || [960, 540])[1],
      dur: k.dur || 1.2,
    }));
    const depth = spec.parallax ? root.querySelector("[data-depth]") : null;
    const camAnchor = spec.cameraAnchor || [960, 540];
    const shakes = [];
    // a backdrop that changes over time (a night sky turning to dawn) has its own update
    const setUpdate = set.setup ? set.setup(root, { T, tw, E, sceneStart: sc.start }) : null;

    // per-element animators
    // Fit the whole composition around the centre of the usable area. Apply
    // this after camera movement, so paths and labels share one coordinate space.
    const layout = spec.frame ? 1 : spec.contentScale || 1;
    const inset =
      layout === 1
        ? ""
        : `translate(${960 * (1 - layout)}px,${240 * (1 - layout)}px) scale(${layout}) `;
    const beats = new Set();
    const director = spec.director;
    const flow = spec.motionFlow;
    const soft = flow === "smooth";
    const settle = (q) => 1 - (1 - q) ** 3;
    const glide = (q) => q * q * q * (10 + q * (6 * q - 15));
    let untimed = 0;
    const anims = els.map((x) => {
      const e = x.e,
        node = root.querySelector(`#${x.id}`);
      if (!node)
        throw new Error(
          `COMPOSE ${ID}: element ${x.i} (${e.type}) did not mount`,
        );
      const tOut = e.out != null ? T(e.out, DUR) : DUR + 1;
      const graphic = flow && ["title", "text", "counter", "code", "icon", "label", "tag", "slam", "image", "cards"].includes(e.type);
      // Keep line anchors exact. Give simultaneous, untimed details a short cascade.
      const delay = graphic && e.in == null && !spec.immediate
        ? Math.min(untimed++, 3) * (soft ? 0.055 : 0.032) : 0;
      const tIn = T(e.in, Math.min(delay, tOut * 0.1));
      const span = Math.max(0.04, Math.min(soft ? 0.42 : 0.23, (Math.min(DUR, tOut) - tIn) * 0.3));
      node.dataset.kind = e.type;
      const back = e.back ? T(e.back, null) : null;
      const g = origin(e),
        baseT = `translate(${g.x}px,${g.y}px) rotate(${g.rotate}deg)${e.anchor === "center" ? " translateX(-50%)" : e.anchor === "right" ? " translateX(-100%)" : ""}`;
      const ext = XT()[e.type];
      const enter =
        e.enter ||
        (ext && ext.enter) ||
        (e.type === "slam"
          ? "slam"
          : e.type === "counter"
            ? "pop"
            : e.type === "code"
              ? "left"
              : "fade");
      const sub = {};
      if (e.type === "note") {
        sub.stamps = Array.from(node.querySelectorAll(`.${p}-stamp`)).map(
          (s, i) => ({
            s,
            t: T((e.stamps[i] || {}).at, 0),
            rot:
              (e.stamps[i] || {}).rotate != null
                ? e.stamps[i].rotate
                : [-7, 4, -4][i % 3],
            item: (e.stamps[i] || {}).item != null ? e.stamps[i].item : i,
          }),
        );
        sub.items = Array.from(node.querySelectorAll(`.${p}-ink[data-item]`));
        sub.stamps.forEach((s) => shakes.push(s.t));
      }
      if (e.type === "icon-grid") {
        sub.tiles = Array.from(node.querySelectorAll(`.${p}-gv`));
        sub.tilt = sub.tiles.map(() => (r() - 0.5) * 16);
        sub.label =
          node.querySelector(`.${p}-glabel`) ||
          root.querySelector(`[data-owner="${x.id}"]`);
        // dim part of the grid (default: the right half) when something else takes that side
        if (e.dim) {
          sub.dimT = T(e.dim.at, null);
          sub.dimAmount = e.dim.amount != null ? e.dim.amount : 0.85;
          const fromX = e.dim.fromX != null ? e.dim.fromX : 960;
          sub.dimmed = (e.items || []).map((it, i) =>
            e.dim.items ? e.dim.items.includes(i) : it.x >= fromX,
          );
        }
      }
      if (e.type === "code") {
        sub.ok = node.querySelector(`.${p}-ok`);
        sub.strike = node.querySelector(`.${p}-strike`);
        sub.dim = node.querySelector(`.${p}-dim`);
        sub.okT = e.status ? T(e.status.at, tIn + 0.6) : 0;
        sub.strikeT = e.strike ? T(e.strike.at, null) : null;
      }
      if (e.type === "aside") {
        sub.arrow = node.querySelector(`.${p}-arrow path`);
        sub.arrowBox = node.querySelector(`.${p}-arrow`);
      }
      if (e.type === "roadmap") {
        sub.nodes = Array.from(node.querySelectorAll(`.${p}-rn`));
        sub.fill = node.querySelector(`.${p}-rfill`);
        const n = sub.nodes.length,
          step = Math.max(
            0.3,
            (T(e.until, DUR - 0.8) - (tIn + 0.35)) / Math.max(1, n - 1),
          );
        sub.times = sub.nodes.map((_, i) => tIn + 0.35 + i * step);
      }
      if (e.type === "counter" && e.to != null)
        sub.count = node.querySelector("b");
      // typed text: characters appear one by one (elements.js holds the typer)
      if (e.type === "text" && e.typed && window.COMPOSE_TYPER)
        sub.typer = window.COMPOSE_TYPER(node.firstElementChild, e, {
          T,
          tIn,
          color,
        });
      const update =
        ext && ext.setup
          ? ext.setup(node, e, {
              T,
              tw,
              E,
              K,
              r,
              DUR,
              frame: spec.frame,
              director,
              tIn,
              tOut,
              p,
              color,
              shake: (s0) => shakes.push(s0),
              // the scene's spoken lines (scene seconds) and their speakers, for skits
              lines: sc.lines.map((l, n) => ({
                n,
                text: l.text,
                words: l.words,
                who: l.who,
                start: lineAt(n),
                end: lineEnd(n),
              })),
            })
          : null;

      // moves: glide to a new place, size or opacity on a beat (x, y are frame pixels)
      const moves = (e.moves || []).map((m) => ({
        t: T(m.at, 0),
        dur: m.dur || 0.8,
        x: m.x,
        y: m.y,
        scale: m.scale,
        opacity: m.opacity,
      }));
      // A pure fade to zero at a replacement's entrance is another way
      // to end a shot. Preserve travel, dimming and standalone fades.
      for (const m of moves) {
        if (m.opacity !== 0 || m.x != null || m.y != null || m.scale != null)
          continue;
        if (
          m.t - m.dur >= tIn &&
          els.some(
            ({ e: other }) =>
              other !== e &&
              other.in != null &&
              Math.abs(T(other.in, 0) - m.t) < 0.1,
          )
        )
          m.t -= m.dur;
      }
      if (moves.some((m) => m.scale != null))
        node.style.transformOrigin = "0 0";
      const pulses = (
        Array.isArray(e.pulse) ? e.pulse : e.pulse ? [e.pulse] : []
      ).map((a) => T(a, 0));
      const glowCol = color(e.pulseColor, "#ff5c8a");
      const bob = e.float ? r() * 6.28 : 0;
      for (const at of [
        tIn,
        tOut,
        back,
        ...pulses,
        ...(Array.isArray(e.items) ? e.items : []).map((item) =>
          T(item?.at, null),
        ),
      ])
        if (at != null) beats.add(at);
      for (const m of moves) {
        beats.add(m.t);
        beats.add(m.t + m.dur / 2);
        beats.add(m.t + m.dur);
      }

      return (t) => {
        // visibility: in, out, and an optional return ("back")
        let a = tw(
          t,
          tIn,
          tIn + (graphic ? span : enter === "slam" ? 0.16 : 0.5),
          graphic ? settle : enter === "slam" ? E.in3 : E.outExpo,
        );
        // Quick reels open on the actual first beat, including at a seek to zero.
        if ((spec.immediate || (flow && spec.fadeIn === 0)) && tIn <= 0.001) a = 1;
        // Out is a deadline. A replacement can occupy this slot on the same beat.
        const o =
          t >= tOut ? 1 : tw(t, Math.max(tIn, tOut - 0.22), tOut, E.io3);
        let vis = a * (1 - o);
        if (back != null && t >= back) vis = tw(t, back, back + 0.5, E.outExpo);
        let tf = baseT;
        let mo = 1;
        if (moves.length) {
          if (e.type === "notification")
            node.toggleAttribute(
              "data-moving",
              moves.some((m) => t > m.t && t < m.t + m.dur),
            );
          let x = g.x,
            y = g.y,
            sc = 1;
          moves.forEach((m) => {
            const q = tw(t, m.t, m.t + m.dur, E.io3);
            if (m.x != null) x += (m.x - x) * q;
            if (m.y != null) y += (m.y - y) * q;
            if (m.scale != null) sc += (m.scale - sc) * q;
            if (m.opacity != null) mo += (m.opacity - mo) * q;
          });
          tf += ` translate(${(x - g.x).toFixed(1)}px,${(y - g.y).toFixed(1)}px) scale(${sc.toFixed(4)})`;
        }
        if (e.float)
          tf += ` translateY(${(Math.sin(t * 1.1 + bob) * (e.float === true ? 8 : e.float)).toFixed(1)}px)`;
        let pk = 0;
        pulses.forEach((p0) => {
          pk = Math.max(pk, Math.sin(Math.PI * tw(t, p0, p0 + 0.5, E.lin)));
        });
        if (pk > 0 && e.type !== "cards")
          tf += ` scale(${(1 + 0.08 * pk).toFixed(4)})`;
        node.style.filter =
          pk > 0 ? `drop-shadow(0 0 ${(40 * pk).toFixed(0)}px ${glowCol})` : "";
        if (graphic && enter === "slide")
          tf += ` translateX(${((1 - vis) * (soft ? 48 : 86)).toFixed(1)}px)`;
        else if (graphic && (enter === "pop" || enter === "slam"))
          tf += ` scale(${(1 + (1 - a) * (enter === "slam" ? (soft ? 0.12 : 0.28) : -0.1)).toFixed(3)})`;
        else if (enter === "slide")
          tf += ` translateX(${((1 - a) * 700 + (back == null || t < back ? o * 760 : (1 - vis) * 700 - 80)).toFixed(1)}px)`;
        else if (enter === "rise")
          tf += ` translateY(${((1 - a) * 40).toFixed(1)}px)`;
        else if (enter === "pop")
          tf += ` scale(${(0.7 + 0.3 * tw(t, tIn, tIn + 0.4, E.outBack)).toFixed(3)})`;
        else if (enter === "slam")
          tf += ` scale(${(2.1 - 1.1 * a).toFixed(3)})`;
        else if (enter === "drop")
          tf += ` translateY(${((1 - a) * -60).toFixed(1)}px)`;
        else if (enter === "left")
          tf += ` translateX(${((1 - a) * -40).toFixed(1)}px)`;
        if (back != null && t >= back && e.backScale)
          tf += ` scale(${e.backScale})`;
        node.style.opacity =
          // a note or icon grid with no `in` is on screen from the start; with one it fades in
          (e.type === "note" || e.type === "icon-grid") && e.in == null
            ? (1 - o).toFixed(3)
            : vis.toFixed(3);
        if (mo !== 1)
          node.style.opacity = (+node.style.opacity * mo).toFixed(3);
        node.style.transform =
          e.type === "roadmap"
            ? `translateY(${((1 - a) * 40).toFixed(1)}px)`
            : tf;

        if (sub.stamps)
          sub.stamps.forEach(({ s, t: st, rot, item }) => {
            const k = tw(t, st - 0.12, st, E.in3);
            s.style.opacity = k.toFixed(3);
            s.style.transform = `translateX(-50%) rotate(${rot}deg) scale(${(2.3 - 1.3 * k).toFixed(3)})`;
            if (sub.items[item])
              sub.items[item].style.opacity = (1 - 0.7 * k).toFixed(3);
          });
        if (sub.tiles) {
          sub.tiles.forEach((g, i) => {
            const k = tw(t, tIn + i * 0.16, tIn + i * 0.16 + 0.5);
            const dk =
              sub.dimT != null && sub.dimmed[i]
                ? 1 - sub.dimAmount * tw(t, sub.dimT - 0.2, sub.dimT + 0.4)
                : 1;
            g.style.opacity = (k * 0.9 * dk).toFixed(3);
            g.style.transform = `translate(0px,${((1 - k) * -24 + 3 * Math.sin(t * 0.8 + i)).toFixed(1)}px) scale(${(0.9 + 0.1 * k).toFixed(3)}) rotate(${sub.tilt[i].toFixed(2)}deg)`;
          });
          if (sub.label)
            sub.label.style.opacity = (
              tw(t, tIn + 0.3, tIn + 0.9) *
              (1 - o)
            ).toFixed(3);
        }
        if (sub.ok) {
          const k = tw(t, sub.okT, sub.okT + 0.35, E.outBack);
          sub.ok.style.opacity = (
            back == null || t < back ? tw(t, sub.okT, sub.okT + 0.2) : 0
          ).toFixed(3);
          sub.ok.style.transform = `scale(${(0.6 + 0.4 * k).toFixed(3)})`;
        }
        if (sub.strike && sub.strikeT != null) {
          const k = tw(t, sub.strikeT, sub.strikeT + 0.3, E.out3);
          sub.strike.style.transform = `rotate(-14deg) scaleX(${k.toFixed(3)})`;
          sub.dim.style.background = `rgba(6,7,12,${(0.6 * k).toFixed(3)})`;
        }
        if (sub.arrow) {
          sub.arrow.setAttribute(
            "stroke-dashoffset",
            (240 * (1 - tw(t, tIn + 0.3, tIn + 1.0))).toFixed(1),
          );
        }
        if (sub.nodes) {
          sub.nodes.forEach((n, i) => {
            const k = tw(t, sub.times[i], sub.times[i] + 0.3, E.out3);
            n.firstChild.style.opacity = k.toFixed(3);
            n.style.transform = `scale(${(1 + 0.08 * Math.sin(Math.PI * tw(t, sub.times[i], sub.times[i] + 0.35, E.lin))).toFixed(3)})`;
            n.querySelectorAll("span").forEach((sp) => {
              sp.style.color = k > 0.5 ? "#fff" : "#8a90a2";
            });
          });
          const fp =
            sub.times
              .slice(1)
              .reduce((f, ti) => f + tw(t, ti - 0.3, ti, E.io3), 0) /
            Math.max(1, sub.times.length - 1);
          sub.fill.style.transform = `scaleX(${fp.toFixed(4)})`;
        }
        if (update) update(t, vis);
        if (sub.typer) sub.typer(t);
        if (sub.count)
          sub.count.textContent = K.fmt(
            K.count(t, tIn, e.countDur || 1.2, e.to),
          );
      };
    });

    // Text fits its box: once the fonts are in, any text-only box whose content is
    // wider than the box shrinks its type until it fits (never below 55%).
    let fitted = false;
    // Ask for the series faces now: a face nothing has used yet is not "loading",
    // so waiting on the font status alone could measure with a fallback face.
    let fontsIn = !document.fonts;
    if (document.fonts)
      Promise.all(
        [
          '400 40px "Bebas Neue"',
          '500 24px "JetBrains Mono"',
          'italic 400 40px "Instrument Serif"',
          '700 40px "Caveat"',
          '400 40px "Archivo Black"',
          '400 24px "DM Sans"',
          '600 24px "DM Sans"',
          '700 24px "DM Sans"',
        ].map((f) => document.fonts.load(f)),
      ).then(
        () => (fontsIn = true),
        () => (fontsIn = true),
      );
    root.dataset.layoutBeats = JSON.stringify(
      [...beats].filter((t) => t >= 0 && t <= DUR),
    );
    if (inset) {
      // Keep the backdrop full bleed. A separate parent avoids changing each
      // element's transform origin (notably centre-anchored badges and slams).
      const group = document.createElement("div");
      group.style.cssText = `position:absolute;inset:0;transform-origin:0 0;transform:${inset}`;
      root.insertBefore(group, blk);
      for (const node of root.querySelectorAll(
        `:scope > .${p}-el, :scope > .${p}-glabel`,
      ))
        group.appendChild(node);
    }
    const fitText = () => {
      // wait for the fonts, and for the scene to be laid out (a hidden scene measures 0)
      if (fitted || !fontsIn || !root.offsetWidth) return;
      fitted = true;
      for (const code of root.querySelectorAll(`.${p}-lines`)) {
        // Keep indentation, line numbers and syntax colours on the same scale.
        const limit =
          code.parentElement.clientHeight -
          50 -
          (code.parentElement.querySelector(`.${p}-ok`) ? 84 : 0);
        const ratio = Math.min(
          1,
          code.clientWidth / code.scrollWidth,
          limit / code.offsetHeight,
        );
        if (ratio < 1) code.style.zoom = String(Math.max(0.65, ratio * 0.96));
      }
      for (const card of root.querySelectorAll("[data-layout-card]")) {
        const copy = card.querySelector("[data-card-copy]");
        const tag = card.querySelector(`.${p}-ctag`);
        if (tag)
          copy.firstElementChild.style.marginRight = `${tag.offsetWidth + 16}px`;
        // Grid rows must not grow into their neighbours. Keep the icon and
        // border fixed and fit only the copy, including lists and sparklines.
        const available =
          card.clientHeight - 2 * Math.min(26, card.clientHeight * 0.12);
        if (copy.offsetHeight > available) {
          const k = Math.max(0.6, available / copy.offsetHeight);
          copy.style.zoom = String(k);
          card.style.paddingBlock = `${Math.min(26, card.clientHeight * 0.12)}px`;
        }
      }
      root.querySelectorAll("*").forEach((el) => {
        if (
          !el.firstChild ||
          el.querySelector("div, svg, ul, img, canvas") ||
          !el.textContent.trim() ||
          getComputedStyle(el).whiteSpace !== "nowrap"
        )
          return;
        const box = el.clientWidth,
          need = el.scrollWidth;
        if (box > 0 && need > box + 1) {
          const size = parseFloat(getComputedStyle(el).fontSize);
          // a little under the box: glyphs (a period, an italic) overhang their advance width
          el.style.fontSize = `${Math.max(size * 0.55, (size * box * 0.94) / need).toFixed(1)}px`;
        }
      });
      // A shrinking flex item can give its neighbour more room or change
      // its own share. Recheck the complete row after the first fit pass.
      for (const row of root.querySelectorAll(`.${p}-li`)) {
        const labels = [...row.querySelectorAll("b,span,em")];
        for (let pass = 0; pass < 3; pass++) {
          if (labels.every((el) => el.scrollWidth <= el.clientWidth + 1)) break;
          for (const el of labels) {
            const size = parseFloat(getComputedStyle(el).fontSize);
            if (size > 16) el.style.fontSize = `${Math.max(16, size * 0.94)}px`;
          }
        }
      }
    };

    const cinematic = els.some(({ e }) => e.type === "cinematic");
    // A cut at a fractional frame still needs its last sample. Hiding
    // even 10 ms early can expose a black frame before the next host starts.
    const hideAt = cinematic || spec.fadeOut === 0 ? DUR : DUR - 0.01;
    const draw = (t) => {
      fitText();
      // draw(0) also runs for future scenes. Respect the timed host above us.
      root.style.visibility = t >= hideAt ? "hidden" : "";
      // camera: ease between keyframes, a slow breathing drift, and a shake on each stamp
      let zoom = 1,
        fx = camAnchor[0],
        fy = camAnchor[1];
      if (cam.length) {
        zoom = cam[0].zoom;
        fx = cam[0].fx;
        fy = cam[0].fy;
        for (let k = 1; k < cam.length; k++) {
          const q = tw(t, cam[k].t, cam[k].t + cam[k].dur, soft ? glide : E.io3);
          zoom += (cam[k].zoom - zoom) * q;
          fx += (cam[k].fx - fx) * q;
          fy += (cam[k].fy - fy) * q;
        }
      }
      // A small, centred push settles before the cut. Don't reset a jittering
      // pan at every scene boundary or compound an existing camera move.
      let panX = 0;
      if (director && !spec.steadyCamera && !cam.length && !cinematic) {
        const hit = director.beat === "opening" || director.beat === "reveal";
        const span = hit && director.camera !== "pan" ? Math.min(DUR, director.land) : DUR;
        const q = tw(t, 0, Math.max(span, 0.01), glide);
        if (director.camera === "push") zoom *= 1 + 0.032 * q;
        if (director.camera === "release") zoom *= 1 + 0.032 * (1 - q);
        if (director.camera === "pan") {
          zoom *= 1.034;
          panX = (2 * q - 1) * 12;
        }
      } else if (!director && flow && !spec.steadyCamera && !cam.length)
        zoom *= 1 + (soft ? 0.024 : 0.038) * tw(t, 0, soft ? DUR : Math.min(DUR, 0.8), soft ? glide : settle);
      if (!flow && !spec.steadyCamera) zoom *= 1 + 0.012 * Math.sin(t * 0.5);
      let sh = 0;
      shakes.forEach((s0) => {
        if (t > s0 && t < s0 + 0.25)
          sh += Math.sin((t - s0) * 90) * 9 * (1 - (t - s0) / 0.25);
      });
      const tx =
          fx + panX -
          zoom * camAnchor[0] +
          (spec.steadyCamera || flow ? 0 : 6 * Math.sin(t * 0.37) + sh),
        ty =
          fy -
          zoom * camAnchor[1] +
          (spec.steadyCamera || flow ? 0 : 4 * Math.cos(t * 0.31));
      if (depth)
        depth.style.transform = `translate(${(((960 - fx) * 0.18) / zoom).toFixed(2)}px,0) scale(${(1 - (0.1 * (zoom - 1)) / zoom).toFixed(4)})`;
      world.style.transform =
        inset +
        `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${zoom.toFixed(4)})`;
      const pull =
          cam.length > 2 ? tw(t, cam[2].t, cam[2].t + cam[2].dur, E.io3) : 0,
        push =
          cam.length > 1 ? tw(t, cam[1].t, cam[1].t + cam[1].dur, E.io3) : 0;
      if (lamp)
        lamp.style.opacity = (
          0.86 +
          0.06 * Math.sin(t * 7.3) * Math.sin(t * 2.1) +
          0.08 * tw(t, 0, 1.2)
        ).toFixed(3);
      if (shade)
        shade.style.opacity = (
          (1 - 0.35 * push * (1 - pull)) *
          (spec.set && spec.set.vignette != null ? spec.set.vignette : 1)
        ).toFixed(3);
      if (cup) cup.style.opacity = (1 - 0.85 * pull).toFixed(3);
      steams.forEach((st, i) => {
        const ph = (t * 0.35 + i / 3) % 1;
        st.style.opacity = (Math.sin(Math.PI * ph) * 0.9 * (1 - pull)).toFixed(
          3,
        );
        st.style.transform = `translate(${(Math.sin(t * 1.3 + i * 2) * 22).toFixed(1)}px, ${(-ph * 140).toFixed(1)}px) scale(${(0.7 + ph * 0.6).toFixed(3)})`;
      });
      motes.forEach((m, i) => {
        const d = MO[i],
          y = ((((d.y - t * d.v) % 760) + 760) % 760) + 140,
          x = d.x + Math.sin(t * 0.4 + d.a) * 30;
        m.style.opacity = (
          d.o *
          (0.6 + 0.4 * Math.sin(t * 1.7 + d.a)) *
          (1 - 0.6 * pull)
        ).toFixed(3);
        m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${d.s.toFixed(2)})`;
      });
      if (layers.length) {
        const w = layers.map((l) => tw(t, l.at, l.at + l.dur, E.io3));
        layerEls.forEach((el, k) => (el.style.opacity = w[k].toFixed(3)));
        screenEls.forEach(
          (el, k) =>
            (el.style.opacity = (
              (k ? w[k - 1] : 1) * (k < w.length ? 1 - w[k] : 1)
            ).toFixed(3)),
        );
      }
      if (setUpdate) setUpdate(t);
      anims.forEach((f) => f(t));
      const fin = spec.fadeIn == null ? 0.6 : spec.fadeIn,
        fout = spec.fadeOut == null ? 0.25 : spec.fadeOut;
      blk.style.opacity = Math.max(
        fin ? 1 - tw(t, 0, fin, E.out2) : 0,
        fout ? tw(t, DUR - fout, DUR, E.lin) : 0,
      ).toFixed(3);
    };
    const tl = gsap.timeline({ paused: true }),
      o = { t: 0 };
    tl.fromTo(
      o,
      { t: 0 },
      {
        t: DUR,
        duration: DUR,
        ease: "none",
        immediateRender: false,
        onUpdate: () => draw(o.t),
      },
      0,
    );
    draw(0);
    window.__timelines[ID] = tl;
  };
})();
