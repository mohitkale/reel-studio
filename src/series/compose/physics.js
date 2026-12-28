/* A paused SVG stage. All transforms, shadows and impact lines are sampled
   from the same local scene time, including when seeking backwards. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const ink = "#172643";
  function sprite({ kind, w, h }, i) {
    if (kind === "ball")
      return `<g transform="scale(${w / 80})">
        <circle r="40" fill="#ff644b"/>
        <path d="M-38 -10Q0 26 38 -10L39 2Q0 40 -39 2Z" fill="#ffdb78" stroke-width="3"/>
        <path d="M-24 -18Q-19 -26 -9 -27" stroke="#fff4dd" stroke-width="7"/>
      </g>`;
    const box = `x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5"`;
    if (kind === "tile")
      return `<rect ${box} fill="${i % 2 ? "#5ce1cf" : "#ffe084"}"/>
        <path d="M-8 0H8"/>${[-44,-28,28,44].map(y => `<circle cy="${y}" r="3" stroke="none" fill="${ink}"/>`).join("")}`;
    return `<rect ${box} fill="${i % 2 ? "#ffc55f" : "#54d1c7"}"/>
      <path d="M-25 -25H25V25H-25ZM-25 25L25 -25M-25 -25L25 25" fill="none" stroke-width="4"/>
      <path d="M-29 -29H28" stroke="#fff" opacity=".6"/>`;
  }
  X.physics = {
    absolute: true,
    layer: "world",
    markup({ motion, floor, scale }) {
      const { shapes, pivot } = motion;
      const rays = Array.from({ length: 8 }, (_, i) =>
        `<path transform="rotate(${45 * i})" d="M0 -21V-43"/>`).join("");
      return `<svg width="1920" height="1080" aria-hidden="true">
        <g transform="translate(960 ${floor}) scale(${scale}) translate(-300 0)"
          stroke="${ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
          <rect x="-9" width="618" height="13" rx="6" fill="#f6f3db"/>
          ${shapes.map(s => `<ellipse data-shadow cy="-1" rx="${s.w / 2}" ry="5" fill="${ink}" stroke="none"/>`).join("")}
          ${pivot ? `<line data-rope x1="${pivot.x}" y1="${pivot.y}"/><circle cx="${pivot.x}" cy="${pivot.y}" r="10" fill="#ffc55f"/>` : ""}
          ${shapes.map((s, i) => `<g data-body>${sprite(s, i)}</g>`).join("")}
          <g data-hit opacity="0" stroke="#ffaf25" stroke-width="7">${rays}</g>
        </g></svg>`;
    },
    setup(node, { motion }) {
      const { frames, fps, shapes, hits, at } = motion;
      const bodies = node.querySelectorAll("[data-body]");
      const shadows = node.querySelectorAll("[data-shadow]");
      const rope = node.querySelector("[data-rope]");
      const flash = node.querySelector("[data-hit]");
      return (t) => {
        const time = Math.max(0, (t - at) * fps);
        const k = Math.min(Math.floor(time), frames.length - 1);
        const a = frames[k], b = frames[k + 1] || a;
        const sample = (i) => a[i] + (b[i] - a[i]) * (time - k);
        bodies.forEach((body, i) => {
          const x = sample(i * 3), y = sample(i * 3 + 1);
          body.setAttribute("transform", `translate(${x} ${y}) rotate(${sample(i * 3 + 2)})`);
          shadows[i].setAttribute("cx", x);
          shadows[i].setAttribute("opacity", 0.26 / (1 + Math.max(0, -y - shapes[i].h / 2) / 90));
          if (i === 0 && rope) {
            rope.setAttribute("x2", x);
            rope.setAttribute("y2", y);
          }
        });
        const hit = hits.find(h => time >= h.tick && time < h.tick + 7);
        const progress = hit ? (time - hit.tick) / 7 : 1;
        flash.setAttribute("opacity", 1 - progress);
        flash.setAttribute("transform", hit ? `translate(${hit.x} ${hit.y}) scale(${0.6 + progress})` : "");
      };
    },
  };
})();
