  // ---------- feed, funnel, figures and the other newer props ----------
  // A short bump that dies away after `t0` (0 before it): the glow a number gets when it lands.
  const bump = (t, t0, k) => (t >= t0 ? Math.exp(-(t - t0) * k) : 0);

  // A column of social-post cards, in the look of the Glimpse feed: 440 x 116, ink #151a26, an
  // initials avatar, a name, a meta line, a heart count and an 88px thumbnail. Kinds: post, wed (gold
  // rim, wedding art), meme (grey), ad (amber rim, "Sponsored"), slot (a dashed AD SLOT row). A cyan
  // score chip can hang off the right edge. `scroll` moves the column up; `reorder` glides the cards
  // to new slots by score on a beat.
  const WEDSVG = (gid) =>
    `<svg width="88" height="88" viewBox="0 0 88 88"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset="1" stop-color="#ff8a6b"/></linearGradient></defs>
      <rect width="88" height="88" fill="url(#${gid})"/><path d="M16 88 V42 A28 28 0 0 1 72 42 V88" fill="none" stroke="#fff6e0" stroke-width="3" opacity="0.75"/>
      <circle cx="34" cy="44" r="6.5" fill="#3a2416"/><path d="M27 54 H41 L43 80 H25 Z" fill="#3a2416"/>
      <circle cx="55" cy="44" r="6.5" fill="#6b3b22"/><path d="M50 40 Q 62 38 66 70 L 58 52 Z" fill="#fffaf0" opacity="0.85"/><path d="M55 51 L45 81 H65 Z" fill="#fffaf0"/>
      ${[
        [12, 14],
        [24, 8],
        [70, 12],
        [80, 26],
        [8, 30],
        [62, 6],
        [44, 14],
        [78, 50],
      ]
        .map(
          ([x, y], i) =>
            `<rect x="${x}" y="${y}" width="5" height="3" rx="1" fill="${i % 2 ? "#fff3c4" : "#ffc857"}" transform="rotate(${i * 37} ${x} ${y})"/>`,
        )
        .join("")}</svg>`;
  const MEMESVG = () =>
    `<svg width="88" height="88" viewBox="0 0 88 88"><rect width="88" height="88" fill="#262b38"/><rect x="12" y="9" width="64" height="9" rx="3" fill="#8a90a2" opacity="0.7"/>
      <circle cx="44" cy="46" r="17" fill="none" stroke="#6d7386" stroke-width="3"/><circle cx="38" cy="42" r="2.5" fill="#6d7386"/><circle cx="50" cy="42" r="2.5" fill="#6d7386"/><path d="M36 51 Q44 59 52 51" fill="none" stroke="#6d7386" stroke-width="3" stroke-linecap="round"/>
      <rect x="18" y="72" width="52" height="9" rx="3" fill="#8a90a2" opacity="0.7"/></svg>`;
  X.feed = {
    css: (p) => `
      .${p}-fdw { position: relative; }
      .${p}-fdc { position: absolute; left: 0; top: 0; height: 116px; box-sizing: border-box; border-radius: 18px; background: #151a26; border: 1.5px solid rgba(255,255,255,0.09); box-shadow: 0 18px 40px rgba(0,0,0,0.45); color: #f2f3f7; opacity: 0; }
      .${p}-fdav { position: absolute; left: 18px; top: 18px; width: 54px; height: 54px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 28px; color: #06070c; padding-top: 3px; box-sizing: border-box; }
      .${p}-fdnm { position: absolute; left: 88px; top: 14px; font-size: 24px; font-weight: 700; white-space: nowrap; line-height: 30px; }
      .${p}-fdmt { position: absolute; left: 88px; top: 46px; font-size: 22px; color: #8a90a2; white-space: nowrap; line-height: 28px; }
      .${p}-fdlk { position: absolute; left: 88px; top: 78px; font-size: 22px; color: #c9ccd8; white-space: nowrap; line-height: 26px; display: flex; align-items: center; gap: 8px; }
      .${p}-fdth { position: absolute; right: 14px; top: 14px; width: 88px; height: 88px; border-radius: 12px; overflow: hidden; background: #232838; }
      .${p}-fdsp { display: inline-block; height: 28px; padding: 0 10px; border-radius: 14px; background: rgba(138,144,162,0.22); color: #c9ccd8; font-size: 22px; line-height: 28px; }
      .${p}-fdsc { position: absolute; right: -64px; top: 34px; height: 46px; padding: 0 14px; border-radius: 23px; background: rgba(6,28,36,0.97); border: 2px solid #22d3ee; color: #bff4ff; font-size: 24px; font-weight: 600; line-height: 42px; white-space: nowrap; box-shadow: 0 0 18px rgba(34,211,238,0.35); opacity: 0; }
      .${p}-fdsl { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); height: 44px; padding: 0 24px; border-radius: 22px; border: 2px dashed #ffb35c; color: #ffb35c; font-size: 24px; letter-spacing: 0.16em; line-height: 40px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 440,
        pitch = e.pitch || 132,
        n = e.posts.length;
      const q0 = `${p}f${e.__i}`;
      const heart = (k) =>
        `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.2 1.7-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="${k === "wed" ? "#ff5c8a" : "none"}" stroke="${k === "wed" ? "#ff5c8a" : "#9aa0b2"}" stroke-width="1.8"/></svg>`;
      const cards = e.posts
        .map((q, i) => {
          const k = q.kind || "post";
          if (k === "slot")
            return `<div class="${p}-fdc" data-fc="${i}" style="width:${W}px;border:2px dashed rgba(255,190,90,0.6);background:rgba(255,159,67,0.05);box-shadow:none"><div class="${p}-fdsl mono">AD SLOT</div></div>`;
          const th =
            k === "wed"
              ? WEDSVG(`${q0}w${i}`)
              : k === "meme"
                ? MEMESVG()
                : window.GLIMPSE
                  ? window.GLIMPSE.art(q.seed || i + 1, 88, 88, `${q0}a${i}`)
                  : "";
          const av = k === "meme" ? "#3a3f50" : h.color(q.col, "#4f8cff");
          const meta =
            k === "ad"
              ? `<span class="${p}-fdsp">Sponsored</span>`
              : h.esc(q.meta || "");
          const box =
            k === "wed"
              ? "border:2.5px solid #ffc857;background:linear-gradient(90deg, rgba(255,200,87,0.16), #151a26 65%);box-shadow:0 18px 40px rgba(0,0,0,0.45), 0 0 34px rgba(255,200,87,0.35)"
              : k === "meme"
                ? "background:#10131c;border-color:rgba(255,255,255,0.06)"
                : k === "ad"
                  ? "border:2px solid rgba(255,190,90,0.75);box-shadow:0 18px 40px rgba(0,0,0,0.45), 0 0 26px rgba(255,159,67,0.28)"
                  : "";
          const nm =
            k === "wed"
              ? "color:#ffe2a0"
              : k === "meme"
                ? "color:#9aa0b2;font-weight:500"
                : "";
          return `<div class="${p}-fdc" data-fc="${i}" data-kind="${k}" style="width:${W}px;${box}">
            <div class="${p}-fdav" style="background:${av};${k === "wed" ? "box-shadow:0 0 0 3px #ffc857" : ""}">${h.esc(q.ini || "")}</div>
            <div class="${p}-fdnm" style="${nm}">${h.esc(q.name || "")}</div><div class="${p}-fdmt">${meta}</div>
            <div class="${p}-fdlk">${heart(k)}${h.esc(q.likes || "")}</div>
            <div class="${p}-fdth">${th}</div>
            ${q.score ? `<div class="${p}-fdsc mono" data-sc="${i}" data-layout-allow-overflow data-layout-allow-overlap>${h.esc(q.score)}</div>` : ""}</div>`;
        })
        .join("");
      const sc = e.scale || 1,
        wh = Math.round((e.h || Math.min(1400, n * pitch)) * sc);
      // a window (`h`) cuts the column off top and bottom (and softly, with `fade`) but lets the
      // score chips hang out to the right
      const mask = e.fade
        ? "-webkit-mask-image:linear-gradient(180deg, transparent 0, #000 9%, #000 91%, transparent 100%);mask-image:linear-gradient(180deg, transparent 0, #000 9%, #000 91%, transparent 100%);"
        : "";
      return `<div class="${p}-fdw" style="width:${Math.round(W * sc)}px;height:${wh}px">
        <div style="position:absolute;left:${e.h ? -60 : 0}px;top:0;width:${Math.round(W * sc) + (e.h ? 200 : 0)}px;height:${wh}px;${e.h ? `overflow:hidden;${mask}` : ""}"><div style="position:absolute;left:${e.h ? 60 : 0}px;top:0;transform:scale(${sc});transform-origin:0 0"><div data-strip style="position:absolute;left:0;top:0">${cards}</div></div></div></div>`;
    },
    setup: (node, e, c) => {
      const posts = e.posts,
        n = posts.length,
        pitch = e.pitch || 132;
      const cards = Array.from(node.querySelectorAll("[data-fc]"));
      const strip = node.querySelector("[data-strip]");
      const ins = posts.map((q, i) => c.T(q.at, c.tIn + 0.1 + i * 0.1));
      const chipAt = posts.map((q, i) => c.T(q.scoreAt, ins[i] + 0.35));
      const scr = (e.scroll || []).map((s) => ({
        t: c.T(s.at, c.tIn),
        y: s.y,
        d: s.dur || 0.9,
      }));
      let cur = posts.map((_, i) => i);
      const steps = (e.reorder || []).map((r) => {
        const order =
          r.order ||
          posts
            .map((_, i) => i)
            .sort(
              (a, b) =>
                (parseFloat(posts[b].score) || 0) -
                  (parseFloat(posts[a].score) || 0) || a - b,
            );
        const to = cur.slice();
        order.forEach((pi, slot) => {
          if (pi < n) to[pi] = slot;
        });
        const k = { t: c.T(r.at, c.tIn + 1), d: r.dur || 0.9, from: cur, to };
        cur = to;
        return k;
      });
      return (t) => {
        let sy = 0;
        scr.forEach((s) => {
          sy += (s.y - sy) * c.tw(t, s.t, s.t + s.d, c.E.io3);
        });
        strip.style.transform = `translateY(${(-sy).toFixed(1)}px)`;
        cards.forEach((cd, i) => {
          const kind = cd.dataset.kind;
          let slot = i,
            ph = 0,
            up = 1;
          steps.forEach((s) => {
            const q = c.tw(t, s.t, s.t + s.d, c.E.io3);
            slot += (s.to[i] - slot) * q;
            if (s.to[i] !== s.from[i]) {
              ph = Math.max(ph, q * (1 - q) * 4);
              up = s.to[i] < s.from[i] ? 1 : -0.5;
            }
          });
          const a = c.tw(t, ins[i], ins[i] + 0.45, c.E.outExpo);
          const x = (1 - a) * -30 + (kind === "wed" ? -30 : 16) * ph * up;
          cd.style.opacity = a.toFixed(3);
          cd.style.zIndex = kind === "wed" ? 5 : 1;
          cd.style.transform = `translate(${x.toFixed(1)}px, ${(slot * pitch).toFixed(1)}px) scale(${(1 + (kind === "wed" ? 0.06 * ph : 0)).toFixed(4)})`;
          const chip = cd.querySelector("[data-sc]");
          if (chip) {
            const k = c.tw(t, chipAt[i], chipAt[i] + 0.3, c.E.outBack);
            chip.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
            chip.style.transform = `scale(${(0.5 + 0.5 * Math.max(0, k)).toFixed(3)})`;
          }
        });
      };
    },
  };

  // A funnel: stacked trapezoids narrowing downwards with dots falling through, thinning at each
  // stage (MILLIONS / A FEW THOUSAND / A FEW HUNDRED / TOP 10).
  X.funnel = {
    css: (p) => `
      .${p}-fnw { position: relative; }
      .${p}-fnt { position: absolute; left: 0; width: 100%; text-align: center; opacity: 0; }
      .${p}-fnt b { display: block; font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 64px; line-height: 1; padding-top: 6px; white-space: nowrap; }
      .${p}-fnt span { display: block; margin-top: 4px; font-size: 24px; color: #bff4ff; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 1400,
        st = e.stages,
        n = st.length;
      const wid = st.map((_, k) => W * (1 - (k / (n - 1)) * 0.7143));
      const trap = (k) => {
        const w0 = wid[k],
          w1 = k < n - 1 ? wid[k + 1] : wid[k] * 0.82,
          y = k * 174;
        return `${W / 2 - w0 / 2},${y} ${W / 2 + w0 / 2},${y} ${W / 2 + w1 / 2},${y + 150} ${W / 2 - w1 / 2},${y + 150}`;
      };
      const sv = st
        .map(
          (_, k) =>
            `<polygon data-tz="${k}" points="${trap(k)}" fill="rgba(34,211,238,0.06)" stroke="#22d3ee" stroke-width="2.5" opacity="0"/>`,
        )
        .join("");
      const dots = Array.from(
        { length: 90 },
        (_, k) =>
          `<circle data-pt="${k}" r="${(3 + (((k * 37) % 10) / 10) * 3).toFixed(1)}" fill="${k % 9 === 0 ? "#3ddc84" : "#22d3ee"}" opacity="0"/>`,
      ).join("");
      const tx = st
        .map((s, k) => {
          const last = k === n - 1;
          const cc = s.color ? h.color(s.color) : last ? "#3ddc84" : "";
          return `<div class="${p}-fnt" data-tt="${k}" style="top:${k * 174 + 8}px"><b${cc ? ` style="color:${cc}"` : ""}>${h.esc(s.text)}</b>${s.sub ? `<span class="mono"${last ? ' style="color:#c9f7dc"' : ""}>${h.esc(s.sub)}</span>` : ""}</div>`;
        })
        .join("");
      return `<div class="${p}-fnw" style="width:${W}px;height:${n * 174}px"><svg width="${W}" height="${n * 174}" viewBox="0 0 ${W} ${n * 174}" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow>${sv}${dots}</svg>${tx}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1400,
        st = e.stages,
        n = st.length;
      const wid = st.map((_, k) => W * (1 - (k / (n - 1)) * 0.7143));
      const at = st.map((s, k) => c.T(s.at, c.tIn + 0.6 + k * 0.8));
      const keep = st.map((s, k) =>
        s.keep != null ? s.keep : Math.round(90 / Math.pow(2.4, k)),
      );
      const poly = Array.from(node.querySelectorAll("[data-tz]"));
      const txt = Array.from(node.querySelectorAll("[data-tt]"));
      const pts = Array.from(node.querySelectorAll("[data-pt]"));
      const r = c.r;
      const P = pts.map(() => ({
        x: r() - 0.5,
        s: r(),
        v: 0.18 + r() * 0.2,
        d: r() * 10,
      }));
      const t0 = c.T(e.drop, at[0]);
      const total = n * 174 - 24;
      const cols = st.map((s, k) =>
        s.color ? c.color(s.color) : k === n - 1 ? "#3ddc84" : "#22d3ee",
      );
      return (t) => {
        st.forEach((_, k) => {
          const p0 = c.tw(t, c.tIn + 0.1 + k * 0.1, c.tIn + 0.5 + k * 0.1),
            lit = c.tw(t, at[k] - 0.2, at[k] + 0.2);
          const green = k === n - 1 && lit > 0.5;
          poly[k].setAttribute(
            "opacity",
            (p0 * (0.35 + 0.65 * lit)).toFixed(3),
          );
          poly[k].setAttribute("stroke", cols[k]);
          poly[k].setAttribute(
            "fill",
            green
              ? "rgba(61,220,132,0.16)"
              : `rgba(34,211,238,${(0.04 + 0.1 * lit).toFixed(3)})`,
          );
          txt[k].style.opacity = (p0 * (0.25 + 0.75 * lit)).toFixed(3);
          txt[k].style.transform =
            `scale(${(1 + 0.08 * bump(t, at[k] + 0.2, 4)).toFixed(3)})`;
        });
        pts.forEach((el, k) => {
          const q = P[k];
          if (t < t0) {
            el.setAttribute("opacity", 0);
            return;
          }
          const u = ((t - t0) * q.v + q.d / 10) % 1,
            y = u * total;
          const s = Math.min(n - 1, Math.floor(y / 174));
          const w =
            (wid[s] +
              ((s < n - 1 ? wid[s + 1] : wid[s] * 0.82) - wid[s]) *
                Math.min(1, (y - s * 174) / 150)) *
            0.42;
          const alive = k < keep[s] && t > at[s] - 0.2;
          el.setAttribute("cx", (W / 2 + q.x * w * 2).toFixed(1));
          el.setAttribute("cy", y.toFixed(1));
          el.setAttribute("opacity", alive ? (0.35 + 0.4 * q.s).toFixed(2) : 0);
        });
      };
    },
  };

  // A stick figure with props (waiter, auctioneer, shop assistant with a customer, street performer)
  // and an optional speech bubble.
  const FIG = {
    waiter: { w: 580, h: 320, vb: "0 120 580 320", say: [250, 0] },
    auctioneer: { w: 820, h: 580, vb: "20 130 820 580", say: [470, 0] },
    shop: { w: 700, h: 330, vb: "100 250 700 330", say: [110, 0] },
    performer: { w: 740, h: 440, vb: "100 220 740 440", say: [440, 40] },
    performerTill: { w: 980, h: 440, vb: "100 220 980 440", say: [440, 40] },
    referee: { w: 640, h: 430, vb: "250 270 640 430", say: [20, 0] },
  };
  X.figure = {
    css: (p) => `
      .${p}-fgw { position: relative; }
      .${p}-fgs { position: absolute; min-height: 70px; padding: 8px 26px; border-radius: 35px 35px 35px 8px; background: #f2f3f7; color: #151a26; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 40px; line-height: 1.15; white-space: pre; opacity: 0; transform-origin: 0 100%; }`,
    markup: (e, p, h) => {
      // a shop with a `sign` draws its facade too (sign bar, awning, window) in a bigger box
      const f =
          e.variant === "shop" && e.sign
            ? { w: 800, h: 540, vb: "20 40 800 540", say: [110, 190] }
            : e.variant === "performer" && e.till
              ? FIG.performerTill
              : FIG[e.variant],
        sc = e.scale || 1;
      const k = h.color(e.color, "#f2f3f7");
      const S = (w) =>
        `stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
      let body = "";
      if (e.variant === "waiter") {
        body = `<path d="M40 420 H 540" stroke="rgba(255,255,255,0.12)" stroke-width="3"/>
          <g data-fig transform="translate(440 300)">
            <circle cx="0" cy="-116" r="26" ${S(5)}/><path d="M0 -90 V 10 M0 10 L-26 80 M0 10 L26 80" ${S(5)}/>
            <path d="M-12 -84 L12 -76 L12 -84 L-12 -76 Z" fill="#ff4d5e"/><path d="M0 -66 L-34 -20" ${S(5)}/>
            <path d="M0 -66 L44 -48 L58 -80" ${S(5)}/>
            <g><path d="M20 -82 H 100" stroke="#c9ccd8" stroke-width="5" stroke-linecap="round"/>
              <path d="M48 -86 H 80 L 76 -116 H 52 Z" fill="#ffe2a0" stroke="#ffc857" stroke-width="3" stroke-linejoin="round"/><path d="M80 -108 C 92 -108, 92 -94, 79 -94" fill="none" stroke="#ffc857" stroke-width="3"/>
              <path data-stm d="M58 -124 C 54 -134, 64 -138, 60 -150 M70 -124 C 66 -134, 76 -138, 72 -150" fill="none" stroke="#f2f3f7" stroke-width="2.5" stroke-linecap="round" opacity="0.6"/></g></g>`;
      } else if (e.variant === "auctioneer") {
        const n = e.bidders || 4;
        body = `<rect x="40" y="560" width="760" height="8" rx="4" fill="rgba(255,200,87,0.25)"/>
          <path d="M200 560 L230 380 L430 380 L460 560 Z" fill="#1a2033" stroke="#ffc857" stroke-width="3"/>
          <rect x="210" y="368" width="240" height="18" rx="6" fill="#ffc857"/>
          <circle cx="330" cy="190" r="46" ${S(6)}/>
          <circle cx="314" cy="186" r="5" fill="${k}"/><circle cx="346" cy="186" r="5" fill="${k}"/><path d="M314 208 Q330 218 346 208" ${S(4)}/>
          <path d="M330 236 L330 368" ${S(7)}/><path d="M330 270 L262 336" ${S(7)}/>
          <g data-gav><path d="M330 270 L410 300" ${S(7)}/><rect x="404" y="268" width="14" height="64" rx="4" fill="#ffc857" transform="rotate(20 411 300)"/><rect x="392" y="282" width="56" height="34" rx="8" fill="#c98a2a" transform="rotate(20 420 299)"/></g>
          <rect x="440" y="352" width="60" height="16" rx="4" fill="#c98a2a"/>
          ${Array.from({ length: n }, (_, j) => `<g data-bp="${j}" opacity="0"><circle cx="${110 + j * 190}" cy="630" r="22" fill="none" stroke="#9aa0b2" stroke-width="5"/><path d="M${110 + j * 190} 652 L${110 + j * 190} 690" stroke="#9aa0b2" stroke-width="6"/><line x1="${132 + j * 190}" y1="640" x2="${150 + j * 190}" y2="600" stroke="#9aa0b2" stroke-width="4"/><rect x="${136 + j * 190}" y="568" width="32" height="32" rx="8" fill="#22283a" stroke="#ffc857" stroke-width="2"/></g>`).join("")}`;
      } else if (e.variant === "shop") {
        const facade = e.sign
          ? `<rect x="20" y="40" width="780" height="80" rx="10" fill="#1a2033" stroke="#ffc857" stroke-width="3"/>
          ${[0, 1, 2, 3, 4, 5, 6, 7].map((j) => `<path d="M${20 + j * 97.5} 120 q48.75 50 97.5 0" fill="${j % 2 ? "#ff5c8a" : "#f2f3f7"}" opacity="0.85"/>`).join("")}
          <text x="410" y="96" text-anchor="middle" font-family="Bebas Neue" font-size="48" fill="#ffc857">${h.esc(e.sign)}</text>
          <rect x="40" y="190" width="740" height="360" rx="8" fill="rgba(255,200,87,0.06)" stroke="rgba(255,200,87,0.25)" stroke-width="2"/>
          <line x1="20" y1="560" x2="100" y2="560" stroke="rgba(255,255,255,0.25)" stroke-width="4"/>`
          : "";
        body = `${facade}<line x1="${e.sign ? 20 : 100}" y1="560" x2="800" y2="560" stroke="rgba(255,255,255,0.25)" stroke-width="4"/>
          <g data-as ${S(6)}>
            <circle cx="180" cy="360" r="34"/><path d="M180 394 L180 480 M180 480 L150 556 M180 480 L210 556 M180 420 L230 400 M180 420 L140 460"/>
            <rect x="190" y="424" width="26" height="18" rx="3" fill="#ffc857" stroke="none"/><circle cx="170" cy="356" r="4" fill="${k}" stroke="none"/><circle cx="192" cy="356" r="4" fill="${k}" stroke="none"/><path d="M168 372 Q181 382 194 372" stroke-width="4"/></g>
          <g ${S(6)}>
            <path d="M640 394 L640 480 M640 480 L612 556 M640 480 L668 556 M640 420 L600 462 M640 420 L690 470"/>
            <path d="M672 470 h58 l-8 56 h-42 z" fill="#ff9f43" stroke="#ff9f43" stroke-width="3"/><path d="M682 470 a19 19 0 0 1 38 0" stroke-width="4"/><path d="M684 490 h34 M686 508 h30" stroke="#a85a14" stroke-width="3"/>
            <g data-ch><circle cx="640" cy="360" r="34"/><circle cx="629" cy="356" r="4" fill="${k}" stroke="none"/><circle cx="651" cy="356" r="4" fill="${k}" stroke="none"/><path d="M628 378 L652 378" stroke-width="4"/></g></g>`;
      } else if (e.variant === "referee") {
        body = `<line x1="250" y1="672" x2="890" y2="672" stroke="rgba(255,255,255,0.18)" stroke-width="3"/>
          <g data-rf opacity="0" transform="translate(380 520)">
            <circle cy="-120" r="34" fill="#f2f3f7"/><rect x="-46" y="-80" width="92" height="140" rx="26" fill="#151a26" stroke="${k}" stroke-width="4"/>
            <path d="M-22 -80 L -22 60 M 0 -80 L 0 60 M 22 -80 L 22 60" stroke="${k}" stroke-width="3" opacity="0.35"/>
            <path d="M-46 70 L -40 150 M 46 70 L 40 150" stroke="${k}" stroke-width="12" stroke-linecap="round"/>
            <g data-arm><path d="M46 -60 L 110 -110" stroke="${k}" stroke-width="12" stroke-linecap="round"/></g>
            <g data-wh opacity="0"><rect x="96" y="-136" width="34" height="22" rx="10" fill="#ffc857"/><path d="M138 -150 L 158 -164 M 140 -126 L 166 -126 M 138 -104 L 158 -92" stroke="#ffc857" stroke-width="4" stroke-linecap="round"/></g></g>
          <g data-fc opacity="0" transform="translate(380 300)"><rect x="-90" y="-26" width="180" height="52" rx="26" fill="#2a2008" stroke="#ffc857" stroke-width="2.5"/><text y="9" text-anchor="middle" font-family="JetBrains Mono" font-size="24" letter-spacing="2" fill="#ffc857" style="opacity:1;white-space:normal">${h.esc(e.callText || "FAST CALL")}</text></g>
          <g data-tv transform="translate(720 470)" opacity="0">
            <rect x="-130" y="-90" width="260" height="170" rx="16" fill="#0b1a22" stroke="#22d3ee" stroke-width="5"/><rect data-tvs x="-114" y="-74" width="228" height="138" rx="8" fill="#0f2a36"/>
            <path d="M-14 -26 L 22 -6 L -14 14 Z" fill="#22d3ee"/><line x1="-40" y1="80" x2="-60" y2="120" stroke="#22d3ee" stroke-width="5"/><line x1="40" y1="80" x2="60" y2="120" stroke="#22d3ee" stroke-width="5"/>
            <text y="56" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#9beeff" style="opacity:1;white-space:normal">${h.esc(e.reviewText || "REVIEW")}</text>
            <rect data-scan x="-114" y="-74" width="228" height="8" fill="#22d3ee" opacity="0.6"/></g>
          <g data-ok opacity="0" transform="translate(720 640)"><rect x="-110" y="-28" width="220" height="56" rx="28" fill="#0c2a1c" stroke="#3ddc84" stroke-width="3"/><text y="9" text-anchor="middle" font-family="JetBrains Mono" font-size="24" letter-spacing="2" fill="#3ddc84" style="opacity:1;white-space:normal">${h.esc(e.checkedText || "✓ CHECKED")}</text></g>`;
      } else {
        const cn = e.crowd != null ? e.crowd : 18;
        const rr = seeded(e.__i + 11);
        const crowd = Array.from({ length: cn }, (_, j) => {
          const a = Math.PI * (0.05 + 0.9 * (j / Math.max(1, cn - 1))),
            r0 = 250 + (j % 3) * 46;
          return {
            x: 470 + Math.cos(a) * r0,
            y: 610 - Math.sin(a) * r0 * 0.34,
            c: ["#5b6383", "#7a819b", "#4a5170"][j % 3],
            d: rr(),
          };
        });
        body = `<line x1="100" y1="640" x2="840" y2="640" stroke="rgba(255,255,255,0.2)" stroke-width="3"/>
          <ellipse cx="470" cy="600" rx="200" ry="34" fill="rgba(255,200,87,0.12)"/>
          ${crowd.map((q, j) => `<g data-cw="${j}" data-d="${q.d.toFixed(3)}" opacity="0"><circle cx="${q.x.toFixed(1)}" cy="${(q.y - 28).toFixed(1)}" r="16" fill="${q.c}"/><rect x="${(q.x - 18).toFixed(1)}" y="${(q.y - 8).toFixed(1)}" width="36" height="48" rx="14" fill="${q.c}"/></g>`).join("")}
          <g ${S(7)}><circle cx="470" cy="400" r="34"/><circle cx="459" cy="396" r="4" fill="${k}" stroke="none"/><circle cx="481" cy="396" r="4" fill="${k}" stroke="none"/><path d="M458 412 Q470 424 482 412" stroke-width="4"/>
            <path d="M470 434 L470 520 M470 520 L440 594 M470 520 L500 594"/><path data-la d="M470 456 L420 430"/><path data-ra d="M470 456 L520 430"/></g>
          ${[0, 1, 2].map((j) => `<circle data-ball="${j}" r="14" fill="${["#ff9f43", "#22d3ee", "#ff5c8a"][j]}"/>`).join("")}
          <g data-hat><path d="M560 600 h80 l-10 -40 h-60 z" fill="#2a3048" stroke="#ffc857" stroke-width="3"/><ellipse cx="600" cy="600" rx="56" ry="10" fill="#2a3048" stroke="#ffc857" stroke-width="3"/></g>
          ${
            e.till
              ? `<g data-till><rect x="880" y="420" width="190" height="150" rx="14" fill="#1a2033" stroke="#3ddc84" stroke-width="3"/><rect x="900" y="440" width="150" height="46" rx="6" fill="rgba(61,220,132,0.18)"/>
            <text x="975" y="473" text-anchor="middle" font-family="JetBrains Mono" font-size="24" fill="#3ddc84">TILL</text><rect x="900" y="500" width="150" height="50" rx="6" fill="#121726"/><rect x="900" y="570" width="170" height="70" fill="#141a2a"/></g>
            ${Array.from({ length: 7 }, (_, j) => `<g data-co="${j}" opacity="0"><circle r="16" fill="#ffc857" stroke="#c98a2a" stroke-width="3"/><text y="7" text-anchor="middle" font-family="Bebas Neue" font-size="20" fill="#7a4d0a">$</text></g>`).join("")}`
              : ""
          }`;
      }
      const say = e.say
        ? `<div class="${p}-fgs" data-say style="left:${e.say.x != null ? e.say.x : f.say[0]}px;top:${e.say.y != null ? e.say.y : f.say[1]}px${e.say.size ? `;font-size:${e.say.size}px` : ""}">${h.esc(e.say.text)}</div>`
        : "";
      return `<div class="${p}-fgw" style="width:${Math.round(f.w * sc)}px;height:${Math.round(f.h * sc)}px"><div style="position:absolute;left:0;top:0;width:${f.w}px;height:${f.h}px;transform:scale(${sc});transform-origin:0 0">
        <svg width="${f.w}" height="${f.h}" viewBox="${f.vb}" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow>${body}</svg>${say}</div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const sayEl = $("[data-say]"),
        sayAt = e.say ? c.T(e.say.at, c.tIn + 0.5) : 0,
        sayOut = e.say && e.say.out ? c.T(e.say.out, null) : null;
      const v = e.variant;
      const strike = (t, s) =>
        t > s && t < s + 0.5 ? Math.sin(((t - s) / 0.5) * Math.PI) : 0;
      const fig = $("[data-fig]"),
        stm = $("[data-stm]"),
        walk = e.walk ? c.T(e.walk.at, c.tIn + 0.2) : c.tIn + 0.2,
        walkD = (e.walk && e.walk.dur) || 1.4;
      const gav = $("[data-gav]"),
        hits = (e.hits || [c.tIn + 0.5]).map((a) => c.T(a, c.tIn + 0.5)),
        bps = Array.from(node.querySelectorAll("[data-bp]")),
        bidAt = c.T(e.bidAt, c.tIn + 0.4);
      const as = $("[data-as]"),
        ch = $("[data-ch]"),
        leanAt = e.lean ? c.T(e.lean.at, c.tIn + 0.5) : null,
        leanEnd = e.lean && e.lean.until ? c.T(e.lean.until, null) : null,
        shakeAt = e.shake ? c.T(e.shake, null) : null;
      const rfEl = $("[data-rf]"),
        rfArm = $("[data-arm]"),
        rfWh = $("[data-wh]"),
        rfFc = $("[data-fc]"),
        rfTv = $("[data-tv]"),
        rfScan = $("[data-scan]"),
        rfOk = $("[data-ok]"),
        rfTvs = $("[data-tvs]");
      const rfAt = c.T(e.at, c.tIn + 0.3),
        rfWhistle = c.T(e.whistle, rfAt + 0.8),
        rfReview = c.T(e.review, rfWhistle + 1.2),
        rfChecked = c.T(e.checked, rfReview + 1.8);
      const rfPop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const cws = Array.from(node.querySelectorAll("[data-cw]")),
        balls = Array.from(node.querySelectorAll("[data-ball]")),
        la = $("[data-la]"),
        ra = $("[data-ra]"),
        hat = $("[data-hat]"),
        cos = Array.from(node.querySelectorAll("[data-co]")),
        tillAt = c.T(e.till, c.tIn + 1.5),
        crowdAt = c.T(e.crowdAt, c.tIn + 0.5);
      return (t) => {
        if (sayEl) {
          let a = c.tw(t, sayAt - 0.1, sayAt + 0.3, c.E.outBack);
          if (sayOut != null) a *= 1 - c.tw(t, sayOut - 0.1, sayOut + 0.2);
          sayEl.style.opacity = Math.min(1, Math.max(0, a)).toFixed(3);
          sayEl.style.transform = `scale(${(0.6 + 0.4 * Math.min(1.04, Math.max(0, a))).toFixed(3)})`;
        }
        if (v === "waiter") {
          const wk = c.tw(t, walk, walk + walkD, c.E.io3);
          const bob =
            Math.abs(Math.sin(t * 7)) * 5 * (wk > 0 && wk < 1 ? 1 : 0);
          fig.setAttribute(
            "transform",
            `translate(${(440 - 270 * wk).toFixed(1)} ${(300 - bob).toFixed(1)})`,
          );
          stm.setAttribute(
            "transform",
            `translate(0 ${(-((t * 12) % 8)).toFixed(1)})`,
          );
        } else if (v === "auctioneer") {
          const k = hits.reduce((m, s) => m + strike(t, s), 0);
          gav.setAttribute(
            "transform",
            `rotate(${(-28 * Math.min(1, k)).toFixed(1)} 330 270)`,
          );
          bps.forEach((g, j) => {
            const q = c.tw(
              t,
              bidAt + j * 0.12,
              bidAt + 0.4 + j * 0.12,
              c.E.outBack,
            );
            g.setAttribute(
              "opacity",
              Math.min(1, Math.max(0, q) * 2).toFixed(3),
            );
            g.setAttribute(
              "transform",
              `translate(0 ${((1 - Math.min(1, q)) * 30 - (t > bidAt + 0.8 ? 6 * Math.max(0, Math.sin(t * 6 + j * 1.7)) : 0)).toFixed(1)})`,
            );
          });
        } else if (v === "shop") {
          const lean =
            leanAt == null
              ? 0
              : c.tw(t, leanAt - 0.2, leanAt + 0.4, c.E.lin) *
                (leanEnd == null
                  ? 1
                  : 1 - c.tw(t, leanEnd, leanEnd + 0.5, c.E.lin));
          as.setAttribute(
            "transform",
            `translate(${(60 * lean).toFixed(1)} 0)`,
          );
          const sh =
            shakeAt != null && t > shakeAt && t < shakeAt + 1.4
              ? Math.sin((t - shakeAt) * 22) * 14 * (1 - (t - shakeAt) / 1.4)
              : 0;
          ch.setAttribute("transform", `rotate(${sh.toFixed(1)} 640 394)`);
        } else if (v === "referee") {
          const ob2 = (q) => Math.min(1, Math.max(0, q) * 2).toFixed(3);
          const rf = c.tw(t, rfAt, rfAt + 0.5, c.E.outBack);
          rfEl.setAttribute("opacity", ob2(rf));
          rfEl.setAttribute(
            "transform",
            `translate(380 ${(520 + (1 - Math.min(1, rf)) * 40).toFixed(1)})`,
          );
          const fa = c.tw(t, rfWhistle - 0.1, rfWhistle + 0.15, c.E.outBack);
          rfWh.setAttribute(
            "opacity",
            (
              fa *
              (0.6 +
                0.4 * Math.abs(Math.sin(t * 14)) * rfPop(t, rfWhistle, 1.5) +
                0.4 * (1 - rfPop(t, rfWhistle, 1.5)))
            ).toFixed(3),
          );
          rfArm.setAttribute(
            "transform",
            `rotate(${(-12 * fa).toFixed(2)} 46 -60)`,
          );
          rfFc.setAttribute("opacity", ob2(fa));
          rfFc.setAttribute(
            "transform",
            `translate(380 ${(300 - 10 * Math.min(1, fa)).toFixed(1)})`,
          );
          const tv = c.tw(t, rfReview - 0.2, rfReview + 0.25, c.E.outBack);
          rfTv.setAttribute("opacity", ob2(tv));
          rfTv.setAttribute(
            "transform",
            `translate(720 470) scale(${(0.6 + 0.4 * Math.min(1.08, tv)).toFixed(3)})`,
          );
          const scn = c.tw(t, rfReview + 0.2, rfChecked, c.E.io3);
          rfScan.setAttribute("y", (-74 + 130 * ((scn * 2) % 1)).toFixed(1));
          rfScan.setAttribute(
            "opacity",
            (scn > 0 && scn < 1 ? 0.7 : 0).toFixed(2),
          );
          const ok = c.tw(t, rfChecked, rfChecked + 0.3, c.E.outBack);
          rfOk.setAttribute("opacity", ob2(ok));
          rfOk.setAttribute(
            "transform",
            `translate(720 ${(640 + (1 - Math.min(1, ok)) * 20).toFixed(1)})`,
          );
          rfTvs.setAttribute("fill", ok > 0.5 ? "#0f3324" : "#0f2a36");
        } else {
          [0, 1, 2].forEach((j) => {
            const ph = t * 3.2 + j * ((Math.PI * 2) / 3);
            balls[j].setAttribute("cx", (470 + Math.sin(ph) * 54).toFixed(1));
            balls[j].setAttribute(
              "cy",
              (360 - Math.abs(Math.cos(ph)) * 120).toFixed(1),
            );
          });
          la.setAttribute(
            "d",
            `M470 456 L${(420 + 6 * Math.sin(t * 6.4)).toFixed(1)} ${(428 + 8 * Math.cos(t * 6.4)).toFixed(1)}`,
          );
          ra.setAttribute(
            "d",
            `M470 456 L${(520 - 6 * Math.sin(t * 6.4)).toFixed(1)} ${(428 - 8 * Math.cos(t * 6.4)).toFixed(1)}`,
          );
          cws.forEach((g, j) => {
            const d = +g.dataset.d;
            const q = c.tw(
              t,
              crowdAt + d * 0.8,
              crowdAt + 0.4 + d * 0.8,
              c.E.outBack,
            );
            g.setAttribute(
              "opacity",
              Math.min(1, Math.max(0, q) * 2).toFixed(3),
            );
            g.setAttribute(
              "transform",
              `translate(0 ${((1 - Math.min(1, q)) * 30 - (t > crowdAt + 1.4 ? 6 * Math.max(0, Math.sin(t * 7 + j)) : 0)).toFixed(1)})`,
            );
          });
          cos.forEach((g, j) => {
            const s0 = tillAt + j * 0.35,
              ph = t > s0 ? ((t - s0) % 2.45) / 0.9 : -1;
            if (ph < 0 || ph > 1) {
              g.setAttribute("opacity", 0);
              return;
            }
            const x = 950 + (600 - 950) * ph,
              y = 430 - Math.sin(ph * Math.PI) * 170 + ph * 150;
            g.setAttribute(
              "opacity",
              (Math.min(1, ph * 6) * (ph > 0.9 ? (1 - ph) * 10 : 1)).toFixed(3),
            );
            g.setAttribute(
              "transform",
              `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
            );
          });
          hat.setAttribute(
            "transform",
            `translate(0 ${(-4 * bump(t, crowdAt + 0.9, 3) * Math.sin(t * 20)).toFixed(1)})`,
          );
        }
      };
    },
  };

  // A crowd of dots split by a coin flip into two shop windows (A wider than B); people walk in and
  // two pills count up their walk-in rates.
  const ABA = { x: 220, w: 680 },
    ABB = { x: 1180, w: 440 },
    ABY = 420,
    ABH = 350;
  X["ab-split"] = {
    css: (p) => `
      .${p}-abw { position: relative; width: 1560px; height: 740px; }
      .${p}-abp { position: absolute; top: 640px; height: 70px; padding: 0 24px; border-radius: 20px; background: rgba(6,7,12,0.85); border: 2px solid rgba(34,211,238,0.6); display: flex; align-items: center; gap: 14px; font-size: 26px; white-space: nowrap; opacity: 0; color: #f2f3f7; }
      .${p}-abp b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 52px; color: #22d3ee; padding-top: 6px; }`,
    markup: (e, p, h) => {
      const shop = (s, k, c, goods, name) => {
        const na = Math.round(s.w / 68);
        return `<g data-shop="${k}" opacity="0">
          <rect x="${s.x}" y="${ABY}" width="${s.w}" height="${ABH}" rx="14" fill="#121726" stroke="${c}" stroke-width="3"/>
          <g data-aw="${k}" opacity="0">${Array.from({ length: na }, (_, j) => `<path d="M${s.x + j * (s.w / na)} ${ABY} q${s.w / na / 2} 40 ${s.w / na} 0" fill="${j % 2 ? "#ff5c8a" : "#f2f3f7"}" opacity="0.85"/>`).join("")}</g>
          <rect x="${s.x + 30}" y="${ABY + 70}" width="${s.w - 190}" height="180" rx="10" fill="rgba(255,200,87,0.08)" stroke="rgba(255,200,87,0.4)" stroke-width="2"/>
          <g data-gd="${k}" opacity="0">${goods}</g>
          <rect x="${s.x + s.w - 130}" y="${ABY + 110}" width="100" height="${ABH - 110}" rx="8" fill="#1d2438" stroke="${c}" stroke-width="2"/><circle cx="${s.x + s.w - 48}" cy="${ABY + 240}" r="5" fill="${c}"/>
          ${name ? `<text x="${s.x + s.w / 2}" y="${ABY - 18}" text-anchor="middle" font-family="JetBrains Mono" font-size="26" letter-spacing="3" fill="${c}">${h.esc(name)}</text>` : ""}</g>`;
      };
      const bread = (x, y) =>
        `<ellipse cx="${x}" cy="${y}" rx="46" ry="24" fill="#c98a2a"/><path d="M${x - 26} ${y - 10} l10 14 M${x - 4} ${y - 14} l10 14 M${x + 18} ${y - 12} l10 14" stroke="#7a4d0a" stroke-width="4" stroke-linecap="round"/>`;
      const cake = (x, y) =>
        `<rect x="${x - 40}" y="${y - 20}" width="80" height="44" rx="6" fill="#ff9fc0"/><rect x="${x - 40}" y="${y - 30}" width="80" height="14" rx="6" fill="#f2f3f7"/><circle cx="${x}" cy="${y - 40}" r="8" fill="#ff4d5e"/>`;
      const names = e.names || [];
      const nCrowd = e.crowd || 40;
      const walkers = Array.from(
        { length: 30 },
        (_, k) =>
          `<g data-wk="${k}" opacity="0"><circle r="13" fill="${k % 10 === 3 ? "#22d3ee" : "#9aa0b2"}"/><rect x="-11" y="14" width="22" height="26" rx="9" fill="${k % 10 === 3 ? "#22d3ee" : "#9aa0b2"}"/></g>`,
      ).join("");
      const pill = (k, x) =>
        `<div class="${p}-abp" data-pill="${k}" style="left:${x}px"><span>${h.esc(e.pillText || "walk in")}</span><b data-pv="${k}">0.0%</b></div>`;
      return `<div class="${p}-abw"><svg width="1560" height="640" viewBox="100 150 1560 640" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow>
        ${shop(ABA, 0, "#9aa0b2", [0, 1, 2, 3].map((j) => bread(ABA.x + 90 + j * 115, ABY + 190)).join(""), names[0])}${shop(ABB, 1, "#22d3ee", [0, 1].map((j) => cake(ABB.x + 90 + j * 110, ABY + 190)).join(""), names[1])}
        <g data-crowd opacity="0">${Array.from({ length: nCrowd }, (_, k) => `<circle cx="${700 + (k % 20) * 26}" cy="${196 + Math.floor(k / 20) * 30}" r="10" fill="#5b6383"/>`).join("")}</g>
        <g data-coin opacity="0"><ellipse data-ce cx="960" cy="270" rx="46" ry="46" fill="#ffc857" stroke="#c98a2a" stroke-width="5"/><text data-cx x="960" y="288" text-anchor="middle" font-family="Bebas Neue" font-size="50" fill="#7a4d0a">A</text></g>
        ${walkers}</svg>${pill(0, 300)}${pill(1, 1150)}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s),
        $$ = (s) => Array.from(node.querySelectorAll(s));
      const shopsAt = c.T(e.shopsAt, c.tIn + 0.3),
        awnAt = c.T(e.awningAt, shopsAt + 0.7),
        goodsAt = c.T(e.goodsAt, shopsAt + 1),
        flip = c.T(e.flip, c.tIn + 1.2),
        walk = c.T(e.walk, flip + 0.2),
        cmp = c.T(e.cmp, walk + 1.5);
      const shops = $$("[data-shop]"),
        aws = $$("[data-aw]"),
        gds = $$("[data-gd]"),
        crowd = $("[data-crowd]"),
        coin = $("[data-coin]"),
        ce = $("[data-ce]"),
        cx = $("[data-cx]");
      const wk = $$("[data-wk]"),
        pills = $$("[data-pill]"),
        pvs = $$("[data-pv]");
      const rates = e.rates || [12, 13.6];
      const r = c.r;
      const W = wk.map((_, k) => ({ b: k % 10 === 3, d: k * 0.21, s: r() }));
      return (t) => {
        shops.forEach((g, k) => {
          const a = c.tw(
            t,
            shopsAt + k * 0.3,
            shopsAt + 0.6 + k * 0.3,
            c.E.outExpo,
          );
          g.setAttribute("opacity", a.toFixed(3));
          g.setAttribute(
            "transform",
            `translate(0 ${((1 - a) * 40).toFixed(1)})`,
          );
        });
        const bk = c.tw(t, awnAt, awnAt + 0.4),
          gd = c.tw(t, goodsAt, goodsAt + 0.4);
        aws.forEach((g) => g.setAttribute("opacity", bk.toFixed(3)));
        gds.forEach((g) => g.setAttribute("opacity", gd.toFixed(3)));
        crowd.setAttribute(
          "opacity",
          (c.tw(t, c.tIn + 0.1, c.tIn + 0.5) * 0.9).toFixed(3),
        );
        const spin = t > flip - 0.3;
        const cs = spin ? Math.cos((t - flip + 0.3) * 9) : 1;
        ce.setAttribute("rx", (46 * Math.max(0.08, Math.abs(cs))).toFixed(1));
        cx.setAttribute("opacity", Math.abs(cs) > 0.4 ? 1 : 0);
        const face = cs >= 0 ? "A" : "B";
        if (cx.textContent !== face) cx.textContent = face;
        coin.setAttribute(
          "opacity",
          c.tw(t, c.tIn + 0.2, c.tIn + 0.6).toFixed(3),
        );
        wk.forEach((g, k) => {
          const w = W[k],
            s = walk + w.d,
            u = (t - s) / 1.6;
          if (u <= 0) {
            g.setAttribute("opacity", 0);
            return;
          }
          const uu = Math.min(1, u),
            dx = w.b ? ABB.x + ABB.w - 80 : ABA.x + ABA.w - 80,
            dy = ABY + 250;
          const lerp = (a, b, q) => a + (b - a) * q;
          const x =
            uu < 0.3
              ? 960
              : lerp(960, dx + (w.s - 0.5) * 30, c.E.io3((uu - 0.3) / 0.7));
          const y =
            uu < 0.3
              ? lerp(200, 300, uu / 0.3)
              : lerp(300, dy, c.E.io3((uu - 0.3) / 0.7));
          g.setAttribute(
            "opacity",
            (u > 1 ? Math.max(0, 1 - (u - 1) * 4) : 1).toFixed(3),
          );
          g.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${(y - Math.abs(Math.sin(t * 10 + k)) * 6).toFixed(1)})`,
          );
        });
        const ct = c.tw(t, cmp - 0.2, cmp + 0.3, c.E.outExpo);
        const kk = c.tw(t, cmp, cmp + 1.4, c.E.out3);
        pills.forEach((pl, k) => {
          pl.style.opacity = ct.toFixed(3);
          pvs[k].textContent = `${(rates[k] * kk).toFixed(1)}%`;
        });
        if (e.win !== false) {
          const done = t > cmp + 1.4;
          pills[1].style.borderColor = done ? "#3ddc84" : "";
          pills[1].style.boxShadow = done
            ? "0 0 30px rgba(61,220,132,0.4)"
            : "none";
        }
      };
    },
  };

  // A white survey card: a question, a sub line and three face buttons; each pick turns a face green.
  X.survey = {
    css: (p) => `
      .${p}-svc { position: relative; height: 330px; border-radius: 28px; background: #f2f3f7; color: #0d1018; box-shadow: 0 30px 80px rgba(0,0,0,0.6); }
      .${p}-svq { position: absolute; left: 0; top: 34px; width: 100%; text-align: center; font-size: 40px; font-weight: 700; white-space: nowrap; }
      .${p}-svs { position: absolute; left: 0; top: 92px; width: 100%; text-align: center; font-size: 24px; color: #565b6a; white-space: nowrap; }
      .${p}-svf { position: absolute; top: 150px; width: 150px; height: 150px; border-radius: 28px; display: flex; align-items: center; justify-content: center; }`,
    markup: (e, p, h) => {
      const W = e.w || 820;
      const face = (m, col) =>
        `<svg width="120" height="120" viewBox="-60 -60 120 120"><circle r="50" fill="none" stroke="${col}" stroke-width="6"/><circle cx="-17" cy="-12" r="6" fill="${col}"/><circle cx="17" cy="-12" r="6" fill="${col}"/>${m === 0 ? `<path d="M-20 22 L20 22" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : m === 1 ? `<path d="M-20 18 Q0 30 20 18" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : `<path d="M-24 14 Q0 42 24 14" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>`}</svg>`;
      const faces = [0, 1, 2]
        .map(
          (k) =>
            `<div class="${p}-svf" data-sf="${k}" style="left:${W / 2 - 260 + k * 185}px;background:rgba(13,16,24,0.06)">${face(k, "#565b6a")}</div>`,
        )
        .join("");
      return `<div class="${p}-svc" style="width:${W}px"><div class="${p}-svq">${h.esc(e.question)}</div>${e.sub ? `<div class="${p}-svs mono">${h.esc(e.sub)}</div>` : ""}${faces}</div>`;
    },
    setup: (node, e, c) => {
      const fs = Array.from(node.querySelectorAll("[data-sf]"));
      const picks = (e.picks || [])
        .map((k) => ({ t: c.T(k.at, c.tIn + 1), f: k.face }))
        .sort((a, b) => a.t - b.t);
      const face = (m, col) =>
        `<svg width="120" height="120" viewBox="-60 -60 120 120"><circle r="50" fill="none" stroke="${col}" stroke-width="6"/><circle cx="-17" cy="-12" r="6" fill="${col}"/><circle cx="17" cy="-12" r="6" fill="${col}"/>${m === 0 ? `<path d="M-20 22 L20 22" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : m === 1 ? `<path d="M-20 18 Q0 30 20 18" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : `<path d="M-24 14 Q0 42 24 14" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>`}</svg>`;
      let state = -2;
      return (t) => {
        let pick = -1,
          pt = -9;
        picks.forEach((k) => {
          if (t >= k.t) {
            pick = k.f;
            pt = k.t;
          }
        });
        if (pick !== state) {
          state = pick;
          fs.forEach((f, k) => {
            f.innerHTML = face(k, pick === k ? "#06200f" : "#565b6a");
            f.style.background = pick === k ? "#3ddc84" : "rgba(13,16,24,0.06)";
          });
        }
        fs.forEach((f, k) => {
          f.style.transform = `scale(${(1 + (pick === k ? 0.12 * bump(t, pt, 6) : 0)).toFixed(3)})`;
        });
      };
    },
  };

  // Vertical audio bars (a waveform); `match` turns them gold and pops a MATCH badge.
  X.waveform = {
    css: (p) => `
      .${p}-wvc { position: relative; box-sizing: border-box; }
      .${p}-wvk { padding: 14px; border-radius: 14px; background: #141928; border: 2px solid #2c3450; }
      .${p}-wvm { position: absolute; right: -18px; top: -30px; height: 50px; padding: 6px 20px 0; border-radius: 12px; background: #ffc857; color: #2a1d00; font-family: "Bebas Neue", sans-serif; font-size: 44px; line-height: 44px; white-space: nowrap; opacity: 0; box-shadow: 0 0 30px rgba(255,200,87,0.5); }`,
    markup: (e, p, h) => {
      const W = e.w || 340,
        H = e.h || 80,
        n = e.n || 30;
      const rr = seeded(e.seed != null ? e.seed : 900);
      const col = h.color(e.color, "#cfd4e6");
      const bars = Array.from({ length: n }, (_, i) => {
        const bh = H * (0.25 + 0.75 * rr()),
          bw = (W / n) * (0.35 + 0.4 * rr());
        return `<rect data-b="${i}" data-h="${bh.toFixed(1)}" x="${((i * W) / n).toFixed(1)}" y="${((H - bh) / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${col}"/>`;
      }).join("");
      return `<div class="${p}-wvc${e.card ? ` ${p}-wvk` : ""}" data-card style="width:${W + (e.card ? 28 : 0) + (e.tail || 0)}px;height:${H + (e.card ? 28 : 0)}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:visible">${bars}</svg>${e.match != null ? `<div class="${p}-wvm" data-mt data-overlay data-layout-allow-overlap${e.tail ? ` style="right:12px;top:calc(50% - 25px)"` : ""}>${h.esc(e.matchText || "MATCH")}</div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll("[data-b]"));
      const n = bars.length,
        H = e.h || 80;
      const card = node.querySelector("[data-card]"),
        mt = node.querySelector("[data-mt]");
      const at = c.T(e.at, c.tIn + 0.2),
        match = e.match != null ? c.T(e.match, null) : null;
      const from = rgbOf(c.color(e.color, "#cfd4e6")),
        gold = rgbOf("#ffc857");
      return (t) => {
        const m = match != null ? c.tw(t, match, match + 0.3) : 0;
        const fill = rgba(mixRgb(from, gold, m));
        bars.forEach((b, i) => {
          const a = c.tw(
            t,
            at + (i / n) * 0.7,
            at + 0.3 + (i / n) * 0.7,
            c.E.outBack,
          );
          const bh0 = +b.dataset.h;
          const wob = e.live ? 1 + 0.16 * Math.sin(t * 6 + i * 0.9) : 1;
          const bh = Math.max(0.5, bh0 * Math.max(0, a) * wob * (1 + 0.1 * m));
          b.setAttribute("height", bh.toFixed(1));
          b.setAttribute("y", ((H - bh) / 2).toFixed(1));
          b.setAttribute("fill", fill);
        });
        if (e.card && m > 0) {
          card.style.borderColor = rgba(mixRgb([44, 52, 80], gold, m));
          card.style.background = rgba(mixRgb([20, 25, 40], [42, 32, 8], m));
        }
        if (mt) {
          const k = c.tw(t, match, match + 0.3, c.E.outBack);
          mt.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          mt.style.transform = `scale(${(0.6 + 0.4 * Math.min(1.1, Math.max(0, k))).toFixed(3)})`;
        }
      };
    },
  };

  // A green umbrella (SAFE HARBOUR) over the Glimpse building; a rain of copyright notices deflects off it.
  X.umbrella = {
    css: (p) => `.${p}-umw { position: relative; }`,
    markup: (e, p, h) => {
      const sc = e.scale || 1,
        n = e.drops || 22;
      const q = `${p}u${e.__i}`;
      const rain = Array.from(
        { length: n },
        (_, i) =>
          `<g data-rn="${i}" opacity="0"><circle r="13" fill="rgba(255,77,94,0.25)" stroke="#ff4d5e" stroke-width="2"/><path d="M5 -4 A6 6 0 1 0 5 4" fill="none" stroke="#ff8a96" stroke-width="2.5" stroke-linecap="round"/></g>`,
      ).join("");
      const wins = Array.from(
        { length: 12 },
        (_, i) =>
          `<rect x="${258 + (i % 3) * 74}" y="${400 + Math.floor(i / 3) * 48}" width="56" height="30" rx="4" fill="#ffd27a" opacity="${(0.25 + ((i * 37) % 10) / 20).toFixed(2)}"/>`,
      ).join("");
      return `<div class="${p}-umw" style="width:${Math.round(520 * sc)}px;height:${Math.round(660 * sc)}px"><svg width="${Math.round(520 * sc)}" height="${Math.round(660 * sc)}" viewBox="100 0 520 660" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow><defs><linearGradient id="${q}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2236"/><stop offset="1" stop-color="#0c101c"/></linearGradient></defs>
        <rect x="230" y="300" width="260" height="320" rx="10" fill="url(#${q}g)" stroke="#2f3854" stroke-width="3"/>${wins}
        <text x="360" y="605" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#9aa0b2">${h.esc(e.name || "GLIMPSE")}</text>
        ${rain}
        <g data-umb opacity="0"><path d="M120 220 Q 360 20 600 220 Q 560 196 520 220 Q 480 196 440 220 Q 400 196 360 220 Q 320 196 280 220 Q 240 196 200 220 Q 160 196 120 220 Z" fill="rgba(61,220,132,0.22)" stroke="#3ddc84" stroke-width="5" stroke-linejoin="round" style="filter:drop-shadow(0 0 18px rgba(61,220,132,0.5))"/>
          <path d="M360 40 V 300 Q 360 330 334 330" fill="none" stroke="#3ddc84" stroke-width="6" stroke-linecap="round"/>
          <text x="360" y="176" text-anchor="middle" font-family="Bebas Neue" font-size="46" letter-spacing="3" fill="#c9f7dc">${h.esc(e.label || "SAFE HARBOUR")}</text></g></svg>
        ${window.GLIMPSE ? `<div data-glo style="position:absolute;left:${Math.round(220 * sc)}px;top:${Math.round(312 * sc)}px;transform:scale(${sc});transform-origin:0 0">${window.GLIMPSE.logo(80)}</div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const um = node.querySelector("[data-umb]");
      const drops = Array.from(node.querySelectorAll("[data-rn]"));
      const rr = seeded(e.__i + 5);
      const D = drops.map(() => ({
        x: 120 + rr() * 480,
        d: rr(),
        v: 0.9 + rr() * 0.5,
      }));
      const prot = c.T(e.at, c.tIn + 1),
        O0 = c.T(e.rain, c.tIn + 0.3);
      const glo = node.querySelector("[data-glo]");
      const sc0 = e.scale || 1;
      return (t) => {
        if (glo)
          glo.style.transform = `translateY(${(Math.sin(t * 2) * 3 * sc0).toFixed(1)}px) scale(${sc0})`;
        const u = c.tw(t, prot - 0.25, prot + 0.05, c.E.in3);
        um.setAttribute("opacity", u.toFixed(3));
        um.setAttribute(
          "transform",
          `translate(0 ${(-(1 - u) * 160 + 10 * bump(t, prot + 0.05, 7)).toFixed(1)})`,
        );
        drops.forEach((el, i) => {
          const d = D[i];
          const ph = ((((t - O0) * 0.55 * d.v + d.d) % 1) + 1) % 1;
          let y = -40 + ph * 680,
            x = d.x,
            op = t > O0 ? 0.9 : 0;
          if (t > prot && y > 200) {
            const k = (y - 200) / 480;
            y = 200 - Math.sin(k * Math.PI) * 50;
            x = d.x + (d.x < 360 ? -1 : 1) * k * 260;
            op *= 1 - k;
          }
          el.setAttribute("opacity", Math.max(0, op).toFixed(3));
          el.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
          );
        });
      };
    },
  };

  // Confetti: a burst of paper pieces over the whole frame from a point, on a beat.
  X.confetti = {
    absolute: true,
    css: (p) =>
      `.${p}-cfw { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; pointer-events: none; }`,
    markup: (e, p, h) => {
      const n = e.count || 70;
      const cols = (
        e.colors || ["#ff9f43", "#ff5c8a", "#a78bff", "#ffc857", "#3ddc84"]
      ).map((k) => h.color(k));
      const rr = seeded(e.__i + 31);
      let out = "";
      for (let k = 0; k < n; k++) {
        const w = 10 + rr() * 12,
          hh = 6 + rr() * 8;
        out += `<rect data-cf="${k}" data-v="${((rr() - 0.5) * 1500).toFixed(1)},${(-350 - rr() * 450).toFixed(1)},${(rr() * 360).toFixed(0)},${((rr() - 0.5) * 800).toFixed(0)},${(rr() * 0.4).toFixed(3)},${((rr() - 0.5) * 200).toFixed(1)}" x="${(-w / 2).toFixed(1)}" y="${(-hh / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${hh.toFixed(1)}" rx="2" fill="${cols[k % cols.length]}" opacity="0"/>`;
      }
      return `<svg class="${p}-cfw" viewBox="0 0 1920 1080" data-layout-allow-overlap>${out}</svg>`;
    },
    setup: (node, e, c) => {
      const pcs = Array.from(node.querySelectorAll("[data-cf]")).map((el) => {
        const [vx, vy, rot, vr, d, ox] = el.dataset.v.split(",").map(Number);
        return { el, vx, vy, rot, vr, d, ox };
      });
      const at = c.T(e.at, c.tIn + 0.5);
      const cx = e.cx != null ? e.cx : 940,
        cy = e.cy != null ? e.cy : 520;
      return (t) => {
        pcs.forEach((q) => {
          const dt = t - (at + q.d * 0.5);
          if (dt <= 0) {
            q.el.setAttribute("opacity", 0);
            return;
          }
          const x = cx + q.ox + q.vx * dt * 0.6,
            y = cy + q.vy * dt + 700 * dt * dt;
          q.el.setAttribute("opacity", dt < 2.2 ? 1 : 0);
          q.el.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(q.rot + q.vr * dt).toFixed(1)})`,
          );
        });
      };
    },
  };

  // Floating reactions: small chat bubbles (avatar, vote letter, message) that pop in, drift up and fade.
  X["chat-bubbles"] = {
    css: (p) => `
      .${p}-cbw { position: relative; height: 1px; }
      .${p}-cbb { position: absolute; top: 0; height: 46px; padding: 0 14px 0 8px; border-radius: 23px; background: rgba(12,16,28,0.95); border: 1.5px solid rgba(255,255,255,0.16); display: flex; align-items: center; gap: 8px; font-size: 22px; white-space: nowrap; opacity: 0; color: #f2f3f7; }
      .${p}-cbb i { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 13px; font-weight: 700; color: #fff; flex: none; }
      .${p}-cbb b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 28px; padding-top: 3px; }`,
    markup: (e, p, h) => {
      const AV = ["#5b3a9a", "#2b6cb0", "#9a3a5b", "#2f7a6a", "#7a5a2a"];
      const items = e.items
        .map(
          (it, i) =>
            `<div class="${p}-cbb" data-cb="${i}" style="${it.side === "right" ? "right:0" : "left:0"}"><i style="background:${h.color(it.col, AV[i % 5])}">${h.esc(it.ini || "")}</i>${it.vote ? `<b style="color:${h.color(it.color, "#ffe2a0")}">${h.esc(it.vote)}</b>` : ""}${h.esc(it.text)}</div>`,
        )
        .join("");
      return `<div class="${p}-cbw" style="width:${e.w || 600}px" data-layout-allow-overlap>${items}</div>`;
    },
    setup: (node, e, c) => {
      const els = Array.from(node.querySelectorAll("[data-cb]"));
      const rise = e.rise != null ? e.rise : 540,
        dur = e.dur || 2.6;
      const at = e.items.map((it) => c.T(it.at, c.tIn));
      return (t) => {
        els.forEach((el, i) => {
          const pp = c.tw(t, at[i], at[i] + dur, c.E.lin);
          el.style.opacity = (
            t < at[i]
              ? 0
              : Math.min(1, pp * 6) * (1 - c.tw(pp, 0.75, 1, c.E.lin))
          ).toFixed(3);
          el.style.transform = `translateY(${(rise * (1 - pp)).toFixed(1)}px)`;
        });
      };
    },
  };

