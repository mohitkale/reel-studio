/* Site cards use the same seeking clock as the rest of COMPOSE. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  X["site-card"] = {
    absolute: true,
    markup(e, p, { esc }) {
      if (e.tour) return window.SITE_TOUR.markup(e, esc);
      const tall = e.portrait;
      const tint = e.step % 2 ? e.accent : e.secondary;
      const box = (x, y, w, h) =>
        `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
      const copy = (text, size) =>
        `<div data-copy="${size}" style="font-size:${size}px;line-height:1.07;letter-spacing:-.03em;white-space:normal;overflow-wrap:anywhere;text-wrap:balance">${esc(text)}</div>`;
      const name = tall ? box(80, 172, 560, 56) : box(160, 206, 620, 78);
      const headline = tall ? box(80, 248, 560, 166) : box(160, 316, 620, 340);
      const end = tall ? box(80, 424, 560, 64) : box(160, 690, 620, 110);
      const device = tall
        ? e.address ? box(263, 509, 194, 404) : box(243, 436, 234, 484)
        : box(846, 247, 904, 556);
      const align = `display:flex;align-items:center;justify-content:${tall ? "center" : "flex-start"};`;
      const badge = e.logo
        ? `<img src="${e.logo}" style="width:100%;height:100%;object-fit:contain">`
        : esc(Array.from(e.name)[0]);
      return `<div style="${tall ? box(0,0,720,1280) : box(0,0,1920,1080)}background:radial-gradient(ellipse at ${tall ? "50% 62%" : "78% 43%"},${tint}80,transparent 58%),linear-gradient(124deg,#0b1020,#151b2c);color:#fff;font-family:inherit;font-weight:750;text-align:${tall ? "center" : "left"}">
        <div style="${name}${align}gap:18px">
          <div style="flex:none;width:${tall ? 48 : 70}px;aspect-ratio:1;display:grid;place-items:center;background:white;color:#101426;overflow:hidden;font-size:32px;border-radius:22%">${badge}</div>
          <div style="max-width:${tall ? 478 : 520}px;min-width:0;height:100%;${align}">${copy(e.name, tall ? 30 : 44)}</div>
        </div>
        <div style="${headline}${align}">${copy(e.text, tall ? 58 : 94)}</div>
        ${e.address ? `<div style="${end}${align}color:#f4f7ff;font-weight:550">${copy(e.address, tall ? 30 : 44)}</div>` : ""}
        <div data-device style="${device}box-sizing:border-box;background:#e9eef5;padding:${tall ? "7px" : "30px 9px 9px"};border-radius:${tall ? 28 : 20}px;box-shadow:0 25px 65px #0007,0 0 0 2px #ffffff55">
          ${tall ? "" : `<div style="${box(19,11,9,9)}border-radius:100%;background:#64748b;box-shadow:16px 0 #94a3b8,32px 0 #b7c4d7"></div>`}
          <img src="${e.picture}" style="display:block;width:100%;height:100%;object-fit:contain;background:white;border-radius:${tall ? 21 : 10}px">
        </div>
        <div style="${tall ? box(162, 956, 396, 6) : box(160, 847, 414, 8)}display:flex;gap:9px">
          ${Array.from({length:e.steps}, (_, i) => `<div style="flex:1;border-radius:9px;background:${i < e.step ? "#ffffff" : "#ffffff35"}"></div>`).join("")}
        </div>
      </div>`;
    },
    setup(node, e, { DUR }) {
      if (e.tour) return window.SITE_TOUR.setup(node, e, DUR);
      const device = node.querySelector("[data-device]");
      const fit = () => {
        for (const line of node.querySelectorAll("[data-copy]")) {
          const parent = line.parentElement;
          let size = Number(line.dataset.copy);
          line.style.fontSize = size + "px";
          while (size > 12 && (line.scrollHeight > parent.clientHeight || line.scrollWidth > parent.clientWidth))
            line.style.fontSize = --size + "px";
        }
      };
      fit();
      document.fonts.ready.then(fit);
      if (e.still) return;
      return (t) => {
        const progress = Math.max(0, Math.min(1, t / DUR));
        const offset = (e.step % 2 ? 1 : -1) * (1 - progress) ** 3;
        device.style.transform = `translateY(${10 * offset}px) rotate(${1.4 * offset}deg) scale(${0.97 + 0.03 * progress})`;
      };
    },
  };
})();
