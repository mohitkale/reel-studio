  // ---------- the support office at night: five desks, a wall clock at 3 AM, a ticket counter; people give way to AI agents ----------
  X.office = {
    absolute: true,
    css: (p) => `
      .${p}-ofw { position: relative; width: 1920px; height: 650px; }
      .${p}-ofs { position: absolute; left: 0; top: 0; width: 1920px; height: 650px; overflow: visible; }
      .${p}-ofk { position: absolute; left: 180px; top: 170px; width: 1560px; height: 260px; overflow: hidden; background: linear-gradient(180deg, #070a1c, #121a40); }
      .${p}-ofk svg { position: absolute; left: -180px; top: -260px; }`,
    markup: (e, p, h) => {
      const q = `${p}of${e.__i}`;
      const DX = [360, 660, 960, 1260, 1560];
      const BC = ["#22d3ee", "#ffc857", "#3ddc84"];
      const bot = (i) =>
        window.KIT ? window.KIT.bot({ c: BC[i], s: 92, mood: "focus" }) : "";
      const mon = (
        cx,
        k,
      ) => `<g><rect x="${cx - 120}" y="612" width="104" height="72" rx="8" fill="#0b0e18" stroke="#3a4160" stroke-width="3"/>
        <rect data-ms="${k}" x="${cx - 114}" y="618" width="92" height="60" rx="4" fill="#4f8cff" opacity="0.12"/>
        ${[0, 1, 2].map((j) => `<rect data-ml="${k}_${j}" x="${cx - 106}" y="${628 + j * 14}" width="${[60, 44, 52][j]}" height="5" rx="2.5" fill="#bcd2ff" opacity="0.15"/>`).join("")}
        <rect x="${cx - 72}" y="684" width="8" height="34" fill="#262c40"/></g>`;
      const person = (
        cx,
        k,
        col,
      ) => `<g data-pp="${k}"><g data-pb="${k}"><path d="M${cx + 4} 720 C ${cx + 4} 676, ${cx + 18} 660, ${cx + 44} 660 C ${cx + 70} 660, ${cx + 84} 676, ${cx + 84} 720 Z" fill="${col}" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
        <circle cx="${cx + 44}" cy="630" r="24" fill="${col}" stroke="rgba(255,255,255,0.35)" stroke-width="2"/></g>
        <rect x="${cx + 10}" y="708" width="72" height="14" rx="7" fill="${col}" opacity="0.9"/>
        <text data-z="${k}" x="${cx + 74}" y="600" font-family="Bebas Neue" font-size="34" fill="#c9bfff" opacity="0" style="opacity:0;white-space:normal">z</text>
        <text data-zz="${k}" x="${cx + 92}" y="576" font-family="Bebas Neue" font-size="26" fill="#c9bfff" opacity="0" style="opacity:0;white-space:normal">z</text></g>`;
      const mug = (cx) =>
        `<g><rect x="${cx + 92}" y="694" width="22" height="26" rx="4" fill="#2a3040" stroke="#8a90a2" stroke-width="2"/><path d="M${cx + 114} 700 C ${cx + 124} 700, ${cx + 124} 714, ${cx + 114} 714" fill="none" stroke="#8a90a2" stroke-width="2"/><rect x="${cx + 95}" y="697" width="16" height="5" fill="#3a2a1a"/></g>`;
      const cx2 = DX[2];
      const founder = `<g data-fo><circle data-fr cx="${cx2 + 44}" cy="630" r="34" fill="none" stroke="url(#${q}sun)" stroke-width="4"/>
        <path d="M${cx2 + 4} 720 C ${cx2 + 4} 676, ${cx2 + 18} 660, ${cx2 + 44} 660 C ${cx2 + 70} 660, ${cx2 + 84} 676, ${cx2 + 84} 720 Z" fill="#3a2a5a" stroke="#ff9f43" stroke-width="2.5"/>
        <circle cx="${cx2 + 44}" cy="630" r="24" fill="#3a2a5a" stroke="#ff9f43" stroke-width="2.5"/></g>`;
      const tk = e.tickets;
      return `<div class="${p}-ofw" style="position:absolute;left:0;top:170px"><div class="${p}-ofk">${window.SKY ? window.SKY.html(`${q}k`, 93) : ""}</div>
      <svg class="${p}-ofs" viewBox="0 170 1920 650"><defs><linearGradient id="${q}sun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient>
          <linearGradient id="${q}cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,214,150,0.32)"/><stop offset="1" stop-color="rgba(255,214,150,0.02)"/></linearGradient>
          <linearGradient id="${q}floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1124"/><stop offset="1" stop-color="#05060d"/></linearGradient></defs>
        <rect x="0" y="600" width="1920" height="220" fill="url(#${q}floor)"/>
        <rect x="180" y="340" width="1560" height="260" fill="none" stroke="#1c2236" stroke-width="10"/>
        ${[1, 2, 3, 4, 5].map((k) => `<rect x="${176 + k * 260}" y="340" width="8" height="260" fill="#1c2236"/>`).join("")}
        <rect x="0" y="598" width="1920" height="4" fill="#1c2236"/>
        <g transform="translate(960 250)"><circle r="72" fill="#0b0e18" stroke="#8a90a2" stroke-width="5"/>
          ${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="-60" x2="0" y2="${i % 3 ? -54 : -48}" stroke="#c9ccd8" stroke-width="${i % 3 ? 2 : 4}" transform="rotate(${i * 30})"/>`).join("")}
          <line x1="0" y1="6" x2="0" y2="-34" stroke="#f2f3f7" stroke-width="7" stroke-linecap="round" transform="rotate(90)"/>
          <line data-mh x1="0" y1="8" x2="0" y2="-52" stroke="#f2f3f7" stroke-width="4" stroke-linecap="round"/>
          <circle r="6" fill="#ff4d5e"/><text y="34" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#ffb3bb" style="opacity:1;white-space:normal">${h.esc(e.label || "3 AM")}</text></g>
        ${DX.map(
          (
            cx,
            k,
          ) => `<g data-lp="${k}"><line x1="${cx}" y1="340" x2="${cx}" y2="400" stroke="#3a4160" stroke-width="2"/>
          <path data-cn="${k}" d="M${cx - 30} 428 L${cx + 30} 428 L${cx + 170} 760 L${cx - 170} 760 Z" fill="url(#${q}cone)"/>
          <path d="M${cx - 34} 428 C ${cx - 30} 404, ${cx + 30} 404, ${cx + 34} 428 Z" fill="#262c40" stroke="#4a5270" stroke-width="2"/>
          <ellipse data-bl="${k}" cx="${cx}" cy="430" rx="22" ry="6" fill="#ffd696"/>
          <ellipse data-pool="${k}" cx="${cx}" cy="762" rx="190" ry="22" fill="rgba(255,214,150,0.14)"/></g>`,
        ).join("")}
        ${DX.map((cx, k) => mon(cx, k)).join("")}
        ${person(DX[1], 1, "#2b6cb0")}${person(DX[3], 3, "#2f7a6a")}${founder}
        ${DX.map((cx) => `<rect x="${cx - 140}" y="718" width="280" height="16" rx="4" fill="#232a3e" stroke="#3a4160" stroke-width="2"/><rect x="${cx - 128}" y="734" width="10" height="80" fill="#1a2030"/><rect x="${cx + 118}" y="734" width="10" height="80" fill="#1a2030"/>`).join("")}
        ${mug(DX[1])}${mug(DX[3])}
        <rect data-dark x="0" y="170" width="1920" height="650" fill="#02030a" opacity="0"/>
        ${[1, 2, 3].map((d, i) => `<g data-bt="${i}" opacity="0"><ellipse data-bg="${i}" cx="${DX[d] + 44}" cy="680" rx="80" ry="60" fill="${BC[i]}" opacity="0.12"/><g transform="translate(${DX[d] - 2} 612)"><g data-bs="${i}">${bot(i)}</g></g></g>`).join("")}
        ${
          tk
            ? `<text data-tkn x="1740" y="${e.tickets.y != null ? e.tickets.y : 262}" text-anchor="end" font-family="Bebas Neue" font-size="150" fill="#fff" style="opacity:0;white-space:normal;filter:drop-shadow(0 0 24px rgba(255,77,94,0.5))">${h.esc(String(tk.from || 0))}</text>
        <text data-tkl x="1740" y="${(e.tickets.y != null ? e.tickets.y : 262) + 38}" text-anchor="end" font-family="JetBrains Mono" font-size="22" fill="#ffb3bb" style="opacity:0;white-space:normal">${h.esc(tk.label || "tickets in the support queue")}</text>`
            : ""
        }
      </svg></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s),
        $$ = (s) => Array.from(node.querySelectorAll(s));
      const DX = [360, 660, 960, 1260, 1560];
      const BC = ["#22d3ee", "#ffc857", "#3ddc84"],
        BD = [1, 2, 3];
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const cl = (v) => Math.min(1, Math.max(0, v));
      const slumpAt = c.T(e.slump, null),
        sleptAt = c.T(e.slept, null),
        foundAt = c.T(e.founder, null),
        decAt = c.T(e.decide, foundAt != null ? foundAt + 0.8 : null),
        lightsAt = c.T(e.lights, null),
        agentsAt = c.T(e.agents, null);
      const OFF = DX.map((_, k) =>
        lightsAt != null ? lightsAt + k * 0.3 : 1e9,
      );
      const tk = e.tickets,
        tn = $("[data-tkn]"),
        tl = $("[data-tkl]");
      const tkA = tk ? c.T(tk.at, c.tIn + 0.4) : 0,
        tkC = tk ? c.T(tk.count, tkA) : 0,
        tkB = tk ? c.T(tk.until, tkC + 2.5) : 0;
      const fmt = (n) => Math.round(n / 10) * 10;
      const mh = $("[data-mh]"),
        fo = $("[data-fo]"),
        fr = $("[data-fr]"),
        dark = $("[data-dark]");
      const wins = $$(`.${c.p}of${e.__i}k-win`);
      const wb = wins.map((w) => +w.getAttribute("opacity"));
      return (t) => {
        wins.forEach((w, i) => {
          if (i % 7 === 0)
            w.setAttribute(
              "opacity",
              (
                wb[i] *
                (0.4 + 0.6 * (Math.sin(t * 1.3 + i) > -0.6 ? 1 : 0))
              ).toFixed(2),
            );
        });
        mh.setAttribute(
          "transform",
          `rotate(${(-12 + 12 * c.tw(t, c.tIn, c.DUR, (x) => x)).toFixed(2)})`,
        );
        if (tn) {
          const a = c.tw(t, tkA, tkA + 0.5, c.E.outExpo);
          const v =
            (tk.from || 0) +
            ((tk.to != null ? tk.to : tk.from) - (tk.from || 0)) *
              c.tw(t, tkC, tkB, c.E.out3);
          const s = fmt(v).toLocaleString("en-US");
          if (tn.textContent !== s) tn.textContent = s;
          const dim =
            lightsAt != null
              ? 1 - 0.6 * c.tw(t, lightsAt - 0.3, lightsAt + 0.3)
              : 1;
          tn.style.opacity = (a * dim).toFixed(3);
          tl.style.opacity = (c.tw(t, tkA + 0.3, tkA + 0.7) * dim).toFixed(3);
        }
        [1, 3].forEach((k, j) => {
          const sl =
            slumpAt != null
              ? c.tw(
                  t,
                  slumpAt - 0.2 + j * 0.25,
                  slumpAt + 0.6 + j * 0.25,
                  c.E.io3,
                )
              : 0;
          const cx = DX[k] + 44;
          $(`[data-pb="${k}"]`).setAttribute(
            "transform",
            `rotate(${(sl * 32 + 2 * Math.sin(t * 1.2 + j) * sl).toFixed(2)} ${cx} 720)`,
          );
          const out = c.tw(t, OFF[k] - 0.1, OFF[k] + 0.3);
          $(`[data-pp="${k}"]`).setAttribute("opacity", (1 - out).toFixed(3));
          const zp = ((t - (sleptAt || 0) + j * 0.6) % 1.6) / 1.6,
            zon = sleptAt != null && t > sleptAt ? 1 - out : 0;
          const z1 = $(`[data-z="${k}"]`),
            z2 = $(`[data-zz="${k}"]`);
          z1.style.opacity = (zon * Math.sin(Math.PI * cl(zp))).toFixed(3);
          z1.setAttribute(
            "transform",
            `translate(${(zp * 10).toFixed(1)} ${(-zp * 26).toFixed(1)})`,
          );
          const zp2 = (zp + 0.5) % 1;
          z2.style.opacity = (zon * Math.sin(Math.PI * zp2)).toFixed(3);
          z2.setAttribute(
            "transform",
            `translate(${(zp2 * 10).toFixed(1)} ${(-zp2 * 26).toFixed(1)})`,
          );
        });
        if (foundAt != null) {
          const st = c.tw(t, foundAt - 0.1, foundAt + 0.5, c.E.outBack),
            fout = c.tw(t, OFF[2] - 0.2, OFF[2] + 0.2);
          fo.setAttribute("transform", `translate(0 ${(-54 * st).toFixed(1)})`);
          fo.setAttribute("opacity", (1 - fout).toFixed(3));
          fr.setAttribute(
            "r",
            (
              34 +
              (decAt != null ? 6 * pop(t, decAt, 2) : 0) +
              2 * Math.sin(t * 3)
            ).toFixed(1),
          );
          fr.setAttribute(
            "stroke-width",
            (3 + (decAt != null ? 5 * pop(t, decAt, 1.5) : 0)).toFixed(2),
          );
        }
        dark.setAttribute(
          "opacity",
          (lightsAt != null ? 0.42 * c.tw(t, OFF[0], OFF[4] + 0.3) : 0).toFixed(
            3,
          ),
        );
        DX.forEach((cx, k) => {
          const off = c.tw(t, OFF[k], OFF[k] + 0.18),
            fl = t > OFF[k] - 0.12 && t < OFF[k] ? 0.5 : 0,
            on = 1 - Math.max(off, fl);
          $(`[data-cn="${k}"]`).setAttribute(
            "opacity",
            (on * (0.85 + 0.15 * Math.sin(t * 7 + k))).toFixed(3),
          );
          $(`[data-bl="${k}"]`).setAttribute(
            "fill",
            on > 0.5 ? "#ffd696" : "#2a3040",
          );
          $(`[data-pool="${k}"]`).setAttribute("opacity", on.toFixed(3));
          const bi = BD.indexOf(k),
            lit =
              bi >= 0 && agentsAt != null
                ? c.tw(
                    t,
                    agentsAt - 0.2 + bi * 0.28,
                    agentsAt + 0.1 + bi * 0.28,
                  )
                : 0,
            human = k === 1 || k === 2 || k === 3;
          const ms = $(`[data-ms="${k}"]`);
          ms.setAttribute("fill", lit > 0 ? BC[bi] : "#4f8cff");
          ms.setAttribute(
            "opacity",
            (lit > 0 ? 0.18 + 0.4 * lit : (human ? 0.3 : 0.1) * on).toFixed(3),
          );
          for (let j = 0; j < 3; j++) {
            const ml = $(`[data-ml="${k}_${j}"]`);
            ml.setAttribute("fill", lit > 0 ? "#fff" : "#bcd2ff");
            ml.setAttribute(
              "opacity",
              (lit > 0
                ? 0.3 + 0.5 * lit * (0.5 + 0.5 * Math.sin(t * 6 + j * 2 + k))
                : (human ? 0.25 : 0.08) * on
              ).toFixed(3),
            );
          }
        });
        BD.forEach((d, i) => {
          const t0 = agentsAt != null ? agentsAt - 0.2 + i * 0.28 : 1e9,
            a = c.tw(t, t0, t0 + 0.35, c.E.outBack);
          $(`[data-bt="${i}"]`).setAttribute("opacity", cl(a * 2).toFixed(3));
          $(`[data-bs="${i}"]`).setAttribute(
            "transform",
            `translate(46 ${(92 - 92 * (0.6 + 0.4 * cl(a)) + 3 * Math.sin(t * 2.4 + i)).toFixed(1)}) scale(${(0.6 + 0.4 * a).toFixed(3)}) translate(-46 0)`,
          );
          $(`[data-bg="${i}"]`).setAttribute(
            "opacity",
            ((0.12 + 0.2 * pop(t, t0 + 0.3, 2)) * cl(a)).toFixed(3),
          );
        });
      };
    },
  };

  // ---------- the moderation belt: post tiles ride a conveyor through a cyan scanner gate; flagged ones divert to an officer ----------
  const CNV_TH = [
    ["linear-gradient(160deg,#ff9f43,#ff5c8a)", 0],
    ["linear-gradient(160deg,#22d3ee,#4f8cff)", 1],
    ["linear-gradient(160deg,#a78bff,#ff5c8a)", 2],
    ["linear-gradient(160deg,#3ddc84,#22d3ee)", 0],
    ["linear-gradient(160deg,#ffc857,#ff9f43)", 3],
  ];
  X.conveyor = {
    css: (p) => `
      .${p}-cvw { position: relative; width: 1920px; height: 650px; transform-origin: 0 0; }
      .${p}-cvs { position: absolute; left: 0; top: 0; width: 1920px; height: 650px; overflow: visible; }
      .${p}-cvt { position: absolute; left: 0; top: 0; width: 130px; height: 160px; margin: -80px 0 0 -65px; border-radius: 16px; background: #101422; border: 2px solid rgba(255,255,255,0.16); overflow: hidden; box-shadow: 0 16px 30px rgba(0,0,0,0.5); opacity: 0; }
      .${p}-cvh { position: absolute; left: 8px; right: 8px; top: 8px; height: 86px; border-radius: 10px; overflow: hidden; }
      .${p}-cvl { position: absolute; left: 10px; height: 9px; border-radius: 5px; background: rgba(201,204,216,0.5); }
      .${p}-cva { position: absolute; left: 10px; top: 104px; width: 22px; height: 22px; border-radius: 50%; }
      .${p}-cvc { position: absolute; left: 0; top: 0; width: 130px; height: 38px; margin: -19px 0 0 -65px; border-radius: 19px; display: flex; align-items: center; justify-content: center; gap: 6px; font-family: "JetBrains Mono", monospace; font-weight: 500; font-size: 22px; white-space: nowrap; opacity: 0; background: rgba(8,26,30,0.95); border: 2px solid rgba(34,211,238,0.7); color: #bff4fb; }
      .${p}-cvc[data-fl="1"] { background: rgba(40,26,6,0.95); border: 2px solid #ffc857; color: #ffe2a0; }
      .${p}-cvp { position: absolute; height: 52px; padding: 0 22px; border-radius: 26px; display: flex; align-items: center; gap: 12px; font-family: "JetBrains Mono", monospace; font-size: 24px; letter-spacing: 0.14em; white-space: nowrap; opacity: 0; }
      .${p}-cvp i { width: 12px; height: 12px; border-radius: 50%; display: block; }`,
    markup: (e, p, h) => {
      const q = `${p}cv${e.__i}`,
        S = e.scale || 1,
        n = e.n || 16;
      const rk = window.KIT.rng(404);
      const th = (k) => {
        const [bg, ty] = CNV_TH[k % CNV_TH.length];
        const art =
          ty === 0
            ? `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><path d="M0 86 L30 46 L52 66 L78 30 L114 86 Z" fill="rgba(6,7,12,0.45)"/><circle cx="86" cy="22" r="9" fill="rgba(255,255,255,0.7)"/></svg>`
            : ty === 1
              ? `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><circle cx="57" cy="43" r="20" fill="rgba(6,7,12,0.45)"/><path d="M51 33 L67 43 L51 53 Z" fill="#fff"/></svg>`
              : ty === 2
                ? `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><circle cx="57" cy="36" r="16" fill="rgba(6,7,12,0.4)"/><path d="M27 86 C 30 62, 44 56, 57 56 C 70 56, 84 62, 87 86 Z" fill="rgba(6,7,12,0.4)"/></svg>`
                : `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><rect x="14" y="18" width="70" height="9" rx="4" fill="rgba(6,7,12,0.5)"/><rect x="14" y="36" width="86" height="9" rx="4" fill="rgba(6,7,12,0.4)"/><rect x="14" y="54" width="54" height="9" rx="4" fill="rgba(6,7,12,0.4)"/></svg>`;
        return `<div class="${p}-cvh" style="background:${bg}">${art}</div>`;
      };
      const cards = Array.from(
        { length: n },
        (_, k) => `<div class="${p}-cvt" data-cc="${k}">${th(k)}
          <div class="${p}-cva" style="background:${["#ffc857", "#a78bff", "#22d3ee", "#ff8a96", "#3ddc84"][k % 5]}"></div>
          <div class="${p}-cvl" style="left:40px;top:110px;width:${(50 + rk() * 30).toFixed(0)}px"></div><div class="${p}-cvl" style="top:136px;width:${(70 + rk() * 36).toFixed(0)}px"></div></div>
        <div class="${p}-cvc" data-cs="${k}"></div>`,
      ).join("");
      const rollers = Array.from(
        { length: 16 },
        (_, k) =>
          `<circle cx="${100 + k * 116}" cy="612" r="11" fill="#0b0e18" stroke="#2a3046" stroke-width="3"/>`,
      ).join("");
      const lrollers = Array.from(
        { length: 5 },
        (_, k) =>
          `<circle cx="${1150 + k * 100}" cy="842" r="9" fill="#0b0e18" stroke="#3a3220" stroke-width="3"/>`,
      ).join("");
      const arch =
        "M766 600 V 310 Q 766 284 792 284 H 928 Q 954 284 954 310 V 600";
      return `<div style="position:relative;width:${Math.round(1920 * S)}px;height:${Math.round(650 * S)}px"><div class="${p}-cvw" style="transform:scale(${S})">
        <svg class="${p}-cvs" viewBox="0 220 1920 650">
          <defs><linearGradient id="${q}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity="0.32"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0.04"/></linearGradient>
            <filter id="${q}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
          <g data-rail><rect x="40" y="560" width="1840" height="36" rx="18" fill="#141826" stroke="#2a3046" stroke-width="2"/>
            <line data-dash x1="56" y1="578" x2="1864" y2="578" stroke="rgba(143,176,255,0.28)" stroke-width="4" stroke-dasharray="18 22"/>${rollers}
            <text x="60" y="656" font-family="JetBrains Mono" font-weight="500" font-size="22" letter-spacing="3" fill="#8a90a2" style="opacity:1;white-space:normal">${h.esc(e.beltLabel || "EVERY POST →")}</text></g>
          <g data-lane opacity="0">
            <path d="M1000 596 C 1060 600, 1080 800, 1150 818" fill="none" stroke="#3a3220" stroke-width="30" stroke-linecap="round"/>
            <path d="M1000 596 C 1060 600, 1080 800, 1150 818" fill="none" stroke="rgba(255,200,87,0.35)" stroke-width="3" stroke-dasharray="10 10"/>
            <rect x="1120" y="800" width="480" height="30" rx="15" fill="#1d1a14" stroke="#5a4a22" stroke-width="2"/>
            <line data-ldash x1="1134" y1="815" x2="1586" y2="815" stroke="rgba(255,200,87,0.35)" stroke-width="4" stroke-dasharray="16 20"/>${lrollers}</g>
          <g data-arch>
            <rect data-cur x="782" y="326" width="156" height="234" fill="url(#${q}g)"/>
            <rect data-sweep x="782" y="326" width="156" height="4" fill="#22d3ee" style="filter:drop-shadow(0 0 8px #22d3ee)"/>
            <path d="${arch}" fill="none" stroke="#22d3ee" stroke-width="26" stroke-opacity="0.18" filter="url(#${q}f)"/>
            <path d="${arch}" fill="none" stroke="#0e2a33" stroke-width="30" stroke-linejoin="round"/>
            <path d="${arch}" fill="none" stroke="#22d3ee" stroke-width="4" stroke-linejoin="round"/>
            ${[0, 1, 2, 3, 4].map((k) => `<circle cx="766" cy="${350 + k * 50}" r="4" fill="#22d3ee"/><circle cx="954" cy="${350 + k * 50}" r="4" fill="#22d3ee"/>`).join("")}</g>
          <g data-off opacity="0" transform="translate(1690 0)">
            <rect x="-110" y="790" width="230" height="16" rx="6" fill="#2a2418" stroke="#5a4a22" stroke-width="2"/>
            <rect x="-96" y="806" width="12" height="50" fill="#2a2418"/><rect x="84" y="806" width="12" height="50" fill="#2a2418"/>
            <path d="M-58 790 C -56 734, -34 714, 0 714 C 34 714, 56 734, 58 790 Z" fill="#ffc857" fill-opacity="0.9"/>
            <circle cx="0" cy="678" r="30" fill="#ffc857"/>
            <path d="M-34 678 A 34 34 0 0 1 34 678" fill="none" stroke="#151a26" stroke-width="6" stroke-linecap="round"/>
            <rect x="-41" y="668" width="13" height="23" rx="5" fill="#151a26"/><rect x="28" y="668" width="13" height="23" rx="5" fill="#151a26"/>
            <path d="M-35 686 Q -32 710, -10 708" fill="none" stroke="#151a26" stroke-width="4" stroke-linecap="round"/><circle cx="-8" cy="708" r="5" fill="#151a26"/>
            <g data-lens opacity="0"><circle cx="-88" cy="730" r="22" fill="rgba(255,200,87,0.15)" stroke="#ffc857" stroke-width="5"/><path d="M-72 746 L -58 760" stroke="#ffc857" stroke-width="7" stroke-linecap="round"/></g></g>
        </svg>
        <div class="${p}-cvp" data-ai style="left:860px;top:8px;transform:translateX(-50%);background:rgba(8,26,30,0.95);border:2px solid #22d3ee;color:#bff4fb;box-shadow:0 0 30px rgba(34,211,238,0.35)"><i style="background:#22d3ee;box-shadow:0 0 10px #22d3ee"></i>${h.esc(e.scannerLabel || "SCANNER = AI")}</div>
        <div class="${p}-cvp" data-hu style="left:1690px;top:366px;transform:translateX(-50%);background:rgba(36,26,6,0.95);border:2px solid #ffc857;color:#ffe2a0;box-shadow:0 0 30px rgba(255,200,87,0.3)"><i style="background:#ffc857;box-shadow:0 0 10px #ffc857"></i>${h.esc(e.officerLabel || "OFFICER = HUMAN")}</div>
        ${cards}</div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const n = e.n || 16,
        v = e.speed || 190,
        SP = 200,
        AX = 860,
        BY = 476 - 220,
        LY = 730 - 220;
      const run0 = c.tIn;
      const scanT = c.T(e.scan, run0 + 0.4),
        offT = c.T(e.officer, null),
        flagT = c.T(e.flag, null);
      const x0 = AX - v * (scanT + 0.35 - run0);
      const kf =
        flagT != null
          ? Math.max(1, Math.round(((flagT - 0.5 - run0) * v - 1000 + x0) / SP))
          : -1;
      const flagged = kf > 0 ? [kf, kf + 4, kf + 7] : [];
      const rail = $("[data-rail]"),
        dash = $("[data-dash]"),
        ldash = $("[data-ldash]"),
        lane = $("[data-lane]"),
        arch = $("[data-arch]"),
        cur = $("[data-cur]"),
        sweep = $("[data-sweep]"),
        ai = $("[data-ai]"),
        off = $("[data-off]"),
        hu = $("[data-hu]"),
        lensEl = $("[data-lens]");
      const cards = Array.from({ length: n }, (_, k) => ({
        el: $(`[data-cc="${k}"]`),
        ch: $(`[data-cs="${k}"]`),
        fl: flagged.includes(k),
      }));
      const cp = (x) => Math.min(1, Math.max(0, x));
      return (t) => {
        const run = Math.max(0, t - run0);
        const bl = c.tw(t, run0, run0 + 0.7, c.E.out3),
          ar = c.tw(t, scanT - 0.4, scanT + 0.1),
          of = offT != null ? c.tw(t, offT - 0.15, offT + 0.4) : 0;
        rail.setAttribute("opacity", bl.toFixed(3));
        rail.setAttribute(
          "transform",
          `translate(${((1 - bl) * -200).toFixed(1)} 0)`,
        );
        dash.setAttribute("stroke-dashoffset", (-(run * v) % 40).toFixed(1));
        ldash.setAttribute("stroke-dashoffset", (-(run * 120) % 36).toFixed(1));
        arch.setAttribute("opacity", ar.toFixed(3));
        arch.setAttribute(
          "transform",
          `translate(0 ${((1 - c.E.outBack(ar)) * 80).toFixed(1)})`,
        );
        sweep.setAttribute(
          "y",
          (326 + 228 * (0.5 - 0.5 * Math.cos(t * 3.4))).toFixed(1),
        );
        sweep.setAttribute("opacity", (ar * 0.9).toFixed(3));
        cur.setAttribute(
          "opacity",
          (ar * (0.7 + 0.3 * Math.sin(t * 5))).toFixed(3),
        );
        ai.style.opacity = cp(ar * 2).toFixed(3);
        ai.style.transform = `translateX(-50%) translateY(${((1 - ar) * -20).toFixed(1)}px)`;
        lane.setAttribute("opacity", of.toFixed(3));
        off.setAttribute("opacity", of.toFixed(3));
        off.setAttribute(
          "transform",
          `translate(${(1690 + (1 - c.E.out3(of)) * 120).toFixed(1)} 0)`,
        );
        hu.style.opacity = cp(of * 2).toFixed(3);
        hu.style.transform = `translateX(-50%) translateY(${((1 - of) * 20).toFixed(1)}px)`;
        let lens = 0;
        cards.forEach((cd, k) => {
          const x = x0 + v * run - k * SP,
            isF = cd.fl && of > 0.5;
          let cx = x,
            cy = BY,
            s = 1,
            op = bl * cp((x + 80) / 120) * (1 - cp((x - 1800) / 100));
          if (isF) {
            const pp = cp((x - 1000) / 180);
            cy = BY + (LY - BY) * c.E.io3(pp);
            s = 1 - 0.15 * pp;
            cx = Math.min(x, 1540);
            if (x > 1540) op *= 1 - cp((x - 1540) / 120);
            if (x > 1380) lens = Math.max(lens, 1 - Math.abs(x - 1560) / 220);
          }
          const inA = Math.max(0, 1 - Math.abs(x - AX) / 90) * ar;
          cd.el.style.opacity = op.toFixed(3);
          cd.el.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(${s.toFixed(3)})`;
          cd.el.style.borderColor =
            isF && x > 900
              ? "#ffc857"
              : inA > 0.05
                ? `rgba(34,211,238,${(0.3 + 0.7 * inA).toFixed(2)})`
                : "rgba(255,255,255,0.16)";
          cd.el.style.boxShadow = `0 16px 30px rgba(0,0,0,0.5), 0 0 ${(30 * inA + (isF && x > 900 ? 26 : 0)).toFixed(0)}px ${isF && x > 900 ? "rgba(255,200,87,0.5)" : "rgba(34,211,238,0.6)"}`;
          const txt = cd.fl
            ? (0.71 + (k % 3) * 0.06).toFixed(2) + " ⚑"
            : "0.0" + (1 + ((k * 7) % 8)) + " ✓";
          if (cd.ch.textContent !== txt) {
            cd.ch.textContent = txt;
            cd.ch.setAttribute("data-fl", cd.fl ? "1" : "0");
          }
          const ca = c.tw(x, AX + 10, AX + 60, c.E.outBack) * ar;
          cd.ch.style.opacity = (cp(ca * 2) * op).toFixed(3);
          cd.ch.style.transform = `translate(${cx.toFixed(1)}px, ${(cy - 80 * s - 32).toFixed(1)}px) scale(${(0.7 + 0.3 * Math.max(0, ca)).toFixed(3)})`;
        });
        lensEl.setAttribute("opacity", (of * lens).toFixed(3));
      };
    },
  };

  // ---------- the balance: a see-saw with two hanging cards that tips one way, then the other, then hunts for level ----------
  X.balance = {
    css: (p) => `
      .${p}-blw { position: relative; width: 1240px; height: 420px; }
      .${p}-bls { position: absolute; left: 0; top: 0; width: 1240px; height: 420px; overflow: visible; }
      .${p}-blp { position: absolute; left: 0; top: 0; width: 440px; height: 130px; border-radius: 22px; background: linear-gradient(180deg, rgba(20,24,38,0.98), rgba(10,12,22,0.98)); border: 2px solid rgba(255,255,255,0.2); display: flex; align-items: center; gap: 18px; padding: 0 20px; box-sizing: border-box; opacity: 0; }
      .${p}-blt { font-family: "Bebas Neue", sans-serif; font-size: 60px; line-height: 0.9; color: #fff; white-space: nowrap; padding-top: 6px; }
      .${p}-bli { font-family: "DM Sans", sans-serif; font-size: 26px; color: #c9ccd8; white-space: nowrap; margin-top: 4px; }
      .${p}-blm { width: 84px; height: 96px; flex: none; overflow: visible; }`,
    markup: (e, p, h) => {
      const L = e.left || { title: "TOO STRICT", sub: "real work looks fake" },
        R = e.right || { title: "TOO LOOSE", sub: "fakes look real" };
      const thumbs = [
        `<rect x="2" y="2" width="80" height="92" rx="10" fill="#1d2a3a" stroke="#3ddc84" stroke-width="2"/><path d="M8 80 L32 50 L48 64 L62 52 L78 80 Z" fill="#4f8cff" opacity="0.7"/><circle cx="60" cy="28" r="9" fill="#ffc857"/><rect x="6" y="6" width="44" height="24" rx="8" fill="#ff4d5e"/><text x="28" y="24" text-anchor="middle" font-family="JetBrains Mono" font-size="15" font-weight="700" fill="#fff" style="opacity:1;white-space:normal">AI?</text>`,
        `<rect x="2" y="2" width="80" height="92" rx="10" fill="#140d2c" stroke="#ff4d5e" stroke-width="2"/><circle cx="42" cy="38" r="15" fill="#5b4bd0"/><path d="M14 94 C 16 66, 28 58, 42 58 C 56 58, 68 66, 70 94 Z" fill="#5b4bd0"/><path d="M40 30 H52 M30 46 H46" stroke="#22d3ee" stroke-width="2" opacity="0.8"/><circle cx="66" cy="18" r="13" fill="#3ddc84"/><path d="M60 18 L65 23 L73 13" fill="none" stroke="#06070c" stroke-width="3" stroke-linecap="round"/>`,
      ];
      const pan = (s, k) =>
        `<div class="${p}-blp" data-pan="${k}"><svg class="${p}-blm" viewBox="0 0 84 96">${thumbs[k]}</svg><div><div class="${p}-blt">${h.esc(s.title)}</div><div class="${p}-bli">${h.esc(s.sub || "")}</div></div></div>`;
      return `<div class="${p}-blw"><svg class="${p}-bls" viewBox="340 400 1240 420">
        <path d="M900 790 L1020 790 L990 760 L930 760 Z" fill="#1a2034" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
        <rect x="954" y="430" width="12" height="332" fill="#262c40" stroke="rgba(255,255,255,0.25)" stroke-width="2"/>
        <g data-beam><rect x="560" y="424" width="800" height="12" rx="6" fill="#ffc857"/><circle cx="560" cy="430" r="10" fill="#ffc857"/><circle cx="1360" cy="430" r="10" fill="#ffc857"/></g>
        <circle cx="960" cy="430" r="18" fill="#0e1330" stroke="#ffc857" stroke-width="4"/>
        <path data-chl d="" stroke="rgba(255,200,87,0.6)" stroke-width="2" fill="none"/><path data-chr d="" stroke="rgba(255,200,87,0.6)" stroke-width="2" fill="none"/></svg>
        ${pan(L, 0)}${pan(R, 1)}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const beam = $("[data-beam]"),
        pans = [$('[data-pan="0"]'), $('[data-pan="1"]')],
        ch = [$("[data-chl]"), $("[data-chr]")];
      const lA = c.T(e.left && e.left.at, c.tIn + 0.8),
        rA = c.T(e.right && e.right.at, lA + 1.5),
        lvl = c.T(e.level, rA + 1.8),
        hotL = c.T(e.leftHot, null),
        hotR = c.T(e.rightHot, null);
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      return (t) => {
        const tilt =
          9 * c.tw(t, lA - 0.1, lA + 0.5, c.E.outBack) -
          18 * c.tw(t, rA - 0.1, rA + 0.5, c.E.outBack) +
          9 * c.tw(t, lvl, lvl + 1, c.E.io3);
        const ang = tilt + 1.2 * Math.sin(t * 2.2) * c.tw(t, lvl, lvl + 1);
        beam.setAttribute("transform", `rotate(${(-ang).toFixed(2)} 960 430)`);
        const rad = (ang * Math.PI) / 180;
        [-1, 1].forEach((s, k) => {
          const ex = 960 + s * 400 * Math.cos(rad),
            ey = 430 - s * 400 * Math.sin(rad);
          ch[k].setAttribute(
            "d",
            `M${ex.toFixed(1)} ${ey.toFixed(1)} L${(ex - 180).toFixed(1)} ${(ey + 120).toFixed(1)} M${ex.toFixed(1)} ${ey.toFixed(1)} L${(ex + 180).toFixed(1)} ${(ey + 120).toFixed(1)}`,
          );
          const t0 = k ? rA : lA,
            a = c.tw(t, t0 - 0.2, t0 + 0.2, c.E.outBack),
            el = pans[k];
          el.style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
          el.style.transform = `translate(${(ex - 220 - 340).toFixed(1)}px, ${(ey + 120 - 400).toFixed(1)}px) scale(${(0.8 + 0.2 * Math.min(1, Math.max(0, a))).toFixed(3)})`;
          const hotT = k ? hotR : hotL,
            hot = hotT != null ? pop(t, hotT, 1.2) : 0,
            rgb = k ? "255,77,94" : "61,220,132";
          el.style.borderColor = `rgba(${rgb},${(0.3 + 0.6 * hot).toFixed(2)})`;
          el.style.boxShadow = `0 20px 50px rgba(0,0,0,0.5), 0 0 ${(50 * hot).toFixed(0)}px rgba(${rgb},0.5)`;
        });
      };
    },
  };

  // ---------- a magnifier that glides over something, circling flaws with callout labels ----------
  X.magnifier = {
    absolute: true,
    markup: (e, p, h) => {
      const r = e.r || 150,
        col = h.color(e.color, "#22d3ee"),
        fc = h.color(e.calloutColor, "#ffc857");
      const calls = (e.callouts || [])
        .map((k, i) => {
          const w = Math.max(90, k.text.length * 15 + 30),
            // `lx`, `ly`: the label plate's top-left in frame pixels (otherwise beside the spot)
            dx = k.lx != null ? k.lx - k.x : k.side === "right" ? 90 : -90 - w,
            dy = k.ly != null ? k.ly - k.y : -72,
            lx = dx > 0 ? 30 : -30;
          return `<g data-mc="${i}" opacity="0" transform="translate(${k.x} ${k.y})"><circle r="22" fill="none" stroke="${fc}" stroke-width="4" stroke-dasharray="6 5"/>
          <path d="M${lx} -10 L ${dx + (dx > 0 ? 0 : w)} ${dy + 20}" stroke="${fc}" stroke-width="3"/>
          <rect x="${dx}" y="${dy}" width="${w}" height="40" rx="10" fill="#2a2008" stroke="${fc}" stroke-width="2"/>
          <text x="${dx + w / 2}" y="${dy + 28}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="${fc}" style="opacity:1;white-space:normal">${h.esc(k.text)}</text></g>`;
        })
        .join("");
      return `<svg width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;overflow:visible;pointer-events:none" data-layout-allow-overlap data-layout-allow-overflow>${calls}
        <g data-ml opacity="0"><circle r="${r}" fill="${col}" fill-opacity="0.06" stroke="${col}" stroke-width="6"/><circle r="${r + 14}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="6 10" opacity="0.6"/><path d="M${r * 0.71} ${r * 0.71} L ${r * 1.17} ${r * 1.17}" stroke="${col}" stroke-width="18" stroke-linecap="round"/></g></svg>`;
    },
    setup: (node, e, c) => {
      const lens = node.querySelector("[data-ml]");
      const marks = Array.from(node.querySelectorAll("[data-mc]"));
      const from = e.from || [960, 540],
        to = e.to || from;
      const a0 = c.T(e.at, c.tIn),
        a1 = c.T(e.until, a0 + 2);
      const calls = (e.callouts || []).map((k) => ({
        at: c.T(k.at, a1),
        out: k.out != null ? c.T(k.out, null) : null,
      }));
      return (t) => {
        const lp = c.tw(t, a0, a1, c.E.io3);
        const lx =
            from[0] +
            (to[0] - from[0]) * lp +
            Math.sin(t * 1.7) * 14 * (1 - lp * 0.6),
          ly = from[1] + (to[1] - from[1]) * lp + Math.cos(t * 1.3) * 10;
        lens.setAttribute("opacity", c.tw(t, a0, a0 + 0.4).toFixed(3));
        lens.setAttribute(
          "transform",
          `translate(${lx.toFixed(1)} ${ly.toFixed(1)})`,
        );
        marks.forEach((m, i) => {
          const k = calls[i],
            pp = c.tw(t, k.at - 0.1, k.at + 0.25, c.E.outBack),
            x = k.out != null ? c.tw(t, k.out - 0.3, k.out) : 0;
          m.setAttribute(
            "opacity",
            (Math.min(1, Math.max(0, pp) * 2) * (1 - x)).toFixed(3),
          );
        });
      };
    },
  };

  // ---------- the series agent: the bot inside a LOOK, DECIDE, DO, CHECK loop ring with a comet, a name tag and a job line ----------
  const AGT_KIND = [
    { k: "TRIAGE", c: "#ffc857", lt: "#ffe2a0", job: "support tickets" },
    { k: "OPS", c: "#22d3ee", lt: "#bff4ff", job: "servers + alerts" },
    { k: "COST", c: "#3ddc84", lt: "#c9f7dc", job: "the cloud bill" },
  ];
  const agtPt = (a, R) => [
    R * Math.sin((a * Math.PI) / 180),
    -R * Math.cos((a * Math.PI) / 180),
  ];
  const agtLoop = (R, c, sw) => {
    let s = `<circle r="${R}" fill="none" stroke="${c}" stroke-opacity="0.13" stroke-width="${sw}"/>`;
    for (let k = 0; k < 4; k++) {
      const a0 = k * 90 + 8,
        a1 = k * 90 + 78,
        p0 = agtPt(a0, R),
        p1 = agtPt(a1, R),
        rad = (a1 * Math.PI) / 180;
      const tx = Math.cos(rad),
        ty = Math.sin(rad),
        nx = Math.sin(rad),
        ny = -Math.cos(rad),
        hs = sw * 1.6;
      s += `<path data-as="${k}" d="M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} A ${R} ${R} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" opacity="0.28"/>`;
      s += `<path data-ah="${k}" d="M${(p1[0] + tx * hs * 1.3).toFixed(1)} ${(p1[1] + ty * hs * 1.3).toFixed(1)} L${(p1[0] + nx * hs).toFixed(1)} ${(p1[1] + ny * hs).toFixed(1)} L${(p1[0] - nx * hs).toFixed(1)} ${(p1[1] - ny * hs).toFixed(1)} Z" fill="${c}" opacity="0.28"/>`;
    }
    return (
      s +
      `<circle data-acm r="${(sw * 1.25).toFixed(1)}" fill="#fff" opacity="0" style="filter:drop-shadow(0 0 8px ${c})"/>`
    );
  };
  X.agent = {
    enter: "pop",
    css: (p) => `
      .${p}-agw { position: relative; }
      .${p}-agb { position: absolute; left: 0; top: 0; width: 240px; height: 340px; transform-origin: 0 0; }
      .${p}-agr { position: absolute; left: 0; top: 0; width: 240px; height: 240px; overflow: visible; }
      .${p}-agt { position: absolute; left: 50px; top: 46px; width: 140px; height: 140px; }
      .${p}-agt > div { position: absolute; left: 0; top: 0; width: 140px; height: 140px; }
      .${p}-agg { position: absolute; left: 20px; top: 252px; width: 200px; height: 52px; border-radius: 26px; background: rgba(8,10,20,0.94); border: 2px solid; display: flex; align-items: center; justify-content: center; gap: 10px; font-family: "Bebas Neue", sans-serif; font-size: 36px; letter-spacing: 0.06em; padding-top: 5px; box-sizing: border-box; white-space: nowrap; }
      .${p}-agg i { width: 12px; height: 12px; border-radius: 50%; display: block; flex: none; margin-top: -5px; }
      .${p}-agj { position: absolute; left: -40px; top: 314px; width: 320px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const A = AGT_KIND[e.agent || 0] || AGT_KIND[0];
      const col = e.color ? h.color(e.color, A.c) : A.c,
        lt = e.color ? col : A.lt;
      const S = e.scale || 1;
      const bot = (c2, mood) =>
        window.KIT ? window.KIT.bot({ c: c2, s: 140, mood }) : "";
      const tag = e.tag != null ? e.tag : A.k,
        job = e.job != null ? e.job : A.job;
      return `<div class="${p}-agw" style="width:${Math.round(240 * S)}px;height:${Math.round(340 * S)}px"><div class="${p}-agb" data-ag style="transform:scale(${S})">
        <svg class="${p}-agr" viewBox="-120 -120 240 240" style="left:0;top:0"><g transform="translate(0 0)"><circle data-ahl r="96" fill="${col}" opacity="0.1" style="filter:blur(14px)"/>${agtLoop(104, col, 7)}</g></svg>
        <div class="${p}-agt"><div data-ab0>${bot(col, e.mood || "happy")}</div><div data-ab1 style="opacity:0">${bot("#ff4d5e", "wow")}</div></div>
        <div class="${p}-agg" data-atag style="border-color:${col};color:${lt};box-shadow:0 0 22px ${col}55"><i style="background:${col};box-shadow:0 0 10px ${col}"></i>${h.esc(tag)}</div>
        <div class="${p}-agj" data-ajob data-layout-allow-overflow style="color:${lt}">${h.esc(job)}</div></div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const A = AGT_KIND[e.agent || 0] || AGT_KIND[0];
      const col = e.color ? e.color : A.c;
      const body = $("[data-ag]"),
        b0 = $("[data-ab0]"),
        b1 = $("[data-ab1]"),
        hl = $("[data-ahl]"),
        tag = $("[data-atag]"),
        job = $("[data-ajob]"),
        cm = $("[data-acm]");
      const segs = [0, 1, 2, 3].map((k) => [
        $(`[data-as="${k}"]`),
        $(`[data-ah="${k}"]`),
      ]);
      const loopAt = e.loop != null ? c.T(e.loop, null) : null,
        speed = e.speed || 0.9,
        alarmAt = e.alarm != null ? c.T(e.alarm, null) : null,
        dimAt = e.dim != null ? c.T(e.dim, null) : null,
        tagAt = e.tagAt != null ? c.T(e.tagAt, null) : null,
        jobAt = e.jobAt != null ? c.T(e.jobAt, null) : null;
      const idx = e.agent || 0;
      const R = 104;
      return (t) => {
        const al = alarmAt != null ? c.tw(t, alarmAt, alarmAt + 0.3) : 0,
          dm = dimAt != null ? 0.55 * c.tw(t, dimAt, dimAt + 0.4) : 0;
        const bob = Math.sin(t * 2.4 + idx * 1.7) * 4;
        body.style.filter =
          dm > 0.01
            ? `grayscale(${(0.8 * dm).toFixed(2)}) brightness(${(1 - 0.55 * dm).toFixed(2)})`
            : "none";
        const fl = al > 0 ? al * (0.75 + 0.25 * Math.sin(t * 14)) : 0;
        b0.style.transform =
          b1.style.transform = `translateY(${bob.toFixed(1)}px)`;
        b1.style.opacity = fl.toFixed(3);
        b0.style.opacity = (1 - 0.85 * fl).toFixed(3);
        b1.style.filter = `drop-shadow(0 0 ${(18 * fl).toFixed(0)}px rgba(255,77,94,0.9))`;
        const ph = loopAt != null && t >= loopAt ? (t - loopAt) * speed : -1;
        const cur = ph < 0 ? -1 : Math.floor(ph) % 4;
        const lc = al > 0.5 ? "#ff4d5e" : col;
        segs.forEach(([s0, h0], k) => {
          const lit = k === cur ? 1 : ph >= 0 ? 0.42 : 0.28;
          s0.setAttribute("opacity", lit.toFixed(3));
          h0.setAttribute("opacity", lit.toFixed(3));
          s0.setAttribute("stroke", lc);
          h0.setAttribute("fill", lc);
        });
        if (ph < 0) cm.setAttribute("opacity", 0);
        else {
          const a = ((ph % 4) * 90 * Math.PI) / 180;
          cm.setAttribute("cx", (R * Math.sin(a)).toFixed(1));
          cm.setAttribute("cy", (-R * Math.cos(a)).toFixed(1));
          cm.setAttribute("opacity", "1");
        }
        hl.setAttribute(
          "opacity",
          ((0.1 + 0.3 * al) * (0.85 + 0.15 * Math.sin(t * 3 + idx))).toFixed(3),
        );
        hl.setAttribute("fill", lc);
        tag.style.opacity = (
          tagAt != null ? c.tw(t, tagAt, tagAt + 0.3) : 1
        ).toFixed(3);
        job.style.opacity = (
          jobAt != null ? c.tw(t, jobAt, jobAt + 0.3) : 1
        ).toFixed(3);
        tag.style.borderColor = lc;
      };
    },
  };

  // ---------- two regions: MAIN (live, 6 racks) and STANDBY (a pilot light, 2 racks) with a copy line and a failover arrow ----------
  // A beat track: a number (held) or keyframes [{ at, to, dur }] that ease from the field's start value.
  const trackAt = (c, spec, init) => {
    if (spec == null) return () => init;
    if (typeof spec === "number") return () => spec;
    const ks = spec.map((k) => ({
      at: c.T(k.at, 0),
      to: k.to != null ? k.to : 1,
      dur: k.dur || 0.5,
    }));
    return (t) => {
      let v = init;
      ks.forEach((k) => {
        v += (k.to - v) * c.tw(t, k.at, k.at + k.dur, c.E.io3);
      });
      return v;
    };
  };
  X.regions = {
    css: (p) => `
      .${p}-rgnw { position: relative; width: 1520px; height: 440px; transform-origin: 0 0; }
      .${p}-rgnt { position: absolute; top: 0; width: 600px; height: 440px; border-radius: 28px; overflow: hidden; background: linear-gradient(180deg, rgba(16,22,42,0.97), rgba(8,11,22,0.97)); border: 2px solid rgba(79,140,255,0.55); box-shadow: 0 40px 100px rgba(0,0,0,0.6); }
      .${p}-rgnh { position: absolute; left: 26px; right: 22px; top: 20px; height: 58px; display: flex; align-items: center; gap: 14px; }
      .${p}-rgnh b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 58px; line-height: 0.9; padding-top: 6px; color: #fff; white-space: nowrap; }
      .${p}-rgnh i { width: 14px; height: 14px; border-radius: 50%; display: block; flex: none; }
      .${p}-rgnh em { margin-left: auto; height: 40px; padding: 0 14px; border-radius: 20px; display: flex; align-items: center; font-style: normal; font-size: 22px; white-space: nowrap; font-family: "JetBrains Mono", monospace; }
      .${p}-rgnm { position: absolute; left: 0; top: 84px; width: 600px; height: 210px; overflow: visible; }
      .${p}-rgnk { position: absolute; left: 0; top: 300px; width: 600px; height: 120px; overflow: visible; }
      .${p}-rgne { position: absolute; left: 24px; top: 300px; width: 552px; height: 116px; border-radius: 16px; border: 3px dashed #ff4d5e; background: rgba(60,8,16,0.55); display: flex; align-items: center; justify-content: center; font-family: "JetBrains Mono", monospace; font-size: 30px; color: #ffd0d5; white-space: nowrap; opacity: 0; }
      .${p}-rgnd { position: absolute; inset: 0; background: #04050a; opacity: 0; }
      .${p}-rgna { position: absolute; top: 0; left: 0; width: 600px; height: 440px; border-radius: 30px; border: 3px solid #ff4d5e; box-shadow: 0 0 26px rgba(255,77,94,0.6); opacity: 0; }
      .${p}-rgnl { position: absolute; left: 600px; top: 0; width: 360px; height: 440px; overflow: visible; }`,
    markup: (e, p, h) => {
      const rr = window.KIT.rng(1311);
      const LAND = (() => {
        let d = "";
        for (let y = 14; y < 200; y += 15)
          for (let x = 14; x < 590; x += 15) {
            const u = x / 90,
              v = y / 60;
            const f =
              Math.sin(u * 2 + 1.3) * Math.cos(v * 1.7) +
              0.6 * Math.sin(u * 3.1 - v * 2.1 + 0.5) +
              0.4 * Math.cos(u * 4.3 + v * 3.4);
            if (f > 0.15) d += `M${x - 2.2} ${y - 2.2}h4.4v4.4h-4.4z`;
          }
        return d;
      })();
      const clus = (cx, cy) =>
        Array.from({ length: 16 }, () => {
          const x = cx + (rr() - 0.5) * 90,
            y = cy + (rr() - 0.5) * 60,
            s = 5 + rr() * 4;
          return `M${x.toFixed(1)} ${y.toFixed(1)}h${s.toFixed(1)}v${s.toFixed(1)}h-${s.toFixed(1)}z`;
        }).join("");
      const rack = (
        x,
        id,
        c,
      ) => `<g data-g="${id}" transform="translate(${x} 10)"><rect width="72" height="98" rx="8" fill="#0b1020" stroke="${c}" stroke-width="2.5"/>
        ${[0, 1, 2, 3].map((k) => `<rect x="10" y="${12 + k * 21}" width="52" height="13" rx="3" fill="${c}" fill-opacity="0.16"/><circle data-g="${id}-l${k}" cx="54" cy="${18.5 + k * 21}" r="3.2" fill="${c}"/>`).join("")}</g>`;
      const tile = (
        side,
        x,
        c,
        ttl,
        chip,
        extra,
      ) => `<div class="${p}-rgnt" data-g="${side}" style="left:${x}px;border-color:${c}99">
        <div class="${p}-rgnh">${extra}<b>${h.esc(ttl)}</b><em style="background:rgba(8,12,26,0.9);border:1.5px solid ${c}aa;color:#e6f0ff">${h.esc(chip)}</em></div>
        <svg class="${p}-rgnm" viewBox="0 0 600 210"><path d="${LAND}" fill="${side === "m" ? "rgba(120,175,255,0.5)" : "rgba(120,220,180,0.42)"}"/><path data-g="${side}red" d="${LAND}" fill="#ff6b78" opacity="0"/>
          <circle data-g="${side}cg" cx="300" cy="104" r="70" fill="${side === "m" ? "rgba(255,200,87,0.3)" : "rgba(61,220,132,0.3)"}" style="filter:blur(14px)"/>
          <path data-g="${side}cl" d="${clus(300, 104)}" fill="${side === "m" ? "#ffd27a" : "#5ff0a0"}"/></svg>
        <svg class="${p}-rgnk" viewBox="0 0 600 120">${
          side === "m"
            ? [0, 1, 2, 3, 4, 5]
                .map((k) => rack(36 + k * 90, `mr${k}`, "#4f8cff"))
                .join("")
            : [0, 1, 2, 3, 4, 5]
                .map(
                  (k) =>
                    `<rect x="${36 + k * 90}" y="10" width="72" height="98" rx="8" fill="none" stroke="rgba(61,220,132,0.22)" stroke-width="2" stroke-dasharray="6 6"/>`,
                )
                .join("") +
              [0, 1]
                .map((k) => rack(216 + k * 90, `sr${k}`, "#3ddc84"))
                .join("")
        }</svg>
        ${side === "s" ? `<div class="${p}-rgne" data-g="emp">${h.esc(e.emptyText || "STANDBY: 0 SERVERS")}</div>` : ""}
        <div class="${p}-rgnd" data-g="${side}dim"></div></div>`;
      const flame = `<svg width="40" height="48" viewBox="-20 -26 40 48" style="flex:none;overflow:visible"><g data-g="fl"><path d="M0 -22 C 10 -10, 14 -2, 12 6 C 10 15, 4 19, 0 19 C -4 19, -10 15, -12 6 C -14 -2, -6 -8, 0 -22 Z" fill="#3ddc84"/><path d="M0 -6 C 5 0, 6 5, 5 9 C 4 13, 2 15, 0 15 C -2 15, -4 13, -5 9 C -6 5, -3 1, 0 -6 Z" fill="#ffe08a"/></g>
        <path data-g="smk" d="M0 16 C -6 8, 6 2, 0 -6 C -6 -14, 4 -18, 0 -26" fill="none" stroke="#8a90a2" stroke-width="3" stroke-linecap="round" opacity="0"/></svg>`;
      const S = e.scale || 1;
      return `<div style="position:relative;width:${Math.round(1520 * S)}px;height:${Math.round(440 * S)}px"><div class="${p}-rgnw" style="transform:scale(${S})">
        <div class="${p}-rgna" data-g="ar0"></div><div class="${p}-rgna" data-g="ar1"></div>
        ${tile("m", 0, "#4f8cff", e.mainTitle || "MAIN", e.mainChip || "region 1 · live", `<i data-g="md" style="background:#4f8cff;box-shadow:0 0 12px #4f8cff"></i>`)}
        ${tile("s", 920, "#3ddc84", e.standbyTitle || "STANDBY", e.standbyChip || "dr-standby", flame)}
        <svg class="${p}-rgnl" viewBox="0 0 360 440">
          <text x="160" y="128" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#9beeff" data-g="syt" opacity="0" style="opacity:0;white-space:normal">${h.esc(e.copyText || "COPY")}</text>
          <path data-g="sy" d="M0 150 L320 150" fill="none" stroke="#22d3ee" stroke-width="3" stroke-dasharray="10 9" opacity="0" style="filter:drop-shadow(0 0 6px rgba(34,211,238,0.8))"/>
          <circle data-g="pk0" r="6" fill="#e9fdff" opacity="0"/><circle data-g="pk1" r="6" fill="#e9fdff" opacity="0"/>
          <text x="160" y="228" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#ffd0d5" data-g="fot" opacity="0" style="opacity:0;white-space:normal">${h.esc(e.failoverText || "FAILOVER")}</text>
          <path data-g="fo" pathLength="1" d="M0 250 C 120 250, 230 262, 360 356" fill="none" stroke="#ff4d5e" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 1" style="filter:drop-shadow(0 0 12px rgba(255,77,94,0.8))"/>
          <path data-g="foh" d="M0 -16 L26 0 L0 16 Z" fill="#ff4d5e" opacity="0"/></svg></div></div>`;
    },
    setup: (node, e, c) => {
      const q = (x) => node.querySelector(`[data-g="${x}"]`);
      const clamp = (v) => Math.min(1, Math.max(0, v));
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const trk = {
        alarm: trackAt(c, e.alarm, 0),
        mainDark: trackAt(c, e.mainDark, 0),
        sbDim: trackAt(c, e.sbDim, 0),
        sync: trackAt(c, e.sync, 0),
        fail: trackAt(c, e.fail, 0),
        servers: trackAt(c, e.servers, 1),
        flame: trackAt(c, e.flame, 1),
        empty: trackAt(c, e.empty, 0),
        glow: trackAt(c, e.glow, 0),
      };
      const hitAt = e.hit != null ? c.T(e.hit, null) : null;
      return (t) => {
        const al = clamp(trk.alarm(t)),
          md = clamp(trk.mainDark(t));
        const mainIn = c.tw(t, c.tIn, c.tIn + 0.6, c.E.outExpo),
          sbIn = c.tw(t, c.tIn + 0.2, c.tIn + 0.8, c.E.outExpo);
        [
          ["m", mainIn, -1],
          ["s", sbIn, 1],
        ].forEach(([k, a, d]) => {
          const el = q(k);
          el.style.opacity = clamp(a * 1.6).toFixed(3);
          el.style.transform = `translateX(${((1 - a) * 70 * d).toFixed(1)}px) scale(${(0.94 + 0.06 * a).toFixed(4)})`;
        });
        const fl = al * (0.7 + 0.3 * Math.sin(t * 11));
        q("mred").setAttribute("opacity", (0.85 * fl).toFixed(3));
        q("m").style.borderColor =
          al > 0.02
            ? `rgba(255,77,94,${(0.5 + 0.5 * fl).toFixed(2)})`
            : "rgba(79,140,255,0.6)";
        q("m").style.boxShadow =
          `0 40px 100px rgba(0,0,0,0.6), 0 0 ${(70 * fl).toFixed(0)}px rgba(255,77,94,${(0.5 * fl).toFixed(2)})`;
        q("md").style.background = al > 0.3 ? "#ff4d5e" : "#4f8cff";
        q("md").style.boxShadow =
          `0 0 12px ${al > 0.3 ? "#ff4d5e" : "#4f8cff"}`;
        q("mcl").setAttribute("fill", al > 0.3 ? "#ff8a96" : "#ffd27a");
        q("mcg").setAttribute(
          "fill",
          al > 0.3
            ? `rgba(255,77,94,${(0.25 + 0.2 * fl).toFixed(2)})`
            : "rgba(255,200,87,0.3)",
        );
        for (let k = 0; k < 2; k++) {
          const ph = (t * 0.9 + k * 0.5) % 1,
            el = q("ar" + k);
          el.style.opacity = (al * (1 - ph) * 0.9).toFixed(3);
          el.style.transform = `scale(${(1 + 0.16 * ph).toFixed(4)})`;
        }
        for (let k = 0; k < 6; k++)
          for (let j = 0; j < 4; j++) {
            const on =
              al > 0.3
                ? Math.sin(t * 23 + k * 3 + j * 5) > 0.2
                  ? 1
                  : 0.15
                : 0.55 + 0.45 * Math.sin(t * (3 + j) + k * 2);
            const l = q(`mr${k}-l${j}`);
            l.setAttribute("opacity", on.toFixed(2));
            l.setAttribute("fill", al > 0.3 ? "#ff4d5e" : "#7fb0ff");
          }
        q("mdim").style.opacity = (0.82 * md).toFixed(3);
        const sv = clamp(trk.servers(t)),
          gl = clamp(trk.glow(t));
        for (let k = 0; k < 2; k++) {
          q("sr" + k).setAttribute("opacity", sv.toFixed(3));
          for (let j = 0; j < 4; j++)
            q(`sr${k}-l${j}`).setAttribute(
              "opacity",
              (0.5 + 0.5 * Math.sin(t * (2 + j) + k * 3)).toFixed(2),
            );
        }
        q("sdim").style.opacity = (0.72 * clamp(trk.sbDim(t))).toFixed(3);
        q("s").style.boxShadow =
          `0 40px 100px rgba(0,0,0,0.6), 0 0 ${(60 * gl).toFixed(0)}px rgba(61,220,132,${(0.4 * gl).toFixed(2)})`;
        q("scg").setAttribute(
          "opacity",
          (0.4 + 0.6 * sv * (0.85 + 0.15 * Math.sin(t * 3)) + 0.4 * gl).toFixed(
            3,
          ),
        );
        const fm = clamp(trk.flame(t)),
          fk = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.1);
        q("fl").setAttribute(
          "transform",
          `scale(${(Math.max(0.01, fm) * fk).toFixed(3)} ${(Math.max(0.01, fm) * (2 - fk)).toFixed(3)})`,
        );
        q("fl").setAttribute("opacity", Math.min(1, fm * 3).toFixed(3));
        q("smk").setAttribute(
          "opacity",
          (fm < 0.5
            ? 0.8 * (1 - fm * 2) * (0.6 + 0.4 * Math.sin(t * 2))
            : 0
          ).toFixed(3),
        );
        const em = clamp(trk.empty(t));
        q("emp").style.opacity = em.toFixed(3);
        q("emp").style.transform =
          `scale(${(1 + 0.05 * (hitAt != null ? pop(t, hitAt, 6) : 0)).toFixed(4)})`;
        q("emp").style.borderColor =
          `rgba(255,77,94,${(0.6 + 0.4 * Math.sin(t * 8)).toFixed(2)})`;
        q("s").style.borderColor =
          em > 0.02
            ? `rgba(255,77,94,${(0.45 + 0.4 * em).toFixed(2)})`
            : "rgba(61,220,132,0.6)";
        const sy = clamp(trk.sync(t));
        q("sy").setAttribute("opacity", sy.toFixed(3));
        q("syt").style.opacity = sy.toFixed(3);
        q("sy").style.strokeDashoffset = (-t * 60).toFixed(1);
        ["pk0", "pk1"].forEach((id, k) => {
          const u = (t * 0.7 + k * 0.5) % 1;
          q(id).setAttribute("cx", (320 * u).toFixed(1));
          q(id).setAttribute("cy", "150");
          q(id).setAttribute(
            "opacity",
            (sy > 0.98 ? Math.sin(u * Math.PI) : 0).toFixed(3),
          );
        });
        const fo = clamp(trk.fail(t));
        q("fo").setAttribute("stroke-dasharray", `${fo.toFixed(3)} 1`);
        q("fot").style.opacity = Math.min(1, fo * 4).toFixed(3);
        const BZ = (u) => {
          const v = 1 - u;
          return {
            x: 3 * v * v * u * 120 + 3 * v * u * u * 230 + u * u * u * 360,
            y:
              v * v * v * 250 +
              3 * v * v * u * 250 +
              3 * v * u * u * 262 +
              u * u * u * 356,
          };
        };
        const pp = BZ(Math.max(0.001, fo)),
          p2 = BZ(Math.max(0, fo - 0.02)),
          ang = (Math.atan2(pp.y - p2.y, pp.x - p2.x) * 180) / Math.PI;
        q("foh").setAttribute("opacity", fo > 0.01 ? "1" : "0");
        q("foh").setAttribute(
          "transform",
          `translate(${pp.x.toFixed(1)} ${pp.y.toFixed(1)}) rotate(${ang.toFixed(1)})`,
        );
      };
    },
  };

  // ---------- the logbook: rows of time, agent, action and reason that write in one by one and scroll ----------
  const LGB_AG = { TRIAGE: "#ffc857", OPS: "#22d3ee", COST: "#3ddc84" };
  X.logbook = {
    css: (p) => `
      .${p}-lgbw { position: relative; border-radius: 26px; background: linear-gradient(180deg, rgba(18,22,34,0.97), rgba(9,11,19,0.97)); border: 2px solid rgba(255,255,255,0.12); box-shadow: 0 30px 80px rgba(0,0,0,0.55); overflow: hidden; box-sizing: border-box; }
      .${p}-lgbh { position: absolute; left: 0; top: 0; right: 0; height: 84px; background: rgba(255,255,255,0.035); border-bottom: 1.5px solid rgba(255,255,255,0.1); }
      .${p}-lgbt { position: absolute; left: 32px; top: 24px; font-family: "JetBrains Mono", monospace; font-size: 26px; color: #f2f3f7; white-space: nowrap; line-height: 36px; display: flex; align-items: center; gap: 14px; }
      .${p}-lgbt i { width: 14px; height: 14px; border-radius: 50%; background: #ff4d5e; display: block; box-shadow: 0 0 10px #ff4d5e; }
      .${p}-lgbc { position: absolute; right: 32px; top: 28px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #8a90a2; white-space: nowrap; line-height: 30px; }
      .${p}-lgbv { position: absolute; left: 0; top: 96px; right: 0; overflow: hidden; }
      .${p}-lgbl { position: absolute; left: 0; top: 0; right: 0; }
      .${p}-lgbr { position: absolute; left: 18px; right: 18px; height: 58px; border-radius: 12px; font-family: "JetBrains Mono", monospace; font-size: 22px; line-height: 58px; padding-left: 18px; white-space: nowrap; color: #c9ccd8; box-sizing: border-box; opacity: 0; }
      .${p}-lgbr[data-key="1"] { background: rgba(255,77,94,0.14); border: 2px solid rgba(255,77,94,0.75); color: #fff; }
      .${p}-lgbr[data-bad="1"] { color: #ffb3bb; }`,
    markup: (e, p, h) => {
      const W = e.w || 1100,
        rows = e.rows || [],
        vis = e.visible || 9,
        PITCH = 66;
      const H = 96 + vis * PITCH - 8;
      const html = rows
        .map((r, k) => {
          const c1 = r.color
            ? h.color(r.color, "#c9ccd8")
            : LGB_AG[r.agent] || "#c9ccd8";
          return `<div class="${p}-lgbr" data-lr="${k}" ${r.key ? 'data-key="1"' : ""} ${r.bad ? 'data-bad="1"' : ""} style="top:${k * PITCH}px"><span style="color:#8a90a2">${h.esc(r.time)}</span> <span style="color:${c1}">${h.esc(r.agent)}</span> · ${h.esc(r.action)} · <span data-rs style="color:#8a90a2">reason: "${h.esc(r.reason)}"</span></div>`;
        })
        .join("");
      return `<div class="${p}-lgbw" style="width:${W}px;height:${H}px"><div class="${p}-lgbh"><div class="${p}-lgbt"><i></i>${h.esc(e.title || "NIGHT 9 · LOGBOOK")}</div><div class="${p}-lgbc">${h.esc(e.columns || "time · agent · action · reason")}</div></div>
        <div class="${p}-lgbv" style="height:${vis * PITCH - 8}px"><div class="${p}-lgbl" data-ll>${html}</div></div></div>`;
    },
    setup: (node, e, c) => {
      const rows = e.rows || [],
        vis = e.visible || 9,
        PITCH = 66;
      const els = Array.from(node.querySelectorAll("[data-lr]")),
        rss = Array.from(node.querySelectorAll("[data-rs]")),
        list = node.querySelector("[data-ll]");
      const at = rows.map((r, k) => c.T(r.at, c.tIn + 0.6 + k * 0.45));
      const rsAt = e.reasonAt != null ? c.T(e.reasonAt, null) : null;
      return (t) => {
        els.forEach((el, k) => {
          const u = c.tw(t, at[k], at[k] + 0.32, c.E.lin);
          el.style.opacity = u > 0 ? "1" : "0";
          el.style.clipPath = `inset(0 ${((1 - u) * 100).toFixed(1)}% 0 0)`;
        });
        let scr = 0;
        for (let k = vis; k < rows.length; k++)
          scr += c.tw(t, at[k] - 0.1, at[k] + 0.3, c.E.io3);
        list.style.transform = `translateY(${(-scr * PITCH).toFixed(1)}px)`;
        // rows scrolled above the window fade out before they would be cut by its edge
        els.forEach((el, k) => {
          const top = k * PITCH - scr * PITCH;
          if (top < 0) el.style.opacity = "0";
          else if (top < 24 && el.style.opacity !== "0")
            el.style.opacity = Math.min(1, top / 24).toFixed(2);
        });
        const on = rsAt != null ? c.tw(t, rsAt - 0.1, rsAt + 0.4) : 0;
        rss.forEach((r, k) => {
          r.style.color =
            on > 0.5 ? (rows[k].key ? "#ffd0d5" : "#ffc857") : "#8a90a2";
        });
      };
    },
  };

  // ---------- the risk pyramid: tiers that build from the bottom, one can glow ----------
  const PYR_DEF = [
    { name: "MINIMAL", sub: "spam filters, games", color: "#3ddc84" },
    { name: "LIMITED", sub: "chatbots: say it's an AI", color: "#ffc857" },
    { name: "HIGH", sub: "hiring, credit", color: "#ffb020" },
    { name: "BANNED", sub: "", color: "#ff4d5e" },
  ];
  X.pyramid = {
    markup: (e, p, h) => {
      const tiers = e.tiers && e.tiers.length ? e.tiers : PYR_DEF,
        n = tiers.length,
        S = (e.w || 800) / 800;
      const top = 10,
        base = 540,
        cx = 400,
        wTop = 150,
        wBase = 780;
      const yAt = (k) => base - (k * (base - top)) / n,
        wAt = (y) => wTop + ((wBase - wTop) * (y - top)) / (base - top);
      const body = tiers
        .map((ti, k) => {
          const col = h.color(ti.color, PYR_DEF[k % 4].color),
            y0 = yAt(k + 1) + 5,
            y1 = yAt(k) - 5,
            w0 = wAt(y0),
            w1 = wAt(y1),
            cy = (y0 + y1) / 2;
          return `<g data-pt="${k}" opacity="0"><polygon points="${cx - w0 / 2},${y0} ${cx + w0 / 2},${y0} ${cx + w1 / 2},${y1} ${cx - w1 / 2},${y1}" fill="${col}" fill-opacity="0.16" stroke="${col}" stroke-width="3"/>
            <text x="${cx}" y="${(cy + (ti.sub ? 4 : 18)).toFixed(0)}" text-anchor="middle" font-family="Bebas Neue" font-size="${k === n - 1 ? 48 : 54}" fill="${col}" style="opacity:1;white-space:normal">${h.esc(ti.name)}</text>
            ${ti.sub ? `<text x="${cx}" y="${(cy + 40).toFixed(0)}" text-anchor="middle" font-family="DM Sans" font-weight="500" font-size="24" fill="#c9ccd8" style="opacity:1;white-space:normal">${h.esc(ti.sub)}</text>` : ""}</g>`;
        })
        .join("");
      return `<svg width="${Math.round(800 * S)}" height="${Math.round(560 * S)}" viewBox="0 0 800 560" style="overflow:visible" data-layout-allow-overflow>${body}</svg>`;
    },
    setup: (node, e, c) => {
      const tiers = e.tiers && e.tiers.length ? e.tiers : PYR_DEF;
      const gs = Array.from(node.querySelectorAll("[data-pt]"));
      const at = c.T(e.at, c.tIn);
      const ats = tiers.map((ti, k) => c.T(ti.at, at + k * 0.22));
      const gl = e.glow
        ? {
            k: e.glow.tier,
            a: c.T(e.glow.at, at + 1),
            u: e.glow.until != null ? c.T(e.glow.until, null) : null,
          }
        : null;
      return (t) => {
        gs.forEach((g, k) => {
          const q = c.tw(t, ats[k], ats[k] + 0.3, c.E.outBack);
          let glow = 0;
          if (gl && gl.k === k)
            glow =
              c.tw(t, gl.a, gl.a + 0.5) *
              (gl.u != null ? 1 - c.tw(t, gl.u - 0.5, gl.u) : 1);
          g.setAttribute(
            "opacity",
            Math.min(1, Math.max(0, q) * 1.5).toFixed(3),
          );
          g.setAttribute(
            "transform",
            `translate(0 ${((1 - Math.min(1, q)) * 40).toFixed(1)})`,
          );
          g.style.filter =
            glow > 0.01
              ? `drop-shadow(0 0 ${(18 * glow).toFixed(0)}px rgba(255,200,87,0.8))`
              : "none";
        });
      };
    },
  };

  // ---------- the ID badge: a lanyard card with a photo slot, a name and an access strip; it drops in and sways ----------
  X.idbadge = {
    enter: "drop",
    css: (p) => `
      .${p}-idbw { position: relative; transform-origin: 180px 60px; }
      .${p}-idbc { position: absolute; left: 0; top: 60px; width: 360px; height: 420px; border-radius: 26px; background: linear-gradient(180deg, #f2f3f7, #d9dce6); box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; color: #10131c; }
      .${p}-idbn { position: absolute; left: 0; top: 236px; width: 360px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 64px; color: #10131c; white-space: nowrap; }
      .${p}-idba { position: absolute; left: 40px; top: 320px; width: 280px; height: 48px; border-radius: 12px; background: #10131c; color: #ffe2a0; display: flex; align-items: center; justify-content: center; font-family: "JetBrains Mono", monospace; font-size: 22px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const S = e.scale || 1;
      const lan = h.color(e.lanyard, "#ff4d5e");
      return `<div style="position:relative;width:${Math.round(360 * S)}px;height:${Math.round(480 * S)}px"><div class="${p}-idbw" data-idb style="width:360px;height:480px;transform:scale(${S});transform-origin:180px 60px">
        <svg width="360" height="80" viewBox="0 0 360 80" style="position:absolute;left:0;top:0;overflow:visible" data-layout-ignore><path d="M128 -100 L 160 70 M 232 -100 L 200 70" stroke="${lan}" stroke-width="16" stroke-linecap="round"/><rect x="150" y="54" width="60" height="26" rx="6" fill="#b9bfcc"/></svg>
        <div class="${p}-idbc"><svg width="360" height="230" viewBox="0 0 360 230" style="position:absolute;left:0;top:0"><rect x="0" y="0" width="360" height="66" fill="#10131c"/><rect x="150" y="18" width="60" height="12" rx="6" fill="#2a3046"/><circle cx="180" cy="146" r="66" fill="#c8ccd8"/><circle cx="180" cy="128" r="26" fill="#6b7184"/><path d="M136 196 C 140 168, 220 168, 224 196 Z" fill="#6b7184"/></svg>
          <div class="${p}-idbn">${h.esc(e.name || "NEW HIRE")}</div><div class="${p}-idba" data-ida>${h.esc(e.access || "Access: building")}</div></div></div></div>`;
    },
    setup: (node, e, c) => {
      const w = node.querySelector("[data-idb]"),
        ac = node.querySelector("[data-ida]");
      const S = e.scale || 1;
      const then = e.then
        ? { at: c.T(e.then.at, null), text: e.then.text }
        : null;
      return (t) => {
        w.style.transform = `scale(${S}) rotate(${(Math.sin(t * 1.6) * 2.5 * c.tw(t, c.tIn, c.tIn + 0.5)).toFixed(2)}deg)`;
        if (then && t >= then.at && ac.textContent !== then.text)
          ac.textContent = then.text;
        if (then && t < then.at && ac.textContent === then.text)
          ac.textContent = e.access || "Access: building";
      };
    },
  };

  // ---------- the sandbox: a dashed copy of the product where a practice night runs with fake alarms and tickets ----------
  X.sandbox = {
    css: (p) => `
      .${p}-sbxw { position: relative; }
      .${p}-sbxl { position: absolute; left: 30px; top: 22px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; white-space: nowrap; line-height: 30px; }
      .${p}-sbxn { position: absolute; right: 26px; top: 16px; height: 44px; padding: 0 18px 0 12px; border-radius: 22px; background: rgba(20,24,44,0.95); border: 1.5px solid rgba(201,204,216,0.5); color: #dfe3ff; font-family: "JetBrains Mono", monospace; font-size: 22px; display: flex; align-items: center; gap: 10px; white-space: nowrap; opacity: 0; }
      .${p}-sbxf { position: absolute; width: 470px; height: 82px; border-radius: 16px; background: rgba(14,18,32,0.96); border: 2px dashed rgba(201,204,216,0.5); opacity: 0; }
      .${p}-sbxf b { position: absolute; left: 80px; top: 10px; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 26px; color: #f2f3f7; white-space: nowrap; }
      .${p}-sbxf span { position: absolute; left: 80px; top: 44px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #9aa0b2; white-space: nowrap; }
      .${p}-sbxf em { position: absolute; right: 14px; top: 23px; height: 36px; padding: 0 12px; border-radius: 8px; font-family: "JetBrains Mono", monospace; font-style: normal; font-size: 22px; display: flex; align-items: center; background: rgba(201,204,216,0.14); color: #c9ccd8; }
      .${p}-sbxi { position: absolute; left: 14px; top: 14px; width: 54px; height: 54px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
      .${p}-sbxd { position: absolute; height: 70px; border-radius: 14px; padding: 6px; box-sizing: border-box; background: repeating-linear-gradient(135deg, #ffb020 0 18px, #14161c 18px 36px); box-shadow: 0 18px 40px rgba(0,0,0,0.5); opacity: 0; transform-origin: 50% 0; }
      .${p}-sbxd div { height: 58px; border-radius: 9px; background: #14161c; display: flex; align-items: center; justify-content: center; gap: 14px; font-family: "Bebas Neue", sans-serif; font-size: 44px; color: #ffd27a; padding: 4px 24px 0; box-sizing: border-box; white-space: nowrap; }
      .${p}-sbxp { position: absolute; width: 330px; height: 92px; border-radius: 26px; background: rgba(10,34,22,0.97); border: 3px solid #3ddc84; box-shadow: 0 0 50px rgba(61,220,132,0.35); display: flex; align-items: center; justify-content: center; gap: 18px; opacity: 0; font-family: "Bebas Neue", sans-serif; font-size: 64px; color: #c9f7dc; padding-top: 6px; box-sizing: border-box; }`,
    markup: (e, p, h) => {
      const W = e.w || 1260,
        H = e.h || 654;
      const bell = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ff4d5e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>`;
      const tick = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ffb020" stroke-width="2.2" stroke-linejoin="round"><path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12" stroke-dasharray="2 2"/></svg>`;
      const items = (e.items || [])
        .map(
          (f, k) =>
            `<div class="${p}-sbxf" data-sf="${k}" style="left:${W - 470 - 40}px;top:${130 + k * 100}px"><div class="${p}-sbxi" style="background:${f.kind === "ticket" ? "rgba(255,176,32,0.16)" : "rgba(255,77,94,0.16)"}">${f.kind === "ticket" ? tick : bell}</div><b>${h.esc(f.title)}</b><span>${h.esc(f.sub || "")}</span><em>FAKE</em></div>`,
        )
        .join("");
      const moon = `<svg width="24" height="24" viewBox="0 0 24 24"><path d="M15 3a9 9 0 1 0 6 15A7.5 7.5 0 0 1 15 3z" fill="#dfe3ff"/></svg>`;
      const fire = `<svg width="34" height="34" viewBox="0 0 24 24"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 1-9z" fill="#ff4d5e"/></svg>`;
      return `<div class="${p}-sbxw" style="width:${W}px;height:${H}px">
        <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible"><rect data-sz x="2" y="2" width="${W - 4}" height="${H - 4}" rx="30" fill="rgba(160,170,210,0.035)" stroke="#c9ccd8" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="18 14"/></svg>
        <div class="${p}-sbxl">${h.esc(e.label || "SANDBOX · A COPY OF GLIMPSE")}</div>
        <div class="${p}-sbxn" data-sn>${moon}${h.esc(e.night || "PRACTICE NIGHT")}</div>
        ${items}
        ${e.pass ? `<div class="${p}-sbxp" data-sp style="left:${(W - 330) / 2}px;top:${H - 130}px">${h.esc(e.pass.text || "✓ PASS")}</div>` : ""}
        ${e.drill ? `<div class="${p}-sbxd" data-sd style="left:${(W - 440) / 2}px;top:-82px;width:440px"><div>${fire}${h.esc(e.drill.text || "DRILL · ROBOTS")}</div></div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const sn = $("[data-sn]"),
        sd = $("[data-sd]"),
        sp = $("[data-sp]");
      const fs = Array.from(node.querySelectorAll("[data-sf]"));
      const nAt = c.T(e.nightAt, c.tIn + 0.4),
        at = (e.items || []).map((f, k) => c.T(f.at, c.tIn + 0.8 + k * 0.6)),
        dAt = e.drill ? c.T(e.drill.at, c.tIn + 2) : 0,
        pAt = e.pass ? c.T(e.pass.at, c.tIn + 3) : 0;
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      return (t) => {
        const q = c.tw(t, nAt, nAt + 0.4, c.E.outBack);
        sn.style.opacity = Math.min(1, Math.max(0, q) * 2).toFixed(3);
        sn.style.transform = `translateY(${((1 - Math.min(1, q)) * -16).toFixed(1)}px)`;
        fs.forEach((f, k) => {
          const a = c.tw(t, at[k], at[k] + 0.4, c.E.outBack);
          f.style.opacity = Math.min(1, Math.max(0, a) * 1.5).toFixed(3);
          f.style.transform = `translateX(${((1 - Math.min(1, a)) * 60).toFixed(1)}px) scale(${(1 + 0.05 * pop(t, at[k] + 0.3, 5)).toFixed(3)})`;
        });
        if (sd) {
          const d = c.tw(t, dAt - 0.25, dAt + 0.35, c.E.outBack);
          sd.style.opacity = Math.min(1, Math.max(0, d) * 2).toFixed(3);
          sd.style.transform = `translateY(${((1 - Math.min(1, d)) * -50 + 128).toFixed(1)}px) rotate(${(Math.sin((t - dAt) * 6) * 4 * pop(t, dAt, 1.6)).toFixed(2)}deg)`;
        }
        if (sp) {
          const a = c.tw(t, pAt, pAt + 0.4, c.E.outBack);
          sp.style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
          sp.style.transform = `scale(${(0.8 + 0.2 * Math.min(1.05, Math.max(0, a))).toFixed(3)})`;
        }
      };
    },
  };

  // ---------- the hospital corridor at night: doors with light switches, a hazard-striped generator room and a lit ward ----------
  X.hospital = {
    css: (p) => `
      .${p}-hspw { position: relative; width: 1680px; height: 620px; border-radius: 26px; overflow: hidden; border: 2px solid rgba(255,255,255,0.1); box-sizing: border-box; transform-origin: 0 0; }
      .${p}-hsps { position: absolute; left: 0; top: 0; width: 1680px; height: 620px; overflow: visible; }
      .${p}-hspk { position: absolute; left: 24px; top: 8px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; white-space: nowrap; line-height: 30px; }
      .${p}-hspd { position: absolute; top: 262px; width: 150px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; white-space: nowrap; }
      .${p}-hspg { position: absolute; left: 1140px; top: 150px; width: 200px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 34px; line-height: 1; color: #ffe2a0; white-space: nowrap; }
      .${p}-hspg span { display: inline-block; margin-top: 8px; padding: 4px 18px 0; border-radius: 14px; border: 2px solid #ffc857; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #ffe2a0; }`,
    markup: (e, p, h) => {
      const q = `${p}hs${e.__i}`;
      const labels = e.labels || ["HALL", "VENDING", "STORE"];
      const DOORS = [
        { x: 200, w: 150, sw: 370 },
        { x: 520, w: 150, sw: 690 },
        { x: 840, w: 150, sw: 1010 },
        { x: 1140, w: 200, sw: 1362, gen: true },
      ];
      const lampX = (d) => d.x + d.w / 2;
      const S = e.scale || 1;
      const svg = `<defs><linearGradient id="${q}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2236"/><stop offset="1" stop-color="#121726"/></linearGradient>
          <linearGradient id="${q}cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6" stop-opacity="0.32"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></linearGradient>
          <pattern id="${q}hz" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="24" fill="#ffb020"/><rect x="12" width="12" height="24" fill="#14161c"/></pattern></defs>
        <rect width="1680" height="620" fill="url(#${q}wall)"/><rect width="1680" height="40" fill="#0b0e18"/>
        <rect y="540" width="1680" height="80" fill="#0e1220"/><line x1="0" y1="540" x2="1680" y2="540" stroke="#2a3048" stroke-width="4"/>
        ${Array.from({ length: 14 }, (_, k) => `<line x1="${k * 130}" y1="540" x2="${k * 130 - 60}" y2="620" stroke="#1d2236" stroke-width="2"/>`).join("")}
        <rect x="0" y="440" width="1680" height="10" fill="#26304a"/>
        ${DOORS.map(
          (
            d,
            k,
          ) => `<g><path data-cn="${k}" d="M${lampX(d) - 18} 64 L${lampX(d) + 18} 64 L${lampX(d) + 150} 540 L${lampX(d) - 150} 540 Z" fill="url(#${q}cone)"/>
          <rect x="${lampX(d) - 30}" y="40" width="60" height="16" rx="4" fill="#2a3048"/><rect data-lp="${k}" x="${lampX(d) - 24}" y="54" width="48" height="10" rx="5" fill="#fff4d6"/>
          ${d.gen ? `<rect x="${d.x - 8}" y="232" width="${d.w + 16}" height="316" rx="8" fill="url(#${q}hz)"/>` : ""}
          <rect x="${d.x}" y="240" width="${d.w}" height="300" rx="6" fill="${d.gen ? "#20242e" : "#2b3550"}" stroke="#3a4566" stroke-width="3"/>
          <rect x="${d.x + 20}" y="296" width="${d.w - 40}" height="70" rx="6" fill="${d.gen ? "#0c0f16" : "#16203a"}" stroke="#3a4566" stroke-width="2"/>
          <circle cx="${d.x + d.w - 22}" cy="${d.gen ? 410 : 400}" r="7" fill="#8a90a2"/>
          ${d.gen ? `<g transform="translate(${lampX(d)} 330)"><path data-bolt d="M-10 -24 L6 -24 L-2 -4 L12 -4 L-8 26 L-2 4 L-14 4 Z" fill="#ffc857"/></g>` : ""}
          <rect x="${d.sw - 16}" y="370" width="32" height="54" rx="6" fill="#d9dce6" stroke="#8a90a2" stroke-width="2"/><rect data-sw="${k}" x="${d.sw - 7}" y="380" width="14" height="18" rx="3" fill="#3ddc84"/></g>`,
        ).join("")}
        <g><rect x="1400" y="180" width="250" height="250" rx="12" fill="#0b0e18" stroke="#3a4566" stroke-width="4"/><rect data-wlit x="1406" y="186" width="238" height="238" rx="8" fill="#ffe7a8"/>
          ${[0, 1].map((j) => `<g transform="translate(${1430 + j * 112} 330)"><rect width="88" height="30" rx="6" fill="#8a90a2"/><rect x="0" y="-16" width="26" height="18" rx="5" fill="#f2f3f7"/><rect x="6" y="30" width="6" height="50" fill="#5b6383"/><rect x="76" y="30" width="6" height="50" fill="#5b6383"/></g>`).join("")}
          ${[0, 1].map((j) => `<g transform="translate(${1440 + j * 112} 214)"><rect width="66" height="46" rx="5" fill="#0d1018" stroke="#5b6383" stroke-width="2"/><path data-hb="${j}" d="M4 24 h16 l5 -12 l6 24 l5 -12 h26" fill="none" stroke="#22d3ee" stroke-width="3"/></g>`).join("")}
          <rect data-wred x="1406" y="186" width="238" height="238" rx="8" fill="#ff4d5e" opacity="0"/></g>`;
      return `<div style="position:relative;width:${Math.round(1680 * S)}px;height:${Math.round(620 * S)}px"><div class="${p}-hspw" style="transform:scale(${S})"><svg class="${p}-hsps" viewBox="0 0 1680 620">${svg}</svg>
        <div class="${p}-hspk">${h.esc(e.title || "CITY HOSPITAL · NIGHT")}</div>
        ${labels.map((l, i) => `<div class="${p}-hspd" style="left:${[200, 520, 840][i]}px">${h.esc(l)}</div>`).join("")}
        <div class="${p}-hspg" data-hg>${h.esc(e.generator || "BACKUP GENERATOR")}<br><span data-hgi>idle</span></div>
        <div class="${p}-hspd" style="left:1400px;width:250px;top:440px;color:#ffe2a0">${h.esc(e.ward || "WARD 3")}</div></div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const flips = (e.flips || []).map((a) => c.T(a, 1e9));
      while (flips.length < 4) flips.push(1e9);
      const genAt = e.generatorAt != null ? c.T(e.generatorAt, null) : null;
      const alarmAt = e.alarm != null ? c.T(e.alarm, flips[3]) : flips[3];
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const hg = $("[data-hg]"),
        hgi = $("[data-hgi]"),
        bolt = $("[data-bolt]"),
        wlit = $("[data-wlit]"),
        wred = $("[data-wred]");
      const hb = [0, 1].map((j) => $(`[data-hb="${j}"]`));
      return (t) => {
        flips.forEach((f, k) => {
          const off = t >= f;
          $(`[data-sw="${k}"]`).setAttribute("y", off ? "398" : "380");
          $(`[data-sw="${k}"]`).setAttribute(
            "fill",
            off ? "#5b6383" : "#3ddc84",
          );
          const fl =
            k === 3
              ? off
                ? Math.max(0, 1 - c.tw(t, f, f + 0.3))
                : 1
              : off
                ? 0
                : 1;
          $(`[data-cn="${k}"]`).setAttribute("opacity", fl.toFixed(3));
          $(`[data-lp="${k}"]`).setAttribute(
            "fill",
            off ? "#3a4058" : "#fff4d6",
          );
        });
        bolt.setAttribute("fill", t >= flips[3] ? "#3a4058" : "#ffc857");
        const gw = genAt != null ? c.tw(t, genAt - 0.2, genAt + 0.3) : 0;
        hg.style.filter =
          gw > 0.01
            ? `drop-shadow(0 0 ${(14 * gw).toFixed(0)}px rgba(255,200,87,0.7))`
            : "none";
        hg.style.transform = `scale(${(1 + (genAt != null ? 0.08 * pop(t, genAt, 4) : 0)).toFixed(3)})`;
        const off3 = t >= flips[3];
        hgi.textContent = off3 ? "off" : "idle";
        hgi.style.color = off3 ? "#ffb3bb" : "#ffe2a0";
        hgi.style.borderColor = off3 ? "#ff4d5e" : "#ffc857";
        const a = c.tw(t, alarmAt, alarmAt + 0.4);
        wlit.setAttribute("opacity", (1 - 0.7 * a).toFixed(3));
        wred.setAttribute(
          "opacity",
          (a * (0.45 + 0.2 * Math.sin(t * 9))).toFixed(3),
        );
        hb.forEach((b) => {
          b.setAttribute("stroke", a > 0.5 ? "#ff4d5e" : "#22d3ee");
          b.setAttribute(
            "d",
            a > 0.5
              ? "M4 24 h16 l5 -4 l6 8 l5 -4 h26"
              : "M4 24 h16 l5 -12 l6 24 l5 -12 h26",
          );
        });
      };
    },
  };

