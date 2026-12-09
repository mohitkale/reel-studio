/* SKIT PLUS: stickman, round two (M7). Loaded after stickman.js only by episodes that use one of
   its features (so every other project builds byte-identical). It wraps the `skit` element:
   the new fields are turned into cues, labels and props the stickman rig already understands,
   and what the rig cannot do is drawn after it on each frame, still a pure function of time:
   - labels with `pause`: the freeze lasts while the voice is silent after the label's line.
   - actions between two characters (hand-over, high-five, handshake, push, hug, a phone call
     in split view, sitting at one table): they step together, face each other, and their arms
     reach for each other (a two-bone reach drawn over the rig's arms). */
(function () {
  const X = window.COMPOSE_ELEMENTS || {};
  const base = X.skit;
  if (!base || base.__plus) return;
  const clamp = (x, a, b) =>
    Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) =>
    k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const f1 = (n) => n.toFixed(1);
  const lineOf = (at) =>
    at && typeof at === "object" && Number.isInteger(at.line) ? at.line : null;
  const SPOT = {
    "far-left": 260,
    left: 560,
    "center-left": 760,
    center: 960,
    "center-right": 1160,
    right: 1360,
    "far-right": 1660,
  };
  const spotX = (v, fallback) =>
    typeof v === "number" ? v : SPOT[v] != null ? SPOT[v] : fallback;
  // how a held prop hangs from the hand (stickman.js: HOLD scale and the drop below the hand)
  const HOLD = {
    laptop: 0.55,
    phone: 0.75,
    coffee: 0.8,
    padlock: 0.55,
    sign: 0.7,
    database: 0.4,
    cloud: 0.4,
    server: 0.25,
  };
  const heldDrop = (o) => {
    const kind = typeof o === "string" ? o : o && o.kind;
    const s = HOLD[kind] || 0.5;
    return kind === "sign" ? 40 * s : kind === "laptop" ? 20 : 12;
  };
  const esc = (v) =>
    String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const nums = (s) =>
    (String(s || "").match(/-?\d+(\.\d+)?/g) || []).map(Number);

  // how far apart two characters stand for each action, how long it lasts by default
  const ACT = {
    handshake: { gap: 150, dur: 1.6 },
    "high-five": { gap: 150, dur: 1.1 },
    "hand-over": { gap: 170, dur: 1.4 },
    push: { gap: 130, dur: 0.9 },
    hug: { gap: 64, dur: 2.2 },
    call: { gap: null, dur: null },
    table: { gap: 330, dur: null },
  };

  // ---------- round-two props (M7.4): SVG with the origin at the bottom centre ----------
  const PROPS2 = {
    door: () =>
      `<rect x="-92" y="-312" width="184" height="312" fill="#3a2c22" stroke="#6b4a2e" stroke-width="10"/><rect x="-80" y="-300" width="160" height="300" fill="#0b0e18"/>
      <g data-door><rect x="-80" y="-300" width="160" height="300" fill="#8a5a34" stroke="#6b4a2e" stroke-width="4"/><rect x="-62" y="-280" width="124" height="110" rx="6" fill="none" stroke="#6b4a2e" stroke-width="5"/><rect x="-62" y="-150" width="124" height="120" rx="6" fill="none" stroke="#6b4a2e" stroke-width="5"/><circle cx="56" cy="-150" r="9" fill="#ffc857"/></g>`,
    car: (o) =>
      `<path d="M-180 -40 V -78 Q -176 -96 -150 -100 L -96 -104 L -54 -150 Q -46 -158 -30 -158 H 70 Q 88 -158 100 -146 L 136 -104 L 162 -100 Q 182 -96 182 -74 V -40 Z" fill="${o.color || "#ff4d5e"}" stroke="#0d1018" stroke-width="5"/>
      <path d="M-40 -144 H 10 V -108 H -74 Z M24 -144 H 70 Q 80 -144 88 -136 L 112 -108 H 24 Z" fill="#9fd4ff" stroke="#0d1018" stroke-width="4"/><rect x="-186" y="-60" width="20" height="12" rx="4" fill="#ffc857"/>
      ${[-110, 110].map((x) => `<g transform="translate(${x} -36)"><g data-wheel><circle r="36" fill="#1a1d26" stroke="#0d1018" stroke-width="5"/><circle r="15" fill="#9aa0b2"/><path d="M-15 0 H15 M0 -15 V15" stroke="#5c6680" stroke-width="5"/></g></g>`).join("")}`,
    chart: (o) =>
      `<path d="M-130 0 L-100 -330 M130 0 L100 -330 M0 -60 V0" stroke="#8a90a2" stroke-width="10" stroke-linecap="round"/><rect x="-140" y="-400" width="280" height="300" rx="8" fill="#f2f3f7" stroke="#9aa0b2" stroke-width="6"/>
      ${o.text ? `<text x="0" y="-362" text-anchor="middle" font-family="Bebas Neue" font-size="34" fill="#151a26" style="white-space:normal">${esc(o.text)}</text>` : ""}
      ${[0, 1, 2, 3].map((i) => `<rect data-bar="${i}" x="${-100 + i * 54}" y="${-130 - (40 + i * 38)}" width="36" height="${40 + i * 38}" fill="${i === 3 ? "#3ddc84" : "#8fb4ff"}"/>`).join("")}
      <path data-trend d="M-96 -170 L-42 -210 L12 -236 L80 -300" fill="none" stroke="#ff4d5e" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
    money: () =>
      [0, 1, 2, 3]
        .map(
          (i) =>
            `<g transform="translate(${(i % 2) * 6 - 3} ${-14 - i * 16})"><rect x="-64" y="-14" width="128" height="28" rx="4" fill="#3ddc84" stroke="#138a4a" stroke-width="4"/><circle r="9" fill="none" stroke="#138a4a" stroke-width="3"/></g>`,
        )
        .join(""),
    trophy: () =>
      `<rect x="-52" y="-26" width="104" height="26" rx="4" fill="#6b4a2e"/><path d="M-14 -26 V -56 H 14 V -26 Z" fill="#e0a92e"/><path d="M-50 -150 H 50 V -120 Q 50 -60 0 -56 Q -50 -60 -50 -120 Z" fill="#ffc857" stroke="#c98a1a" stroke-width="5"/>
      <path d="M-50 -136 Q -86 -136 -80 -106 Q -74 -84 -46 -86 M50 -136 Q 86 -136 80 -106 Q 74 -84 46 -86" fill="none" stroke="#ffc857" stroke-width="9" stroke-linecap="round"/><path data-glint d="M-22 -128 l6 -14 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 Z" fill="#fff8e0"/>`,
    bug: () =>
      `<g data-legs stroke="#0d1018" stroke-width="6" stroke-linecap="round" fill="none"><path d="M-30 -30 L-56 -6 M-34 -44 L-62 -40 M-30 -58 L-54 -76 M30 -30 L56 -6 M34 -44 L62 -40 M30 -58 L54 -76"/></g>
      <ellipse cx="0" cy="-44" rx="38" ry="34" fill="#ff4d5e" stroke="#0d1018" stroke-width="5"/><path d="M0 -78 V -10" stroke="#0d1018" stroke-width="4"/><circle cx="-16" cy="-50" r="7" fill="#0d1018"/><circle cx="16" cy="-34" r="7" fill="#0d1018"/><circle cx="14" cy="-60" r="5" fill="#0d1018"/>
      <circle cx="0" cy="-84" r="18" fill="#0d1018"/><circle cx="-7" cy="-88" r="4" fill="#f2f3f7"/><circle cx="7" cy="-88" r="4" fill="#f2f3f7"/><path d="M-8 -100 Q -16 -120 -26 -118 M8 -100 Q 16 -120 26 -118" fill="none" stroke="#0d1018" stroke-width="4" stroke-linecap="round"/>`,
    rocket: () =>
      `<path data-flm d="M-26 -40 Q 0 60 26 -40 Z" fill="#ff9f43" opacity="0"/><path d="M-34 -40 L-70 0 V -60 L-40 -100 Z M34 -40 L70 0 V -60 L40 -100 Z" fill="#ff4d5e" stroke="#0d1018" stroke-width="5"/>
      <path d="M-40 -40 V -200 Q -40 -270 0 -300 Q 40 -270 40 -200 V -40 Z" fill="#f2f3f7" stroke="#0d1018" stroke-width="5"/><circle cx="0" cy="-190" r="20" fill="#22d3ee" stroke="#0d1018" stroke-width="5"/><path d="M-40 -60 H 40" stroke="#ff4d5e" stroke-width="10"/>`,
  };
  // how big a round-two prop is in the hand
  Object.assign(HOLD, { money: 0.6, trophy: 0.7, bug: 0.7, rocket: 0.35 });

  // ---------- round-two sets (M7.4), on the stickman floor line (o.floor, default 820) ----------
  const floorCss = (p, cls, top, bg) =>
    `.${p}-${cls} { position: absolute; left: -400px; top: ${top}px; width: 2720px; height: ${1500 - top}px; background: ${bg}; }`;
  const wallCss = (p, cls, bg) =>
    `.${p}-${cls} { position: absolute; left: -400px; top: -400px; width: 2720px; height: 1800px; background: ${bg}; }`;
  const vig = (p, cls, rgba) =>
    `.${p}-${cls} { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0) 52%, ${rgba} 100%); }`;
  const SETS2 = {
    /** A meeting room: a wall screen with a chart, a glass wall and a long table edge. */
    "meeting-room": (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qxmw"></div><div class="${p}-qxmg"></div><div class="${p}-qxms"><i></i><i></i><i></i><i></i></div><div class="${p}-qxmf" style="top:${fl}px"></div><div class="${p}-qxmt" style="top:${fl - 170}px"></div>`,
        screen: `<div class="${p}-qxmv"></div>`,
        css: `
          ${wallCss(p, "qxmw", "linear-gradient(180deg, #1d2333, #283047 70%)")}
          .${p}-qxmg { position: absolute; left: 1500px; top: -200px; width: 900px; height: 1400px; background: repeating-linear-gradient(90deg, rgba(160,200,255,0.10) 0 6px, transparent 6px 180px), linear-gradient(180deg, rgba(120,170,255,0.08), rgba(120,170,255,0.02)); border-left: 8px solid #3a4152; }
          .${p}-qxms { position: absolute; left: 560px; top: 150px; width: 640px; height: 340px; border-radius: 12px; background: #0b1020; border: 14px solid #10131c; box-shadow: 0 20px 50px rgba(0,0,0,0.5); display: flex; align-items: flex-end; gap: 34px; padding: 0 70px 50px; }
          .${p}-qxms i { flex: 1; background: linear-gradient(180deg, #22d3ee, #1a5a8a); border-radius: 6px 6px 0 0; }
          .${p}-qxms i:nth-child(1) { height: 30%; } .${p}-qxms i:nth-child(2) { height: 52%; } .${p}-qxms i:nth-child(3) { height: 44%; } .${p}-qxms i:nth-child(4) { height: 78%; background: linear-gradient(180deg, #3ddc84, #1a6a40); }
          ${floorCss(p, "qxmf", fl, "linear-gradient(180deg, #2a3042, #151925)")}
          .${p}-qxmt { position: absolute; left: -200px; width: 2320px; height: 26px; background: #4a3a2c; border-radius: 6px; box-shadow: 0 10px 0 #2e241b; opacity: 0.55; }
          ${vig(p, "qxmv", "rgba(3,4,8,0.6)")}`,
        bg: "#1d2333",
        ambience: false,
      };
    },
    /** A classroom: a green chalkboard with a chalk sum, a map poster and a wooden floor. */
    classroom: (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qxcw"></div><div class="${p}-qxcb"><b>2 + 2 = 4</b><i></i><i></i><u></u></div><div class="${p}-qxcm"></div><div class="${p}-qxcf"></div><div class="${p}-qxct" style="top:${fl}px"></div>`,
        screen: `<div class="${p}-qxcv"></div>`,
        css: `
          ${wallCss(p, "qxcw", "linear-gradient(180deg, #e8dcc0, #d8c8a4 70%)")}
          .${p}-qxcb { position: absolute; left: 520px; top: 120px; width: 880px; height: 380px; border-radius: 8px; background: radial-gradient(ellipse at 40% 40%, #2f5a43, #1f3d2e); border: 18px solid #8a6a45; padding: 40px 60px; }
          .${p}-qxcb b { display: block; font-family: "Caveat", cursive; font-size: 84px; color: rgba(242,243,247,0.85); }
          .${p}-qxcb i { display: block; height: 6px; width: 60%; margin-top: 30px; border-radius: 3px; background: rgba(242,243,247,0.35); }
          .${p}-qxcb u { position: absolute; left: 0; right: 0; bottom: -40px; height: 18px; background: #6b4a2e; }
          .${p}-qxcm { position: absolute; left: 1520px; top: 160px; width: 280px; height: 190px; background: radial-gradient(circle at 30% 40%, #8fd18f 0 18%, transparent 19%), radial-gradient(circle at 70% 60%, #8fd18f 0 22%, transparent 23%), #7fb6e0; border: 8px solid #f2f3f7; }
          ${floorCss(p, "qxcf", fl, "repeating-linear-gradient(90deg, rgba(0,0,0,0.18) 0 3px, transparent 3px 160px), linear-gradient(180deg, #a87a4e, #6b4a2e)")}
          .${p}-qxct { position: absolute; left: -400px; width: 2720px; height: 12px; background: #5c4026; }
          ${vig(p, "qxcv", "rgba(20,12,4,0.45)")}`,
        bg: "#e8dcc0",
        ambience: false,
      };
    },
    /** Home: a living room with striped wallpaper, a window with curtains, a sofa and a lamp. */
    home: (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qxhw"></div><div class="${p}-qxhn"><s></s></div><div class="${p}-qxhp"></div><div class="${p}-qxhs" style="top:${fl - 190}px"><i></i></div><div class="${p}-qxhl" style="top:${fl - 380}px"></div><div class="${p}-qxhf"></div>`,
        screen: `<div class="${p}-qxhv"></div>`,
        css: `
          ${wallCss(p, "qxhw", "repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0 40px, transparent 40px 80px), linear-gradient(180deg, #4a3346, #3a2838 70%)")}
          .${p}-qxhn { position: absolute; left: 1180px; top: 150px; width: 420px; height: 330px; border: 12px solid #e8dcc0; background: linear-gradient(180deg, #1a2350, #3c3f78 70%, #6a5a8a); }
          .${p}-qxhn::before, .${p}-qxhn::after { content: ""; position: absolute; top: -30px; width: 110px; height: 420px; background: repeating-linear-gradient(90deg, #a83a4a 0 20px, #8a2a3a 20px 36px); }
          .${p}-qxhn::before { left: -90px; } .${p}-qxhn::after { right: -90px; }
          .${p}-qxhn s { position: absolute; left: 60px; top: 50px; width: 70px; height: 70px; border-radius: 50%; background: #f2ebd0; box-shadow: 0 0 40px rgba(242,235,208,0.6); }
          .${p}-qxhp { position: absolute; left: 330px; top: 190px; width: 220px; height: 160px; border: 10px solid #c9a46a; background: linear-gradient(160deg, #ff9f43, #a78bff); }
          .${p}-qxhs { position: absolute; left: 160px; width: 640px; height: 190px; border-radius: 40px 40px 10px 10px; background: linear-gradient(180deg, #2f6a74, #1f4a52); box-shadow: inset 0 -60px 0 #285a62; opacity: 0.9; }
          .${p}-qxhs i { position: absolute; left: -30px; right: -30px; bottom: 40px; height: 90px; border-radius: 30px; border-left: 50px solid #24545c; border-right: 50px solid #24545c; }
          .${p}-qxhl { position: absolute; left: 1760px; width: 12px; height: 380px; background: #c9a46a; }
          .${p}-qxhl::before { content: ""; position: absolute; left: -58px; top: -60px; width: 128px; height: 80px; clip-path: polygon(20% 0, 80% 0, 100% 100%, 0 100%); background: #f2ebd0; box-shadow: 0 0 60px #ffc857; }
          ${floorCss(p, "qxhf", fl, "repeating-linear-gradient(90deg, rgba(0,0,0,0.2) 0 3px, transparent 3px 200px), linear-gradient(180deg, #7a5236, #4a3220)")}
          ${vig(p, "qxhv", "rgba(10,4,8,0.55)")}`,
        bg: "#3a2838",
        ambience: false,
      };
    },
    /** An airport: tall windows on the runway with a plane, a departures board, a glossy floor. */
    airport: (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qxaw"></div><div class="${p}-qxap"></div><div class="${p}-qxab"><b>DEPARTURES</b>${["LIS 09:40 BOARDING", "NYC 10:15 DELAYED", "TYO 11:05 ON TIME"].map((r) => `<i>${r}</i>`).join("")}</div><div class="${p}-qxaf"></div>`,
        screen: `<div class="${p}-qxav"></div>`,
        css: `
          ${wallCss(p, "qxaw", "repeating-linear-gradient(90deg, #2a3048 0 14px, transparent 14px 320px), linear-gradient(180deg, #7fb6e0 0%, #b8d8f0 55%, #6a7088 55.2%, #4a5068 100%)")}
          .${p}-qxap { position: absolute; left: 1150px; top: 250px; width: 420px; height: 120px; background: #f2f3f7; clip-path: polygon(0 45%, 10% 30%, 85% 30%, 100% 45%, 85% 60%, 55% 60%, 40% 100%, 30% 100%, 38% 60%, 10% 60%, 4% 100%, 0 100%, 2% 55%); opacity: 0.9; }
          .${p}-qxab { position: absolute; left: 140px; top: 120px; width: 620px; height: 250px; border-radius: 10px; background: #10131c; border: 8px solid #262c40; padding: 18px 26px; font-family: "JetBrains Mono", monospace; }
          .${p}-qxab b { display: block; font-size: 30px; letter-spacing: 0.2em; color: #f2f3f7; margin-bottom: 14px; }
          .${p}-qxab i { display: block; font-style: normal; font-size: 30px; letter-spacing: 0.08em; color: #ffc857; line-height: 1.6; white-space: nowrap; }
          ${floorCss(p, "qxaf", fl, "linear-gradient(180deg, #c9ccd8, #8a90a2 30%, #5c6680)")}
          ${vig(p, "qxav", "rgba(4,6,12,0.45)")}`,
        bg: "#7fb6e0",
        ambience: false,
      };
    },
    /** A hospital room: pale teal walls, a heart monitor, a curtain and a red cross. */
    hospital: (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qxpw"></div><div class="${p}-qxpc"></div><div class="${p}-qxpm"><svg width="300" height="170" viewBox="0 0 300 170"><path d="M0 90 H90 L110 40 L130 140 L150 70 L165 90 H300" fill="none" stroke="#3ddc84" stroke-width="6"/></svg></div><div class="${p}-qxpx"></div><div class="${p}-qxpf"></div>`,
        screen: `<div class="${p}-qxpv"></div>`,
        css: `
          ${wallCss(p, "qxpw", "linear-gradient(180deg, #cfe8e4, #b4d8d2 70%)")}
          .${p}-qxpc { position: absolute; left: 1380px; top: 80px; width: 520px; height: ${fl - 60}px; background: repeating-linear-gradient(90deg, #8ccfc4 0 40px, #a4dcd2 40px 70px); border-top: 14px solid #8a90a2; }
          .${p}-qxpm { position: absolute; left: 740px; top: 150px; width: 340px; height: 210px; border-radius: 14px; background: #10131c; border: 12px solid #5c6680; padding: 8px 8px; }
          .${p}-qxpx { position: absolute; left: 300px; top: 170px; width: 160px; height: 160px; background: linear-gradient(90deg, transparent 35%, #ff4d5e 35% 65%, transparent 65%), linear-gradient(180deg, transparent 35%, #ff4d5e 35% 65%, transparent 65%); }
          ${floorCss(p, "qxpf", fl, "linear-gradient(45deg, rgba(0,0,0,0.04) 25%, transparent 25% 75%, rgba(0,0,0,0.04) 75%) 0 0 / 100px 100px, linear-gradient(180deg, #e8eef0, #b8c4c8)")}
          ${vig(p, "qxpv", "rgba(10,30,30,0.3)")}`,
        bg: "#cfe8e4",
        ambience: false,
      };
    },
    /** Outdoors: a park on a sunny day: sky, sun, clouds, hills, trees and grass. */
    outdoors: (p, o) => {
      const fl = o.floor || 820;
      const trees = [180, 520, 1440, 1780]
        .map(
          (x, i) =>
            `<div class="${p}-qxot" style="left:${x - 90}px;top:${fl - 420 + (i % 2) * 40}px"></div>`,
        )
        .join("");
      return {
        world: `<div class="${p}-qxow"></div><div class="${p}-qxos"></div><div class="${p}-qxoc" style="left:420px;top:120px"></div><div class="${p}-qxoc" style="left:1180px;top:200px"></div><div class="${p}-qxoh" style="top:${fl - 220}px"></div>${trees}<div class="${p}-qxof"></div>`,
        screen: `<div class="${p}-qxov"></div>`,
        css: `
          ${wallCss(p, "qxow", "linear-gradient(180deg, #5aa8e8, #a8d8f8 70%)")}
          .${p}-qxos { position: absolute; left: 1560px; top: 90px; width: 150px; height: 150px; border-radius: 50%; background: #ffe27a; box-shadow: 0 0 80px #ffd84a; }
          .${p}-qxoc { position: absolute; width: 260px; height: 70px; border-radius: 40px; background: #f2f8ff; box-shadow: 60px -30px 0 -6px #f2f8ff, -50px -14px 0 -10px #f2f8ff; }
          .${p}-qxoh { position: absolute; left: -400px; width: 2720px; height: 260px; background: radial-gradient(ellipse 30% 100% at 20% 100%, #5fb85a 0 98%, transparent 100%), radial-gradient(ellipse 34% 100% at 70% 100%, #4fa84a 0 98%, transparent 100%); }
          .${p}-qxot { position: absolute; width: 180px; height: 420px; background: radial-gradient(circle at 50% 30%, #3f9a48 0 34%, transparent 35%) no-repeat, linear-gradient(90deg, transparent 44%, #7a5236 44% 56%, transparent 56%) no-repeat; background-size: 180px 260px, 180px 420px; }
          ${floorCss(p, "qxof", fl, "linear-gradient(180deg, #6cc05c, #3e8a3a)")}
          ${vig(p, "qxov", "rgba(4,20,8,0.3)")}`,
        bg: "#5aa8e8",
        ambience: false,
      };
    },
  };
  window.COMPOSE_SETS = Object.assign(window.COMPOSE_SETS || {}, SETS2);

  // The element the rig sees: a copy with what it already understands filled in.
  const derive = (e) => {
    const d = Object.assign({}, e);
    d.labels = (e.labels || []).map((l) => Object.assign({}, l));
    d.do = (e.do || []).slice();
    d.props = (e.props || []).slice();
    // a record scratch is a freeze card (the rig holds, the picture greys) beside its character
    (e.reactions || []).forEach((q) => {
      if (q.type !== "record-scratch") return;
      const i = (e.cast || []).findIndex((m) => m.id === q.who);
      const x0 = i >= 0 ? spotX(e.cast[i].at, 300 + i * 400) : 960;
      q.__lab = d.labels.length;
      d.labels.push({
        at: q.at,
        term: q.text || "Yep, that's me.",
        kicker: "* RECORD SCRATCH *",
        dur: q.dur || 2.2,
        x: x0 < 960 ? Math.min(x0 + 170, 1060) : Math.max(60, x0 - 170 - 830),
        y: 90,
      });
    });
    return d;
  };

  X.skit = Object.assign({}, base, {
    __plus: true,
    css: (p) =>
      base.css(p) +
      `
      .${p}-qxs { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: visible; pointer-events: none; }`,
    markup: (e, p) => {
      const d = derive(e);
      e.__plus = d;
      const html = base.markup(d, p);
      e.__chars = d.__chars;
      return html;
    },
    setup: (node, e, c) => {
      const d = e.__plus || derive(e);
      if (!d.__chars) d.__chars = e.__chars;
      const chars = d.__chars || [];
      const ids = chars.map((ch) => ch.id);
      const floor = e.floor || 820;
      const scale0 = e.scale || 1;
      const DUR = c.DUR;

      // a label that pauses the voice freezes until the silence after its line ends
      d.labels.forEach((l) => {
        if (!l.pause || l.until != null || l.dur != null) return;
        const n = lineOf(l.at);
        const ln = n != null ? c.lines[n] : null;
        if (!ln) return;
        l.dur = Math.max(0.5, ln.end + l.pause - c.T(l.at, ln.start));
      });
      // the rig holds still while a label freezes it (as stickman.js does)
      const freezes = d.labels
        .filter((l) => l.freeze !== false)
        .map((l) => {
          const a = c.T(l.at, 0);
          return [a, l.until != null ? c.T(l.until, a + 3) : a + (l.dur || 3)];
        });
      const rigT = (t) => {
        for (const [a, b] of freezes) if (t >= a && t < b) return a;
        return t;
      };

      // ---------- where each character is: their spot, then their moves (for planning) ----------
      const plan = chars.map((ch, i) => {
        const spec = e.cast[i];
        const x0 = spotX(spec.at, 300 + i * 400);
        return {
          id: ch.id,
          i,
          x0,
          moves: [],
          spec,
          S: ch.S,
          sc: (spec.scale || 1) * scale0,
        };
      });
      const byId = (id) => plan[ids.indexOf(id)];
      (e.do || []).forEach((q) => {
        const P0 = byId(q.who);
        if (P0 && q.move != null)
          P0.moves.push({ t: c.T(q.at, 0), to: spotX(q.move, P0.x0) });
      });
      const planX = (P0, t) => {
        let x = P0.x0;
        P0.moves
          .slice()
          .sort((a, b) => a.t - b.t)
          .forEach((m) => {
            if (m.t <= t) x = m.to;
          });
        return x;
      };
      const heldAt = (P0, t) => {
        let v = P0.spec.hold || null;
        d.do.forEach((q) => {
          if (q.who === P0.id && q.hold !== undefined && c.T(q.at, 0) <= t)
            v = q.hold === "none" ? null : q.hold;
        });
        return v;
      };
      const cue = (t, who, o) =>
        d.do.push(Object.assign({ at: +t.toFixed(3), who }, o));

      // ---------- actions: steps, looks, holds and poses for the rig; arm reaches for later ----------
      const actions = (e.actions || [])
        .map((a) => ({ a, t0: c.T(a.at, 0) }))
        .sort((p, q) => p.t0 - q.t0)
        .map(({ a, t0 }) => {
          const A = byId(a.who),
            B = byId(a.with);
          if (!A || !B || A === B) return null;
          const kind = ACT[a.type] ? a.type : "handshake";
          const xa = planX(A, t0),
            xb = planX(B, t0);
          const side = xb >= xa ? 1 : -1;
          const m = a.x != null ? a.x : (xa + xb) / 2;
          let tArr = t0;
          const gap = ACT[kind].gap;
          if (gap != null) {
            const ta = m - (side * gap) / 2,
              tb = m + (side * gap) / 2;
            const far = Math.max(Math.abs(ta - xa), Math.abs(tb - xb));
            if (far > 24) {
              const dur = Math.max(0.5, far / 380);
              if (Math.abs(ta - xa) > 4) cue(t0, A.id, { move: ta, dur });
              if (Math.abs(tb - xb) > 4) cue(t0, B.id, { move: tb, dur });
              A.moves.push({ t: t0, to: ta });
              B.moves.push({ t: t0, to: tb });
              tArr = t0 + dur;
            }
          }
          const t1 =
            a.until != null
              ? Math.max(tArr + 0.5, c.T(a.until, DUR))
              : ACT[kind].dur || a.dur
                ? tArr + (a.dur || ACT[kind].dur)
                : DUR + 1;
          // they face each other for the action, then go back to watching whoever talks
          cue(t0, A.id, { look: B.id });
          cue(t0, B.id, { look: A.id });
          if (t1 < DUR) {
            cue(t1, A.id, { look: "auto" });
            cue(t1, B.id, { look: "auto" });
          }
          const act = { a, kind, A, B, side, m, t0, tArr, t1 };
          if (kind === "hand-over") {
            const item = a.item || heldAt(A, t0) || "coffee";
            if (!heldAt(A, t0)) cue(t0, A.id, { hold: item });
            act.tx = tArr + 0.45;
            cue(act.tx, A.id, { hold: "none" });
            cue(act.tx, B.id, { hold: item, expression: "happy" });
          } else if (kind === "high-five") {
            act.tc = tArr + 0.35;
            cue(act.tc, A.id, { expression: "excited" });
            cue(act.tc, B.id, { expression: "excited" });
          } else if (kind === "handshake" || kind === "hug") {
            cue(tArr, A.id, { expression: "happy" });
            cue(tArr, B.id, { expression: "happy" });
          } else if (kind === "push") {
            act.tp = tArr + 0.14;
            cue(act.tp, B.id, {
              move: m + side * (gap / 2 + 230),
              dur: 0.35,
              expression: "shocked",
              ...(a.fall ? { pose: "fall" } : {}),
            });
            B.moves.push({ t: act.tp, to: m + side * (gap / 2 + 230) });
            cue(tArr, A.id, { expression: "angry" });
          } else if (kind === "call") {
            act.held = [A, B].map((P0) => {
              const own = heldAt(P0, t0);
              if (!own) {
                cue(t0, P0.id, { hold: "phone" });
                if (t1 < DUR) cue(t1, P0.id, { hold: "none" });
              }
              return !own;
            });
          } else if (kind === "table") {
            cue(tArr, A.id, { pose: "sit" });
            cue(tArr, B.id, { pose: "sit" });
            if (t1 < DUR) {
              cue(t1, A.id, { pose: "stand" });
              cue(t1, B.id, { pose: "stand" });
            }
          }
          return act;
        })
        .filter(Boolean);

      // round-two props: drawn over the rig's placeholder before it reads them; the rig
      // treats each as a known prop of about the same height (for its smoke and fire)
      const LIKE = {
        door: "server",
        car: "desk",
        chart: "whiteboard",
        money: "coffee",
        trophy: "sign",
        bug: "laptop",
        rocket: "server",
      };
      const props2 = (e.props || [])
        .map((pr, i) => {
          if (!PROPS2[pr.kind]) return null;
          d.props[i] = Object.assign({}, pr, { kind: LIKE[pr.kind] });
          const g = node.querySelector(`[data-prop="${i}"]`);
          const pin = g && g.querySelector("[data-pin]");
          if (!pin) return null;
          pin.innerHTML = PROPS2[pr.kind](pr);
          const q = {
            pr,
            g,
            pin,
            fx: (pr.fx || []).map((f) => ({
              type: f.type,
              t: c.T(f.at, 0),
              u: f.until != null ? c.T(f.until, DUR) : null,
            })),
            door: pin.querySelector("[data-door]"),
            wheels: Array.from(pin.querySelectorAll("[data-wheel]")),
            legs: pin.querySelector("[data-legs]"),
            glint: pin.querySelector("[data-glint]"),
            flm: pin.querySelector("[data-flm]"),
            trend: pin.querySelector("[data-trend]"),
            inT: pr.in != null ? c.T(pr.in, 0) : 0,
          };
          if (q.fx.some((f) => f.type === "rain")) {
            q.rain = document.createElementNS(
              "http://www.w3.org/2000/svg",
              "g",
            );
            q.rain.innerHTML = Array.from(
              { length: 12 },
              (_, k) =>
                `<g data-bill="${k}"><rect x="-30" y="-13" width="60" height="26" rx="3" fill="#3ddc84" stroke="#138a4a" stroke-width="3"/><circle r="6" fill="none" stroke="#138a4a" stroke-width="2"/></g>`,
            ).join("");
            g.appendChild(q.rain);
            q.bills = Array.from(q.rain.children).map((el, k) => ({
              el,
              x: ((k * 97) % 360) - 180,
              ph: (k * 0.37) % 1,
              sp: 0.8 + ((k * 53) % 10) / 20,
            }));
          }
          return q;
        })
        .filter(Boolean);
      // an effect's strength at t: in over `inn` seconds from its start, out after its `until`
      const phase = (q, type, t, inn, out) => {
        let best = null;
        q.fx.forEach((f) => {
          if (f.type === type && t >= f.t) best = f;
        });
        if (!best) return null;
        const kIn = ease(clamp((t - best.t) / inn));
        const kOut = best.u != null ? 1 - ease(clamp((t - best.u) / out)) : 1;
        return { f: best, k: kIn * kOut, s: t - best.t };
      };

      // ---------- meme reactions: their windows; a shake is the camera's own ----------
      const RX = {
        "big-eyes": 1.4,
        sweat: 1.6,
        "record-scratch": 2.2,
        shake: 0.6,
        "speed-lines": 1.2,
      };
      const reactions = (e.reactions || []).map((q) => {
        const t0 = c.T(q.at, 0);
        const P0 = q.who != null ? byId(q.who) : null;
        return { q, t0, t1: t0 + (q.dur || RX[q.type]), P0 };
      });
      reactions.forEach((x) => {
        if (x.q.type === "shake")
          for (let s = x.t0; s < x.t1 - 0.05; s += 0.2) c.shake(+s.toFixed(3));
        // big eyes go with a shocked face, sweat with a worried one
        const face = { "big-eyes": "shocked", sweat: "worried" }[x.q.type];
        if (face && x.P0) {
          cue(x.t0, x.P0.id, { expression: face });
          const before = d.do
            .filter(
              (q) =>
                q.who === x.P0.id &&
                q.expression &&
                c.T(q.at, 0) < x.t0 - 0.001,
            )
            .sort((a, b) => c.T(a.at, 0) - c.T(b.at, 0))
            .pop();
          cue(x.t1, x.P0.id, {
            expression: before
              ? before.expression
              : x.P0.spec.expression || "neutral",
          });
        }
      });

      // phoneme lip sync: a line's mouth track stands in for its text, which the rig reads mouths from
      const TL = window.TIMELINE && window.TIMELINE.scenes;
      const tls = TL && TL.find((s) => s.id === c.p.slice(0, -1));
      const c2 =
        tls && tls.lines.some((l) => l.vis)
          ? Object.assign({}, c, {
              lines: c.lines.map((l) => {
                const v = tls.lines[l.n] && tls.lines[l.n].vis;
                return v ? Object.assign({}, l, { text: v }) : l;
              }),
            })
          : c;
      const draw = base.setup(node, d, c2);

      // ---------- what the rig cannot draw: overlays and the arm reaches ----------
      const svg = node.querySelector("svg");
      const back = svg && svg.querySelector("[data-back]");
      const front = svg && svg.querySelector("[data-front]");
      const NS = "http://www.w3.org/2000/svg";
      const add = (parent, html) => {
        const g = document.createElementNS(NS, "g");
        g.innerHTML = html;
        parent.appendChild(g);
        return g;
      };
      actions.forEach((act) => {
        if (act.kind === "table" && front)
          act.el = add(
            front,
            `<g transform="translate(${f1(act.m)} ${floor})"><ellipse cx="0" cy="-150" rx="130" ry="18" fill="#8a6a45"/><rect x="-130" y="-150" width="260" height="14" fill="#6b4a2e"/>
              <path d="M0 -136 V -6 M-50 0 H 50" stroke="#4a3220" stroke-width="14" stroke-linecap="round"/>
              <path d="M-60 -168 h26 v-26 h-26 Z M40 -168 h22 v-30 h-22 Z" fill="#f2ebe0" opacity="0.9"/></g>`,
          );
        if (act.kind === "call" && back) {
          const mx = act.m;
          act.el = add(
            back,
            `<rect data-cl x="${f1(act.side > 0 ? mx : -400)}" y="-200" width="${f1(act.side > 0 ? 2320 - mx : mx + 400)}" height="1480" fill="${chars[act.B.i].col}" opacity="0.08"/>
              <rect data-cl x="${f1(act.side > 0 ? -400 : mx)}" y="-200" width="${f1(act.side > 0 ? mx + 400 : 2320 - mx)}" height="1480" fill="${chars[act.A.i].col}" opacity="0.06"/>
              <path data-cd d="M${f1(mx)} -40 L${f1(mx + 18)} 200 L${f1(mx - 18)} 420 L${f1(mx + 18)} 640 L${f1(mx - 18)} 860 L${f1(mx)} 1120" fill="none" stroke="#f2f3f7" stroke-width="12" stroke-linejoin="round"/>`,
          );
          act.waves = add(
            svg,
            `<path d="M0 -18 a18 18 0 0 1 0 36 M10 -34 a34 34 0 0 1 0 68" fill="none" stroke="#f2f3f7" stroke-width="5" stroke-linecap="round"/>`,
          );
        }
        if (act.kind === "high-five")
          act.star = add(
            svg,
            `<path d="M0 -46 L11 -14 L44 -14 L17 6 L28 40 L0 19 L-28 40 L-17 6 L-44 -14 L-11 -14 Z" fill="#ffc857" stroke="#0d1018" stroke-width="4"/>`,
          );
      });
      const world = document.getElementById(`${c.p}-world`);
      const fade = document.getElementById(`${c.p}-blk`);
      reactions.forEach((x) => {
        const k = x.q.type;
        if (k === "big-eyes")
          x.el = add(
            svg,
            `<g data-eyes><circle cx="-0.36" cy="-0.06" r="0.4" fill="#fff" stroke="#0d1018" stroke-width="0.07"/><circle cx="0.36" cy="-0.06" r="0.4" fill="#fff" stroke="#0d1018" stroke-width="0.07"/>
              <circle data-pu cx="-0.3" cy="-0.02" r="0.13" fill="#0d1018"/><circle data-pu cx="0.42" cy="-0.02" r="0.13" fill="#0d1018"/>
              <circle cx="-0.26" cy="-0.08" r="0.04" fill="#fff"/><circle cx="0.46" cy="-0.08" r="0.04" fill="#fff"/></g>`,
          );
        if (k === "sweat")
          x.el = add(
            svg,
            `<path d="M0 -0.5 C 0.08 -0.3 0.3 -0.02 0.3 0.16 A 0.3 0.3 0 0 1 -0.3 0.16 C -0.3 -0.02 -0.08 -0.3 0 -0.5 Z" fill="#7fd3ff" stroke="#0d1018" stroke-width="0.05"/><path d="M-0.12 0.06 q0 0.12 0.1 0.18" fill="none" stroke="#fff" stroke-width="0.05" stroke-linecap="round"/>`,
          );
        if (k === "speed-lines") {
          let s = 7;
          const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
          let path = "";
          for (let n = 0; n < 44; n++) {
            const a = (n / 44) * Math.PI * 2 + rnd() * 0.08;
            const r0 = 330 + rnd() * 180,
              w = 6 + rnd() * 10;
            const ca = Math.cos(a),
              sa = Math.sin(a);
            path += `M${f1(ca * r0 - sa * w)} ${f1(sa * r0 + ca * w)} L${f1(ca * 1600)} ${f1(sa * 1600)} L${f1(ca * r0 + sa * w)} ${f1(sa * r0 - ca * w)} Z `;
          }
          x.el = add(svg, `<path d="${path}" fill="#f2f3f7" opacity="0.9"/>`);
        }
        if (k === "record-scratch" && fade && fade.parentElement) {
          // the arrow sits with the freeze card, on top of the greyed picture
          const a = document.createElement("div");
          a.style.cssText =
            "position:absolute;left:0;top:0;width:1920px;height:1080px;pointer-events:none;opacity:0";
          a.innerHTML = `<svg width="1920" height="1080" viewBox="0 0 1920 1080" style="overflow:visible"><path data-ar fill="none" stroke="#ffc857" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
          fade.parentElement.insertBefore(a, fade);
          x.el = a;
        }
        if (x.el && k !== "record-scratch") x.el.setAttribute("opacity", "0");
      });
      // a character's head in frame pixels (centre and radius)
      const headAt = (P0) => {
        const R = rig[P0.i];
        if (!R || !R.n || !R.head) return null;
        const F = frameOf(R);
        const hd = nums(R.head.getAttribute("transform"));
        return {
          x: F.x + F.a * (hd[0] || 0),
          y: F.y + F.b * (hd[1] || 0),
          r: P0.S.head * Math.abs(F.b),
          dir: Math.sign(F.a) || 1,
        };
      };
      const drawReactions = (t) => {
        let zoom = 1,
          zx = 960,
          zy = 540;
        // a freeze holds the picture: no punch-in or overlay over it (its own card aside)
        const frozen = rigT(t) !== t;
        reactions.forEach((x) => {
          const k = x.q.type;
          const on =
            t >= x.t0 && t < x.t1 && (!frozen || k === "record-scratch");
          const kk = on
            ? win(t, x.t0, x.t1, k === "big-eyes" ? 0.12 : 0.3, 0.25)
            : 0;
          const H = x.P0 ? headAt(x.P0) : null;
          const zIn = { "big-eyes": 2.2, sweat: 1.7, "speed-lines": 1.15 }[k];
          if (zIn && kk > 0) {
            zoom = 1 + (zIn - 1) * kk;
            zx = H ? H.x : 960;
            zy = H ? H.y + (k === "speed-lines" ? 0 : H.r * 0.4) : 540;
          }
          if (!x.el) return;
          if (k === "record-scratch") {
            const lab = d.labels[x.q.__lab];
            const frz = rigT(t) !== t;
            x.el.style.opacity = on && frz ? "1" : "0";
            if (on && H && lab) {
              const cx = lab.x < H.x ? lab.x + 800 : lab.x + 30;
              const cy = lab.y + 210;
              const ex = H.x - (H.x > cx ? 1 : -1) * H.r * 1.4,
                ey = H.y - H.r * 0.6;
              const mx = (cx + ex) / 2,
                my = Math.min(cy, ey) - 60;
              const ang = Math.atan2(ey - my, ex - mx);
              const hx = (s) => f1(ex - 34 * Math.cos(ang + s)),
                hy = (s) => f1(ey - 34 * Math.sin(ang + s));
              x.el
                .querySelector("[data-ar]")
                .setAttribute(
                  "d",
                  `M${f1(cx)} ${f1(cy)} Q${f1(mx)} ${f1(my)} ${f1(ex)} ${f1(ey)} M${hx(0.5)} ${hy(0.5)} L${f1(ex)} ${f1(ey)} L${hx(-0.5)} ${hy(-0.5)}`,
                );
            }
            return;
          }
          if (kk <= 0 || (x.P0 && !H)) return x.el.setAttribute("opacity", "0");
          x.el.setAttribute("opacity", kk.toFixed(3));
          if (k === "big-eyes") {
            const s = H.r * (0.7 + 0.3 * ease(clamp((t - x.t0) / 0.18)));
            const fx = H.dir > 0 ? H.r * 0.2 : -H.r * 0.2;
            x.el.setAttribute(
              "transform",
              `translate(${f1(H.x + fx)} ${f1(H.y)}) scale(${f1(s * H.dir)} ${f1(s)})`,
            );
            const j = Math.sin(t * 40) * 0.015;
            x.el
              .querySelectorAll("[data-pu]")
              .forEach((p) =>
                p.setAttribute("transform", `translate(${j.toFixed(3)} 0)`),
              );
          } else if (k === "sweat") {
            const s = H.r * 1.05;
            const slide = clamp((t - x.t0 - 0.2) / (x.t1 - x.t0 - 0.2));
            x.el.setAttribute(
              "transform",
              `translate(${f1(H.x - H.dir * H.r * 0.95)} ${f1(H.y - H.r * 0.6 + slide * H.r * 0.9)}) scale(${f1(s)})`,
            );
          } else if (k === "speed-lines") {
            const spin = (t - x.t0) * 0.6;
            x.el.setAttribute(
              "transform",
              `translate(${f1(H ? H.x : 960)} ${f1(H ? H.y : 540)}) rotate(${f1(spin * 57.3 * (Math.floor(t * 12) % 2 ? 1 : -1) * 0.02)}) scale(${(1 + 0.04 * Math.sin(t * 30)).toFixed(3)})`,
            );
          }
        });
        // the punch-in: the head stays put while the world grows around it
        if (world && zoom > 1.0005)
          world.style.transform += ` translate(${f1(zx)}px,${f1(zy)}px) scale(${zoom.toFixed(4)}) translate(${f1(-zx)}px,${f1(-zy)}px)`;
      };

      // per character: the parts the reaches redraw
      const rig = chars.map((ch, i) => {
        const n = node.querySelector(`[data-char="${i}"]`);
        return {
          ch,
          n,
          flip: n && n.querySelector("[data-flip]"),
          head: n && n.querySelector("[data-head]"),
          armF: n && n.querySelector('[data-limb="armF"]'),
          armB: n && n.querySelector('[data-limb="armB"]'),
          held: n && n.querySelector("[data-held]"),
        };
      });
      // frame point -> the character's own drawing coordinates (mirrored when facing left)
      const frameOf = (R) => {
        const tr = nums(R.n.getAttribute("transform"));
        const fl = nums(R.flip.getAttribute("transform"));
        return { x: tr[0] || 0, y: tr[1] || 0, a: fl[0] || 1, b: fl[1] || 1 };
      };
      const toLocal = (F, X0, Y0) => [(X0 - F.x) / F.a, (Y0 - F.y) / F.b];
      // two-bone reach: the shoulder stays, the elbow bends down, the hand goes to the target
      const reach = (R, limb, target, k) => {
        const el = R[limb];
        if (!el || k <= 0.001) return null;
        const pts = nums(el.getAttribute("d"));
        if (pts.length < 6) return null;
        const S = R.ch.S;
        const [sx, sy] = pts;
        const U = S.upper,
          Fo = S.fore;
        let dx = target[0] - sx,
          dy = target[1] - sy;
        const raw = Math.hypot(dx, dy) || 1;
        const dist = clamp(raw, Math.abs(U - Fo) + 1, U + Fo - 0.5);
        dx /= raw;
        dy /= raw;
        const th = Math.atan2(dy, dx);
        const A = Math.acos(
          clamp((U * U + dist * dist - Fo * Fo) / (2 * U * dist), -1, 1),
        );
        const e1 = [sx + U * Math.cos(th + A), sy + U * Math.sin(th + A)];
        const e2 = [sx + U * Math.cos(th - A), sy + U * Math.sin(th - A)];
        const elb = e1[1] >= e2[1] ? e1 : e2;
        const hand = [sx + dx * dist, sy + dy * dist];
        const ex = lerp(pts[2], elb[0], k),
          ey = lerp(pts[3], elb[1], k),
          hx = lerp(pts[4], hand[0], k),
          hy = lerp(pts[5], hand[1], k);
        el.setAttribute(
          "d",
          `M${f1(sx)} ${f1(sy)} L${f1(ex)} ${f1(ey)} L${f1(hx)} ${f1(hy)}`,
        );
        return [hx, hy];
      };
      // body heights in frame pixels for a character standing on the floor
      const heights = (P0) => {
        const S = P0.S,
          s = P0.sc;
        const hip = floor - s * (S.thigh + S.shin);
        return {
          hand: hip - s * S.torso * 0.32,
          chest: hip - s * S.torso * 0.72,
          over: hip - s * (S.torso + S.neck + 2 * S.head) - 6,
        };
      };
      const win = (t, a, b, inn, out) =>
        ease(clamp((t - a) / inn)) * (1 - ease(clamp((t - (b - out)) / out)));

      const drawProps2 = (t) => {
        const tr = rigT(t);
        props2.forEach((q) => {
          // a door swings open on "open" and shuts at the effect's until
          if (q.door) {
            const o = phase(q, "open", t, 0.45, 0.35);
            const k = o ? o.k : 0;
            q.door.setAttribute(
              "transform",
              `translate(-80 0) scale(${(1 - 0.84 * k).toFixed(3)} 1) translate(80 0)`,
            );
          }
          // a car drives off to the right on "drive", wheels turning
          const dr = q.wheels.length ? phase(q, "drive", t, 0.01, 0.01) : null;
          if (dr) {
            const dx = 520 * dr.s * dr.s + 40 * dr.s;
            q.pin.setAttribute("transform", `translate(${f1(dx)} 0)`);
            q.wheels.forEach((w) =>
              w.setAttribute("transform", `rotate(${f1((dx / 36) * 57.3)})`),
            );
          }
          // a rocket shakes, lights up and climbs out of the frame on "launch"
          if (q.flm) {
            const l = phase(q, "launch", t, 0.01, 0.01);
            if (l) {
              const s = Math.max(0, l.s - 0.5);
              const dy = -(380 * s * s + 60 * s);
              const sh = l.s < 0.7 ? Math.sin(tr * 50) * 4 : 0;
              q.pin.setAttribute("transform", `translate(${f1(sh)} ${f1(dy)})`);
              q.flm.setAttribute("opacity", "1");
              q.flm.setAttribute(
                "transform",
                `scale(${(1 + 0.2 * Math.sin(tr * 31)).toFixed(3)} ${(1.1 + 0.5 * clamp(l.s / 0.6) + 0.25 * Math.sin(tr * 23)).toFixed(3)})`,
              );
            } else q.flm.setAttribute("opacity", "0");
          }
          // a bug's legs scuttle; a trophy glints; a chart's trend line draws on
          if (q.legs)
            q.legs.setAttribute(
              "transform",
              `translate(0 -44) skewX(${f1(Math.sin(tr * 16) * 14)}) translate(0 44)`,
            );
          if (q.glint)
            q.glint.setAttribute(
              "opacity",
              (0.35 + 0.65 * Math.max(0, Math.sin(tr * 2.4))).toFixed(3),
            );
          if (q.trend) {
            const k = ease(clamp((t - q.inT - 0.3) / 1));
            q.trend.setAttribute("stroke-dasharray", "320");
            q.trend.setAttribute("stroke-dashoffset", f1(320 * (1 - k)));
          }
          // money rain: bills tumble down over the prop
          if (q.bills) {
            const r = phase(q, "rain", t, 0.3, 0.4);
            q.bills.forEach((b) => {
              if (!r || r.k <= 0) return b.el.setAttribute("opacity", "0");
              const ph = (r.s * 0.45 * b.sp + b.ph) % 1;
              b.el.setAttribute("opacity", (r.k * (1 - ph * 0.3)).toFixed(3));
              b.el.setAttribute(
                "transform",
                `translate(${f1(b.x + Math.sin(tr * 2 + b.ph * 6) * 30)} ${f1(-760 + ph * 760)}) rotate(${f1(Math.sin(tr * 3 + b.ph * 9) * 50)})`,
              );
            });
          }
        });
        // round-two props in a hand: drawn over the rig's placeholder (it redraws on a change)
        plan.forEach((P0) => {
          const R = rig[P0.i];
          if (!R || !R.held) return;
          const v = heldAt(P0, t);
          const o = typeof v === "string" ? { kind: v } : v;
          if (!o || !PROPS2[o.kind] || R.held.querySelector("[data-sp]"))
            return;
          R.held.innerHTML = `<g data-sp transform="scale(${HOLD[o.kind]})">${PROPS2[o.kind](o)}</g>`;
        });
      };

      return (t) => {
        draw(t);
        drawProps2(t);
        drawReactions(t);
        const tr = rigT(t);
        actions.forEach((act) => {
          const { A, B, kind } = act;
          const RA = rig[A.i],
            RB = rig[B.i];
          if (!RA.n || !RB.n) return;
          const FA = frameOf(RA),
            FB = frameOf(RB);
          // mid-turn (facing edge-on), the arms stay as the rig drew them
          const ok = (F) => Math.abs(F.a) > 0.3 * Math.abs(F.b);
          const hA = heights(A),
            hB = heights(B);
          const live = tr >= act.t0 - 0.01 && tr < act.t1 + 0.4;
          if (act.el)
            act.el.setAttribute(
              "opacity",
              (kind === "call"
                ? win(tr, act.t0, act.t1, 0.35, 0.35)
                : win(tr, act.tArr - 0.2, act.t1 + 0.3, 0.3, 0.3)
              ).toFixed(3),
            );
          if (act.star) {
            const k = clamp((tr - act.tc) / 0.3);
            const on = tr >= act.tc && tr < act.tc + 0.3;
            act.star.setAttribute("opacity", on ? (1 - k).toFixed(3) : "0");
            act.star.setAttribute(
              "transform",
              `translate(${f1(act.m)} ${f1((hA.over + hB.over) / 2 - 30)}) scale(${(0.6 + 0.8 * k).toFixed(3)})`,
            );
          }
          if (!live) return;
          const hold = (R, F, hand) => {
            if (!hand || !R.held || !R.held.firstChild) return;
            const v = heldAt(R === RA ? A : B, t);
            if (!v) return;
            R.held.setAttribute(
              "transform",
              `translate(${f1(hand[0])} ${f1(hand[1] + heldDrop(v))})`,
            );
          };
          const both = (fn) => {
            [
              [RA, FA, A, 1],
              [RB, FB, B, -1],
            ].forEach(([R, F, P0, sgn]) => ok(F) && fn(R, F, P0, sgn));
          };
          if (kind === "handshake") {
            const k = win(tr, act.tArr, act.t1, 0.3, 0.3);
            const pump =
              12 *
              Math.sin((tr - act.tArr) * 14) *
              clamp((tr - act.tArr - 0.3) / 0.2);
            const y = (hA.hand + hB.hand) / 2 + pump;
            both((R, F, P0, sgn) =>
              hold(
                R,
                F,
                reach(R, "armF", toLocal(F, act.m - act.side * sgn * 4, y), k),
              ),
            );
          } else if (kind === "high-five") {
            const k = win(tr, act.tArr, act.t1, 0.3, 0.35);
            const y = (hA.over + hB.over) / 2;
            const near = 30 * (1 - clamp((tr - act.tArr) / 0.35));
            // a hand that holds something stays down; the other one slaps
            both((R, F, P0, sgn) => {
              const free = !heldAt(P0, t);
              const hand = reach(
                R,
                free ? "armF" : "armB",
                toLocal(F, act.m - act.side * sgn * (near + 4), y),
                k,
              );
              if (free) hold(R, F, hand);
            });
          } else if (kind === "hand-over") {
            const y = (hA.hand + hB.hand) / 2 - 10;
            if (ok(FA))
              hold(
                RA,
                FA,
                reach(
                  RA,
                  "armF",
                  toLocal(FA, act.m - act.side * 10, y),
                  win(tr, act.tArr, act.tx + 0.35, 0.3, 0.3),
                ),
              );
            if (ok(FB))
              hold(
                RB,
                FB,
                reach(
                  RB,
                  "armF",
                  toLocal(FB, act.m + act.side * 10, y),
                  win(tr, act.tArr + 0.15, act.tx + 0.6, 0.3, 0.4),
                ),
              );
          } else if (kind === "push") {
            const k = win(tr, act.tArr, act.tp + 0.45, 0.14, 0.3);
            if (ok(FA)) {
              const px = FB.x - act.side * 20;
              hold(RA, FA, reach(RA, "armF", toLocal(FA, px, hB.chest), k));
              reach(RA, "armB", toLocal(FA, px, hB.chest + 24), k);
            }
          } else if (kind === "hug") {
            const k = win(tr, act.tArr, act.t1, 0.35, 0.35);
            const sway = 3 * Math.sin((tr - act.tArr) * 3);
            both((R, F, P0, sgn) => {
              const O = sgn > 0 ? FB : FA,
                h = sgn > 0 ? hB : hA,
                dir = sgn > 0 ? act.side : -act.side;
              hold(
                R,
                F,
                reach(R, "armF", toLocal(F, O.x + dir * 26 + sway, h.chest), k),
              );
              reach(
                R,
                "armB",
                toLocal(F, O.x + dir * 12 + sway, h.chest + 30),
                k,
              );
            });
          } else if (kind === "call") {
            const k = win(tr, act.t0, act.t1, 0.35, 0.35);
            both((R, F, P0) => {
              const hd = nums(R.head && R.head.getAttribute("transform"));
              const r = P0.S.head;
              hold(
                R,
                F,
                reach(R, "armF", [hd[0] + r * 1.0, hd[1] + r * 1.1], k),
              );
            });
            // signal waves by the phone of whoever is talking
            let who = null;
            for (const l of c.lines)
              if (t >= l.start && t <= l.end) who = l.who;
            const P0 = who === A.id ? A : who === B.id ? B : null;
            if (act.waves) {
              if (P0 && k > 0.5) {
                const F = P0 === A ? FA : FB;
                const R = rig[P0.i];
                const hd = nums(R.head && R.head.getAttribute("transform"));
                const r = P0.S.head;
                const gx = F.x + F.a * (hd[0] + r * 1.5),
                  gy = F.y + F.b * (hd[1] + r * 0.1);
                act.waves.setAttribute(
                  "transform",
                  `translate(${f1(gx)} ${f1(gy)}) scale(${(Math.sign(F.a) * (0.9 + 0.15 * Math.sin(t * 9))).toFixed(3)} 1)`,
                );
                act.waves.setAttribute("opacity", "0.85");
              } else act.waves.setAttribute("opacity", "0");
            }
          }
        });
      };
    },
  });
  // for the planner and tests: the vocabulary the add-on understands
  window.SKIT_PLUS = {
    actions: Object.keys(ACT),
    reactions: ["big-eyes", "sweat", "record-scratch", "shake", "speed-lines"],
    props: Object.keys(PROPS2),
    sets: Object.keys(SETS2),
  };
})();
