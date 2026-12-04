/* The motivation and calm pack: `verse` and `breathe` elements and a `calm` set. Only pages of
   episodes that use one load this file, so other projects are unchanged.
   - verse: a quote that surfaces slowly, word by word, each word sharpening out of a blur;
     the attribution (`by`) follows. Without `text` it is the scene's spoken lines, each word
     arriving as it is said.
   - breathe: a breathing guide: a soft circle that grows as you breathe in, rests, and
     shrinks as you breathe out, with the words under it.
   - calm: slow ambient backdrops (`kind` aurora, rain, stars or waves) for long, quiet
     scenes; they loop gently for minutes.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const S = (window.COMPOSE_SETS = window.COMPOSE_SETS || {});
  const f = (v) => v.toFixed(1);
  const FONT = {
    serif: `font-family:'Instrument Serif',serif;font-style:italic;font-weight:400;line-height:1.12`,
    sans: `font-family:'DM Sans',sans-serif;font-weight:600;line-height:1.18;letter-spacing:-0.01em`,
    hand: `font-family:Caveat,cursive;font-weight:700;line-height:1.05`,
  };

  // ---------- verse: a slow quote ----------
  const wordsOf = (e, c) => {
    if (e.text) return e.text.split(/\s+/).filter(Boolean);
    return (c ? c.lines : []).flatMap((l) =>
      l.text.split(/\s+/).filter(Boolean),
    );
  };
  X.verse = {
    css: (p) => `
      .${p}-xvs { position: relative; }
      .${p}-xvs i { font-style: inherit; display: inline-block; opacity: 0; }
      .${p}-xvsk { font-family: "JetBrains Mono", monospace; letter-spacing: 0.22em; text-transform: uppercase; opacity: 0; }
      .${p}-xvsb { font-family: "JetBrains Mono", monospace; letter-spacing: 0.16em; text-transform: uppercase; opacity: 0; }`,
    markup: (e, p, h) => {
      const W = e.w || 1200;
      const size = e.size || Math.round(W / 15);
      const col = h.color(e.color, "#f4f1ea");
      const align = e.align || "center";
      // the text is known here only when given; spoken lines are filled in by setup
      const words = (e.text || "")
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => `<i>${h.esc(w)}</i>`)
        .join(" ");
      // with a height, the quote sits in the middle of its box (its words may be the spoken lines)
      const box = e.h
        ? `height:${e.h}px;display:flex;flex-direction:column;justify-content:center;`
        : "";
      return `<div class="${p}-xvs" style="width:${W}px;${box}text-align:${align};color:${col}">${e.kicker ? `<div class="${p}-xvsk" data-vk style="font-size:${Math.round(size * 0.3)}px;margin-bottom:${Math.round(size * 0.5)}px;color:${h.color(e.accent, "#ffcf57")}">${h.esc(e.kicker)}</div>` : ""}<div data-vt style="${FONT[e.font] || FONT.serif};font-size:${size}px;text-shadow:0 0 0.6em rgba(0,0,0,0.35)">${words}</div>${e.by ? `<div class="${p}-xvsb" data-vb style="font-size:${Math.round(size * 0.3)}px;margin-top:${Math.round(size * 0.55)}px;color:${h.color(e.accent, "#ffcf57")}">— ${h.esc(e.by)}</div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const box = node.querySelector("[data-vt]");
      if (!e.text)
        box.innerHTML = wordsOf(e, c)
          .map(
            (w) =>
              `<i>${w.replace(/[&<>"]/g, (q) => `&#${q.charCodeAt(0)};`)}</i>`,
          )
          .join(" ");
      const spans = Array.from(box.querySelectorAll("i"));
      const n = spans.length;
      const t0 = c.tIn + 0.3;
      // when each word arrives: as it is said, or spread evenly until `until`
      let at;
      if (!e.text && c.lines.length) {
        at = [];
        c.lines.forEach((l) => {
          const ws = l.text.split(/\s+/).filter(Boolean);
          const tot = ws.reduce((a, w) => a + w.length + 1, 0);
          let k = 0;
          ws.forEach((w) => {
            at.push(l.start + ((l.end - l.start) * k) / tot);
            k += w.length + 1;
          });
        });
      } else {
        const pace = e.pace || 0.34;
        const end = c.T(e.until, t0 + n * pace);
        at = spans.map((_, i) => t0 + ((end - t0) * i) / Math.max(1, n));
      }
      const fade = e.fade || 1.4;
      const kick = node.querySelector("[data-vk]"),
        by = node.querySelector("[data-vb]");
      const last = (at[n - 1] || t0) + fade;
      return (t) => {
        spans.forEach((s, i) => {
          const k = c.tw(t, at[i], at[i] + fade, c.E.out2);
          s.style.opacity = k.toFixed(3);
          s.style.filter = k < 0.999 ? `blur(${f((1 - k) * 9)}px)` : "";
          s.style.transform = `translateY(${f((1 - k) * 14)}px)`;
        });
        if (kick) kick.style.opacity = c.tw(t, c.tIn, c.tIn + 1.2).toFixed(2);
        if (by) by.style.opacity = c.tw(t, last - 0.4, last + 0.8).toFixed(2);
      };
    },
  };

  // ---------- breathe: a breathing guide ----------
  X.breathe = {
    css: (p) => `
      .${p}-xbr { position: relative; display: flex; flex-direction: column; align-items: center; }
      .${p}-xbr > div:first-child { position: relative; }
      .${p}-xbrw { position: absolute; left: 0; right: 0; text-align: center; font-family: "DM Sans", sans-serif; font-weight: 500; letter-spacing: 0.08em; white-space: nowrap; opacity: 0; }`,
    markup: (e, p, h) => {
      const r = e.r || 220;
      const col = h.color(e.color, "#9be7ff");
      const size = Math.round(r * 0.2);
      const label = (k, txt) =>
        `<div class="${p}-xbrw" data-bw="${k}" style="top:${f(r * 2 + size * 0.6)}px;font-size:${size}px;color:#eef6ff">${h.esc(txt)}</div>`;
      return `<div class="${p}-xbr" style="width:${2 * r}px;height:${f(2 * r + size * 2)}px"><div style="width:${2 * r}px;height:${2 * r}px"><div data-bo style="position:absolute;inset:0;border-radius:50%;border:2px solid ${col};opacity:0.35"></div><div data-bc style="position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 50% 45%, ${col} 0%, rgba(0,0,0,0) 70%);opacity:0.55;transform:scale(0.55)"></div><div data-bd style="position:absolute;inset:0;border-radius:50%;box-shadow:0 0 ${f(r * 0.4)}px ${f(r * 0.05)}px ${col};opacity:0.25;transform:scale(0.55)"></div></div>${label(0, e.inText || "Breathe in")}${label(1, e.holdText || "Hold")}${label(2, e.outText || "Breathe out")}</div>`;
    },
    setup: (node, e, c) => {
      const tin = e.inhale || 4,
        hold = e.hold != null ? e.hold : 0,
        tout = e.exhale || 6,
        rest = e.rest != null ? e.rest : 0;
      const cyc = tin + hold + tout + rest;
      const core = node.querySelector("[data-bc]"),
        glow = node.querySelector("[data-bd]");
      const words = [0, 1, 2].map((k) =>
        node.querySelector(`[data-bw="${k}"]`),
      );
      const t0 = c.tIn + 0.6;
      const stop = e.cycles ? t0 + e.cycles * cyc : Infinity;
      return (t) => {
        const s = t - t0;
        let k = 0.55,
          w = -1;
        if (s >= 0 && t < stop) {
          const q = s % cyc;
          const ease = (x) =>
            0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
          if (q < tin) {
            k = 0.55 + 0.45 * ease(q / tin);
            w = 0;
          } else if (q < tin + hold) {
            k = 1;
            w = 1;
          } else if (q < tin + hold + tout) {
            k = 1 - 0.45 * ease((q - tin - hold) / tout);
            w = 2;
          } else k = 0.55;
        }
        core.style.transform = `scale(${k.toFixed(4)})`;
        glow.style.transform = `scale(${k.toFixed(4)})`;
        glow.style.opacity = (0.15 + (0.3 * (k - 0.55)) / 0.45).toFixed(3);
        // each word fades in and out with its phase
        let start = 0;
        const phases = [tin, hold, tout];
        words.forEach((el, i) => {
          const len = phases[i];
          let o = 0;
          if (w === i && len > 0) {
            const q = (s % cyc) - start;
            o = Math.min(1, q / 0.6, (len - q) / 0.6);
          }
          start += len;
          el.style.opacity = Math.max(0, o).toFixed(2);
        });
      };
    },
  };

  // ---------- calm: slow ambient backdrops ----------
  const R = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const KINDS = {
    aurora: {
      bg: "radial-gradient(ellipse 120% 90% at 50% 110%, #0f2a3a 0%, #07121f 55%, #03060d 100%)",
      css: (p) => `
        .${p}-xcb { position: absolute; border-radius: 50%; filter: blur(90px); mix-blend-mode: screen; }`,
      under: (p) =>
        [
          ["#2ee6a6", 0.45],
          ["#3b82f6", 0.4],
          ["#a855f7", 0.35],
          ["#22d3ee", 0.3],
        ]
          .map(
            ([c, o], i) =>
              `<div class="${p}-xcb" data-cb="${i}" style="left:0;top:0;width:75%;height:22%;background:${c};opacity:${(o * 0.75).toFixed(2)}"></div>`,
          )
          .join("") +
        `<svg data-cs style="position:absolute;inset:0;width:100%;height:100%"></svg>`,
    },
    rain: {
      bg: "linear-gradient(180deg, #1b2431 0%, #111822 60%, #0a0f16 100%)",
      css: (p) => `
        .${p}-xcb { position: absolute; border-radius: 50%; filter: blur(26px); }`,
      under: () =>
        `<div data-ck style="position:absolute;inset:0"></div><svg data-cs style="position:absolute;inset:0;width:100%;height:100%"></svg>`,
    },
    stars: {
      bg: "radial-gradient(ellipse 110% 80% at 50% 100%, #1b1840 0%, #0b0a1f 50%, #04040b 100%)",
      css: () => "",
      under: () =>
        `<svg data-cs style="position:absolute;inset:0;width:100%;height:100%"></svg>`,
    },
    waves: {
      bg: "linear-gradient(180deg, #2a2350 0%, #6b3f6e 38%, #e08a6d 58%, #24314f 60%, #121a30 100%)",
      css: (p) => `
        .${p}-xcsun { position: absolute; left: 50%; border-radius: 50%; background: radial-gradient(circle, #ffd9a0 0%, rgba(255,190,120,0.55) 30%, rgba(255,150,100,0) 70%); }`,
      under: (p) =>
        `<div class="${p}-xcsun" data-cn></div><svg data-cs style="position:absolute;inset:0;width:100%;height:100%"></svg>`,
    },
  };
  S.calm = (p, o) => {
    const kind = KINDS[o.kind] ? o.kind : "aurora";
    const K = KINDS[kind];
    return {
      world: "",
      screen: "",
      under: `<div class="${p}-xcl" style="position:absolute;inset:0;overflow:hidden">${K.under(p)}</div>`,
      css: K.css(p),
      bg: K.bg,
      ambience: false,
      setup: (root) => {
        const W = root.offsetWidth || 1920,
          H = root.offsetHeight || 1080;
        const svg = root.querySelector(`.${p}-xcl [data-cs]`);
        if (!svg) return null;
        svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
        const NS = "http://www.w3.org/2000/svg";
        const add = (tag, attrs, parent) => {
          const el = document.createElementNS(NS, tag);
          Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
          (parent || svg).appendChild(el);
          return el;
        };
        const r = R(4242);
        const u = Math.min(W, H) / 1080;
        if (kind === "aurora") {
          const bands = Array.from(
            root.querySelectorAll(`.${p}-xcl [data-cb]`),
          );
          const stars = Array.from({ length: 90 }, () =>
            add("circle", {
              cx: f(r() * W),
              cy: f(r() * H * 0.7),
              r: f((0.6 + r() * 1.4) * u),
              fill: "#e8f4ff",
              opacity: "0.5",
            }),
          );
          const ph = stars.map(() => r() * 6.28);
          return (t) => {
            bands.forEach((b, i) => {
              const x =
                W * (0.15 + 0.35 * Math.sin(t * 0.045 + i * 1.7)) -
                W * 0.35 +
                W * 0.2 * i * 0.6;
              const y =
                H * (0.12 + 0.18 * Math.sin(t * 0.032 + i * 2.3) + i * 0.08);
              b.style.transform = `translate(${f(x)}px,${f(y)}px) rotate(${f(-12 + 10 * Math.sin(t * 0.03 + i))}deg) scale(${(1 + 0.15 * Math.sin(t * 0.05 + i * 0.9)).toFixed(3)},1)`;
            });
            stars.forEach((s, i) =>
              s.setAttribute(
                "opacity",
                (0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.8 + ph[i]))).toFixed(
                  2,
                ),
              ),
            );
          };
        }
        if (kind === "rain") {
          const bokeh = root.querySelector(`.${p}-xcl [data-ck]`);
          const COL = ["#ffb86b", "#ff6b8a", "#6bc6ff", "#ffe08a", "#9b8bff"];
          const lights = Array.from({ length: 14 }, (_, i) => {
            const d = document.createElement("div");
            const s = (60 + r() * 140) * u;
            d.className = `${p}-xcb`;
            d.style.cssText = `left:${f(r() * W - s / 2)}px;top:${f(H * (0.15 + r() * 0.6) - s / 2)}px;width:${f(s)}px;height:${f(s)}px;background:${COL[i % COL.length]};opacity:0.3`;
            bokeh.appendChild(d);
            return { d, ph: r() * 6.28 };
          });
          const drops = Array.from({ length: 140 }, () => ({
            el: add("line", {
              stroke: "rgba(200,220,255,0.35)",
              "stroke-width": f(1.2 * u),
              "stroke-linecap": "round",
            }),
            x: r() * (W + 200) - 100,
            y: r() * H,
            v: (900 + r() * 500) * u,
            len: (24 + r() * 30) * u,
          }));
          return (t) => {
            lights.forEach(
              (l) =>
                (l.d.style.opacity = (
                  0.22 +
                  0.12 * Math.sin(t * 0.4 + l.ph)
                ).toFixed(3)),
            );
            drops.forEach((d) => {
              const y =
                ((((d.y + d.v * t) % (H + d.len)) + H + d.len) % (H + d.len)) -
                d.len;
              const x = d.x - y * 0.12;
              d.el.setAttribute("x1", f(x));
              d.el.setAttribute("y1", f(y));
              d.el.setAttribute("x2", f(x - d.len * 0.12));
              d.el.setAttribute("y2", f(y + d.len));
            });
          };
        }
        if (kind === "stars") {
          const cx = W * 0.5,
            cy = H * 1.4;
          const g = add("g", {});
          const stars = Array.from({ length: 260 }, () => {
            const a = r() * 6.2832,
              d = Math.sqrt(r()) * Math.hypot(W, H) * 1.1;
            return {
              el: add(
                "circle",
                {
                  cx: f(cx + Math.cos(a) * d),
                  cy: f(cy + Math.sin(a) * d),
                  r: f((0.8 + r() * r() * 2.4) * u),
                  fill: r() < 0.15 ? "#ffe6b0" : "#e6eeff",
                },
                g,
              ),
              ph: r() * 6.28,
              sp: 0.4 + r() * 1.4,
            };
          });
          const shoot = add("line", {
            stroke: "#ffffff",
            "stroke-width": f(2 * u),
            "stroke-linecap": "round",
            opacity: "0",
          });
          return (t) => {
            g.setAttribute(
              "transform",
              `rotate(${(t * 0.35).toFixed(3)} ${f(cx)} ${f(cy)})`,
            );
            stars.forEach((s) =>
              s.el.setAttribute(
                "opacity",
                (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph))).toFixed(
                  2,
                ),
              ),
            );
            // a shooting star every 9 seconds
            const n = Math.floor(t / 9),
              q = (t % 9) / 0.9;
            if (q < 1) {
              const rr = R(n + 7);
              const x0 = W * (0.2 + 0.6 * rr()),
                y0 = H * (0.08 + 0.3 * rr());
              const len = 260 * u;
              shoot.setAttribute("x1", f(x0 + len * q));
              shoot.setAttribute("y1", f(y0 + len * 0.4 * q));
              shoot.setAttribute("x2", f(x0 + len * q - 120 * u));
              shoot.setAttribute("y2", f(y0 + len * 0.4 * q - 48 * u));
              shoot.setAttribute(
                "opacity",
                (Math.sin(Math.PI * q) * 0.9).toFixed(2),
              );
            } else shoot.setAttribute("opacity", "0");
          };
        }
        // waves: layered swells under a low sun
        const sun = root.querySelector(`.${p}-xcl [data-cn]`);
        const S0 = Math.min(W, H) * 0.5;
        sun.style.cssText += `;width:${f(S0)}px;height:${f(S0)}px;margin-left:${f(-S0 / 2)}px;top:${f(H * 0.58 - S0 / 2)}px`;
        const layers = [0, 1, 2, 3, 4].map((i) => ({
          el: add("path", {
            fill: ["#3a3f6b", "#2c3258", "#212846", "#181e36", "#111628"][i],
            opacity: "0.92",
          }),
          y: H * (0.6 + i * 0.08),
          a: (10 + i * 7) * u,
          k: (2 * Math.PI) / (W * (0.6 - i * 0.07)),
          v: 0.18 + i * 0.07,
        }));
        return (t) => {
          sun.style.transform = `translateY(${f(Math.sin(t * 0.05) * 6)}px)`;
          layers.forEach((l) => {
            const pts = [];
            for (let x = 0; x <= W; x += W / 48) {
              const y =
                l.y +
                Math.sin(x * l.k + t * l.v) * l.a +
                Math.sin(x * l.k * 2.3 - t * l.v * 0.7) * l.a * 0.35;
              pts.push(`${f(x)} ${f(y)}`);
            }
            l.el.setAttribute("d", `M0 ${H} L${pts.join(" L")} L${W} ${H} Z`);
          });
        };
      },
    };
  };
})();
