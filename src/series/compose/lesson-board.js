// Every board update is a function of the local scene clock, including backwards seeks.
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  function graph(data, h) {
    const loX = Math.min(0, ...data.x),
      hiX = Math.max(1, ...data.x),
      loY = Math.min(0, ...data.y),
      hiY = Math.max(1, ...data.y);
    const x = (v) => 95 + ((v - loX) / (hiX - loX)) * 740,
      y = (v) => 250 - ((v - loY) / (hiY - loY)) * 185;
    const points = data.x
      .map(
        (v, i) =>
          '<g data-point="' +
          i +
          '">' +
          (i
            ? '<path d="M' +
              x(data.x[i - 1]) +
              " " +
              y(data.y[i - 1]) +
              " L" +
              x(v) +
              " " +
              y(data.y[i]) +
              '" stroke="#177069" stroke-width="5"/>'
            : "") +
          '<circle cx="' +
          x(v) +
          '" cy="' +
          y(data.y[i]) +
          '" r="9" fill="#b25132"/></g>',
      )
      .join("");
    return (
      '<svg viewBox="0 0 940 320" role="img" aria-label="' +
      h.esc(data.yLabel + " by " + data.xLabel) +
      '"><g fill="#173849" font-size="30"><path d="M95 ' +
      y(0) +
      "H850 M" +
      x(0) +
      ' 50V250" stroke="#234756" stroke-width="3"/><text x="8" y="45">' +
      h.esc(data.yLabel) +
      '</text><text text-anchor="end" x="896" y="310">' +
      h.esc(data.xLabel) +
      '</text><text x="48" y="76">' +
      hiY +
      '</text><text x="48" y="255">' +
      loY +
      '</text><text x="95" y="283">' +
      loX +
      '</text><text x="799" y="283">' +
      hiX +
      "</text></g>" +
      points +
      "</svg>"
    );
  }
  X["lesson-board"] = {
    css: (p) =>
      `.${p}-work{box-sizing:border-box;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:.35em;padding:.62em .72em;border-top:.14em solid #2c756d;background:#f5f1e4;color:#193747;font:550 var(--lesson-size)/1.12 "DM Sans",sans-serif;overflow:hidden}.${p}-work h2{font:700 1.12em/1.04 "DM Sans",sans-serif;margin:0;overflow-wrap:anywhere}.${p}-diagram{min-height:0;display:flex;align-items:center;justify-content:center}.${p}-diagram svg{max-width:100%;max-height:100%;width:100%}.${p}-step{border-top:3px solid #79958e;padding-top:.35em;min-height:2.55em;overflow-wrap:anywhere}.${p}-step small{font-size:.52em;display:block;color:#355f60;font-weight:700;text-transform:uppercase;letter-spacing:.035em}.${p}-step strong{display:block;padding-top:.2em;font-size:.84em}.${p}-piece{box-sizing:border-box;display:grid;place-content:center;border:3px solid #28554f;background:#d0dfc9;min-width:0;height:70%;font-size:.7em;text-align:center}.${p}-step code{display:block;font:.65em/1.2 monospace;color:#2a686c;margin-top:.25em;overflow-wrap:anywhere}.${p}-piece:nth-child(even){background:#f1d3a7}.${p}-work:has(.${p}-diagram:empty){grid-template-rows:auto 1fr}.${p}-diagram:empty{display:none}.${p}-work:has(.${p}-diagram:empty) .${p}-step{align-self:center;font-size:1.38em}`,
    markup: (e, p, h) => {
      const l = e.lesson;
      let figure = "";
      if (l.plot) figure = graph(l.plot, h);
      if (l.area)
        figure = l.area.widths
          .map(
            (w) =>
              '<div class="' +
              p +
              '-piece" style="flex:' +
              w +
              '">' +
              h.esc(
                w +
                  " " +
                  l.area.unit +
                  " × " +
                  l.area.height +
                  " " +
                  l.area.unit,
              ) +
              "</div>",
          )
          .join("");
      const pages = l.steps
        .map(
          (s, i) =>
            '<div data-lesson-step="' +
            i +
            '" ' +
            (s.line === l.answerLine ? "data-practice-answer " : "") +
            "hidden><small>" +
            h.esc((s.unchecked ? "Unchecked · " : "") + s.title) +
            "</small><strong>" +
            h.esc(s.text) +
            "</strong>" +
            (s.detail ? "<code>" + h.esc(s.detail) + "</code>" : "") +
            "</div>",
        )
        .join("");
      return (
        '<section class="' +
        p +
        '-work" data-lesson-board style="--lesson-size:' +
        Math.min(80, e.w / 13, e.h / 10) +
        "px;width:" +
        e.w +
        "px;height:" +
        e.h +
        'px"><h2>' +
        h.esc(l.question) +
        '</h2><div class="' +
        p +
        '-diagram">' +
        figure +
        '</div><div class="' +
        p +
        '-step"><div data-lesson-prompt><small>Question</small><strong>Take a moment to work it out.</strong></div>' +
        pages +
        "</div></section>"
      );
    },
    setup: (node, e, c) => {
      const steps = [...node.querySelectorAll("[data-lesson-step]")],
        points = [...node.querySelectorAll("[data-point]")],
        prompt = node.querySelector("[data-lesson-prompt]");
      const times = e.lesson.steps.map((s) => c.T({ line: s.line }, Infinity));
      return (t) => {
        let active = -1;
        times.forEach((v, i) => {
          if (t >= v) active = i;
        });
        prompt.hidden = active >= 0;
        steps.forEach((el, i) => {
          el.hidden = i !== active;
        });
        points.forEach((el, i) => {
          el.style.visibility = i <= active ? "visible" : "hidden";
        });
      };
    },
  };
})();
