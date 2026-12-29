import { publicCitations, seriesBibliography } from "./evidence";
import { writeCafeProject } from "@/engines/hyperframes/double-coffee/page";
import { readVerifiedAtlas } from "./atlas-integrity";
import { displayCast } from "./rig-runtime";
/**
 * Write a renderable HyperFrames project for a series episode: index.html with
 * the series root timeline, the vendored kit, the timeline, and one scene
 * composition per scene (generated formats or the episode's custom files).
 * This is the series build step, kept byte-for-byte compatible with the
 * hand-made episodes so their scenes render unchanged.
 */
import { resolveSeriesSlots } from "@/library/series-media-slots";
import { applyShotTiming, shotTimeline } from "./direction";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { SERIES_FRAMES, type SeriesAspect } from "./aspect";
import { portraitCaptionBand } from "./platforms";
import {
  formatComposition,
  isVideoSrc,
  reframed,
  type ClipFrames,
} from "./formats";
import type { SeriesBrand, SeriesEpisode, SeriesTimeline } from "./schema";
import { composeKitSource } from "./compose/elements-source";
import { expandSceneRecipes } from "./compose/recipes";
import { EXTRA_SETS } from "./compose/schema";
import { MOVING, transitionInto } from "./transitions";
import { episodeUsesSkitPlus } from "./skit-plus";

const KIT_DIR = path.resolve("src/series/glimpse/kit");
const GSAP_FILE = path.resolve("public/reel-runtime/gsap.min.js");
/** Frames a scene for a 9:16 or 1:1 episode; only those pages load it. */
const ASPECT_FILE = path.resolve("src/series/compose/aspect.js");
/**
 * The format packs' add-ons (M6): file → the element types and set types that
 * load it. An episode loads a pack file only when it uses one of them.
 */
const PACK_ADDONS: Record<string, { elements: string[]; sets?: string[] }> = {
  "cinematic-world.js": { elements: ["cinematic-shot"] },
  "cinematic-shot.js": { elements: ["cinematic-shot"] },
  "cinematic.js": { elements: ["cinematic"] },
  "atlas-geometry.js": { elements: ["geo-map"] },
  "science.js": { elements: ["science-board"] },
  "data-story.js": { elements: ["data-board"] },
  "illustrated-title.js": { elements: ["illustrated-title"] },
  "site-card.js": { elements: ["site-card"] },
  "site-tour.js": { elements: ["site-tour"] },
  "experiment.js": { elements: ["experiment-board"] },
  "history.js": { elements: ["historical-panel"] },
  "geo-flow.js": { elements: ["geo-flow"] },
  "geo-data.js": { elements: ["geo-data"] },
  "geo-route.js": { elements: ["geo-journey"] },
  "geo-globe.js": { elements: ["geo-flight"] },
  "geo-map.js": { elements: ["geo-map"] },
  "lesson-board.js": { elements: ["lesson-board"] },
  "editorial.js": { elements: ["editorial"] },
  "learning.js": { elements: ["learning"] },
  "chat.js": { elements: ["messenger"] },
  "story.js": { elements: ["post"], sets: ["satisfying"] },
  "quiz.js": { elements: ["quiz"] },
  "topn.js": { elements: ["rank"] },
  "race.js": { elements: ["race"] },
  "sketch.js": { elements: ["sketch"], sets: ["whiteboard"] },
  "docu.js": {
    elements: ["archival", "dateline", "atlas", "chronicle"],
    sets: ["archive"],
  },
  "calm.js": { elements: ["verse", "breathe"], sets: ["calm"] },
};

/**
 * Add-ons to the compose runtime, each loaded only by episodes that use it (so
 * every other project stays byte-identical): file name → source.
 */
const ADDON_FILES: Record<string, string> = {
  "physics.js": path.resolve("src/series/compose/physics.js"),
  "media.js": path.resolve("src/series/compose/media.js"),
  "sets.js": path.resolve("src/series/compose/sets.js"),
  "transitions.js": path.resolve("src/series/compose/transitions.js"),
  "props.js": path.resolve("src/series/compose/props.js"),
  "skit-plus.js": path.resolve("src/series/compose/skit-plus.js"),
  "brand.js": path.resolve("src/series/compose/brand.js"),
  // the preview only (M8.2): failing elements draw a labelled box
  "guard.js": path.resolve("src/series/compose/guard.js"),
  ...Object.fromEntries(
    Object.keys(PACK_ADDONS).map((f) => [
      f,
      path.resolve("src/series/compose", f),
    ]),
  ),
};

