/* STICKMAN: the stickman rig and the `skit` compose element (the stickman series).
   One rig draws every character: head, torso, and arms and legs jointed at the shoulder, elbow,
   hip and knee, in five styles (classic, round, thick, chibi, robot). Poses are joint angles,
   blended in and out on their beats; expressions set the eyes, brows and mouth; the speaker's
   mouth follows the letters of their line (the presenter's twelve mouth shapes), everyone blinks
   and breathes, and listeners turn to whoever is talking. Pure function of time, like every
   compose element, so frames render in any order.
   A skit lays out its own parts in frame pixels: characters stand on `floor` (y, default 820)
   at spots ("left", "center", "right", ... or an x), props stand on the floor too, and the
   five stickman backdrops (office, server-room, coffee-shop, street, stage) share that floor. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const INK = "#0d1018",
    PAPER = "#f2f3f7",
    MOUTH = "#5a1220",
    PALETTE = [
      "#22d3ee",
      "#ff9f43",
      "#a78bff",
      "#3ddc84",
      "#ff5c8a",
      "#ffc857",
    ];
  const clamp = (x, a, b) =>
    Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const R = Math.PI / 180;
  const f1 = (n) => n.toFixed(1);
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  // Identical channel interpolation to the Studio scrubber. Pose keys take
  // precedence over speech gestures. Feet stay planted during a walk.
  function keyedPose(keys, t, walking) {
    const i = keys.findIndex((k) => k.at > t);
    const a = keys[i < 0 ? keys.length - 1 : Math.max(0, i - 1)],
      b = keys[i] || a;
    const u = a === b ? 0 : (t - a.at) / (b.at - a.at);
    const q =
      a.ease === "hold" ? 0 : a.ease === "smooth" ? u * u * (3 - 2 * u) : u;
    const pose = {};
    for (const joint of [
      "aF",
      "aB",
      "eF",
      "eB",
      "hF",
      "hB",
      "kF",
      "kB",
      "lean",
      "head",
    ]) {
      if (walking && /^[hk][FB]$/.test(joint)) continue;
      pose[joint] = lerp(a[joint], b[joint], q);
    }
    return pose;
  }
  // Solve in rig coordinates with angles measured from the down axis.
  function bend(dx, dy, a, b, side) {
    const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 0.001, a + b - 0.001);
    const angle =
      Math.atan2(dx, dy) -
      side * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    return [
      angle / R,
      (side * Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1))) /
        R,
    ];
  }
  // Alternate fixed ground contacts. Distance alone determines the result on seek.
  function stepFeet(distance, length, size, gait) {
    const ratio = gait === "careful" ? .25 : gait === "bounce" ? .36 : .42;
    const steps = Math.max(2,2*Math.ceil(length/(2*size*ratio)));
    const stride = length/steps || 1;
    const stance = Math.max(20,size*Math.sin(10*R));
    const phase = clamp(distance/stride,0,steps);
    const i = Math.min(steps-1,Math.floor(phase)), u=phase-i;
    const lift = Math.sin(u*Math.PI)**2*size*
      (gait === "bounce" ? .24 : gait === "careful" ? .075 : .15);
    // Adjacent intervals share the exact same two landing marks.
    // Stop with the same separated stance as the idle pose.
    const mark = j => j===0 ? -stance : j===steps-1 ? length+stance : (j+.5)*stride;
    const start = i===0 ? stance : mark(i-1);
    const end = i===steps-1 ? length-stance : mark(i+1);
    const plant = [mark(i)-distance,0];
    const swing = [lerp(start,end,u*u*(3-2*u))-distance,lift];
    return i%2 ? [plant,swing] : [swing,plant];
  }
  // Visual beats are closed, original SVG primitives. All animation uses scene time.
  function metaphor(m, time, floor) {
    const t = m.still ? 3 : time;
    const repeat = (n, draw) =>
      Array.from({ length: n }, (_, i) => draw(i)).join("");
    const group = (x, y, body) =>
      `<g transform="translate(${x} ${y})" stroke-linejoin="round" stroke-width="4" stroke="#20273b">${body}</g>`;
    switch (m.kind) {
      case "papers":
        return group(
          m.x,
          floor,
          repeat(13, (i) => {
            const k = clamp((t - 0.1 * i) / 0.36);
            if (!k) return "";
            return `<g transform="translate(${((i % 3) - 1) * 17} ${-i * 24 - 440 * (1 - k)}) rotate(${i % 2 ? 5 : -4})"><rect x="-82" y="-32" width="164" height="32" rx="5" fill="${i % 2 ? "#f7d58a" : "#fff3dd"}"/><path d="M-48 -17h65m12 0h20" stroke="#886344"/></g>`;
          }),
        );
      case "dominoes":
        return group(
          750,
          floor,
          repeat(
            9,
            (i) =>
              `<g transform="translate(${i * 46} 0) rotate(${(i === 8 ? 88 : 48) * clamp((t - 0.38 - i * 0.12) / 0.28)})"><rect x="-12" y="-92" width="24" height="92" rx="5" fill="#fff2ca"/><circle cy="-70" r="4"/><circle cy="-22" r="4"/></g>`,
          ),
        );
      case "fork":
        return group(
          960,
          385,
          [-1, 1]
            .map(
              (s, i) =>
                `<path transform="scale(${s} 1)" d="M0 0v-50l108 -80 -8 -20 75 -5 -28 65 -14 -17L22 -37V0Z" fill="${Math.floor(t * 2) % 2 === i ? "#ffd361" : "#8696b1"}"/>`,
            )
            .join(""),
        );
      case "debug":
        return group(
          960,
          400,
          t < 0.84
            ? '<path d="M-48 0l35 35 62-76" fill="none" stroke="#46e497" stroke-width="16"/>'
            : '<path d="M-36 -36l72 72m-72 0l72 -72" stroke="#ff596e" stroke-width="18"/>',
        );
      case "doors":
        return group(
          960,
          floor,
          repeat(4, (i) =>
            t < i * 0.38
              ? ""
              : `<g transform="translate(${i * 24} 0) scale(${0.72 ** i})"><rect x="-95" y="-350" width="190" height="350" fill="#263549" stroke="#ffc677" stroke-width="10"/><g stroke="#99effb" fill="#263549" stroke-width="8"><circle cx="-51" cy="-155" r="20"/><path d="M-51 -135v76m-24 55l24 -55 24 55m-48 -84l24 -22 34 -15" fill="none"/></g></g>`,
          ),
        );
    }
    return "";
  }
  // ---------- styles: body proportions and how each part is painted ----------
  const STYLES = {
    classic: {
      thigh: 72,
      shin: 70,
      torso: 118,
      neck: 10,
      head: 36,
      upper: 60,
      fore: 56,
      sw: 7,
    },
    round: {
      thigh: 66,
      shin: 64,
      torso: 104,
      neck: 6,
      head: 50,
      upper: 56,
      fore: 52,
      sw: 8,
    },
    thick: {
      thigh: 70,
      shin: 68,
      torso: 112,
      neck: 8,
      head: 40,
      upper: 58,
      fore: 54,
      sw: 15,
    },
    chibi: {
      thigh: 46,
      shin: 44,
      torso: 72,
      neck: 4,
      head: 64,
      upper: 44,
      fore: 40,
      sw: 9,
    },
    robot: {
      thigh: 66,
      shin: 66,
      torso: 110,
      neck: 14,
      head: 42,
      upper: 56,
      fore: 54,
      sw: 10,
    },
  };
  // How a style paints its head and features: [head fill, head outline, feature colour, limb colour]
  const paint = (style, col) =>
    style === "classic"
      ? { head: INK, line: col, face: PAPER, limb: col }
      : style === "round"
        ? { head: col, line: "none", face: INK, limb: col }
        : style === "thick"
          ? { head: col, line: INK, face: INK, limb: col }
          : style === "chibi"
            ? { head: PAPER, line: col, face: INK, limb: col }
            : { head: "#262c40", line: col, face: col, limb: "#9aa0b2" };

  // ---------- poses: joint angles in degrees (0 = straight down, + = forward) ----------
  // aF/eF front arm (shoulder, elbow), aB/eB back arm, hF/kF and hB/kB the legs (knee bends
  // back when negative), lean (torso, + forward), head (tilt, + down), air (lift, px), rot (whole
  // body about the feet; -90 lies on the back).
  const P = (o) =>
    Object.assign(
      {
        aF: 17,
        eF: -7,
        aB: -17,
        eB: 7,
        hF: 10,
        kF: 0,
        hB: -10,
        kB: 0,
        lean: 0,
        head: 0,
        air: 0,
        rot: 0,
      },
      o,
    );
  const walkCycle = (u, speed, big) => {
    const ph = u * speed,
      a = big ? 40 : 26;
    return P({
      hF: a * Math.sin(ph),
      hB: -a * Math.sin(ph),
      kF: -(big ? 70 : 38) * Math.max(0, -Math.cos(ph)) - 4,
      kB: -(big ? 70 : 38) * Math.max(0, Math.cos(ph)) - 4,
      aF: -a * 0.8 * Math.sin(ph) + (big ? 20 : 4),
      aB: a * 0.8 * Math.sin(ph) + (big ? 20 : -4),
      eF: big ? 85 : 14,
      eB: big ? 85 : 14,
      lean: big ? 14 : 3,
    });
  };
  const POSES = {
    stand: () => P({}),
    point: () => P({ aF: 96, eF: -4, aB: -8, lean: 3, head: -3 }),
    wave: (u) => P({ aF: 150, eF: -25 + 28 * Math.sin(u * 11), head: -4 }),
    shrug: () => P({ aF: 40, eF: 115, aB: -40, eB: -115, head: 10, air: 3 }),
    think: () => P({ aF: 55, eF: 160, aB: 28, eB: 72, head: -12, lean: -3 }),
    facepalm: () => P({ aF: 60, eF: 150, aB: -6, head: 22, lean: 10 }),
    type: (u) =>
      P({
        aF: 70,
        eF: 24 + 7 * Math.sin(u * 21),
        aB: 62,
        eB: 30 + 7 * Math.sin(u * 21 + 2),
        head: 10,
        lean: 5,
      }),
    walk: (u) => walkCycle(u, 9, false),
    run: (u) => walkCycle(u, 14, true),
    jump: (u) => {
      if (u < 0.16)
        return P({
          hF: 34,
          kF: -58,
          hB: 28,
          kB: -54,
          aF: -20,
          aB: -40,
          lean: 10,
        });
      if (u < 0.72) {
        const k = (u - 0.16) / 0.56;
        return P({
          air: 120 * Math.sin(Math.PI * k),
          hF: 20,
          kF: -30,
          hB: -10,
          kB: -24,
          aF: 150,
          eF: -10,
          aB: -150,
          eB: 10,
          head: -8,
        });
      }
      if (u < 0.86)
        return P({
          hF: 30,
          kF: -50,
          hB: 24,
          kB: -46,
          aF: 60,
          aB: -60,
          lean: 8,
        });
      return P({});
    },
    celebrate: (u) =>
      P({
        aF: 128,
        eF: 22 + 12 * Math.sin(u * 12),
        aB: -128,
        eB: -22 - 12 * Math.sin(u * 12),
        air: 16 * Math.abs(Math.sin(u * 7)),
        head: -10,
      }),
    fall: (u) => {
      const k = clamp(u / 0.42);
      const bounce =
        u > 0.42 && u < 0.7 ? -8 * Math.sin(((u - 0.42) / 0.28) * Math.PI) : 0;
      return P({
        rot: -90 * k * k + bounce,
        aF: 12 + 83 * k,
        eF: 6 + 9 * k,
        aB: -10 + 80 * k,
        eB: 6 - 21 * k,
        hF: 20 * k,
        hB: -12 * k,
        head: -10 * k,
      });
    },
    sit: () =>
      P({ hF: 88, kF: -88, hB: 82, kB: -82, aF: 34, eF: 46, aB: 24, eB: 40 }),
    hold: () => P({ aF: 42, eF: 58 }),
    // forearms folded across the chest
    cross: () => P({ aF: 20, eF: -112, aB: -14, eB: 104, head: 4 }),
    panic: (u) =>
      P({
        aF: 135 + 10 * Math.sin(u * 16),
        eF: 55,
        aB: -135 - 10 * Math.sin(u * 16 + 1),
        eB: -55,
        air: 4 * Math.abs(Math.sin(u * 14)),
        head: -6,
      }),
  };
  const KEYS = Object.keys(P({}));
  const mix = (a, b, k) => {
    const o = {};
    KEYS.forEach((key) => (o[key] = lerp(a[key], b[key], k)));
    return o;
  };

  // ---------- expressions: eyes, brows (inner, outer lift per side), resting mouth, emote ----------
  const EXPR = {
    neutral: { eyes: "dot", brows: [0, 0, 0, 0], mouth: "line" },
    happy: {
      eyes: "happy",
      brows: [-0.06, -0.06, -0.06, -0.06],
      mouth: "smile",
    },
    confused: {
      eyes: "dot",
      brows: [-0.16, -0.1, 0.06, 0.08],
      mouth: "wavy",
      emote: "?",
    },
    shocked: {
      eyes: "big",
      brows: [-0.2, -0.18, -0.2, -0.18],
      mouth: "O",
      emote: "!",
    },
    smug: { eyes: "half", brows: [0.02, -0.1, 0.05, 0.05], mouth: "smirk" },
    worried: {
      eyes: "dot",
      brows: [-0.16, 0.06, -0.16, 0.06],
      mouth: "wavy",
      emote: "sweat",
    },
    angry: {
      eyes: "dot",
      brows: [0.14, -0.08, 0.14, -0.08],
      mouth: "teeth",
      emote: "vein",
    },
    sad: {
      eyes: "low",
      brows: [-0.14, 0.06, -0.14, 0.06],
      mouth: "frown",
      emote: "tear",
    },
    excited: {
      eyes: "big",
      brows: [-0.16, -0.16, -0.16, -0.16],
      mouth: "grin",
      emote: "sparkle",
    },
    sleepy: {
      eyes: "closed",
      brows: [0.05, 0.05, 0.05, 0.05],
      mouth: "o",
      emote: "zzz",
    },
  };

  // ---------- lip sync: letters to the presenter's twelve mouth shapes [width, height] x head radius ----------
  const VIS = {
    rest: [0.3, 0],
    ah: [0.26, 0.24],
    eh: [0.28, 0.15],
    ee: [0.34, 0.08],
    oh: [0.18, 0.2],
    oo: [0.12, 0.12],
    mbp: [0.28, 0],
    fv: [0.28, 0.05],
    l: [0.24, 0.11],
    sz: [0.3, 0.06],
    r: [0.16, 0.12],
    sh: [0.16, 0.14],
  };
  const LETTER = {};
  const assign = (v, s) => [...s].forEach((ch) => (LETTER[ch] = v));
  assign("ah", "a");
  assign("eh", "ekgqh");
  assign("ee", "iy");
  assign("oh", "o");
  assign("oo", "uw");
  assign("mbp", "mbp");
  assign("fv", "fv");
  assign("l", "lndt");
  assign("sz", "szcx");
  assign("r", "r");
  assign("sh", "j");
  const visemeAt = (text, k) => {
    const i = Math.floor(clamp(k, 0, 0.9999) * text.length);
    const ch = (text[i] || " ").toLowerCase(),
      next = (text[i + 1] || "").toLowerCase();
    if ((ch === "s" || ch === "c") && next === "h") return "sh";
    return LETTER[ch] || "rest";
  };

  // ---------- props: SVG drawn with the origin at the bottom centre ----------
  const PROPS = {
    hourglass: () =>
      '<path d="M-40 -116H40L30 -84 4 -58 30 -32 40 0H-40L-30 -32 -4 -58 -30 -84Z" fill="#c3eee9" stroke="#2a364b" stroke-width="6"/><path d="M-26 -86H26L0 -55ZM-28 -9H28L0 -37Z" fill="#e79327"/>',
    envelope: () =>
      '<rect x="-70" y="-90" width="140" height="90" rx="8" fill="#fff7d9" stroke="#343a55" stroke-width="6"/><path d="M-66 -85L0 -31 66 -85" stroke="#343a55" stroke-width="6" fill="none"/><circle cy="-34" r="12" fill="#d04850"/>',
    battery: () =>
      '<rect x="-34" y="-122" width="68" height="122" rx="12" fill="#243551" stroke="#d6e7ed" stroke-width="5"/><path d="M-15 -132h30" stroke="#697582" stroke-width="12"/><path d="M-23 -20h46" stroke="#ff425a" stroke-width="18"/>',
    books: () =>
      [0, 1, 2, 3]
        .map(
          (i) =>
            `<rect x="${-70 + (i % 2) * 14}" y="${-32 * (i + 1)}" width="133" height="32" rx="7" fill="#fff8df" stroke="${["#3e5675", "#d26743", "#189c9a", "#9e4e72"][i]}" stroke-width="8"/>`,
        )
        .join(""),
    compass: () =>
      '<circle cy="-70" r="64" fill="#ffe9be" stroke="#25354b" stroke-width="8"/><path d="M-35 -30l21 -53 49 -27 -21 53Z" fill="#d64c52"/><circle cy="-70" r="10" fill="#25354b"/>',
    bulb: () =>
      '<path d="M-18 -25Q-19 -45 -40 -70A48 48 0 1 1 40 -70Q19 -45 18 -25Z" fill="#ffd654" stroke="#5f462c" stroke-width="6"/><path d="M-19 -17h38M-14 -5h28" stroke="#8597a4" stroke-width="9"/>',
    laptop: (
      o,
    ) => `<path d="M-90 0 H90 L76 -14 H-76 Z" fill="#3a4152"/><rect x="-74" y="-118" width="148" height="100" rx="8" fill="#1a2033" stroke="#5c6680" stroke-width="4"/>
      <rect data-scr x="-64" y="-108" width="128" height="80" rx="4" fill="#0f2a36"/>
      ${o.text ? `<text x="0" y="-58" text-anchor="middle" font-family="Bebas Neue" font-size="36" fill="#22d3ee" data-scrt style="white-space:normal">${esc(o.text)}</text>` : `<path d="M-52 -92 h50 M-52 -78 h76 M-52 -64 h40 M-52 -50 h62" stroke="#22d3ee" stroke-width="5" stroke-linecap="round" opacity="0.8"/>`}`,
    phone: (
      o,
    ) => `<rect x="-30" y="-110" width="60" height="110" rx="12" fill="#1a2033" stroke="#c9ccd8" stroke-width="4"/><rect data-scr x="-23" y="-98" width="46" height="84" rx="4" fill="#0f2a36"/>
      ${o.text ? `<text x="0" y="-48" text-anchor="middle" font-family="Bebas Neue" font-size="26" fill="#22d3ee" data-scrt style="white-space:normal">${esc(o.text)}</text>` : ""}`,
    server:
      () => `<rect x="-85" y="-340" width="170" height="340" rx="10" fill="#151a26" stroke="#3a4152" stroke-width="4"/>
      ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="-70" y="${-322 + i * 52}" width="140" height="40" rx="4" fill="#1e2536"/><path d="M-58 ${-302 + i * 52} h52" stroke="#3a4152" stroke-width="5"/><circle data-led cx="34" cy="${-302 + i * 52}" r="6" fill="#3ddc84"/><circle data-led cx="54" cy="${-302 + i * 52}" r="6" fill="#3ddc84"/>`).join("")}`,
    padlock: () =>
      `<path data-shk d="M-32 -78 V -108 A32 32 0 0 1 32 -108 V -78" fill="none" stroke="#c9ccd8" stroke-width="12"/><rect x="-50" y="-86" width="100" height="86" rx="14" fill="#ffc857"/><circle cx="0" cy="-48" r="10" fill="#7a4d0a"/><path d="M0 -44 v18" stroke="#7a4d0a" stroke-width="8" stroke-linecap="round"/>`,
    cloud: () =>
      `<path data-cld d="M-90 0 a50 50 0 0 1 4 -98 a62 62 0 0 1 112 -22 a48 48 0 0 1 70 46 a38 38 0 0 1 -6 74 Z" fill="#c8dcff" stroke="#8fb4ff" stroke-width="4"/>`,
    database:
      () => `<path d="M-70 -150 V -20 A70 22 0 0 0 70 -20 V -150" fill="#1a2033" stroke="#22d3ee" stroke-width="5"/><ellipse cx="0" cy="-150" rx="70" ry="22" fill="#22344a" stroke="#22d3ee" stroke-width="5"/>
      <path d="M-70 -105 A70 22 0 0 0 70 -105 M-70 -62 A70 22 0 0 0 70 -62" fill="none" stroke="#22d3ee" stroke-width="3" opacity="0.6"/>`,
    whiteboard: (
      o,
    ) => `<path d="M-200 0 L-180 -150 M200 0 L180 -150" stroke="#8a90a2" stroke-width="8" stroke-linecap="round"/><rect x="-240" y="-480" width="480" height="330" rx="10" fill="#eef0f5" stroke="#9aa0b2" stroke-width="8"/>
      ${(o.lines || []).map((l, i) => `<text data-wl="${i}" x="-210" y="${-414 + i * 62}" font-family="Caveat" font-weight="700" font-size="48" fill="${["#1a4fd6", "#d62436", "#1a1a1a", "#138a4a"][i % 4]}" style="white-space:normal">${esc(typeof l === "string" ? l : l.text)}</text>`).join("")}`,
    coffee:
      () => `<path d="M-30 -70 H30 L24 0 H-24 Z" fill="#f2ebe0" stroke="#cfc3ae" stroke-width="3"/><path d="M30 -56 C46 -56 46 -28 28 -28" fill="none" stroke="#cfc3ae" stroke-width="6"/><rect x="-30" y="-50" width="60" height="16" fill="#a85a14"/>
      <path data-stm d="M-12 -82 C-18 -94 -6 -100 -12 -114 M8 -82 C2 -94 14 -100 8 -114" fill="none" stroke="#f2f3f7" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`,
    desk: () =>
      `<rect x="-210" y="-160" width="420" height="22" rx="6" fill="#6b4a2e"/><rect x="-196" y="-140" width="20" height="140" fill="#4a3220"/><rect x="176" y="-140" width="20" height="140" fill="#4a3220"/><rect x="60" y="-138" width="120" height="90" rx="4" fill="#57391f"/>`,
    plant: () =>
      `<path d="M-34 0 L-42 -70 H42 L34 0 Z" fill="#a85a3a"/><path d="M0 -70 C-10 -130 -60 -150 -70 -120 C-50 -110 -20 -100 0 -70 C10 -140 60 -160 70 -126 C50 -116 20 -104 0 -70 C-4 -150 20 -190 30 -170 C20 -150 8 -120 0 -70" fill="#3ddc84" opacity="0.85"/>`,
    sign: (
      o,
    ) => `<path d="M0 0 V -40" stroke="#8a6a45" stroke-width="10"/><rect x="-110" y="-150" width="220" height="116" rx="10" fill="#f2f3f7" stroke="${o.color || "#ff4d5e"}" stroke-width="6"/>
      <text x="0" y="-74" text-anchor="middle" font-family="Bebas Neue" font-size="${(o.text || "").length > 8 ? 40 : 58}" fill="${o.color || "#ff4d5e"}" style="white-space:normal">${esc(o.text || "")}</text>`,
  };
  // where a held prop sits on the hand, and how big it is held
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
  // a prop's height, for smoke and fire on its top
  const TOP = {
    laptop: 118,
    phone: 110,
    server: 340,
    padlock: 120,
    cloud: 130,
    database: 172,
    whiteboard: 480,
    coffee: 80,
    desk: 160,
    plant: 160,
    sign: 150,
  };

  // ---------- spots on the floor ----------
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

  // Fabric, shading and small silhouettes follow the same articulated joints.
  function hat(c) {
    const ink = "#241e36",
      color = c.col;
    return `<g transform="scale(${c.S.head / 64})" stroke="${ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-59-12 Q-57 53 19 59Q-57 78-59-12" fill="#f5ad81" stroke="none"/>
      <ellipse fill="#f48766" stroke="none" opacity=".58" cx="-32" cy="18" rx="10" ry="5"/>
      ${
        c.i % 2 === 0
          ? `<g transform="rotate(-9)">
      <path fill="#35243b" d="M-47-29Q-80-40-84 3Q-84 14-100 19Q-66 34-55 10Z"/>
      <path d="M-63-25Q-67-86-11-88Q42-91 56-39Z" fill="${color}"/>
      <path d="M-49-47Q-43-72-21-83M-22-43Q-20-67-11-83M7-44Q5-75-3-83M37-44Q29-70 11-82" stroke="#fff0b1" opacity=".44" fill="none"/>
      <circle cx="-21" cy="-90" r="14" fill="#ffcf61"/>
      <rect x="-68" y="-50" width="131" height="26" rx="11" fill="${color}"/>
      <path d="M-55-44H49" stroke="#ffad77" stroke-linecap="round"/>
      <path d="M25-48h22v21H25Z" fill="#ffdc74" stroke-width="2"/>
      </g>`
          : `<g transform="rotate(8)">
      <path d="M-58-15Q-65-60-26-72Q29-91 57-39L64-22Z" fill="${color}"/>
      <path d="M-57-23Q-44-63-12-70Q16-71 21-63Q-27-60-24-23Z" fill="#fff2ad" stroke="none" opacity=".22"/>
      <path d="M-26-37Q70-50 95-32Q105-24 80-22L-24-22Z" fill="#f3bb56"/>
      <path d="M13-61l5 6 8 1-6 5 1 7-8-4-7 4 1-7-6-5 8-1Z" fill="#ffda70" stroke="none"/>
      </g>`
      }
    </g>`;
  }
  function insertArt(v, p) {
    const receipt = v.kind === "receipt";
    const n = v.label.length;
    const label = `<text font-family="Bebas Neue, sans-serif" font-size="${Math.min(receipt ? 65 : 76, (receipt ? 350 : 205) / n)}" text-anchor="middle" y="${receipt ? 26 : 25}" fill="${receipt ? "#b62a41" : "#833a24"}" stroke="none" style="white-space:normal">${esc(v.label)}</text>`;
    return `<g transform="translate(${v.x} ${v.y})"><g data-insert opacity="0">
      <g data-glints fill="#fff6b3">${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36}) translate(0 -${i % 2 ? 93 : 107})" d="M0-13Q1-1 6 0Q1 1 0 13Q-1 1-6 0Q-1-1 0-13"/>`).join("")}</g>
      <g stroke-width="4" stroke-linejoin="round" stroke="#301f38">
      ${
        receipt
          ? `<path fill="#ffe4b6" d="M-121-69H121V69l-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8-11-8-11 8Z"/>
      <path d="M-108-56h216v100h-216z" fill="#fff4d8" stroke="none"/>
      <path d="M-102-25H102M-102 35H102" stroke="#763c40" stroke-dasharray="5 4" stroke-width="2"/>
      <path d="M-98-41h76M-98-35h39M49-41h49M49-35h49" stroke="#a15f46" stroke-width="3"/>
      <path d="M-10-34a5 5 0 0 1 0-10a9 9 0 0 1 17-2a6 6 0 0 1 1 12Z" stroke="none" fill="#c94343"/>`
          : `<defs><linearGradient id="${p}gold" x2=".4" y2="1"><stop stop-color="#fffdb5"/><stop offset=".4" stop-color="#ffce42"/><stop offset=".65" stop-color="#ffac26"/><stop offset="1" stop-color="#ffdf65"/></linearGradient></defs>
       <circle r="71" cy="6" fill="#c56426"/><circle r="71" fill="url(#${p}gold)"/>
       <circle r="57" stroke="#bb6217" fill="none"/><path d="M-53-36Q-39-58-14-63" fill="none" stroke="#fffbd0" stroke-width="6" stroke-linecap="round"/>`
      }
       ${label}
      </g></g></g>`;
  }
  function revealInsert(node, v, t) {
    const bill = v.kind === "receipt";
    const u = v.reduced ? 1 : clamp(t / (bill ? 0.28 : 0.52));
    const k = 1 - (1 - u) ** 3;
    const bounce = Math.sin(u * Math.PI) * (0.48 * (1 - u));
    const angle = bill ? -5 + 26 * (1 - k) : 0;
    const spin = bill
      ? 1
      : Math.max(0.075, Math.abs(Math.cos(Math.PI * 2 * k)));
    node.setAttribute("opacity", t < 0 ? 0 : 1);
    node.setAttribute(
      "transform",
      `translate(0 ${(bill ? -150 : 90) * (1 - k)}) rotate(${angle}) scale(${spin * (k + bounce)} ${k + bounce})`,
    );
    const glints = node.querySelector("[data-glints]");
    glints.setAttribute("opacity", bill ? 0 : 1 - u);
    glints.setAttribute("transform", `scale(${1 + u * 0.6})`);
  }
  X.skit = {
    absolute: true,
    layer: "world",
    css: (p) => `
      .${p}-qsk { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
      .${p}-qsvg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-qtag { position: absolute; top: 0; left: 0; height: 40px; padding: 0 18px; border-radius: 20px; display: flex; align-items: center; gap: 10px;
        background: rgba(10,12,20,0.86); border: 2px solid #3a4152; color: #9aa0b2; font-size: 20px; white-space: nowrap; transform: translateX(-50%); }
      .${p}-qtag i { width: 10px; height: 10px; border-radius: 50%; }
      .${p}-qbub { position: absolute; left: 0; top: 0; max-width: 520px; padding: 14px 26px; border-radius: 30px; background: #f2f3f7; color: #151a26; font-size: 36px; line-height: 1.15; font-weight: 600; text-align: center; opacity: 0; }
      .${p}-qbub::after { content: ""; position: absolute; left: 50%; bottom: -16px; margin-left: -12px; border-left: 12px solid transparent; border-right: 12px solid transparent; border-top: 18px solid #f2f3f7; }
      .${p}-qfrz { position: absolute; inset: 0; opacity: 0; background: radial-gradient(ellipse at 50% 50%, rgba(10,12,20,0) 40%, rgba(10,12,20,0.55) 100%); border: 12px solid rgba(242,243,247,0.9); }
      .${p}-qlab { position: absolute; left: 0; top: 0; width: 760px; padding: 26px 34px 28px; border-radius: 22px; background: rgba(13,16,24,0.94); border: 3px solid #ffc857; box-shadow: 0 30px 70px rgba(0,0,0,0.6); opacity: 0; }
      .${p}-qlk { font-size: 22px; letter-spacing: 0.2em; color: #ffc857; white-space: nowrap; }
      .${p}-qlt { margin-top: 8px; font-size: 76px; color: #f2f3f7; white-space: nowrap; }
      .${p}-qld { margin-top: 8px; font-size: 34px; line-height: 1.25; color: #c9d1e6; }`,
    markup: (e, p) => {
      const castInfo = window.CAST || {};
      const floor = e.floor || 820;
      const chars = (e.cast || []).map((c, i) => {
        const info = Object.assign({}, castInfo[c.id] || {}, c);
        const style = STYLES[info.style] ? info.style : "classic";
        const col = info.color || PALETTE[i % PALETTE.length];
        return {
          id: c.id,
          i,
          style,
          col,
          dressed:
            e.wardrobe && style === "chibi" && !info.appearance && !info.puppet,
          pt:
            e.wardrobe && style === "chibi" && !info.appearance && !info.puppet
              ? {
                  head: "#fff1cc",
                  line: "#241e36",
                  limb: "#241e36",
                  face: "#241e36",
                }
              : paint(style, col),
          appearance: info.appearance,
          puppet: info.puppet,
          S: info.appearance?.proportions
            ? {
                ...STYLES[style],
                head:
                  STYLES[style].head *
                  (info.appearance.proportions === "compact" ? 1.12 : 0.94),
                torso:
                  STYLES[style].torso *
                  (info.appearance.proportions === "compact" ? 0.86 : 1.12),
              }
            : STYLES[style],
          name: info.name || c.id,
        };
      });
      const propSvg = (pr, i) =>
        `<g data-prop="${i}" transform="translate(${pr.x || 960} ${pr.y != null ? pr.y : floor}) scale(${pr.scale || 1})"><g data-pin>${(PROPS[pr.kind] || PROPS.laptop)(pr)}</g><g data-pfx></g></g>`;
      const back = (e.props || [])
        .map((pr, i) => (pr.front ? "" : propSvg(pr, i)))
        .join("");
      const front = (e.props || [])
        .map((pr, i) => (pr.front ? propSvg(pr, i) : ""))
        .join("");
      const charSvg = (c) => {
        const { S, pt, style } = c,
          r = S.head;
        const limb = `stroke="${pt.limb}" stroke-width="${S.sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
        const head =
          style === "robot"
            ? `<rect x="${-r}" y="${-r * 0.9}" width="${2 * r}" height="${1.8 * r}" rx="${r * 0.3}" fill="${pt.head}" stroke="${pt.line}" stroke-width="5"/><path d="M0 ${-r * 0.9} V ${-r * 1.35}" stroke="${pt.limb}" stroke-width="5"/><circle data-ant cx="0" cy="${-r * 1.42}" r="7" fill="${c.col}"/>`
            : `<circle r="${r}" fill="${pt.head}" ${pt.line === "none" ? "" : `stroke="${pt.line}" stroke-width="${style === "chibi" ? 6 : style === "thick" ? 5 : S.sw}"`}/>${style === "chibi" ? `<ellipse data-blsh cx="${r * 0.5}" cy="${r * 0.32}" rx="${r * 0.16}" ry="${r * 0.09}" fill="${c.col}" opacity="0.45"/>` : ""}`;
        const a = c.appearance;
        const hair =
          a?.hair && a.hair !== "none"
            ? `<path data-hair transform="scale(${r})" fill="${a.hairColor || "#583c35"}" d="${a.hair === "curl" ? "M-.96 -.1 Q-1.45 -.77 -.78 -.86 Q-.65 -1.43 -.16 -1 Q.3 -1.48 .62 -.97 Q1.35 -1.02 .91 -.18 Q.56 -.64 .26 -.39 Q-.03 -.72 -.33 -.45 Q-.56 -.82 -.96 -.1Z" : "M-.98 -.03 Q-1.07 -1 .05 -1.07 Q.96 -1.15 .99 -.12 L.57 -.5 -.24 -.46 -.72 -.25Z"}"/>`
            : "";
        const glasses = a?.glasses
          ? `<g data-glasses transform="scale(${r})" stroke="#29344c" stroke-width=".075" fill="none"><circle cx="-.34" cy="-.02" r=".27"/><circle cx=".34" cy="-.02" r=".27"/><path d="M-.07 -.05 Q0 -.13 .07 -.05"/></g>`
          : "";
        const face = `<g data-face fill="none" stroke="${pt.face}" stroke-width="${Math.max(3, r * 0.09).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round">
            <path data-eye="0"/><path data-eye="1"/><path data-brow="0"/><path data-brow="1"/><path data-mouth/></g>`;
        const torso =
          style === "robot"
            ? `<path data-torso fill="#262c40" stroke="${c.col}" stroke-width="5" stroke-linejoin="round"/>`
            : `<path data-torso ${limb}/>`;
        const sleeve = (side) =>
          c.dressed
            ? `<g data-sleeve="${side}" stroke="#241e36" fill="none" stroke-linejoin="round" stroke-linecap="round"><path stroke-width="20"/><path stroke="${c.col}" stroke-width="12"/><circle r="10" fill="#fff1cc" stroke-width="4"/></g>`
            : "";
        const joints =
          style === "robot"
            ? `<g data-joints fill="${c.col}"><circle r="6"/><circle r="6"/><circle r="6"/><circle r="6"/></g>`
            : "";
        const puppet = c.puppet
          ? `<g data-puppet transform="translate(-138 -292) scale(2.2)">${c.puppet.layers.map((l) => `<image data-piece="${l.id}" width="128" height="128" href="data:image/png;base64,${l.png}"/>`).join("")}</g>`
          : "";
        return `<g data-char="${c.i}" opacity="0"><g data-flip><g data-rot>${puppet}${puppet ? '<g opacity="0">' : ""}
            <g data-seat opacity="0"><path d="M-46 0 V -70 M46 0 V -70 M-56 -70 H 56" stroke="#5c6680" stroke-width="8" stroke-linecap="round" fill="none"/></g>
            ${c.dressed ? `<g stroke="#231f39" stroke-width="4" fill="#fff0cc"><path data-shoe="B" d="M-10 0v-11h16q16 0 16 11Z"/><path data-shoe="F" d="M-10 0v-11h16q16 0 16 11Z"/></g>` : ""}<path data-limb="legB" ${limb} opacity="0.85"/><path data-limb="armB" ${limb} opacity="0.85"/>${sleeve("B")}${torso}${c.dressed ? `<path data-jacket stroke="#241e36" stroke-width="58" stroke-linecap="round"/><path data-garment fill="none" stroke="${c.col}" stroke-width="48" stroke-linecap="round"/>` : ""}${a?.clothing ? `<path data-garment fill="none" stroke="${a.fabric || c.col}" stroke-width="${a.clothing === "coat" ? 50 : 37}" stroke-linecap="round"/>` : ""}<path data-limb="legF" ${limb}/>${joints}
            <g data-head>${head}${c.dressed ? hat(c) : hair}${face}${glasses}<g data-emote></g></g>
            <path data-limb="armF" ${limb}/>${sleeve("F")}<g data-held></g>${puppet ? "</g>" : ""}</g></g></g>`;
      };
      const tags =
        e.tags === false
          ? ""
          : chars
              .map(
                (c) =>
                  `<div class="${p}-qtag mono" data-tag="${c.i}"><i style="background:${c.col}"></i>${esc(c.name)}</div>`,
              )
              .join("");
      const bubbles = (e.do || [])
        .map((d, i) =>
          d.say
            ? `<div class="${p}-qbub" data-bub="${i}">${esc(d.say)}</div>`
            : "",
        )
        .join("");
      const labels = (e.labels || [])
        .map(
          (l, i) =>
            `<div class="${p}-qlab" data-lab="${i}" style="left:${l.x != null ? l.x : 580}px;top:${l.y != null ? l.y : 110}px${l.color ? `;border-color:${l.color}` : ""}"><div class="${p}-qlk mono"${l.color ? ` style="color:${l.color}"` : ""}>${esc(l.kicker || "JARGON ALERT")}</div><div class="${p}-qlt bebas">${esc(l.term)}</div>${l.text ? `<div class="${p}-qld">${esc(l.text)}</div>` : ""}</div>`,
        )
        .join("");
      e.__chars = chars;
      return `<div class="${p}-qsk"><div data-qscene style="position:absolute;inset:0"><svg class="${p}-qsvg" width="1920" height="1080" viewBox="0 0 1920 1080" data-layout-allow-overlap data-layout-allow-overflow>
          ${e.wardrobe ? chars.map((c) => `<ellipse data-ground="${c.i}" cy="${floor}" rx="102" ry="15" fill="#181831" opacity=".58"/>`).join("") : ""}<g data-back>${back}</g>${chars.map(charSvg).join("")}<g data-front>${front}</g>${e.insert ? insertArt(e.insert, p) : ""}${e.metaphor ? "<g data-story></g>" : ""}</svg>${tags}${bubbles}</div>
          <div class="${p}-qfrz" data-frz></div>${labels}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const floor = e.floor || 820,
        scale0 = e.scale || 1,
        DUR = c.DUR,
        lines = c.lines || [];
      const chars = e.__chars || [];
      const ids = chars.map((ch) => ch.id);
      const ease = (k) =>
        k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

      // freeze-and-label beats: the rig holds still while a term is defined
      const labels = (e.labels || []).map((l, i) => {
        const a = c.T(l.at, 0);
        const b = l.until != null ? c.T(l.until, a + 3) : a + (l.dur || 3);
        return {
          a,
          b,
          freeze: l.freeze !== false,
          el: $(`[data-lab="${i}"]`),
          who: l.who,
        };
      });
      const rigT = (t) => {
        for (const l of labels) if (l.freeze && t >= l.a && t < l.b) return l.a;
        return t;
      };

      // cues by character, in time order
      const cues = (e.do || [])
        .map((d, i) => ({ d, i, t: c.T(d.at, 0) }))
        .sort((a, b) => a.t - b.t || a.i - b.i);
      const people = chars.map((ch, idx) => {
        const spec = e.cast[idx],
          mine = cues.filter((q) => q.d.who === ch.id);
        const x0 = spotX(spec.at, 300 + idx * 400);
        const sc = (spec.scale || 1) * scale0;
        // walking: segments [t0, t1, from, to], built in time order
        const segs = [];
        const enter = spec.enter
          ? { t: c.T(spec.enter.at, 0), from: spec.enter.from || "left" }
          : null;
        const startX =
          enter && enter.from !== "top"
            ? enter.from === "right"
              ? 2080
              : -160
            : x0;
        const xAt = (t) => {
          let v = startX;
          for (const s of segs) {
            if (t < s.t0) break;
            v =
              t < s.t1
                ? lerp(s.from, s.to, ease((t - s.t0) / (s.t1 - s.t0)))
                : s.to;
          }
          return v;
        };
        const moves = mine
          .filter((q) => q.d.move != null)
          .map((q) => ({
            t: q.t,
            to: spotX(q.d.move, x0),
            run: q.d.pose === "run",
            dur: q.d.dur,
          }));
        if (enter && enter.from !== "top")
          moves.push({ t: enter.t, to: x0, enter: true });
        if (spec.exit)
          moves.push({
            t: c.T(spec.exit.at, DUR),
            to: spec.exit.to === "left" ? -200 : 2120,
            run: !!spec.exit.run,
            exit: true,
          });
        // each walk starts from wherever the last one had got to
        moves
          .sort((a, b) => a.t - b.t || (a.enter ? -1 : 0))
          .forEach((m) => {
            const from = xAt(m.t);
            const dur =
              m.dur ||
              Math.max(
                0.4,
                Math.abs(m.to - from) / (m.run ? 700 : m.enter ? 420 : 380),
              );
            segs.push({
              t0: m.t,
              t1: m.t + dur,
              from,
              to: m.to,
              run: m.run,
              exit: m.exit,
            });
          });
        const walking = (t) => {
          for (const s of segs) if (t >= s.t0 && t < s.t1) return s;
          return null;
        };
        // poses: events [{ t, name, target }], each blended in from where the last one was
        const events = [
          { t: -10, name: spec.pose || "stand", target: spec.target },
        ];
        // "walk" or "run" with a move only sets how they get there
        mine.forEach(
          (q) =>
            q.d.pose &&
            !(
              q.d.move != null &&
              (q.d.pose === "walk" || q.d.pose === "run")
            ) &&
            events.push({ t: q.t, name: q.d.pose, target: q.d.target }),
        );
        const poseFn = (ev) => POSES[ev.name] || POSES.stand;
        const BL = 0.28;
        events.forEach((ev, k) => {
          if (k === 0) return (ev.start = poseFn(ev)(0));
          const pv = events[k - 1];
          const kk = clamp((ev.t - pv.t) / BL);
          ev.start = mix(pv.start, poseFn(pv)(ev.t - pv.t), ease(kk));
        });
        const poseAt = (t) => {
          let ev = events[0];
          for (const v of events) if (v.t <= t) ev = v;
          const k = ev === events[0] ? 1 : ease(clamp((t - ev.t) / BL));
          return { p: mix(ev.start, poseFn(ev)(t - ev.t), k), ev };
        };
        // expressions and held props: the latest cue wins
        const exprs = [{ t: -10, v: spec.expression || "neutral" }].concat(
          mine
            .filter((q) => q.d.expression)
            .map((q) => ({ t: q.t, v: q.d.expression })),
        );
        const holds = [{ t: -10, v: spec.hold || null }].concat(
          mine
            .filter((q) => q.d.hold !== undefined)
            .map((q) => ({ t: q.t, v: q.d.hold === "none" ? null : q.d.hold })),
        );
        const looks = [{ t: -10, v: spec.look || "auto" }].concat(
          mine.filter((q) => q.d.look).map((q) => ({ t: q.t, v: q.d.look })),
        );
        const latest = (list, t) => {
          let v = list[0];
          for (const it of list) if (it.t <= t) v = it;
          return v;
        };
        return {
          ch,
          spec,
          idx,
          sc,
          xAt,
          walking,
          poseAt,
          exprs,
          holds,
          looks,
          latest,
          enter,
          exitAt: spec.exit ? segs.find((s) => s.exit) : null,
          seed: idx * 1.37 + 0.4,
          node: $(`[data-char="${idx}"]`),
        };
      });

      // who is talking at t (the line's `who`), and who talked last
      const speakerAt = (t) => {
        for (const l of lines)
          if (l.who && t >= l.start && t <= l.end)
            return { who: l.who, line: l, live: true };
        let last = null;
        for (const l of lines) if (l.who && l.end < t) last = l;
        return last ? { who: last.who, line: last, live: false } : null;
      };
      // facing (+1 right, -1 left): walking direction, a look cue, pointing, or the conversation
      const facingTarget = (P0, t) => {
        const w = P0.walking(t);
        if (w) return w.to >= w.from ? 1 : -1;
        const me = P0.xAt(t);
        const lk = P0.latest(P0.looks, t).v;
        if (lk === "left") return -1;
        if (lk === "right") return 1;
        const pe = P0.poseAt(t).ev;
        if (pe.target) return pe.target[0] >= me ? 1 : -1;
        if (lk !== "auto" && lk !== "viewer" && ids.includes(lk)) {
          const o = people[ids.indexOf(lk)];
          return o.xAt(t) >= me ? 1 : -1;
        }
        const s = speakerAt(t);
        if (s && s.who !== P0.ch.id && ids.includes(s.who))
          return people[ids.indexOf(s.who)].xAt(t) >= me ? 1 : -1;
        // the speaker (or nobody): face the nearest other character, else the middle of the frame
        let best = null;
        people.forEach((o) => {
          if (o === P0) return;
          const ox = o.xAt(t);
          if (ox < -100 || ox > 2020) return;
          if (best == null || Math.abs(ox - me) < Math.abs(best - me))
            best = ox;
        });
        if (P0.spec.facing && !s) return P0.spec.facing === "left" ? -1 : 1;
        return (best != null ? best : 960) >= me ? 1 : -1;
      };
      // facing keys sampled over the scene, so a turn eases over 0.18 s in any frame order
      people.forEach((P0) => {
        const keys = [];
        let last = null;
        for (let t = 0; t <= DUR + 0.05; t += 0.05) {
          const f = facingTarget(P0, t);
          if (f !== last) keys.push({ t, f });
          last = f;
        }
        P0.facingAt = (t) => {
          let v = keys[0] ? keys[0].f : 1,
            prev = v,
            t0 = -1;
          for (const k of keys)
            if (k.t <= t) {
              prev = v;
              v = k.f;
              t0 = k.t;
            }
          return t0 < 0 ? v : lerp(prev, v, ease(clamp((t - t0) / 0.18)));
        };
      });

      // props: effects on beats
      const props = (e.props || []).map((pr, i) => {
        const g = $(`[data-prop="${i}"]`);
        const fxs = (pr.fx || []).map((f) => ({
          ...f,
          t: c.T(f.at, 0),
          u: f.until != null ? c.T(f.until, DUR) : null,
        }));
        const pfx = g.querySelector("[data-pfx]");
        const top = -(TOP[pr.kind] || 120);
        const rr = c.r;
        // smoke puffs, flames and sparks are built once and moved per frame
        const puffs = fxs.some((f) => f.type === "smoke")
          ? Array.from({ length: 7 }, () => ({
              x: (rr() - 0.5) * 60,
              ph: rr(),
              s: 0.7 + rr() * 0.6,
            }))
          : [];
        const sparks = fxs.some((f) => f.type === "sparks")
          ? Array.from({ length: 8 }, (_, k) => ({
              a: (k / 8) * 6.28 + rr(),
              l: 30 + rr() * 30,
            }))
          : [];
        pfx.innerHTML =
          puffs
            .map(() => `<circle data-puff r="26" fill="#9aa0b2"/>`)
            .join("") +
          (fxs.some((f) => f.type === "fire")
            ? [0, 1, 2]
                .map(
                  (k) =>
                    `<path data-flame="${k}" fill="${["#ff4d5e", "#ff9f43", "#ffc857"][k]}"/>`,
                )
                .join("")
            : "") +
          sparks
            .map(
              () =>
                `<path data-spark stroke="#ffc857" stroke-width="5" stroke-linecap="round"/>`,
            )
            .join("") +
          (fxs.some(
            (f) => f.type === "alarm" || f.type === "ok" || f.type === "glow",
          )
            ? `<ellipse data-halo cx="0" cy="${top / 2}" rx="${Math.max(90, -top * 0.55)}" ry="${-top * 0.6}" fill="none" stroke-width="10" opacity="0"/>`
            : "");
        return {
          pr,
          g,
          fxs,
          puffs,
          sparks,
          top,
          inT: pr.in != null ? c.T(pr.in, 0) : null,
          outT: pr.out != null ? c.T(pr.out, DUR) : null,
          pin: g.querySelector("[data-pin]"),
          leds: Array.from(g.querySelectorAll("[data-led]")),
          shk: g.querySelector("[data-shk]"),
          cld: g.querySelector("[data-cld]"),
          scr: g.querySelector("[data-scr]"),
          stm: g.querySelector("[data-stm]"),
          wl: Array.from(g.querySelectorAll("[data-wl]")).map((n, k) => {
            const l = (pr.lines || [])[k];
            return {
              n,
              t:
                l && typeof l === "object" && l.at != null
                  ? c.T(l.at, 0)
                  : null,
            };
          }),
          puffEls: Array.from(pfx.querySelectorAll("[data-puff]")),
          flameEls: Array.from(pfx.querySelectorAll("[data-flame]")),
          sparkEls: Array.from(pfx.querySelectorAll("[data-spark]")),
          halo: pfx.querySelector("[data-halo]"),
        };
      });
      const active = (fxs, type, t) =>
        fxs
          .filter(
            (f) => f.type === type && t >= f.t && (f.u == null || t < f.u),
          )
          .pop();

      // per-character parts
      people.forEach((P0) => {
        const n = P0.node;
        P0.parts = {
          hair: P0.node.querySelector("[data-hair]"),
          ground: $(`[data-ground="${P0.idx}"]`),
          sleeves: Array.from(n.querySelectorAll("[data-sleeve]")),
          shoes: Array.from(n.querySelectorAll("[data-shoe]")),
          jacket: n.querySelector("[data-jacket]"),
          flip: n.querySelector("[data-flip]"),
          rot: n.querySelector("[data-rot]"),
          seat: n.querySelector("[data-seat]"),
          torso: n.querySelector("[data-torso]"),
          garment: n.querySelector("[data-garment]"),
          pieces: Array.from(n.querySelectorAll("[data-piece]")),
          rigCues: (e.rigActions || [])
            .filter((q) => q.who === P0.ch.id)
            .map((q) => ({ ...q, start: c.T({ line: q.line }, 0) })),
          head: n.querySelector("[data-head]"),
          face: n.querySelector("[data-face]"),
          eyes: Array.from(n.querySelectorAll("[data-eye]")),
          brows: Array.from(n.querySelectorAll("[data-brow]")),
          mouth: n.querySelector("[data-mouth]"),
          emote: n.querySelector("[data-emote]"),
          held: n.querySelector("[data-held]"),
          joints: Array.from(n.querySelectorAll("[data-joints] circle")),
          limbs: Object.fromEntries(
            Array.from(n.querySelectorAll("[data-limb]")).map((l) => [
              l.dataset.limb,
              l,
            ]),
          ),
          tag: $(`[data-tag="${P0.idx}"]`),
        };
        P0.lastHeld = undefined;
        P0.lastEmote = undefined;
      });
      const bubbles = (e.do || [])
        .map((d, i) => {
          if (!d.say) return null;
          const t0 = c.T(d.at, 0);
          let t1 = t0 + (d.dur || 2.4);
          return { el: $(`[data-bub="${i}"]`), t0, t1, who: d.who };
        })
        .filter(Boolean);
      const frz = $("[data-frz]"),
        scene = $("[data-qscene]");
      // a freeze greys the skit and its siblings on the world layer, not the label card
      const frozen = labels.some((l) => l.freeze)
        ? [scene].concat(
            node.parentElement
              ? Array.from(node.parentElement.children).filter(
                  (el) => el !== node && !el.contains(node),
                )
              : [],
          )
        : [];
      // The freeze frame and its term cards go on top of everything, above the
      // screen-layer elements too (a diagram would otherwise cover the card).
      const fade = document.getElementById(`${c.p}-blk`);
      if (fade && fade.parentElement)
        [frz, ...labels.map((l) => l.el)].forEach(
          (el) => el && fade.parentElement.insertBefore(el, fade),
        );

      const emoteSvg = (kind, r, col) => {
        const x = r * 0.95,
          y = -r * 1.05;
        if (kind === "?" || kind === "!")
          return `<text x="${x}" y="${y}" font-family="Bebas Neue" font-size="${r * 1.3}" fill="${kind === "!" ? "#ffc857" : col}" stroke="${INK}" stroke-width="3" paint-order="stroke" style="white-space:normal">${kind}</text>`;
        if (kind === "sweat")
          return `<path d="M${r * 0.95} ${-r * 0.55} q ${r * 0.18} ${r * 0.3} 0 ${r * 0.42} q ${-r * 0.18} ${-r * 0.12} 0 ${-r * 0.42}" fill="#7fd3ff" stroke="${INK}" stroke-width="2"/>`;
        if (kind === "vein")
          return `<g stroke="#ff4d5e" stroke-width="${Math.max(4, r * 0.1)}" fill="none" stroke-linecap="round"><path d="M${x - r * 0.2} ${y + r * 0.12} q ${r * 0.12} ${-r * 0.02} ${r * 0.14} ${-r * 0.16}"/><path d="M${x + r * 0.2} ${y + r * 0.12} q ${-r * 0.12} ${-r * 0.02} ${-r * 0.14} ${-r * 0.16}"/><path d="M${x - r * 0.2} ${y + r * 0.34} q ${r * 0.12} ${r * 0.02} ${r * 0.14} ${r * 0.16}"/><path d="M${x + r * 0.2} ${y + r * 0.34} q ${-r * 0.12} ${r * 0.02} ${-r * 0.14} ${r * 0.16}"/></g>`;
        if (kind === "tear")
          return `<path d="M${r * 0.3} ${r * 0.05} q ${r * 0.1} ${r * 0.2} 0 ${r * 0.28} q ${-r * 0.1} ${-r * 0.08} 0 ${-r * 0.28}" fill="#7fd3ff"/>`;
        if (kind === "sparkle")
          return [
            [x, y, 1],
            [x + r * 0.45, y + r * 0.4, 0.6],
          ]
            .map(
              ([sx, sy, k]) =>
                `<path d="M${sx} ${sy - r * 0.3 * k} Q${sx} ${sy} ${sx + r * 0.3 * k} ${sy} Q${sx} ${sy} ${sx} ${sy + r * 0.3 * k} Q${sx} ${sy} ${sx - r * 0.3 * k} ${sy} Q${sx} ${sy} ${sx} ${sy - r * 0.3 * k}Z" fill="#ffc857"/>`,
            )
            .join("");
        if (kind === "zzz")
          return `<text x="${x}" y="${y}" font-family="Bebas Neue" font-size="${r * 0.8}" fill="${col}" style="white-space:normal">z<tspan dx="4" dy="${-r * 0.3}" font-size="${r * 1.1}">Z</tspan></text>`;
        return "";
      };
      // eye, brow and mouth paths in head units (r), the face turned a little toward `fx`
      const eyeD = (kind, cx, cy, r, side) => {
        const d = r * 0.09;
        if (kind === "closed")
          return {
            d: `M${cx - r * 0.12} ${cy} H ${cx + r * 0.12}`,
            fill: false,
          };
        if (kind === "happy")
          return {
            d: `M${cx - r * 0.12} ${cy + r * 0.04} Q ${cx} ${cy - r * 0.14} ${cx + r * 0.12} ${cy + r * 0.04}`,
            fill: false,
          };
        if (kind === "big")
          return {
            d: `M${cx - r * 0.15} ${cy} a${r * 0.15} ${r * 0.17} 0 1 0 ${r * 0.3} 0 a${r * 0.15} ${r * 0.17} 0 1 0 ${-r * 0.3} 0 M${cx + 0.5} ${cy} h0.1`,
            fill: false,
            big: true,
          };
        if (kind === "half")
          return {
            d: `M${cx - r * 0.13} ${cy - r * 0.02} H ${cx + r * 0.13} M${cx - d} ${cy + r * 0.04} a${d} ${d * 0.7} 0 1 0 ${2 * d} 0`,
            fill: false,
          };
        const y = kind === "low" ? cy + r * 0.06 : cy;
        return {
          d: `M${cx - d} ${y} a${d} ${d} 0 1 0 ${2 * d} 0 a${d} ${d} 0 1 0 ${-2 * d} 0`,
          fill: true,
          side,
        };
      };
      const mouthD = (kind, cx, cy, r) => {
        const w = r * 0.34;
        if (kind === "smile")
          return {
            d: `M${cx - w / 2} ${cy - r * 0.04} Q ${cx} ${cy + r * 0.18} ${cx + w / 2} ${cy - r * 0.04}`,
          };
        if (kind === "grin")
          return {
            d: `M${cx - w * 0.6} ${cy - r * 0.06} Q ${cx} ${cy + r * 0.34} ${cx + w * 0.6} ${cy - r * 0.06} Z`,
            fill: MOUTH,
          };
        if (kind === "frown")
          return {
            d: `M${cx - w / 2} ${cy + r * 0.08} Q ${cx} ${cy - r * 0.1} ${cx + w / 2} ${cy + r * 0.08}`,
          };
        if (kind === "o")
          return {
            d: `M${cx - r * 0.07} ${cy} a${r * 0.07} ${r * 0.07} 0 1 0 ${r * 0.14} 0 a${r * 0.07} ${r * 0.07} 0 1 0 ${-r * 0.14} 0`,
          };
        if (kind === "O")
          return {
            d: `M${cx - r * 0.12} ${cy} a${r * 0.12} ${r * 0.16} 0 1 0 ${r * 0.24} 0 a${r * 0.12} ${r * 0.16} 0 1 0 ${-r * 0.24} 0`,
            fill: MOUTH,
          };
        if (kind === "smirk")
          return {
            d: `M${cx - w / 2} ${cy + r * 0.02} Q ${cx + w * 0.1} ${cy + r * 0.08} ${cx + w / 2} ${cy - r * 0.1}`,
          };
        if (kind === "wavy")
          return {
            d: `M${cx - w / 2} ${cy} Q ${cx - w / 4} ${cy - r * 0.07} ${cx} ${cy} Q ${cx + w / 4} ${cy + r * 0.07} ${cx + w / 2} ${cy}`,
          };
        if (kind === "teeth")
          return {
            d: `M${cx - w / 2} ${cy - r * 0.06} H ${cx + w / 2} V ${cy + r * 0.08} H ${cx - w / 2} Z M${cx - w / 2} ${cy + r * 0.01} H ${cx + w / 2}`,
            fill: PAPER,
          };
        return { d: `M${cx - w / 2} ${cy} H ${cx + w / 2}` };
      };
      const talkD = (v, cx, cy, r) => {
        const [w, h] = VIS[v] || VIS.rest;
        if (h <= 0.001)
          return { d: `M${cx - (w * r) / 2} ${cy} H ${cx + (w * r) / 2}` };
        const rx = (w * r) / 2,
          ry = (h * r) / 2;
        return {
          d: `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0`,
          fill: MOUTH,
        };
      };
      const seg = (a, b, cc) =>
        `M${f1(a[0])} ${f1(a[1])} L${f1(b[0])} ${f1(b[1])}${cc ? ` L${f1(cc[0])} ${f1(cc[1])}` : ""}`;
      const dir = (deg, len) => [
        Math.sin(deg * R) * len,
        Math.cos(deg * R) * len,
      ];

      const insert = $("[data-insert]");
      const revealAt = e.insert ? c.T(e.insert.at, 0) : 0;
      return (t) => {
        const tr = rigT(t);
        if (insert) revealInsert(insert, e.insert, t - revealAt);
        if (e.metaphor)
          $("[data-story]").innerHTML = metaphor(e.metaphor, tr, floor);
        const spk = speakerAt(t);
        people.forEach((P0) => {
          const { S, pt, style, col } = P0.ch,
            parts = P0.parts,
            r = S.head;
          // visibility: off stage before an entrance and after an exit
          let vis = 1;
          if (P0.enter && t < P0.enter.t) vis = 0;
          if (P0.exitAt && t >= P0.exitAt.t1) vis = 0;
          P0.node.setAttribute("opacity", vis);
          if (parts.tag) parts.tag.style.opacity = vis ? "" : "0";
          if (parts.ground) {
            parts.ground.setAttribute("cx", P0.xAt(tr));
            parts.ground.setAttribute("opacity", vis * 0.58);
          }
          if (!vis) return;
          const x = P0.xAt(tr);
          let y = floor;
          if (P0.enter && P0.enter.from === "top") {
            const k = clamp((tr - P0.enter.t) / 0.5);
            y =
              floor -
              700 * (1 - k * k) +
              (k >= 1
                ? -18 *
                  Math.max(
                    0,
                    Math.sin(((tr - P0.enter.t - 0.5) / 0.3) * Math.PI),
                  ) *
                  (tr - P0.enter.t < 0.8 ? 1 : 0)
                : 0);
          }
          // pose, then walking legs over it, then a talking gesture and breathing
          const { p: base, ev } = P0.poseAt(tr);
          let pose = base;
          const w = P0.walking(tr);
          const track = e.tracks?.find((m) => m.actor === P0.ch.id);
          if (w && !["fall","sit","jump"].includes(ev.name) && w.from!==w.to) {
            const size = S.thigh + S.shin;
            const feet = stepFeet(
              Math.abs(x-w.from)/P0.sc,
              Math.abs(w.to-w.from)/P0.sc,
              size,track?.gait ?? (w.run ? "bounce" : "brisk"),
            );
            const height = Math.min(...feet.map(([dx,lift]) =>
              Math.sqrt(Math.max(0,size*size-dx*dx))+lift))-.15;
            pose = {...pose,air:0};
            [pose.hF,pose.kF] = bend(feet[0][0],height-feet[0][1],S.thigh,S.shin,-1);
            [pose.hB,pose.kB] = bend(feet[1][0],height-feet[1][1],S.thigh,S.shin,-1);
            const weight = clamp(Math.min(tr-w.t0,w.t1-tr)/.15);
            pose.lean += weight*(w.run ? 12 : track?.gait==="careful" ? -2 : 4);
            if (["stand","walk","run"].includes(ev.name)) {
              const swing=clamp((feet[1][0]-feet[0][0])/size,-.55,.55);
              const angle=(w.run?67:48)*swing;
              pose.aF=lerp(pose.aF,12+angle,weight);
              pose.aB=lerp(pose.aB,-18-angle,weight);
              pose.eF=lerp(pose.eF,w.run?60:14,weight);
              pose.eB=lerp(pose.eB,w.run?48:10,weight);
            }
          }
          if (track) {
            pose = { ...pose };
            if (track.walk) {
              const t0 = tr - track.walk.at,
                t1 = t0 - track.walk.duration;
              if (t0 < 0 && t0 > -0.22)
                pose.lean -= 7 * Math.sin((-t0 * Math.PI) / 0.22);
              if (t1 >= 0 && t1 < 0.3)
                pose.lean += 6 * Math.sin((t1 * Math.PI) / 0.3);
            }
          }
          const talking = spk && spk.live && spk.who === P0.ch.id && t === tr;
          if (
            talking &&
            (ev.name === "stand" || ev.name === "hold" || ev.name === "sit") &&
            !w
          ) {
            const g = 0.5 + 0.5 * Math.sin(tr * 4.3 + P0.seed);
            if (ev.name === "stand")
              pose = Object.assign({}, pose, {
                aF: pose.aF + 30 * g,
                eF: pose.eF + 40 * g,
              });
            pose = Object.assign({}, pose, {
              head: pose.head + 3 * Math.sin(tr * 9),
            });
          }
          // The chibi shoes are wider than the bare stick-figure feet.
          if (P0.ch.dressed && !w && !track?.keys && ev.name==="stand")
            pose = { ...pose,hF:13,hB:-13 };
          if (P0.ch.dressed && !track) {
            const onPhone = P0.latest(P0.holds, t).v === "phone";
            if (!w && Math.abs(pose.hF - pose.hB) <= 11)
              pose = { ...pose, hF: 13, hB: -13 };
            // Route the forearms around the large head. The phone and hand
            // move together at the rim of the face, including across cuts.
            if (onPhone)
              pose = {
                ...pose,
                aF: 108,
                eF: 24,
                head: pose.head - 6,
                ...(!w ? {hF: 13,hB: -13} : {}),
              };
            else if (ev.name === "celebrate" || ev.name === "panic")
              pose = {
                ...pose,
                aF: Math.min(pose.aF, 106),
                aB: Math.max(pose.aB, -106),
                eF: Math.min(pose.eF, 20),
                eB: Math.max(pose.eB, -20),
              };
          }
          // Start on the first simulated contact. Authored walks and tracks win.
          if (!track && !w && e.impact?.actor === P0.ch.id) {
            const u = tr - e.impact.at;
            if (u >= 0 && u < 1.2) {
              const response = e.impact.reaction === "duck"
                ? P({ hF: 65, kF: -108, hB: 55, kB: -105, lean: 32, aF: 124, aB: 118, head: 12 })
                : POSES[e.impact.reaction](u);
              const weight = Math.min(clamp(u / 0.09), clamp((1.2 - u) / 0.38));
              pose = mix(pose, response, weight * weight * (3 - 2 * weight));
            }
          }
          if (track?.keys)
            pose = { ...pose, ...keyedPose(track.keys, tr, !!w) };
          const breath = Math.sin(tr * 2.3 + P0.seed * 3) * 2;
          // pointing at a frame point: aim the front arm
          const facing = P0.facingAt(tr);
          const fs = facing >= 0 ? 1 : -1;
          // legs: the planted leg sets the hip height
          const ext = (h, k) =>
            S.thigh * Math.cos(h * R) + S.shin * Math.cos((h + k) * R);
          const hipY =
            -Math.max(ext(pose.hF, pose.kF), ext(pose.hB, pose.kB)) - pose.air;
          const hip = [0, hipY];
          const knee = (h) => [
            hip[0] + dir(h, S.thigh)[0],
            hip[1] + dir(h, S.thigh)[1],
          ];
          const foot = (h, k) => {
            const kn = knee(h),
              d = dir(h + k, S.shin);
            return [kn[0] + d[0], kn[1] + d[1]];
          };
          const up = [Math.sin(pose.lean * R), -Math.cos(pose.lean * R)];
          const tl = S.torso + breath * 0.5;
          const neck = [hip[0] + up[0] * tl, hip[1] + up[1] * tl];
          const width = style==="robot" ? 24 : P0.ch.dressed || P0.ch.appearance?.clothing ? 22 : S.torso*.09;
          const shoulder = side => {
            const offset=side==="F"?width:-width;
            return [neck[0]-up[0]*17-up[1]*offset,neck[1]-up[1]*17+up[0]*offset];
          };
          const sh=shoulder("F"), back=shoulder("B");
          if (!track?.keys && ev.name === "point" && ev.target) {
            // aim in the character's own frame (it is mirrored when facing left)
            const wx = ((ev.target[0] - x) * fs) / P0.sc - sh[0],
              wy = (ev.target[1] - y) / P0.sc - sh[1];
            const aim = Math.atan2(wx, wy) / R;
            const k = clamp((tr - ev.t) / 0.28);
            pose = Object.assign({}, pose, {
              aF: lerp(pose.aF, aim, k),
              eF: lerp(pose.eF, 0, k),
            });
          }
          if (track?.reach) {
            const { at, duration, target } = track.reach;
            const u = (tr - at) / duration;
            if (u >= 0 && u <= 1) {
              const [a, b] = bend(
                ((target[0] - x) * fs) / P0.sc - sh[0],
                (target[1] - y) / P0.sc - sh[1],
                S.upper,
                S.fore,
                1,
              );
              const k = ease(clamp(Math.min(u, 1 - u) * 4));
              pose.aF += (((a - pose.aF + 540) % 360) - 180) * k;
              pose.eF = lerp(pose.eF, b, k);
            }
          }
          const elbow = (a, socket=sh) => [
            socket[0] + dir(a, S.upper)[0],
            socket[1] + dir(a, S.upper)[1],
          ];
          const hand = (a, e2, socket=sh) => {
            const el = elbow(a,socket),
              d = dir(a + e2, S.fore);
            return [el[0] + d[0], el[1] + d[1]];
          };
          const L = parts.limbs;
          L.legF.setAttribute(
            "d",
            seg(hip, knee(pose.hF), foot(pose.hF, pose.kF)),
          );
          L.legB.setAttribute(
            "d",
            seg(hip, knee(pose.hB), foot(pose.hB, pose.kB)),
          );
          L.armF.setAttribute(
            "d",
            seg(sh, elbow(pose.aF), hand(pose.aF, pose.eF)),
          );
          L.armB.setAttribute(
            "d",
            seg(back, elbow(pose.aB,back), hand(pose.aB, pose.eB,back)),
          );
          parts.sleeves.forEach((g) => {
            const side = g.dataset.sleeve;
            const d = L["arm" + side].getAttribute("d");
            const end = hand(pose["a" + side], pose["e" + side], shoulder(side));
            g.children[0].setAttribute("d", d);
            g.children[1].setAttribute("d", d);
            g.children[2].setAttribute("cx", end[0]);
            g.children[2].setAttribute("cy", end[1]);
          });
          parts.shoes.forEach((g) => {
            const side = g.dataset.shoe;
            const end = foot(pose["h" + side], pose["k" + side]);
            g.setAttribute("transform", `translate(${end.join(" ")})`);
          });
          if (style === "robot") {
            const nx = -up[1],
              ny = up[0],
              wd = 30;
            const q = [
              [hip[0] + nx * wd * 0.8, hip[1] + ny * wd * 0.8],
              [neck[0] + nx * wd, neck[1] + ny * wd],
              [neck[0] - nx * wd, neck[1] - ny * wd],
              [hip[0] - nx * wd * 0.8, hip[1] - ny * wd * 0.8],
            ];
            parts.torso.setAttribute(
              "d",
              `M${q.map((v) => `${f1(v[0])} ${f1(v[1])}`).join(" L")} Z`,
            );
            [
              elbow(pose.aF),
              knee(pose.hF),
              elbow(pose.aB,back),
              knee(pose.hB),
            ].forEach((j, k) => {
              parts.joints[k].setAttribute("cx", f1(j[0]));
              parts.joints[k].setAttribute("cy", f1(j[1]));
            });
          } else parts.torso.setAttribute("d", seg(hip, neck)+" "+seg(back,sh));
          if (track) {
            const sway = w ? Math.sin((tr - w.t0) * 10 - 0.35) * 3 : 0;
            parts.hair?.setAttribute(
              "transform",
              `rotate(${f1(sway)}) scale(${r})`,
            );
            parts.garment?.setAttribute(
              "transform",
              `rotate(${f1(-sway)} ${f1(neck[0])} ${f1(neck[1])})`,
            );
          }
          if (parts.jacket) parts.jacket.setAttribute("d", seg(hip, neck));
          if (parts.garment) parts.garment.setAttribute("d", seg(hip, neck));
          const hc = [
            neck[0] + up[0] * (S.neck + r),
            neck[1] + up[1] * (S.neck + r),
          ];
          parts.head.setAttribute(
            "transform",
            `translate(${f1(hc[0])} ${f1(hc[1])}) rotate(${f1(pose.head + pose.lean * 0.4)})`,
          );
          parts.seat.setAttribute(
            "opacity",
            ev.name === "sit" && e.seats !== false
              ? clamp((tr - ev.t) / 0.2).toFixed(2)
              : "0",
          );
          const lift = pose.rot
            ? r * 0.9 * Math.abs(Math.sin(pose.rot * R))
            : 0;
          parts.rot.setAttribute(
            "transform",
            `translate(0 ${f1(-lift)}) rotate(${f1(pose.rot)})`,
          );
          P0.node.setAttribute("transform", `translate(${f1(x)} ${f1(y)})`);
          parts.flip.setAttribute(
            "transform",
            `scale(${(facing * P0.sc).toFixed(3)} ${P0.sc.toFixed(3)})`,
          );

          // face: expression, blink, look, and the mouth on this character's lines
          const ex = EXPR[P0.latest(P0.exprs, t).v] || EXPR.neutral;
          const lk = P0.latest(P0.looks, t).v;
          const fx = lk === "viewer" ? 0 : r * 0.2;
          const period = 3.1 + P0.seed * 0.9;
          const blink =
            (tr + P0.seed * 2.3) % period < 0.13 &&
            ex.eyes !== "closed" &&
            ex.eyes !== "happy";
          const eyeKind = blink ? "closed" : ex.eyes;
          [-1, 1].forEach((s, k) => {
            const cx = fx + s * r * 0.32,
              cy = -r * 0.08;
            const eD = eyeD(eyeKind, cx, cy, r);
            parts.eyes[k].setAttribute("d", eD.d);
            parts.eyes[k].setAttribute("fill", eD.fill ? pt.face : "none");
            const b = ex.brows;
            const inner = (k === 0 ? b[0] : b[2]) * r,
              outer = (k === 0 ? b[1] : b[3]) * r,
              by = -r * (P0.ch.dressed ? 0.29 : 0.36);
            parts.brows[k].setAttribute(
              "d",
              `M${f1(fx + s * r * 0.12)} ${f1(by + inner)} L ${f1(fx + s * r * 0.5)} ${f1(by + outer)}`,
            );
          });
          let mo;
          if (P0.ch.puppet) {
            const spec = P0.ch.puppet;
            const explicit = parts.rigCues.findLast(
              (q) => t >= q.start && t < q.start + q.seconds,
            );
            const action = explicit?.action || (talking ? "speak" : ev.name);
            const age = explicit ? t - explicit.start : tr;
            const active = Math.sin(age * 9);
            const transforms = new Map();
            for (const part of spec.parts) {
              const [px, py] = part.pivot;
              let transform = "";
              if (
                part.role === "arm" &&
                (action === "wave" || action === "point")
              )
                transform = `rotate(${action === "point" ? -68 : -40 - 35 * active} ${px} ${py})`;
              if (part.role === "leg" && action === "walk")
                transform = `rotate(${18 * active} ${px} ${py})`;
              const sy =
                part.role === "eyes" && (action === "blink" || t % 3.2 < 0.11)
                  ? action === "blink"
                    ? 0.12 + 0.88 * Math.abs(Math.cos(age * 5))
                    : 0.16
                  : part.role === "mouth" && (action === "speak" || talking)
                    ? 0.45 + 1.15 * Math.abs(active)
                    : 1;
              if (sy !== 1)
                transform = `translate(${px} ${py}) scale(1 ${sy}) translate(${-px} ${-py})`;
              transforms.set(part.layer, transform);
            }
            for (const piece of parts.pieces) {
              const chain = [];
              let parent = piece.dataset.piece;
              for (let depth = 0; parent && depth < 12; depth++) {
                chain.unshift(transforms.get(parent) || "");
                parent = spec.parts.find((p) => p.layer === parent)?.parent;
              }
              if (action === "move")
                chain.unshift(`translate(${6 * Math.sin(age * 3)} 0)`);
              piece.setAttribute("transform", chain.join(" ").trim());
            }
          }
          if (talking) {
            const l = spk.line;
            const tq = Math.floor(t * 12) / 12;
            const k = (tq - l.start) / Math.max(0.1, l.end - l.start);
            mo = talkD(visemeAt(l.text, k), fx, r * 0.42, r);
          } else
            mo = mouthD(e.closedRest ? "smile" : ex.mouth, fx, r * 0.42, r);
          parts.mouth.setAttribute("d", mo.d);
          parts.mouth.setAttribute("fill", mo.fill || "none");
          // emote: shown for a while after the expression changes
          const exCue = P0.latest(P0.exprs, t);
          const emAge = t - exCue.t;
          const emKind =
            !P0.ch.dressed && ex.emote && (exCue.t < 0 || emAge < 2.8)
              ? ex.emote
              : null;
          if (emKind !== P0.lastEmote) {
            parts.emote.innerHTML = emKind ? emoteSvg(emKind, r, col) : "";
            P0.lastEmote = emKind;
          }
          if (emKind) {
            const pop = exCue.t < 0 ? 1 : clamp(emAge / 0.25);
            const fade = exCue.t < 0 ? 1 : 1 - clamp((emAge - 2.4) / 0.4);
            parts.emote.setAttribute("opacity", (pop * fade).toFixed(2));
            parts.emote.setAttribute(
              "transform",
              `translate(0 ${f1(Math.sin(tr * 3) * 3 - (emKind === "zzz" ? (tr % 2) * 8 : 0))})`,
            );
          }
          // a held prop sits on the front hand
          const held = P0.latest(P0.holds, t).v;
          const heldKey = held ? JSON.stringify(held) : "";
          if (heldKey !== P0.lastHeld) {
            const o = typeof held === "string" ? { kind: held } : held || {};
            parts.held.innerHTML =
              P0.ch.dressed && held === "phone"
                ? `<g transform="rotate(9)" stroke="#241e36" stroke-width="4">
              <rect x="-19" y="-73" width="38" height="74" rx="7" fill="#fff3ca"/>
              <rect x="-16" y="-68" width="32" height="62" rx="5" fill="#253558" stroke="none"/>
              <circle cx="0" cy="-42" r="12" fill="#64d6ac" stroke="none"/>
              <path d="M-6-47q0 10 12 11m-12-11l3 2m9 9l-2-4" stroke="white" fill="none" stroke-width="3" stroke-linecap="round"/>
              <path d="M-8-21H7" stroke-width="2" stroke-linecap="round" stroke="#fff7d3"/></g>`
                : held
                  ? `<g transform="scale(${HOLD[o.kind] || 0.5})">${(PROPS[o.kind] || PROPS.phone)(o)}</g>`
                  : "";
            P0.lastHeld = heldKey;
          }
          if (held) {
            const hd = hand(pose.aF, pose.eF);
            const o = typeof held === "string" ? { kind: held } : held;
            const s = HOLD[o.kind] || 0.5;
            // carried things hang from the hand; a sign is held up by its stick
            const dy =
              o.kind === "sign" ? 40 * s : o.kind === "laptop" ? 20 : 12;
            parts.held.setAttribute(
              "transform",
              `translate(${f1(hd[0])} ${f1(hd[1] + dy)})`,
            );
          }
          // name tag under the feet, lit while this character talks
          if (parts.tag) {
            parts.tag.style.transform = `translate(${f1(x)}px, ${floor + 22}px) translateX(-50%)`;
            const on = spk && spk.who === P0.ch.id && spk.live;
            parts.tag.style.borderColor = on ? col : "#3a4152";
            parts.tag.style.color = on ? PAPER : "#9aa0b2";
            parts.tag.style.boxShadow = on ? `0 0 24px ${col}66` : "none";
          }
        });

        // speech bubbles over a character's head
        bubbles.forEach((b) => {
          const P0 = people[ids.indexOf(b.who)];
          if (!P0 || !b.el) return;
          const k =
            c.tw(t, b.t0 - 0.05, b.t0 + 0.25, c.E.outBack) *
            (1 - c.tw(t, b.t1 - 0.15, b.t1 + 0.1));
          b.el.style.opacity = clamp(k).toFixed(3);
          const S = P0.ch.S;
          const top =
            floor -
            P0.sc * (S.thigh + S.shin + S.torso + S.neck + 2 * S.head) -
            40;
          b.el.style.transform = `translate(${f1(P0.xAt(rigT(t)))}px, ${f1(top)}px) translate(-50%, -100%) scale(${(0.7 + 0.3 * Math.min(1.05, k)).toFixed(3)})`;
        });

        // props: in and out, effects
        props.forEach((q) => {
          let o = 1;
          if (q.inT != null) o = c.tw(t, q.inT, q.inT + 0.4);
          if (q.outT != null) o *= 1 - c.tw(t, q.outT, q.outT + 0.4);
          q.g.setAttribute("opacity", o.toFixed(3));
          const shake = active(q.fxs, "shake", t) || active(q.fxs, "fire", t);
          q.pin.setAttribute(
            "transform",
            shake
              ? `translate(${f1(Math.sin(tr * 47) * 5)} ${f1(Math.cos(tr * 39) * 2)})`
              : "",
          );
          const alarm = active(q.fxs, "alarm", t),
            ok = active(q.fxs, "ok", t),
            glow = active(q.fxs, "glow", t),
            off = active(q.fxs, "off", t);
          q.leds.forEach((l, k) => {
            const on = alarm
              ? Math.sin(tr * 12 + k) > 0
              : Math.sin(tr * 3 + k * 1.7) > -0.6;
            l.setAttribute(
              "fill",
              off
                ? "#2a3048"
                : alarm
                  ? on
                    ? "#ff4d5e"
                    : "#4a1a22"
                  : on
                    ? "#3ddc84"
                    : "#1d4a30",
            );
          });
          if (q.scr)
            q.scr.setAttribute(
              "fill",
              alarm
                ? Math.sin(tr * 10) > 0
                  ? "#5a1220"
                  : "#2a0d12"
                : off
                  ? "#05060b"
                  : ok
                    ? "#0c2a1c"
                    : "#0f2a36",
            );
          if (q.cld)
            q.cld.setAttribute(
              "fill",
              alarm ? "#ff9aa6" : off ? "#5c6680" : "#c8dcff",
            );
          if (q.halo) {
            const h = alarm || ok || glow;
            q.halo.setAttribute(
              "stroke",
              alarm ? "#ff4d5e" : ok ? "#3ddc84" : "#22d3ee",
            );
            q.halo.setAttribute(
              "opacity",
              h
                ? (0.35 + 0.3 * Math.sin(tr * (alarm ? 10 : 3))).toFixed(2)
                : "0",
            );
          }
          q.pin.style.opacity = off ? "0.45" : "";
          if (q.shk) {
            const op = active(q.fxs, "open", t);
            q.shk.setAttribute(
              "transform",
              op ? `translate(0 ${f1(-26 * clamp((t - op.t) / 0.3))})` : "",
            );
          }
          if (q.stm)
            q.stm.setAttribute(
              "transform",
              `translate(0 ${f1(-((tr * 12) % 10))})`,
            );
          q.wl.forEach((w) =>
            w.n.setAttribute("opacity", w.t == null || t >= w.t ? "1" : "0"),
          );
          const smoke = active(q.fxs, "smoke", t);
          q.puffEls.forEach((el, k) => {
            if (!smoke) return el.setAttribute("opacity", "0");
            const d = q.puffs[k],
              ph = ((tr - smoke.t) * 0.55 + d.ph) % 1;
            el.setAttribute(
              "cx",
              f1(d.x + Math.sin(tr * 2 + k) * 14 + ph * 40),
            );
            el.setAttribute("cy", f1(q.top - 10 - ph * 220));
            el.setAttribute("r", f1((18 + ph * 40) * d.s));
            el.setAttribute(
              "opacity",
              (0.7 * (1 - ph) * clamp((tr - smoke.t) / 0.4)).toFixed(3),
            );
          });
          const fire = active(q.fxs, "fire", t);
          q.flameEls.forEach((el, k) => {
            if (!fire) return el.setAttribute("d", "");
            const hgt =
                (90 - k * 22) * (0.85 + 0.15 * Math.sin(tr * 17 + k * 2)),
              wd = 52 - k * 12;
            el.setAttribute(
              "d",
              `M${-wd} ${q.top} Q ${-wd * 0.6} ${q.top - hgt * 0.6} ${f1(Math.sin(tr * 9 + k) * 10)} ${f1(q.top - hgt)} Q ${wd * 0.6} ${q.top - hgt * 0.6} ${wd} ${q.top} Z`,
            );
          });
          const sp = active(q.fxs, "sparks", t);
          q.sparkEls.forEach((el, k) => {
            if (!sp) return el.setAttribute("d", "");
            const d = q.sparks[k],
              ph = ((tr - sp.t) * 2.2 + k * 0.13) % 1,
              r0 = 20 + ph * d.l * 2;
            const cx = Math.sin(d.a) * r0,
              cy = q.top * 0.5 + Math.cos(d.a) * r0;
            el.setAttribute(
              "d",
              `M${f1(cx)} ${f1(cy)} l ${f1(Math.sin(d.a) * 14)} ${f1(Math.cos(d.a) * 14)}`,
            );
            el.setAttribute("opacity", (1 - ph).toFixed(2));
          });
        });

        // freeze and label: the picture greys and holds; the term card slides in
        let fz = 0;
        labels.forEach((l) => {
          const k =
            c.tw(t, l.a, l.a + 0.3, c.E.outBack) *
            (1 - c.tw(t, l.b - 0.2, l.b + 0.15));
          if (l.el) {
            l.el.style.opacity = clamp(k).toFixed(3);
            l.el.style.transform = `translateY(${f1((1 - clamp(k)) * -30)}px) rotate(${f1(-1.5 * clamp(k))}deg)`;
          }
          if (l.freeze)
            fz = Math.max(
              fz,
              clamp((t - l.a) / 0.12) * (1 - clamp((t - l.b) / 0.2)),
            );
        });
        if (frz) frz.style.opacity = (fz * 0.9).toFixed(3);
        // the frozen picture: the characters and everything else on the world layer (the set)
        const grey =
          fz > 0
            ? `grayscale(${(0.85 * fz).toFixed(2)}) brightness(${(1 - 0.25 * fz).toFixed(2)})`
            : "";
        frozen.forEach((el) => (el.style.filter = grey));
      };
    },
  };

  // ---------- the stickman backdrops, all on one floor line (o.floor, default 820) ----------
  // the floor below the line; `bg` is its CSS background
  const floorCss = (p, top, bg) =>
    `.${p}-qfl { position: absolute; left: -400px; top: ${top}px; width: 2720px; height: ${1960 - top}px; background: ${bg}; }`;
  // Each set is built at stage resolution with overscan for tracking shots.
  function illustrated(sky, ground, art, texture = "", lighting = "") {
    return (p, o) => {
      const floor = o.floor ?? 820;
      return {
        bg: sky,
        ambience: false,
        screen: "",
        world: `<div class="${p}-wash"></div><svg width="2720" height="1200" viewBox="-400 -380 2720 1200" style="position:absolute;left:-400px;top:${floor - 1200}px">${art}</svg><div class="${p}-qfl"></div>`,
        css:
          floorCss(p, floor, ground) +
          `.${p}-wash{position:absolute;inset:-900px;background:${texture || sky}} .${p}-qsk [data-char]{filter:${lighting || "none"}}`,
      };
    };
  }
  const city = (color) =>
    Array.from({ length: 24 }, (_, i) => {
      const x = i * 116 - 400,
        h = 170 + ((i * 137) % 370);
      return `<rect x="${x}" y="${820 - h}" width="110" height="${h}" fill="${color}"/><path d="M${x + 20} ${850 - h}h14m25 0h14m-73 32h32m15 0h16" stroke="#f6c46f" stroke-width="12" opacity=".5"/>`;
    }).join("");
  // Overscan extends beyond the vertical frame. All lights are a function
  // of building and window indices, including when seeking backwards.
  function rooftop(p, o) {
    const floor = o.floor ?? 820;
    const row = (n, draw) =>
      Array.from({ length: n }, (_, i) => draw(i)).join("");
    const skyline = (pitch, fill, base, height) =>
      row(Math.ceil(2900 / pitch), (i) => {
        const x = i * pitch - 440;
        const top = base - ((i * 127 + i * i * 43) % height);
        const w = pitch - 3;
        return `<g transform="translate(${x} ${top})">
        <path d="M0 900V0H${w}V900Z M8 0v-10h18v10 M20 0v-38" fill="${fill}" stroke="${fill}" stroke-width="2"/>
        <path d="M0 0h${w * 0.25}v700H0Z" fill="#ffb27a" opacity=".15"/>
        <path d="${row(11, (j) => row(4, (k) => ((i * 31 + j * 9 + k * 23 + j * i) % 11 < 4 ? `M${6 + (k * w) / 4} ${10 + j * 16}h${w * 0.1}` : "")))}" stroke="#ffda90" opacity="${pitch < 70 ? 0.36 : 0.75}" stroke-width="6"/>
      </g>`;
      });
    const waterTower = `<path fill="#343050" d="M-47 0h94v-94h-94z M-60-94h120l-60-33z"/><path stroke="#343050" d="M-35 0l-8 115M35 0l8 115M35 0l-78 90M-35 0l78 90M-52 2H52" fill="none" stroke-width="8"/><path stroke="#a45768" stroke-width="5" d="M35-87V-6M-44-62H45M-44-25H45"/>`;
    return {
      bg: "#332b57",
      ambience: false,
      screen: "",
      css: `.${p}-sky {position:absolute;left:-440px;top:${floor - 1700}px;width:2900px;height:2900px}`,
      world: `<svg class="${p}-sky" viewBox="-440 -880 2900 2900">
        <defs>
          <linearGradient id="${p}sunset" x2="0" y2="1">
            <stop stop-color="#131a43"/><stop offset=".42" stop-color="#765089"/><stop offset=".67" stop-color="#e37788"/><stop offset=".87" stop-color="#ffa272"/><stop offset="1" stop-color="#ffe397"/>
          </linearGradient>
          <radialGradient id="${p}halo"><stop stop-color="#fff7ab"/><stop offset="1" stop-color="#ffac5e" stop-opacity="0"/></radialGradient>
          <linearGradient id="${p}tiles" x2="0" y2="1"><stop stop-color="#41395b"/><stop offset=".14" stop-color="#211e3a"/><stop offset="1" stop-color="#171833"/></linearGradient>
        </defs>
        <path fill="url(#${p}sunset)" d="M-440-880H2460V680H-440z"/>
        ${row(100, (i) => `<circle cx="${(i * 199) % 2100}" cy="${((i * 137) % 790) - 490}" r="${0.6 + (i % 3) * 0.45}" fill="#fff6cc"/>`)}
        <circle cx="979" cy="451" r="387" fill="url(#${p}halo)"/>
        <circle cx="979" cy="451" r="105" fill="#fff3ba"/>
        ${row(14, (i) => `<path transform="translate(${((i * 419) % 2400) - 170} ${(i * 67) % 505}) scale(${0.43 + (i % 6) * 0.14})" d="M-160 0Q-135-6-80-6Q-62-37-28-23Q10-77 59-19Q93-25 109-6L179 0Z" fill="#ffdfb2" opacity=".35"/>`)}
        <g stroke="#653c5a" fill="none" stroke-width="3" stroke-linecap="round">${row(5, (i) => `<path transform="translate(${833 + 32 * i} ${265 + 18 * Math.sin(i)}) scale(.65)" d="M-16-6Q-6-6 0 0Q4-11 16-11"/>`)}</g>
        ${skyline(46, "#b75a72", 610, 178)}
        ${skyline(72, "#733f66", 709, 205)}
        <g transform="translate(624 472)">${waterTower}</g>
        <g transform="translate(1340 434) scale(.78)">${waterTower}</g>
        ${skyline(96, "#353052", 755, 165)}
        <path d="M-400 720H2340M-400 773H2340${row(20, (i) => `M${i * 152 - 331} 715v110`)}" stroke="#211f3b" stroke-width="9"/>
        <path d="M-400 715H2340" stroke="#ffad78" stroke-width="2"/>
        <path d="M-440 815H2460V2020H-440Z" fill="url(#${p}tiles)"/>
        <path d="${row(22, (i) => `M${i * 104 - 100} 820L${i * 365 - 2710} 1700`)} M-400 876H2400M-400 1001H2400" stroke="#15162e" opacity=".5" stroke-width="3"/>
        <path d="M-440 815H2460" stroke="#d57971" stroke-width="6"/>
        ${row(
          4,
          (j) => `<g transform="translate(${j * 680 - 95} 108)">
         <path d="M0 0q340 210 680 0" stroke="#2c2341" stroke-width="6" fill="none"/>
         ${row(9, (i) => `<g transform="translate(${(i * 680) / 9} ${((420 * i) / 9) * (1 - i / 9)})"><path d="M0-3v20" stroke="#2c2341" stroke-width="8"/><circle cy="20" r="38" opacity=".7" fill="url(#${p}halo)"/><circle cy="20" r="8" fill="#fff5b9"/></g>`)}</g>`,
        )}
      </svg>`,
    };
  }
  const SK_SETS = {
    "skit-rooftop": rooftop,
    "skit-minimal-ink": illustrated(
      "#f6f3ec",
      "#e8e2d5",
      '<circle cx="1110" cy="244" r="85" fill="#ec8465"/><path d="M-400 750Q300 180 850 530T2300 430" stroke="#303944" stroke-width="5" fill="none"/>',
    ),
    "skit-notebook": illustrated(
      "#fff8df",
      "#efe7ca",
      '<path d="M625 -380V820M633 -380V820" stroke="#dd9491" stroke-width="4"/><path d="M860 280l190 -90 -42 120 -46 -42 -43 35 7 -48Z M926 255l124 -65" fill="none" stroke="#597ace" stroke-width="5"/>',
      "repeating-linear-gradient(#fff9df 0 42px,#bbcee4 42px 45px)",
    ),
    "skit-noir": illustrated(
      "#202639",
      "#131927",
      '<circle cx="860" cy="216" r="96" fill="#ffcd87"/>' +
        city("#101728") +
        '<path d="M1240 0h130L910 820H440Z" fill="#ffce93" opacity=".12"/>',
      "linear-gradient(#0c101d 36%,#776052 62%,#11182a)",
      "drop-shadow(11px 5px 2px #090e18)",
    ),
    "skit-cartoon": illustrated(
      "#95e6f6",
      "#f8cc61",
      '<path d="M-400 820V540Q300 300 820 640Q1420 256 2320 680V820" fill="#a8e37b" stroke="#348786" stroke-width="8"/><path d="M750 314Q705 223 810 241Q882 89 972 242Q1080 207 1054 314Z" fill="#fff"/>',
    ),
    "skit-whiteboard": illustrated(
      "#fcfffe",
      "#dce2e5",
      '<path d="M755 304q185 -180 405 -10m-60 -80 60 80 -108 4" stroke="#489783" stroke-width="9" fill="none"/><path d="M570 808h112m590 0h90" stroke="#ae486a" stroke-width="20"/>',
      "radial-gradient(#fff 17%,#b6cbcd 75%)",
    ),
    "skit-retro-tv": illustrated(
      "#302048",
      "#211637",
      '<circle cx="960" cy="359" r="174" fill="#ff8660"/>' +
        city("#362247") +
        '<path d="M-400 0h2720v820h-2720Z" fill="none" stroke="#edb179" stroke-width="22"/>',
      "repeating-linear-gradient(#392958 0 5px,#251d3d 5px 8px)",
      "drop-shadow(-5px 0 #a33467)",
    ),
    "skit-neon": illustrated(
      "#090c27",
      "repeating-linear-gradient(#100e37 0 36px,#483492 36px 40px)",
      '<path d="M-400 820L707 238H1213L2320 820M-400 640L720 132H1200L2320 640" stroke="#8855fb" stroke-width="5" fill="none"/><circle cx="960" cy="267" r="72" stroke="#ff5be1" stroke-width="8" fill="none"/>',
      "radial-gradient(#1c1244,#060921 50%)",
      "drop-shadow(0 0 9px #4d8ffb)",
    ),
    "skit-paper-cut": illustrated(
      "#ffe0b4",
      "#ebad7b",
      '<circle cx="840" cy="268" r="126" fill="#ed965d"/><path d="M-400 820L420 290 964 660 1260 330 2320 820Z" fill="#c89175"/><path d="M-400 820L690 533 1090 719 1710 483 2320 820Z" fill="#f9cba1"/>',
      "",
      "drop-shadow(8px 10px 1px #994b453f)",
    ),
    /** An office at night: a wall, a window on the city and a clock (`window: false`, `clock: false` leave them out). */
    office: (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qow"></div><div class="${p}-qfl"></div><div class="${p}-qob" style="top:${fl}px"></div>
          ${o.window === false ? "" : `<div class="${p}-qowin"><div class="${p}-qocity"></div></div>`}${o.clock === false ? "" : `<div class="${p}-qoclk"><i></i><b></b></div>`}`,
        screen: `<div class="${p}-qovig"></div>`,
        css: `
          .${p}-qow { position: absolute; left: -400px; top: -400px; width: 2720px; height: 1800px; background: linear-gradient(180deg, #1b2134, #232a40 60%, #2a3149); }
          ${floorCss(p, fl, "linear-gradient(180deg, #3a2c22, #1c140f)")}
          .${p}-qob { position: absolute; left: -400px; width: 2720px; height: 10px; background: #4c3a2c; }
          .${p}-qowin { position: absolute; left: 1240px; top: 150px; width: 460px; height: 380px; border: 12px solid #3a4152; border-radius: 6px; background: linear-gradient(180deg, #0a1030, #26244e 70%, #4a3a5c); overflow: hidden; }
          .${p}-qowin::after { content: ""; position: absolute; left: 50%; top: 0; width: 10px; height: 100%; margin-left: -5px; background: #3a4152; }
          .${p}-qocity { position: absolute; left: 0; right: 0; bottom: 0; height: 200px; background:
              linear-gradient(90deg, #111528 0 12%, transparent 12% 16%, #161b33 16% 30%, transparent 30% 34%, #0f1326 34% 52%, transparent 52% 57%, #151a30 57% 74%, transparent 74% 78%, #10142a 78% 100%);
            -webkit-mask-image: linear-gradient(180deg, transparent 0 12%, #000 12%); }
          .${p}-qoclk { position: absolute; left: 280px; top: 170px; width: 120px; height: 120px; border-radius: 50%; background: #f2f3f7; border: 8px solid #3a4152; }
          .${p}-qoclk i, .${p}-qoclk b { position: absolute; left: 50%; bottom: 50%; width: 6px; margin-left: -3px; background: #151a26; transform-origin: 50% 100%; border-radius: 3px; }
          .${p}-qoclk i { height: 34px; transform: rotate(80deg); } .${p}-qoclk b { height: 46px; transform: rotate(-30deg); }
          .${p}-qovig { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0) 50%, rgba(3,4,8,0.6) 100%); }`,
        bg: "#151a28",
        ambience: false,
      };
    },
    /** A server room: rows of racks with blinking lights, a cold tiled floor. */
    "server-room": (p, o) => {
      const fl = o.floor || 820;
      const racks = Array.from(
        { length: 9 },
        (_, i) =>
          `<div class="${p}-qrr" style="left:${-60 + i * 230}px;top:${fl - 560}px"><s></s></div>`,
      ).join("");
      return {
        world: `<div class="${p}-qrw"></div>${racks}<div class="${p}-qfl"></div><div class="${p}-qrt" style="top:${fl}px"></div>`,
        screen: `<div class="${p}-qrv"></div>`,
        css: `
          .${p}-qrw { position: absolute; left: -400px; top: -400px; width: 2720px; height: 1800px; background: linear-gradient(180deg, #060b18, #0b1426 70%); }
          .${p}-qrr { position: absolute; width: 190px; height: 560px; border-radius: 8px; background: #101827; border: 3px solid #1d2a40; opacity: 0.85;
            background-image: repeating-linear-gradient(180deg, transparent 0 40px, #1a2538 40px 44px); }
          .${p}-qrr s { position: absolute; left: 120px; top: 18px; width: 40px; height: 520px; background-image: radial-gradient(circle, #3ddc84 0 3px, transparent 4px), radial-gradient(circle, #22d3ee 0 3px, transparent 4px);
            background-size: 20px 44px, 20px 44px; background-position: 0 0, 10px 22px; opacity: 0.7; }
          ${floorCss(p, fl, "linear-gradient(180deg, #141c2c, #070b14)")}
          .${p}-qrt { position: absolute; left: -400px; width: 2720px; height: 400px; background-image: linear-gradient(90deg, rgba(34,211,238,0.12) 2px, transparent 2px); background-size: 120px 100%; }
          .${p}-qrv { position: absolute; inset: 0; background: radial-gradient(ellipse 60% 50% at 50% 0%, rgba(34,211,238,0.14), rgba(0,0,0,0) 70%), radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0) 50%, rgba(2,3,8,0.7) 100%); }`,
        bg: "#060b18",
        ambience: false,
      };
    },
    /** A coffee shop: a warm wall, a chalk menu, a counter and hanging lamps. */
    "coffee-shop": (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qcw"></div><div class="${p}-qcm"><b>MENU</b><i></i><i></i><i></i><i></i></div>
          <div class="${p}-qcc" style="top:${fl - 230}px"></div><div class="${p}-qfl"></div>
          ${[420, 960, 1500].map((x) => `<div class="${p}-qcl" style="left:${x - 40}px"></div><div class="${p}-qcg" style="left:${x - 260}px"></div>`).join("")}`,
        screen: `<div class="${p}-qcv"></div>`,
        css: `
          .${p}-qcw { position: absolute; left: -400px; top: -400px; width: 2720px; height: 1800px; background: linear-gradient(180deg, #2a1a12, #3a2418 60%, #44291b); }
          .${p}-qcm { position: absolute; left: 120px; top: 150px; width: 380px; height: 300px; border-radius: 10px; background: #1b1d1c; border: 10px solid #6b4a2e; padding: 26px 30px; }
          .${p}-qcm b { display: block; font-family: "Caveat", cursive; font-size: 54px; color: #f2ebe0; }
          .${p}-qcm i { display: block; height: 6px; margin: 22px 0 0; width: 80%; border-radius: 3px; background: rgba(242,235,224,0.45); }
          .${p}-qcc { position: absolute; left: 1380px; width: 900px; height: 230px; border-radius: 10px 0 0 0; background: linear-gradient(180deg, #6b4a2e, #4a3220); border-top: 14px solid #8a6a45; }
          ${floorCss(p, fl, "linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25% 75%, rgba(255,255,255,0.03) 75%) 0 0 / 120px 120px, linear-gradient(180deg, #2b2420, #15100c)")}
          .${p}-qcl { position: absolute; top: -10px; width: 80px; height: 150px; background: linear-gradient(180deg, #3a2a20 0 100px, #ffc857 100px); border-radius: 0 0 40px 40px; clip-path: polygon(46% 0, 54% 0, 54% 66%, 100% 100%, 0 100%, 46% 66%); }
          .${p}-qcg { position: absolute; top: 40px; width: 520px; height: 520px; border-radius: 50%; background: radial-gradient(circle, rgba(255,200,87,0.3), rgba(255,160,70,0) 65%); }
          .${p}-qcv { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0) 50%, rgba(8,4,2,0.6) 100%); }`,
        bg: "#2a1a12",
        ambience: false,
      };
    },
    /** A street at dusk: a sky, buildings with lit windows, a pavement and a lamp post. */
    street: (p, o) => {
      const fl = o.floor || 820;
      const blds = [
        [0, 300, 380],
        [320, 220, 470],
        [560, 340, 300],
        [920, 260, 520],
        [1200, 300, 380],
        [1520, 240, 460],
        [1780, 300, 340],
      ]
        .map(
          ([x, w, h]) =>
            `<div class="${p}-qsb" style="left:${x}px;top:${fl - h}px;width:${w}px;height:${h}px"></div>`,
        )
        .join("");
      return {
        world: `<div class="${p}-qss"></div>${blds}<div class="${p}-qfl"></div><div class="${p}-qsk2" style="top:${fl}px"></div>
          <div class="${p}-qsl" style="left:1700px;top:${fl - 520}px"></div><div class="${p}-qsg" style="left:1530px;top:${fl - 640}px"></div>`,
        screen: `<div class="${p}-qsv"></div>`,
        css: `
          .${p}-qss { position: absolute; left: -400px; top: -400px; width: 2720px; height: 1800px; background: linear-gradient(180deg, #1a1d44 0%, #3c2f63 35%, #8a4c6c 52%, #e08a5c 62%, #2a2030 62.1%); }
          .${p}-qsb { position: absolute; background: #161a2c; background-image: radial-gradient(circle, rgba(255,207,154,0.75) 0 5px, transparent 6px); background-size: 46px 56px; background-position: 10px 18px; border-top: 4px solid #232842; }
          ${floorCss(p, fl, "linear-gradient(180deg, #3a3d4a, #1a1c24)")}
          .${p}-qsk2 { position: absolute; left: -400px; width: 2720px; height: 14px; background: #5c6680; }
          .${p}-qsl { position: absolute; width: 14px; height: 520px; background: #2a3048; border-radius: 6px; }
          .${p}-qsl::before { content: ""; position: absolute; left: -46px; top: 0; width: 60px; height: 22px; border-radius: 10px; background: #ffc857; box-shadow: 0 0 40px #ffc857; }
          .${p}-qsg { position: absolute; width: 340px; height: 720px; background: radial-gradient(ellipse 50% 60% at 50% 20%, rgba(255,200,87,0.22), rgba(255,200,87,0) 70%); }
          .${p}-qsv { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(4,3,10,0.55) 100%); }`,
        bg: "#1a1d44",
        ambience: false,
      };
    },
    /** A stage: red curtains, a wooden floor and a spotlight. */
    stage: (p, o) => {
      const fl = o.floor || 820;
      return {
        world: `<div class="${p}-qgw"></div><div class="${p}-qfl"></div><div class="${p}-qgc" style="left:-120px"></div><div class="${p}-qgc" style="left:1640px"></div><div class="${p}-qgv"></div>`,
        screen: `<div class="${p}-qgs"></div>`,
        css: `
          .${p}-qgw { position: absolute; left: -400px; top: -400px; width: 2720px; height: 1800px; background: radial-gradient(ellipse 50% 60% at 50% 60%, #2a1626, #100810 70%); }
          ${floorCss(p, fl, "repeating-linear-gradient(90deg, rgba(0,0,0,0.25) 0 3px, transparent 3px 140px), linear-gradient(180deg, #6b4a2e, #2a1a10)")}
          .${p}-qgc { position: absolute; top: -100px; width: 400px; height: ${fl + 100}px; background: repeating-linear-gradient(90deg, #7a0f22 0 30px, #a3182f 30px 60px, #6a0c1c 60px 80px); box-shadow: inset 0 -40px 60px rgba(0,0,0,0.5); }
          .${p}-qgv { position: absolute; left: -400px; top: -60px; width: 2720px; height: 170px; background: repeating-linear-gradient(90deg, #8a1428 0 40px, #a3182f 40px 80px); border-bottom: 10px solid #ffc857; border-radius: 0 0 40px 40px; }
          .${p}-qgs { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; background: radial-gradient(ellipse 22% 60% at 50% 70%, rgba(255,236,190,0.28), rgba(255,236,190,0) 70%); }`,
        bg: "#100810",
        ambience: false,
      };
    },
  };
  window.COMPOSE_SETS = Object.assign(window.COMPOSE_SETS || {}, SK_SETS);
  // for the planner and tests: the vocabulary a skit understands
  window.STICKMAN = {
    keyedPose,
    bend,
    stepFeet,
    poses: Object.keys(POSES),
    expressions: Object.keys(EXPR),
    styles: Object.keys(STYLES),
    props: Object.keys(PROPS),
  };
})();
