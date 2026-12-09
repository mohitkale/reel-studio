/* More backdrops for series scenes: paper, mesh, studio, data-grid and ambient. Only pages of
   episodes that use one (or `rotate`) load this file, so other projects are unchanged.
   Each takes `tint` (navy, blue, violet, warm, green, rose, ink, teal, or #hex) and `glows`
   like the night set. `ambient` moves: its orbs drift as a pure function of t (seek-safe). */
(function () {
  const S = (window.COMPOSE_SETS = window.COMPOSE_SETS || {});
  // a tint's palette: [base centre, base edge, accent 1, accent 2, accent 3]
  const PAL = {
    navy: ["#141a36", "#070915", "#3b5bdb", "#7048e8", "#15aabf"],
    blue: ["#10203c", "#060b17", "#1c7ed6", "#22b8cf", "#5c7cfa"],
    violet: ["#1d1534", "#0a0714", "#7950f2", "#e64980", "#4c6ef5"],
    warm: ["#2b1a10", "#110a06", "#f76707", "#e8590c", "#f59f00"],
    green: ["#0f2620", "#06110d", "#12b886", "#40c057", "#15aabf"],
    rose: ["#2a1222", "#10070d", "#e64980", "#f783ac", "#ae3ec9"],
    ink: ["#15171f", "#08090d", "#495057", "#868e96", "#4c6ef5"],
    teal: ["#0d2429", "#051013", "#0ca678", "#1098ad", "#3bc9db"],
  };
  const pal = (tint) =>
    PAL[tint] ||
    (/^#[0-9a-f]{3,8}$/i.test(tint || "")
      ? ["#14161f", "#08090d", tint, tint, "#4c6ef5"]
      : PAL.navy);
  const glows = (p, list, color) =>
    (list || [])
      .map(
        (g) =>
          `<div class="${p}-xg" style="left:${g.x}px;top:${g.y}px;width:${g.w || 900}px;height:${g.h || 700}px;background:${color(g.color, "#4f8cff")};opacity:${g.opacity != null ? g.opacity : 0.14}"></div>`,
      )
      .join("");
  const glowCss = (p) =>
    `.${p}-xg { position: absolute; border-radius: 50%; filter: blur(120px); }`;
  const blob = (p, x, y, w, h, c, o) =>
    `<div class="${p}-xb" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${c};opacity:${o}"></div>`;

  /** Warm off-white paper with fibres and optional ruled `lines` (dark text reads on it). */
  S.paper = (p, o, color) => ({
    world: "",
    screen: "",
    under: `<div class="${p}-pp"></div>${o.lines ? `<div class="${p}-pl"></div>` : ""}<div class="${p}-pv"></div>${glows(p, o.glows, color)}`,
    css: `
      .${p}-pp { position: absolute; inset: 0;
        background: repeating-linear-gradient(37deg, rgba(120,100,70,0.035) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 7px),
          repeating-linear-gradient(-51deg, rgba(120,100,70,0.03) 0px, rgba(0,0,0,0) 1px, rgba(0,0,0,0) 11px),
          radial-gradient(ellipse 90% 80% at 50% 45%, #fbf7ee 0%, #f2ecdf 60%, #e6dece 100%); }
      .${p}-pl { position: absolute; inset: 0; background: repeating-linear-gradient(180deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 62px, rgba(70,110,170,0.18) 62px, rgba(70,110,170,0.18) 64px); }
      .${p}-pv { position: absolute; inset: 0; background: radial-gradient(ellipse 75% 70% at 50% 48%, rgba(0,0,0,0) 62%, rgba(90,70,40,0.1) 100%); }
      ${glowCss(p)}`,
    bg: "#f2ecdf",
    ambience: false,
  });

  /** A gradient mesh: four soft colour fields from the tint's palette over a dark base. */
  S.mesh = (p, o, color) => {
    const [a, b, c1, c2, c3] = pal(o.tint);
    return {
      world: "",
      screen: "",
      under: `${blob(p, -260, -320, 1300, 1000, c1, 0.42)}${blob(p, 1080, -200, 1100, 900, c2, 0.34)}${blob(p, 820, 560, 1300, 900, c3, 0.3)}${blob(p, -200, 640, 900, 700, c2, 0.2)}<div class="${p}-xn"></div>${glows(p, o.glows, color)}`,
      css: `
        .${p}-xb { position: absolute; border-radius: 50%; filter: blur(160px); }
        .${p}-xn { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 65% at 50% 48%, rgba(0,0,0,0) 30%, rgba(3,4,8,0.62) 100%); }
        ${glowCss(p)}`,
      bg: `radial-gradient(ellipse 80% 75% at 50% 45%, ${a} 0%, ${b} 70%, #040509 100%)`,
      ambience: false,
    };
  };

  /** A studio: a seamless backdrop curving into the floor, lit from above by the tint. */
  S.studio = (p, o, color) => {
    const [a, b, c1] = pal(o.tint);
    const fy = o.floor != null ? o.floor : 760;
    return {
      world: "",
      screen: "",
      under: `<div class="${p}-sw"></div><div class="${p}-sf" style="top:${fy}px"></div><div class="${p}-sl"></div><div class="${p}-sp" style="top:${fy - 40}px"></div>${glows(p, o.glows, color)}`,
      css: `
        .${p}-sw { position: absolute; inset: 0; background: linear-gradient(180deg, ${b} 0%, ${a} 55%, ${a} 100%); }
        .${p}-sf { position: absolute; left: -200px; width: 2320px; height: 900px; border-radius: 50% 50% 0 0 / 120px 120px 0 0;
          background: linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.25) 30%, rgba(0,0,0,0.55) 100%); }
        .${p}-sl { position: absolute; left: 360px; top: -260px; width: 1200px; height: 1300px;
          background: radial-gradient(ellipse 50% 60% at 50% 20%, ${c1} 0%, rgba(0,0,0,0) 70%); opacity: 0.28; filter: blur(40px); }
        .${p}-sp { position: absolute; left: 560px; width: 800px; height: 160px; border-radius: 50%;
          background: radial-gradient(ellipse, rgba(255,255,255,0.12), rgba(255,255,255,0) 70%); }
        ${glowCss(p)}`,
      bg: b,
      ambience: false,
    };
  };

  /** A data grid: a perspective floor of grid lines to a glowing horizon, columns of faint figures. */
  S["data-grid"] = (p, o, color) => {
    const [a, b, , , c3] = pal(o.tint);
    const accent = o.tint && PAL[o.tint] ? PAL[o.tint][4] : c3;
    const hy = o.horizon != null ? o.horizon : 600;
    const cols = [120, 330, 1530, 1740]
      .map(
        (x, i) =>
          `<div class="${p}-dc mono" style="left:${x}px">${Array.from(
            { length: 9 },
            (_, k) => ((i * 7919 + k * 104729) % 9000) + 1000,
          ).join("<br>")}</div>`,
      )
      .join("");
    return {
      world: "",
      screen: "",
      under: `<div class="${p}-dh" style="top:${hy - 300}px"></div><div class="${p}-dp" style="top:${hy}px"><div class="${p}-dg"></div></div>${cols}${glows(p, o.glows, color)}`,
      css: `
        .${p}-dh { position: absolute; left: 0; width: 1920px; height: 600px; background: radial-gradient(ellipse 60% 50% at 50% 50%, ${accent} 0%, rgba(0,0,0,0) 70%); opacity: 0.22; }
        .${p}-dp { position: absolute; left: 0; width: 1920px; height: 700px; perspective: 520px; perspective-origin: 50% 0; overflow: hidden;
          -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 30%); }
        .${p}-dg { position: absolute; left: -1200px; top: 0; width: 4320px; height: 2200px; transform-origin: 50% 0; transform: rotateX(76deg);
          background-image: linear-gradient(${accent}55 2px, transparent 2px), linear-gradient(90deg, ${accent}55 2px, transparent 2px); background-size: 120px 120px; }
        .${p}-dc { position: absolute; top: 140px; font-size: 22px; line-height: 44px; color: ${accent}; opacity: 0.16; letter-spacing: 2px; }
        ${glowCss(p)}`,
      bg: `linear-gradient(180deg, ${b} 0%, ${a} ${hy}px, ${b} 100%)`,
      ambience: false,
    };
  };

  /** An ambient loop: soft orbs that drift and breathe (a pure function of t, so seek-safe). */
  S.ambient = (p, o, color) => {
    const [a, b, c1, c2, c3] = pal(o.tint);
    const orbs = [
      [380, 300, 900, c1, 0.34, 7, 0],
      [1500, 360, 800, c2, 0.28, 9, 1.7],
      [960, 820, 1000, c3, 0.24, 11, 3.1],
      [200, 900, 600, c2, 0.18, 8, 4.4],
    ];
    return {
      world: "",
      screen: "",
      under: `${orbs.map(([x, y, s, c, op], i) => `<div class="${p}-ao" data-ao="${i}" style="left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;background:${c};opacity:${op}"></div>`).join("")}<div class="${p}-an"></div>${glows(p, o.glows, color)}`,
      css: `
        .${p}-ao { position: absolute; border-radius: 50%; filter: blur(150px); will-change: transform; }
        .${p}-an { position: absolute; inset: 0; background: radial-gradient(ellipse 72% 68% at 50% 48%, rgba(0,0,0,0) 35%, rgba(3,4,8,0.6) 100%); }
        ${glowCss(p)}`,
      bg: `radial-gradient(ellipse 80% 75% at 50% 45%, ${a} 0%, ${b} 70%, #040509 100%)`,
      ambience: false,
      setup: (root) => {
        const nodes = Array.from(root.querySelectorAll(`.${p}-ao`));
        return (t) => {
          nodes.forEach((n, i) => {
            const [, , , , , per, ph] = orbs[i];
            const w = (2 * Math.PI * t) / per + ph;
            n.style.transform = `translate(${(Math.sin(w) * 140).toFixed(1)}px,${(Math.cos(w * 0.8) * 90).toFixed(1)}px) scale(${(1 + Math.sin(w * 0.6) * 0.08).toFixed(3)})`;
          });
        };
      },
    };
  };
})();
