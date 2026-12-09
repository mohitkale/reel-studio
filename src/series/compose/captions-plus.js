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
  const split = (txt) => {
    if (txt.length <= 52) return [txt];
    const out = [];
    let cur = "";
    for (const p of txt.split(/(?<=[,.:;?])\s+/)) {
      if ((cur + " " + p).trim().length > 52 && cur) {
        out.push(cur.trim());
        cur = p;
      } else cur = (cur + " " + p).trim();
    }
    if (cur) out.push(cur.trim());
    return out.flatMap((o) =>
      o.length > 58
        ? (() => {
            const w = o.split(" "),
              h = Math.ceil(w.length / 2);
            return [w.slice(0, h).join(" "), w.slice(h).join(" ")];
          })()
        : [o],
    );
  };
  const NO = new Set(EP.noCaps || []);
  const PH = [];
  TLN.scenes.forEach(
    (s) =>
      !NO.has(s.id) &&
      s.lines.forEach((ln) => {
        const ch = split(ln.text),
          tot = ch.reduce((a, c) => a + c.length, 0);
        let t = ln.start;
        ch.forEach((c) => {
          const d = (ln.end - ln.start) * (c.length / tot);
          let k = 0;
          const words = c.split(" ").map((w) => {
            const at = t + d * (k / c.length);
            k += w.length + 1;
            return at;
          });
          PH.push({ s: t, e: t + d, words, who: ln.who });
          t += d;
        });
      }),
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
        sp.style.transform =
          i <= cur
            ? `scale(${(1 + 0.22 * (1 - k) * (1 - k)).toFixed(3)})`
            : "scale(0.6)";
        sp.style.color = on && !comic ? lit : ink;
        return;
      }
      // other styles keep captions.js's karaoke colouring of the word being said
      if (C.style !== "karaoke" || i !== cur) sp.style.color = ink;
    });
  };
  const o = { t: 0 };
  main.fromTo(
    o,
    { t: 0 },
    {
      t: TLN.total + 0.05,
      duration: TLN.total + 0.05,
      ease: "none",
      immediateRender: false,
      onUpdate: () => render(o.t),
    },
    0,
  );
  render(0);
})();
