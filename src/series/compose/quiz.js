/* The quiz pack: a `quiz` element. Only pages of episodes that use it load this file, so other
   projects are unchanged.
   A question, then 2 to 4 options one after another, a countdown ring that runs down, and the
   reveal: the right option turns green with a tick and the others fade (would-you-rather fills
   each option to its share instead). Variants: choice, wyr (would you rather), emoji (the
   question is a row of emoji to guess), tf (true or false). `hard` adds an "only 1% get this"
   banner; `score` shows a running score that ticks up on a right answer.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const GREEN = "#3ddc84",
    RED = "#ff4d5e";
  const LETTERS = ["A", "B", "C", "D"];

  const opts = (e) =>
    e.options && e.options.length
      ? e.options
      : e.variant === "tf"
        ? [{ text: "True" }, { text: "False" }]
        : [];
  // the countdown and the reveal, in scene seconds
  const timing = (e, c) => {
    const n = opts(e).length;
    const shown = c.tIn + 0.5 + n * 0.3;
    const secs = e.seconds != null ? e.seconds : 5;
    const start = c.T(e.countdownAt, shown + 0.2);
    const reveal = c.T(e.revealAt, start + secs);
    return { start, reveal, secs: Math.max(0.5, reveal - start), n };
  };

  X.quiz = {
    css: (p) => `
      .${p}-qz { position: relative; font-family: Inter, "Segoe UI", Roboto, sans-serif; color: #f4f5fa; }
      .${p}-qzh { display: flex; align-items: flex-start; gap: 0.7em; }
      .${p}-qzq { flex: 1; font-weight: 800; line-height: 1.15; }
      .${p}-qzk { display: inline-block; font-family: "JetBrains Mono", monospace; font-size: 0.5em; letter-spacing: 0.18em; padding: 0.35em 0.8em; border-radius: 2em; margin-bottom: 0.6em; }
      .${p}-qze { font-size: 2.2em; letter-spacing: 0.12em; line-height: 1.2; }
      .${p}-qzo { position: relative; display: grid; gap: 0.45em; margin-top: 0.8em; }
      .${p}-qz[data-compact] .${p}-qzo { gap: 0.25em; margin-top: 0.4em; }
      .${p}-qz[data-compact] .${p}-qzb { padding-block: 0.3em; }
      .${p}-qzb { position: relative; display: flex; align-items: center; gap: 0.6em; padding: 0.55em 0.75em; border-radius: 0.55em; background: rgba(255,255,255,0.08); box-shadow: inset 0 0 0 2px rgba(255,255,255,0.16); overflow: hidden; }
      .${p}-qzf { position: absolute; left: 0; top: 0; bottom: 0; width: 0; }
      .${p}-qzl { position: relative; flex: none; width: 1.6em; height: 1.6em; border-radius: 0.4em; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.8em; background: rgba(255,255,255,0.14); }
      .${p}-qzt { position: relative; flex: 1; font-weight: 700; line-height: 1.15; }
      .${p}-qzp { position: relative; font-weight: 800; font-family: "Bebas Neue", sans-serif; font-size: 1.3em; opacity: 0; }
      .${p}-qzm { position: relative; flex: none; width: 1.4em; height: 1.4em; border-radius: 50%; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-qzr { position: relative; flex: none; }
      .${p}-qzr b { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-weight: 400; }
      .${p}-qzs { position: absolute; right: 0; top: -1.9em; font-family: "JetBrains Mono", monospace; font-size: 0.6em; letter-spacing: 0.12em; padding: 0.35em 0.8em; border-radius: 2em; background: rgba(255,255,255,0.1); white-space: nowrap; }
      .${p}-qzs b { color: #ffd43b; }`,
    markup: (e, p, h) => {
      const W = e.w || 1200,
        size = e.size || Math.round(W / 22);
      const acc = h.color(e.color, "#ffd43b");
      const list = opts(e);
      const cols = e.columns || (list.length === 4 && W > 1000 ? 2 : 1);
      const R = Math.round(size * 1.5);
      const ring =
        e.countdown === false
          ? ""
          : `<div class="${p}-qzr" style="width:${2 * R}px;height:${2 * R}px"><svg width="${2 * R}" height="${2 * R}" style="transform:rotate(-90deg)"><circle cx="${R}" cy="${R}" r="${R - 7}" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.15)" stroke-width="10"/><circle data-qr cx="${R}" cy="${R}" r="${R - 7}" fill="none" stroke="${acc}" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg><b data-qn style="font-size:${Math.round(R * 1.1)}px">5</b></div>`;
      const kick = e.hard
        ? `<div class="${p}-qzk" style="background:${RED};color:#fff">ONLY 1% GET THIS</div>`
        : e.kicker
          ? `<div class="${p}-qzk" style="background:${acc};color:#14151c">${h.esc(e.kicker)}</div>`
          : e.variant === "wyr"
            ? `<div class="${p}-qzk" style="background:${acc};color:#14151c">WOULD YOU RATHER</div>`
            : "";
      const q =
        e.variant === "emoji"
          ? `${e.question ? `<div>${h.esc(e.question)}</div>` : ""}<div class="${p}-qze">${h.esc(e.emoji || "")}</div>`
          : h.esc(e.question || "");
      const rows = list
        .map(
          (o, i) =>
            `<div class="${p}-qzb" data-qo="${i}" style="opacity:0"><div class="${p}-qzf" data-qf></div><div class="${p}-qzl">${e.variant === "wyr" ? (i ? "B" : "A") : LETTERS[i]}</div><div class="${p}-qzt">${o.emoji ? `${h.esc(o.emoji)} ` : ""}${h.esc(o.text)}</div>${e.variant === "wyr" ? `<div class="${p}-qzp" data-qp>${o.share != null ? o.share : 0}%</div>` : `<div class="${p}-qzm" data-qm></div>`}</div>`,
        )
        .join(
          e.variant === "wyr" && cols === 1
            ? `<div style="text-align:center;font-weight:800;opacity:0.7;font-size:0.8em">OR</div>`
            : "",
        );
      const score = e.score
        ? `<div class="${p}-qzs" data-qs>SCORE <b data-qsn>${e.score.n - (e.score.right === false ? 0 : 1)}</b> / ${e.score.of}</div>`
        : "";
      return `<div class="${p}-qz" style="width:${W}px;font-size:${size}px">${score}<div class="${p}-qzh"><div class="${p}-qzq" data-qq>${kick}<div>${q}</div></div>${ring}</div><div class="${p}-qzo" style="grid-template-columns:repeat(${cols},1fr)">${rows}</div></div>`;
    },
    setup: (node, e, c) => {
      const { start, reveal, secs } = timing(e, c);
      const list = opts(e);
      const boxes = Array.from(node.querySelectorAll("[data-qo]")).map(
        (el, i) => ({
          el,
          fill: el.querySelector("[data-qf]"),
          mark: el.querySelector("[data-qm]"),
          pct: el.querySelector("[data-qp]"),
          right: e.answer === i,
          share: list[i].share != null ? list[i].share : 0,
          t: c.tIn + 0.5 + i * 0.3,
        }),
      );
      boxes.forEach((b) => {
        if (b.mark) {
          b.mark.style.background = b.right ? GREEN : RED;
          b.mark.innerHTML = b.right
            ? `<svg width="70%" height="70%" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#0d2a1a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
            : `<svg width="60%" height="60%" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#2a0d12" stroke-width="3.4" stroke-linecap="round"/></svg>`;
        }
        if (b.fill) b.fill.style.background = "rgba(255,212,59,0.28)";
      });
      const ring = node.querySelector("[data-qr]"),
        num = node.querySelector("[data-qn]"),
        sn = node.querySelector("[data-qsn]");
      const wyr = e.variant === "wyr";
      if (e.h) {
        // Hidden answers already occupy their rows. Fit once for the entire
        // countdown and reveal, tightening spacing before reducing type.
        const quiz = node.querySelector(`.${c.p}-qz`);
        const size = parseFloat(quiz.style.fontSize);
        const fit = () => {
          quiz.style.fontSize = size + "px";
          quiz.removeAttribute("data-compact");
          if (quiz.offsetHeight <= e.h) return;
          quiz.setAttribute("data-compact", "");
          let px = size;
          while (quiz.offsetHeight > e.h && px > 12) {
            px = Math.max(12, Math.floor((px * e.h) / quiz.offsetHeight));
            quiz.style.fontSize = px + "px";
          }
        };
        fit();
        document.fonts.ready.then(fit);
      }
      return (t) => {
        boxes.forEach((b) => {
          const k = c.tw(t, b.t, b.t + 0.35, c.E.outBack);
          const r = c.tw(t, reveal, reveal + 0.45, c.E.outExpo);
          let tf = `translateX(${((1 - Math.min(1, k)) * 40).toFixed(1)}px)`;
          let op = Math.min(1, k * 2);
          if (wyr) {
            b.fill.style.width = `${(b.share * r).toFixed(1)}%`;
            b.pct.style.opacity = r.toFixed(2);
            b.pct.textContent = `${Math.round(b.share * r)}%`;
          } else if (e.answer != null) {
            b.mark.style.opacity = r.toFixed(2);
            if (b.right) {
              b.el.style.background = `rgba(61,220,132,${(0.08 + 0.3 * r).toFixed(3)})`;
              b.el.style.boxShadow = `inset 0 0 0 ${(2 + 2 * r).toFixed(1)}px rgba(61,220,132,${(0.16 + 0.84 * r).toFixed(2)})`;
              tf += ` scale(${(1 + 0.04 * Math.sin(Math.PI * Math.min(1, r))).toFixed(3)})`;
            } else op *= 1 - 0.55 * r;
          }
          b.el.style.opacity = op.toFixed(2);
          b.el.style.transform = tf;
        });
        if (ring) {
          const q = Math.max(0, Math.min(1, (t - start) / secs));
          ring.setAttribute("stroke-dashoffset", (100 * q).toFixed(2));
          ring.setAttribute(
            "stroke",
            q > 0.7 && t < reveal ? RED : c.color(e.color, "#ffd43b"),
          );
          num.textContent =
            t >= reveal
              ? "!"
              : String(Math.max(1, Math.ceil(secs - Math.max(0, t - start))));
          const beat =
            t >= start && t < reveal
              ? 1 + 0.08 * Math.max(0, Math.cos(((t - start) % 1) * Math.PI))
              : 1;
          num.style.transform = `scale(${beat.toFixed(3)})`;
        }
        if (sn && e.score && e.score.right !== false)
          sn.textContent = String(t >= reveal ? e.score.n : e.score.n - 1);
      };
    },
  };
})();
