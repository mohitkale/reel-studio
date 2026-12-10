// The browser samples the precomputed tick table. Render resolution and playback fps
// never enter the model and a seek does not run any random draws.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  ext["experiment-board"] = {
    css: (p) =>
      `.${p}-exp{box-sizing:border-box;display:grid;grid-template-rows:auto auto 1fr auto;gap:.35em;background:#eff2e7;border-top:.15em solid #3a7674;color:#183747;padding:.6em .75em;font:600 var(--sz)/1.14 "DM Sans",sans-serif;overflow:hidden}.${p}-exp header{font-size:1.08em}.${p}-readout{font-size:.65em;color:#315859}.${p}-meters{display:flex;flex-direction:column;justify-content:center;gap:.35em}.${p}-meter{display:grid;grid-template-columns:1fr auto;font-size:.8em}.${p}-meter i{grid-column:1/-1;display:block;height:.21em;border-radius:.08em;background:#1b7674}.${p}-meter:nth-child(2) i{background:#bb6842}.${p}-meter:nth-child(3) i{background:#525b87}.${p}-exp footer{font-size:.50em;border-top:2px solid #8faaa1;padding-top:.4em}`,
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