type Element = NonNullable<
  SeriesEpisode["scenes"][number]["compose"]
>["elements"][number];
/** The same after recipes expand (a recipe may lay out with an add-on's element). */
const expandedElementsOf = (episode: SeriesEpisode): Element[] =>
  episode.scenes.flatMap((s) => expandSceneRecipes(s)?.elements ?? []);

/** The add-ons an episode's pages load (in this order). */
export function seriesAddons(episode: SeriesEpisode): string[] {
  const out: string[] = [];
  if (episode.scenes.some((s) => s.compose?.physics)) out.push("physics.js");
  // a recipe may show media too (a story's clip)
  if (expandedElementsOf(episode).some((e) => e.type === "media"))
    out.push("media.js");
  const props = new Set(["meter", "device", "place", "prop"]);
  if (expandedElementsOf(episode).some((e) => props.has(e.type)))
    out.push("props.js");
  const extra = new Set<string>(EXTRA_SETS);
  if (
    episode.episode.rotate ||
    episode.scenes.some((s) => {
      const set = s.compose?.set;
      return (
        set &&
        (set.rotate ||
          extra.has(set.type) ||
          (set.then ?? []).some((o) => extra.has(o.type)))
      );
    })
  )
    out.push("sets.js");
  if (
    episode.scenes.some((s) => {
      const t = transitionInto(s);
      return t && MOVING.has(t.type);
    })
  )
    out.push("transitions.js");
  const elements = expandedElementsOf(episode);
  const types = new Set<string>(elements.map((e) => e.type));
  for (const e of elements) {
    if (e.type === "cinematic" && e.direction) types.add("cinematic-shot");
    if (e.type === "site-card" && e.tour) types.add("site-tour");
    if (e.type !== "geo-map") continue;
    if (e.map.flow) types.add("geo-flow");
    if (e.map.data) types.add("geo-data");
    if (e.map.flight) types.add("geo-flight");
    if (e.map.journey) types.add("geo-journey");
  }
  const sets = new Set<string>(
    episode.scenes.flatMap((s) => {
      const set = s.compose?.set;
      return set ? [set.type, ...(set.then ?? []).map((o) => o.type)] : [];
    }),
  );
  if (elements.some((e) => e.type === "data-board" && e.chart.view === "map"))
    types.add("geo-map");
  for (const [file, use] of Object.entries(PACK_ADDONS))
    if (
      use.elements.some((t) => types.has(t)) ||
      (use.sets ?? []).some((t) => sets.has(t))
    )
      out.push(file);
  // stickman, round two (M7): actions, reactions, sets and props, lip sync, pauses
  if (episodeUsesSkitPlus(episode)) out.push("skit-plus.js");
  // a brand's accents over the series' fixed accent colours (M9.3)
  const c = episode.brand?.colors;
  if (c?.accent || c?.accent2 || c?.accent3) out.push("brand.js");
  return out;
}

/** Frames per second a clip is cut into for the render. */
const CLIP_FPS = 30;

/**
 * Every clip a `media` element plays, cut into JPEG frames under
 * assets/media/frames/<scene>-mv<k>/ (from its `start`, as long as its scene):
 * the render shows them frame by frame (see media.js).
 */
