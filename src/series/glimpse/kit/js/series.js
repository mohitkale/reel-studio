/* SERIES: shared Glimpse-series building blocks (every episode + trailers). Pure functions of time; GSAP only.
   STING.html(p, {kicker, title, sub, credit})  -> markup for the 4 s series sting (ids prefixed with p)
   STING.anim(tl, p, t0, {slam = 1.4, out = 4.2, keep = false}) -> adds the sting to a scene timeline at local t0
       slam = seconds after t0 when the title lands (sync it to the spoken word); out = when it clears (keep: never)
   NOTIF.html({icon, app, title, body, tone, when})  -> 760x104 phone-style notification banner
   SKY.html(p, seed) -> 1920x520 night skyline SVG (windows have class p-win for flicker)
   ICE.html(p) -> faceted iceberg SVG sized by its parent (waterline y=150 in viewBox 0 -120 1600 1320) */
(function () {
  // clampRadius: animated SVG radii can dip below zero for a frame (eases with overshoot); browsers log an error
  // for every negative r/rx/ry, so clamp them once for every scene in every episode.
  { const set = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (n, v) { if ((n === "r" || n === "rx" || n === "ry") && +v < 0) v = 0; return set.call(this, n, v); }; }
  const css = `
  .st-root { position: absolute; inset: 0; background: #000; overflow: hidden; }
  .st-leak { position: absolute; width: 900px; height: 520px; border-radius: 50%; filter: blur(90px); mix-blend-mode: screen; }
  .st-iris { position: absolute; left: 960px; top: 430px; width: 0; height: 0; }
  .st-ring { position: absolute; left: -270px; top: -270px; width: 540px; height: 540px; }
  .st-ap { position: absolute; left: -165px; top: -165px; width: 330px; height: 330px; background: conic-gradient(from 200deg, #ff9f43, #ff5c8a, #a78bff, #ff9f43);
           clip-path: polygon(50% 0%, 85% 15%, 100% 50%, 85% 85%, 50% 100%, 15% 85%, 0% 50%, 15% 15%); }
  .st-cam { position: absolute; left: -90px; top: -90px; width: 180px; height: 180px; filter: drop-shadow(0 0 24px rgba(255,255,255,0.6)); }
  .st-kick { position: absolute; left: 0; width: 1920px; top: 352px; text-align: center; font-size: 26px; letter-spacing: 0.5em; color: #c9ccd8; }
  .st-title { position: absolute; left: 0; width: 1920px; top: 392px; text-align: center; font-size: 250px; letter-spacing: 0.06em; white-space: nowrap; }
  .st-sub { position: absolute; left: 0; width: 1920px; top: 640px; text-align: center; font-size: 72px; letter-spacing: 0.12em; color: #f2f3f7; white-space: nowrap; }
  .st-cred { position: absolute; left: 0; width: 1920px; top: 742px; text-align: center; font-size: 46px; color: #c9ccd8; }
  .st-cred b { font-weight: 400; color: #ffb27a; }
  .st-flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
  .nt { position: absolute; width: 760px; height: 104px; border-radius: 26px; background: rgba(30,33,44,0.86); border: 1px solid rgba(255,255,255,0.12);
        box-shadow: 0 24px 60px rgba(0,0,0,0.55); display: flex; align-items: center; gap: 20px; padding: 0 26px; backdrop-filter: blur(18px); }
  .nt-ic { width: 58px; height: 58px; border-radius: 15px; flex: none; display: flex; align-items: center; justify-content: center; font: 700 26px "DM Sans", sans-serif; color: #fff; }
  .nt-tx { flex: 1; min-width: 0; }
  .nt-hd { display: flex; justify-content: space-between; font-size: 17px; color: #9aa0b2; letter-spacing: 0.02em; }
  .nt-t { font-size: 25px; font-weight: 700; color: #f6f7fb; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nt-b { font-size: 20px; color: #c9ccd8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nt.red { background: rgba(70,16,24,0.9); border-color: rgba(255,77,94,0.55); }
  .nt.red .nt-t { color: #ffd0d5; }
  .nt.green .nt-t { color: #c9f7dc; }
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const ticks = (n, r0, r1) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, L = i % 5 ? r1 - 8 : r1 + 6;
    return `<line x1="${270 + Math.cos(a) * r0}" y1="${270 + Math.sin(a) * r0}" x2="${270 + Math.cos(a) * L}" y2="${270 + Math.sin(a) * L}" stroke="rgba(255,255,255,${i % 5 ? 0.25 : 0.6})" stroke-width="${i % 5 ? 2 : 3}"/>`;
  }).join("");

  const STING = {
    html: (p, o = {}) => `
    <div class="st-root" id="${p}-st">
      <div class="st-leak" id="${p}-lk1" style="left:-900px;top:120px;background:radial-gradient(circle,#ff9f43,rgba(255,92,138,0) 70%)"></div>
      <div class="st-leak" id="${p}-lk2" style="left:2000px;top:520px;background:radial-gradient(circle,#a78bff,rgba(255,92,138,0) 70%)"></div>
      <div class="st-iris" id="${p}-iris">
        <svg class="st-ring" id="${p}-ring" viewBox="0 0 540 540"><circle cx="270" cy="270" r="222" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>${ticks(60, 236, 252)}</svg>
        <div class="st-ap" id="${p}-ap"></div>
        <svg class="st-cam" id="${p}-cam" viewBox="0 0 24 24"><path d="M12 1.5 L14.2 9.8 L22.5 12 L14.2 14.2 L12 22.5 L9.8 14.2 L1.5 12 L9.8 9.8 Z" fill="#fff"/></svg>
      </div>
      <div class="st-kick mono" id="${p}-kick">${o.kicker || ""}</div>
      <div class="st-title bebas gtext" id="${p}-title">${o.title || "GLIMPSE"}</div>
      <div class="st-sub bebas" id="${p}-sub">${o.sub || ""}</div>
      <div class="st-cred serif" id="${p}-cred">${o.credit || "a series by <b>Mohit Kale</b>"}</div>
      <div class="st-flash" id="${p}-flash"></div>
    </div>`,
    anim: (tl, p, t0, o = {}) => {
      const s = o.slam == null ? 1.4 : o.slam, q = (x) => `#${p}-${x}`;
      tl.set(q("st"), { opacity: 1 }, t0);
      tl.fromTo(q("flash"), { opacity: 0.85 }, { opacity: 0, duration: 0.35, ease: "power2.out" }, t0);
      tl.fromTo(q("ap"), { scale: 0, rotation: -120 }, { scale: 1, rotation: 0, duration: 0.8, ease: "expo.out" }, t0 + 0.05);
      tl.fromTo(q("cam"), { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(2)" }, t0 + 0.3);
      tl.fromTo(q("ring"), { scale: 0.6, opacity: 0, rotation: -40 }, { scale: 1, opacity: 1, rotation: 60, duration: Math.max(1, s + 0.6), ease: "power2.out" }, t0 + 0.05);
      tl.fromTo(q("lk1"), { x: 0 }, { x: 3000, duration: 2.2, ease: "power1.inOut" }, t0 + 0.1);
      tl.fromTo(q("lk2"), { x: 0 }, { x: -3200, duration: 2.6, ease: "power1.inOut" }, t0 + 0.3);
      tl.to(q("iris"), { y: -238, scale: 0.36, duration: 0.55, ease: "power3.inOut" }, t0 + s - 0.5);
      tl.fromTo(q("kick"), { opacity: 0, y: -14 }, { opacity: o.kicker ? 1 : 0, y: 0, duration: 0.6, ease: "expo.out" }, t0 + s - 0.15);
      tl.fromTo(q("title"), { opacity: 0, scale: 1.7, filter: "blur(24px)" },
        { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.32, ease: "power4.in" }, t0 + s - 0.32);
      tl.fromTo(q("title"), { y: 0 }, { y: -8, duration: 0.08, yoyo: true, repeat: 1, ease: "none" }, t0 + s);
      tl.fromTo(q("flash"), { opacity: 0.35 }, { opacity: 0, duration: 0.3 }, t0 + s);
      tl.fromTo(q("sub"), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5, ease: "expo.out" }, t0 + s + 0.45);
      tl.fromTo(q("cred"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: "expo.out" }, t0 + s + 0.95);
      if (!o.keep) {
        const out = t0 + (o.out == null ? 4.2 : o.out);
        tl.to([q("iris"), q("kick"), q("title"), q("sub"), q("cred")], { opacity: 0, scale: 0.94, duration: 0.35, ease: "power2.in" }, out - 0.35);
        tl.set(q("st"), { opacity: 0 }, out);
      }
    },
  };

  const IC = {
    glimpse: `<div class="nt-ic" style="background:linear-gradient(135deg,#ff9f43,#ff5c8a 55%,#a78bff)"><span style="width:26px;height:26px;border:4px solid #fff;border-radius:8px;display:block"></span></div>`,
    store: `<div class="nt-ic" style="background:linear-gradient(160deg,#5a6275,#2b303d)">A</div>`,
    sms: `<div class="nt-ic" style="background:#2fb36b">SMS</div>`,
    bank: `<div class="nt-ic" style="background:#3b5bdb">$</div>`,
    alert: `<div class="nt-ic" style="background:#d6334a">!</div>`,
    cloud: `<div class="nt-ic" style="background:#f08c00">☁</div>`,
  };
  const NOTIF = {
    html: (o) => `<div class="nt ${o.tone || ""}" ${o.id ? `id="${o.id}"` : ""}>${IC[o.icon || "glimpse"]}<div class="nt-tx">
      <div class="nt-hd"><span>${o.app}</span><span>${o.when || "now"}</span></div>
      <div class="nt-t">${o.title}</div>${o.body ? `<div class="nt-b">${o.body}</div>` : ""}</div></div>`,
  };

  const SKY = {
    html: (p, seed = 7) => {
      const r = window.KIT.rng(seed); let x = 0, out = "";
      while (x < 1920) {
        const w = 70 + r() * 120, h = 120 + r() * 360, y = 520 - h;
        out += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#0a0d18"/>`;
        for (let wy = y + 16; wy < 500; wy += 26) for (let wx = x + 12; wx < x + w - 14; wx += 22)
          if (r() < 0.32) out += `<rect class="${p}-win" x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="10" height="13" fill="#ffd27a" opacity="${(0.35 + r() * 0.5).toFixed(2)}"/>`;
        x += w + 4 + r() * 10;
      }
      return `<svg width="1920" height="520" viewBox="0 0 1920 520" style="display:block">${out}</svg>`;
    },
  };

  // ICE: faceted low-poly iceberg. viewBox x 0..1600, y -120..1200; waterline y = 150, summit at (775, -60).
  // Scene places the <svg> and scales it with CSS width/height. Parts: #p-sweep (light sweep rect, animate y),
  // .p-lab (layer labels, data-i), .p-node (glow points), .p-strata (dashed layer lines).
  const ICE = {
    WATER: 150, TOP: -60, CX: 775, W: 1600, H: 1320, Y0: -120,
    LABELS: ["SERVERS & DATABASES", "PHOTOS & VIDEOS", "PAYMENTS & REFUNDS", "SECURITY & PRIVACY", "SCALE & SURVIVAL"],
    html: (p) => {
      const r = window.KIT.rng(77), J = (v, a) => +(v + (r() - 0.5) * a).toFixed(1);
      const TIP = [[600, 150], [645, 92], [688, 58], [728, -8], [775, -60], [808, -4], [852, 40], [893, 98], [935, 150]];
      const BODY = [[935, 150], [1010, 190], [1120, 215], [1215, 290], [1300, 330], [1390, 440], [1420, 560], [1385, 640], [1430, 760], [1350, 880], [1260, 930], [1180, 1010], [1040, 1030], [930, 1085], [800, 1060], [690, 1090], [560, 1040], [430, 1000], [330, 900], [220, 840], [170, 720], [210, 610], [150, 500], [230, 390], [320, 320], [420, 250], [520, 205], [600, 150]];
      const TA = [[770, 60]], BA = [[760, 300], [480, 420], [1060, 400], [760, 560], [350, 700], [1180, 640], [600, 820], [940, 840], [760, 980]];
      const poly = (pts) => pts.map((q) => q.join(",")).join(" ");
      const near = (q, A) => A.reduce((b, a) => (Math.hypot(a[0] - q[0], a[1] - q[1]) < Math.hypot(b[0] - q[0], b[1] - q[1]) ? a : b));
      const tri = (a, b, c, op, top) => `<polygon points="${poly([a, b, c])}" fill="#fff" fill-opacity="${op.toFixed(3)}" stroke="rgba(225,250,255,${top ? 0.5 : 0.22})" stroke-width="${top ? 1.6 : 1.2}"/>`;
      let facets = "";
      const fan = (O, A, top) => {
        for (let i = 0; i < O.length - 1; i++) {
          const a = O[i], b = O[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = near(m, A);
          const lit = Math.max(0, (m[0] < c[0] ? 0.6 : 0.2) + (m[1] < c[1] ? 0.4 : 0) - 0.15 + r() * 0.35);
          facets += tri(a, b, c, top ? 0.12 + 0.55 * lit : 0.02 + 0.14 * lit, top);
          if (i < O.length - 2) { const c2 = near([(b[0] + O[i + 2][0]) / 2, (b[1] + O[i + 2][1]) / 2], A); if (c2 !== c) facets += tri(b, c, c2, top ? 0.3 : 0.03 + r() * 0.08, top); }
        }
      };
      fan(TIP, TA, true); fan(BODY, BA, false);
      [[0, 1, 3], [0, 2, 3], [1, 3, 4], [2, 3, 5], [3, 4, 6], [3, 5, 7], [3, 6, 7], [6, 7, 8], [4, 6, 8], [5, 7, 8]].forEach(([i, j, k]) => { facets += tri(BA[i], BA[j], BA[k], 0.02 + r() * 0.07, false); });
      const DEP = [300, 470, 640, 810, 980];
      const strata = DEP.map((y, i) => `<line class="${p}-strata" x1="120" y1="${y}" x2="1460" y2="${y}" stroke="#9beeff" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="10 12"/>
        <circle class="${p}-node" cx="${[690, 860, 640, 900, 760][i]}" cy="${y}" r="9" fill="#bdf4ff"/>`).join("");
      const edgeX = (y) => { for (let i = 0; i < 12; i++) { const a = BODY[i], b = BODY[i + 1]; if (y >= a[1] && y <= b[1]) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); } return 1300; };
      const labs = DEP.map((y, i) => { const x0 = edgeX(y) + 14; return `<g class="${p}-lab" data-i="${i}"><line x1="${x0.toFixed(0)}" y1="${y}" x2="1480" y2="${y}" stroke="#9beeff" stroke-opacity="0.6" stroke-width="2"/>
        <circle cx="1480" cy="${y}" r="7" fill="#9beeff"/><text x="1504" y="${y + 13}" font-family="JetBrains Mono" font-size="40" letter-spacing="3" fill="#d8f8ff">${ICE.LABELS[i]}</text></g>`; }).join("");
      return `<svg viewBox="0 ${ICE.Y0} ${ICE.W} ${ICE.H}" style="overflow:visible;display:block;width:100%;height:100%">
        <defs>
          <linearGradient id="${p}-tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b5e3f2"/></linearGradient>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fdcf0" stop-opacity="0.85"/><stop offset="0.45" stop-color="#2c8fb0" stop-opacity="0.6"/><stop offset="1" stop-color="#0a3a52" stop-opacity="0.35"/></linearGradient>
          <linearGradient id="${p}-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#e9fbff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
          <clipPath id="${p}-clip"><polygon points="${poly(BODY)}"/><polygon points="${poly(TIP)}"/></clipPath>
        </defs>
        <polygon points="${poly(BODY)}" fill="url(#${p}-bg)"/>
        <polygon points="${poly(TIP)}" fill="url(#${p}-tg)"/>
        <g>${facets}</g>
        <g clip-path="url(#${p}-clip)">${strata}<rect id="${p}-sweep" x="0" y="1300" width="1600" height="260" fill="url(#${p}-sg)"/></g>
        <polygon points="${poly(BODY)}" fill="none" stroke="#c9f5ff" stroke-opacity="0.7" stroke-width="3"/>
        <polygon points="${poly(TIP)}" fill="none" stroke="#ffffff" stroke-width="3"/>
        ${labs}</svg>`;
    },
  };

  // BEATS(S0, a, b, bpm, sub): local times in [a, b) that sit on the global music grid (scene starts at global S0)
  const BEATS = (S0, a, b, bpm = 124, sub = 1) => { const d = 60 / bpm / sub, out = []; for (let k = Math.ceil((S0 + a) / d - 1e-6); k * d - S0 < b - 1e-6; k++) out.push(+(k * d - S0).toFixed(4)); return out; };
  // ICONS: 24x24 line icons for kinetic cards (stroke = currentColor)
  const ICONS = {
    post: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>', like: '<path d="M12 20s-7-4.3-9-8.6C1.6 8.2 3.6 4.6 7 4.6c2 0 3.4 1.2 5 3 1.6-1.8 3-3 5-3 3.4 0 5.4 3.6 4 6.8C19 15.7 12 20 12 20z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>', pay: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>', stream: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/>',
    order: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>', server: '<rect x="4" y="3" width="16" height="6" rx="1.5"/><rect x="4" y="10" width="16" height="6" rx="1.5"/><path d="M7 6h.01M7 13h.01M12 16v5M8 21h8"/>',
    store: '<path d="M4 7h16l-1.5 13h-13z"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>', hacker: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/><path d="M12 14v2"/>',
    money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9v.01M18 15v.01"/>', photos: '<rect x="7" y="3" width="14" height="14" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h12"/><path d="M10 13l3-3 5 5"/>',
    bots: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 7V3M9 13h.01M15 13h.01"/>', refund: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/><path d="M12 8v8M10 10h3.5a1.5 1.5 0 0 1 0 3h-3"/>',
    backup: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const icon = (k, px = 200, sw = 1.6) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
  window.BEATS = BEATS; window.ICON = icon;
  window.STING = STING; window.NOTIF = NOTIF; window.SKY = SKY; window.ICE = ICE;
})();
