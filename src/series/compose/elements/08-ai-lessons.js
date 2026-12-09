  // ---------- the assistant: a chat phone ("Hey Glimpse") ----------
  const CHAT_SPARK = `<svg viewBox="0 0 32 32" style="position:absolute;left:12px;top:12px;width:32px;height:32px"><path d="M16 1 C 17.5 10, 22 14.5, 31 16 C 22 17.5, 17.5 22, 16 31 C 14.5 22, 10 17.5, 1 16 C 10 14.5, 14.5 10, 16 1 Z" fill="#fff"/></svg>`;
  X.chat = {
    enter: "rise",
    css: (p) => `
      .${p}-chw { position: relative; width: 440px; height: 740px; }
      .${p}-chp { position: absolute; left: 0; top: 0; width: 440px; height: 740px; box-sizing: border-box; border-radius: 56px; background: linear-gradient(180deg, #0a0c14, #06070c); border: 10px solid #20242f; overflow: hidden; box-shadow: 0 50px 120px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(255,255,255,0.06); color: #f2f3f7; font-family: "DM Sans", sans-serif; transform-origin: 0 0; }
      .${p}-chi { position: absolute; left: 50%; top: 12px; width: 110px; height: 30px; margin-left: -55px; border-radius: 15px; background: #000; z-index: 5; }
      .${p}-chh { position: absolute; left: 0; right: 0; top: 0; height: 140px; padding: 36px 22px 0; box-sizing: border-box; display: flex; align-items: center; gap: 16px; background: linear-gradient(120deg, #ff9f43, #ff5c8a 55%, #a78bff); box-shadow: 0 10px 30px rgba(255,92,138,0.25); }
      .${p}-cho { position: relative; width: 56px; height: 56px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 36% 30%, #ffffff, #ffe3ee 28%, #ff7aa2 58%, #6a3df0 100%); box-shadow: 0 0 22px rgba(255,255,255,0.65), inset 0 -4px 10px rgba(60,20,120,0.4); }
      .${p}-chn b { display: block; font-size: 32px; font-weight: 800; color: #170a12; white-space: nowrap; line-height: 1.05; }
      .${p}-chn span { display: block; font-size: 21px; color: rgba(23,10,18,0.78); white-space: nowrap; margin-top: 2px; }
      .${p}-chl { margin-left: auto; width: 14px; height: 14px; border-radius: 50%; background: #3ddc84; box-shadow: 0 0 0 3px rgba(23,10,18,0.35); flex: none; }
      .${p}-chb { position: absolute; left: 0; right: 0; top: 140px; bottom: 96px; padding: 18px 18px 0; display: flex; flex-direction: column; gap: 12px; }
      .${p}-chr { position: relative; display: flex; flex: none; }
      .${p}-chu { max-width: 340px; padding: 12px 20px; border-radius: 24px 24px 6px 24px; background: #0d1018; border: 1.5px solid rgba(255,255,255,0.22); font-size: 26px; line-height: 1.3; transform-origin: 100% 100%; opacity: 0; }
      .${p}-cha { width: 360px; box-sizing: border-box; padding: 12px 20px; border-radius: 24px 24px 24px 6px; border: 2px solid transparent; font-size: 26px; line-height: 1.32; transform-origin: 0 100%; opacity: 0;
        background: linear-gradient(#151a26, #151a26) padding-box, linear-gradient(135deg, rgba(255,159,67,0.75), rgba(255,92,138,0.6), rgba(167,139,255,0.75)) border-box; }
      .${p}-cha[data-tone="good"] { background: linear-gradient(#10201c, #10201c) padding-box, linear-gradient(135deg, rgba(61,220,132,0.95), rgba(34,211,238,0.7)) border-box; }
      .${p}-chd { position: absolute; left: 0; top: 0; width: 112px; height: 58px; box-sizing: border-box; border-radius: 24px 24px 24px 6px; border: 2px solid transparent; display: flex; align-items: center; justify-content: center; gap: 10px; opacity: 0;
        background: linear-gradient(#151a26, #151a26) padding-box, linear-gradient(135deg, rgba(255,159,67,0.6), rgba(255,92,138,0.5), rgba(167,139,255,0.6)) border-box; }
      .${p}-chd i { width: 12px; height: 12px; border-radius: 50%; background: #c9ccd8; display: block; }
      .${p}-chs { display: inline-flex; align-items: center; gap: 8px; margin-top: 10px; padding: 5px 14px; border-radius: 16px; background: rgba(61,220,132,0.14); border: 1.5px solid #3ddc84; color: #9ff0c2; font-family: "JetBrains Mono", monospace; font-size: 17px; letter-spacing: 0.04em; white-space: nowrap; opacity: 0; }
      .${p}-chx { position: absolute; left: 0; bottom: -18px; padding: 4px 22px 0; height: 66px; box-sizing: border-box; border: 5px solid #ff4d5e; border-radius: 14px; color: #ff4d5e; background: rgba(40,6,12,0.92); display: flex; align-items: center; font-family: "Bebas Neue", sans-serif; font-size: 46px; letter-spacing: 0.06em; white-space: nowrap; text-shadow: 0 0 20px rgba(255,77,94,0.5); box-shadow: 0 0 40px rgba(255,77,94,0.45); opacity: 0; z-index: 4; }
      .${p}-chq { position: absolute; left: 16px; right: 16px; bottom: 18px; height: 62px; box-sizing: border-box; border-radius: 31px; background: #121624; border: 1.5px solid #2a3046; display: flex; align-items: center; padding: 0 10px 0 22px; font-size: 24px; white-space: nowrap; overflow: hidden; }
      .${p}-chq em { font-style: normal; color: #6d7386; }
      .${p}-chc { display: inline-block; width: 2px; height: 28px; background: #ff9f43; margin-left: 3px; flex: none; }
      .${p}-chk { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); display: flex; align-items: center; justify-content: center; flex: none; }`,
    markup: (e, p, h) => {
      const human = e.header === "human";
      const rows = (e.messages || [])
        .map((m, i) => {
          if (m.who === "u")
            return `<div class="${p}-chr" data-cm="${i}" style="justify-content:flex-end"><div class="${p}-chu" data-cb>${h.esc(m.text)}</div></div>`;
          const dots =
            m.dots != null
              ? `<div class="${p}-chd" data-cd><i></i><i></i><i></i></div>`
              : "";
          const src = m.source
            ? `<div><span class="${p}-chs" data-csrc>↗ ${h.esc(m.source.text)}</span></div>`
            : "";
          const stamp = m.stamp
            ? `<div class="${p}-chx" data-cst style="${m.stamp.color ? `border-color:${h.color(m.stamp.color)};color:${h.color(m.stamp.color)};` : ""}${m.stamp.size ? `font-size:${m.stamp.size}px;` : ""}">${h.esc(m.stamp.text)}</div>`
            : "";
          return `<div class="${p}-chr" data-cm="${i}">${dots}<div class="${p}-cha" data-cb${m.tone === "good" ? ' data-tone="good"' : ""}${m.w ? ` style="width:${m.w}px"` : ""}><span data-tx>${h.esc(m.text)}</span>${src}</div>${stamp}</div>`;
        })
        .join("");
      const orb = human
        ? `<div class="${p}-cho" data-corb style="background:radial-gradient(circle at 36% 30%,#fff,#d8f6ff 30%,#22d3ee 70%,#2563eb 100%);color:#0b2a40">${h.icon("person", 30, 2.4)}</div>`
        : `<div class="${p}-cho" data-corb>${CHAT_SPARK}</div>`;
      return `<div class="${p}-chw" style="width:${Math.round(440 * (e.scale || 1))}px;height:${Math.round(740 * (e.scale || 1))}px"><div class="${p}-chp" data-cp style="transform:scale(${e.scale || 1})"><div class="${p}-chi"></div>
        <div class="${p}-chh"${human ? ' style="background:linear-gradient(120deg,#22d3ee,#3b82f6 55%,#a78bff)"' : ""}>${orb}<div class="${p}-chn"><b>${h.esc(e.title || (human ? "Maya · Support" : "Hey Glimpse"))}</b><span>${h.esc(e.sub || (human ? "a real person" : "Glimpse assistant"))}</span></div><div class="${p}-chl"></div></div>
        <div class="${p}-chb">${rows}</div>
        <div class="${p}-chq"><em data-cin>Ask Glimpse anything</em><i class="${p}-chc" data-ccur></i><div class="${p}-chk" data-csnd><svg width="22" height="22" viewBox="0 0 22 22"><path d="M11 18 V4 M5 10 L11 4 L17 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div></div></div>`;
    },
    setup: (node, e, c) => {
      const msgs = e.messages || [];
      const rows = Array.from(node.querySelectorAll("[data-cm]"));
      const phone = node.querySelector("[data-cp]"),
        orb = node.querySelector("[data-corb]"),
        inEl = node.querySelector("[data-cin]"),
        cur = node.querySelector("[data-ccur]"),
        snd = node.querySelector("[data-csnd]");
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      let prev = c.tIn + 0.4;
      const info = msgs.map((m, i) => {
        const at = c.T(m.at, prev + 0.9);
        prev = at;
        const row = rows[i];
        const o = {
          m,
          at,
          bub: row.querySelector("[data-cb]"),
          dEl: row.querySelector("[data-cd]"),
          src: row.querySelector("[data-csrc]"),
          st: row.querySelector("[data-cst]"),
          tx: row.querySelector("[data-tx]"),
          type: null,
          dots: null,
          typer: null,
          srcAt: m.source ? c.T(m.source.at, at + 0.8) : 0,
          stAt: m.stamp ? c.T(m.stamp.at, at + 1.5) : 0,
        };
        if (m.who === "u") {
          o.type = m.type != null ? c.T(m.type, null) : null;
          if (o.type != null && o.type > at - 0.3) o.type = at - 0.3;
        } else {
          o.dots = m.dots != null ? c.T(m.dots, null) : null;
          const until = m.until != null ? c.T(m.until, null) : null;
          if (m.typed || until != null) {
            const cps =
              until != null
                ? Math.max(8, m.text.length / Math.max(0.4, until - at - 0.1))
                : m.cps || 30;
            o.typer = window.COMPOSE_TYPER(
              o.tx,
              { typed: { at: at + 0.1, cps, caret: false } },
              c,
            );
          }
        }
        if (o.st) c.shake(o.stAt);
        return o;
      });
      const alertAt = e.alert != null ? c.T(e.alert, null) : null;
      return (t) => {
        let typing = null,
          lastA = -9;
        info.forEach((o) => {
          const a = c.tw(t, o.at, o.at + 0.35, c.E.outBack),
            k = Math.min(1, Math.max(0, a));
          o.bub.style.opacity = Math.min(1, k * 2).toFixed(3);
          o.bub.style.transform = `translateY(${((1 - k) * 18).toFixed(1)}px) scale(${(0.85 + 0.15 * k).toFixed(3)})`;
          if (o.type != null && t >= o.type && t < o.at) typing = o;
          if (o.m.who !== "u" && t >= o.at) lastA = o.at;
          if (o.dEl) {
            const on =
              c.tw(t, o.dots, o.dots + 0.2) *
              (1 - c.tw(t, o.at - 0.05, o.at + 0.1));
            o.dEl.style.opacity = on.toFixed(3);
            Array.from(o.dEl.children).forEach((d, j) => {
              const b = Math.max(0, Math.sin(t * 9 - j * 0.9));
              d.style.transform = `translateY(${(-7 * b).toFixed(1)}px)`;
              d.style.opacity = (0.45 + 0.55 * b).toFixed(2);
            });
          }
          if (o.typer) o.typer(t);
          if (o.src)
            o.src.style.opacity = c
              .tw(t, o.srcAt, o.srcAt + 0.3, c.E.outBack)
              .toFixed(3);
          if (o.st) {
            const sp = c.tw(t, o.stAt - 0.14, o.stAt + 0.04, c.E.in3);
            o.st.style.opacity = sp.toFixed(3);
            o.st.style.transform = `translate(-8px, 0) rotate(-6deg) scale(${(t < o.stAt + 0.04 ? 2.4 - 1.4 * sp : 1 + 0.04 * pop(t, o.stAt + 0.04, 6)).toFixed(3)})`;
            o.bub.style.color = t > o.stAt ? "#9aa0b2" : "#f2f3f7";
            if (o.m.stamp.strike && o.tx) {
              const sk = t > o.stAt;
              o.tx.style.textDecoration = sk ? "line-through" : "none";
              o.tx.style.textDecorationColor = "#ff4d5e";
              o.tx.style.textDecorationThickness = "3px";
            }
          }
        });
        const full = typing ? typing.m.text : "";
        const n = typing
          ? Math.min(
              full.length,
              Math.floor(
                ((t - typing.type) * full.length) /
                  Math.max(0.3, typing.at - typing.type - 0.1),
              ),
            )
          : 0;
        const s = typing
          ? full.slice(0, Math.max(0, n))
          : "Ask Glimpse anything";
        if (inEl.textContent !== s) inEl.textContent = s;
        inEl.style.color = typing ? "#f2f3f7" : "#6d7386";
        cur.style.opacity = Math.floor(t * 2.4) % 2 ? "0" : "1";
        let sp = 0;
        info.forEach((o) => {
          if (o.m.who === "u") sp += pop(t, o.at, 10);
        });
        snd.style.transform = `scale(${(1 - 0.18 * Math.min(1, sp) + (typing ? 0.08 : 0)).toFixed(3)})`;
        orb.style.transform = `scale(${(1 + 0.1 * Math.sin(t * 3) + 0.35 * pop(t, lastA, 4)).toFixed(3)}) rotate(${((t * 40) % 360).toFixed(0)}deg)`;
        if (alertAt != null && t > alertAt)
          phone.style.borderColor = `rgba(255,77,94,${(0.5 + 0.35 * Math.sin(t * 5)).toFixed(2)})`;
        else phone.style.borderColor = "#20242f";
      };
    },
  };

  // ---------- predict the next word: a sentence builds one word at a time from three candidates ----------
  X.predict = {
    css: (p) => `
      .${p}-prw { position: relative; box-sizing: border-box; padding: 26px 34px; border-radius: 28px; background: linear-gradient(180deg, rgba(20,26,44,0.97), rgba(10,13,24,0.97)); border: 2px solid rgba(34,211,238,0.45); box-shadow: 0 40px 90px rgba(0,0,0,0.55), 0 0 50px rgba(34,211,238,0.15); }
      .${p}-prk { font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: 0.16em; color: #9beeff; white-space: nowrap; }
      .${p}-prs { margin-top: 18px; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 54px; line-height: 1.1; color: #f2f3f7; white-space: nowrap; height: 66px; }
      .${p}-prs i { font-style: normal; color: #7ee2a8; }
      .${p}-prs u { display: inline-block; width: 4px; height: 52px; background: #22d3ee; vertical-align: -8px; margin-left: 6px; }
      .${p}-prt { position: relative; margin-top: 18px; }
      .${p}-prg { position: absolute; left: 0; right: 0; top: 0; opacity: 0; }
      .${p}-pro { height: 64px; margin-bottom: 14px; box-sizing: border-box; padding: 0 20px; border-radius: 16px; border: 2px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.04); display: flex; align-items: center; gap: 18px; }
      .${p}-pro b { width: 190px; flex: none; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 32px; color: #f2f3f7; white-space: nowrap; }
      .${p}-pro s { position: relative; flex: 1; height: 16px; border-radius: 8px; background: rgba(255,255,255,0.1); text-decoration: none; overflow: hidden; }
      .${p}-pro s span { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 8px; background: #22d3ee; }
      .${p}-pro em { width: 90px; flex: none; text-align: right; font-style: normal; font-family: "Bebas Neue", sans-serif; font-size: 40px; padding-top: 4px; color: #9beeff; }`,
    markup: (e, p, h) => {
      const W = e.w || 760,
        steps = e.steps || [];
      const words = steps
        .map(
          (s, k) =>
            ` <i data-pw="${k}" style="opacity:0">${h.esc(s.options[s.pick || 0][0])}</i>`,
        )
        .join("");
      const stacks = steps
        .map(
          (s, k) =>
            `<div class="${p}-prg" data-pg="${k}">${s.options
              .map(
                (o, j) =>
                  `<div class="${p}-pro" data-po="${k}-${j}"><b>${h.esc(o[0])}</b><s><span data-pb></span></s><em>${Math.round(o[1] * 100)}%</em></div>`,
              )
              .join("")}</div>`,
        )
        .join("");
      return `<div class="${p}-prw" style="width:${W}px"><div class="${p}-prk">PREDICT THE NEXT WORD</div>
        <div class="${p}-prs">${h.esc(e.base || "")}${words}<u data-pcur></u></div>
        <div class="${p}-prt" style="height:${(steps[0] ? steps[0].options.length : 3) * 78}px">${stacks}</div></div>`;
    },
    setup: (node, e, c) => {
      const steps = e.steps || [];
      let prev = c.tIn + 0.5;
      const at = steps.map((s) => {
        prev = c.T(s.at, prev + 2.2);
        return prev;
      });
      const pickT = steps.map((s, k) =>
        s.pickAt != null ? c.T(s.pickAt, null) : at[k] + 1.1,
      );
      const stacks = steps.map((_, k) =>
        node.querySelector(`[data-pg="${k}"]`),
      );
      const ws = steps.map((_, k) => node.querySelector(`[data-pw="${k}"]`));
      const cur = node.querySelector("[data-pcur]");
      return (t) => {
        steps.forEach((s, k) => {
          const on =
            c.tw(t, at[k], at[k] + 0.3) *
            (1 - c.tw(t, pickT[k] + 0.7, pickT[k] + 1.0));
          stacks[k].style.opacity = on.toFixed(3);
          const pk = s.pick || 0;
          s.options.forEach((o, j) => {
            const row = stacks[k].querySelector(`[data-po="${k}-${j}"]`);
            const bar = row.querySelector("[data-pb]");
            const w = c.tw(
              t,
              at[k] + 0.2 + j * 0.12,
              at[k] + 0.8 + j * 0.12,
              c.E.out3,
            );
            bar.style.width = `${(o[1] * 100 * w).toFixed(1)}%`;
            const chosen = t >= pickT[k],
              win = j === pk;
            row.style.borderColor =
              chosen && win ? "#3ddc84" : "rgba(255,255,255,0.14)";
            row.style.background =
              chosen && win
                ? "rgba(61,220,132,0.12)"
                : "rgba(255,255,255,0.04)";
            row.style.opacity = chosen && !win ? "0.4" : "1";
            bar.style.background = chosen && win ? "#3ddc84" : "#22d3ee";
          });
          const a = c.tw(t, pickT[k], pickT[k] + 0.3, c.E.outBack);
          ws[k].style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
        });
        cur.style.opacity = Math.floor(t * 2.4) % 2 ? "0.2" : "1";
      };
    },
  };

  // ---------- tokens: a word that splits into little tiles ----------
  X.tokens = {
    css: (p) => `
      .${p}-tqw { display: flex; align-items: flex-start; }
      .${p}-tqc { position: relative; flex: none; }
      .${p}-tqx { position: absolute; left: 0; right: 0; top: 0; text-align: center; font-family: "DM Sans", sans-serif; font-weight: 700; line-height: 1; white-space: nowrap; color: #f2f3f7; }
      .${p}-tqr { position: absolute; left: 0; right: 0; top: 0; display: flex; justify-content: center; gap: 8px; }
      .${p}-tqp { display: flex; align-items: center; justify-content: center; font-family: "JetBrains Mono", monospace; font-weight: 700; white-space: nowrap; border-radius: 14px; background: rgba(8,40,50,0.95); border: 2.5px solid #22d3ee; color: #bff4ff; box-shadow: 0 0 18px rgba(34,211,238,0.3); opacity: 0; }
      .${p}-tql { position: absolute; left: 0; right: 0; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: 0.14em; color: #9beeff; white-space: nowrap; opacity: 0; }`,
    markup: (e, p, h) => {
      const S = e.size || 84,
        gap = e.gap != null ? e.gap : 90;
      const cols = (e.words || [])
        .map((w, i) => {
          const tw = w.pieces.reduce(
            (a, s) => a + s.length * S * 0.36 + S * 0.5 + 8,
            -8,
          );
          const ww = w.text.length * S * 0.56;
          const W = Math.round(Math.max(tw, ww));
          const tiles = w.pieces
            .map(
              (s) =>
                `<div class="${p}-tqp" data-tp style="height:${Math.round(S * 0.9)}px;padding:0 ${Math.round(S * 0.25)}px;font-size:${Math.round(S * 0.6)}px">${h.esc(s)}</div>`,
            )
            .join("");
          return `<div class="${p}-tqc" data-tc="${i}" style="width:${W}px;height:${Math.round(S * 1.45)}px;margin-right:${i < e.words.length - 1 ? gap : 0}px"><div class="${p}-tqx" data-tx style="font-size:${S}px">${h.esc(w.text)}</div><div class="${p}-tqr">${tiles}</div><div class="${p}-tql" data-tl style="top:${Math.round(S * 1.1)}px">${w.pieces.length} TOKEN${w.pieces.length > 1 ? "S" : ""}</div></div>`;
        })
        .join("");
      return `<div class="${p}-tqw">${cols}</div>`;
    },
    setup: (node, e, c) => {
      const cols = Array.from(node.querySelectorAll("[data-tc]"));
      const words = e.words || [];
      const sp = words.map((w, i) => ({
        at: c.T(w.at, c.tIn + 0.2 + i * 0.3),
        split: c.T(w.split, c.tIn + 1.4 + i * 0.5),
      }));
      return (t) => {
        cols.forEach((col, i) => {
          const s = sp[i],
            wx = col.querySelector("[data-tx]"),
            lab = col.querySelector("[data-tl]");
          const a = c.tw(t, s.at, s.at + 0.35, c.E.out3),
            u = c.tw(t, s.split, s.split + 0.25);
          wx.style.opacity = (a * (1 - u)).toFixed(3);
          wx.style.transform = `translateY(${((1 - a) * 14).toFixed(1)}px) scale(${(1 + 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.2))).toFixed(3)})`;
          Array.from(col.querySelectorAll("[data-tp]")).forEach((tile, j) => {
            const q = c.tw(
              t,
              s.split + 0.05 + j * 0.14,
              s.split + 0.4 + j * 0.14,
              c.E.outBack,
            );
            tile.style.opacity = Math.min(1, Math.max(0, q) * 2).toFixed(3);
            tile.style.transform = `scale(${(0.5 + 0.5 * Math.max(0, q)).toFixed(3)})`;
          });
          lab.style.opacity = c.tw(t, s.split + 0.5, s.split + 0.9).toFixed(3);
        });
      };
    },
  };

  // ---------- the exam sheet: questions with agreed answers and pass/fail marks ----------
  X.exam = {
    css: (p) => `
      .${p}-exw { box-sizing: border-box; border-radius: 26px; background: linear-gradient(180deg, rgba(20,26,44,0.97), rgba(10,13,24,0.97)); border: 2px solid rgba(255,200,87,0.4); box-shadow: 0 40px 90px rgba(0,0,0,0.55); padding: 26px 34px 28px; }
      .${p}-exh { display: flex; align-items: center; gap: 16px; height: 48px; }
      .${p}-exh b { font-family: "JetBrains Mono", monospace; font-weight: 400; font-size: 22px; letter-spacing: 0.16em; color: #ffe2a0; white-space: nowrap; }
      .${p}-exh span { margin-left: auto; padding: 4px 16px; border-radius: 16px; background: rgba(34,211,238,0.15); border: 1.5px solid #22d3ee; font-family: "JetBrains Mono", monospace; font-size: 20px; color: #bff4ff; }
      .${p}-exr { position: relative; display: flex; align-items: center; gap: 18px; height: 84px; border-top: 1px solid rgba(255,255,255,0.1); opacity: 0; }
      .${p}-exq { flex: 1; min-width: 0; }
      .${p}-exq b { display: block; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 25px; color: #f2f3f7; white-space: nowrap; }
      .${p}-exq i { display: block; margin-top: 4px; font-style: normal; font-family: "JetBrains Mono", monospace; font-size: 18px; color: #8a90a2; white-space: nowrap; }
      .${p}-exm { width: 46px; height: 46px; flex: none; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 800; opacity: 0; }
      .${p}-exs { margin-top: 14px; height: 64px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 44px; letter-spacing: 0.06em; padding-top: 4px; opacity: 0; }`,
    markup: (e, p, h) => {
      const rows = (e.rows || [])
        .map(
          (r, i) =>
            `<div class="${p}-exr" data-er="${i}"><div class="${p}-exq"><b>${h.esc(r.q)}</b><i>→ ${h.esc(r.a)}</i></div><div class="${p}-exm" data-em></div></div>`,
        )
        .join("");
      const sc = e.score
        ? `<div class="${p}-exs" data-es style="background:${h.color(e.score.color, "#3ddc84")}22;border:2px solid ${h.color(e.score.color, "#3ddc84")};color:${h.color(e.score.color, "#3ddc84")}">${h.esc(e.score.text)}</div>`
        : "";
      return `<div class="${p}-exw" style="width:${e.w || 760}px"><div class="${p}-exh"><b>${h.esc(e.title || "EVAL · 500 QUESTIONS")}</b>${e.version ? `<span>${h.esc(e.version)}</span>` : ""}</div>${rows}${sc}</div>`;
    },
    setup: (node, e, c) => {
      const rows = e.rows || [];
      const els = Array.from(node.querySelectorAll("[data-er]"));
      const at = rows.map((r, i) => c.T(r.at, c.tIn + 0.5 + i * 0.9));
      const sc = node.querySelector("[data-es]"),
        scAt = e.score ? c.T(e.score.at, c.tIn + 0.5 + rows.length) : 0;
      return (t) => {
        els.forEach((el, i) => {
          el.style.opacity = c.tw(t, at[i] - 0.3, at[i], c.E.out3).toFixed(3);
          const m = el.querySelector("[data-em]"),
            ok = rows[i].result !== "fail",
            k = c.tw(t, at[i], at[i] + 0.3, c.E.outBack);
          m.textContent = ok ? "✓" : "✗";
          m.style.color = ok ? "#3ddc84" : "#ff4d5e";
          m.style.background = ok
            ? "rgba(61,220,132,0.16)"
            : "rgba(255,77,94,0.2)";
          m.style.border = `2px solid ${ok ? "#3ddc84" : "#ff4d5e"}`;
          m.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          m.style.transform = `scale(${(0.4 + 0.6 * Math.max(0, k)).toFixed(3)})`;
        });
        if (sc) {
          const k = c.tw(t, scAt, scAt + 0.4, c.E.outBack);
          sc.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          sc.style.transform = `scale(${(0.85 + 0.15 * Math.max(0, k)).toFixed(3)})`;
        }
      };
    },
  };

  // ---------- the taxi meter: a fare in amber digits that runs up as tokens flow ----------
  X.taxi = {
    css: (p) => `
      .${p}-txw { position: relative; box-sizing: border-box; padding: 34px 28px 18px; border-radius: 22px; background: linear-gradient(180deg, #1b1408, #0e0a04); border: 2px solid rgba(255,200,87,0.45); box-shadow: 0 40px 90px rgba(0,0,0,0.55), 0 0 40px rgba(255,200,87,0.12); }
      .${p}-txt { position: absolute; left: 50%; top: -30px; transform: translateX(-50%); padding: 5px 28px 0; height: 32px; border-radius: 12px 12px 0 0; background: #ffc857; color: #3a2600; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 20px; letter-spacing: 0.24em; line-height: 28px; }
      .${p}-txv { padding: 8px 20px 4px; border-radius: 12px; background: #0a0702; text-align: right; font-family: "JetBrains Mono", monospace; font-weight: 700; line-height: 1.1; white-space: nowrap; color: #ffc857; text-shadow: 0 0 22px rgba(255,200,87,0.55); }
      .${p}-txf { display: flex; justify-content: space-between; margin-top: 12px; font-family: "JetBrains Mono", monospace; font-size: 17px; letter-spacing: 0.1em; color: #c9a860; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 520;
      return `<div class="${p}-txw" style="width:${W}px"><div class="${p}-txt">${h.esc(e.title || "FARE")}</div><div class="${p}-txv" data-txv style="font-size:${Math.round(W * 0.16)}px">${h.esc(e.prefix || "$")}0</div>
        <div class="${p}-txf"><span>● ${h.esc(e.label || "PER DAY")}</span>${e.tokens ? `<span data-txk>TOKENS 0</span>` : ""}</div></div>`;
    },
    setup: (node, e, c) => {
      const v = node.querySelector("[data-txv]"),
        k = node.querySelector("[data-txk]");
      const from = e.from || 0,
        peak = e.value,
        up0 = c.tIn + 0.4,
        up1 = e.until != null ? c.T(e.until, up0 + 2) : up0 + 2;
      const steps = (e.steps || []).map((s2) => ({
        at: c.T(s2.at, null),
        value: s2.value,
        dur: s2.dur || 1.2,
      }));
      const dec = e.decimals || 0;
      const fmt = (n) =>
        n.toLocaleString("en-US", {
          minimumFractionDigits: dec,
          maximumFractionDigits: dec,
        });
      return (t) => {
        const up = c.tw(t, up0, up1, c.E.out3);
        let val = from + (peak - from) * up;
        steps.forEach((s2) => {
          const a = c.tw(t, s2.at, s2.at + s2.dur, c.E.io3);
          if (a > 0) val = val + (s2.value - val) * a;
        });
        const txt = (e.prefix || "$") + fmt(val);
        if (v.textContent !== txt) v.textContent = txt;
        const falling = val < peak * 0.97 && up >= 1;
        v.style.color = falling ? "#3ddc84" : "#ffc857";
        v.style.textShadow = `0 0 22px ${falling ? "rgba(61,220,132,0.55)" : "rgba(255,200,87,0.55)"}`;
        if (k) {
          const tk = Math.round(e.tokens * up);
          const s3 = "TOKENS " + tk.toLocaleString("en-US");
          if (k.textContent !== s3) k.textContent = s3;
        }
      };
    },
  };

  // ---------- the fake video: a deepfake reel on a 360 x 640 phone card that glitches, cracks and gets stopped ----------
  const FV_FMT = (n) =>
    n >= 1e6
      ? (n / 1e6).toFixed(1) + "M"
      : n >= 1e3
        ? Math.round(n / 1e3) + "K"
        : String(Math.round(n));
  X["fake-video"] = {
    enter: "rise",
    css: (p) => `
      .${p}-fvk { position: relative; width: 360px; height: 640px; box-sizing: border-box; border-radius: 36px; background: #070910; border: 10px solid #20242f; overflow: hidden; box-shadow: 0 50px 110px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(255,255,255,0.06); color: #f2f3f7; font-family: "DM Sans", sans-serif; transform-origin: 0 0; }
      .${p}-fvs { position: absolute; left: 0; top: 0; width: 340px; height: 620px; }
      .${p}-fvw { position: absolute; left: 14px; top: 18px; display: flex; align-items: center; gap: 8px; font-size: 22px; font-weight: 700; color: #fff; white-space: nowrap; text-shadow: 0 2px 6px rgba(0,0,0,0.6); }
      .${p}-fvw b { width: 24px; height: 24px; border-radius: 50%; background: #4f8cff; display: flex; align-items: center; justify-content: center; font-size: 14px; }
      .${p}-fvf { position: absolute; left: 14px; top: 52px; font-family: "JetBrains Mono", monospace; font-size: 20px; color: #c9ccd8; white-space: nowrap; text-shadow: 0 2px 6px rgba(0,0,0,0.6); }
      .${p}-fvr { position: absolute; right: 8px; top: 226px; width: 64px; display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 22px; font-weight: 700; text-shadow: 0 2px 6px rgba(0,0,0,0.7); }
      .${p}-fvr span { margin-bottom: 10px; }
      .${p}-fvc { position: absolute; left: 14px; top: 504px; width: 262px; height: 76px; border-radius: 12px; background: rgba(0,0,0,0.62); padding: 10px 12px; font-size: 22px; line-height: 1.3; color: #fff; white-space: nowrap; box-sizing: border-box; }
      .${p}-fvc b { font-weight: 400; color: #ffd6da; }
      .${p}-fvp { position: absolute; left: 14px; right: 14px; top: 596px; height: 5px; border-radius: 3px; background: rgba(255,255,255,0.18); overflow: hidden; }
      .${p}-fvp i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: #fff; transform-origin: 0 50%; display: block; }
      .${p}-fvg { position: absolute; left: -20px; top: 0; width: 380px; height: 26px; opacity: 0; mix-blend-mode: screen; background: linear-gradient(90deg, rgba(255,77,94,0), rgba(255,77,94,0.55) 20%, rgba(34,211,238,0.5) 60%, rgba(255,255,255,0.15) 80%, rgba(34,211,238,0)); }
      .${p}-fvx { position: absolute; left: 0; top: 0; width: 340px; height: 620px; pointer-events: none; }
      .${p}-fvd { position: absolute; left: 0; top: 0; width: 340px; height: 620px; background: rgba(6,7,12,0.85); opacity: 0; }`,
    markup: (e, p, h) => {
      const S = e.scale || 1,
        q = `${p}fv${e.__i}`;
      const rf = window.KIT.rng(1515);
      const heart = `<svg width="32" height="30" viewBox="0 0 30 28"><path d="M15 26 C 4 18, 1 12, 1 8 A7 7 0 0 1 15 5 A7 7 0 0 1 29 8 C 29 12, 26 18, 15 26 Z" fill="#ff5c8a"/></svg>`;
      const cap = e.caption
        ? h.esc(e.caption).replace(/\n/g, "<br>")
        : "I’m quitting Glimpse.<br><b>It sells your data.</b>";
      const logo = window.GLIMPSE ? window.GLIMPSE.logo(26) : "";
      return `<div style="position:relative;width:${Math.round(360 * S)}px;height:${Math.round(640 * S)}px"><div class="${p}-fvk" data-fv style="transform:scale(${S})">
        <svg class="${p}-fvs" viewBox="0 0 324 664" preserveAspectRatio="xMidYMid slice">
          <defs><linearGradient id="${q}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1036"/><stop offset="0.6" stop-color="#0b0a1e"/><stop offset="1" stop-color="#050510"/></linearGradient>
            <linearGradient id="${q}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bff"/><stop offset="0.5" stop-color="#5b4bd0"/><stop offset="1" stop-color="#22306e"/></linearGradient>
            <radialGradient id="${q}sp" cx="0.5" cy="0.15" r="0.7"><stop offset="0" stop-color="rgba(200,180,255,0.5)"/><stop offset="1" stop-color="rgba(200,180,255,0)"/></radialGradient>
            <g id="${q}fig"><path d="M162 300 C 120 300, 96 268, 98 226 C 100 178, 128 150, 162 150 C 196 150, 224 178, 226 226 C 228 268, 204 300, 162 300 Z"/><path d="M162 318 C 92 318, 40 360, 30 450 L 18 664 L 306 664 L 294 450 C 284 360, 232 318, 162 318 Z"/><rect x="150" y="296" width="24" height="30"/></g></defs>
          <rect width="324" height="664" fill="url(#${q}bg)"/><path data-fbeam d="M120 0 L204 0 L300 664 L24 664 Z" fill="url(#${q}sp)"/>
          ${Array.from({ length: 14 }, () => `<circle cx="${(20 + rf() * 284).toFixed(0)}" cy="${(90 + rf() * 220).toFixed(0)}" r="${(3 + rf() * 7).toFixed(1)}" fill="rgba(255,200,87,${(0.08 + rf() * 0.15).toFixed(2)})"/>`).join("")}
          <use href="#${q}fig" data-fgr fill="#ff2a40" opacity="0" style="mix-blend-mode:screen"/>
          <use href="#${q}fig" data-fgc fill="#22d3ee" opacity="0" style="mix-blend-mode:screen"/>
          <g data-fmain><use href="#${q}fig" fill="url(#${q}g)"/><path d="M100 220 C 104 176, 130 154, 162 152" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="3"/>
            <rect x="157" y="330" width="10" height="90" rx="5" fill="#0b0a1e"/><ellipse cx="162" cy="326" rx="16" ry="20" fill="#2a2450" stroke="rgba(255,255,255,0.4)" stroke-width="2"/></g>
          <g>${Array.from({ length: 18 }, (_, i) => `<rect data-fwv x="${30 + i * 12}" y="472" width="6" height="10" rx="3" fill="rgba(255,255,255,0.55)"/>`).join("")}</g>
        </svg>
        ${[0, 1, 2].map(() => `<div class="${p}-fvg" data-fgl></div>`).join("")}
        <div class="${p}-fvw">${logo}${h.esc(e.handle || "@nova.sings")}<b>✓</b></div>
        <div class="${p}-fvf">${h.esc(e.followers || "48M followers")}</div>
        <div class="${p}-fvr">${heart}<span>1.2M</span>
          <svg width="32" height="32" viewBox="0 0 24 24"><path d="M4 4h16v12H9l-5 4z" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg><span>8.6K</span>
          <svg width="32" height="32" viewBox="0 0 24 24"><path d="M14 4 L21 11 L14 18 V14 C8 14 5 16 3 20 C3.5 13 7 9 14 8 Z" fill="#fff"/></svg><span data-fsh>0</span></div>
        <div class="${p}-fvc">${cap}</div>
        <div class="${p}-fvp"><i data-fpg></i></div>
        <svg class="${p}-fvx" viewBox="0 0 340 620"><path data-fck d="M-4 150 L 62 176 L 96 160 L 150 214 L 188 204 L 230 262 L 262 250 L 300 318 L 344 330" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-dasharray="460" stroke-dashoffset="460" style="filter:drop-shadow(0 0 4px rgba(255,255,255,0.9))"/>
          <path data-fck2 d="M150 214 L 140 268 L 158 300" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.5" stroke-dasharray="100" stroke-dashoffset="100"/></svg>
        <div class="${p}-fvd" data-fdim></div></div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s),
        $$ = (s) => Array.from(node.querySelectorAll(s));
      const card = $("[data-fv]"),
        sh = $("[data-fsh]"),
        gr = $("[data-fgr]"),
        gc = $("[data-fgc]"),
        main = $("[data-fmain]"),
        beam = $("[data-fbeam]"),
        gls = $$("[data-fgl]"),
        wvs = $$("[data-fwv]"),
        ck = $("[data-fck]"),
        ck2 = $("[data-fck2]"),
        pg = $("[data-fpg]"),
        dim = $("[data-fdim]");
      const fixed = typeof e.shares === "number";
      const sv = fixed ? { to: e.shares } : e.shares || { to: 0 };
      const sA = sv.at != null ? c.T(sv.at, c.tIn + 0.7) : c.tIn + 0.7,
        sB = sv.until != null ? c.T(sv.until, sA + 2) : sA + 2;
      const gk = (e.glitch || []).map((k) => ({
        at: c.T(k.at, 0),
        to: k.to != null ? k.to : 0.3,
        dur: k.dur || 0.25,
        burst: k.burst || 0,
      }));
      const crack = e.crack ? c.T(e.crack.at, 0) : null,
        crackDur = (e.crack && e.crack.dur) || 0.5;
      const still = e.still != null ? c.T(e.still, null) : null,
        alarm = e.alarm != null ? c.T(e.alarm, null) : null,
        dimAt = e.dim != null ? c.T(e.dim, null) : null;
      return (t) => {
        const s = fixed ? sv.to : sv.to * c.tw(t, sA, sB, c.E.out3);
        const txt = FV_FMT(s);
        if (sh.textContent !== txt) sh.textContent = txt;
        let g = 0,
          burst = 0;
        gk.forEach((k) => {
          g += (k.to - g) * c.tw(t, k.at, k.at + k.dur);
          if (k.burst && t > k.at)
            burst = Math.max(burst, k.burst * Math.exp(-(t - k.at) * 1.6));
        });
        g = Math.min(1, g + burst);
        const tk = still != null ? 1 - c.tw(t, still, still + 0.4) : 1;
        const cr =
          crack != null ? c.tw(t, crack, crack + crackDur, c.E.out3) : 0;
        const fr = Math.floor(t * 24),
          rg = c.K.rng(fr * 7 + 11),
          j = (rg() - 0.5) * 2,
          dx = (6 + 8 * Math.abs(j)) * g;
        gr.setAttribute("opacity", (0.8 * g).toFixed(3));
        gr.setAttribute("transform", `translate(${(-dx).toFixed(1)} 0)`);
        gc.setAttribute("opacity", (0.8 * g).toFixed(3));
        gc.setAttribute(
          "transform",
          `translate(${dx.toFixed(1)} ${(j * 2 * g).toFixed(1)})`,
        );
        main.setAttribute(
          "transform",
          `translate(${(j * 3 * g).toFixed(1)} ${(Math.sin(t * 2.2) * 2).toFixed(1)})`,
        );
        beam.setAttribute(
          "opacity",
          (0.75 + 0.25 * Math.sin(t * 2.2)).toFixed(3),
        );
        gls.forEach((el) => {
          const on = g > 0.02 && rg() > 0.35;
          el.style.opacity = on ? (g * (0.6 + 0.4 * rg())).toFixed(3) : 0;
          el.style.transform = `translate(${((rg() - 0.5) * 40 * g).toFixed(1)}px, ${(60 + rg() * 520).toFixed(0)}px) scaleY(${(0.4 + rg() * 1.2).toFixed(2)})`;
        });
        wvs.forEach((w, i) => {
          const hh =
            8 +
            tk *
              (14 +
                30 *
                  Math.abs(Math.sin(t * 9 + i * 1.7) * Math.cos(t * 5.3 + i)));
          w.setAttribute("height", hh.toFixed(1));
          w.setAttribute("y", (477 - hh / 2).toFixed(1));
        });
        ck.setAttribute("stroke-dashoffset", (460 * (1 - cr)).toFixed(1));
        ck2.setAttribute(
          "stroke-dashoffset",
          (100 * (1 - Math.min(1, Math.max(0, (cr - 0.4) / 0.6)))).toFixed(1),
        );
        pg.style.transform = `scaleX(${((t * 0.06) % 1).toFixed(3)})`;
        const al = alarm != null ? c.tw(t, alarm, alarm + 0.3) : 0;
        card.style.borderColor =
          alarm != null && t > alarm
            ? `rgba(255,77,94,${(0.6 + 0.3 * Math.sin(t * 5)).toFixed(2)})`
            : "#20242f";
        card.style.boxShadow = `0 50px 110px rgba(0,0,0,0.65), 0 0 ${(60 * al).toFixed(0)}px rgba(255,77,94,0.45)`;
        dim.style.opacity =
          dimAt != null ? (0.85 * c.tw(t, dimAt, dimAt + 0.4)).toFixed(3) : 0;
      };
    },
  };

