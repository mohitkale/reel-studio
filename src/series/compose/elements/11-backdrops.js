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
    /** A dusk sea: a sunset sky over open water, the sun low on the horizon (`horizon` y, default 432). */
    sea: (p, o) => {
      const hy = o.horizon != null ? o.horizon : 432;
      return {
        world: "",
        screen: "",
        under: `<div class="${p}-seab" style="background:linear-gradient(180deg, #120f2c 0px, #2a1d4e ${Math.round(hy * 0.4)}px, #6a3070 ${Math.round(hy * 0.7)}px, #c2456e ${Math.round(hy * 0.9)}px, #ff9a5a ${hy}px, #3a2a4a ${hy + 2}px, #0f2a40 ${Math.round(hy * 1.25)}px, #06192a ${Math.round(hy * 1.75)}px, #020a14 1080px)"></div><div class="${p}-seas" style="top:${hy - 130}px"></div><div class="${p}-sead" style="top:${hy}px"></div>`,
        css: `
          .${p}-seab { position: absolute; inset: 0; }
          .${p}-seas { position: absolute; left: 1260px; width: 300px; height: 300px; border-radius: 50%; background: radial-gradient(circle, #fff1c9 0%, #ffd27a 30%, #ff9f43 52%, rgba(255,92,138,0) 72%); }
          .${p}-sead { position: absolute; left: 0; width: 1920px; height: 700px; background: linear-gradient(180deg, rgba(58,42,74,0.7), rgba(15,42,64,0.4) 20%, rgba(2,10,20,0.2) 100%); }`,
        bg: "#06192a",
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
