/* Frames for 9:16 and 1:1 series episodes (only their pages load this file).
   A compose scene built for such a frame carries spec.frame = { mode, k, x, y, w, h, view }:
   - "window": the whole 1920 x 1080 scene, scaled by k with its top-left at (x, y); where it
     does not fill the frame, its top and bottom edges fade into the backdrop colour.
   - "native": the backdrop (and anything on the world layer) covers the frame the same way,
     and the screen elements, laid out on the frame's canvas, sit on top.
   frame.screen { k, x, y } moves the screen elements into their own box (a recipe's canvas
   scaled up to the frame; a skit's titles and diagrams fitted above its stage).
   Speech bubbles stay inside the visible part of the stage (view: [x0, x1] stage pixels). */
(function () {
  const base = window.COMPOSE;
  window.COMPOSE = function (ID, spec) {
    base(ID, spec);
    const F = spec && spec.frame;
    if (!F) return;
    const root =
      document.querySelector(`#${ID}-stage`) ||
      document.querySelector(`#${ID}-root`);
    const p = ID + "c";
    const blk = root.querySelector(`#${p}-blk`);
    const box = document.createElement("div");
    box.setAttribute("data-aspect-box", F.mode);
    // Illustrated sets include overscan. Let the outer stage crop the moving
    // world, so a close shot can use the full height of a portrait frame.
    const fullHeight = spec.set?.type?.startsWith("skit-");
    const fade =
      !fullHeight && F.mode === "window" && 1080 * F.k < F.h - 1
        ? "-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 7%,#000 93%,transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 7%,#000 93%,transparent 100%);"
        : "";
    box.style.cssText = `position:absolute;left:${F.x}px;top:${F.y}px;width:1920px;height:1080px;transform:scale(${F.k});transform-origin:0 0;overflow:${fullHeight ? "visible" : "hidden"};${fade}`;
    // screen elements (and grid labels) get their own box when the frame says where
    const S = F.screen;
    const onScreen = (el) =>
      !!S &&
      (el.classList.contains(`${p}-el`) ||
        el.classList.contains(`${p}-glabel`));
    const scr = document.createElement("div");
    if (S) {
      scr.setAttribute("data-aspect-screen", "");
      scr.style.cssText = `position:absolute;left:${S.x}px;top:${S.y}px;width:${F.w / S.k}px;height:${F.h / S.k}px;transform:scale(${S.k});transform-origin:0 0`;
    }
    Array.from(root.children).forEach((el) => {
      if (el === blk) return;
      (onScreen(el) ? scr : box).appendChild(el);
    });
    root.insertBefore(box, root.firstChild);
    if (S) root.insertBefore(scr, blk);

    const bubbles = Array.from(root.querySelectorAll("[data-bub]"));
    const tl = window.__timelines[ID];
    if (!bubbles.length || !F.view || !tl) return;
    const [v0, v1] = F.view;
    const keepIn = () =>
      bubbles.forEach((b) => {
        const m = /^translate\((-?[\d.]+)px, (-?[\d.]+)px\)(.*)$/.exec(
          b.style.transform,
        );
        if (!m) return;
        const half = b.offsetWidth / 2 + 16;
        const x = Math.min(v1 - half, Math.max(v0 + half, +m[1]));
        if (Math.abs(x - m[1]) > 0.05)
          b.style.transform = `translate(${x.toFixed(1)}px, ${m[2]}px)${m[3]}`;
      });
    tl.eventCallback("onUpdate", keepIn);
    keepIn();
  };
})();
