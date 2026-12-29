/* A seekable COMPOSE card. All camera coordinates are from the captured
   page. A pointer is a visual cue only. The browser stays offline. */
(function () {
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const out = x => 1 - (1 - clamp(x)) ** 3;
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const box = (x,y,w,h) => `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;`;
  const center = "display:flex;align-items:center;justify-content:center;";
  const ink = "#191822", paper = "#fff8ed", mint = "#adf0ca";
  const shadow = "box-shadow:0 35px 80px #24142428,0 8px 24px #24142419;";
  const arrow = '<svg width="56%" height="56%" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"><path d="M5 20H34M21 7L34 20L21 33"/></svg>';

  function markup(e, esc) {
    const { motion, focus, before, ratio, note } = e.tour;
    const tall = e.portrait, w = tall ? 720 : 1920, h = tall ? 1280 : 1080;
    const finish = motion === "finish", compare = motion === "compare" && focus && before;
    const channels = e.accent.slice(1).match(/../g).map(v => parseInt(v, 16));
    const accent = Math.max(...channels) - Math.min(...channels) > 50 ? e.accent : "#df532f";
    const dark = ["problem","detail"].includes(motion);
    const bg = dark ? ink : compare ? mint : paper, fg = dark ? paper : ink;
    const pad = tall ? 68 : 142, top = tall ? 145 : 84, badge = tall ? 46 : 64;
    const centered = tall || finish || compare;
    const flex = centered ? center + "text-align:center;" : "display:flex;align-items:center;text-align:left;";
    const mark = e.logo ? `<img alt="" src="${e.logo}" style="width:100%;height:100%;object-fit:contain">` : esc(Array.from(e.name)[0]);
    const logo = size => `<div style="width:${size}px;height:${size}px;flex:none;border-radius:26%;overflow:hidden;background:white;color:${ink};${center}font-size:${size*0.6}px;font-weight:800">${mark}</div>`;
    const fit = (value, size, line = 1) => `<div data-fit="${size}" style="font-size:${size}px;line-height:${line};max-width:100%;white-space:normal;overflow-wrap:anywhere;text-wrap:balance;">${value}</div>`;
    const title = (location, size, value) => `<div data-title style="${box(...location)}${flex}font-weight:800;letter-spacing:-.055em">${fit(value,size,1.01)}</div>`;
    const noteBox = (location, size, value) => `<div data-note style="${box(...location)}${flex}font-weight:550;letter-spacing:-.018em;">${fit(esc(value),size,1.18)}</div>`;
    const dot = tall ? 11 : 15;
    const progress = Array.from({length:e.steps}, (_,i) =>
      `<i style="display:block;border-radius:999px;width:${i+1===e.step?dot*3:dot}px;height:${dot}px;background:${i+1===e.step?accent:fg};opacity:${i+1>e.step?0.21:1}"></i>`).join("");
    const brand = `<div style="${box(pad,top,w-pad*2,badge)}display:flex;align-items:center;gap:${tall?12:18}px">
      ${logo(badge)}<div style="${box(badge*1.32,0,tall?305:850,badge)}display:flex;align-items:center;letter-spacing:-.03em;font-weight:800">${fit(esc(e.name),tall?29:43)}</div>
      <div style="margin-left:auto;${center}gap:${tall?7:10}px">${progress}</div></div>`;
    const cx = centered ? w/2 : 1360, cy = tall ? 757 : 553;
    const radius = tall ? 323 : 445;
    const decoration = `<div data-orbit style="${box(cx-radius,cy-radius,2*radius,2*radius)}border-radius:100%;background:${compare?"#ffffff":dark?"#454157":accent};opacity:${dark?0.46:0.17}">
      ${[24,56,105].map(n => `<div style="position:absolute;inset:-${n}px;border-radius:50%;border:2px solid ${dark?paper:accent}"></div>`).join("")}
      </div>`;
    const cursor = `<div data-pointer style="${box(0,0,tall?48:72,tall?58:86)}transform-origin:0 0;filter:drop-shadow(0 5px 6px #0004)"><svg width="100%" height="100%" viewBox="-3 -3 62 74"><path d="M0 0L6 53L20 42L31 64L42 59L31 37L51 35Z" fill="${ink}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg></div>`;
    const crop = (region, placement, index, tilt) => {
      const [x,y,rw,rh] = region;
      const [px,py,bw,bh] = placement;
      const scale = Math.min(bw / Math.max(.001,rw), bh / Math.max(.001,rh*ratio));
      const width = rw*scale, height = rh*ratio*scale;
      const rim = tall ? 7 : 12;
      return `<div data-panel="${index}" data-tilt="${tilt}" style="${box(px+(bw-width)/2-rim,py+(bh-height)/2-rim,width+2*rim,height+2*rim)}border-radius:${rim*3}px;background:#fff;${shadow}">
        <div style="${box(rim,rim,width,height)}overflow:hidden;border-radius:${rim*2}px">
          <img alt="" src="${e.picture}" style="${box(-x*scale,-y*ratio*scale,scale,ratio*scale)}max-width:none">
          <div data-shine style="position:absolute;inset:0;background:linear-gradient(112deg,transparent 33%,#ffffff88 50%,transparent 67%)"></div>
        </div></div>`;
    };
    const screen = (location, phone) => {
      const [, , width, height] = location;
      const rim = tall ? 9 : 12;
      const bar = phone ? rim : tall ? 30 : 42;
      const iw = width-2*rim, ih = height-rim-bar;
      return `<div data-frame style="${box(...location)}background:${dark?"#534e5b":ink};border-radius:${phone?46:26}px;${shadow}">
        ${phone ? "" : `<div style="${box(20,0,100,bar)}display:flex;align-items:center;gap:8px">${[accent,"#ffd896",mint].map(c=>`<b style="width:${tall?8:11}px;aspect-ratio:1;border-radius:50%;background:${c}"></b>`).join("")}</div>`}
        <div data-window style="${box(rim,bar,iw,ih)}overflow:hidden;border-radius:${phone?38:16}px;background:#fff">
          <img data-page alt="" src="${e.picture}" style="${box(0,0,1000,ratio*1000)}max-width:none;transform-origin:0 0">
          <div data-highlight style="position:absolute;box-sizing:border-box;border-radius:18px;border:${tall?4:6}px solid ${accent};box-shadow:0 0 0 1800px #1813223d;"></div>
          <div data-ripple style="${box(0,0,100,100)}border:5px solid ${accent};border-radius:50%"></div>
          ${motion==="tap"?cursor:""}
        </div></div>`;
    };
    let content = "";
    if (finish) {
      const size = tall ? 145 : 172;
      content = `<div data-seal style="${box((w-size)/2,tall?272:190,size,size)}border-radius:27%;${shadow}">${logo(size)}</div>` +
        title(tall?[60,470,600,202]:[200,394,1520,226],tall?84:136,esc(e.text)) +
        `<div data-note style="${box(tall?78:495,tall?747:698,tall?564:930,tall?103:138)}${center}background:${ink};border-radius:100px;padding:12px 30px;gap:24px;color:white;letter-spacing:-.02em;font-weight:650;">
          ${fit(esc(e.address || e.name),tall?40:62)}<div style="${center}background:${mint};width:${tall?56:80}px;aspect-ratio:1;flex:none;border-radius:50%;color:${ink}">${arrow}</div></div>`;
    } else if (compare) {
      const size = tall ? 59 : 96;
      content = title(tall?[58,251,604,146]:[260,161,1400,136],tall?80:116,esc(e.text)) +
        crop(before,tall?[52,460,269,285]:[352,322,522,430],0,-4) +
        crop(focus,tall?[399,460,269,285]:[1046,322,522,430],1,4) +
        `<div data-bridge style="${box((w-size)/2,(tall?603:537)-size/2,size,size)}${center}border-radius:50%;background:${ink};color:white">${arrow}</div>` +
        (note ? noteBox(tall?[76,801,568,112]:[238,795,1444,106],tall?40:60,note) : "");
    } else {
      const intro = motion === "intro";
      const second = intro && e.text.match(/^(.+?[.!?])\s+(.+)$/);
      const heading = second ? esc(second[1]) +
        `<br><span style="font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-weight:400;color:${accent};letter-spacing:-.02em">${esc(second[2])}</span>` : esc(e.text);
      const label = tall ? [62,236,596,note ? 152 : 211] : [pad,note?257:254,699,note?312:515];
      content = title(label,tall?78:121,heading);
      if (note) content += noteBox(tall?[72,395,576,90]:[pad,598,678,142],tall?31:49,note);
      if (motion === "problem" && focus && focus[3]*ratio > focus[2]*0.5) {
        content += crop(focus,tall?[140,526,440,389]:[1005,241,650,578],0,5);
      } else {
        const phone = tall && intro;
        const location = phone ? [226,490,268,528] :
          tall ? [59,note?541:510,602,motion==="tap"?307:409] : [898,235,902,577];
        content += screen(location,phone);
      }
    }
    const wipe = `<div data-wipe style="${box(-w*.3,0,w*1.6,h)}background:${accent};transform:translateX(-105%) skewX(-12deg)"></div>`;
    return `<div style="${box(0,0,w,h)}overflow:hidden;background:${bg};color:${fg};font-family:'DM Sans',sans-serif;">
      <div style="position:absolute;inset:0;background-image:radial-gradient(${fg}1b 1.4px,transparent 1.6px);background-size:${tall?22:32}px ${tall?22:32}px;mask-image:linear-gradient(145deg,black,transparent 48%,black)"></div>
      ${decoration}${brand}${content}${wipe}</div>`;
  }

  function setup(node, e, duration) {
    const { motion, focus, ratio, event } = e.tour;
    const get = name => node.querySelector("[data-" + name + "]");
    const fit = () => {
      for (const line of node.querySelectorAll("[data-fit]")) {
        const parent = line.parentElement;
        let size = Number(line.dataset.fit);
        line.style.fontSize = size + "px";
        while (size > 12 && (line.scrollHeight > parent.clientHeight || line.scrollWidth > parent.clientWidth))
          line.style.fontSize = --size + "px";
      }
    };
    fit();
    document.fonts.ready.then(fit);
    const panels = Array.from(node.querySelectorAll("[data-panel]"));
    const port = get("window"), frame = get("frame"), page = get("page");
    const pointer = get("pointer"), highlight = get("highlight"), ripple = get("ripple");
    const title = get("title"), note = get("note"), seal = get("seal");
    const bridge = get("bridge"), orbit = get("orbit"), wipe = get("wipe");
    const w = port && parseFloat(port.style.width), h = port && parseFloat(port.style.height);
    // Interpolate the viewport in image coordinates so the focus, outline
    // and cursor share the same transform even halfway through a zoom.
    function camera(t, progress) {
      const intro = motion === "intro", scroll = motion === "scroll";
      const [x,y,rw,rh] = focus || [0,0,1,0.25];
      const base = Math.max(w,h/ratio);
      const target = Math.min(w*0.81/Math.max(rw,.02), h*0.69/(ratio*Math.max(rh,.02)));
      const zoom = intro ? 1 + progress*0.065 : clamp(target/base,1,e.portrait?1.9:3.45);
      const settle = scroll ? smooth((t-.08)/1.28) : out(t/.84);
      const width = base * (1 + (zoom-1) * (0.64 + settle*.36));
      const height = width * ratio;
      const left = clamp((x+rw/2)*width-w/2,0,width-w);
      const dest = clamp((y+rh/2)*height-h/2,0,height-h);
      const top = intro ? Math.min(height-h,progress*h*.1) :
        Math.max(0, dest-(1-settle)*h*(scroll?1.3:.21));
      page.style.transform = `translate(${-left}px,${-top}px) scale(${width/1000})`;
      frame.style.transform = `translateY(${16*(1-settle)}px) rotate(${intro?-2+progress*2:0}deg) scale(${.98+.02*progress})`;
      const bx = x*width-left, by = y*height-top;
      const show = focus && !intro && (motion === "tap" || motion === "detail" || scroll);
      const pad = e.portrait?5:9;
      highlight.style.left = bx-pad + "px";
      highlight.style.top = by-pad + "px";
      highlight.style.width = rw*width+pad*2 + "px";
      highlight.style.height = rh*height+pad*2 + "px";
      highlight.style.opacity = show ? out((t-(scroll?1.05:.42))/.35) : 0;
      ripple.style.opacity = 0;
      if (pointer) {
        const tap = out((t-.16)/(event-.16));
        const px = bx+rw*width*.79, py = by+rh*height*.72;
        const press = Math.max(0,1-Math.abs(t-event)/.14);
        pointer.style.transform = `translate(${px+w*.38*(1-tap)}px,${py+h*.6*(1-tap)}px) scale(${1-.26*press})`;
        const flash = clamp((t-event)/.52);
        ripple.style.transform = `translate(${px-50}px,${py-50}px) scale(${.18+flash*1.65})`;
        ripple.style.opacity = t < event ? 0 : 1-flash;
      }
    }
    return time => {
      const t = e.still ? duration*.8 : time, p = clamp(t/duration);
      if (port) camera(t,p);
      orbit.style.transform = `scale(${.94+p*.09})`;
      title.style.transform = `translateY(${(1-out(t/.51))*26}px)`;
      if (note) {
        const a = out((t-(motion === "finish" ? .3 : .54))/.45);
        note.style.transform = `translateY(${(1-a)*35}px)`;
        note.style.opacity = a;
      }
      if (seal) seal.style.transform = `scale(${.78+.22*out(t/.44)}) rotate(${-13*(1-out(t/.46))}deg)`;
      if (bridge) bridge.style.transform = `scale(${out((t-.24)/.32)})`;
      panels.forEach((panel, i) => {
        const start = i ? event-.25 : 0, a = out((t-start)/.55);
        panel.style.opacity = a;
        panel.style.transform = `translateY(${(1-a)*60}px) rotate(${Number(panel.dataset.tilt)*(1-p*.74)}deg) scale(${.9+.08*a+.04*p})`;
        panel.querySelector("[data-shine]").style.transform = `translateX(${(smooth((t-start-.36)/1.15)*2-1)*100}%)`;
      });
      if (!e.still) {
        const enter = e.step>1 && time<.18, leave = e.step<e.steps && duration-time<.18;
        const slide = enter ? time/.18 : leave ? (time-duration)/.18 : 1;
        wipe.style.transform = `translateX(${slide*100}%) skewX(-12deg)`;
      }
    };
  }

  window.SITE_TOUR = { markup, setup };
})();
