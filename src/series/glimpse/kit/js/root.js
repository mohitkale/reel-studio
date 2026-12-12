/* Glimpse series root timeline (inlined into index.html): bg glows, grain, captions, series mark. Pure function of t.
   episode.json: { mark: "S1 · E01 · THE NAPKIN", noCaps: ["t06"], glows: { t01: ["#hex", "#hex", 0.16] }, markFrom: "s02", markTo: "s14",
                   hud: [{ label: "DAY", keys: [["s03", 1], ["s06", 14]], prefix: "", suffix: "" }] }  (HUD shows with the mark;
                   each key counts up from the previous value starting 0.8 s into that scene) */
(function () {
  window.__timelines = window.__timelines || {};
  const $ = (s) => document.querySelector(s);
  const TLN = window.TIMELINE, EP = window.EPISODE || {}, TOTAL = TLN.total + (EP.loop ? 0 : 0.05), K = window.KIT;
  const tl = gsap.timeline({ paused: true });

  { // deterministic grain
    const c = $("#grain"), g = c.getContext("2d"), img = g.createImageData(c.width, c.height);
    let s = 0x9e3779b9;
    for (let i = 0; i < img.data.length; i += 4) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const v = (s >>> 0) % 256; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); c.style.width = "2320px"; c.style.height = "1480px";
  }

  // captions: lines split into <= 52-char phrases, timed by character share
  const CAPS = [], NO = new Set(EP.noCaps || []);
  const split = (txt) => {
    if (txt.length <= 52) return [txt];
    const out = []; let cur = "";
    for (const p of txt.split(/(?<=[,.:;?])\s+/)) { if ((cur + " " + p).trim().length > 52 && cur) { out.push(cur.trim()); cur = p; } else cur = (cur + " " + p).trim(); }
    if (cur) out.push(cur.trim());
    return out.flatMap((o) => (o.length > 58 ? (() => { const w = o.split(" "), h = Math.ceil(w.length / 2); return [w.slice(0, h).join(" "), w.slice(h).join(" ")]; })() : [o]));
  };
  // Use provider times only when each displayed token matches in order. A say
  // override can have different words, so preserve the original display timing there.
  window.seriesCaptionPhrases = (ln) => {
    const chunks=split(ln.text), norm=w=>w.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,"");
    const tokens=chunks.flatMap(c=>c.split(" ")), ws=ln.words;
    const aligned=ws && ws.length===tokens.length && tokens.every((w,i)=>norm(w)===norm(ws[i].text));
    const total=chunks.reduce((n,c)=>n+c.length,0);let start=ln.start, index=0;
    return chunks.map((c,j)=>{
      const parts=c.split(" "), end=aligned?(j===chunks.length-1?ln.end:ln.start+ws[index+parts.length].startSeconds):start+(ln.end-ln.start)*c.length/total;
      let k=0;const words=parts.map(w=>{const at=aligned?ln.start+ws[index].startSeconds:start+(end-start)*k/c.length;index++;k+=w.length+1;return {w,at};});
      const phrase={s:start,e:end,text:c,words,who:ln.who};start=end;return phrase;
    });
  };
  TLN.scenes.forEach(s=>!NO.has(s.id)&&s.lines.forEach(ln=>window.seriesCaptionPhrases(ln).forEach(p=>CAPS.push([p.s,p.e,p.text]))));

  const GL = TLN.scenes.map((s) => [s.start, (EP.glows && EP.glows[s.id]) || ["#3b4bd9", "#ff5c8a", 0.14]]);
  const cap = $("#cap"), capW = $("#cap-wrap"), g1 = $("#bg-g1"), g2 = $("#bg-g2"), grain = $("#grain"), mark = $("#mark");
  const markFrom = EP.markFrom ? TLN.scenes.find((s) => s.id === EP.markFrom).start : 1e9;
  const markTo = EP.markTo ? TLN.scenes.find((s) => s.id === EP.markTo).start : TOTAL;
  const HUD = (EP.hud || []).map((h, i) => ({ el: $(`#hv${i}`), pre: h.prefix || "", suf: h.suffix || "",
    keys: h.keys.map(([id, v, off]) => [TLN.scenes.find((s) => s.id === id).start + (off == null ? 0.8 : off), v]) }));
  const hudBox = $("#hud");
  let lastCap = null, lastGl = null;
  const render = (t) => {
    let txt = "", a = 0;
    for (const [s, e, c] of CAPS) if (t >= s - 0.05 && t < e + 0.15) { txt = c; a = Math.min(1, (t - s + 0.05) / 0.1, (e + 0.15 - t) / 0.1); }
    if (txt !== lastCap) { cap.textContent = txt; lastCap = txt; }
    // GSAP visits sibling tweens in reverse order on a backward seek. Build and style
    // the same caption nodes in a single update in either playback direction.
    window.seriesCaptionWords?.(t);
    window.seriesCaptionStyle?.(t);
    capW.style.opacity = txt ? Math.max(0, a).toFixed(3) : 0;
    let gl = GL[0][1]; for (const [st, c] of GL) if (t >= st) gl = c;
    if (gl !== lastGl) { g1.style.background = gl[0]; g2.style.background = gl[1]; lastGl = gl; }
    const base = gl[2] == null ? 0.14 : gl[2];
    g1.style.opacity = (base + 0.04 * Math.sin(t * 0.4)).toFixed(3); g2.style.opacity = (base * 0.8 + 0.04 * Math.cos(t * 0.33)).toFixed(3);
    g1.style.transform = `translate(${(Math.sin(t * 0.13) * 140).toFixed(1)}px, ${(Math.cos(t * 0.11) * 90).toFixed(1)}px)`;
    g2.style.transform = `translate(${(Math.cos(t * 0.12) * 140).toFixed(1)}px, ${(Math.sin(t * 0.15) * 90).toFixed(1)}px)`;
    const f = Math.floor(t * 30 + 1e-6), h = Math.imul(f + 1, 2654435761) >>> 0;
    grain.style.transform = `translate(${(h % 200) - 100}px, ${((h >>> 8) % 200) - 100}px)`;
    const mo = (K.tw(t, markFrom, markFrom + 0.6) * (1 - K.tw(t, markTo - 0.5, markTo))).toFixed(3);
    mark.style.opacity = mo; if (hudBox) hudBox.style.opacity = mo;
    HUD.forEach((h) => {
      let v = 0, prev = 0; for (const [kt, kv] of h.keys) { if (t >= kt) { v = typeof kv === "number" ? prev + (kv - prev) * K.tw(t, kt, kt + 1.2) : kv; prev = kv; } }
      const s = h.pre + (typeof v === "number" ? Math.round(v).toLocaleString("en-US") : v) + h.suf;
      if (h.el.textContent !== s) h.el.textContent = s;
    });
  };
  const o = { t: 0 };
  tl.fromTo(o, { t: 0 }, { t: TOTAL, duration: TOTAL, ease: "none", immediateRender: false, onUpdate: () => render(o.t) }, 0);
  render(0);
  window.__timelines["main"] = tl;
})();
