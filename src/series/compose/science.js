// The same model time yields the same vector state during playback and backward seeking.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const fold = (x) => 1 - Math.abs((((x % 2) + 2) % 2) - 1);
  ext["science-board"] = {
    css: (p) =>
      `.${p}-science{display:grid;grid-template-rows:auto auto minmax(24%,1fr) auto auto;gap:.22em;box-sizing:border-box;padding:.52em .62em;background:#122735;color:#f4f3dc;border-top:.12em solid #78d5bc;font:500 var(--sz)/1.14 "DM Sans",sans-serif}.${p}-science h2{font-size:1.23em;margin:0}.${p}-science aside{color:#ffd792;font-size:.69em}.${p}-science main{min-height:0;display:grid;place-items:center}.${p}-science svg{width:100%;height:100%;min-height:0}.${p}-science ol{margin:0;padding-left:1.25em;font-size:.76em}.${p}-science footer{border-top:2px solid #699c9e;padding-top:.3em;color:#ccdddb;font-size:.59em}`,
    markup: (e, p, h) => {
      const m = e.science,
        particles = m.kind === "particles";
      const mode = particles
        ? "Illustrative motion · ideal point particles"
        : m.view === "zoom"
          ? "Changing magnification · separate scales"
          : "Linear scale · common ruler";
      const circles = (particles ? e.model.particles : m.objects)
        .map(
          (_, i) =>
            '<circle data-marker="' +
            i +
            '" r="7" fill="' +
            ["#86d5bc", "#f6b779", "#a6bdf2", "#e3a3b6"][i % 4] +
            '"/>',
        )
        .join("");
      const legend = particles
        ? ""
        : m.objects
            .map(
              (o) =>
                "<li>" +
                h.esc(o.name + " · " + o.value + " " + o.unit) +
                "</li>",
            )
            .join("");
      return (
        '<section data-science class="' +
        p +
        '-science" style="width:' +
        e.w +
        "px;height:" +
        e.h +
        "px;--sz:" +
        Math.min(e.w / 19, e.h / 20, 44) +
        'px"><h2>' +
        h.esc(e.title) +
        "</h2><aside>" +
        h.esc(mode) +
        (e.reduced ? " · held states" : "") +
        '</aside><main><svg viewBox="0 0 800 320" aria-label="' +
        h.esc(mode) +
        '"><rect x="4" y="4" width="792" height="312" rx="12" fill="#193948" stroke="#678d99" stroke-width="3"/>' +
        circles +
        "</svg></main><div><b data-event></b><ol>" +
        legend +
        "</ol></div><footer>" +
        h.esc(m.assumption) +
        "<br>" +
        h.esc(m.source) +
        "</footer></section>"
      );
    },
    setup: (node, e, c) => {
      const m = e.science,
        { steps, particles } = e.model,
        el = node.querySelector("[data-science]"),
        event = node.querySelector("[data-event]"),
        marks = [...node.querySelectorAll("[data-marker]")];
      const cues = steps.map((_, i) => c.T({ line: i + 1 }, 0));
      return (t) => {
        let i = 0;
        while (i + 1 < cues.length && t >= cues[i + 1]) i++;
        const step = steps[i];
        const begun = t >= cues[0];
        el.dataset.step = begun ? String(i) : "-1";
        event.textContent = begun
          ? step.caption + " · " + step.detail
          : "Model overview";
        if (m.kind === "particles") {
          const next = Math.min(i + 1, cues.length - 1);
          const f =
            e.reduced || next === i
              ? 0
              : Math.min(
                  1,
                  Math.max(
                    0,
                    (t - cues[i]) / Math.max(0.001, cues[next] - cues[i]),
                  ),
                );
          const seconds = m.times[i] + f * (m.times[next] - m.times[i]);
          el.dataset.seconds = String(seconds);
          particles.forEach((p, n) => {
            marks[n].setAttribute("cx", 12 + 776 * fold(p.x + p.vx * seconds));
            marks[n].setAttribute("cy", 12 + 296 * fold(p.y + p.vy * seconds));
          });
        } else {
          const width = 780 / marks.length,
            r = Math.min(135, width * 0.44);
          step.marks.forEach((m, n) => {
            const circle = marks[n];
            circle.setAttribute("cx", 10 + width * (n + 0.5));
            circle.setAttribute("cy", 160);
            circle.setAttribute("r", m.ratio <= 1 ? m.ratio * r : 0);
            circle.setAttribute("stroke", n === i ? "#ffffff" : "none");
            circle.setAttribute("stroke-width", Math.min(3, r * m.ratio * 0.1));
          });
          const legend = node.querySelectorAll("li");
          step.marks.forEach((mark, n) => {
            const obj = m.objects[n];
            legend[n].textContent =
              obj.name +
              " · " +
              obj.value +
              " " +
              obj.unit +
              (mark.ratio > 1
                ? " · exceeds view"
                : mark.ratio * r < 1
                  ? " · below pixel scale"
                  : "");
          });
        }
      };
    },
  };
})();
