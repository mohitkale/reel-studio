// Preschool activity board. The answer follows the measured narration cue.
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const colors = {
    red: "#B6373A",
    blue: "#2864AA",
    green: "#277552",
    gold: "#B87513",
    purple: "#804990",
  };
  const shapes = {
    circle: '<circle cx="32" cy="32" r="26"/>',
    square: '<rect x="7" y="7" width="50" height="50" rx="4"/>',
    triangle: '<path d="M32 5 60 57H4Z"/>',
    star: '<path d="m32 3 9 18 20 3-15 15 4 21-18-10-18 10 4-21L3 24l20-3Z"/>',
    leaf: '<path d="M6 53Q4 8 59 5Q60 51 6 53Z"/>',
  };
  X.learning = {
    css: (p) =>
      `.${p}-learn{width:100%;box-sizing:border-box;text-align:center;color:#17283A;background:#FAF5DD;border:5px solid #244957;border-radius:30px;padding:14px 24px;font:700 48px/1.1 sans-serif}.${p}-objects{display:flex;align-items:center;justify-content:center;gap:18px;min-height:90px}.${p}-objects svg{height:104px;width:104px}.${p}-objects span{font-size:54px;padding:8px 16px}.${p}-answer{min-height:1.2em;font-size:60px}`,
    markup: (e, p, h) => {
      const a = e.activity;
      const objects =
        a.kind === "count"
          ? Array(a.count).fill(a.object)
          : a.kind === "shapes"
            ? a.objects
            : [];
      const row =
        a.kind === "choice"
          ? a.choices.map((c) => `<span>${h.esc(c.label)}</span>`).join("")
          : objects
              .map(
                (o, i) =>
                  `<svg ${e.largeObjects ? 'style="height:210px;width:210px;min-width:0"' : ""} data-learning-object="${i}" role="img" aria-label="${h.esc(o.color + " " + o.shape)}" viewBox="0 0 64 64" fill="${colors[o.color]}">${shapes[o.shape]}</svg>`,
              )
              .join("");
      const label =
        a.kind === "choice"
          ? a.choices[a.selected].label
          : a.kind === "count"
            ? String(a.count)
            : e.answer;
      return `<div class="${p}-learn" style="width:${e.w}px"><div class="${p}-objects">${row}</div><div data-learning-answer class="${p}-answer" style="visibility:hidden">${h.esc(label)}</div></div>`;
    },
    setup: (node, e, c) => {
      const answer = node.querySelector("[data-learning-answer]"),
        at = c.T(e.revealAt, 2);
      return (t) => {
        answer.style.visibility = t >= at ? "visible" : "hidden";
      };
    },
  };
})();
