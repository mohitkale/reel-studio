/* Caption styles for series episodes, inlined after root.js only when an episode asks for one
   (episode.captions), so other projects are unchanged. root.js still picks each phrase and
   fades the caption box (#cap-wrap, which already keeps to the frame's safe area); this
   overlay writes the phrase as words and adds:
   - style "karaoke": the word being spoken lit in `color` and a little bigger (6%), the words
     already said full white, the ones to come dimmer. Word times share the phrase's time by
     characters, the same way a compose anchor times a word.
   - speakers: the line's speaker name (window.CAST) in front, in the speaker's colour.
   - box: a dark box behind the phrase, so it reads on a light set.
   A pure function of t, run from the root timeline. */
(function () {
  const TLN = window.TIMELINE,
    EP = window.EPISODE || {},
    C = EP.captions || {},
    CAST = window.CAST || {};
  const main = window.__timelines && window.__timelines.main;
  const cap = document.querySelector("#cap");
  if (!main || !cap || !TLN) return;
  // box: a dark box behind the phrase, for light sets (the wrapper fades it with the text)
  if (C.box)
    Object.assign(cap.style, {
      background: "rgba(16,18,26,0.86)",
      padding: "0.14em 0.55em 0.2em",
      borderRadius: "0.45em",
      textShadow: "none",
    });
  const karaoke = C.style === "karaoke";
  const lit = C.color || "#ffcf57";
  const wordKey = (w) =>
    w.normalize("NFKC").toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const emphasis = new Set((C.emphasis || []).map(wordKey).filter(Boolean));
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  // the same phrases root.js shows (keep in step with its split)
  const NO = new Set(EP.noCaps || []);
  const PH = TLN.scenes
    .filter((s) => !NO.has(s.id))
    .flatMap((s) =>
      s.lines.flatMap((ln) =>
        window.seriesCaptionPhrases(ln).map((p) => ({ ...p, words: p.words })),
      ),
    );
  const style = document.createElement("style");
  style.textContent = `
    #cap .kw { display: inline-block; margin: 0 0.22em; transform-origin: 50% 70%; }
    #cap .kn { display: inline-block; font-weight: 800; margin-right: 0.3em; letter-spacing: 0.02em; }
    #cap .keyword { font-weight: 900; color: ${C.style === "comic" ? "#99224c" : lit} !important;
      text-decoration: underline; text-decoration-thickness: .07em; text-underline-offset: .09em; }`;
  if (C.position === "top")
    style.textContent += "#cap-wrap { top: 16%; bottom: auto; }";
  if (C.position === "middle")
    style.textContent += "#cap-wrap { top: 50%; bottom: auto; transform: translateY(-50%); }";
  if (C.outline)
    style.textContent += `
    #cap {font-weight: 800; text-shadow: 0 .075em .03em #211a35,0 0 .26em #211a35; -webkit-text-stroke: .115em #211a35; paint-order: stroke fill; text-wrap:balance}
    #cap .kw {margin:0 .165em; ${C.style === "pop" ? "" : "opacity:1 !important;"} paint-order:stroke fill;}`;
  document.head.appendChild(style);

  let shown = null,
    spans = [];
  const render = (t) => {
    let ph = null;
    for (const p of PH) if (t >= p.s - 0.05 && t < p.e + 0.15) ph = p;
    if (!ph) return;
    if (shown !== ph || !cap.querySelector(".kw")) {
      const who = C.speakers && ph.who ? CAST[ph.who] : null;
      cap.innerHTML =
        (who
          ? `<span class="kn" style="color:${esc(who.color || lit)}">${esc((who.name || ph.who).toUpperCase())}</span>`
          : "") +
        ph.words.map((x) => `<span class="kw${emphasis.has(wordKey(x.w)) ? " keyword" : ""}">${esc(x.w)}</span>`).join("");
      spans = Array.from(cap.querySelectorAll(".kw"));
      shown = ph;
    }
    if (!karaoke) return;
    let cur = -1;
    ph.words.forEach((x, i) => {
      if (t >= x.at - 0.02) cur = i;
    });
    spans.forEach((sp, i) => {
      const on = i === cur;
      sp.style.color = on ? lit : "";
      sp.style.opacity = i <= cur ? "1" : "0.6";
      sp.style.transform = on
        ? `scale(${1 + Math.min(0.06, 48 / sp.offsetWidth)})`
        : "";
    });
  };
  window.seriesCaptionWords = render;
  render(0);
})();
