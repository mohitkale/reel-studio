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
    // photo-pipeline props: clothes, a bike, a cinema ticket, a tap, a jar, a bin, a camera, a map pin, a suitcase, a film strip
    shirt: `<path d="M8.5 3.5 4 6l-2 4.5 3.2 1.6L6.5 10v10.5h11V10l1.3 2.1L22 10.5 20 6l-4.5-2.5a3.5 3.5 0 0 1-7 0Z"/>`,
    bike: `<circle cx="5.5" cy="16.5" r="3.8"/><circle cx="18.5" cy="16.5" r="3.8"/><path d="M5.5 16.5 9.5 8.5h6.5l2.5 8M9.5 8.5l3.5 8h-7.5M15 5.5h2.5"/>`,
    ticket: `<path d="M3 7.5V5h18v2.5a2.5 2.5 0 0 0 0 5V19H3v-6.5a2.5 2.5 0 0 0 0-5Z"/><path d="M15 5v14" stroke-dasharray="2 2.2"/>`,
    faucet: `<path d="M3 9.5h9a4 4 0 0 1 4 4V15"/><path d="M3 13h7.5a2 2 0 0 1 2 2"/><path d="M9 9.5V6M6.5 6h5"/><path d="M16 18.5v.5M16 21.5v.5"/>`,
    jar: `<rect x="7" y="2.5" width="10" height="3" rx="1"/><path d="M7.5 5.5c-2 1.5-2.5 3-2.5 5V19a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 19v-8.5c0-2-.5-3.5-2.5-5"/><circle cx="12" cy="15" r="2.5"/>`,
    trash: `<path d="M4 6.5h16M9.5 6.5V4h5v2.5"/><path d="M6 6.5l1 14h10l1-14"/><path d="M10 10.5v6.5M14 10.5v6.5"/>`,
    camera: `<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.6-2.5h6.8L17 7h2.5A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z"/><circle cx="12" cy="13.2" r="3.6"/>`,
    pin: `<path d="M12 21.5s-6.5-6.4-6.5-11.5a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11.5-6.5 11.5Z"/><circle cx="12" cy="10" r="2.4"/>`,
    suitcase: `<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4.5h6V7M3 12.5h18"/>`,
    film: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>`,
    // launch-day props: a trophy, a gift, a flag, a bulb, a funnel, a calendar, an eye, a star, switches, a clipboard, a brick wall, a gate, a moon, a bank, an update arrow
    trophy: `<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M9.5 17h5v3.5h-5Z"/>`,
    gift: `<rect x="3.5" y="9" width="17" height="4" rx="1"/><path d="M5 13v7.5h14V13M12 9v11.5"/><path d="M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9c2 0 5.5-.5 5.5-1.5S13.5 5.5 12 9Z"/>`,
    flag: `<path d="M5 21V4"/><path d="M5 4.5c4-2 7 2 13 0v9c-6 2-9-2-13 0"/>`,
    bulb: `<path d="M9 17.5h6M10 21h4"/><path d="M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.4-1 3h-5c0-1.6-.2-2.4-1-3Z"/>`,
    funnel: `<path d="M3.5 4.5h17l-6.5 8v6.5l-4 2v-8.5Z"/>`,
    calendar: `<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>`,
    eye: `<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>`,
    star: `<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8Z"/>`,
    toggle: `<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="17" cy="12" r="3" fill="currentColor" stroke="none"/>`,
    "toggle-off": `<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="7" cy="12" r="3"/>`,
    clipboard: `<rect x="5" y="4.5" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>`,
    wall: `<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9.3h18M3 14.6h18M9 4v5.3M15 4v5.3M6 9.3v5.3M12 9.3v5.3M18 9.3v5.3M9 14.6V20M15 14.6V20"/>`,
    gate: `<path d="M3 21V8M21 21V8M3 8a9 9 0 0 1 18 0"/><path d="M7.5 21V5.2M12 21V3M16.5 21V5.2M3 21h18"/>`,
    moon: `<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>`,
    bank: `<path d="M3 9.5 12 4l9 5.5Z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/>`,
    update: `<path d="M20 11a8 8 0 0 0-14.6-4.5M4 13a8 8 0 0 0 14.6 4.5"/><path d="M5 3v4h4M19 21v-4h-4"/>`,
    // dispute props: the scales of justice, a judge's gavel, a case folder
    scales: `<path d="M12 3.5v17M7.5 20.5h9M4.5 7h15M12 3.5l-1 1.5h2Z"/><path d="M6.5 7 3.5 13.5a3 3 0 0 0 6 0Z"/><path d="M17.5 7l-3 6.5a3 3 0 0 0 6 0Z"/>`,
    gavel: `<path d="m13.5 4.5 6 6M10.5 7.5l6 6M12 6l5.5 5.5"/><path d="m11.2 9.8-7.7 7.7a1.6 1.6 0 0 0 2.3 2.3l7.7-7.7"/><path d="M13 20.5h8"/>`,
    check: `<circle cx="12" cy="12" r="9"/><path d="m7.8 12.4 3 3 5.4-6.2"/>`,
    folder: `<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.8l2 2.5h8.2A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z"/><path d="M7 12.5h10M7 16h6"/>`,
    // incident props: a database cylinder, a fire, a toaster, a cloud (and a sad one: the error page)
    database: `<ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>`,
    fire: `<path d="M12 21.5c-4 0-6.5-2.7-6.5-6.3 0-3.6 2.7-5.6 3.6-9.2 1.4 1.4 2 3 2 4.6 1-.9 1.7-2.4 1.6-4.4 3 2 5.8 5.4 5.8 9 0 3.6-2.5 6.3-6.5 6.3Z"/><path d="M12 21.5c-1.7 0-2.8-1.1-2.8-2.7 0-1.7 1.4-2.6 2.1-4.3 1.6 1 3.5 2.6 3.5 4.3 0 1.6-1.1 2.7-2.8 2.7Z"/>`,
    toaster: `<path d="M8 9V5.5A1.5 1.5 0 0 1 9.5 4 1.5 1.5 0 0 1 11 5.5V9M13 9V5.5A1.5 1.5 0 0 1 14.5 4 1.5 1.5 0 0 1 16 5.5V9"/><rect x="3" y="9" width="18" height="10" rx="3"/><path d="M21 13h1.5M6 21.5V19M18 21.5V19"/>`,
    cloud: `<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.3 4.6 4.6 0 0 0 7 18.5Z"/>`,
    "cloud-sad": `<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.3 4.6 4.6 0 0 0 7 18.5Z"/><circle cx="10" cy="13" r="0.8" fill="currentColor" stroke="none"/><circle cx="14.4" cy="13" r="0.8" fill="currentColor" stroke="none"/><path d="M10.4 16.4a2.8 2.8 0 0 1 3.6 0"/>`,
    // disaster-recovery props: a house, a safe, a spare tyre, a car, a monkey, an exit door, a stopwatch, a rocket, a tape cartridge
    house: `<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>`,
    safe: `<rect x="3.5" y="3.5" width="17" height="16" rx="2"/><circle cx="12" cy="11.5" r="4"/><path d="M12 9v2.5l1.6 1.2M6 19.5v1.5M18 19.5v1.5M3.5 8h-1M3.5 15h-1"/>`,
    tyre: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21"/>`,
    car: `<path d="M3 16.5v-3.5l2-4.5a2 2 0 0 1 1.8-1.2h10.4a2 2 0 0 1 1.8 1.2l2 4.5v3.5Z"/><path d="M5 13h14"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>`,
    monkey: `<circle cx="12" cy="11" r="6.5"/><circle cx="4.5" cy="10" r="2.2"/><circle cx="19.5" cy="10" r="2.2"/><path d="M8.5 13.5c0-1.8 1.6-2.6 3.5-2.6s3.5.8 3.5 2.6-1.6 2.9-3.5 2.9-3.5-1.1-3.5-2.9Z"/><circle cx="10" cy="8.8" r="0.9" fill="currentColor" stroke="none"/><circle cx="14" cy="8.8" r="0.9" fill="currentColor" stroke="none"/><path d="M10.6 14.4a2 2 0 0 0 2.8 0M9 17.5l-1 4M15 17.5l1 4"/>`,
    exit: `<path d="M13 3.5H5.5v17H13"/><path d="M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"/>`,
    stopwatch: `<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 2.5h4M12 2.5V6M18.2 7.3l1.5-1.5"/>`,
    rocket: `<path d="M12 2.5c3.5 2.5 5 6.5 4.5 11.5h-9C7 9 8.5 5 12 2.5Z"/><circle cx="12" cy="9" r="1.8"/><path d="M7.5 12.5 4.5 16v2.5l3.5-2M16.5 12.5l3 3.5v2.5l-3.5-2M10 17.5 12 21.5l2-4"/>`,
    tape: `<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="8" cy="12" r="2.6"/><circle cx="16" cy="12" r="2.6"/><path d="M8 14.6h8"/>`,
  });

  // "#rrggbb" -> [r, g, b] (anything else is white), and a mix of two of them.
  const rgbOf = (hex) => {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return [255, 255, 255];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mixRgb = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const rgba = (c, a) =>
    `rgba(${c.map((v) => Math.round(v)).join(",")},${a == null ? 1 : +a.toFixed(3)})`;
  // A small seeded random source, so a drawn shape is the same every render.
  const seeded = (seed) => {
    let s = (seed | 0) ^ 0x9e3779b9;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Rough continents as ellipses [lon, lat, rx, ry], shared by the world map and the globe.
  const WORLD_BL = [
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

  // Typed text (`typed` on text and title): the characters appear one by one, with a caret.
  // The layout is fixed from the start (untyped characters are hidden, not removed).
  const typer = (box, e, c) => {
    if (!box || !e.typed) return null;
    const o = e.typed === true ? {} : e.typed;
    const chars = [];
    const walk = (n) => {
      Array.from(n.childNodes).forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          Array.from(ch.nodeValue).forEach((s) => {
            const sp = document.createElement("span");
            sp.textContent = s;
            sp.style.visibility = "hidden";
            frag.appendChild(sp);
            chars.push(sp);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1 && ch.tagName !== "BR") walk(ch);
      });
    };
    walk(box);
    if (!chars.length) return null;
    if (getComputedStyle(box).position === "static")
      box.style.position = "relative";
    const caret = o.caret === false ? null : document.createElement("i");
    if (caret) {
      caret.style.cssText = `position:absolute;left:0;top:0;width:${Math.max(2, Math.round(parseFloat(getComputedStyle(box).fontSize) * 0.06))}px;height:1em;background:${c.color(e.caretColor || e.color, "#f2f3f7")};opacity:0`;
      box.appendChild(caret);
    }
    const start = c.T(o.at, c.tIn + 0.1);
    const cps = o.cps || 28;
    const done = start + chars.length / cps;
    return (t) => {
      const n = Math.max(
        0,
        Math.min(chars.length, Math.floor((t - start) * cps + 1e-6)),
      );
      chars.forEach(
        (sp, i) => (sp.style.visibility = i < n ? "visible" : "hidden"),
      );
      if (!caret) return;
      const last = chars[Math.max(0, n - 1)];
      const typing = t >= start - 0.3 && t < done + 0.9;
      const blink = t < done ? 1 : Math.floor((t - done) * 3) % 2 ? 0 : 1;
      caret.style.opacity = typing ? String(blink) : "0";
      if (typing) {
        caret.style.left = `${(n ? last.offsetLeft + last.offsetWidth : last.offsetLeft) + 2}px`;
        caret.style.top = `${last.offsetTop + last.offsetHeight * 0.08}px`;
        caret.style.height = `${(last.offsetHeight * 0.84).toFixed(1)}px`;
      }
    };
  };

  window.COMPOSE_TYPER = typer;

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
      const typer = window.COMPOSE_TYPER(
        node.querySelector(`.${c.p}-title`),
        e,
        c,
      );
      return (t) => {
        bars.forEach((b, i) => {
          b.style.transform = `scaleX(${c.tw(t, at + i * 0.15, at + i * 0.15 + 0.3, c.E.out3).toFixed(3)})`;
        });
        if (typer) typer(t);
      };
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
      // tone: a card's accent (border, tint, icon, tag, title, glow) blends to a new colour on a beat
      const tones = (e.tone || [])
        .map((k) => ({
          t: c.T(k.at, c.tIn),
          col: rgbOf(c.color(k.color, "#ffc857")),
          item: k.item,
        }))
        .sort((a, b) => a.t - b.t);
      const toned = cards.map((card, i) => {
        const keys = tones.filter((k) => k.item == null || k.item === i);
        if (!keys.length) return null;
        const it = e.items[i];
        return {
          keys,
          from: rgbOf(c.color(it.color, "#ffc857")),
          title:
            !it.titleColor && !e.titleColor && it.color !== "gradient"
              ? card.querySelector(`.${c.p}-ct`)
              : null,
          ci: card.querySelector(`.${c.p}-ci`),
          letter: !!it.letter,
          tag: card.querySelector(`.${c.p}-ctag`),
          dots: Array.from(card.querySelectorAll("li i")),
          glow: card.lastElementChild,
        };
      });
      const tone = (card, z, t) => {
        let col = z.from,
          m = 0;
        z.keys.forEach((k) => {
          const q = c.tw(t, k.t, k.t + 0.5, c.E.io3);
          col = mixRgb(col, k.col, q);
          m = Math.max(m, q);
        });
        const bd = mixRgb([255, 255, 255], col, m);
        card.style.borderColor = rgba(bd, 0.12 + 0.5 * m);
        card.style.background = `linear-gradient(180deg, ${rgba(mixRgb([28, 32, 48], col, 0.22 * m), 0.96)}, ${rgba(mixRgb([14, 16, 26], col, 0.08 * m), 0.96)})`;
        const a = rgba(col);
        if (z.title) z.title.style.color = a;
        if (z.ci) {
          if (z.letter) z.ci.style.background = a;
          else {
            z.ci.style.color = a;
            z.ci.style.borderColor = a;
            z.ci.style.background = rgba(col, 0.16);
          }
        }
        if (z.tag) {
          z.tag.style.color = a;
          z.tag.style.borderColor = a;
        }
        z.dots.forEach((d) => (d.style.background = a));
        z.glow.style.borderColor = a;
        z.glow.style.boxShadow = `0 0 50px ${a}`;
      };
      return (t) =>
        cards.forEach((card, i) => {
          const k = c.tw(t, times[i], times[i] + 0.55, c.E.outExpo);
          const lit = e.highlight && e.highlight.item === i;
          const g = hi != null && lit ? c.tw(t, hi, hi + 0.4) : 0;
          const dim = hi != null && !lit ? 1 - 0.5 * c.tw(t, hi, hi + 0.4) : 1;
          card.style.opacity = (k * dim).toFixed(3);
          card.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px) scale(${(0.96 + 0.04 * k + 0.04 * g).toFixed(3)})`;
          card.lastElementChild.style.opacity = g.toFixed(3);
          if (toned[i]) tone(card, toned[i], t);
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
      .${p}-dfl { position: absolute; font-size: 20px; letter-spacing: 0.3em; color: #9beeff; white-space: nowrap; padding: 2px 14px; background: #061430; transform: translateX(-50%); opacity: 0; }
      .${p}-dcy { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-dspot { position: absolute; opacity: 0; background: linear-gradient(180deg, rgba(255,236,214,0) 0%, rgba(255,236,214,0.07) 40%, rgba(255,236,214,0.2) 100%); clip-path: polygon(43% 0, 57% 0, 100% 100%, 0 100%); }
      .${p}-dpool { position: absolute; opacity: 0; border-radius: 50%; background: radial-gradient(ellipse, rgba(255,236,214,0.3), rgba(255,236,214,0) 70%); }`,
    markup: (e, p, h) => {
      const bp = e.style !== "dark";
      const lock = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path data-sh d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
      const box = frameBox(e);
      // a database cylinder drawn to fill the node's box: a body, two bands and a lit top
      const cyl = (n, W, H) => {
        const col = h.color(n.color, bp ? "#22d3ee" : "#ff4d5e");
        const ry = Math.round(Math.min(H * 0.14, W * 0.2)),
          rx = W / 2 - 1.5;
        const band = (y) =>
          `<path d="M1.5 ${y.toFixed(1)} A${rx} ${ry} 0 0 0 ${W - 1.5} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2" stroke-opacity="0.6"/>`;
        return `<svg class="${p}-dcy" width="${W}" height="${H}" style="filter:drop-shadow(0 0 16px color-mix(in srgb, ${col} 55%, transparent))"><path d="M1.5 ${ry} V${H - ry} A${rx} ${ry} 0 0 0 ${W - 1.5} ${H - ry} V${ry}" fill="color-mix(in srgb, ${col} 16%, #0c1122)" stroke="${col}" stroke-width="3"/>${band(ry + (H - 2 * ry) / 3)}${band(ry + ((H - 2 * ry) * 2) / 3)}<ellipse cx="${W / 2}" cy="${ry}" rx="${rx}" ry="${ry}" fill="color-mix(in srgb, ${col} 30%, #141a30)" stroke="${col}" stroke-width="3"/></svg>`;
      };
      const size = (n) =>
        n.shape === "cylinder"
          ? [n.w || 160, n.h || 170]
          : [n.w || 200, n.h || 64];
      // a spotlight: a cone of light from above, and a pool of light under the box
      const spots = e.nodes
        .map((n, i) => {
          if (n.spot == null) return "";
          const [W, H] = size(n);
          const cw = Math.round(W * 1.9),
            top = Math.max(-200, n.y - 520);
          return `<div class="${p}-dspot" data-spot="${i}" style="left:${n.x + W / 2 - cw / 2}px;top:${top}px;width:${cw}px;height:${n.y + H * 0.92 - top}px"></div><div class="${p}-dpool" data-pool="${i}" style="left:${n.x + W / 2 - cw * 0.6}px;top:${n.y + H * 0.92 - 40}px;width:${cw * 1.2}px;height:80px"></div>`;
        })
        .join("");
      // packets: dots that travel along a link on a beat (one, or a train of `count`)
      const packets = (e.links || [])
        .map((l, i) =>
          (l.packets || [])
            .map((k, j) =>
              Array.from(
                { length: k.count || 1 },
                (_, m) =>
                  `<circle data-pk="${i}:${j}:${m}" r="${k.size || 7}" fill="${h.color(k.color, k.back ? "#3ddc84" : bp ? "#7ff0ff" : "#ffc857")}" opacity="0" style="filter:drop-shadow(0 0 8px ${h.color(k.color, k.back ? "#3ddc84" : bp ? "#7ff0ff" : "#ffc857")})"/>`,
              ).join(""),
            )
            .join(""),
        )
        .join("");
      return (
        spots +
        `<svg class="${p}-dsvg" width="1920" height="1080">${box ? `<rect data-frame x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="10" fill="none" stroke="rgba(155,238,255,0.55)" stroke-width="2" stroke-dasharray="10 9"/>` : ""}${(e.links || []).map((_, i) => `<path data-l="${i}" fill="none" stroke="${bp ? "rgba(34,211,238,0.75)" : "rgba(255,255,255,0.35)"}" stroke-width="3" stroke-linecap="round"/>`).join("")}${packets}</svg>` +
        (box && e.frame.label
          ? `<div class="${p}-dfl mono" style="left:${box.x + box.w / 2}px;top:${box.y + box.h - 14}px">${h.esc(e.frame.label)}</div>`
          : "") +
        e.nodes
          .map((n, i) => {
            const cy = n.shape === "cylinder";
            const [W, H] = size(n);
            const ry = Math.round(Math.min(H * 0.14, W * 0.2));
            const look = cy
              ? `width:${W}px;height:${H}px;padding:${ry * 2}px 8px 0;box-sizing:border-box;background:none;border:none;color:${bp ? "#e8fbff" : "#f2f3f7"};`
              : `${n.w ? `width:${n.w}px;` : ""}${n.h ? `height:${n.h}px;` : ""}`;
            const skin = cy
              ? ""
              : bp
                ? `background:rgba(6,20,48,0.88);border:2px solid ${h.color(n.color, "#22d3ee")};color:#e8fbff;box-shadow:0 0 24px rgba(34,211,238,0.25)`
                : `background:#151a28;border:2px solid ${h.color(n.color, "#2f3650")};color:#f2f3f7`;
            return `<div class="${p}-dn ${n.display ? "bebas" : n.mono === false ? "" : "mono"}" data-n="${i}" style="left:${n.x}px;top:${n.y}px;${look}${n.display ? `font-size:${n.size || 34}px;padding-top:${cy ? ry * 2 + 4 : 4}px;` : n.size ? `font-size:${n.size}px;` : ""}${skin}">${cy ? cyl(n, W, H) : ""}<i class="${p}-dt"${cy ? ' style="display:none"' : ""}></i><span class="${p}-dx"${n.icon && !n.text.trim() ? ` style="color:${h.color(n.color, bp ? "#22d3ee" : "#f2f3f7")}"` : ""}>${n.icon ? (n.text.trim() ? h.icon(n.icon, 28) : h.icon(n.icon, Math.round(Math.min(n.w || 64, n.h || 64) * 0.72), 1.5)) : ""}${n.text.trim() ? h.esc(n.text) : ""}</span>${e.locks ? `<b class="${p}-dl">${lock}</b>` : ""}</div>${n.sub ? `<div class="${p}-dsub serif" data-s="${i}" style="left:${n.x + (n.w || (cy ? W : 200)) / 2 - 130}px;top:${n.y + (cy ? H + 10 : 74)}px">${h.esc(n.sub)}</div>` : ""}`;
          })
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
        // "side": leave from the side facing the other box and arrive at its side, as an S-curve
        const sx = left ? e.nodes[a].x : e.nodes[a].x + aw,
          sy = e.nodes[a].y + ah / 2,
          tx = left ? e.nodes[b].x + bw : e.nodes[b].x,
          ty = e.nodes[b].y + bh / 2;
        const d =
          l.route === "side"
            ? `M${sx} ${sy} C${(sx + tx) / 2} ${sy} ${(sx + tx) / 2} ${ty} ${tx} ${ty}`
            : flat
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
      const spots = Array.from(node.querySelectorAll("[data-spot]")).map(
        (s) => ({
          s,
          pool: node.querySelector(`[data-pool="${s.dataset.spot}"]`),
          t: c.T(e.nodes[+s.dataset.spot].spot, c.tIn),
        }),
      );
      // packets: [link, spec, index in its train] -> a dot gliding along the link's path
      const pk = Array.from(node.querySelectorAll("[data-pk]")).map((el) => {
        const [i, j, m] = el.dataset.pk.split(":").map(Number);
        const k = e.links[i].packets[j];
        const dur = k.dur || 0.7;
        const t0 = c.T(k.at, links[i].t + 0.4) + m * (k.gap || 0.18);
        return {
          el,
          path: paths[i],
          len: links[i].len,
          t0,
          dur,
          back: !!k.back,
          stop: k.stop != null ? k.stop : 1,
          // a train that stops short queues up, each dot a little behind the one ahead
          queue: k.stop != null && k.stop < 1 ? m * 2.4 * (k.size || 7) : 0,
          hold: k.stop != null && k.stop < 1,
        };
      });
      return (t) => {
        spots.forEach(({ s, pool, t: st }) => {
          const k = c.tw(t, st, st + 0.6, c.E.out3);
          s.style.opacity = k.toFixed(3);
          if (pool) pool.style.opacity = k.toFixed(3);
        });
        pk.forEach((q) => {
          if (t < q.t0) {
            q.el.setAttribute("opacity", "0");
            return;
          }
          const u = c.tw(t, q.t0, q.t0 + q.dur, c.E.lin);
          const d = Math.max(0, q.len * q.stop * u - q.queue * u);
          const at = q.back ? q.len - d : d;
          const pt = q.path.getPointAtLength
            ? q.path.getPointAtLength(Math.max(0, Math.min(q.len, at)))
            : { x: 0, y: 0 };
          q.el.setAttribute("cx", pt.x.toFixed(1));
          q.el.setAttribute("cy", pt.y.toFixed(1));
          const fadeIn = c.tw(t, q.t0, q.t0 + 0.12);
          const fadeOut = q.hold
            ? 0
            : c.tw(t, q.t0 + q.dur, q.t0 + q.dur + 0.25);
          q.el.setAttribute("opacity", (fadeIn * (1 - fadeOut)).toFixed(3));
        });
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
      const stops =
        e.scale === "risk"
          ? ["#3ddc84", "#ffc857", "#ff4d5e"]
          : ["#ff4d5e", "#ffc857", "#3ddc84"];
      // optional labels around the arc and a red limit line (e.g. a 1.5% threshold)
      const at = (v, rad) => pt(v / 100, rad).map((n) => n.toFixed(1));
      const labels = (e.ticks || [])
        .map((k) => {
          const [x, y] = at(k.value, R + 52);
          return `<text x="${x}" y="${y}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="24" fill="#9aa3b8">${h.esc(k.label)}</text>`;
        })
        .join("");
      const mark = e.mark
        ? (() => {
            const [x0, y0] = at(e.mark.value, R - 40),
              [x1, y1] = at(e.mark.value, R + 34),
              [lx, ly] = at(e.mark.value, R + 70);
            return `<g data-mark><line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#ff4d5e" stroke-width="8" stroke-linecap="round" style="filter:drop-shadow(0 0 10px #ff4d5e)"/>${e.mark.label ? `<text x="${lx}" y="${ly}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="26" font-weight="700" fill="#ff6b78">${h.esc(e.mark.label)}</text>` : ""}</g>`;
          })()
        : "";
      return `<svg width="${2 * cx}" height="${cy + 90}" style="overflow:visible"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="0.5" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></linearGradient></defs>
        <path d="${arc(R)}" fill="none" stroke="#1e2232" stroke-width="54" stroke-linecap="round"/>
        <path data-fill d="${arc(R)}" fill="none" stroke="url(#${id})" stroke-width="54" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
        ${ticks}${labels}${mark}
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
      const mark = node.querySelector("[data-mark]");
      const markAt = e.mark && e.mark.at ? c.T(e.mark.at, c.tIn) : null;
      const k0 = (e.start || 0) / 100;
      return (t) => {
        if (mark && markAt != null)
          mark.style.opacity = c.tw(t, markAt, markAt + 0.4).toFixed(3);
        const k =
          k0 +
          c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3) *
            (e.value / 100 - k0);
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
      .${p}-bd { display: inline-flex; align-items: center; justify-content: center; gap: 12px; white-space: nowrap; }
      .${p}-bdr { position: absolute; inset: 0; border-radius: 50%; box-sizing: border-box; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#ffc857");
      const size = e.size || 24;
      const blank = !String(e.text).trim();
      if (e.style === "ring") {
        // an outline ring (an alert ring); copies let expanding rings overlap when they repeat
        const x = e.expand || null;
        const n =
          x && x.every
            ? Math.min(6, Math.ceil((x.dur || 1.2) / x.every - 1e-6))
            : 1;
        const S = size * 4,
          bw = Math.max(2, Math.round(size / 8));
        const ring = `<div class="${p}-bdr" data-ring style="border:${bw}px solid ${col};box-shadow:0 0 ${size}px color-mix(in srgb, ${col} 70%, transparent), inset 0 0 ${Math.round(size * 0.7)}px color-mix(in srgb, ${col} 45%, transparent)"></div>`;
        return `<div style="position:relative;width:${S}px;height:${S}px">${ring.repeat(n)}${blank && !e.icon ? "" : `<div class="${p}-bd ${e.font === "sans" ? "" : "bebas"}" style="position:absolute;inset:0;color:${col};font-size:${size * 2}px;padding-top:${blank ? 0 : 6}px">${e.icon ? h.icon(e.icon, size * 2) : ""}${blank ? "" : h.esc(e.text)}</div>`}</div>`;
      }
      const tint = e.style === "circle" && e.color;
      const style =
        e.style === "circle"
          ? `box-sizing:border-box;width:${size * 4}px;height:${size * 4}px;border-radius:50%;background:${tint ? `color-mix(in srgb, ${col} 16%, #0e0c18)` : "#0e0c18"};border:2px solid ${tint ? `color-mix(in srgb, ${col} 70%, transparent)` : "rgba(255,255,255,0.25)"};font-size:${size * 2}px;font-family:'Bebas Neue',sans-serif;padding-top:${blank ? 0 : 6}px;color:${tint ? col : "#f2f3f7"}`
          : e.style === "cta"
            ? `height:${size * 2.7}px;padding:0 ${size * 1.2}px;border-radius:${size * 1.35}px;background:linear-gradient(90deg, #c2410c, #be185d 55%, #6d28d9);color:#fff;font-size:${size * 1.25}px;font-weight:700;box-shadow:0 0 40px rgba(190,24,93,0.45)`
            : `height:${size * 2.1}px;padding:0 ${size * 0.9}px;border-radius:${size * 1.05}px;background:color-mix(in srgb, ${col} 14%, transparent);border:2px solid color-mix(in srgb, ${col} 70%, transparent);color:${col};font-size:${size}px;letter-spacing:0.14em`;
      return `<div class="${p}-bd ${e.font === "sans" ? "" : e.style === "pill" || !e.style ? "mono" : ""}" style="${style}">${e.dot ? `<i style="width:10px;height:10px;border-radius:50%;background:${col};box-shadow:0 0 12px ${col}"></i>` : ""}${e.icon ? h.icon(e.icon, e.style === "circle" && blank ? size * 2 : size * 1.2) : ""}${blank && e.icon ? "" : h.esc(e.text)}</div>`;
    },
    setup: (node, e, c) => {
      if (e.style !== "ring" || !e.expand) return null;
      const rings = Array.from(node.querySelectorAll("[data-ring]"));
      const x = e.expand,
        to = x.to || 3,
        dur = x.dur || 1.2,
        every = x.every || 0;
      const until = x.until != null ? c.T(x.until, null) : null;
      const n = rings.length;
      const bw = Math.max(2, Math.round((e.size || 24) / 8));
      return (t) =>
        rings.forEach((ring, j) => {
          // ring j shows every n-th pulse: pulse k starts at tIn + k * every
          let k = every ? Math.floor((t - c.tIn) / every + 1e-6) : 0;
          if (every) k -= (((k - j) % n) + n) % n;
          const s = c.tIn + k * (every || 0);
          const u = (t - s) / dur;
          const live =
            k >= 0 && t >= s && u <= 1 && (until == null || s < until);
          const sc = 1 + (to - 1) * (live ? c.E.out3(u) : 0);
          ring.style.opacity = live ? Math.pow(1 - u, 1.3).toFixed(3) : "0";
          ring.style.transform = `scale(${sc.toFixed(4)})`;
          // the line stays a hairline as the ring grows (and thins as it fades)
          ring.style.borderWidth = `${((bw * (1.2 - 0.6 * Math.max(0, u))) / sc).toFixed(2)}px`;
        });
    },
  };

  // A framed photo of the series' procedural landscape: a polaroid, a bare image, a feed post or a
  // video frame. It can arrive chunk by chunk, start blurred and sharpen, wear a pixel grid, and
  // carry a label above and a size tag below.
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
      const art = window.GLIMPSE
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
          <path data-twline d="M1120 1170 C1300 1300 1450 1000 1560 860" fill="none" stroke="${tc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 0" style="filter:drop-shadow(0 0 12px ${tc})"/>
          <g transform="translate(1080 1166)"><circle r="52" fill="#0b1a16" stroke="${tc}" stroke-width="6"/><path d="M-30 18 L-12 -22 L6 18 Z M2 18 L18 -12 L34 18 Z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></g></svg>
          <div class="${p}-icegh" data-ghost style="position:absolute;left:92%;top:52%;width:46%;height:46%;opacity:0;filter:hue-rotate(-48deg) saturate(1.5) drop-shadow(0 0 24px ${tc})">${window.ICE.html(`${q}t`)}</div>
          ${e.twin.label ? `<div class="${p}-icetl mono" data-twlab style="position:absolute;left:92%;top:${(52 + 46 * 0.92).toFixed(1)}%;width:46%;text-align:center;font-size:${Math.max(16, Math.round((e.w || 1100) / 46))}px;letter-spacing:0.22em;color:#d8fff0;white-space:nowrap;opacity:0">${h.esc(e.twin.label)}</div>` : ""}`
        : "";
      return `<div class="${p}-ice" style="position:relative;width:${e.w || 1100}px;height:${((e.w || 1100) * 1320) / 1600}px">${html}${armour}${twin}</div>`;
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
        if (twin) {
          // band first, then the tether draws out, then the ghost berg surfaces beside it
          const kb = c.tw(t, twinAt, twinAt + 0.6, c.E.out3);
          twin.style.opacity = kb.toFixed(3);
          twin.style.transform = `translateY(${((1 - kb) * 50).toFixed(1)}px)`;
          const kl = c.tw(t, twinAt + 0.3, twinAt + 1.2, c.E.out3);
          if (twLine) {
            twLine.setAttribute(
              "stroke-dasharray",
              `${(kl * 700).toFixed(1)} 2000`,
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
      // sky: the night can lighten to dawn or day, now or on beats (a dawn layer, a day layer over it)
      const LEVEL = { night: 0, dawn: 1, day: 2 };
      const sky = o.sky
        ? `<div class="${p}-skd" data-sky="1"></div><div class="${p}-skn" data-sky="2"></div>`
        : "";
      return {
        world: "",
        screen: "",
        under: `${sky}${o.grid ? `<div class="${p}-grd"></div>` : ""}${o.lines ? `<div class="${p}-lns"></div>` : ""}${glows(p, o.glows)}`,
        css: `
          .${p}-grd { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px); background-size: 60px 60px; -webkit-mask-image: radial-gradient(ellipse 70% 65% at 50% 50%, #000 30%, transparent 100%); }
          .${p}-lns { position: absolute; left: -100px; top: 0; width: 2120px; height: 1080px; background: repeating-linear-gradient(90deg, rgba(255,210,160,0.025) 0px, rgba(255,210,160,0.025) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 120px); }
          .${p}-skd { position: absolute; inset: 0; opacity: 0; background: linear-gradient(180deg, #121433 0%, #262350 30%, #523c6c 56%, #a05e74 78%, #eb9a6a 100%); }
          .${p}-skn { position: absolute; inset: 0; opacity: 0; background: linear-gradient(180deg, #4b6bb4 0%, #7c90cd 40%, #b7a5cb 70%, #e3b4b0 100%); }
          ${glowCss(p)}`,
        bg: `radial-gradient(ellipse 80% 75% at 50% 45%, ${a} 0%, ${b} 56%, #05060b 100%)`,
        ambience: false,
        setup: o.sky
          ? (root, c) => {
              const dawn = root.querySelector(`.${p}-skd`),
                day = root.querySelector(`.${p}-skn`);
              const keys =
                typeof o.sky === "string"
                  ? [{ t: -1, to: LEVEL[o.sky] || 0, dur: 0.01 }]
                  : o.sky.map((k) => ({
                      t: c.T(k.at, 0),
                      to: LEVEL[k.to] || 0,
                      dur: k.dur || 2.5,
                    }));
              return (t) => {
                let v = 0;
                keys.forEach((k) => {
                  v += (k.to - v) * c.tw(t, k.t, k.t + k.dur, c.E.io3);
                });
                dawn.style.opacity = Math.min(1, v).toFixed(3);
                day.style.opacity = Math.max(0, Math.min(1, v - 1)).toFixed(3);
              };
            }
          : null,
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
