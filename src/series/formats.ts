/**
 * Series formats: scenes that are the same in every episode apart from their
 * data, generated here instead of written by hand. Each returns a scene
 * composition in the series scene contract, identical to the hand-made ones.
 */
import type { SeriesScene } from "./schema";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A JavaScript string literal safe inside an inline script. */
function jsString(value: string): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function text(
  data: Record<string, unknown>,
  key: string,
  fallback = "",
): string {
  const value = data[key];
  return typeof value === "string" ? value : fallback;
}

/**
 * The series sting: the iris opens, the title slams in, then the episode
 * kicker and subtitle. data: { kicker: "S1 · E01", sub: "THE NAPKIN", slam?: 1.4 }.
 */
function sting(scene: SeriesScene): string {
  const id = scene.id;
  const slam =
    typeof scene.data.slam === "number" && Number.isFinite(scene.data.slam)
      ? scene.data.slam
      : 1.4;
  return `<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <style>
    #${id}-root { position: absolute; inset: 0; overflow: hidden; background: #000; }
  </style>
  <div id="${id}-root" data-composition-id="${id}" data-width="1920" data-height="1080">
    <div id="${id}-sting"></div>
  </div>
  <script>
    (() => {
      const ID = ${jsString(id)}, { DUR } = KIT.scene(ID);
      const tl = gsap.timeline({ paused: true });
      document.querySelector("#${id}-sting").innerHTML = STING.html(${jsString(id)}, { kicker: ${jsString(text(scene.data, "kicker"))}, sub: ${jsString(text(scene.data, "sub"))} });
      STING.anim(tl, ${jsString(id)}, 0, { slam: ${slam}, out: DUR - 0.05 });
      window.__timelines[ID] = tl;
    })();
  </script>
</template>
</body>
</html>
`;
}

/**
 * The end card: the creator credit fades in on the first line, then the
 * fiction note. data: { by: "Mohit.", note: "Glimpse is fictional · ..." }.
 */
function end(scene: SeriesScene): string {
  const id = scene.id;
  const by = escapeHtml(text(scene.data, "by", "Mohit."));
  const note = escapeHtml(text(scene.data, "note"));
  return `<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <style>
    #${id}-root { position: absolute; inset: 0; overflow: hidden; background: #000; }
    #${id}-by { position: absolute; left: 0; width: 1920px; top: 420px; text-align: center; font-size: 130px; color: #f2f3f7; white-space: nowrap; }
    #${id}-by b { font-weight: 400; }
    #${id}-fic { position: absolute; left: 0; width: 1920px; top: 640px; text-align: center; font-size: 20px; letter-spacing: 0.3em; color: #8a90a2; }
    #${id}-fade { position: absolute; inset: 0; background: #000; opacity: 0; }
  </style>
  <div id="${id}-root" data-composition-id="${id}" data-width="1920" data-height="1080">
    <div id="${id}-by" class="serif">Created by <b class="gtext">${by}</b></div>
    <div id="${id}-fic" class="mono">${note}</div>
    <div id="${id}-fade"></div>
  </div>
  <script>
    (() => {
      const ID = ${jsString(id)}, { DUR, at, end } = KIT.scene(ID);
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#${id}-by", { opacity: 0, y: 20, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, ease: "expo.out" }, at(0) - 0.2);
      tl.fromTo("#${id}-fic", { opacity: 0 }, { opacity: 1, duration: 0.6 }, end(0) + 0.1);
      tl.to("#${id}-fade", { opacity: 1, duration: 0.6, ease: "power2.in" }, DUR - 0.65);
      window.__timelines[ID] = tl;
    })();
  </script>
</template>
</body>
</html>
`;
}

/** The composition for a generated format, or null for a custom scene. */
export function formatComposition(scene: SeriesScene): string | null {
  if (scene.format === "sting") return sting(scene);
  if (scene.format === "end") return end(scene);
  return null;
}
