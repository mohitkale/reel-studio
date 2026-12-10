// The browser samples the precomputed tick table. Render resolution and playback fps
// never enter the model and a seek does not run any random draws.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  function diagram(exp) {
    const size = exp.kind === "traffic" ? exp.cells : exp.population;
    const ring = exp.kind === "rumour";
    const cells = Array.from({ length: size }, (_, i) => {
      const angle = (Math.PI * 2 * i) / size;
      const x = ring
        ? 360 + 255 * Math.cos(angle)
        : exp.kind === "traffic"
          ? 30 + (660 * i) / Math.max(1, size - 1)
          : 40 + (i % 16) * 42;
      const y = ring
        ? 85 + 67 * Math.sin(angle)
        : exp.kind === "traffic"
          ? 80
          : 24 + Math.floor(i / 16) * 35;
      return (
        '<circle data-agent cx="' +
        x.toFixed(2) +
        '" cy="' +
        y.toFixed(2) +
        '" r="' +
        (size > 30 ? 6 : 10) +
        '" stroke="#244852" stroke-width="2"/>'
      );
    }).join("");
    const route = ring
      ? '<ellipse cx="360" cy="85" rx="255" ry="67" fill="none" stroke="#90a7a1" stroke-width="4"/>'
      : exp.kind === "traffic"
        ? '<path d="M10 80H710" stroke="#90a7a1" stroke-width="12"/>'
        : "";
    return (
      '<svg aria-label="Model population" viewBox="0 0 720 167" style="display:block;min-height:0;flex:1 1 0;width:100%;max-height:45%">' +
      route +
      cells +
      "</svg>"
    );
  }
  ext["experiment-board"] = {
    css: (p) =>
      `.${p}-exp{box-sizing:border-box;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:.35em;background:#eff2e7;border-top:.15em solid #3a7674;color:#183747;padding:.6em .75em;font:600 var(--sz)/1.14 "DM Sans",sans-serif;overflow:hidden}.${p}-exp header{font-size:1.08em}.${p}-readout{font-size:.65em;color:#315859}.${p}-meters{min-height:0;display:flex;flex-direction:column;justify-content:center;gap:.35em}.${p}-meter{display:grid;grid-template-columns:1fr auto;font-size:.8em}.${p}-meter i{grid-column:1/-1;display:block;height:.21em;border-radius:.08em;background:#1b7674}.${p}-meter:nth-child(2) i{background:#bb6842}.${p}-meter:nth-child(3) i{background:#525b87}.${p}-exp footer{font-size:.50em;border-top:2px solid #8faaa1;padding-top:.4em}`,
    markup: (e, p, h) =>
      '<div class="' +
      p +
      '-exp" data-experiment style="width:' +
      e.w +
      "px;height:" +
      e.h +
      "px;--sz:" +
      Math.min(e.w / 14, e.h / 10, 72) +
      'px"><header>' +
      h.esc(e.title) +
      '</header><div class="' +
      p +
      '-readout" data-model-time></div><div class="' +
      p +
      '-meters">' +
      diagram(e.experiment) +
      e.model.labels
        .map(
          (label) =>
            '<div class="' +
            p +
            '-meter"><span>' +
            h.esc(label) +
            "</span><b></b><i></i></div>",
        )
        .join("") +
      "</div><footer>Illustrative model · " +
      h.esc(e.model.measure) +
      " · seed " +
      e.experiment.seed +
      "<br>" +
      h.esc(e.model.assumptions) +
      "</footer></div>",
    setup: (node, e, c) => {
      const bars = [...node.querySelectorAll("i")],
        values = [...node.querySelectorAll("b")],
        time = node.querySelector("[data-model-time]");
      time.dataset.start = String(c.tIn);
      time.dataset.end = String(c.DUR);
      const agents = [...node.querySelectorAll("[data-agent]")];
      return (t) => {
        const progress = Math.max(
          0,
          Math.min(1, (t - c.tIn) / Math.max(0.01, c.DUR - c.tIn)),
        );
        const index = Math.min(
            e.model.series.length - 1,
            Math.floor(progress * e.model.series.length),
          ),
          row = e.model.series[index];
        agents.forEach((n, i) => {
          const state = row.sites
            ? Number(row.sites[i])
            : i < row.values[0]
              ? 0
              : i < row.values[0] + row.values[1]
                ? 1
                : 2;
          n.setAttribute("fill", ["#f5f4e7", "#b85d32", "#236a72"][state]);
          n.setAttribute("stroke-dasharray", state === 0 ? "3 2" : "none");
        });
        time.dataset.tick = String(row.tick);
        time.textContent =
          "Tick " +
          row.tick +
          " · " +
          (row.tick < e.experiment.change.tick
            ? "Before change"
            : "Change applied") +
          " · " +
          e.model.intervention;
        row.values.forEach((v, i) => {
          values[i].textContent = String(v);
          bars[i].style.width = (100 * v) / e.experiment.population + "%";
        });
      };
    },
  };
})();
