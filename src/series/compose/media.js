/* The `media` element: a user image or a short muted clip in a box, for series episodes that
   show one (only their pages load this file, so other projects are unchanged).
   { type: "media", src, x, y, w, h, fit, frame, move, amount, focus, caption, start }
   The build sets `src` to the file's URL in the project. A clip plays from when the element
   appears: in a project the build has cut it into JPEG frames (`frames: { dir, n, fps }`) and
   the element shows the frame for t (a <video> in a scene upsets HyperFrames' scene timing,
   and frames are seek-safe); in a preview (window.SERIES_PREVIEW) it is a <video> the build
   wrote into the scene (`ref`), seeked here. Ken Burns runs over the time the element shows,
   as a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const size = (e) =>
    e.frame === "phone"
      ? { w: e.w || 400, h: e.h || 820 }
      : { w: e.w || 960, h: e.h || 540 };

  X.media = {
    css: (p) => `
      .${p}-md { position: absolute; left: 0; top: 0; }
      .${p}-mdbox { position: relative; overflow: hidden; background: #0d1018; }
      .${p}-mdbox > img, .${p}-mdbox [data-mdseq] > img, .${p}-mdbox > video { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; transform-origin: 50% 50%; }
      .${p}-mdbar { height: 46px; display: flex; align-items: center; gap: 10px; padding: 0 18px; background: #1b2030; border-radius: 18px 18px 0 0; }
      .${p}-mdbar i { width: 13px; height: 13px; border-radius: 50%; background: #3a4152; }
      .${p}-mdbar i:nth-child(1) { background: #ff5f57; } .${p}-mdbar i:nth-child(2) { background: #febc2e; } .${p}-mdbar i:nth-child(3) { background: #28c840; }
      .${p}-mdbar b { flex: 1; height: 24px; margin-left: 14px; border-radius: 12px; background: #0d1018; }
      .${p}-mdphone { padding: 18px; border-radius: 64px; background: #05060a; border: 3px solid #2a3040; box-shadow: 0 40px 80px rgba(0,0,0,0.55); }
      .${p}-mdcap { position: absolute; left: 0; text-align: center; font-size: 34px; color: #f2f3f7; text-shadow: 0 2px 8px rgba(0,0,0,0.8); }`,
    markup: (e, p, h) => {
      const { w, h: ht } = size(e);
      const fit = e.fit === "contain" ? "contain" : "cover";
      const pos = e.focus
        ? `${(e.focus[0] * 100).toFixed(1)}% ${(e.focus[1] * 100).toFixed(1)}%`
        : "50% 50%";
      const pad = (i) => String(i + 1).padStart(4, "0");
      const inner = e.frames
        ? `<div data-mdseq style="position:absolute;inset:0">${Array.from(
            { length: e.frames.n },
            (_, i) =>
              `<img src="${h.esc(e.frames.dir)}/${pad(i)}.jpg" alt="" decoding="sync" style="display:${i ? "none" : "block"};object-fit:${fit};object-position:${pos}" />`,
          ).join("")}</div>`
        : e.ref
          ? ""
          : `<img src="${h.esc(e.src)}" alt="" style="object-fit:${fit};object-position:${pos}" />`;
      const radius =
        e.frame === "none"
          ? 0
          : e.frame === "browser"
            ? "0 0 18px 18px"
            : e.frame === "phone"
              ? "46px"
              : "24px";
      const box = `<div class="${p}-mdbox" data-mdbox style="width:${w}px;height:${ht}px;border-radius:${typeof radius === "number" ? radius + "px" : radius}">${inner}</div>`;
      const framed =
        e.frame === "browser"
          ? `<div style="box-shadow:0 40px 80px rgba(0,0,0,0.5);border-radius:18px"><div class="${p}-mdbar"><i></i><i></i><i></i><b></b></div>${box}</div>`
          : e.frame === "phone"
            ? `<div class="${p}-mdphone">${box}</div>`
            : `<div style="border-radius:24px;box-shadow:${e.frame === "none" ? "none" : "0 30px 70px rgba(0,0,0,0.5)"}">${box}</div>`;
      const below =
        (e.frame === "browser" ? 46 : 0) + (e.frame === "phone" ? 36 : 0);
      const cap = e.caption
        ? `<div class="${p}-mdcap" style="top:${ht + below + 22}px;width:${w + (e.frame === "phone" ? 36 : 0)}px">${h.esc(e.caption)}</div>`
        : "";
      return `<div class="${p}-md">${framed}${cap}</div>`;
    },
    setup: (node, e, c) => {
      const box = node.querySelector("[data-mdbox]");
      let media = box && box.firstElementChild;
      const seq = e.frames ? Array.from(media.children) : null;
      const video = e.ref ? document.getElementById(e.ref) : null;
      if (video && box) {
        video.style.cssText = `object-fit:${e.fit === "contain" ? "contain" : "cover"};${e.focus ? `object-position:${(e.focus[0] * 100).toFixed(1)}% ${(e.focus[1] * 100).toFixed(1)}%` : ""}`;
        box.appendChild(video);
        media = video;
      }
      const move = e.move || (e.ref || e.frames ? "none" : "zoom-in");
      const amt = e.amount || 0.12;
      const t1 = Math.min(c.tOut, c.DUR);
      const [fx, fy] = e.focus || [0.5, 0.5];
      if (media && move !== "none")
        media.style.transformOrigin = `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`;
      const start = e.start || 0;
      let shown = 0;
      return (t) => {
        if (seq) {
          const i = Math.min(
            seq.length - 1,
            Math.max(0, Math.floor((t - c.tIn) * e.frames.fps + 1e-6)),
          );
          if (i !== shown) {
            seq[shown].style.display = "none";
            seq[i].style.display = "block";
            shown = i;
          }
        }
        if (media && move !== "none") {
          const k = c.tw(t, c.tIn, Math.max(c.tIn + 0.5, t1), c.E.lin);
          let s = 1 + amt,
            dx = 0,
            dy = 0;
          if (move === "zoom-in") s = 1 + amt * k;
          else if (move === "zoom-out") s = 1 + amt * (1 - k);
          // a pan: zoomed in by the amount, sliding across its spare width
          else if (move === "pan-left") dx = (0.5 - k) * amt * 100;
          else if (move === "pan-right") dx = (k - 0.5) * amt * 100;
          else if (move === "pan-up") dy = (0.5 - k) * amt * 100;
          else if (move === "pan-down") dy = (k - 0.5) * amt * 100;
          media.style.transform = `translate(${dx.toFixed(3)}%,${dy.toFixed(3)}%) scale(${s.toFixed(4)})`;
        }
        if (video && window.SERIES_PREVIEW) {
          const want = Math.min(
            e.trimEnd ? Math.max(start, e.trimEnd - 1 / 30) : Infinity,
            Math.max(0, t - c.tIn) + start,
          );
          if (Math.abs(video.currentTime - want) > 0.04) {
            try {
              video.currentTime = want;
            } catch {
              /* not loaded yet */
            }
          }
        }
      };
    },
  };
})();