function cutClips(
  episode: SeriesEpisode,
  timeline: SeriesTimeline,
  episodeDir: string,
  dir: string,
): Record<string, ClipFrames> {
  const clips: Record<string, ClipFrames> = {};
  for (const scene of episode.scenes) {
    const dur = timeline.scenes.find((s) => s.id === scene.id)?.dur;
    let k = 0;
    for (const e of expandSceneRecipes(scene)?.elements ?? []) {
      if (e.type !== "media" || !isVideoSrc(e.src)) continue;
      const ref = `${scene.id}-mv${k++}`;
      if (!dur) continue;
      const rel = `assets/media/frames/${ref}`;
      const out = path.join(dir, ...rel.split("/"));
      mkdirSync(out, { recursive: true });
      const w = Math.min(
        1920,
        Math.round((e.w ?? (e.frame === "phone" ? 400 : 960)) / 2) * 2,
      );
      execFileSync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-y",
          "-ss",
          String(e.start ?? 0),
          "-i",
          path.resolve(episodeDir, e.src),
          "-t",
          String(
            e.trimEnd
              ? Math.min(dur, Math.max(1 / 30, e.trimEnd - (e.start ?? 0)))
              : dur,
          ),
          "-vf",
          `fps=${CLIP_FPS},scale=${w}:-2`,
          "-q:v",
          "4",
          path.join(out, "%04d.jpg"),
        ],
        { stdio: ["ignore", "ignore", "pipe"] },
      );
      const n = readdirSync(out).filter((f) => f.endsWith(".jpg")).length;
      if (n) clips[ref] = { dir: rel, n, fps: CLIP_FPS };
    }
  }
  return clips;
}

/** The media files an episode shows (paths relative to the episode file), its brand logo included. */
export function seriesMediaFiles(episode: SeriesEpisode): string[] {
  return [
    ...new Set([
      ...expandedElementsOf(episode).flatMap((e) =>
        e.type === "media" ? [e.src] : [],
      ),
      ...(episode.brand?.logo ? [episode.brand.logo] : []),
    ]),
  ];
}

const KIT_TYPES: Record<string, string> = {
  js: "text/javascript; charset=utf-8",
  woff2: "font/woff2",
  ttf: "font/ttf",
};

/**
 * One file of the kit a series page loads, as the project's `_kit` folder holds
 * it (`gsap.min.js`, `compose.js`, `js/<file>`, `fonts/<file>`), or null. The
 * preview serves these straight from the source, so it never copies the kit.
 */
export function seriesKitFile(
  rel: string,
): { body: Buffer; type: string } | null {
  const type = KIT_TYPES[rel.split(".").pop() ?? ""];
  if (!type) return null;
  if (rel === "gsap.min.js") return { body: readFileSync(GSAP_FILE), type };
  if (rel === "aspect.js") return { body: readFileSync(ASPECT_FILE), type };
  if (ADDON_FILES[rel]) return { body: readFileSync(ADDON_FILES[rel]), type };
  if (rel === "compose.js")
    return {
      body: Buffer.from(composeKitSource()),
      type,
    };
  const m = /^(js|fonts)\/([A-Za-z0-9._-]+)$/.exec(rel);
  if (!m) return null;
  const file = path.join(KIT_DIR, m[1]!, m[2]!);
  return existsSync(file) ? { body: readFileSync(file), type } : null;
}

/** The episode settings the root timeline reads (`window.EPISODE`). */
export function episodeConfig(episode: SeriesEpisode["episode"]) {
  return {
    mark: episode.mark,
    ...(episode.markFrom ? { markFrom: episode.markFrom } : {}),
    ...(episode.markTo ? { markTo: episode.markTo } : {}),
    noCaps: episode.noCaps,
    hud: episode.hud,
    ...(episode.letterbox ? { letterbox: true } : {}),
    ...(episode.glows ? { glows: episode.glows } : {}),
    ...(episode.captions ? { captions: episode.captions } : {}),
  };
}

