/* SKIT PLUS: stickman, round two (M7). Loaded after stickman.js only by episodes that use one of
   its features (so every other project builds byte-identical). It wraps the `skit` element:
   the new fields are turned into cues, labels and props the stickman rig already understands,
   and what the rig cannot do is drawn after it on each frame, still a pure function of time:
   - labels with `pause`: the freeze lasts while the voice is silent after the label's line. */
(function () {
  const X = window.COMPOSE_ELEMENTS || {};
  const base = X.skit;
  if (!base || base.__plus) return;
  const clamp = (x, a, b) =>
    Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x));
  const lineOf = (at) =>
    at && typeof at === "object" && Number.isInteger(at.line) ? at.line : null;

  // The element the rig sees: a copy with what it already understands filled in.
  const derive = (e) => {
    const d = Object.assign({}, e);
    d.labels = (e.labels || []).map((l) => Object.assign({}, l));
    d.do = (e.do || []).slice();
    d.props = (e.props || []).slice();
    return d;
  };

  X.skit = Object.assign({}, base, {
    __plus: true,
    markup: (e, p) => {
      const d = derive(e);
      e.__plus = d;
      const html = base.markup(d, p);
      e.__chars = d.__chars;
      return html;
    },
    setup: (node, e, c) => {
      const d = e.__plus || derive(e);
      if (!d.__chars) d.__chars = e.__chars;
      // a label that pauses the voice freezes until the silence after its line ends
      d.labels.forEach((l) => {
        if (!l.pause || l.until != null || l.dur != null) return;
        const n = lineOf(l.at);
        const ln = n != null ? c.lines[n] : null;
        if (!ln) return;
        l.dur = Math.max(0.5, ln.end + l.pause - c.T(l.at, ln.start));
      });
      const draw = base.setup(node, d, c);
      return (t) => {
        draw(t);
      };
    },
  });
  X.skit.__base = base;
  void clamp;
})();
