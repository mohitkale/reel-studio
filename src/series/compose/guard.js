/* COMPOSE preview guard (M8.2): in the preview only, an element that throws draws a
   labelled box where it would be, so one bad field does not blank its scene.
   Renders and the text check never load this file, so a failing element still fails
   them loudly. Loaded after the compose runtime and its add-ons; it wraps each
   element's markup, setup and per-frame update, and COMPOSE itself (a failure
   outside an element, in a built-in element or the set, boxes the whole scene).
   Each failure is listed on window.COMPOSE_ERRORS and posted to the parent page as
   { type: "series-preview-error", scene, element, elementType, message }. */
(function () {
  const run = window.COMPOSE;
  if (!run) return;
  const errors = (window.COMPOSE_ERRORS = window.COMPOSE_ERRORS || []);
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  let scene = null;
  const report = (element, elementType, err) => {
    const message = (err && err.message) || String(err);
    const entry = { scene, element, elementType, message };
    errors.push(entry);
    console.error(
      `COMPOSE ${scene}: element ${element} (${elementType}) failed: ${message}`,
    );
    try {
      window.parent.postMessage(
        { type: "series-preview-error", ...entry },
        "*",
      );
    } catch {
      /* no parent page */
    }
  };
  const box = (label, message, e) => {
    const w = Math.max(240, Math.min(1800, (e && e.w) || 520)),
      h = Math.max(110, Math.min(1000, (e && e.h) || 150));
    return `<div data-compose-error style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;display:flex;flex-direction:column;justify-content:center;gap:8px;padding:18px 24px;box-sizing:border-box;border:3px dashed #ff4d5e;border-radius:14px;background:rgba(40,6,12,0.82);color:#ffd7dc;font:600 22px/1.25 'DM Sans',sans-serif;overflow:hidden"><div style="font:400 30px/1 'Bebas Neue',sans-serif;letter-spacing:0.04em;color:#ff4d5e">${esc(label)}</div><div style="font-weight:500;font-size:18px;opacity:0.9">${esc(message).slice(0, 180)}</div></div>`;
  };
  const label = (e, type) =>
    `${type} (element ${e && e.__i != null ? e.__i : "?"}) failed`;
  const wrapped = new WeakSet();
  const guardElements = () => {
    const X = window.COMPOSE_ELEMENTS || {};
    for (const type of Object.keys(X)) {
      const x = X[type];
      if (!x || wrapped.has(x)) continue;
      wrapped.add(x);
      const markup = x.markup,
        setup = x.setup;
      if (markup)
        x.markup = function (e, p, h) {
          try {
            return markup.call(this, e, p, h);
          } catch (err) {
            report(e && e.__i, type, err);
            e.__failed = true;
            return box(label(e, type), (err && err.message) || err, e);
          }
        };
      if (setup)
        x.setup = function (node, e, c) {
          // its markup already failed: the box stays, nothing animates
          if (e && e.__failed) return null;
          let update;
          try {
            update = setup.call(this, node, e, c);
          } catch (err) {
            report(e && e.__i, type, err);
            node.innerHTML = box(
              label(e, type),
              (err && err.message) || err,
              e,
            );
            return null;
          }
          if (typeof update !== "function") return update;
          let broken = false;
          return (t, vis) => {
            if (broken) return;
            try {
              update(t, vis);
            } catch (err) {
              broken = true;
              report(e && e.__i, type, err);
              node.innerHTML = box(
                label(e, type),
                (err && err.message) || err,
                e,
              );
            }
          };
        };
    }
  };
  window.COMPOSE = function (ID, spec) {
    scene = ID;
    guardElements();
    try {
      return run.call(this, ID, spec);
    } catch (err) {
      report(null, "scene", err);
      const root =
        document.querySelector(`#${ID}-stage`) ||
        document.querySelector(`#${ID}-root`);
      if (root) {
        root.style.background = "#0b0d14";
        root.innerHTML = `<div style="position:absolute;left:460px;top:400px">${box(`Scene ${ID} failed`, (err && err.message) || err, { w: 1000, h: 280 })}</div>`;
      }
      // the preview seeks every registered timeline: give it one that does nothing
      window.__timelines = window.__timelines || {};
      if (!window.__timelines[ID] && window.gsap)
        window.__timelines[ID] = gsap.timeline({ paused: true });
    }
  };
})();
