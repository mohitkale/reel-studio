import { physicsMotion } from "@/video/physics-motion";
import { scienceModel } from "./science";
import { dataReadings } from "./data-story";
import { runExperiment } from "./experiment";
/**
 * Series formats: scenes that are the same in every episode apart from their
 * data, generated here instead of written by hand. Each returns a scene
 * composition in the series scene contract, identical to the hand-made ones.
 */
import {
  SERIES_FRAMES,
  skitPlacement,
  stagePlacement,
  type SeriesAspect,
  type StagePlacement,
} from "./aspect";
import { resolveStop } from "./atlas";
import { frameCamera, framingPlacement, STAGE_SPOTS } from "./shot-framing";
import { expandSceneRecipes, hasRecipes } from "./compose/recipes";
import { MEDIA_VIDEO_EXT } from "./compose/schema";
import { outroSchema, outroSvg } from "./outro";
import type { SeriesBrand, SeriesScene } from "./schema";
import { withLook, type Rotate } from "./looks";
import { withTransition } from "./transitions";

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

export const THUMB_EXPRESSIONS = [
  "shock",
  "smug",
  "worry",
  "angry",
  "happy",
] as const;
type Expression = (typeof THUMB_EXPRESSIONS)[number];

/**
 * The series bot drawn large with a readable expression: brows, eyes and
 * mouth carry the emotion at thumbnail size. viewBox 0 0 100 100, as KIT.bot.
 */