/** The cast's looks for skits (`window.CAST`); nothing for an episode without a cast. */
function castScript(episode: SeriesEpisode): string {
  if (!episode.cast?.length) return "";
  const cast = Object.fromEntries(
    episode.cast.map((c) => [c.id, displayCast(c, episode)]),
  );
  return `window.CAST = ${JSON.stringify(cast)};\n`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function episodeUsesDevanagari(episode: SeriesEpisode): boolean {
  return /\p{Script=Devanagari}/u.test(JSON.stringify(episode));
}

/**
 * The page head every series page shares (the episode project and the preview):
 * the kit's scripts and fonts from `kit`, then the series CSS. `timeline` is the
 * script that sets window.TIMELINE (a file in the project, inline in a preview).
 */
export function seriesPageHead(input: {
  W: number;
  H: number;
  devanagari?: boolean;
  kit?: string;
  timeline?: string;
  /** A 9:16 or 1:1 episode: the framing script and the frame's furniture. */
  aspect?: SeriesAspect;
  /** Runtime add-ons the episode uses (`seriesAddons`). */
  addons?: string[];
  /** The episode's brand, and where the page finds its logo (default "assets/media/"). */
  brand?: SeriesBrand;
  media?: string;
}): string {
  const { W, H } = input;
  const kit = input.kit ?? "_kit";
  const timeline =
    input.timeline ?? `    <script src="${kit}/timeline.js"></script>`;
  const font = (family: string, file: string, format: string, extra = "") => {
    const face = (src: string, f: string, descriptors: string) =>
      `@font-face { font-family: "${family}"; src: url("${kit}/fonts/${src}") format("${f}"); ${descriptors} }`;
    const latin = face(file, format, extra);
    // Match the Latin face's exact weight/style. A broad variable weight range
    // changes Chrome's face selection for bold Latin text in mixed captions.
    return input.devanagari
      ? latin +
          "\n" +
          face(
            "NotoSansDevanagari.ttf",
            "truetype",
            extra +
              " unicode-range: U+0900-097F,U+1CD0-1CFF,U+A8E0-A8FF,U+200C-200D;",
          )
      : latin;
  };
  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="${kit}/gsap.min.js"></script>
${timeline}
    <script src="${kit}/js/kit.js"></script>
    <script src="${kit}/js/glimpse.js"></script>
    <script src="${kit}/js/series.js"></script>
    <script src="${kit}/compose.js"></script>
${aspectScript(input.aspect, kit)}${(input.addons ?? [])
    .map(
      (a) => `    <script src="${kit}/${a}"></script>
`,
    )
    .join("")}    <style>
      ${font("Bebas Neue", "bebas-neue.woff2", "woff2", "font-weight: 400;")}
      ${font("Caveat", "caveat.woff2", "woff2", "font-weight: 700;")}
      ${font("Archivo Black", "archivo-black-latin-400-normal.woff2", "woff2", "font-weight: 400;")}
      ${font("JetBrains Mono", "jetbrains-mono-latin-500-normal.woff2", "woff2", "font-weight: 500;")}
      ${font("Instrument Serif", "instrument-serif-latin-400-italic.woff2", "woff2", "font-style: italic; font-weight: 400;")}
      ${font("DM Sans", "DMSans-Regular.ttf", "truetype", "font-weight: 400;")}
      ${font("DM Sans", "DMSans-Medium.ttf", "truetype", "font-weight: 500;")}
      ${font("DM Sans", "DMSans-SemiBold.ttf", "truetype", "font-weight: 600;")}
      ${font("DM Sans", "DMSans-Bold.ttf", "truetype", "font-weight: 700;")}
      :root {
        --ink: #06070c; --ink2: #0d1018; --ink3: #151a26; --line: #262b3a; --paper: #f2f3f7; --mute: #8a90a2;
        --sun1: #ff9f43; --sun2: #ff5c8a; --sun3: #a78bff; --cyan: #22d3ee; --alarm: #ff4d5e; --money: #3ddc84;
        --grad: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff);
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: var(--ink); }
      #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; background: var(--ink); color: var(--paper); font-family: "DM Sans", sans-serif; font-weight: 500; }
      .abs { position: absolute; }
      .bebas { font-family: "Bebas Neue", sans-serif; font-weight: 400; line-height: 0.9; letter-spacing: 0.02em; }
      .serif { font-family: "Instrument Serif", serif; font-style: italic; font-weight: 400; }
      .mono { font-family: "JetBrains Mono", monospace; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; }
      .code { font-family: "JetBrains Mono", monospace; font-weight: 500; }
      .hand { font-family: "Caveat", cursive; font-weight: 700; }
      .gtext { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
      .glow { position: absolute; border-radius: 50%; filter: blur(110px); }
      .nowrap { white-space: nowrap; }
      #bg { position: absolute; inset: 0; }
      #bg-g1 { left: -260px; top: -220px; width: 1000px; height: 800px; }
      #bg-g2 { left: 1180px; top: 420px; width: 1000px; height: 800px; }
      #vig { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.6) 100%); pointer-events: none; }${input.addons?.includes("site-tour.js") ? "\n      #vig {opacity: .12} #grain {display:none}" : ""}
      #grain { position: absolute; left: -200px; top: -200px; width: 2320px; height: 1480px; opacity: 0.07; mix-blend-mode: overlay; pointer-events: none; }
      .lb { position: absolute; left: 0; width: 1920px; height: 70px; background: #000; }
      #lbt { top: 0; } #lbb { bottom: 0; }
      #mark { position: absolute; left: 56px; top: 40px; display: flex; align-items: center; gap: 12px; font-size: 15px; letter-spacing: 0.24em; color: rgba(242,243,247,0.8); opacity: 0; }
      #mark i { width: 10px; height: 10px; border-radius: 3px; background: var(--grad); }
      #hud { position: absolute; right: 56px; top: 36px; display: flex; gap: 12px; opacity: 0; }
      .hc { height: 40px; padding: 0 16px; border-radius: 20px; background: rgba(10,12,20,0.82); border: 1.5px solid #262b3a; display: flex; align-items: center; gap: 10px; font-size: 14px; letter-spacing: 0.18em; color: #9aa0b2; white-space: nowrap; }
      .hc b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 24px; letter-spacing: 0.04em; color: #f2f3f7; padding-top: 3px; }
      .hc i { width: 8px; height: 8px; border-radius: 50%; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); }
      #cap-wrap { position: absolute; left: 160px; right: 160px; bottom: 92px; display: flex; justify-content: center; pointer-events: none; }
      #cap { font-size: 38px; font-weight: 600; line-height: 1.25; color: #f6f7fb; text-align: center; white-space: nowrap; text-shadow: 0 2px 4px rgba(0,0,0,0.9), 0 0 24px rgba(0,0,0,0.85); letter-spacing: 0.005em; }
${aspectCss(input.aspect)}${brandCss(input.brand, input.media ?? "assets/media/")}    </style>`;
}

/**
 * The brand over the series look (M9.3): its colours replace the accent stops,
 * the page and the text, its font the body face, its logo the mark's dot.
 * Nothing without a brand, so unbranded episodes build byte for byte as before.
 */
export function brandCss(
  brand: SeriesBrand | undefined,
  media: string,
): string {
  if (!brand) return "";
  const c = brand.colors ?? {};
  const out: string[] = [];
  const vars: string[] = [];
  if (c.background) vars.push(`--ink: ${c.background};`);
  if (c.text) vars.push(`--paper: ${c.text};`);
  if (c.accent || c.accent2 || c.accent3) {
    const s1 = c.accent ?? "#ff9f43";
    const s2 = c.accent2 ?? c.accent ?? "#ff5c8a";
    const s3 = c.accent3 ?? c.accent2 ?? c.accent ?? "#a78bff";
    vars.push(
      `--sun1: ${s1}; --sun2: ${s2}; --sun3: ${s3}; --grad: linear-gradient(90deg, ${s1}, ${s2} 55%, ${s3});`,
    );
    out.push(
      `      .hc i { background: linear-gradient(135deg, ${s1}, ${s2} 55%, ${s3}); }`,
    );
  }
  if (vars.length) out.unshift(`      :root { ${vars.join(" ")} }`);
  if (c.text) out.push(`      #cap { color: ${c.text}; }`);
  if (brand.font)
    out.push(
      `      #root { font-family: "${brand.font}", "DM Sans", sans-serif; }`,
    );
  if (brand.logo)
    out.push(
      `      #mark i { width: 30px; height: 30px; border-radius: 6px; background: url("${media}${brand.logo}") center / contain no-repeat; }`,
    );
  return out.length ? `${out.join("\n")}\n` : "";
}

/** The framing script for a 9:16 or 1:1 page (nothing for 16:9). */
function aspectScript(aspect: SeriesAspect | undefined, kit: string): string {
  if (!aspect || aspect === "16:9") return "";
  return `    <meta name="series-aspect" content="${aspect}" />
    <script src="${kit}/aspect.js"></script>
`;
}

/**
 * The series furniture in a 9:16 or 1:1 frame: the mark and HUD stacked at the
 * top, captions wrapping in a band above the platform's buttons, grain and
 * glows over the whole frame, no letterbox.
 */
function aspectCss(aspect: SeriesAspect | undefined): string {
  if (!aspect || aspect === "16:9") return "";
  const { w, h } = SERIES_FRAMES[aspect];
  const tall = aspect === "9:16";
  const { l, r, b, font } = portraitCaptionBand();
  return `      #root { width: ${w}px; height: ${h}px; }
      #grain { width: ${h + 400}px !important; height: ${h + 400}px !important; }
      #bg-g2 { left: ${w - 700}px; top: ${h - 640}px; }
      .lb { display: none; }
      #mark { left: ${tall ? 90 : 56}px; top: ${tall ? 196 : 40}px; }
      #hud { left: ${tall ? 90 : 56}px; right: auto; top: ${tall ? 236 : 76}px; }
      #cap-wrap { left: ${tall ? l : 80}px; right: ${tall ? w - r : 80}px; bottom: ${tall ? h - b : 56}px; align-items: flex-end; }
      #cap { font-size: ${tall ? font : 40}px; line-height: 1.22; white-space: normal; max-width: ${tall ? "100%" : "920px"}; }
      ${tall ? `#cap { min-width: 0; overflow-wrap: anywhere; text-wrap: balance; }
      #cap .kw, #cap .kn { max-width: calc(100% - .44em); }` : ""}
`;
}

/** The layer over the scenes: vignette, grain, letterbox, series mark, HUD and captions. */
export function seriesFxLayer(cfg: ReturnType<typeof episodeConfig>): string {
  const hud = cfg.hud
    .map(
      (h, i) =>
        `<div class="hc"><i></i>${escapeHtml(h.label)}<b id="hv${i}"></b></div>`,
    )
    .join("");
  return `<div id="vig"></div>
        <canvas id="grain" width="580" height="370"></canvas>
        ${cfg.letterbox ? '<div class="lb" id="lbt"></div><div class="lb" id="lbb"></div>' : ""}
        <div id="mark" class="mono"><i></i>${escapeHtml(cfg.mark)}</div>
        <div id="hud" class="mono">${hud}</div>
        <div id="cap-wrap"><div id="cap"></div></div>`;
}

/**
 * The series root timeline (captions, mark, HUD, glows), inlined into a page;
 * with a caption style (`episode.captions`), the overlay that draws it after.
 */
export function seriesRootScript(
  cfg?: Pick<ReturnType<typeof episodeConfig>, "captions">,
): string {
  const root = readFileSync(path.join(KIT_DIR, "js", "root.js"), "utf8");
  if (!cfg?.captions) return root;
  const styled = root + readFileSync(CAPTIONS_FILE, "utf8");
  return skitCaptions(cfg.captions)
    ? styled + readFileSync(CAPTIONS_PLUS_FILE, "utf8")
    : styled;
}

/** The caption styles overlay (karaoke words, speaker names). */
const CAPTIONS_FILE = path.resolve("src/series/compose/captions.js");
/** The skit caption styles (pop, comic, names above, tint), after the overlay. */
const CAPTIONS_PLUS_FILE = path.resolve("src/series/compose/captions-plus.js");

/** Whether a caption style needs the skit styles (M7.1); older styles build as before. */
export function skitCaptions(
  captions: NonNullable<SeriesEpisode["episode"]["captions"]>,
): boolean {
  return (
    captions.style === "pop" ||
    captions.style === "comic" ||
    captions.speakers === "above" ||
    captions.tint === true
  );
}

export interface SeriesProjectInput {
  episode: SeriesEpisode;
  timeline: SeriesTimeline;
  /** Folder the episode file is in: custom scene paths are relative to it. */
  episodeDir: string;
  /** Output folder; created if missing. */
  dir: string;
  /** The finished audio mix to play under the episode, if any. */
  audioPath?: string;
  /** Render the 1920×1080 stage smaller, as a whole (a 720p preview is 2/3). */
  scale?: number;
  /** Build for this frame instead of the episode's own (a vertical cut). */
  aspect?: SeriesAspect;
}

const COVER_TYPES = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/**
 * A thumbnail card can show the creator's own cover image (`data.image`, a path
 * relative to the episode file, or absolute) instead of the generated card.
 * The image is copied into the project and the card points at the copy.
 */
function withCover(
  scene: SeriesEpisode["scenes"][number],
  episodeDir: string,
  dir: string,
): SeriesEpisode["scenes"][number] {
  const image = scene.data.image;
  if (scene.format !== "thumb" || typeof image !== "string" || !image)
    return scene;
  const source = path.resolve(episodeDir, image);
  const ext = path.extname(source).toLowerCase();
  if (!COVER_TYPES.has(ext))
    throw new Error(
      `Scene ${scene.id}: the cover image must be .jpg, .png or .webp (got "${image}")`,
    );
  if (!existsSync(source))
    throw new Error(`Scene ${scene.id}: cover image not found: ${source}`);
  mkdirSync(path.join(dir, "assets", "cover"), { recursive: true });
  const name = `${scene.id}-cover${ext}`;
  copyFileSync(source, path.join(dir, "assets", "cover", name));
  return {
    ...scene,
    data: { ...scene.data, imageSrc: `assets/cover/${name}` },
  };
}

export function writeSeriesProject(input: SeriesProjectInput): string {
  if (input.episode.cafe || input.episode.world) return writeCafeProject(input);
  const { timeline, dir } = input;
  const slots = resolveSeriesSlots(input.episode, input.episodeDir),
    episode = slots.episode;
  // a preview renders the same 1920×1080 stage, scaled down as a whole
  const scale =
    input.scale && input.scale > 0 && input.scale < 1 ? input.scale : 1;
  const aspect = input.aspect ?? episode.episode.aspect ?? "16:9";
  const frame = SERIES_FRAMES[aspect];
  const W = Math.round(frame.w * scale);
  const H = Math.round(frame.h * scale);
  const cfg = episodeConfig(episode.episode);
  // The usual post-roll exposes the empty stage between a loop's last and
  // first frames. End both the HTML composition and its GSAP clock on the cut.
  const loop =
    episode.scenes.length > 0 &&
    episode.scenes.every((s) =>
      s.compose?.elements.some(
        (e) =>
          e.type === "cinematic" &&
          (episode.scenes.length === 1 || e.direction),
      ),
    );
  const total = loop ? timeline.total : +(timeline.total + 0.05).toFixed(3);

  for (const sub of ["fonts", "js"]) {
    mkdirSync(path.join(dir, "_kit", sub), { recursive: true });
    for (const file of readdirSync(path.join(KIT_DIR, sub)))
      copyFileSync(
        path.join(KIT_DIR, sub, file),
        path.join(dir, "_kit", sub, file),
      );
  }
  copyFileSync(GSAP_FILE, path.join(dir, "_kit", "gsap.min.js"));
  if (aspect !== "16:9")
    copyFileSync(ASPECT_FILE, path.join(dir, "_kit", "aspect.js"));
  const addons = seriesAddons(episode);
  for (const a of addons) {
    const target = path.join(dir, "_kit", a);
    if (a === "atlas-geometry.js") writeFileSync(target, readVerifiedAtlas());
    else copyFileSync(ADDON_FILES[a]!, target);
  }
  // the files media elements show, copied in under assets/media/<their path>
  for (const src of new Set([
    ...seriesMediaFiles(episode),
    ...slots.files.keys(),
  ])) {
    const from = path.resolve(input.episodeDir, src);
    const slotFile = slots.files.get(src);
    if (!slotFile && !existsSync(from))
      throw new Error(`Media file not found: ${src} (looked in ${from})`);
    const to = path.join(dir, "assets", "media", ...src.split("/"));
    mkdirSync(path.dirname(to), { recursive: true });
    if (slotFile) writeFileSync(to, slotFile);
    else copyFileSync(from, to);
  }
  const copiedMedia = path.join(dir, "assets", "media");
  if (slots.credits.length) {
    writeFileSync(
      path.join(copiedMedia, "episode.json"),
      JSON.stringify(episode, null, 2),
    );
    writeFileSync(
      path.join(copiedMedia, "credits.json"),
      JSON.stringify(slots.credits, null, 2),
    );
  }
  const bibliography = seriesBibliography(episode);
  if (episode.evidence || bibliography.mapCredits?.length)
    writeFileSync(
      path.join(dir, "bibliography.json"),
      JSON.stringify(publicCitations(bibliography), null, 2),
    );
  const chapters = episode.scenes.flatMap((s, i) =>
    s.chapter
      ? [{ title: s.chapter, scene: s.slug, start: timeline.scenes[i]!.start }]
      : [],
  );
  if (chapters.length)
    writeFileSync(
      path.join(dir, "chapters.json"),
      JSON.stringify(chapters, null, 2),
    );
  const shots = shotTimeline(episode, timeline);
  if (shots.length)
    writeFileSync(path.join(dir, "shots.json"), JSON.stringify(shots, null, 2));
  const clips = cutClips(episode, timeline, copiedMedia, dir);
  writeFileSync(path.join(dir, "_kit", "compose.js"), composeKitSource());
  writeFileSync(
    path.join(dir, "_kit", "timeline.js"),
    `window.TIMELINE = ${JSON.stringify(timeline)};\nwindow.EPISODE = ${JSON.stringify(loop ? { ...cfg, loop } : cfg)};\n${castScript(episode)}`,
  );

  mkdirSync(path.join(dir, "compositions"), { recursive: true });
  episode.scenes.forEach((scene, i) => {
    const file = path.join(
      dir,
      "compositions",
      `${scene.id}-${scene.slug}.html`,
    );
    const generated = formatComposition(
      withCover(
        applyShotTiming(scene, timeline.scenes[i]!, i),
        input.episodeDir,
        dir,
      ),
      aspect,
      {
        ...(Object.keys(clips).length ? { clips } : {}),
        ...(episode.episode.rotate ? { rotate: episode.episode.rotate } : {}),
        brand: episode.brand,
        noCaps: episode.episode.noCaps,
        prev: episode.scenes[i - 1],
        next: episode.scenes[i + 1],
      },
    );
    if (generated !== null) writeFileSync(file, generated);
    else if (aspect !== "16:9")
      writeFileSync(
        file,
        reframed(
          readFileSync(path.resolve(input.episodeDir, scene.src!), "utf8"),
          aspect,
        ),
      );
    else copyFileSync(path.resolve(input.episodeDir, scene.src!), file);
  });

  let audio = "";
  if (input.audioPath) {
    mkdirSync(path.join(dir, "assets", "audio"), { recursive: true });
    copyFileSync(input.audioPath, path.join(dir, "assets", "audio", "mix.wav"));
    audio = `      <audio id="mix" src="assets/audio/mix.wav" data-start="0" data-duration="${total}" data-track-index="20"></audio>\n`;
  }

  const mounts = timeline.scenes
    .map(
      (s, i) =>
        `      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}-${s.slug}.html" data-start="${s.start}" data-duration="${s.dur}" data-track-index="${1 + (i % 2)}" data-width="${frame.w}" data-height="${frame.h}"></div>`,
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
  <head>
${seriesPageHead({ W, H, aspect, addons, brand: episode.brand, devanagari: episodeUsesDevanagari(episode) })}
    <style>
      #root [data-series-inactive] { opacity: 0 !important; pointer-events: none; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="${W}" data-height="${H}"${scale !== 1 ? ` style="width: ${W}px; height: ${H}px"><div id="stage" style="position: absolute; left: 0; top: 0; width: ${frame.w}px; height: ${frame.h}px; transform: scale(${scale}); transform-origin: 0 0">` : ">"}
      <div id="bg" class="clip" data-start="0" data-duration="${total}" data-track-index="0">
        <div id="bg-g1" class="glow"></div><div id="bg-g2" class="glow"></div>
      </div>
${mounts}
      <div id="fx" class="clip" data-start="0" data-duration="${total}" data-track-index="8">
        ${seriesFxLayer(cfg)}
      </div>
${scale !== 1 ? "      </div>\n" : ""}${audio}    </div>
    <script>
${seriesRootScript(cfg)}
      // Capture workers can seek straight into different frames. Hide each
      // inactive host as a group, even if a nested label sets visibility:visible.
      // Keep it in the layout so text measurements don't depend on seek order.
      (() => {
        const main = window.__timelines.main;
        const { scenes, total } = window.TIMELINE;
        const mounts = scenes.map(scene => document.getElementById(scene.id));
        const sync = () => {
          const time = main.time();
          mounts.forEach((mount, index) => {
            const end = scenes[index + 1]?.start ?? total;
            mount.toggleAttribute("data-series-inactive", time < scenes[index].start || time >= end);
          });
        };
        main.eventCallback("onUpdate", sync);
        sync();
      })();
    </script>
  </body>
</html>
`;
  writeFileSync(path.join(dir, "index.html"), html);
  return path.join(dir, "index.html");
}
