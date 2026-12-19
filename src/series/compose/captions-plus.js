/* Skit caption styles (M7.1), inlined after captions.js only when an episode asks for one of
   them, so every other project is unchanged. captions.js still picks each phrase and writes it
   as words (and the speaker's name in front, with `speakers`); this overlay restyles them:
   - style "pop": each word pops in as it is spoken (the word being said in `color`), the
     words to come not shown yet, so the caption builds with the voice.
   - style "comic": the phrase in a white comic-book caption box with dark ink, and the
     speaker's name on a tab above it.
   - speakers "above": the speaker's name on a small tab in their colour above the phrase
     (instead of in front of it).
   - tint: the phrase in the speaker's cast colour.
   A pure function of t, run from the root timeline after captions.js. */
(function () {
  const TLN = window.TIMELINE,
    EP = window.EPISODE || {},
    C = EP.captions || {},
    CAST = window.CAST || {};
  const main = window.__timelines && window.__timelines.main;
  const cap = document.querySelector("#cap");
  if (!main || !cap || !TLN) return;
  const pop = C.style === "pop",
    comic = C.style === "comic";
  const above = !!C.speakers && (C.speakers === "above" || comic);
  const lit = C.color || "#ffcf57";
  // the same phrases and word times as captions.js (keep in step with its split)
  const NO = new Set(EP.noCaps || []);
  const PH = TLN.scenes
    .filter((s) => !NO.has(s.id))
    .flatMap((s) =>
      s.lines.flatMap((ln) =>
        window
          .seriesCaptionPhrases(ln)
          .map((p) => ({ ...p, words: p.words.map((w) => w.at) })),
      ),
    );
  const style = document.createElement("style");
  style.textContent = `
    #cap.cpx-comic { background: #fffdf5; color: #11131a; border: 4px solid #11131a; border-radius: 0.42em;
      padding: 0.16em 0.6em 0.22em; text-shadow: none; box-shadow: 0.16em 0.16em 0 rgba(0,0,0,0.55); font-weight: 700; }
    #cap .kn.cpx-tab { display: block; width: fit-content; margin: 0 auto 0.22em; padding: 0.06em 0.55em 0.08em;
      border-radius: 0.4em; font-size: 0.6em; letter-spacing: 0.1em; text-shadow: none; color: #0d1018 !important; }
    #cap.cpx-comic .kn.cpx-tab { margin-top: -0.95em; border: 3px solid #11131a; }`;
  document.head.appendChild(style);
  if (comic) cap.classList.add("cpx-comic");

  const render = (t) => {
    let ph = null;
    for (const p of PH) if (t >= p.s - 0.05 && t < p.e + 0.15) ph = p;
    if (!ph) return;
    const who = ph.who ? CAST[ph.who] : null;
    const col = (who && who.color) || lit;
    const name = cap.querySelector(".kn");
    if (name && above && !name.classList.contains("cpx-tab")) {
      name.classList.add("cpx-tab");
      name.style.background = col;
      // A dark ink palette needs a light name even on a cream caption.
      if (/^#[0-9a-f]{6}$/i.test(col)) {
        const [r, g, b] = [1, 3, 5].map((i) =>
          parseInt(col.slice(i, i + 2), 16),
        );
        name.style.setProperty(
          "color",
          0.2126 * r + 0.7152 * g + 0.0722 * b < 140 ? "#fff" : "#0d1018",
          "important",
        );
      }
    }
    const spans = cap.querySelectorAll(".kw");
    let cur = -1;
    ph.words.forEach((at, i) => {
      if (t >= at - 0.02) cur = i;
    });
    // the base ink: dark in a comic box, the speaker's colour with tint, else white
    const ink = C.tint && who ? col : comic ? "#11131a" : "";
    spans.forEach((sp, i) => {
      if (pop) {
        const at = ph.words[i];
        const k = Math.max(0, Math.min(1, (t - at + 0.02) / 0.14));
        const on = i === cur;
        sp.style.opacity = i <= cur ? "1" : "0";
        // Limit growth to 24 frame pixels per side for long words near a rail.
        const pulse =
          i <= cur && k < 1 ? Math.min(0.22, 48 / sp.offsetWidth) : 0;
        sp.style.transform =
          i <= cur
            ? `scale(${(1 + pulse * (1 - k) * (1 - k)).toFixed(3)})`
            : "scale(0.6)";
        sp.style.color = on && !comic ? lit : ink;
        return;
      }
      // other styles keep captions.js's karaoke colouring of the word being said
      if (C.style !== "karaoke" || i !== cur) sp.style.color = ink;
    });
  };
  window.seriesCaptionStyle = render;
  render(0);
})();
