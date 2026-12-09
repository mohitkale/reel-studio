/* COMPOSE brand (M9.3): an episode with brand colours loads this after the compose
   runtime and its add-ons. The series accents are written into scenes as fixed
   colours (#ff9f43 sun, #ff5c8a pink, #a78bff violet, and their rgba glows); after
   each scene is built, and when an element adds markup later, those colours are
   swapped for the brand's (--sun1, --sun2 and --sun3 on :root, set by the page head).
   Episodes without a brand never load it, so their projects stay byte-identical. */
(function () {
  const run = window.COMPOSE;
  if (!run) return;
  const hexRgb = (hex) => {
    const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  // read on first use: the page's style comes after its scripts
  let swaps = null;
  const swapsNow = () => {
    if (swaps) return swaps;
    const css = getComputedStyle(document.documentElement);
    swaps = [];
    for (const [from, name] of [
      ["#ff9f43", "--sun1"],
      ["#ff5c8a", "--sun2"],
      ["#a78bff", "--sun3"],
    ]) {
      const to = css.getPropertyValue(name).trim();
      const rgb = hexRgb(from),
        toRgb = hexRgb(to);
      if (!toRgb || to.toLowerCase() === from) continue;
      swaps.push([new RegExp(from, "gi"), to]);
      swaps.push([
        new RegExp(`\\b${rgb[0]},\\s*${rgb[1]},\\s*${rgb[2]}\\b`, "g"),
        toRgb.join(","),
      ]);
    }
    return swaps;
  };
  const swap = (text) => {
    let out = text;
    for (const [re, to] of swapsNow()) out = out.replace(re, to);
    return out;
  };
  const ATTRS = ["style", "fill", "stroke", "stop-color", "color"];
  const recolor = (node) => {
    if (node.nodeType !== 1) return;
    const all = [node, ...node.querySelectorAll("*")];
    for (const el of all) {
      if (el.tagName === "STYLE") {
        const next = swap(el.textContent);
        if (next !== el.textContent) el.textContent = next;
        continue;
      }
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (!v) continue;
        const next = swap(v);
        if (next !== v) el.setAttribute(a, next);
      }
    }
  };
  window.COMPOSE = function (ID) {
    const result = run.apply(this, arguments);
    const root =
      document.querySelector(`#${ID}-stage`) ||
      document.querySelector(`#${ID}-root`);
    if (root) {
      recolor(root);
      new MutationObserver((list) => {
        for (const m of list) m.addedNodes.forEach(recolor);
      }).observe(root, { childList: true, subtree: true });
    }
    return result;
  };
})();
