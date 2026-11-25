/* KIT: shared helpers for every scene. Pure functions of time only. */
(function () {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    lin: (p) => p,
    out2: (p) => 1 - (1 - p) * (1 - p),
    out3: (p) => 1 - Math.pow(1 - p, 3),
    in3: (p) => p * p * p,
    io3: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    outExpo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
    outBack: (p, s = 1.70158) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
  };
  // progress of t through [a, b], eased
  const tw = (t, a, b, e = E.out3) => e(clamp((t - a) / Math.max(1e-6, b - a)));
  const rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const typed = (text, t, start, cps = 28) => text.slice(0, Math.max(0, Math.min(text.length, Math.floor((t - start) * cps))));
  const count = (t, start, dur, to, e = E.out3) => Math.round(to * tw(t, start, start + dur, e));
  const fmt = (n) => n.toLocaleString("en-US");

  // scene timing: KIT.scene("s07") -> { S0, DUR, at(n, off) local start of narration line n, end(n) }
  // scenes are authored on the v1 clock (TIMELINE_OLD); KIT.retime maps the paced (v2) clock onto it
  const scene = (id) => {
    const sc = (window.TIMELINE_OLD || window.TIMELINE).scenes.find((s) => s.id === id);
    return {
      sc, S0: sc.start, DUR: sc.dur,
      at: (n, off = 0) => +(sc.lines[n].start - sc.start + off).toFixed(3),
      end: (n, off = 0) => +(sc.lines[n].end - sc.start + off).toFixed(3),
    };
  };

  // department colours (one identity per team, used the same way everywhere)
  const DEPT = {
    exec: "#ffc857", tech: "#4f8cff", quality: "#2fd1c5", devops: "#22d3ee", ops: "#a78bff",
    mkt: "#ff5c8a", cx: "#ff9f43", safe: "#ff5468", people: "#7be07b", you: "#f2f3f7",
  };

  // Bot avatar SVG. opts: { c: colour, s: px size, ceo: bool, mood: "happy"|"focus"|"wow", id }
  const bot = (o = {}) => {
    const c = o.c || DEPT.tech, s = o.s || 64;
    const mood = o.mood || "happy";
    const mouth = mood === "wow" ? `<ellipse cx="50" cy="61" rx="5" ry="5.5" fill="${c}"/>` :
      mood === "focus" ? `<rect x="42" y="59" width="16" height="3.5" rx="1.75" fill="${c}"/>` :
      `<path d="M40 57 Q50 66 60 57" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
    const crown = o.ceo ? `<path d="M30 17 L36 4 L44 13 L50 1 L56 13 L64 4 L70 17 Z" fill="#ffc857" stroke="#7a5200" stroke-width="1.5" stroke-linejoin="round"/>` :
      `<line x1="50" y1="18" x2="50" y2="7" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="6" r="4.5" fill="${c}"/>`;
    return `<svg class="kbot" width="${s}" height="${s}" viewBox="0 0 100 100" style="overflow:visible">
      ${crown}
      <rect x="6" y="40" width="7" height="16" rx="3.5" fill="${c}" opacity="0.8"/><rect x="87" y="40" width="7" height="16" rx="3.5" fill="${c}" opacity="0.8"/>
      <rect x="12" y="18" width="76" height="64" rx="22" fill="#121624" stroke="${c}" stroke-width="4.5"/>
      <rect x="21" y="28" width="58" height="44" rx="15" fill="${c}" fill-opacity="0.14"/>
      <g class="kbot-eyes"><ellipse cx="38" cy="45" rx="5.5" ry="7" fill="${c}"/><ellipse cx="62" cy="45" rx="5.5" ry="7" fill="${c}"/>
      <circle cx="40" cy="42.5" r="1.8" fill="#fff"/><circle cx="64" cy="42.5" r="1.8" fill="#fff"/></g>
      ${mouth}
      ${o.ceo ? `<path d="M44 82 L56 82 L53 96 L50 99 L47 96 Z" fill="#ffc857"/>` : ""}
    </svg>`;
  };

  // retime(id, tl): wrap a scene timeline authored on the v1 clock so it plays on the paced v2 clock.
  // Each inserted pause [oldPos, P] is absorbed by gently slowing time in a small window around it (no hard freeze).
  const retimeMap = (id) => {
    const R = window.RETIME && window.RETIME[id]; if (!R) return null;
    const ps = R.pauses.slice().sort((a, b) => a[0] - b[0]), kp = [[0, 0]]; let shift = 0;
    ps.forEach(([p, P], i) => {
      const prev = i ? ps[i - 1][0] : 0, next = i < ps.length - 1 ? ps[i + 1][0] : R.oldDur;
      const w = Math.max(0, Math.min(0.35, (p - prev) / 2, (next - p) / 2, p, R.oldDur - p));
      kp.push([p - w, p - w + shift]); shift += P; kp.push([p + w, p + w + shift]);
    });
    kp.push([R.oldDur, R.oldDur + shift]);
    const toOld = (n) => { for (let i = 0; i < kp.length - 1; i++) { const [a, A] = kp[i], [b, B] = kp[i + 1]; if (n <= B) return B === A ? a : a + ((b - a) * (n - A)) / (B - A); } return R.oldDur; };
    const toNew = (o) => { for (let i = 0; i < kp.length - 1; i++) { const [a, A] = kp[i], [b, B] = kp[i + 1]; if (o <= b) return b === a ? A : A + ((B - A) * (o - a)) / (b - a); } return R.newDur; };
    return { R, kp, toOld, toNew };
  };
  const retime = (id, inner) => {
    const m = retimeMap(id); if (!m) return inner;
    const prox = gsap.timeline({ paused: true }), o = { t: 0 };
    prox.fromTo(o, { t: 0 }, { t: m.R.newDur, duration: m.R.newDur, ease: "none", immediateRender: false, onUpdate: () => inner.seek(m.toOld(o.t), false) }, 0);
    inner.seek(0, false);
    return prox;
  };

  window.KIT = { clamp, lerp, E, tw, rng, typed, count, fmt, scene, DEPT, bot, retime, retimeMap };
})();
