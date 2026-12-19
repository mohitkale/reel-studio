/* The top-N pack: a `rank` element. Only pages of episodes that use it load this file, so
   other projects are unchanged.
   One item of a countdown: its rank badge slams in, its title rises and its text follows; a
   ladder shows every place from `of` down to 1, the places already counted down ticked (with
   their names from `past`) and this one lit. Number one is the big final: gold, rays and a
   burst of confetti. Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const GOLD = "#ffd43b";
  const CONF = [
    "#ff6b6b",
    "#ffd43b",
    "#51cf66",
    "#339af0",
    "#cc5de8",
    "#ff922b",
  ];

  X.rank = {
    css: (p) => `
      .${p}-xrk { position: relative; font-family: Inter, "Segoe UI", Roboto, sans-serif; color: #f4f5fa; }
      .${p}-xrkb { position: absolute; display: flex; align-items: center; justify-content: center; border-radius: 50%; font-family: "Bebas Neue", sans-serif; color: #14151c; box-shadow: 0 0.3em 1.2em rgba(0,0,0,0.45); }
      .${p}-xrkb small { font-size: 0.42em; margin-right: 0.04em; transform: translateY(-0.5em); }
      .${p}-xrkt { font-family: "Bebas Neue", sans-serif; line-height: 0.95; letter-spacing: 0.01em; }
      .${p}-xrkx { line-height: 1.3; color: #c9ccd8; }
      .${p}-xrki { display: flex; align-items: center; justify-content: center; border-radius: 0.5em; background: rgba(255,255,255,0.07); box-shadow: inset 0 0 0 2px rgba(255,255,255,0.12); }
      .${p}-xrkl { display: flex; gap: 0.45em; }
      .${p}-xrks { display: flex; align-items: center; gap: 0.5em; font-size: 0.6em; white-space: nowrap; }
      .${p}-xrks i { flex: none; width: 2.1em; height: 2.1em; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-style: normal; font-family: "Bebas Neue", sans-serif; font-size: 1.15em; background: rgba(255,255,255,0.08); box-shadow: inset 0 0 0 2px rgba(255,255,255,0.18); }
      .${p}-xrkr { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
      .${p}-xrkr div { position: absolute; left: -0.06em; bottom: 0; width: 0.12em; transform-origin: 50% 100%; background: linear-gradient(0deg, rgba(255,212,59,0.5), rgba(255,212,59,0)); }
      .${p}-xrkc { position: absolute; width: 0.28em; height: 0.5em; border-radius: 0.06em; }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 800,
        size = e.size || Math.round(Math.min(W, H) / 14);
      const N = e.of || 10,
        n = e.n;
      const final = e.final != null ? e.final : n === 1;
      const col = final ? GOLD : h.color(e.color, "#ff5c8a");
      const wide = W > H * 1.3;
      // the ladder: a column at the left (wide) or a row along the top (tall)
      const past = e.past || [];
      const slots = Array.from({ length: N }, (_, k) => N - k)
        .map((r) => {
          const done = r > n,
            name = done ? past[N - r] : r === n ? e.title : "";
          return `<div class="${p}-xrks" data-rs="${r}"><i style="${r === n ? `background:${col};color:#14151c;box-shadow:none` : done ? "color:#9aa3b8" : "color:#5c6378"}">${r}</i>${wide && name ? `<span style="opacity:${done ? 0.65 : 1}">${h.esc(name)}</span>` : ""}</div>`;
        })
        .join("");
      const ladderW = wide ? Math.round(W * 0.26) : W;
      const ladder =
        e.ladder === false
          ? ""
          : `<div class="${p}-xrkl" data-rl style="${wide ? `width:${ladderW}px;flex:none;flex-direction:column-reverse;justify-content:center` : `justify-content:center;flex-wrap:wrap;margin-bottom:${size}px`}">${slots}</div>`;
      const mainW = wide && e.ladder !== false ? W - ladderW - size : W;
      const B = Math.round(
        size * (wide ? (final ? 3.4 : 2.8) : final ? 4.6 : 4),
      );
      const iconPx = wide ? B : Math.round(size * 3.6);
      const icon = e.icon
        ? `<div class="${p}-xrki" data-ri style="position:relative;width:${iconPx}px;height:${iconPx}px;color:${col}">${h.icon(e.icon, Math.round(iconPx * 0.55), 1.6)}</div>`
        : "";
      const rays = final
        ? `<div class="${p}-xrkr" data-rr>${Array.from({ length: 14 }, (_, k) => `<div style="height:${(B * 1.1).toFixed(0)}px;font-size:${size}px;transform:rotate(${(k * 360) / 14}deg)"></div>`).join("")}</div>`
        : "";
      const conf = final
        ? Array.from(
            { length: 36 },
            (_, k) =>
              `<div class="${p}-xrkc" data-rc="${k}" style="left:${B / 2}px;top:${B / 2}px;background:${CONF[k % CONF.length]};font-size:${size}px;opacity:0"></div>`,
          ).join("")
        : "";
      const title = e.title || "";
      const titleSize = Math.round(
        Math.min(
          size * (final ? 2.6 : 2.2),
          mainW / Math.max(3, title.length * 0.47),
        ),
      );
      const badge = `<div style="position:relative;flex:none;width:${B}px;height:${B}px">${rays}${conf}<div class="${p}-xrkb" data-rb style="left:0;top:0;width:${B}px;height:${B}px;font-size:${Math.round(B * 0.54)}px;background:${col}"><small>#</small>${n}</div></div>`;
      // A captioned portrait can leave a nearly square box. Keep the icon
      // with the rank there so its floating animation stays above the copy.
      const beside = wide || (!!icon && H <= W && B + iconPx + size <= W);
      const row = wide ? "justify-content:space-between" : "justify-content:center;gap:1em";
      const head = beside
        ? `<div style="display:flex;align-items:center;${row};width:100%">${badge}${icon}</div>`
        : badge;
      const footer = icon && !beside ? `<div style="margin-top:${size * 0.4}px">${icon}</div>` : "";
      const main = `<div style="position:relative;flex:1;min-width:0;display:flex;flex-direction:column;justify-content:${wide ? "center" : "flex-start"};align-items:${wide ? "flex-start" : "center"};text-align:${wide ? "left" : "center"};gap:${(size * 0.45).toFixed(0)}px">${head}<div class="${p}-xrkt" data-rt style="position:relative;width:100%;font-size:${titleSize}px;color:${final ? GOLD : "#fff"};margin-top:${(size * 0.3).toFixed(0)}px">${h.esc(title)}</div>${e.text ? `<div class="${p}-xrkx" data-rx style="position:relative;font-size:${Math.round(size * (wide ? 0.92 : 1))}px">${h.esc(e.text)}</div>` : ""}${footer}</div>`;
      return `<div class="${p}-xrk" style="width:${W}px;height:${H}px;font-size:${size}px;display:flex;flex-direction:${wide ? "row" : "column"};${wide ? `gap:${size}px` : ""}">${ladder}${main}</div>`;
    },
    setup: (node, e, c) => {
      const final = e.final != null ? e.final : e.n === 1;
      const glow = final ? GOLD : c.color(e.color, "#ff5c8a");
      const badge = node.querySelector("[data-rb]"),
        title = node.querySelector("[data-rt]"),
        text = node.querySelector("[data-rx]"),
        icon = node.querySelector("[data-ri]"),
        rays = node.querySelector("[data-rr]"),
        cur = node.querySelector(`[data-rs="${e.n}"] i`);
      const conf = Array.from(node.querySelectorAll("[data-rc]")).map(
        (el, k) => {
          const a = (k / 36) * Math.PI * 2 + c.r() * 0.4;
          return { el, a, v: 5 + c.r() * 9, spin: (c.r() - 0.5) * 900 };
        },
      );
      const t0 = c.tIn + 0.15,
        tt = c.T(e.titleAt, t0 + 0.35),
        tx = c.T(e.textAt, c.lines[1] ? c.lines[1].start : tt + 1);
      return (t) => {
        const k = c.tw(t, t0, t0 + 0.28, c.E.outBack);
        badge.style.transform = `scale(${(t < t0 ? 0 : 2.2 - 1.2 * Math.min(1.08, k)).toFixed(3)}) rotate(${((1 - Math.min(1, k)) * -25).toFixed(1)}deg)`;
        badge.style.opacity = Math.min(1, k * 3).toFixed(2);
        const a = c.tw(t, tt, tt + 0.5, c.E.outExpo);
        title.style.opacity = a.toFixed(2);
        title.style.transform = `translateY(${((1 - a) * 40).toFixed(1)}px)`;
        if (text) {
          const b = c.tw(t, tx, tx + 0.5, c.E.outExpo);
          text.style.opacity = b.toFixed(2);
          text.style.transform = `translateY(${((1 - b) * 24).toFixed(1)}px)`;
        }
        if (icon) {
          const q = c.tw(t, tt + 0.15, tt + 0.6, c.E.outBack);
          icon.style.opacity = Math.min(1, q * 2).toFixed(2);
          icon.style.transform = `scale(${(0.6 + 0.4 * Math.min(1.05, q)).toFixed(3)}) translateY(${(Math.sin(t * 1.4) * 6).toFixed(1)}px)`;
        }
        if (cur) {
          // a glow, not a scale: a transform would spill out of the ladder's box
          const pulse = t >= t0 ? Math.max(0, Math.sin((t - t0) * 4)) : 0;
          cur.style.filter =
            pulse > 0.01
              ? `drop-shadow(0 0 ${(14 * pulse).toFixed(1)}px ${glow})`
              : "";
        }
        if (rays) {
          rays.style.opacity = (0.9 * c.tw(t, t0, t0 + 0.6)).toFixed(2);
          rays.style.transform = `rotate(${(t * 18).toFixed(1)}deg)`;
        }
        conf.forEach((q) => {
          const s = Math.max(0, t - t0 - 0.1);
          const live = s > 0 && s < 2.6;
          q.el.style.opacity = live ? (1 - s / 2.6).toFixed(2) : "0";
          if (!live) return;
          const x = Math.cos(q.a) * q.v * s * 1.2,
            y = Math.sin(q.a) * q.v * s * 1.2 + 4 * s * s;
          q.el.style.transform = `translate(${x.toFixed(2)}em,${y.toFixed(2)}em) rotate(${(q.spin * s).toFixed(0)}deg)`;
        });
      };
    },
  };
})();
