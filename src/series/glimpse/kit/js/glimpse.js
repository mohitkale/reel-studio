/* GLIMPSE: the fictional Instagram-style app the bot company builds. All art is procedural (no photos).
   GLIMPSE.phone(stage, opts) -> HTML string of a 300x620 phone. stage: "wire" | "hifi" | "feed" | "reels" | "store"
     opts: { btn: "small"|"big", dark: bool, glitch: bool, live: bool, likes: "1,204", id: "x" (unique prefix for svg ids) }
   GLIMPSE.snapshot(stage, n, label, when, opts) -> HTML string of a polaroid "progress snapshot" card (340x520).
   GLIMPSE.logo(px) -> app icon HTML. GLIMPSE.art(seed, w, h, id) -> SVG landscape. */
(function () {
  const CSS = `
  .gl-phone { position: relative; width: 300px; height: 620px; border-radius: 44px; background: #05060a; border: 9px solid #20242f; box-shadow: 0 40px 90px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.06); overflow: hidden; font-family: "DM Sans", sans-serif; color: #f2f3f7; }
  .gl-phone .gl-isl { position: absolute; left: 50%; top: 9px; width: 90px; height: 24px; margin-left: -45px; border-radius: 12px; background: #000; z-index: 5; }
  .gl-scr { position: absolute; inset: 0; overflow: hidden; }
  .gl-sb { position: absolute; left: 22px; right: 22px; top: 12px; display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; z-index: 4; }
  .gl-top { position: absolute; left: 0; right: 0; top: 40px; height: 40px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
  .gl-word { font-family: "Archivo Black", sans-serif; font-size: 22px; letter-spacing: -0.02em; }
  .gl-stories { position: absolute; left: 12px; right: 0; top: 86px; display: flex; gap: 10px; }
  .gl-st { width: 52px; flex: none; text-align: center; font-size: 9px; color: #b9bdcc; }
  .gl-st i { display: block; width: 52px; height: 52px; border-radius: 50%; padding: 2.5px; background: conic-gradient(#ff9f43, #ff5c8a, #a78bff, #ff9f43); margin-bottom: 4px; }
  .gl-st i b { display: block; width: 100%; height: 100%; border-radius: 50%; border: 2.5px solid #05060a; overflow: hidden; }
  .gl-post { position: absolute; left: 0; right: 0; top: 168px; }
  .gl-ph { display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 38px; font-size: 12px; font-weight: 700; }
  .gl-ph i { width: 26px; height: 26px; border-radius: 50%; display: block; }
  .gl-img { width: 282px; height: 282px; overflow: hidden; }
  .gl-acts { display: flex; gap: 14px; padding: 10px 12px 4px; }
  .gl-likes { padding: 0 12px; font-size: 12px; font-weight: 700; }
  .gl-cap { padding: 3px 12px; font-size: 11.5px; color: #c9ccd8; }
  .gl-nav { position: absolute; left: 0; right: 0; bottom: 0; height: 62px; display: flex; align-items: center; justify-content: space-around; padding-bottom: 8px; background: rgba(5,6,10,0.92); border-top: 1px solid rgba(255,255,255,0.08); }
  .gl-rec { border-radius: 14px; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); box-shadow: 0 6px 18px rgba(255,92,138,0.45); }
  .gl-wire .gl-box { position: absolute; border: 2px dashed #5b6178; border-radius: 10px; }
  .gl-wire .gl-lbl { position: absolute; font-family: "JetBrains Mono", monospace; font-size: 10px; color: #8a90a2; letter-spacing: 0.08em; }
  .gl-reel-ui { position: absolute; right: 12px; bottom: 120px; display: flex; flex-direction: column; gap: 18px; align-items: center; font-size: 10px; font-weight: 700; }
  .gl-reel-meta { position: absolute; left: 14px; right: 70px; bottom: 80px; font-size: 12px; }
  .gl-reel-meta .gl-mus { margin-top: 6px; font-size: 11px; color: #e6e8f0; }
  .gl-prog { position: absolute; left: 0; right: 0; bottom: 64px; height: 3px; background: rgba(255,255,255,0.25); }
  .gl-prog i { display: block; height: 100%; width: 38%; background: #fff; }
  .gl-store { background: #0b0d14; }
  .gl-store .gl-hd { position: absolute; left: 18px; right: 18px; top: 60px; display: flex; gap: 14px; align-items: center; }
  .gl-store .gl-get { margin-left: auto; height: 30px; padding: 0 18px; border-radius: 15px; background: #4f8cff; display: flex; align-items: center; font-size: 13px; font-weight: 700; }
  .gl-store .gl-row { position: absolute; left: 18px; right: 18px; top: 150px; display: flex; justify-content: space-between; font-size: 10px; color: #8a90a2; text-align: center; }
  .gl-store .gl-row b { display: block; font-size: 15px; color: #f2f3f7; margin-bottom: 2px; }
  .gl-store .gl-shots { position: absolute; left: 18px; top: 210px; display: flex; gap: 10px; }
  .gl-store .gl-shot { width: 118px; height: 236px; border-radius: 14px; overflow: hidden; border: 1px solid rgba(255,255,255,0.1); }
  .gl-badge { position: absolute; z-index: 6; height: 24px; padding: 0 10px; border-radius: 12px; font-size: 11px; font-weight: 700; display: flex; align-items: center; gap: 6px; }
  .gl-snap { position: relative; width: 340px; height: 520px; border-radius: 18px; background: #f2f1ec; box-shadow: 0 30px 70px rgba(0,0,0,0.55); padding: 16px 16px 0; font-family: "DM Sans", sans-serif; color: #10131d; }
  .gl-snap .gl-sv { width: 308px; height: 400px; border-radius: 10px; overflow: hidden; background: #0d0f16; position: relative; }
  .gl-snap .gl-sv .gl-phone { position: absolute; left: 50%; top: 14px; margin-left: -150px; transform: scale(0.6); transform-origin: 50% 0; }
  .gl-snap .gl-sk { margin-top: 12px; font-family: "JetBrains Mono", monospace; font-size: 11px; letter-spacing: 0; color: #6b6f7c; white-space: nowrap; overflow: hidden; }
  .gl-snap .gl-sl { margin-top: 4px; font-size: 22px; font-weight: 700; }
  .gl-snap .gl-pin { position: absolute; left: 50%; top: -10px; width: 22px; height: 22px; margin-left: -11px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ff8aa8, #d9304f); box-shadow: 0 3px 6px rgba(0,0,0,0.4); }
  `;
  const ensure = () => { if (!document.getElementById("gl-css")) { const s = document.createElement("style"); s.id = "gl-css"; s.textContent = CSS; document.head.appendChild(s); } };

  const PAL = [
    ["#1b1f4a", "#ff7a59", "#ffd18a", "#3b2a63", "#24183f"], ["#0b3d5c", "#57d0ff", "#e8f7ff", "#164e63", "#0b2f45"],
    ["#3a0f3f", "#ff5c8a", "#ffb38a", "#5b1f5f", "#2a0b2f"], ["#0f3b2e", "#7be07b", "#e9ffd6", "#195c45", "#0b2a21"],
    ["#2b1a0b", "#ff9f43", "#ffe2a8", "#5a3416", "#20130a"], ["#1a1440", "#a78bff", "#e6dcff", "#2e2470", "#140f30"],
  ];
  const art = (seed, w = 282, h = 282, id = "a") => {
    const r = window.KIT.rng(seed * 7919 + 13), p = PAL[seed % PAL.length], gid = `gla-${id}-${seed}`;
    const sunX = 0.25 + r() * 0.5, sunY = 0.32 + r() * 0.18, sunR = 0.09 + r() * 0.06;
    const ridge = (base, amp, n) => { let d = `M0 ${h}`; for (let i = 0; i <= n; i++) { const x = (i / n) * w, y = h * (base - amp * (0.4 + 0.6 * r()) * (i % 2 ? 1 : 0.45)); d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; } return d + ` L${w} ${h} Z`; };
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="0.7" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#${gid})"/><circle cx="${w * sunX}" cy="${h * sunY}" r="${w * sunR}" fill="${p[2]}" opacity="0.95"/>
      <path d="${ridge(0.62, 0.22, 6)}" fill="${p[3]}"/><path d="${ridge(0.8, 0.16, 9)}" fill="${p[4]}"/></svg>`;
  };
  const logo = (px = 40) => `<div style="width:${px}px;height:${px}px;border-radius:${px * 0.28}px;background:linear-gradient(135deg,#ff9f43,#ff5c8a 55%,#a78bff);display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 ${px * 0.12}px ${px * 0.4}px rgba(255,92,138,0.35)">
      <svg width="${px * 0.6}" height="${px * 0.6}" viewBox="0 0 24 24"><path d="M12 1.5 L14.2 9.8 L22.5 12 L14.2 14.2 L12 22.5 L9.8 14.2 L1.5 12 L9.8 9.8 Z" fill="#fff"/></svg></div>`;
  const I = {
    heart: (f) => `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.2 1.7-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="${f || "none"}" stroke="${f || "#f2f3f7"}" stroke-width="1.8"/></svg>`,
    chat: `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M20 15.5A8.5 8.5 0 1 1 16.8 5a8.5 8.5 0 0 1 3.9 7.2c0 1.2-.2 2.3-.7 3.3L21 20l-4.4-1.1" fill="none" stroke="#f2f3f7" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    send: `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M21.5 3 3 10.2l7.3 2.6L13 20.5z M10.3 12.8 21.5 3" fill="none" stroke="#f2f3f7" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    home: `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 11 12 3.5 21 11v9.5h-6v-6H9v6H3z" fill="#f2f3f7"/></svg>`,
    search: `<svg width="22" height="22" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="#f2f3f7" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="#f2f3f7" stroke-width="2" stroke-linecap="round"/></svg>`,
    reels: `<svg width="22" height="22" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="#f2f3f7" stroke-width="1.8"/><path d="M10 8.5v7l6-3.5z" fill="#f2f3f7"/></svg>`,
    me: `<svg width="22" height="22" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#f2f3f7" stroke-width="1.8"/><circle cx="12" cy="10" r="3.2" fill="#f2f3f7"/></svg>`,
    plus: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`,
  };
  const SB = (dark) => `<div class="gl-sb" style="color:${dark ? "#f2f3f7" : "#f2f3f7"}"><span>9:41</span><span>●●● 5G</span></div>`;
  const nav = (btn) => {
    const big = btn !== "small", s = big ? 50 : 26;
    return `<div class="gl-nav">${I.home}${I.search}<div class="gl-rec" style="width:${s}px;height:${s}px;border-radius:${big ? 16 : 8}px">${I.plus(big ? 26 : 14)}</div>${I.reels}${I.me}</div>`;
  };
  const users = ["maya.travels", "kai.codes", "zara.cooks", "leo.frames", "ivy.runs", "max.sketch"];
  const stories = (id) => `<div class="gl-stories">${users.slice(0, 5).map((u, i) => `<div class="gl-st"><i><b>${art(i + 2, 44, 44, id + "s")}</b></i>${u.split(".")[0]}</div>`).join("")}</div>`;
  const phone = (stage, o = {}) => {
    ensure();
    const id = o.id || stage;
    let scr = "";
    if (stage === "wire") {
      const s = o.btn === "big" ? 50 : 26;
      scr = `<div class="gl-scr gl-wire" style="background:#e9eaee">
        <div class="gl-box" style="left:16px;top:44px;width:110px;height:28px"></div><span class="gl-lbl" style="left:24px;top:52px">LOGO</span>
        ${[0, 1, 2, 3, 4].map((i) => `<div class="gl-box" style="left:${14 + i * 56}px;top:88px;width:48px;height:48px;border-radius:50%"></div>`).join("")}
        <span class="gl-lbl" style="left:16px;top:142px">STORIES</span>
        <div class="gl-box" style="left:12px;top:164px;width:258px;height:250px"></div><span class="gl-lbl" style="left:110px;top:282px">POST</span>
        <div class="gl-box" style="left:12px;top:424px;width:150px;height:14px;border-radius:4px"></div><div class="gl-box" style="left:12px;top:446px;width:200px;height:10px;border-radius:4px"></div>
        <div class="gl-box" style="left:0;right:0;bottom:0;height:60px;border-radius:0;border-left:none;border-right:none;border-bottom:none"></div>
        <div class="gl-box" style="left:${141 - s / 2}px;bottom:${30 - s / 2 + 2}px;width:${s}px;height:${s}px;border-style:solid;border-color:#ff5c8a"></div>
        <span class="gl-lbl" style="left:${141 + s / 2 + 6}px;bottom:${26}px;color:#ff5c8a">REC</span></div>`;
    } else if (stage === "hifi" || stage === "feed") {
      const rich = stage === "feed";
      scr = `<div class="gl-scr" style="background:#05060a">${SB()}
        <div class="gl-top"><span class="gl-word">glimpse</span><span style="display:flex;gap:14px">${I.heart()}${I.send}</span></div>
        ${stories(id)}
        <div class="gl-post"><div class="gl-ph"><i style="background:conic-gradient(#ff9f43,#ff5c8a,#a78bff,#ff9f43)"></i>${rich ? users[0] : "username"}<span style="margin-left:auto;color:#8a90a2">•••</span></div>
          <div class="gl-img" style="margin-left:9px;border-radius:10px">${rich ? art(o.seed || 0, 282, 282, id) : `<div style="width:282px;height:282px;background:linear-gradient(135deg,#232838,#151926)"></div>`}</div>
          <div class="gl-acts">${I.heart(rich ? "#ff5c8a" : null)}${I.chat}${I.send}</div>
          <div class="gl-likes">${rich ? (o.likes || "1,204") + " likes" : "0 likes"}</div>
          <div class="gl-cap">${rich ? "<b>maya.travels</b> golden hour never misses ✨" : "<b>username</b> caption text"}</div></div>
        ${nav(o.btn || "big")}</div>`;
    } else if (stage === "reels") {
      scr = `<div class="gl-scr">${art(o.seed || 3, 282, 602, id + "r")}
        <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.25),transparent 30%,transparent 60%,rgba(0,0,0,0.6))"></div>${SB()}
        <div class="gl-top"><span style="font-size:17px;font-weight:700">Reels</span>${I.reels}</div>
        <div class="gl-reel-ui">${I.heart("#ff5c8a")}<span>48.2k</span>${I.chat}<span>1,093</span>${I.send}</div>
        <div class="gl-reel-meta"><b>@leo.frames</b> sunrise timelapse, 30 sec 🎬<div class="gl-mus">♪ original audio · leo.frames</div></div>
        <div class="gl-prog"><i></i></div>${nav("big")}
        ${o.glitch ? `<div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,84,104,0.18) 0 3px,transparent 3px 9px);mix-blend-mode:screen"></div><div class="gl-badge" style="left:50%;top:44%;transform:translateX(-50%);background:#ff5468;color:#fff">⏸ FROZEN</div>` : ""}</div>`;
    } else if (stage === "store") {
      scr = `<div class="gl-scr gl-store">${SB()}
        <div class="gl-hd">${logo(64)}<div><div style="font-size:18px;font-weight:700">Glimpse</div><div style="font-size:11px;color:#8a90a2">Share moments & Reels</div></div><div class="gl-get">GET</div></div>
        <div class="gl-row"><div><b>4.9 ★</b>2.1K ratings</div><div><b>#1</b>Photo & Video</div><div><b>12+</b>Age</div></div>
        <div class="gl-shots"><div class="gl-shot">${art(1, 118, 236, id + "x")}</div><div class="gl-shot">${art(4, 118, 236, id + "y")}</div></div>
        <div style="position:absolute;left:18px;right:18px;top:462px;font-size:11.5px;line-height:1.5;color:#c9ccd8">Post photos, stories and 30-second Reels with music. Built overnight by a company of bots.</div></div>`;
    }
    const badge = o.live ? `<div class="gl-badge" style="right:14px;top:42px;background:#2fd18a;color:#05210f">● LIVE</div>` : "";
    return `<div class="gl-phone"><div class="gl-isl"></div>${scr}${badge}</div>`;
  };
  const snapshot = (stage, n, label, when, o = {}) => `<div class="gl-snap" data-layout-allow-overlap><div class="gl-pin"></div><div class="gl-sv">${phone(stage, { ...o, id: (o.id || "sn") + n })}</div>
    <div class="gl-sk">PROGRESS SNAPSHOT ${n}/5 · ${when}</div><div class="gl-sl">${label}</div></div>`;
  window.GLIMPSE = { phone, snapshot, logo, art, icons: I };
})();