function expressiveBot(expression: Expression, color: string): string {
  const brows: Record<Expression, string> = {
    shock: `<path d="M28 24 Q37 15 46 22" /><path d="M54 22 Q63 15 72 24" />`,
    smug: `<path d="M28 27 L46 27" /><path d="M54 24 Q63 15 72 21" />`,
    worry: `<path d="M28 27 Q37 26 46 20" /><path d="M54 20 Q63 26 72 27" />`,
    angry: `<path d="M28 21 L46 29" /><path d="M54 29 L72 21" />`,
    happy: `<path d="M29 24 Q37 19 45 23" /><path d="M55 23 Q63 19 71 24" />`,
  };
  const eyes: Record<Expression, string> = {
    shock: `<circle cx="38" cy="45" r="9" fill="#fff"/><circle cx="62" cy="45" r="9" fill="#fff"/><circle cx="38" cy="46" r="3.6" fill="#0b0d14"/><circle cx="62" cy="46" r="3.6" fill="#0b0d14"/>`,
    smug: `<path d="M30 46 Q38 41 46 46" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M54 46 Q62 41 70 46" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    worry: `<ellipse cx="38" cy="46" rx="6" ry="8" fill="${color}"/><ellipse cx="62" cy="46" rx="6" ry="8" fill="${color}"/><circle cx="40" cy="43" r="2" fill="#fff"/><circle cx="64" cy="43" r="2" fill="#fff"/>`,
    angry: `<ellipse cx="38" cy="47" rx="6" ry="6.5" fill="${color}"/><ellipse cx="62" cy="47" rx="6" ry="6.5" fill="${color}"/>`,
    happy: `<path d="M31 48 Q38 39 45 48" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M55 48 Q62 39 69 48" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  };
  const mouths: Record<Expression, string> = {
    shock: `<ellipse cx="50" cy="66" rx="7.5" ry="9" fill="#0b0d14" stroke="${color}" stroke-width="3.5"/>`,
    smug: `<path d="M40 64 Q52 70 62 60" stroke="${color}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    worry: `<path d="M38 67 Q44 62 50 66 Q56 70 62 65" stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    angry: `<rect x="38" y="61" width="24" height="9" rx="3" fill="#0b0d14" stroke="${color}" stroke-width="3.5"/><path d="M44 61v9M50 61v9M56 61v9" stroke="${color}" stroke-width="2"/>`,
    happy: `<path d="M36 60 Q50 76 64 60 Z" fill="#0b0d14" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>`,
  };
  const sweat =
    expression === "shock" || expression === "worry"
      ? `<path d="M80 26 Q86 36 80 40 Q74 36 80 26 Z" fill="#7cd3ff" opacity="0.9"/>`
      : "";
  return `<svg viewBox="0 0 100 100" style="overflow:visible" width="100%" height="100%">
    <line x1="50" y1="18" x2="50" y2="7" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="6" r="4.5" fill="${color}"/>
    <rect x="6" y="40" width="7" height="16" rx="3.5" fill="${color}" opacity="0.8"/><rect x="87" y="40" width="7" height="16" rx="3.5" fill="${color}" opacity="0.8"/>
    <rect x="12" y="18" width="76" height="64" rx="22" fill="#121624" stroke="${color}" stroke-width="4.5"/>
    <rect x="21" y="28" width="58" height="44" rx="15" fill="${color}" fill-opacity="0.14"/>
    <g fill="none" stroke="#f2f3f7" stroke-width="4" stroke-linecap="round">${brows[expression]}</g>
    ${eyes[expression]}${mouths[expression]}${sweat}
  </svg>`;
}

/**
 * The scroll-stopping first frame: a thumbnail card that is complete on frame
 * 0 (no fade in), holds, then punches into the next scene. Big condensed type
 * with highlighted words, an expressive character and an optional prop icon,
 * a sticker badge and a hot glow. The same frame becomes the video thumbnail.
 *
 * data: {
 *   lines: ["MOST APPS", "DIE HERE"]  (1 to 3 short lines),
 *   highlight: ["DIE"]                 (words drawn in the accent colour),
 *   kicker: "GLIMPSE · S1 E01", badge: "0 LINES OF CODE",
 *   expression: "shock" | "smug" | "worry" | "angry" | "happy",
 *   icon: "server" (a series icon beside the character), accent: "#ffd60a",
 *   glow: "#ff4d5e", hold: 1.2 (seconds before the punch-out),
 *   image: "cover.jpg" (optional: the creator's own thumbnail, relative to the
 *     episode file; it fills the frame instead of the generated card)
 * }
 */
function thumb(scene: SeriesScene): string {
  const id = scene.id;
  const d = scene.data;
  const lines = (Array.isArray(d.lines) ? d.lines : [])
    .filter((l): l is string => typeof l === "string")
    .slice(0, 3);
  const highlight = new Set(
    (Array.isArray(d.highlight) ? d.highlight : [])
      .filter((w): w is string => typeof w === "string")
      .map((w) => w.toUpperCase()),
  );
  const accent = text(d, "accent", "#ffd60a");
  const glow = text(d, "glow", "#ff4d5e");
  const expression = THUMB_EXPRESSIONS.includes(d.expression as Expression)
    ? (d.expression as Expression)
    : "shock";
  const icon = text(d, "icon");
  const hold =
    typeof d.hold === "number" && Number.isFinite(d.hold) ? d.hold : 1.2;
  const longest = Math.max(1, ...lines.map((l) => l.length));
  // Bebas runs about 0.42 em per character: fill ~1150 px, never past 280 px.
  const size = Math.round(Math.min(280, 1150 / (longest * 0.42)));
  const lineHtml = lines
    .map(
      (line) =>
        `<div class="${id}-tl">${line
          .toUpperCase()
          .split(/(\s+)/)
          .map((word) =>
            highlight.has(word.replace(/[^\p{L}\p{N}]/gu, ""))
              ? `<span class="${id}-hl">${escapeHtml(word)}</span>`
              : escapeHtml(word),
          )
          .join("")}</div>`,
    )
    .join("");
  const kicker = text(d, "kicker");
  const badge = text(d, "badge");
  // The project writer copies an uploaded cover in and sets imageSrc.
  const cover = text(d, "imageSrc");
  const card = cover
    ? `<img id="${id}-cover" src="${escapeHtml(cover)}" alt="" style="position: absolute; inset: 0; width: 1920px; height: 1080px; object-fit: cover" />`
    : `<div id="${id}-cool"></div>
      <div id="${id}-hot"></div>
      <div id="${id}-rays">${Array.from({ length: 9 }, (_, i) => `<i style="transform: rotate(${-180 + i * 40}deg)"></i>`).join("")}</div>
      <div id="${id}-bot">${expressiveBot(expression, text(d, "color", "#4f8cff"))}</div>
      ${icon ? `<div id="${id}-prop"></div>` : ""}
      <div id="${id}-head">${lineHtml}</div>
      ${kicker ? `<div id="${id}-kick">${escapeHtml(kicker)}</div>` : ""}
      ${badge ? `<div id="${id}-badge">${escapeHtml(badge)}</div>` : ""}`;
  return `<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <style>
    #${id}-root { position: absolute; inset: 0; overflow: hidden; background: #07080d; }
    #${id}-card { position: absolute; inset: 0; transform-origin: 960px 540px; }
    #${id}-hot { position: absolute; left: 1060px; top: 40px; width: 1100px; height: 1100px; border-radius: 50%;
      background: radial-gradient(circle, ${glow} 0%, color-mix(in srgb, ${glow} 45%, transparent) 30%, transparent 66%); opacity: 0.75; }
    #${id}-cool { position: absolute; left: -400px; top: -300px; width: 1300px; height: 1000px; border-radius: 50%;
      background: radial-gradient(circle, rgba(79,140,255,0.22), transparent 65%); }
    #${id}-rays { position: absolute; left: 1580px; top: 560px; width: 0; height: 0; }
    #${id}-rays i { position: absolute; left: 0; top: -3px; width: 900px; height: 6px; transform-origin: 0 50%;
      background: linear-gradient(90deg, color-mix(in srgb, ${glow} 55%, transparent), transparent); }
    #${id}-head { position: absolute; left: 96px; top: 0; height: 1080px; width: 1180px; display: flex; flex-direction: column; justify-content: center; gap: 4px; }
    .${id}-tl { font-family: "Bebas Neue", sans-serif; font-size: ${size}px; line-height: 0.92; letter-spacing: 0.01em; color: #fff; white-space: nowrap;
      text-shadow: 0 6px 0 #000, 0 12px 40px rgba(0,0,0,0.85); -webkit-text-stroke: 4px #000; paint-order: stroke fill; }
    .${id}-hl { color: ${accent}; text-shadow: 0 6px 0 #000, 0 0 60px color-mix(in srgb, ${accent} 55%, transparent); }
    #${id}-kick { position: absolute; left: 96px; top: 70px; height: 56px; padding: 0 24px; border-radius: 28px; background: #fff; color: #07080d;
      display: flex; align-items: center; font-family: "JetBrains Mono", monospace; font-weight: 500; font-size: 24px; letter-spacing: 0.16em; }
    #${id}-bot { position: absolute; left: 1250px; top: 270px; width: 600px; height: 600px; transform: rotate(-6deg); filter: drop-shadow(0 30px 40px rgba(0,0,0,0.7)); }
    #${id}-prop { position: absolute; left: 1220px; top: 700px; width: 230px; height: 230px; border-radius: 44px; background: #121624; border: 4px solid ${accent};
      color: ${accent}; display: flex; align-items: center; justify-content: center; transform: rotate(-10deg); box-shadow: 0 24px 50px rgba(0,0,0,0.7); }
    #${id}-badge { position: absolute; left: 1290px; top: 112px; padding: 14px 30px 8px; background: ${glow}; color: #fff; border: 5px solid #fff; border-radius: 14px;
      font-family: "Bebas Neue", sans-serif; font-size: 64px; letter-spacing: 0.03em; white-space: nowrap; transform: rotate(7deg); box-shadow: 0 18px 40px rgba(0,0,0,0.6); }
    #${id}-flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
  </style>
  <div id="${id}-root" data-composition-id="${id}" data-width="1920" data-height="1080">
    <div id="${id}-card">
      ${card}
    </div>
    <div id="${id}-flash"></div>
  </div>
  <script>
    (() => {
      const ID = ${jsString(id)}, { DUR } = KIT.scene(ID);
      ${icon && !cover ? `document.querySelector("#${id}-prop").innerHTML = ICON(${jsString(icon)}, 150, 1.8);` : ""}
      const tl = gsap.timeline({ paused: true });
      // Frame 0 is the finished thumbnail; the punch-out starts after the hold.
      const HOLD = Math.min(${hold}, Math.max(0.2, DUR - 0.3));
      tl.to("#${id}-card", { scale: 1.12, duration: DUR - HOLD, ease: "power3.in" }, HOLD);
      tl.fromTo("#${id}-flash", { opacity: 0 }, { opacity: 0.9, duration: DUR - HOLD, ease: "power2.in" }, HOLD);
      window.__timelines[ID] = tl;
    })();
  </script>
</template>
</body>
</html>
`;
}

/**
 * A scene written as data: the compose runtime builds and animates it from the
 * scene's backdrop, camera and elements. Recipes are expanded to elements here.
 */
/** Where a build finds the files `media` elements show (a URL prefix). */
export interface ComposeOptions {
  noCaps?: readonly string[];
  brand?: SeriesBrand;
  mediaUrls?: Record<string, string>;
  /** Default "assets/media/": the project's copies (project.ts). */
  media?: string;
  /**
   * Clips the build cut into frames, by their ref (`<scene>-mv<k>`): shown frame
   * by frame instead of in a <video> (a project; a preview plays the video).
   */
  clips?: Record<string, ClipFrames>;
  /** The episode's `rotate`: vary plain backdrops per scene (looks.ts). */
  rotate?: Rotate;
  /** The scenes either side, for the transitions into and out of this one. */
  prev?: SeriesScene | undefined;
  next?: SeriesScene | undefined;
}

/** A clip cut into JPEG frames: `<dir>/0001.jpg` … `<dir>/<n>.jpg` at `fps`. */
export interface ClipFrames {
  dir: string;
  n: number;
  fps: number;
}

type ComposeSpec = NonNullable<SeriesScene["compose"]>;

/** Expand only at serialization so editable episodes stay small. */
function withPhysics(spec: ComposeSpec & { frame?: StagePlacement }) {
  const cue = spec.physics;
  if (!cue) return spec;
  const motion = physicsMotion(cue, cue.reduced);
  const hit = motion.hits[0];
  const skit = spec.elements.find((e) => e.type === "skit");
  const impact = hit && cue.reaction && cue.reaction !== "none"
    ? { actor: cue.actor ?? skit?.cast[0]?.id, reaction: cue.reaction, at: motion.at + hit.tick / motion.fps }
    : undefined;
  const elements = spec.elements.map((e) =>
    e === skit && impact ? { ...e, impact } : e,
  );
  return {
    ...spec,
    elements: [...elements, {
      type: "physics", motion, floor: skit?.floor ?? spec.set.floor ?? 820,
      scale: skit ? 0.78 : 1.48,
    }],
  };
}

export const isVideoSrc = (src: string) =>
  MEDIA_VIDEO_EXT.some((x) => src.toLowerCase().endsWith(x));

/**
 * A scene's `media` elements pointed at their files, and the <video> tags its
 * clips play in (written into the scene's markup, where HyperFrames finds and
 * drives them; media.js moves each into its box). Nothing changes for a scene
 * without media.
 */
function withMedia<T extends ComposeSpec | null | undefined>(
  spec: T,
  id: string,
  opts: ComposeOptions,
): { spec: T; videos: string } {
  if (
    !spec ||
    !spec.elements.some(
      (e) =>
        e.type === "media" ||
        e.type === "geo-map" ||
        e.type === "science-board" ||
        e.type === "experiment-board" ||
        e.type === "data-board",
    )
  )
    return { spec, videos: "" };
  const base = opts.media ?? "assets/media/";
  let videos = "";
  let k = 0;
  const elements = spec.elements.map((e) => {
    if (e.type === "science-board")
      return { ...e, model: scienceModel(e.science) };
    if (e.type === "data-board")
      return { ...e, readings: dataReadings(e.chart) };
    if (e.type === "experiment-board") {
      const { labels, series, measure, intervention, assumptions } =
        runExperiment(e.experiment);
      return {
        ...e,
        model: { labels, series, measure, intervention, assumptions },
      };
    }
    if (e.type === "geo-map") {
      const { raster, ...map } = e.map;
      // Only the media resolver can supply a verified content-addressed copy.
      const image =
        raster && raster.file === "slots/" + raster.sha256 + ".png"
          ? {
              src: opts.mediaUrls?.[raster.file] ?? base + raster.file,
              projection: raster.projection,
              extent: raster.extent,
              kind: raster.kind,
              credit: raster.credit,
              rights: raster.rights,
            }
          : undefined;
      return {
        ...e,
        map: {
          ...map,
          ...(image ? { raster: image } : {}),
          stops: map.stops.map(resolveStop),
        },
      };
    }
    if (e.type !== "media") return e;
    const url =
      opts.mediaUrls?.[e.src] ??
      base + e.src.split("/").map(encodeURIComponent).join("/");
    if (!isVideoSrc(e.src)) return { ...e, src: url };
    const ref = `${id}-mv${k++}`;
    const frames = opts.clips?.[ref];
    if (frames) return { ...e, src: url, frames };
    videos += `<video id="${ref}" src="${escapeHtml(url)}" muted playsinline preload="auto" data-media-start="${e.start ?? 0}" data-track-index="${40 + k}" style="opacity: 0"></video>`;
    return { ...e, src: url, ref };
  });
  return { spec: { ...spec, elements } as T, videos };
}

function compose(
  scene: SeriesScene,
  aspect: SeriesAspect,
  opts: ComposeOptions = {},
): string {
  const id = scene.id;
  if (aspect !== "16:9") return composeIn(scene, aspect, opts);
  const { spec, videos } = withMedia(
    withTransition(withLook(expandSceneRecipes(scene), id, opts.rotate), {
      scene,
      prev: opts.prev,
      next: opts.next,
      aspect: "16:9",
    }),
    id,
    opts,
  );
  return `<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <style>
    #${id}-root { position: absolute; inset: 0; overflow: hidden; background: #07050a; }
  </style>
  <!-- When HyperFrames inlines a scene, the root wrapper does not keep its id; the stage inside it does. -->
  <div id="${id}-root" data-composition-id="${id}" data-width="1920" data-height="1080"><div id="${id}-stage" style="position: absolute; inset: 0; overflow: hidden"></div>${videos}</div>
  <script>
    COMPOSE(${jsString(id)}, ${JSON.stringify(spec ? withPhysics(spec) : {}).replace(/</g, "\\u003c")});
  </script>
</template>
</body>
</html>
`;
}

/** Floor spots of a skit (stickman.js SPOT), in stage pixels. */
type Skit = Extract<
  NonNullable<SeriesScene["compose"]>["elements"][number],
  { type: "skit" }
>;

/**
 * A skit on a narrower floor: everyone (where they stand and walk to, the
 * props, where they point) moves towards the centre so the cast and their
 * speech bubbles stay in the frame's visible part of the stage.
 */
export function reflowSkit(skit: Skit, view: [number, number]): Skit {
  const spot = (v: unknown, fallback: number) =>
    typeof v === "number"
      ? v
      : typeof v === "string"
        ? (STAGE_SPOTS[v] ?? fallback)
        : fallback;
  const xs = [
    ...(skit.props ?? []).map((p) => p.x),
    ...skit.cast.map((c, i) => spot(c.at, 760 + i * 400)),
    ...(skit.do ?? []).flatMap((d) =>
      d.move !== undefined ? [spot(d.move, 960)] : [],
    ),
  ];
  const mid = (view[0] + view[1]) / 2;
  // room for half a prop or a name tag on each side (speech bubbles are kept
  // in the frame on their own)
  const half = Math.max(80, (view[1] - view[0]) / 2 - 170);
  const reach = Math.max(1, ...xs.map((x) => Math.abs(x - mid)));
  const k = Math.min(1, half / reach);
  if (k === 1) return skit;
  const at = (x: number) => Math.round(mid + (x - mid) * k);
  const target = (t: [number, number] | undefined) =>
    t ? ([at(t[0]), t[1]] as [number, number]) : undefined;
  return {
    ...skit,
    ...(skit.metaphor
      ? { metaphor: { ...skit.metaphor, x: at(skit.metaphor.x) } }
      : {}),
    ...(skit.tracks
      ? {
          tracks: skit.tracks.map((t) => ({
            ...t,
            ...(t.walk ? { walk: { ...t.walk, x: at(t.walk.x) } } : {}),
            ...(t.reach
              ? { reach: { ...t.reach, target: target(t.reach.target)! } }
              : {}),
          })),
        }
      : {}),
    cast: skit.cast.map((c, i) => {
      const t = target(c.target);
      return {
        ...c,
        at: at(spot(c.at, 760 + i * 400)),
        ...(t ? { target: t } : {}),
      };
    }),
    ...(skit.do
      ? {
          do: skit.do.map((d) => {
            const t = target(d.target);
            return {
              ...d,
              ...(d.move !== undefined ? { move: at(spot(d.move, 960)) } : {}),
              ...(t ? { target: t } : {}),
            };
          }),
        }
      : {}),
    ...(skit.props
      ? { props: skit.props.map((p) => ({ ...p, x: at(p.x) })) }
      : {}),
  };
}

/**
 * A compose scene in a 9:16 or 1:1 frame: recipe scenes lay out natively over
 * a backdrop that covers the frame; other scenes show their 16:9 stage in a
 * window (a skit at full size on a narrower floor).
 */
function composeIn(
  scene: SeriesScene,
  aspect: Exclude<SeriesAspect, "16:9">,
  opts: ComposeOptions,
) {
  const id = scene.id;
  const { spec: full, videos } = withMedia(
    withTransition(
      withLook(expandSceneRecipes(scene, aspect, opts.noCaps), id, opts.rotate),
      { scene, prev: opts.prev, next: opts.next, aspect, noCaps: opts.noCaps },
    ),
    id,
    opts,
  );
  const spec = full!;
  const skit = spec.elements.some((e) => e.type === "skit");
  const native =
    (hasRecipes(scene) || spec.elements.some((e) => e.type === "cinematic" || e.type === "site-card")) &&
    !skit;
  const skitEl = spec.elements.find((e) => e.type === "skit");
  const canvas = SERIES_FRAMES[aspect].canvas;
  const place = skitEl
    ? skitPlacement(aspect, skitEl.floor ?? spec.set.floor ?? 820, spec.reframe)
    : stagePlacement(aspect, native ? "native" : "window", {
        ...(spec.reframe ? { reframe: spec.reframe } : {}),
      });
  if (
    native ||
    scene.compose?.elements.some(
      (e) => e.type === "recipe" && e.recipe === "worked-board" && e.hosted,
    )
  )
    place.screen = { k: canvas.k, x: 0, y: 0 };
  const elements = skit
    ? spec.elements.map((e) =>
        e.type === "skit" ? reflowSkit(e, place.view) : e,
      )
    : spec.elements;
  // Preserve camera tracking after fitting actors to a narrower stage.
  const fitted = elements.find((e) => e.type === "skit");
  const camera =
    spec.parallax && skitEl && fitted && skitEl !== fitted
      ? spec.camera.map((k): ComposeSpec["camera"][number] => {
          if (!k.focus) return k;
          const x = 960 + (960 - k.focus[0]) / k.zoom;
          const i = skitEl.cast.findIndex(
            (c) => typeof c.at === "number" && Math.abs(c.at - x) < 0.001,
          );
          const dest = skitEl.tracks?.find(
            (t) => t.walk && Math.abs(t.walk.x - x) < 0.001,
          );
          const at =
            i >= 0
              ? fitted.cast[i]?.at
              : dest
                ? fitted.tracks?.find((t) => t.actor === dest.actor)?.walk?.x
                : undefined;
          return typeof at === "number"
            ? { ...k, focus: [960 + (960 - at) * k.zoom, k.focus[1]] }
            : k;
        })
      : spec.camera;
  const frame: StagePlacement = place;
  const { w, h } = SERIES_FRAMES[aspect];
  return `<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <style>
    #${id}-root { position: absolute; inset: 0; overflow: hidden; background: #07050a; }
  </style>
  <!-- When HyperFrames inlines a scene, the root wrapper does not keep its id; the stage inside it does. -->
  <div id="${id}-root" data-composition-id="${id}" data-width="${w}" data-height="${h}"><div id="${id}-stage" style="position: absolute; inset: 0; overflow: hidden"></div>${videos}</div>
  <script>
    COMPOSE(${jsString(id)}, ${jsonScript(withPhysics({ ...spec, camera, elements, frame }))});
  </script>
</template>
</body>
</html>
`;
}

/**
 * A generated 16:9 scene (thumb, sting, end card) in a 9:16 or 1:1 frame: its
 * stage fitted to the frame's width, centred on the safe area.
 */
export function reframed(html: string, aspect: SeriesAspect): string {
  if (aspect === "16:9") return html;
  const { w, h } = SERIES_FRAMES[aspect];
  const open = 'data-width="1920" data-height="1080">';
  const close = "\n  </div>\n  <script>";
  // a custom scene written another way is left as it is (it renders cropped)
  if (html.split(open).length !== 2 || html.split(close).length !== 2)
    return html;
  const p = stagePlacement(aspect, "window");
  return html
    .replace(
      open,
      `data-width="${w}" data-height="${h}"><div data-aspect-box="window" style="position: absolute; left: ${p.x}px; top: ${p.y}px; width: 1920px; height: 1080px; transform: scale(${p.k}); transform-origin: 0 0">`,
    )
    .replace(close, "\n  </div></div>\n  <script>");
}

/**
 * The composition for a generated format, or null for a custom scene. A 9:16
 * or 1:1 episode reframes it; 16:9 (the default) is unchanged.
 */
export function framedScene(
  scene: SeriesScene,
  aspect: SeriesAspect,
): SeriesScene {
  if (!scene.direction || !scene.compose) return scene;
  const skit = scene.compose.elements.find((e) => e.type === "skit");
  const place = skit
    ? framingPlacement(scene, skit, aspect)
    : { k: 1, x: 0, y: 0 };
  const safe = SERIES_FRAMES[aspect].safe;
  const fitted = skit
    ? reflowSkit(skit, [
        (safe.l - place.x) / place.k,
        (safe.r - place.x) / place.k,
      ])
    : undefined;
  const compose = frameCamera(scene, aspect, fitted, place)!;
  return {
    ...scene,
    compose: {
      ...compose,
      elements: compose.elements.map((e) =>
        e === skit && fitted ? fitted : e,
      ),
    },
  };
}
export function formatComposition(
  scene: SeriesScene,
  aspect: SeriesAspect = "16:9",
  opts: ComposeOptions = {},
): string | null {
  if (scene.format === "thumb") return reframed(thumb(scene), aspect);
  if (scene.format === "sting") return reframed(sting(scene), aspect);
  if (scene.format === "end" && scene.data.seriesOutro) {
    const { w, h } = SERIES_FRAMES[aspect];
    const svg = outroSvg(
      outroSchema.parse(scene.data.seriesOutro),
      aspect,
      opts.brand,
    );
    return `<!doctype html><html><body><template>
    <div id="${scene.id}-root" style="position:absolute;inset:0;overflow:hidden" data-composition-id="${scene.id}" data-width="${w}" data-height="${h}">${svg}</div>
    <script>(() => {
      const id=${jsString(scene.id)};
      window.__timelines[id]=gsap.timeline({paused:true}).fromTo("#"+id+"-root",{opacity:0},{opacity:1,duration:0.32,ease:"power1.out"},0);
    })();</script></template></body></html>`;
  }
  if (scene.format === "end") return reframed(end(scene), aspect);
  if (scene.format === "compose")
    return compose(framedScene(scene, aspect), aspect, opts);
  return null;
}

/** A value as JSON inside an inline script (no "</script>" can close it). */
function jsonScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
