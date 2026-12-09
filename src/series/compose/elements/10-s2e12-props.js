  // ---------- S2E12 props: the buyer's tower, a call, the due-diligence clipboard, an exhibit, the orchard, a passport, home-screen tiles and a pie coin ----------
  {
    const cl = (v) => Math.min(1, Math.max(0, v));
    const ob = (v) => Math.min(1, Math.max(0, v) * 2);
    const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
    const rng = (seed) => {
      let s = seed || 1;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    };
    const f1 = (v) => (+v).toFixed(1);

    // A grey glass skyscraper, never a logo: tapered body, antenna with a red tip lamp, lit windows (data-tw).
    const towerSvg = (id, w, h, seed) => {
      const top = h * 0.1,
        x0 = w * 0.22,
        x1 = w * 0.78,
        xb0 = w * 0.14,
        xb1 = w * 0.86,
        rr = rng(seed || 77);
      let s = `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5b6276"/><stop offset="0.45" stop-color="#2c3142"/><stop offset="0.55" stop-color="#3a4054"/><stop offset="1" stop-color="#1a1e2a"/></linearGradient>
        <linearGradient id="${id}-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0.28)"/><stop offset="0.4" stop-color="rgba(255,255,255,0)"/></linearGradient></defs>
        <line x1="${w / 2}" y1="0" x2="${w / 2}" y2="${f1(top)}" stroke="#7d8496" stroke-width="4"/><circle cx="${w / 2}" cy="4" r="14" fill="#ff4d5e" opacity="0.25" data-lg/><circle data-led cx="${w / 2}" cy="4" r="6" fill="#ff4d5e"/>
        <path d="M${f1(x0)} ${f1(top)} L${f1(x1)} ${f1(top)} L${f1(xb1)} ${h} L${f1(xb0)} ${h} Z" fill="url(#${id}-g)" stroke="#8a91a6" stroke-width="2"/>`;
      for (let y = top + 18; y < h - 10; y += 22) {
        const u = (y - top) / (h - top),
          a = x0 + (xb0 - x0) * u,
          b = x1 + (xb1 - x1) * u;
        s += `<line x1="${f1(a)}" y1="${f1(y)}" x2="${f1(b)}" y2="${f1(y)}" stroke="rgba(200,210,235,0.16)" stroke-width="1.5"/>`;
        for (let k = 1; k < 6; k++)
          if (rr() < 0.22) {
            const xx = a + (b - a) * (k / 6) - 6;
            s += `<rect data-tw x="${f1(xx)}" y="${f1(y + 4)}" width="12" height="12" fill="#ffe2a0" opacity="0.5"/>`;
          }
      }
      for (let k = 1; k < 6; k++)
        s += `<line x1="${f1(x0 + ((x1 - x0) * k) / 6)}" y1="${f1(top)}" x2="${f1(xb0 + ((xb1 - xb0) * k) / 6)}" y2="${h}" stroke="rgba(200,210,235,0.12)" stroke-width="1.5"/>`;
      return `${s}<path d="M${f1(x0)} ${f1(top)} L${f1(w * 0.5)} ${f1(top)} L${f1(w * 0.32)} ${h} L${f1(xb0)} ${h} Z" fill="url(#${id}-r)"/>`;
    };

    X.tower = {
      css: (p) => `
        .${p}-twrw { position: relative; }
        .${p}-twrl { position: absolute; left: 0; right: 0; bottom: -58px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; letter-spacing: 0.14em; color: #c9ccd8; white-space: nowrap; }`,
      markup: (e, p, h) => {
        const w = e.w || 240,
          ht = e.h || 580;
        return `<div class="${p}-twrw" style="width:${w}px;height:${ht}px"><svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" style="overflow:visible" data-layout-ignore>
          <circle cx="${w / 2}" cy="${ht * 0.55}" r="${Math.round(ht * 0.42)}" fill="rgba(180,190,220,0.06)" style="filter:blur(20px)"/>${towerSvg(`${p}twr${e.__i}`, w, ht, e.seed)}</svg>
          ${e.label ? `<div class="${p}-twrl">${h.esc(e.label)}</div>` : ""}</div>`;
      },
      setup: (node, e) => {
        const wins = Array.from(node.querySelectorAll("[data-tw]")),
          led = node.querySelector("[data-led]"),
          lg = node.querySelector("[data-lg]");
        return (t) => {
          if (e.flicker !== false)
            wins.forEach((w, k) =>
              w.setAttribute(
                "opacity",
                (
                  0.25 +
                  0.5 * (Math.sin(t * 0.7 + k * 1.9) > 0.2 ? 1 : 0.3)
                ).toFixed(2),
              ),
            );
          const b = 0.3 + 0.7 * (Math.sin(t * 3) > 0 ? 1 : 0.2);
          led.setAttribute("opacity", b.toFixed(2));
          lg.setAttribute("opacity", (0.3 * b).toFixed(2));
        };
      },
    };

    // A phone call that ends: avatar with the buyer's tower, a name, a timer counting up to `to`, then
    // "CALL ENDED" and a greyed red button.
    X.call = {
      css: (p) => `
        .${p}-cald { position: relative; width: 320px; height: 640px; border-radius: 46px; background: linear-gradient(180deg, #1a1d33, #0b0d19); border: 3px solid #3a3f52; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; box-sizing: border-box; }
        .${p}-caldb { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 50% at 50% 24%, rgba(34,211,238,0.16), rgba(0,0,0,0)); }
        .${p}-caldr { position: absolute; left: 88px; top: 70px; width: 140px; height: 140px; border-radius: 50%; border: 3px solid rgba(34,211,238,0.6); opacity: 0; box-sizing: border-box; }
        .${p}-calda { position: absolute; left: 88px; top: 70px; width: 140px; height: 140px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #3a4156, #181b2b 80%); border: 3px solid #5b6276; box-sizing: border-box; overflow: hidden; }
        .${p}-caldn { position: absolute; left: 0; right: 0; top: 240px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 56px; color: #fff; white-space: nowrap; }
        .${p}-calds { position: absolute; left: 0; right: 0; top: 308px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #9aa0b2; white-space: nowrap; }
        .${p}-caldt { position: absolute; left: 0; right: 0; top: 346px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 84px; color: #fff; white-space: nowrap; }
        .${p}-caldx { position: absolute; left: 0; right: 0; top: 448px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 24px; letter-spacing: 0.12em; color: #ff8a96; white-space: nowrap; opacity: 0; }
        .${p}-calde { position: absolute; left: 110px; top: 508px; width: 96px; height: 96px; border-radius: 50%; background: #e0334a; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 40px rgba(224,51,74,0.5); }`,
      markup: (e, p, h) => {
        const id = `${p}cal${e.__i}`;
        const av =
          !e.avatar || e.avatar === "tower"
            ? `<svg width="140" height="140" viewBox="0 0 140 140"><g transform="translate(34 12) scale(0.26)">${towerSvg(id, 280, 480, 77).replace(/data-tw|data-led|data-lg/g, "data-x")}</g></svg>`
            : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#c9ccd8">${h.icon(e.avatar, 70, 1.6)}</div>`;
        return `<div class="${p}-cald"><div class="${p}-caldb"></div><div class="${p}-caldr" data-ring></div><div class="${p}-calda">${av}</div>
          <div class="${p}-caldn">${h.esc(e.name || "THE BUYER")}</div><div class="${p}-calds" data-st>on a call</div><div class="${p}-caldt" data-tm>19:52</div>
          <div class="${p}-caldx" data-ex>${h.esc(e.endedLabel || "CALL ENDED")}</div>
          <div class="${p}-calde" data-btn><svg width="46" height="46" viewBox="0 0 24 24"><path d="M3 14.5c5-4.6 13-4.6 18 0l-2.4 2.6-3.6-1.4v-2.4a12 12 0 0 0-6 0v2.4l-3.6 1.4z" fill="#fff"/></svg></div></div>`;
      },
      setup: (node, e, c) => {
        const $ = (s) => node.querySelector(s);
        const ring = $("[data-ring]"),
          st = $("[data-st]"),
          tm = $("[data-tm]"),
          ex = $("[data-ex]"),
          btn = $("[data-btn]"),
          bd = node.firstElementChild;
        const from = e.from != null ? e.from : 1192,
          to = e.to != null ? e.to : 1200;
        const endAt = c.T(e.ended, c.tIn + 2);
        return (t) => {
          const u = cl((t - c.tIn) / Math.max(0.1, endAt - c.tIn)),
            s = Math.round(from + (to - from) * u);
          const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
          if (tm.textContent !== txt) tm.textContent = txt;
          const done = c.tw(t, endAt, endAt + 0.25);
          tm.style.color = done > 0.5 ? "#ff8a96" : "#fff";
          const stx = done > 0.5 ? e.status || "20 minutes" : "on a call";
          if (st.textContent !== stx) st.textContent = stx;
          ex.style.opacity = done.toFixed(3);
          btn.style.filter =
            done > 0.5 ? "grayscale(0.7) brightness(0.6)" : "none";
          bd.style.filter = done > 0.5 ? "brightness(0.7)" : "none";
          const ph = (t * 0.9) % 1;
          ring.style.opacity = (done > 0.5 ? 0 : 0.7 * (1 - ph)).toFixed(3);
          ring.style.transform = `scale(${(1 + 0.5 * ph).toFixed(3)})`;
        };
      },
    };

    // The due-diligence clipboard: grey board with a metal clip, a count "n / 214" with a bar, and the
    // question being asked with a checkbox that ticks on a beat. `size: "full"` lists every question as a row.
    X.clipboard = {
      css: (p) => `
        .${p}-cbd { position: relative; }
        .${p}-cbdb { position: absolute; inset: 0; border-radius: 26px; background: linear-gradient(180deg, #2a2f3e, #171b26); border: 1.5px solid rgba(255,255,255,0.12); box-shadow: 0 40px 90px rgba(0,0,0,0.6); }
        .${p}-cbdc { position: absolute; left: 50%; top: -18px; border-radius: 12px; background: linear-gradient(180deg, #d9dde8, #8a91a6); box-shadow: 0 6px 14px rgba(0,0,0,0.5); }
        .${p}-cbdc i { position: absolute; top: 12px; height: 14px; border-radius: 7px; background: #3a4052; }
        .${p}-cbdp { position: absolute; border-radius: 10px; background: linear-gradient(180deg, #f4f5f9, #e4e7ef); overflow: hidden; color: #141826; }
        .${p}-cbdh { position: absolute; white-space: nowrap; color: #141826; }
        .${p}-cbdn { position: absolute; white-space: nowrap; color: #141826; font-family: "Bebas Neue", sans-serif; line-height: 0.9; }
        .${p}-cbdn small { color: #6a7084; }
        .${p}-cbdg { position: absolute; border-radius: 5px; background: #d3d7e2; overflow: hidden; }
        .${p}-cbdg i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: linear-gradient(90deg, #1fae5c, #3ddc84); transform-origin: 0 50%; transform: scaleX(0); display: block; }
        .${p}-cbdw { position: absolute; left: 0; right: 0; bottom: 0; overflow: hidden; }
        .${p}-cbdr { position: absolute; left: 0; right: 0; height: 84px; }
        .${p}-cbdx { position: absolute; left: 20px; top: 12px; width: 34px; height: 34px; border-radius: 9px; border: 3px solid #9aa0b2; background: #fff; box-sizing: border-box; }
        .${p}-cbdx svg { position: absolute; left: -3px; top: -5px; width: 38px; height: 38px; overflow: visible; }
        .${p}-cbdq { position: absolute; left: 70px; top: 10px; font-family: "DM Sans", sans-serif; font-weight: 600; color: #141826; white-space: nowrap; }
        .${p}-cbdt { position: absolute; left: 70px; top: 50px; height: 28px; padding: 0 10px; border-radius: 8px; background: #10233a; color: #9beeff; font-family: "JetBrains Mono", monospace; font-size: 20px; line-height: 28px; white-space: nowrap; }
        .${p}-cbdy { position: absolute; right: -22px; top: -22px; height: 40px; padding: 0 16px; border-radius: 20px; background: #ffc857; color: #2a1a00; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 18px; letter-spacing: 0.1em; display: flex; align-items: center; white-space: nowrap; box-shadow: 0 8px 20px rgba(0,0,0,0.4); opacity: 0; }`,
      markup: (e, p, h) => {
        const full = e.size === "full",
          W = e.w || (full ? 640 : 460),
          H = e.h || (full ? 740 : 250);
        const L = full
          ? {
              pt: 46,
              pl: 22,
              h1: "font-size:54px;font-family:'Bebas Neue',sans-serif;line-height:0.9;left:26px;top:20px",
              n: "right:26px;top:22px;font-size:64px",
              bar: "left:28px;right:28px;top:122px;height:10px",
              win: 146,
              qf: 28,
              cw: 180,
              ch: 56,
            }
          : {
              pt: 36,
              pl: 16,
              h1: "font-size:22px;font-family:'JetBrains Mono',monospace;letter-spacing:0.14em;left:22px;top:18px",
              n: "left:22px;top:48px;font-size:72px",
              bar: "left:22px;right:22px;top:118px;height:8px",
              win: 132,
              qf: 24,
              cw: 130,
              ch: 44,
            };
        const items = e.items || [];
        const rows = items
          .map(
            (
              it,
              i,
            ) => `<div class="${p}-cbdr" data-row="${i}" style="top:${i * 84}px;opacity:0"><div class="${p}-cbdx" data-bx="${i}"><svg viewBox="0 0 38 38"><path data-tk="${i}" pathLength="1" stroke-dasharray="0 1" d="M7 19 L 16 28 L 33 6" fill="none" stroke="#1fae5c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/></svg></div>
              <div class="${p}-cbdq" style="font-size:${L.qf}px;width:${full ? 500 : 340}px${full ? "" : ";left:68px;top:8px"}">${h.esc(it.text)}</div>${full && it.tag ? `<div class="${p}-cbdt">${h.esc(it.tag)}</div>` : ""}</div>`,
          )
          .join("");
        return `<div class="${p}-cbd" style="width:${W}px;height:${H}px"><div class="${p}-cbdb"></div>
          <div class="${p}-cbdc" style="width:${L.cw}px;height:${L.ch}px;margin-left:${-L.cw / 2}px"><i style="left:${L.cw / 2 - 24}px;width:48px"></i></div>
          <div class="${p}-cbdp" style="left:${L.pl}px;right:${L.pl}px;top:${L.pt}px;bottom:${L.pl}px">
            <div class="${p}-cbdh" style="${L.h1}">${h.esc(e.label || "DUE DILIGENCE")}</div>
            ${full ? `<div class="${p}-cbdh" style="left:28px;top:84px;font-family:'JetBrains Mono',monospace;font-size:22px;color:#5a6074">${e.total || 214} questions</div>` : ""}
            <div class="${p}-cbdn" style="${L.n}"><span data-n>0</span><small style="font-size:${full ? 34 : 30}px"> / ${e.total || 214}</small></div>
            <div class="${p}-cbdg" style="${L.bar}"><i data-bar></i></div>
            <div class="${p}-cbdw" style="top:${L.win}px"><div data-rows style="position:absolute;left:0;right:0;top:0">${rows}</div></div></div>
          ${e.copy ? `<div class="${p}-cbdy" data-copy>${h.esc(e.copy)}</div>` : ""}</div>`;
      },
      setup: (node, e, c) => {
        const $ = (s) => node.querySelector(s);
        const full = e.size === "full",
          total = e.total || 214;
        const items = (e.items || []).map((it, i) => {
          const at = c.T(it.at, c.tIn + 0.3 + i * 1.2);
          return { at, tick: c.T(it.tick, at + 0.9) };
        });
        const cnt = e.count || {};
        const c0 = cnt.from || 0,
          c1 = cnt.value != null ? cnt.value : c0,
          ca = c.T(cnt.at, c.tIn + 0.3),
          cu = c.T(cnt.until, ca + 1.2);
        const copyAt = e.copy ? c.T(e.copyAt, c.tIn + 0.6) : 0;
        const nEl = $("[data-n]"),
          bar = $("[data-bar]"),
          rowsEl = $("[data-rows]"),
          cp = $("[data-copy]");
        const rows = items.map((_, i) => ({
          row: $(`[data-row="${i}"]`),
          bx: $(`[data-bx="${i}"]`),
          tk: $(`[data-tk="${i}"]`),
        }));
        return (t) => {
          const n = Math.round(c0 + (c1 - c0) * c.tw(t, ca, cu, c.E.out3));
          if (nEl.textContent !== String(n)) nEl.textContent = String(n);
          bar.style.transform = `scaleX(${cl(n / total).toFixed(4)})`;
          nEl.parentNode.style.transform = `scale(${(1 + 0.08 * pop(t, cu, 5) * (c1 !== c0 ? 1 : 0)).toFixed(4)})`;
          nEl.parentNode.style.transformOrigin = full ? "100% 50%" : "0 50%";
          let cur = 0;
          items.forEach((it, i) => {
            if (i > 0) cur += cl((t - it.at) / 0.35);
          });
          rowsEl.style.transform = `translateY(${(-(full ? Math.max(0, cur - 5) : cur) * 84).toFixed(1)}px)`;
          rows.forEach((r, i) => {
            const tk = cl((t - items[i].tick) / 0.35);
            r.tk.setAttribute("stroke-dasharray", `${tk.toFixed(3)} 1`);
            r.tk.setAttribute("opacity", tk > 0.01 ? "1" : "0");
            r.bx.style.borderColor = tk > 0.5 ? "#1fae5c" : "#9aa0b2";
            r.bx.style.background = tk > 0.5 ? "#dff7e9" : "#fff";
            r.row.style.opacity = (
              full
                ? i === 0
                  ? 1
                  : cl((t - items[i].at) / 0.3)
                : cl(1 - Math.abs(cur - i) * 1.5)
            ).toFixed(3);
          });
          if (cp) {
            const a = c.tw(t, copyAt, copyAt + 0.3, c.E.outBack);
            cp.style.opacity = ob(a).toFixed(3);
            cp.style.transform = `rotate(6deg) scale(${(0.7 + 0.3 * Math.min(1.05, Math.max(0, a))).toFixed(3)})`;
          }
        };
      },
    };

    // An exhibit: a labelled dark-glass drawer that slides open and pours a cone of cyan light, raising a
    // miniature of the episode (a tiny screen with an icon) into the beam. Several `items` stand side by side.
    X.exhibit = {
      css: (p) => `
        .${p}-exbt { position: relative; transform-origin: 0 0; }
        .${p}-exbs { position: absolute; width: 300px; height: 104px; }
        .${p}-exbl { position: absolute; left: 20px; top: -300px; width: 260px; height: 300px; transform-origin: 50% 100%; opacity: 0; background: linear-gradient(0deg, rgba(34,211,238,0.36), rgba(34,211,238,0.10) 50%, rgba(34,211,238,0)); clip-path: polygon(14% 100%, 86% 100%, 100% 0%, 0% 0%); filter: blur(3px); }
        .${p}-exbo { position: absolute; inset: 0; border-radius: 10px; background: linear-gradient(180deg, #02030a, #070a16); box-shadow: inset 0 6px 16px rgba(0,0,0,0.9), inset 0 0 0 1px rgba(143,176,255,0.12); overflow: hidden; }
        .${p}-exbo i { position: absolute; left: 10%; right: 10%; top: 4px; height: 70px; border-radius: 50%; background: radial-gradient(closest-side, rgba(150,240,255,0.95), rgba(34,211,238,0.35) 55%, rgba(34,211,238,0)); filter: blur(6px); opacity: 0; display: block; }
        .${p}-exbf { position: absolute; inset: 0; border-radius: 10px; overflow: hidden; background: linear-gradient(180deg, rgba(34,46,78,0.92), rgba(12,17,32,0.96) 55%, rgba(8,11,22,0.98)); border: 1.5px solid rgba(150,190,255,0.28); box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 10px 24px rgba(0,0,0,0.5); }
        .${p}-exbe { position: absolute; left: 18px; top: 12px; font-family: "Bebas Neue", sans-serif; font-size: 38px; color: #e6f0ff; white-space: nowrap; letter-spacing: 0.04em; }
        .${p}-exbn { position: absolute; left: 18px; top: 60px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #9fb7d6; white-space: nowrap; }
        .${p}-exbh { position: absolute; right: 18px; top: 38px; width: 38px; height: 12px; border-radius: 6px; background: linear-gradient(180deg, #9aa6c2, #4a536b); box-shadow: 0 2px 4px rgba(0,0,0,0.6); }
        .${p}-exbd { position: absolute; right: 22px; top: 16px; width: 8px; height: 8px; border-radius: 50%; background: #22d3ee; box-shadow: 0 0 8px #22d3ee; opacity: 0.35; }
        .${p}-exbm { position: absolute; left: 70px; top: 0; width: 160px; height: 100px; border-radius: 12px; overflow: hidden; border: 2px solid rgba(150,240,255,0.7); background: linear-gradient(135deg, #17325a, #0c1630 70%); box-shadow: 0 0 40px rgba(34,211,238,0.5); opacity: 0; display: flex; align-items: center; justify-content: center; color: #9beeff; }
        .${p}-exbm b { position: absolute; left: 10px; bottom: 8px; width: 90px; height: 8px; border-radius: 4px; background: rgba(155,238,255,0.35); }
        .${p}-exbm em { position: absolute; left: 10px; bottom: 22px; width: 60px; height: 8px; border-radius: 4px; background: rgba(155,238,255,0.2); }`,
      markup: (e, p, h) => {
        const S = e.scale || 1.3,
          items = e.items || [],
          n = Math.max(1, items.length),
          gap = e.gap != null ? e.gap : 60,
          W = n * 300 + (n - 1) * gap,
          H = 360;
        const one = (
          it,
          k,
        ) => `<div class="${p}-exbs" style="left:${k * (300 + gap)}px;top:${H - 104}px" data-ex="${k}">
            <div class="${p}-exbl" data-lt></div><div class="${p}-exbm" data-mini style="top:-130px">${h.icon(it.icon || "folder", 48, 1.5)}<em></em><b></b></div>
            <div class="${p}-exbo"><i data-in></i></div>
            <div class="${p}-exbf" data-face><div class="${p}-exbe">${h.esc(it.code)}</div><div class="${p}-exbn">${h.esc(it.title || "")}</div><div class="${p}-exbh"></div><div class="${p}-exbd" data-led></div></div></div>`;
        return `<div style="position:relative;width:${Math.round(W * S)}px;height:${Math.round(H * S)}px"><div class="${p}-exbt" style="width:${W}px;height:${H}px;transform:scale(${S})">${items.map(one).join("")}</div></div>`;
      },
      setup: (node, e, c) => {
        const items = (e.items || []).map((it, k) => ({
          at: c.T(it.at, c.tIn + 0.3 + k * 0.5),
          out: it.out != null ? c.T(it.out, null) : null,
          els: {
            lt: node.querySelector(`[data-ex="${k}"] [data-lt]`),
            mini: node.querySelector(`[data-ex="${k}"] [data-mini]`),
            face: node.querySelector(`[data-ex="${k}"] [data-face]`),
            inn: node.querySelector(`[data-ex="${k}"] [data-in]`),
            led: node.querySelector(`[data-ex="${k}"] [data-led]`),
          },
        }));
        return (t) => {
          items.forEach((it, k) => {
            const o = c.tw(t, it.at, it.at + 0.5, c.E.outBack),
              op = Math.min(1, Math.max(0, o)),
              r = c.tw(t, it.at + 0.25, it.at + 0.95, c.E.out3),
              ph = Math.sin(t * 2.2 + k);
            const { lt, mini, face, inn, led } = it.els;
            face.style.transform = `translateY(${(op * 58).toFixed(1)}px) scale(${(1 + 0.07 * op).toFixed(4)})`;
            face.style.borderColor = `rgba(${Math.round(150 - 116 * op)},${Math.round(190 + 21 * op)},${Math.round(255 - 17 * op)},${(0.28 + 0.6 * op).toFixed(2)})`;
            face.style.boxShadow = `inset 0 1px 0 rgba(255,255,255,0.18), 0 ${(10 + 20 * op).toFixed(0)}px ${(24 + 30 * op).toFixed(0)}px rgba(0,0,0,0.6), 0 0 ${(30 * op).toFixed(0)}px rgba(34,211,238,${(0.35 * op).toFixed(2)})`;
            inn.style.opacity = op.toFixed(3);
            lt.style.opacity = (
              op *
              (0.85 + 0.15 * Math.sin(t * 3 + k))
            ).toFixed(3);
            lt.style.transform = `scaleY(${(0.2 + 0.8 * op).toFixed(3)})`;
            led.style.opacity = (0.35 + 0.65 * op).toFixed(3);
            mini.style.opacity = ob(r).toFixed(3);
            mini.style.transform = `translateY(${((1 - r) * 100 + ph * 5).toFixed(1)}px) scale(${(0.5 + 0.5 * r).toFixed(3)}) rotate(${(ph * 1.2).toFixed(2)}deg)`;
          });
        };
      },
    };

    // The orchard (S2E12): a night orchard in frame pixels. A wicker basket of this year's apples, four
    // trees (users, growth, coming back, the team), saplings, three team avatars with a lantern, a hanging
    // price sign. Beats: basket, users, growth, back, team, wind, sign. Put it on `layer: "world"` to let
    // the camera push into the basket and pull back out to the whole orchard.
    X.orchard = {
      absolute: true,
      css: (p) => `
        .${p}-orcw { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
        .${p}-orcs { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: visible; }
        .${p}-orcb { position: absolute; left: 140px; top: 540px; width: 220px; height: 48px; border-radius: 24px; background: rgba(8,10,20,0.92); border: 2px solid #ff6b5e; color: #ffd0c8; font-family: "Bebas Neue", sans-serif; font-size: 30px; display: flex; align-items: center; justify-content: center; white-space: nowrap; padding-top: 4px; box-sizing: border-box; opacity: 0; }
        .${p}-orct { position: absolute; width: 340px; text-align: center; opacity: 0; white-space: nowrap; }
        .${p}-orct b { display: inline-flex; align-items: center; height: 52px; padding: 4px 18px 0; box-sizing: border-box; border-radius: 14px; background: rgba(8,12,18,0.94); border: 2px solid #3ddc84; color: #c9f7dc; font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 36px; box-shadow: 0 0 24px rgba(61,220,132,0.3); }
        .${p}-orct span { display: block; margin-top: 8px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; }
        .${p}-orcg { position: absolute; width: 360px; height: 150px; transform-origin: 180px 0; opacity: 0; }
        .${p}-orcq { position: absolute; left: 30px; top: 40px; width: 300px; height: 100px; border-radius: 16px; background: linear-gradient(180deg, #fff6d6, #ffd27a); color: #4a3000; box-shadow: 0 16px 40px rgba(0,0,0,0.5); }
        .${p}-orcq b { position: absolute; left: 0; top: 4px; width: 300px; text-align: center; font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 54px; line-height: 0.9; padding-top: 6px; }
        .${p}-orcq span { position: absolute; left: 0; top: 68px; width: 300px; text-align: center; font-family: "DM Sans", sans-serif; font-size: 22px; }`,
      markup: (e, p, h) => {
        const q = `${p}orc${e.__i}`,
          GY = e.ground || 770,
          TX = [600, 920, 1240, 1590],
          r = rng(12);
        const crown = (rr, n, seed, c0, c1) => {
          const g = rng(seed);
          let s = "";
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2,
              d = rr * (0.42 + g() * 0.18),
              cr = rr * (0.5 + g() * 0.16);
            s += `<circle cx="${f1(Math.cos(a) * d)}" cy="${f1(Math.sin(a) * d * 0.8)}" r="${f1(cr)}" fill="${k % 2 ? c0 : c1}"/>`;
          }
          return `${s}<circle r="${f1(rr * 0.62)}" fill="${c1}"/><circle cx="${f1(-rr * 0.25)}" cy="${f1(-rr * 0.3)}" r="${f1(rr * 0.35)}" fill="#4fb87a" opacity="0.35"/>`;
        };
        const apple = (x, y, id, s) =>
          `<g transform="translate(${f1(x)} ${f1(y)})"><g data-ap="${id}"><circle r="${f1(11 * s)}" fill="#ff5b4f"/><circle cx="${f1(-3.5 * s)}" cy="${f1(-3.5 * s)}" r="${f1(3.4 * s)}" fill="#ffd0c8" opacity="0.8"/><path d="M0 ${f1(-10 * s)} q 2 -6 6 -7" stroke="#5a3a1a" stroke-width="2.5" fill="none"/></g></g>`;
        const AP = TX.map((_, i) => {
          const g = rng(300 + i);
          return Array.from({ length: 16 }, () => {
            const a = g() * Math.PI * 2,
              d = Math.sqrt(g()) * 86;
            return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.72, o: g() };
          });
        });
        const tree = (
          i,
        ) => `<g transform="translate(${TX[i]} ${GY})"><g data-ts="${i}">
          <path d="M-14 0 C -12 -60, -18 -120, -6 -176 L 8 -176 C 16 -120, 12 -60, 16 0 Z" fill="#4a3424"/><path d="M-4 -120 C -30 -150, -50 -160, -70 -190" stroke="#4a3424" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M4 -140 C 30 -165, 50 -175, 70 -205" stroke="#4a3424" stroke-width="11" fill="none" stroke-linecap="round"/>
          <circle data-th="${i}" cy="-290" r="170" fill="#3ddc84" opacity="0" style="filter:blur(30px)"/>
          <g transform="translate(0 -290)">${crown(122, 7, 40 + i, "#1d6b45", "#24804f")}${AP[i].map((a, k) => apple(a.x, a.y, `${i}-${k}`, 1)).join("")}</g></g></g>`;
        let back = "";
        for (let k = -12; k < 40; k++) {
          const x = -40 + k * 78 + r() * 30,
            hh = 120 + r() * 80,
            rr = 46 + r() * 26;
          back += `<g transform="translate(${x.toFixed(0)} ${GY - 40})" opacity="${(0.55 + r() * 0.3).toFixed(2)}"><rect x="-5" y="${f1(-hh * 0.6)}" width="10" height="${f1(hh * 0.6)}" fill="#151a26"/><circle cy="${f1(-hh * 0.75)}" r="${rr.toFixed(0)}" fill="#12203a"/><circle cx="${f1(rr * 0.5)}" cy="${f1(-hh * 0.6)}" r="${(rr * 0.7).toFixed(0)}" fill="#12203a"/></g>`;
        }
        const SAP = [
          [-150, 8],
          [150, 4],
          [-240, 14],
          [240, 10],
        ];
        const AV = [
          ["DA", "#4f8cff"],
          ["MI", "#ffc857"],
          ["JO", "#ff5c8a"],
        ];
        const labels = e.labels || [
          ["USERS", "people who use it"],
          ["GROWTH", "how fast they grow"],
          ["COMING BACK", "week after week"],
          ["THE TEAM", "survives what’s next"],
        ];
        return `<div class="${p}-orcw"><svg class="${p}-orcs" viewBox="0 0 1920 1080" data-layout-ignore><defs><linearGradient id="${q}-hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16243a"/><stop offset="1" stop-color="#0a0e1c"/></linearGradient>
            <linearGradient id="${q}-bk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98a52"/><stop offset="1" stop-color="#6e4a26"/></linearGradient></defs>
          ${back}
          <path d="M-1200 ${GY - 20} L-60 ${GY - 20} Q 500 ${GY - 70} 960 ${GY - 30} T 1980 ${GY - 40} L3100 ${GY - 40} L3100 1500 L-1200 1500 Z" fill="url(#${q}-hl)"/>
          <path d="M-1200 ${GY - 20} L-60 ${GY - 20} Q 500 ${GY - 70} 960 ${GY - 30} T 1980 ${GY - 40} L3100 ${GY - 40}" fill="none" stroke="rgba(255,159,67,0.35)" stroke-width="3"/>
          ${TX.map((x) => `<ellipse cx="${x}" cy="${GY + 6}" rx="150" ry="16" fill="rgba(0,0,0,0.4)"/>`).join("")}
          ${SAP.map(([dx, sd], k) => `<g transform="translate(${TX[1] + dx} ${GY})"><g data-sp="${k}"><rect x="-3" y="-60" width="6" height="60" fill="#4a3424"/><g transform="translate(0 -74)">${crown(32, 5, 90 + sd, "#1d6b45", "#2a8c57")}</g></g></g>`).join("")}
          ${[0, 1, 2, 3].map(tree).join("")}
          <g data-loop transform="translate(${TX[2]} ${GY - 290})" opacity="0"><circle r="166" fill="none" stroke="#3ddc84" stroke-width="4" stroke-dasharray="14 12" opacity="0.6"/><g data-lpa><path d="M166 0 l -14 -22 l 28 0 Z" fill="#3ddc84"/></g></g>
          <g data-crate transform="translate(${TX[2] + 110} ${GY - 4})" opacity="0"><rect x="-44" y="-40" width="88" height="40" rx="6" fill="#6e4a26" stroke="#b98a52" stroke-width="3"/><path d="M-44 -20 L44 -20" stroke="#b98a52" stroke-width="2"/></g>
          ${AV.map(([n, c], k) => `<g data-av="${k}"><circle r="30" fill="${c}" stroke="#05060b" stroke-width="3"/><text y="10" text-anchor="middle" font-family="Bebas Neue" font-size="30" fill="#06070c" style="opacity:1;white-space:normal">${n}</text><rect x="-22" y="34" width="44" height="40" rx="14" fill="${c}" opacity="0.85"/></g>`).join("")}
          <g data-stake opacity="0"><rect x="${TX[3] + 40}" y="${GY - 190}" width="10" height="190" fill="#b98a52"/><path d="M${TX[3] + 45} ${GY - 160} L${TX[3] + 8} ${GY - 150}" stroke="#c9ccd8" stroke-width="4"/></g>
          <g data-lant transform="translate(${TX[3] + 110} ${GY - 92})" opacity="0"><circle r="40" fill="#ffc857" opacity="0.35" style="filter:blur(10px)"/><rect x="-11" y="-16" width="22" height="30" rx="5" fill="#ffd27a" stroke="#7a5200" stroke-width="2.5"/></g>
          ${[0, 1, 2, 3, 4].map((k) => `<path data-wd="${k}" d="M0 0 q 60 -18 120 0 t 120 0" fill="none" stroke="#c9e8ff" stroke-width="3" stroke-linecap="round" opacity="0"/>`).join("")}
          <g data-bask transform="translate(250 ${GY})" opacity="0"><ellipse cy="8" rx="130" ry="14" fill="rgba(0,0,0,0.45)"/>
            ${Array.from({ length: 9 }, (_, k) => apple(-84 + (k % 5) * 42 + (k >= 5 ? 21 : 0), k >= 5 ? -118 : -96, `b${k}`, 1.5)).join("")}
            <path d="M-120 -90 L120 -90 L96 0 L-96 0 Z" fill="url(#${q}-bk)" stroke="#4a3000" stroke-width="3"/>
            ${[0, 1, 2].map((k) => `<path d="M-112 ${-66 + k * 24} L112 ${-66 + k * 24}" stroke="#4a3000" stroke-width="2" opacity="0.6"/>`).join("")}
            <path d="M-100 -90 Q 0 -200 100 -90" fill="none" stroke="#6e4a26" stroke-width="10"/></g></svg>
          <div class="${p}-orcb" data-bl style="top:${GY - 230}px">${h.esc(e.basketLabel || "THIS YEAR")}</div>
          ${TX.map((x, i) => `<div class="${p}-orct" data-tl="${i}" style="left:${x - 170 + (i === 3 ? 10 : 0)}px;top:${GY + 22}px"><b>${h.esc(labels[i][0])}</b><span>${h.esc(labels[i][1])}</span></div>`).join("")}
          <div class="${p}-orcg" data-tag style="left:${e.signX != null ? e.signX : 1440}px;top:${e.signY != null ? e.signY : 130}px"><svg width="360" height="60" viewBox="0 0 360 60" style="position:absolute;left:0;top:0"><path d="M60 0 L 100 44 M 300 0 L 260 44" stroke="#b98a52" stroke-width="5" stroke-linecap="round"/></svg>
            <div class="${p}-orcq"><b>${h.esc(e.sign || "$1.2 BILLION")}</b><span>${h.esc(e.signSub || "for the orchard")}</span></div></div></div>`;
      },
      setup: (node, e, c) => {
        const $ = (s) => node.querySelector(s);
        const $$ = (s) => Array.from(node.querySelectorAll(s));
        const GY = e.ground || 770,
          TX = [600, 920, 1240, 1590];
        const bkA = c.T(e.basket, c.tIn + 0.2),
          apA = c.T(e.apples, bkA + 0.3),
          LW = [
            c.T(e.users, c.tIn + 1.6),
            c.T(e.growth, c.tIn + 3),
            c.T(e.back, c.tIn + 4.5),
            c.T(e.team, c.tIn + 6),
          ],
          wind = c.T(e.wind, LW[3] + 1.2),
          sign = c.T(e.signAt, LW[3] + 3),
          unwind = sign;
        const ZOOM1 = c.T(e.pullback, LW[0] - 0.6);
        const AP = TX.map((_, i) => {
          const g = rng(300 + i);
          return Array.from({ length: 16 }, () => {
            g();
            g();
            return g();
          });
        });
        const ap = (id) => $(`[data-ap="${id}"]`);
        const apples = TX.map((_, i) =>
          Array.from({ length: 16 }, (_, k) => ap(`${i}-${k}`)),
        );
        const bApples = Array.from({ length: 9 }, (_, k) => ap(`b${k}`));
        const ts = $$("[data-ts]"),
          th = $$("[data-th]"),
          tl = $$("[data-tl]"),
          sp = $$("[data-sp]"),
          av = $$("[data-av]"),
          wd = $$("[data-wd]");
        const loop = $("[data-loop]"),
          lpa = $("[data-lpa]"),
          crate = $("[data-crate]"),
          stake = $("[data-stake]"),
          lant = $("[data-lant]"),
          bask = $("[data-bask]"),
          bl = $("[data-bl]"),
          tag = $("[data-tag]");
        return (t) => {
          const bk = c.tw(t, bkA, bkA + 0.7, c.E.outExpo);
          bask.setAttribute(
            "transform",
            `translate(250 ${(GY + (1 - bk) * 30).toFixed(1)})`,
          );
          bask.setAttribute("opacity", bk.toFixed(3));
          bApples.forEach((a, k) =>
            a.setAttribute(
              "transform",
              `scale(${Math.max(0, c.tw(t, apA + k * 0.06, apA + 0.4 + k * 0.06, c.E.outBack)).toFixed(3)})`,
            ),
          );
          const blv = c.tw(t, apA + 0.2, apA + 0.6, c.E.outBack);
          bl.style.opacity = ob(blv).toFixed(3);
          bl.style.transform = `scale(${(0.8 + 0.2 * Math.min(1.05, blv)).toFixed(3)})`;
          for (let i = 0; i < 4; i++) {
            const on = c.tw(t, LW[i] - 0.2, LW[i] + 0.3, c.E.outBack),
              sway = Math.sin(t * 1.1 + i) * 1.2;
            let sc = 1,
              wn = 0;
            if (i === 1)
              sc = 0.62 + 0.46 * c.tw(t, LW[1] - 0.1, LW[1] + 0.9, c.E.outBack);
            if (i === 3)
              wn =
                5 *
                c.tw(t, wind - 0.2, wind + 0.3) *
                (0.6 + 0.4 * Math.sin(t * 7)) *
                (1 - 0.7 * c.tw(t, unwind, unwind + 0.6));
            ts[i].setAttribute(
              "transform",
              `rotate(${(sway + wn).toFixed(2)}) scale(${sc.toFixed(4)})`,
            );
            th[i].setAttribute(
              "opacity",
              (
                0.32 * Math.min(1, on) * (0.8 + 0.2 * Math.sin(t * 2.4 + i)) +
                0.25 * pop(t, LW[i], 3)
              ).toFixed(3),
            );
            tl[i].style.opacity = ob(on).toFixed(3);
            tl[i].style.transform =
              `translateY(${((1 - Math.min(1, on)) * 20).toFixed(1)}px)`;
            for (let k = 0; k < 16; k++) {
              const o = AP[i][k];
              let v;
              if (i === 0)
                v = c.tw(
                  t,
                  LW[0] - 0.2 + k * 0.04,
                  LW[0] + 0.15 + k * 0.04,
                  c.E.outBack,
                );
              else if (i === 2) {
                const base =
                  k < 9
                    ? c.tw(
                        t,
                        ZOOM1 - 0.3 + o * 0.4,
                        ZOOM1 + o * 0.4,
                        c.E.outBack,
                      )
                    : 0;
                const cyc = t > LW[2] ? ((t - LW[2]) * 0.7 + o) % 1 : -1;
                v =
                  cyc < 0
                    ? base
                    : cyc < 0.55
                      ? 1
                      : cyc < 0.7
                        ? 1 - (cyc - 0.55) / 0.15
                        : (cyc - 0.7) / 0.3;
                if (t > LW[2] && k >= 9) v *= c.tw(t, LW[2], LW[2] + 0.5);
              } else
                v =
                  k < 7
                    ? c.tw(
                        t,
                        ZOOM1 - 0.3 + o * 0.5,
                        ZOOM1 + o * 0.5,
                        c.E.outBack,
                      ) * (i === 1 ? c.tw(t, LW[1], LW[1] + 0.6) : 1)
                    : i === 1
                      ? c.tw(
                          t,
                          LW[1] + 0.4 + o * 0.4,
                          LW[1] + 0.8 + o * 0.4,
                          c.E.outBack,
                        )
                      : 0;
              let dy = 0;
              if (i === 2 && t > LW[2]) {
                const cyc = ((t - LW[2]) * 0.7 + o) % 1;
                if (cyc >= 0.55 && cyc < 0.7) dy = ((cyc - 0.55) / 0.15) * 60;
              }
              apples[i][k].setAttribute(
                "transform",
                `translate(0 ${dy.toFixed(1)}) scale(${Math.max(0, v).toFixed(3)})`,
              );
            }
          }
          sp.forEach((s, k) =>
            s.setAttribute(
              "transform",
              `scale(${Math.max(0, c.tw(t, LW[1] + 0.3 + k * 0.15, LW[1] + 0.8 + k * 0.15, c.E.outBack)).toFixed(3)})`,
            ),
          );
          const lp = c.tw(t, LW[2] - 0.2, LW[2] + 0.3);
          loop.setAttribute("opacity", (lp * 0.9).toFixed(3));
          crate.setAttribute("opacity", lp.toFixed(3));
          lpa.setAttribute(
            "transform",
            `rotate(${(((t - LW[2]) * 160) % 360).toFixed(1)})`,
          );
          av.forEach((a, k) => {
            const pr = c.tw(
                t,
                LW[3] - 0.3 + k * 0.15,
                LW[3] + 0.5 + k * 0.15,
                c.E.outExpo,
              ),
              bob = Math.abs(Math.sin(t * 6 + k)) * 6 * (1 - pr);
            a.setAttribute(
              "transform",
              `translate(${(TX[3] - 170 + k * 66 + (1 - pr) * 240).toFixed(1)} ${(GY - 76 - bob).toFixed(1)})`,
            );
            a.setAttribute("opacity", ob(pr).toFixed(3));
          });
          stake.setAttribute(
            "opacity",
            c.tw(t, LW[3] + 0.5, LW[3] + 0.9).toFixed(3),
          );
          lant.setAttribute(
            "opacity",
            (
              c.tw(t, LW[3] + 0.3, LW[3] + 0.8) *
              (0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3))
            ).toFixed(3),
          );
          wd.forEach((w, k) => {
            const ph = ((t - wind) * 0.9 + k / 5) % 1,
              on =
                c.tw(t, wind - 0.2, wind + 0.2) *
                (1 - c.tw(t, unwind + 0.4, unwind + 1.0));
            w.setAttribute(
              "transform",
              `translate(${(1880 - ph * 520).toFixed(1)} ${(380 + k * 64).toFixed(1)})`,
            );
            w.setAttribute(
              "opacity",
              (on * Math.sin(ph * Math.PI) * 0.7).toFixed(3),
            );
          });
          const tg = c.tw(t, sign, sign + 0.5, c.E.outBack);
          tag.style.opacity = ob(tg).toFixed(3);
          tag.style.transform = `translateY(${((1 - Math.min(1, tg)) * -60).toFixed(1)}px) rotate(${(6 * Math.exp(-Math.max(0, t - sign) * 1.6) * Math.sin((t - sign) * 6)).toFixed(2)}deg)`;
        };
      },
    };

    // A Glimpse passport: the sunset cover (globe, GLIMPSE) beside a page that collects stamps, each slammed
    // on its beat. `stamps` [{ text, color, at }] (default one: DATA STAYS HERE).
    X.passport = {
      markup: (e, p, h) => {
        const q = `${p}ppt${e.__i}`,
          S = e.scale || 1;
        const stamps = e.stamps || [{ text: "DATA STAYS HERE", color: "cyan" }];
        const dark = {
          "#22d3ee": "#0e7f93",
          "#ffc857": "#a86a00",
          "#3ddc84": "#178a4a",
          "#ff4d5e": "#a3202e",
        };
        const sx = stamps
          .map((s, k) => {
            const c = h.color(s.color, "#22d3ee"),
              y = stamps.length === 1 ? 160 : 62 + k * 100;
            return `<g data-st="${k}" transform="translate(385 ${y})" opacity="0"><g data-sr transform="rotate(${s.rotate != null ? s.rotate : [-6, 5, -3][k % 3]})"><rect x="-104" y="-32" width="208" height="64" rx="10" fill="${c}" fill-opacity="0.1" stroke="${c}" stroke-width="5"/><text x="0" y="11" text-anchor="middle" font-family="Bebas Neue" font-size="${s.size || 32}" fill="${dark[c] || c}" style="opacity:1;white-space:normal">${h.esc(s.text)}</text></g></g>`;
          })
          .join("");
        return `<div style="width:${Math.round(500 * S)}px;height:${Math.round(320 * S)}px"><svg width="${Math.round(500 * S)}" height="${Math.round(320 * S)}" viewBox="0 0 500 320" style="overflow:visible;filter:drop-shadow(0 26px 40px rgba(0,0,0,0.55))"><defs><linearGradient id="${q}-cv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>
          <rect x="0" y="0" width="250" height="320" rx="16" fill="url(#${q}-cv)"/><rect x="0" y="0" width="250" height="320" rx="16" fill="none" stroke="rgba(255,236,190,0.4)" stroke-width="3"/>
          <g transform="translate(125 120)" fill="none" stroke="#fff4d6" stroke-width="3" opacity="0.9"><circle r="54"/><ellipse rx="22" ry="54"/><path d="M-54 0 H54 M-46 -28 H46 M-46 28 H46"/></g>
          <text x="125" y="230" text-anchor="middle" font-family="Bebas Neue" font-size="46" fill="#fff4d6" style="opacity:1;white-space:normal">PASSPORT</text><text x="125" y="268" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="6" fill="#fff4d6" style="opacity:1;white-space:normal">GLIMPSE</text>
          <rect x="250" y="0" width="250" height="320" rx="16" fill="#f3ead8"/><rect x="250" y="0" width="30" height="320" fill="rgba(90,70,30,0.12)"/>${sx}</svg></div>`;
      },
      setup: (node, e, c) => {
        const stamps = (e.stamps || [{ text: "x" }]).map((s, k) => ({
          at: c.T(s.at, c.tIn + 0.8 + k * 0.7),
          g: node.querySelector(`[data-st="${k}"]`),
          r: node.querySelector(`[data-st="${k}"] [data-sr]`),
        }));
        const base = stamps.map(
          (s) =>
            (s.r.getAttribute("transform").match(/rotate\(([-\d.]+)\)/) || [
              0, 0,
            ])[1],
        );
        return (t) =>
          stamps.forEach((s, k) => {
            const u = c.tw(t, s.at, s.at + 0.22, c.E.in3);
            s.g.setAttribute("opacity", Math.min(1, u * 1.6).toFixed(3));
            const sc =
              t < s.at + 0.22
                ? 2.2 - 1.2 * u
                : 1 + 0.03 * Math.sin((t - s.at) * 3);
            s.r.setAttribute(
              "transform",
              `rotate(${(+base[k] - 14 * (1 - u)).toFixed(1)}) scale(${sc.toFixed(3)})`,
            );
          });
      },
    };

    // A phone home screen: twelve app tiles (the kit's icons), each with a small iceberg tip under it that
    // glints on in turn from `glints`.
    X.tiles = {
      css: (p) => `
        .${p}-tls { position: relative; width: 300px; height: 620px; border-radius: 46px; background: #0b0d16; border: 3px solid #3a3f52; box-shadow: 0 40px 90px rgba(0,0,0,0.6), 0 0 80px rgba(255,140,170,0.2); box-sizing: border-box; }
        .${p}-tlss { position: absolute; left: 12px; top: 12px; width: 270px; height: 590px; border-radius: 36px; overflow: hidden; background: linear-gradient(180deg, #1c1640, #6a3070 60%, #ff8a6a); }
        .${p}-tlsk { position: absolute; left: 50%; top: 10px; width: 84px; height: 24px; margin-left: -42px; border-radius: 12px; background: #05060b; }
        .${p}-tlst { position: absolute; width: 66px; height: 66px; border-radius: 18px; display: flex; align-items: center; justify-content: center; color: #fff; box-shadow: 0 8px 18px rgba(0,0,0,0.4); }
        .${p}-tlsn { position: absolute; width: 44px; height: 26px; opacity: 0; }`,
      markup: (e, p, h) => {
        const APPS = [
          ["post", "#ff9f43"],
          ["chat", "#22d3ee"],
          ["pay", "#3ddc84"],
          ["stream", "#ff5c8a"],
          ["order", "#ffc857"],
          ["photos", "#a78bff"],
          ["like", "#ff4d5e"],
          ["money", "#2fd1c5"],
          ["store", "#4f8cff"],
          ["clock", "#c084fc"],
          ["shield", "#3ddc84"],
          ["server", "#ff9f43"],
        ];
        const S = e.scale || 1;
        const cells = APPS.map(([ic, col], i) => {
          const x = 24 + (i % 3) * 78,
            y = 66 + Math.floor(i / 3) * 124;
          return `<div class="${p}-tlst" style="left:${x}px;top:${y}px;background:linear-gradient(135deg, ${col}, #1a1430 135%)">${h.icon(ic, 32, 2.2)}</div>
            <svg class="${p}-tlsn" data-tip="${i}" viewBox="0 0 44 26" style="left:${x + 11}px;top:${y + 68}px;overflow:visible"><path d="M12 9 L21 1 L24 4 L27 2 L33 9 Z" fill="#fff"/><path d="M4 9 H40 L33 22 L22 25 L11 22 Z" fill="rgba(140,215,250,0.85)"/><path d="M0 9 H44" stroke="#9beeff" stroke-opacity="0.8" stroke-width="1.5"/></svg>`;
        }).join("");
        return `<div style="width:${Math.round(300 * S)}px;height:${Math.round(620 * S)}px"><div class="${p}-tls" style="transform:scale(${S});transform-origin:0 0"><div class="${p}-tlss"><div class="${p}-tlsk"></div>${cells}</div></div></div>`;
      },
      setup: (node, e, c) => {
        const tips = Array.from(node.querySelectorAll("[data-tip]"));
        const g0 = c.T(e.glints, c.tIn + 1);
        return (t) =>
          tips.forEach((tp, i) => {
            const a = c.tw(t, g0 + i * 0.12, g0 + i * 0.12 + 0.35, c.E.outBack);
            tp.style.opacity = ob(a).toFixed(3);
            tp.style.transform = `translateY(${((1 - Math.min(1, Math.max(0, a))) * 6).toFixed(1)}px) scale(${(0.7 + 0.3 * Math.min(1.1, Math.max(0, a))).toFixed(3)})`;
          });
      },
    };

    // A coin sliced into a pie: a gold coin with a price on its face; each slice pulls out, takes its colour
    // and gets a label with its share. `slices` [{ label, value (percent), color, at, display }].
    X.coin = {
      css: (p) => `
        .${p}-coinw { position: relative; }
        .${p}-coinl { position: absolute; white-space: nowrap; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 26px; color: #f2f3f7; opacity: 0; }
        .${p}-coinl small { display: block; font-family: "JetBrains Mono", monospace; font-weight: 400; font-size: 18px; color: #c9ccd8; letter-spacing: 0.08em; }`,
      markup: (e, p, h) => {
        const R = e.r || 170,
          pad = 280,
          W = R * 2 + pad * 2,
          H = R * 2 + 60;
        const sl = e.slices || [];
        return `<div class="${p}-coinw" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible">
          <defs><radialGradient id="${p}cn${e.__i}" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.55" stop-color="#ffc857"/><stop offset="1" stop-color="#b87f10"/></radialGradient></defs>
          <circle cx="${W / 2}" cy="${R + 30}" r="${R}" fill="url(#${p}cn${e.__i})" stroke="#8a5d08" stroke-width="8"/><circle cx="${W / 2}" cy="${R + 30}" r="${R - 22}" fill="none" stroke="#b87f10" stroke-width="4" stroke-dasharray="3 9"/>
          ${sl.map((s, k) => `<g data-sl="${k}"><path data-sp d="" fill="${h.color(s.color, "#22d3ee")}" fill-opacity="0.92" stroke="#06070c" stroke-width="3"/></g>`).join("")}
          <circle cx="${W / 2}" cy="${R + 30}" r="${Math.round(R * 0.5)}" fill="url(#${p}cn${e.__i})" stroke="#8a5d08" stroke-width="5"/>
          <text x="${W / 2}" y="${R + 30 + Math.round(R * 0.15)}" text-anchor="middle" font-family="Bebas Neue" font-size="${Math.round(R * 0.42)}" fill="#5a3a00" style="opacity:1;white-space:normal">${h.esc(e.text || "$9.99")}</text></svg>
          ${sl.map((s, k) => `<div class="${p}-coinl" data-lb="${k}">${h.esc(s.label)}<small>${h.esc(s.display || s.value + "%")}</small></div>`).join("")}</div>`;
      },
      setup: (node, e, c) => {
        const R = e.r || 170,
          pad = 280,
          W = R * 2 + pad * 2,
          cx = W / 2,
          cy = R + 30;
        const sl = e.slices || [];
        const tot = sl.reduce((a, s) => a + s.value, 0) || 100;
        let acc = 0;
        const parts = sl.map((s, k) => {
          const a0 = (acc / tot) * Math.PI * 2 - Math.PI / 2;
          acc += s.value;
          const a1 = (acc / tot) * Math.PI * 2 - Math.PI / 2;
          return {
            a0,
            a1,
            dx: s.dx || 0,
            dy: s.dy || 0,
            at: c.T(s.at, c.tIn + 0.6 + k * 0.7),
            g: node.querySelector(`[data-sl="${k}"]`),
            path: node.querySelector(`[data-sl="${k}"] [data-sp]`),
            lb: node.querySelector(`[data-lb="${k}"]`),
          };
        });
        return (t) =>
          parts.forEach((q) => {
            const u = c.tw(t, q.at, q.at + 0.7, c.E.out3),
              span = (q.a1 - q.a0) * u,
              mid = q.a0 + (q.a1 - q.a0) / 2,
              ex = 16 * pop(t, q.at, 0.0) * u;
            const a1 = q.a0 + span;
            const r0 = R * 0.5,
              big = span > Math.PI ? 1 : 0;
            if (u <= 0.002) q.path.setAttribute("d", "");
            else {
              const X0 = cx + Math.cos(q.a0) * R,
                Y0 = cy + Math.sin(q.a0) * R,
                X1 = cx + Math.cos(a1) * R,
                Y1 = cy + Math.sin(a1) * R,
                x2 = cx + Math.cos(a1) * r0,
                y2 = cy + Math.sin(a1) * r0,
                x3 = cx + Math.cos(q.a0) * r0,
                y3 = cy + Math.sin(q.a0) * r0;
              q.path.setAttribute(
                "d",
                `M${X0.toFixed(1)} ${Y0.toFixed(1)} A${R} ${R} 0 ${big} 1 ${X1.toFixed(1)} ${Y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r0} ${r0} 0 ${big} 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`,
              );
            }
            q.g.setAttribute(
              "transform",
              `translate(${(Math.cos(mid) * ex).toFixed(1)} ${(Math.sin(mid) * ex).toFixed(1)})`,
            );
            const lx = cx + Math.cos(mid) * (R + 36),
              ly = cy + Math.sin(mid) * (R + 36);
            const right = Math.cos(mid) >= 0;
            q.lb.style.left = `${((right ? lx : lx - 260) + q.dx).toFixed(0)}px`;
            q.lb.style.top = `${(ly - 26 + q.dy).toFixed(0)}px`;
            q.lb.style.textAlign = right ? "left" : "right";
            q.lb.style.width = "260px";
            q.lb.style.opacity = ob(c.tw(t, q.at + 0.3, q.at + 0.6)).toFixed(3);
          });
      },
    };
  }

