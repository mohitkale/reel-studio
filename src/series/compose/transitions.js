/* Scene transitions for series episodes: only pages of episodes that use one load this file,
   so other projects are unchanged. Scenes do not overlap in time, so each transition is two
   halves that meet at the cut: the end of one scene and the start of the next. The build adds
   a hidden `transition` element (last, so it runs after the others) to each scene beside such
   a cut: { type: "transition", enter: { kind, dur, color, dx, dy, s, target }, exit: { kind, dur, color } }.
   - whip: the scene flies out sideways with motion blur; the next flies in from the other side.
   - wipe: a colour panel sweeps across, covering the cut, and sweeps on.
   - zoom-through: the camera flies into the scene (it grows past us, blurring) and lands in
     the next one (it starts zoomed in and blurred, and settles).
   - match: the next scene's shared element starts where it stood in the scene before (dx, dy,
     scale s) and glides to its own place; there is no fade.
   Every value is a pure function of t, so a seek shows the same frame. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const ease = (q) => q * q * (3 - 2 * q);

  X.transition = {
    css: (p) =>
      `.${p}-twp { position: absolute; top: -10%; height: 120%; width: 140%; left: 0; z-index: 60; pointer-events: none; will-change: transform; }`,
    markup: () => "",
    setup: (node, e, c) => {
      node.style.display = "none";
      const stage = node.closest('[id$="-stage"]');
      if (!stage) return null;
      const host = stage.parentElement || stage;
      const enter = e.enter || null;
      const exit = e.exit || null;
      let panel = null;
      if ((enter && enter.kind === "wipe") || (exit && exit.kind === "wipe")) {
        panel = document.createElement("div");
        panel.className = `${c.p}-twp`;
        const col = c.color(
          (exit && exit.kind === "wipe" ? exit.color : enter && enter.color) ||
            "gradient",
          "#ff5c8a",
        );
        panel.style.background =
          col === "#ff5c8a"
            ? "linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff)"
            : col;
        panel.style.clipPath = "polygon(12% 0, 100% 0, 88% 100%, 0 100%)";
        panel.style.transform = "translateX(120%)";
        host.appendChild(panel);
      }
      const target =
        enter && enter.kind === "match" && enter.target != null
          ? document.getElementById(`${c.p}-e${enter.target}`)
          : null;
      if (target) target.style.transformOrigin = "0 0";
      stage.style.transformOrigin = "50% 50%";
      const W = +(host.getAttribute("data-width") || 1920);

      return (t) => {
        let tf = "",
          blur = 0,
          wipe = null;
        // the start of the scene: q runs 0 → 1 over the enter's duration
        if (enter && enter.dur > 0 && t < enter.dur) {
          const q = enter.continuous
            ? Math.max(0, t / enter.dur)
            : ease(Math.min(1, Math.max(0, t / enter.dur)));
          const r = 1 - q;
          if (enter.kind === "whip") {
            tf = `translateX(${(r * r * W * 0.7).toFixed(1)}px)`;
            blur = r * 28;
          } else if (enter.kind === "zoom-through") {
            tf = `scale(${(1 + (enter.subtle ? 0.09 : 0.7) * r * r).toFixed(4)})`;
            blur = r * (enter.subtle ? 3 : 18);
          } else if (enter.kind === "wipe") wipe = -q * 1.2; // the panel leaves to the left
        }
        // the end of the scene: q runs 0 → 1 to the cut
        if (exit && exit.dur > 0 && t > c.DUR - exit.dur) {
          const u = Math.min(
            1,
            Math.max(0, (t - (c.DUR - exit.dur)) / exit.dur),
          );
          const q = exit.continuous ? u : ease(u);
          if (exit.kind === "whip") {
            tf = `translateX(${(-q * q * W * 0.7).toFixed(1)}px)`;
            blur = q * 28;
          } else if (exit.kind === "zoom-through") {
            tf = `scale(${(1 + (exit.subtle ? 0.09 : exit.continuous ? 0.7 : 1.6) * q * q).toFixed(4)})`;
            blur = q * (exit.subtle ? 3 : 18);
          } else if (exit.kind === "wipe") wipe = (1 - q) * 1.2; // the panel arrives from the right
        }
        stage.style.transform = tf;
        stage.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
        if (panel)
          panel.style.transform = `translateX(${(wipe == null ? 120 : wipe * 100 - 20).toFixed(2)}%)`;
        if (target && enter.dur > 0 && t < enter.dur) {
          const q = ease(Math.min(1, Math.max(0, t / enter.dur)));
          const r = 1 - q;
          const s = 1 + ((enter.s || 1) - 1) * r;
          target.style.transform = `${target.style.transform} translate(${((enter.dx || 0) * r).toFixed(1)}px,${((enter.dy || 0) * r).toFixed(1)}px) scale(${s.toFixed(4)})`;
          target.style.opacity = "1";
        }
      };
    },
  };
})();
