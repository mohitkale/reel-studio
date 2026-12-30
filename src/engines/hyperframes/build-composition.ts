import { getCharacter } from "@/engines/hyperframes/presenter/characters";
import { buildPresenterClips } from "@/engines/hyperframes/presenter/build-presenter-clips";
import type { Accent, Blink, MouthKey } from "@/video/visemes";
import { buildMultiSeriesScene } from "./motion/multi-series-scene";
import { buildAdaptiveScene, ADAPTIVE_STYLES } from "./motion/adaptive-blocks";
import { resolveSequenceContinuity } from "@/production/sequence-continuity";
import { buildSequenceHandoffs } from "./motion/sequence-handoff";
import type { RenderSection } from "@/production/render-sections";
import { escapeHtml } from "@/lib/html";
import { MOTION_LIBRARY_STYLES } from "./motion/library-styles";
import { colorContrast, readableMotionPalette } from "@/video/readable-palette";
import { buildTextFitScript } from "./text-fit";
import { HYPERFRAMES_PAINT_BARRIER } from "./paint-barrier";
import { validateMotionForReel } from "@/video/motion-spec";
import { compileDirectorMotion } from "@/video/director-motion";
import { compileMotionShot } from "./motion/compile-shot";
import { LOCALIZABLE_GSAP_URLS, GSAP_PREVIEW_URL } from "./runtime";
/**
 * Build a HyperFrames HTML composition from ReelProps.
 * Deterministic, seekable CSS + GSAP motion — framework-independent data.
 */

import type { BrandTokens } from "@/video/tokens";
import type {
  ReelBeat,
  ReelCaptionCue,
  ReelProps,
  ReelScene,
  SceneMood,
} from "@/video/types";
import { coverFrames } from "@/video/types";
import {
  DEFAULT_ENERGY_ID,
  DEFAULT_STYLE_ID,
  getMotionRecipe,
  getStyleChrome,
  getTransitionFrames,
  normalizeEnergyId,
  normalizeStyleId,
} from "@/video/visual-style";
import { normalizeHfTemplateId } from "@/engines/hyperframes/templates";
import { getCatalogBlockByTemplateId } from "@/engines/hyperframes/catalog/manifest";
import { buildCatalogSceneBlock } from "@/engines/hyperframes/catalog/build-scene";
import { sceneDefinitionForTemplate } from "@/engines/hyperframes/scenes/registry";
import {
  THEME_STYLES,
  themeRootAttributes,
  themeRootStyle,
} from "@/engines/hyperframes/theme-styles";
import { getTheme } from "@/video/themes";
import { directReel } from "@/video/visual-director";
import { flowCut } from "@/video/motion-flow";
import { pickTransitions } from "@/video/transitions";
import { planLook } from "@/video/variety";
import {
  NATIVE_CATALOG_STYLES,
  buildGsapMotionBootScript,
  buildCinematicClassicVisual,
} from "@/engines/hyperframes/catalog/native-visuals";
import { resolveProductionLayout } from "@/production/layout";
import {
  buildHyperframesPresetScene,
  HYPERFRAMES_PRESET_STYLES,
} from "@/engines/hyperframes/presets/registry";
import { buildAudioMixPlan, type AudioMixPlan } from "@/lib/audio-mix";
import {
  hyperframesBrandFont,
  localizeHyperframesRenderFonts,
} from "@/engines/hyperframes/render-fonts";
import {
  buildTypeMotionScene,
  TYPE_MOTION_STYLES,
} from "@/engines/hyperframes/motion/type-scenes";
import {
  buildDataMotionScene,
  DATA_MOTION_STYLES,
} from "@/engines/hyperframes/motion/data-scenes";
import {
  buildDiagramMotionScene,
  DIAGRAM_MOTION_STYLES,
} from "@/engines/hyperframes/motion/diagram-scenes";
import {
  buildMediaMotionScene,
  MEDIA_MOTION_STYLES,
} from "@/engines/hyperframes/motion/media-scenes";
import {
  buildStoryMotionScene,
  STORY_MOTION_STYLES,
} from "@/engines/hyperframes/motion/story-scenes";
import {
  buildRegisteredMotionScene,
  REGISTERED_MOTION_STYLES,
} from "./motion/registered-blocks";
import { isMediaMotionRecipe } from "@/production/motion";
import {
  buildSemanticScene,
  SEMANTIC_GRAPHIC_STYLES,
} from "./motion/semantic-blocks";
import {
  buildShowpieceScene,
  SHOWPIECE_STYLES,
} from "./motion/showpiece-blocks";
import { semanticStorySource } from "@/production/semantic-direction";
import {
  CELESTIAL_STYLES,
  decorateCelestialType,
} from "./motion/celestial-blocks";
import { resolveSemanticGraphic } from "@/production/semantic-direction";
import {
  resolveCaptionRenderStyle,
  splitCaptionText,
  splitCaptionWords,
} from "@/lib/caption-render";

/** Style element content needs CSS string escaping, not HTML entities. */
function cssFontStack(value: string): string {
  const generic = new Set([
    "serif",
    "sans-serif",
    "monospace",
    "cursive",
    "fantasy",
    "system-ui",
    "ui-serif",
    "ui-sans-serif",
    "ui-monospace",
  ]);
  return value
    .split(",")
    .map((part) => {
      const family = part.trim().replace(/^(['"])(.*)\1$/, "$2");
      if (generic.has(family)) return family;
      return JSON.stringify(family).replace(/</g, "\\3c ");
    })
    .join(", ");
}

function emphasize(text: string, emphasis: string[]): string {
  let html = escapeHtml(text);
  for (const phrase of emphasis) {
    const safe = escapeHtml(phrase.trim());
    if (!safe) continue;
    html = html.replace(
      new RegExp(safe.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
      `<span class="em">${safe}</span>`,
    );
  }
  return html.replace(/\n/g, "<br/>");
}

/** Words of the scene on screen at a frame that the storyboard marked for emphasis. */
function emphasisForCue(props: ReelProps, frame: number): Set<string> {
  const beat = props.timeline.find(
    (b) => frame >= b.startFrame && frame < b.startFrame + b.durationFrames,
  );
  const scene = beat && props.scenes.find((s) => s.id === beat.sceneId);
  const words = new Set<string>();
  for (const phrase of scene?.emphasis ?? []) {
    for (const word of phrase.toLowerCase().split(/\s+/)) {
      const clean = word.replace(/[^\p{L}\p{N}]/gu, "");
      if (clean) words.add(clean);
    }
  }
  return words;
}

function captionCueHtml(input: {
  cue: ReelCaptionCue;
  coverSeconds: number;
  fps: number;
  maxWordsPerLine: number;
  maxLines: number;
  highlightMode: "none" | "word" | "phrase" | "karaoke";
  activeWordColor: string;
  /** Lower-case words the storyboard marked for emphasis in this cue's scene. */
  emphasis?: ReadonlySet<string>;
}): { html: string; lineScale: number } {
  const { cue } = input;
  if (!cue.words?.length) {
    const lines = splitCaptionText(cue.text, input.maxWordsPerLine);
    const color =
      input.highlightMode === "phrase"
        ? ` style="color:${input.activeWordColor}"`
        : "";
    return {
      html: lines
        .map(
          (line) =>
            `<span class="rs-caption-line" data-layout-allow-overlap data-layout-allow-occlusion${color}>${escapeHtml(line)}</span>`,
        )
        .join(""),
      lineScale: Math.max(0.65, Math.min(1, input.maxLines / lines.length)),
    };
  }

  const lines = splitCaptionWords(cue.words, input.maxWordsPerLine);
  let wordIndex = 0;
  const html = lines
    .map((line) => {
      const words = line
        .map((word) => {
          const index = wordIndex++;
          const start = input.coverSeconds + word.startFrame / input.fps;
          const end =
            input.highlightMode === "karaoke"
              ? input.coverSeconds + cue.endFrame / input.fps
              : input.coverSeconds + word.endFrame / input.fps;
          const active =
            input.highlightMode === "word" || input.highlightMode === "karaoke"
              ? `<span class="clip rs-caption-active" data-start="${start.toFixed(3)}" data-duration="${Math.max(1 / input.fps, end - start).toFixed(3)}" data-track-index="21" style="color:${input.activeWordColor}">${escapeHtml(word.text)}</span>`
              : "";
          const color =
            input.highlightMode === "phrase"
              ? ` style="color:${input.activeWordColor}"`
              : "";
          const emphasised = input.emphasis?.has(
            word.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
          )
            ? " rs-caption-emph"
            : "";
          return `<span class="rs-caption-word${emphasised}" data-word-index="${index}"${color}><span>${escapeHtml(word.text)}</span>${active}</span>`;
        })
        .join(" ");
      return `<span class="rs-caption-line" data-layout-allow-overlap data-layout-allow-occlusion>${words}</span>`;
    })
    .join("");
  return {
    html,
    lineScale: Math.max(0.65, Math.min(1, input.maxLines / lines.length)),
  };
}

function moodGradient(mood?: SceneMood): string {
  switch (mood) {
    case "energetic":
      return "linear-gradient(160deg,#1a0b2e 0%,#4a1c6b 45%,#ff4d6d 100%)";
    case "calm":
      return "linear-gradient(160deg,#0b1c24 0%,#1b4332 50%,#95d5b2 100%)";
    case "dramatic":
      return "linear-gradient(160deg,#0d0d0d 0%,#3d0000 55%,#8b0000 100%)";
    case "playful":
      return "linear-gradient(160deg,#1b1030 0%,#5b2c6f 40%,#f4a261 100%)";
    case "inspiring":
      return "linear-gradient(160deg,#0f2027 0%,#203a43 40%,#f6c177 100%)";
    case "tech":
      return "linear-gradient(160deg,#050816 0%,#0b132b 50%,#1c7ed6 100%)";
    case "nature":
      return "linear-gradient(160deg,#081c15 0%,#1b4332 45%,#74c69d 100%)";
    default:
      return "linear-gradient(160deg,#0b0f19 0%,#1a1a2e 50%,#16213e 100%)";
  }
}

function listItems(scene: ReelScene): string[] {
  if (scene.items?.length) return scene.items;
  return scene.text
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function sceneInnerHtml(scene: ReelScene, tokens: BrandTokens): string {
  const templateId = normalizeHfTemplateId(scene.templateId);
  const textHtml = emphasize(scene.text, scene.emphasis);
  const visual = scene.visual ? escapeHtml(scene.visual) : "";
  const accent = tokens.accent ?? "#ff6b4a";
  const fg = tokens.foreground ?? "#f8fafc";
  const speaker =
    visual && /^(interviewer|candidate|host|guest)$/i.test(visual.trim())
      ? visual.trim().toUpperCase()
      : "";

  if (scene.hideText) {
    return `<div class="scene-blank"></div>`;
  }

  const speakerChip = speaker
    ? `<p class="speaker-chip" style="color:${fg};border-color:${accent}">${escapeHtml(speaker)}</p>`
    : "";

  switch (templateId) {
    case "hf-opener":
      return `
        <div class="tpl tpl-opener">
          ${speakerChip}
          <div class="accent-bar" style="background:${accent}"></div>
          <p class="opener-text" style="color:${fg}">${textHtml}</p>
        </div>`;
    case "hf-statement":
      return `
        <div class="tpl tpl-statement">
          ${speakerChip}
          <p class="statement-text" style="color:${fg}">${textHtml}</p>
          <div class="underline" style="background:${accent}"></div>
        </div>`;
    case "hf-list": {
      const items = listItems(scene);
      const marker = visual && !speaker ? visual : "→";
      return `
        <div class="tpl tpl-list">
          ${speakerChip}
          <ul>
            ${items
              .map(
                (item, i) => `
              <li class="list-item" style="--i:${i};color:${fg}">
                <span class="marker" style="color:${accent}">${escapeHtml(marker)}</span>
                <span>${escapeHtml(item)}</span>
              </li>`,
              )
              .join("")}
          </ul>
        </div>`;
    }
    case "hf-stat":
      return `
        <div class="tpl tpl-stat">
          ${speakerChip}
          <div class="stat-num" style="color:${accent}">${visual || "—"}</div>
          <p class="stat-text" style="color:${fg}">${textHtml}</p>
        </div>`;
    case "hf-quote":
      return `
        <div class="tpl tpl-quote">
          ${speakerChip}
          <div class="qmark" style="color:${accent}">“</div>
          <p class="quote-text" style="color:${fg}">${textHtml}</p>
          ${
            visual && !speaker
              ? `<p class="quote-attr" style="color:${fg}">— ${visual}</p>`
              : ""
          }
        </div>`;
    case "hf-cta":
      return `
        <div class="tpl tpl-cta">
          ${speakerChip}
          <p class="cta-text" style="color:${fg}">${textHtml}</p>
          <div class="cta-pill" style="background:${accent};color:#0b0f19">
            ${visual || "Follow"}
          </div>
          ${
            tokens.handle
              ? `<p class="cta-handle" style="color:${fg}">@${escapeHtml(tokens.handle.replace(/^@/, ""))}</p>`
              : ""
          }
        </div>`;
    default:
      return `
        <div class="tpl tpl-statement">
          ${speakerChip}
          <p class="statement-text" style="color:${fg}">${textHtml}</p>
        </div>`;
  }
}

function backgroundLayer(
  scene: ReelScene,
  absoluteStart: number,
  durationSec: number,
): string {
  if (scene.background?.type === "image" && scene.background.url) {
    const effect = scene.background.effect ?? "ken-burns";
    const dur = Math.max(0.05, durationSec);
    // Seekable CSS animations: HyperFrames' CSS adapter drives these via
    // animation-delay during capture; the preview seek script does the same.
    return `<div class="bg-photo bg-fx-${escapeHtml(effect)}"
                 data-start="${absoluteStart.toFixed(3)}"
                 data-duration="${dur.toFixed(3)}"
                 data-effect="${escapeHtml(effect)}"
                 style="background-image:url('${escapeHtml(scene.background.url)}');animation-duration:${dur.toFixed(3)}s"></div>
            <div class="bg-scrim"></div>`;
  }
  if (scene.background?.type === "video" && scene.background.url) {
    return `<div class="bg-scrim"></div>`;
  }
  return `<div class="bg-mood" style="background:${moodGradient(scene.mood)}"></div>`;
}

function timedVideoLayer(
  scene: ReelScene,
  absoluteStart: number,
  durationSec: number,
): string {
  if (scene.background?.type !== "video" || !scene.background.url) return "";
  const dur = Math.max(0.05, durationSec);
  return `<video id="scene-${escapeHtml(scene.id)}-stock-video" class="bg-video clip" src="${escapeHtml(scene.background.url)}"
                 data-start="${absoluteStart.toFixed(3)}" data-duration="${dur.toFixed(3)}" data-media-start="${scene.background.startSeconds ?? 0}"
                 data-track-index="0" muted playsinline preload="auto"></video>`;
}

function addBackgroundToPresetScene(
  html: string,
  backgroundHtml: string,
): string {
  if (!backgroundHtml) return html;
  return html
    .replace('class="clip scene ', 'class="clip scene has-photo ')
    .replace(/(<div class="fx-stage[^>]*>)/, `${backgroundHtml}\n    $1`);
}

const PHOTO_TEXT_DIALOGUE =
  /fx-dlg-(?:opener|statement|stat|quote|cta|kinetic-text|definition)\b/;

/** A text scene that has a photograph behind it drops its panel (see .photo-text). */
export function markPhotoText(block: string): string {
  if (
    block.includes("photo-hero") ||
    !block.includes('class="bg-photo') ||
    !PHOTO_TEXT_DIALOGUE.test(block)
  )
    return block;
  return block.replace('class="clip scene ', 'class="clip scene photo-text ');
}

function framesToSeconds(frames: number, fps: number): number {
  if (frames <= 0) return 0;
  return Math.max(0.05, frames / Math.max(1, fps));
}

const STYLES = `
  @font-face { font-family: "DM Sans"; src: local("Arial"); }
  @font-face { font-family: "Anton"; src: local("Impact"); }
  @font-face { font-family: "Instrument Serif"; src: local("Georgia"); }
  @font-face { font-family: "Impact"; src: local("Impact"); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: #05070d; font-family: "DM Sans", system-ui, sans-serif;
    display: flex; align-items: center; justify-content: center;
  }
  /* fit-wrap owns the scaled layout box; #root keeps authored px and is
     visually scaled inside so portrait previews/fullscreen letterbox cleanly. */
  #fit-wrap {
    position: relative;
    flex-shrink: 0;
    overflow: hidden;
  }
  #root {
    position: absolute;
    left: 0;
    top: 0;
    overflow: hidden;
    container-type: size;
    transform-origin: top left;
  }
  /*
   * HyperFrames toggles inline visibility on [data-start] clips during capture.
   * Keep opacity at 1 so scenes aren't stuck invisible when only HF visibility
   * flips (our .is-active class is mainly for the in-editor iframe preview).
   */
  .scene {
    position: absolute; inset: 0; display: flex; align-items: stretch;
    justify-content: stretch; opacity: 1; isolation: isolate;
  }
  .bg-mood, .bg-photo, .bg-video, .bg-scrim {
    position: absolute; inset: 0;
  }
  .bg-photo {
    background-size: cover; background-position: center;
    will-change: transform;
    animation-timing-function: linear;
    animation-fill-mode: both;
    animation-play-state: paused;
  }
  @keyframes hf-ken-burns {
    from { transform: scale(1); }
    to { transform: scale(1.08); }
  }
  @keyframes hf-pan-left {
    from { transform: scale(1.14) translateX(4%); }
    to { transform: scale(1.14) translateX(-4%); }
  }
  @keyframes hf-pan-right {
    from { transform: scale(1.14) translateX(-4%); }
    to { transform: scale(1.14) translateX(4%); }
  }
  @keyframes hf-pan-up {
    from { transform: scale(1.14) translateY(4%); }
    to { transform: scale(1.14) translateY(-4%); }
  }
  @keyframes hf-pan-down {
    from { transform: scale(1.14) translateY(-4%); }
    to { transform: scale(1.14) translateY(4%); }
  }
  .bg-fx-ken-burns { animation-name: hf-ken-burns; }
  .bg-fx-pan-left { animation-name: hf-pan-left; }
  .bg-fx-pan-right { animation-name: hf-pan-right; }
  .bg-fx-pan-up { animation-name: hf-pan-up; }
  .bg-fx-pan-down { animation-name: hf-pan-down; }
  .bg-video { width: 100%; height: 100%; object-fit: cover; }
  .bg-scrim {
    background: linear-gradient(180deg, rgba(5,7,13,.42) 0%, rgba(5,7,13,.55) 45%, rgba(5,7,13,.88) 100%);
  }
  /* Stock photo under native stages: let imagery breathe through the mesh. */
  .scene.has-photo .bg-scrim {
    background: linear-gradient(180deg, rgba(5,7,13,.55) 0%, rgba(5,7,13,.62) 40%, rgba(5,7,13,.92) 100%);
    z-index: 1;
  }
  .scene.has-photo .fx-stage {
    background: transparent !important;
  }
  .scene.has-photo .fx-void,
  .scene.has-photo .fx-term-bg,
  .scene.has-photo .fx-block-a,
  .scene.has-photo .fx-deep,
  .scene.has-photo .fx-studio,
  .scene.has-photo .fx-bill-bg,
  .scene.has-photo .fx-min-bg {
    opacity: 0.42;
  }
  /* Picture scene: the photograph is the scene. */
  .scene.photo-hero .bg-scrim {
    background: linear-gradient(180deg, rgba(5,7,13,.18) 0%, rgba(5,7,13,0) 38%, rgba(5,7,13,.5) 66%, rgba(5,7,13,.86) 100%);
  }
  .scene.photo-hero .fx-stage > :not(.fx-content) { display: none; }
  /* The id selector outranks the theme's per-layout panel styling. */
  #root .scene.photo-hero .fx-panelled .fx-dialogue.fx-dlg-broll {
    top: auto; bottom: calc(var(--safe-bottom, 10%) + 16%); height: auto;
    background: none !important; border: 0 !important; box-shadow: none !important;
    padding: 0; align-items: flex-start; text-align: left;
  }
  #root .scene.photo-hero .fx-panelled .fx-lt-plate {
    height: auto; background: none !important; border: 0 !important; border-radius: 0;
    backdrop-filter: none; padding: 0; box-shadow: none !important;
    text-shadow: 0 2px 18px rgba(0,0,0,.7), 0 1px 3px rgba(0,0,0,.6);
  }
  #root .scene.photo-hero .fx-dlg-broll .fx-line-inner {
    font-size: calc(var(--frame-h, 1920px) * 0.05) !important; white-space: normal;
  }
  /* Text scene over a photograph: no panel, the words sit on a darkened picture. */
  .scene.photo-text .bg-scrim {
    background: linear-gradient(180deg, rgba(5,7,13,.5) 0%, rgba(5,7,13,.58) 55%, rgba(5,7,13,.82) 100%);
  }
  .scene.photo-text .fx-stage > :not(.fx-content) { display: none; }
  #root .scene.photo-text .fx-panelled .fx-dialogue {
    background: none !important; border: 0 !important; box-shadow: none !important;
    backdrop-filter: none;
  }
  #root .scene.photo-text .fx-panelled .fx-dialogue * { text-shadow: 0 2px 16px rgba(0,0,0,.6); }
  .scene.has-photo .recipe-editorial .fx-paper {
    opacity: 0.78;
  }
  .content {
    position: relative; z-index: 2; flex: 1;
    display: flex; align-items: center; justify-content: center;
    padding: var(--safe-top, 10%) var(--safe-right, 8%) var(--safe-bottom, 10%) var(--safe-left, 8%);
  }
  .em { color: inherit; box-shadow: inset 0 -0.22em 0 0 var(--accent, #ff6b4a); }
  .speaker-chip {
    display: inline-flex; align-items: center; gap: 8px;
    font-size: 18px; font-weight: 800; letter-spacing: 0.18em;
    text-transform: uppercase; opacity: 0.8;
    border: 1px solid; border-radius: 999px;
    padding: 8px 14px; margin-bottom: 22px;
  }
  .tpl { width: 100%; max-width: min(92%, var(--content-max-width, 92%)); }
  .tpl-opener .accent-bar {
    width: 72px; height: 8px; border-radius: 999px; margin-bottom: 28px;
    transform: scaleX(0); transform-origin: left;
  }
  /* cqw = % of the authored stage, so scaled previews keep correct type size */
  .opener-text, .statement-text, .quote-text, .cta-text, .stat-text {
    font-weight: 800; letter-spacing: -0.03em; line-height: 1.12;
    font-size: clamp(42px, 6.2cqw, 78px);
    text-wrap: balance; overflow-wrap: break-word;
  }
  .list-item { text-wrap: balance; }
  .statement-text { text-align: center; }
  .underline {
    width: 120px; height: 6px; border-radius: 999px; margin: 28px auto 0;
    transform: scaleX(0); transform-origin: center;
  }
  .tpl-list ul { list-style: none; display: grid; gap: 22px; }
  .list-item {
    display: flex; gap: 16px; align-items: flex-start;
    font-size: clamp(30px, 4.2cqw, 48px); font-weight: 700; line-height: 1.2;
    opacity: 0; transform: translateY(24px);
  }
  .marker { font-size: 0.9em; line-height: 1.2; }
  .stat-num {
    font-size: clamp(96px, 16cqw, 180px); font-weight: 800; line-height: 0.95;
    letter-spacing: -0.05em; text-align: center; margin-bottom: 20px;
    transform: scale(0.7); opacity: 0;
  }
  .stat-text { text-align: center; font-size: clamp(28px, 3.8cqw, 44px); font-weight: 700; }
  .tpl-quote { text-align: left; }
  .qmark {
    font-family: "Instrument Serif", Georgia, serif;
    font-size: clamp(90px, 14cqw, 160px); line-height: 0.7; margin-bottom: 8px;
    opacity: 0.9;
  }
  .quote-text {
    font-family: "Instrument Serif", Georgia, serif; font-style: italic;
    font-weight: 400; font-size: clamp(40px, 5.5cqw, 68px);
  }
  .quote-attr {
    margin-top: 28px; font-size: 28px; font-weight: 600; opacity: 0.75;
  }
  .tpl-cta { text-align: center; }
  .cta-pill {
    display: inline-block; margin-top: 32px; padding: 16px 34px;
    border-radius: 999px; font-size: 28px; font-weight: 800;
    transform: translateY(16px); opacity: 0;
  }
  .cta-handle { margin-top: 22px; font-size: 24px; opacity: 0.7; font-weight: 600; }
  .progress {
    position: absolute; top: 0; left: 0; height: 6px; width: 0%;
    background: var(--accent, #ff6b4a); z-index: 5;
  }
  .cover {
    position: absolute; inset: 0; z-index: 6; background: #05070d center/cover no-repeat;
    opacity: 0; visibility: hidden;
  }
  .cover.is-active { opacity: 1; visibility: visible; }
  /* Catalog sub-compositions — portrait-native production visuals */
  .catalog-scene .catalog-host {
    position: absolute; inset: 0; z-index: 3;
    overflow: hidden; pointer-events: none;
  }
  ${NATIVE_CATALOG_STYLES}
  ${THEME_STYLES}
  /* Style + Energy driven via CSS variables on #root */
  .scene-handoff { position:absolute;inset:0;overflow:hidden;opacity:var(--handoff,1);background:var(--brand-background); }
  .scene {
    --enter-ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  .scene.style-crossfade .content {
    opacity: 1;
  }
  .scene.style-blur-slide .content {
    opacity: 1;
    transform: translateY(calc((1 - var(--p, 0)) * 28px + var(--exit, 0) * -20px));
    filter: blur(calc((1 - var(--p, 0)) * 6px + var(--exit, 0) * 4px));
  }
  .scene.style-accent-flash .content {
    opacity: 1;
    transform: scale(calc(0.97 + var(--p, 0) * 0.03));
  }
  .scene.style-accent-flash::after {
    content: "";
    position: absolute; inset: 0; z-index: 8; pointer-events: none;
    background: var(--accent, #ff5a5f);
    opacity: calc((1 - var(--p, 0)) * 0.12);
  }
  .tpl-opener .accent-bar,
  .underline {
    transition: none;
  }
  .scene.is-active .tpl-opener .accent-bar,
  .scene.is-active .underline {
    transform: scaleX(calc(min(1, var(--p, 0) * var(--motion-stiffness, 1.2))));
  }
  .list-item {
    opacity: calc(min(1, max(0, (var(--p, 0) - var(--i) * 0.08) * var(--motion-stiffness, 1.4))));
    transform: translateY(calc((1 - min(1, max(0, (var(--p, 0) - var(--i) * 0.08) * 2))) * 24px));
  }
  .stat-num, .cta-pill {
    opacity: calc(min(1, var(--p, 0) * var(--motion-stiffness, 1.5)));
    transform: scale(calc(0.75 + min(1, var(--p, 0) * var(--motion-stiffness, 1.5)) * 0.25));
  }
  #root[data-hide-progress="1"] .progress { display: none; }
  #root[data-grain="1"]::before {
    content: "";
    position: absolute; inset: 0; z-index: 7; pointer-events: none;
    opacity: var(--grain-opacity, 0.08);
    mix-blend-mode: overlay;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  }
`;

function buildSeekScript(
  beats: Array<{ id: string; start: number; duration: number }>,
  coverSeconds: number,
  totalSeconds: number,
  fps: number,
  hideProgressBar: boolean,
  audioMix: AudioMixPlan,
): string {
  const payload = JSON.stringify({
    beats,
    coverSeconds,
    totalSeconds,
    fps,
    hideProgressBar,
    audioMix,
  });
  return `
<script>
(function () {
  const CFG = ${payload};
  const root = document.getElementById('root');
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const subtitles = Array.from(document.querySelectorAll('.rs-subtitle'));
  const cover = document.querySelector('.cover');
  const progress = document.querySelector('.progress');
  const nativeTimeline = window.__timelines && window.__timelines.reel;
  let playing = false;

  function syncBgPhoto(photo, localT) {
    // Match HyperFrames CSS adapter: paused animation + negative delay = seek.
    const t = Math.max(0, Number(localT) || 0);
    photo.style.animationPlayState = 'paused';
    photo.style.animationDelay = (-t).toFixed(4) + 's';
  }

  function syncIllustrations(time) {
    // Looping illustrations: paused animations seeked with a negative delay,
    // the same technique as the photo pans.
    document.querySelectorAll('.fx-illus .il *').forEach(function (el) {
      el.style.animationPlayState = 'paused';
      el.style.animationDelay = (-Math.max(0, time)).toFixed(3) + 's';
    });
  }

  function syncAllBgPhotos(time) {
    document.querySelectorAll('.bg-photo').forEach((photo) => {
      const start = Number(photo.dataset.start || 0);
      syncBgPhoto(photo, time - start);
    });
  }

  function syncSubtitles(time) {
    subtitles.forEach(function (subtitle) {
      const start = Number(subtitle.getAttribute('data-start') || 0);
      const duration = Number(subtitle.getAttribute('data-duration') || 0);
      const active = time >= start && time < start + duration;
      subtitle.style.opacity = active ? '1' : '0';
      subtitle.style.visibility = active ? 'visible' : 'hidden';
    });
    document.querySelectorAll('.rs-caption-active').forEach(function (word) {
      const start = Number(word.getAttribute('data-start') || 0);
      const duration = Number(word.getAttribute('data-duration') || 0);
      const active = time >= start && time < start + duration;
      word.style.opacity = active ? '1' : '0';
      word.style.visibility = active ? 'visible' : 'hidden';
    });
  }

  // The presenter is made of timed pieces; the export shows them by their times,
  // so the preview does the same.
  const presenterPieces = Array.from(document.querySelectorAll('[data-presenter-clip]'));
  function activate(time) {
    for (const piece of presenterPieces) {
      const from = Number(piece.dataset.start || 0);
      piece.style.visibility = time >= from && time < from + Number(piece.dataset.duration || 0) ? 'visible' : 'hidden';
    }
    for (const el of scenes) {
      const start = Number(el.dataset.start || 0);
      const duration = Number(el.dataset.duration || 0);
      const on = time >= start && time < start + duration;
      el.classList.toggle('is-active', on);
      el.style.visibility = on ? 'visible' : 'hidden';
    }
    if (nativeTimeline) nativeTimeline.seek(time, true);
  }

  // Standalone editor preview has no producer runtime. Its adapter drives the
  // same declared media windows; export omits this script and uses the producer.
  function syncTimedVideos(time) {
    document.querySelectorAll('video[data-start]').forEach(function (video) {
      const start = Number(video.dataset.start || 0);
      const duration = Number(video.dataset.duration || 0);
      const atFinalHold = Math.abs(time - CFG.totalSeconds) < 0.001 && Math.abs(start + duration - CFG.totalSeconds) < 0.001;
      const active = time >= start && (time < start + duration || atFinalHold);
      video.style.visibility = active ? 'visible' : 'hidden';
      video.muted = true;
      if (!active) { if (!video.paused) video.pause(); return; }
      const sourceStart = Number(video.dataset.mediaStart || 0);
      const local = Math.max(0, time - start + sourceStart);
      const target = Number.isFinite(video.duration) && video.duration > 0
        ? Math.min(local, Math.max(0, video.duration - 1 / CFG.fps)) : local;
      try {
        if (Math.abs((video.currentTime || 0) - target) > (playing ? 0.12 : 0.001)) video.currentTime = target;
        const exhausted = Number.isFinite(video.duration) && local >= Math.max(0, video.duration - 1 / CFG.fps);
        if (playing && !exhausted && video.paused) video.play().catch(function () {});
        if ((!playing || exhausted) && !video.paused) video.pause();
      } catch (_) { /* metadata may still be loading */ }
    });
  }

  function syncAudio(time) {
    const frame = Math.max(0, Math.round(time * CFG.fps));
    const narrated = CFG.audioMix.narration.some(function (range) {
      return frame >= range.startFrame && frame < range.endFrame;
    });
    document.querySelectorAll('audio').forEach((audio) => {
      const start = Number(audio.dataset.start || 0);
      const duration = Number(audio.dataset.duration || 0);
      const baseVol = audio.dataset.volume != null && audio.dataset.volume !== ''
        ? Number(audio.dataset.volume)
        : 1;
      const local = time - start;
      let vol = baseVol;
      if (audio.dataset.role === 'music') {
        const fadeFrames = CFG.audioMix.fadeFrames;
        const fadeIn = fadeFrames > 0 ? Math.min(1, frame / fadeFrames) : 1;
        const remaining = Math.max(0, CFG.audioMix.totalFrames - frame);
        const fadeOut = fadeFrames > 0 ? Math.min(1, remaining / fadeFrames) : 1;
        vol = baseVol * Math.min(fadeIn, fadeOut) * (narrated ? CFG.audioMix.duckRatio : 1);
      } else if (audio.dataset.role === 'sfx') {
        const fade = Number(audio.dataset.fadeSeconds ?? 0.08);
        const fadeIn = fade > 0 ? Math.min(1, Math.max(0, local) / fade) : 1;
        const fadeOut = fade > 0 ? Math.min(1, Math.max(0, duration - local) / fade) : 1;
        vol = baseVol * Math.min(fadeIn, fadeOut);
      }
      audio.volume = Math.max(0, Math.min(1, vol));
      if (local < 0 || (duration > 0 && local > duration)) {
        if (!audio.paused) audio.pause();
        return;
      }
      const seekTime = audio.dataset.role === 'music' && Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.max(0, local) % audio.duration : Math.max(0, local);
      if (Math.abs((audio.currentTime || 0) - seekTime) > (playing ? 0.12 : 0.001)) {
        try { audio.currentTime = seekTime; } catch (_) { /* ignore seek races */ }
      }
      if (playing) {
        if (audio.paused) audio.play().catch(function () { /* autoplay blocked until gesture */ });
      } else if (!audio.paused) {
        audio.pause();
      }
    });
  }

  function seek(time) {
    const t = Math.max(0, Math.min(CFG.totalSeconds, time));
    root._t = t;
    syncAllBgPhotos(t);
    syncIllustrations(t);
    syncTimedVideos(t);
    syncSubtitles(t);
    if (cover) {
      const inCover = CFG.coverSeconds > 0 && t < CFG.coverSeconds;
      cover.classList.toggle('is-active', inCover);
      if (inCover) {
        for (const el of scenes) {
          el.classList.remove('is-active');
          el.style.visibility = 'hidden';
        }
        if (progress && !CFG.hideProgressBar) progress.style.width = '0%';
        syncAudio(t);
        return;
      }
    }
    activate(t);
    if (progress && !CFG.hideProgressBar) {
      progress.style.width = (Math.min(1, t / CFG.totalSeconds) * 100) + '%';
    }
    syncAudio(t);
    seekCatalogTimelines(t);
  }

  function seekCatalogTimelines(t) {
    const tls = window.__timelines || {};
    // Drive both catalog hosts and cinematic motion stages.
    const hosts = root.querySelectorAll('[data-catalog-block], [data-motion-scene]');
    hosts.forEach(function (host) {
      const start = Number(host.closest('.scene')?.getAttribute('data-start') || host.getAttribute('data-start') || 0);
      const dur = Number(host.closest('.scene')?.getAttribute('data-duration') || host.getAttribute('data-duration') || 0);
      const motionId = host.getAttribute('data-motion-scene');
      if (motionId && nativeTimeline) return;
      const blockId = host.getAttribute('data-catalog-block') || '';
      const sceneId = host.closest('.scene')?.getAttribute('data-scene-id') || '';
      const compHost = host.querySelector ? host.querySelector('[data-composition-id]') : null;
      const compId = (compHost && compHost.getAttribute('data-composition-id')) || blockId;
      const tl = tls[motionId] || tls[sceneId] || tls[compId] || tls[blockId];
      if (!tl || typeof tl.seek !== 'function') return;
      const local = t - start;
      let tlDur = 0;
      try { tlDur = typeof tl.duration === 'function' ? Number(tl.duration()) || 0 : Number(tl.duration) || 0; } catch (_) { tlDur = 0; }
      if (local < 0 || dur <= 0) {
        try { tl.pause && tl.pause(); tl.seek(0); } catch (_) { /* ignore */ }
        return;
      }
      // Play entrance timelines in real time (not stretched across the whole
      // scene). Long dialogue beats then hold the settled pose so captions
      // stay readable instead of looking like blank mood washes.
      // The player picks the opening poster. Explicit frame seeks stay exact.
      const seekTo = tlDur > 0 ? Math.max(0, Math.min(tlDur, local)) : local;
      try {
        tl.pause && tl.pause();
        tl.seek(seekTo);
      } catch (_) { /* ignore */ }
    });
  }

  // HyperFrames / preview: expose seek API used by player + frame adapters.
  window.__reelSeek = seek;
  window.__reelDuration = CFG.totalSeconds;
  window.__reelFps = CFG.fps;
  window.__reelSetPlaying = function (next) {
    playing = !!next;
    syncAudio(root._t || 0);
    syncTimedVideos(root._t || 0);
  };

  // Frame-adapter style hook: in-editor iframe preview seeks via currentTime.
  Object.defineProperty(root, 'currentTime', {
    configurable: true,
    get() { return root._t || 0; },
    set(v) { root._t = Number(v) || 0; seek(root._t); },
  });

  /**
   * HyperFrames capture calls window.__hf.seek → __player.renderSeek, which
   * drives window.__timelines[compositionId]. Without a timeline (and without
   * hooking seek), only the initial seek(0) scene stays visible while audio
   * still muxes for the full duration.
   */
  let tlTime = 0;
  const timeline = {
    duration() { return CFG.totalSeconds; },
    time(v) {
      if (arguments.length) {
        tlTime = Math.max(0, Number(v) || 0);
        seek(tlTime);
        return this;
      }
      return tlTime;
    },
    totalTime(v) {
      if (arguments.length) {
        tlTime = Math.max(0, Number(v) || 0);
        seek(tlTime);
        return this;
      }
      return tlTime;
    },
    seek(v) {
      tlTime = Math.max(0, Number(v) || 0);
      seek(tlTime);
      return this;
    },
    pause() { return this; },
    play() { return this; },
    paused() { return true; },
    progress(v) {
      if (arguments.length) {
        tlTime = (Number(v) || 0) * CFG.totalSeconds;
        seek(tlTime);
        return this;
      }
      return CFG.totalSeconds > 0 ? tlTime / CFG.totalSeconds : 0;
    },
    timeScale() { return 1; },
    getChildren() { return []; },
  };
  window.__timelines = window.__timelines || {};
  window.__timelines.reel = timeline;

  function patchHfSeek() {
    const player = window.__player;
    if (player && typeof player.renderSeek === 'function' && !player.__reelSeekPatched) {
      const orig = player.renderSeek.bind(player);
      player.renderSeek = function (t, options) {
        const result = orig(t, options);
        seek(Math.max(0, Number(t) || 0));
        return result;
      };
      player.__reelSeekPatched = true;
    }
    // Bridge may overwrite window.__hf.seek after we wrap it — re-wrap when needed.
    const hf = window.__hf;
    if (hf && typeof hf.seek === 'function' && !hf.seek.__reelWrapped) {
      const origHf = hf.seek.bind(hf);
      const wrapped = function (t, options) {
        const result = origHf(t, options);
        seek(Math.max(0, Number(t) || 0));
        return result;
      };
      wrapped.__reelWrapped = true;
      hf.seek = wrapped;
    }
  }
  patchHfSeek();
  const patchIv = setInterval(patchHfSeek, 50);
  setTimeout(function () { clearInterval(patchIv); }, 60000);
  window.addEventListener('hf-seek', function (ev) {
    const t = ev && ev.detail ? Number(ev.detail.time) : NaN;
    if (Number.isFinite(t)) seek(t);
  });

  // GSAP-less wall-clock preview when not under the HyperFrames capture loop.
  let raf = 0;
  let startWall = 0;
  let startT = 0;
  function tick(now) {
    if (!playing) return;
    const elapsed = (now - startWall) / 1000;
    const next = startT + elapsed;
    if (next >= CFG.totalSeconds) {
      seek(CFG.totalSeconds);
      playing = false;
      syncAudio(CFG.totalSeconds);
      syncTimedVideos(CFG.totalSeconds);
      return;
    }
    seek(next);
    raf = requestAnimationFrame(tick);
  }
  window.__reelPlay = function () {
    playing = true;
    startWall = performance.now();
    startT = root._t || 0;
    syncAudio(startT);
    syncTimedVideos(startT);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  };
  window.__reelPause = function () {
    playing = false;
    cancelAnimationFrame(raf);
    syncAudio(root._t || 0);
    syncTimedVideos(root._t || 0);
  };

  function fitStage() {
    const wrap = document.getElementById('fit-wrap');
    if (!wrap) return;
    // During HyperFrames export capture the viewport is the stage size —
    // leave the authored canvas unscaled so screenshots stay full-bleed.
    if (window.__HF_EXPORT_RENDER_SEEK_CONFIG || window.__hf && window.__hf.seek) {
      wrap.style.width = '';
      wrap.style.height = '';
      root.style.transform = '';
      return;
    }
    const w = Number(wrap.getAttribute('data-width')) || 1080;
    const h = Number(wrap.getAttribute('data-height')) || 1920;
    const scale = Math.min(window.innerWidth / w, window.innerHeight / h);
    wrap.style.width = (w * scale) + 'px';
    wrap.style.height = (h * scale) + 'px';
    root.style.transform = 'scale(' + scale + ')';
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  seek(0);
})();
</script>`;
}

/**
 * Serialize ReelProps into a standalone HyperFrames HTML document.
 *
 */
function normalizeCopy(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Captions show the narration, not the headline. When a scene's on-screen text
 * already is the spoken line, its caption cues repeat it and are hidden.
 */
export function redundantCaptionCueIds(
  props: Pick<ReelProps, "scenes" | "timeline" | "captions">,
): Set<string> {
  const hidden = new Set<string>();
  const cues = props.captions?.cues ?? [];
  for (const beat of props.timeline) {
    const scene = props.scenes.find(
      (candidate) => candidate.id === beat.sceneId,
    );
    if (!scene) continue;
    const end = beat.startFrame + beat.durationFrames;
    const inBeat = cues.filter(
      (cue) => cue.startFrame >= beat.startFrame && cue.startFrame < end,
    );
    if (inBeat.length === 0) continue;
    const spoken = normalizeCopy(inBeat.map((cue) => cue.text).join(" "));
    if (spoken && spoken === normalizeCopy(scene.text)) {
      for (const cue of inBeat) hidden.add(cue.id);
    }
  }
  return hidden;
}

/** Frame checks set REEL_FORCE_ARRANGE=1|2|3 to render every scene one way. */
function forcedArrangement(): 1 | 2 | 3 | undefined {
  const value =
    typeof process === "undefined" ? "" : process.env.REEL_FORCE_ARRANGE;
  return value === "1" ? 1 : value === "2" ? 2 : value === "3" ? 3 : undefined;
}

/**
 * Characters per headline line in a frameless hero scene: short lines let the
 * type grow tall instead of running edge to edge at a modest size.
 */
function heroLineChars(width: number, height: number): number {
  if (height > width * 1.2) return 12;
  if (width > height * 1.2) return 22;
  return 14;
}

export function buildHyperframesCompositionHtml(
  props: ReelProps,
  opts: {
    producerMode?: boolean;
    runtimeUrl?: string;
    /** Preserve the complete endpoint for silent globally timed section projects. */
    totalFrames?: number;
    /** Limit emitted visuals while retaining whole-video direction and indices. */
    section?: RenderSection & { sceneIds: ReadonlySet<string> };
    /** A screenshot capture waits for the compositor to finish each seek. */
    stablePaint?: boolean;
    /**
     * Draft previews: capture a smaller canvas (for example 0.5 for a quarter
     * of the pixels). The layout stays authored at full size and is scaled as
     * a whole, so nothing reflows.
     */
    draftScale?: number;
    /** What the presenter does over time, from the narration (see src/library/presenter-track.ts). */
    presenterTrack?: {
      mouth: MouthKey[];
      blinks: Blink[];
      accents?: Accent[];
    };
  } = {},
): string {
  const motionSpec = validateMotionForReel({
    ...props,
    motionSpec: props.motionSpec ?? compileDirectorMotion(props),
  });
  const fps = props.fps || 30;
  const sequence = resolveSequenceContinuity(props);
  const section = opts.section;
  const inSection = (start: number, end: number) =>
    !section || (start <= section.endFrame && end > section.startFrame);
  const width = props.width || 1080;
  const height = props.height || 1920;
  const layout = props.layout ?? resolveProductionLayout({ width, height });
  const draftScale =
    opts.producerMode &&
    opts.draftScale &&
    opts.draftScale > 0 &&
    opts.draftScale < 1
      ? opts.draftScale
      : 1;
  const theme = getTheme(props.tokens.themeId);
  const fpsForLook = props.fps ?? 30;
  const look =
    theme && props.tokens.lookSeed
      ? planLook({
          scenes: props.scenes.map((scene, i) => ({
            templateId: scene.templateId,
            seconds: (props.timeline[i]?.durationFrames ?? 150) / fpsForLook,
          })),
          seed: props.tokens.lookSeed,
          variety: props.tokens.variety,
          personality: theme.motion,
          themeBackground: theme.background,
          reduceMotion: props.tokens.reduceMotion,
          forceArrange: forcedArrangement(),
          layoutWeights: theme.layouts,
        })
      : null;
  // Accent rotation: this video leads with the theme's second accent.
  const rotatedTokens =
    look?.accentRotation && props.tokens.accentSecondary
      ? {
          ...props.tokens,
          accent: props.tokens.accentSecondary,
          accentSecondary: props.tokens.accent,
          accentForeground:
            (colorContrast("#ffffff", props.tokens.accentSecondary) ?? 0) >=
            (colorContrast("#0b0b12", props.tokens.accentSecondary) ?? 0)
              ? "#ffffff"
              : "#0b0b12",
        }
      : props.tokens;
  const tokens = readableMotionPalette(rotatedTokens);
  const transitions = theme
    ? pickTransitions(props.scenes.length, theme.motion)
    : null;
  const accent = tokens.accent ?? "#ff6b4a";
  const cover = coverFrames(fps, Boolean(props.coverUrl));
  const coverSeconds = framesToSeconds(cover, fps);
  const styleId = normalizeStyleId(props.styleId ?? DEFAULT_STYLE_ID);
  const energy = normalizeEnergyId(props.energy ?? DEFAULT_ENERGY_ID);
  const chrome = getStyleChrome(styleId);
  const motion = getMotionRecipe(styleId, energy);
  const transitionFrames = getTransitionFrames(styleId, energy, fps);
  const transitionClass = `style-${chrome.transition}`;
  const hideProgress =
    props.hideProgressBar === true ? true : chrome.preferHideProgressBar;
  const motionStiffness = (motion.stiffness / 100).toFixed(2);

  const beats: Array<{ id: string; start: number; duration: number }> = [];
  const sceneBlocks: string[] = [];
  const storySource = props.storySource ?? semanticStorySource(props.scenes);
  const celestialStory =
    props.scenes.some((scene) =>
      ["lunar-cycle", "year-cycle", "sky-orbit"].includes(
        resolveSemanticGraphic(scene, storySource)?.presentation ?? "",
      ),
    ) &&
    /\b(moon|lunar|cosmos|celestial)\b|wheel of the year/i.test(storySource);
  const atmosphereSceneIds = new Set(
    props.scenes
      .filter(
        (scene) =>
          !scene.locks?.scene &&
          !scene.visual &&
          !scene.chart &&
          !scene.items?.length &&
          !scene.background?.url,
      )
      .map((scene) => scene.id),
  );
  const videoBlocks: string[] = [];
  const timeline = props.timeline as ReelBeat[];

  // Use the same window to keep the old picture on screen and to bring
  // the new one in. Clip duration includes its own tail and is not a beat.
  const flow = props.tokens.reduceMotion ? undefined : props.tokens.motionFlow;
  const direction = flow !== "auto" ? undefined :
    timeline.length === 1 && props.previewShot && !props.scenes[0]?.locks?.scene
      ? [props.previewShot] : directReel(props.scenes, timeline, fps);
  let accentAt = -2;
  const bySceneId = new Map(props.scenes.map((scene) => [scene.id, scene]));
  const boundaries = timeline.map((beat, i) => {
    const prev = timeline[i - 1];
    const scene = bySceneId.get(beat.sceneId);
    const previous = prev && bySceneId.get(prev.sceneId);
    const after = Math.min(beat.durationFrames,
      (timeline[i + 1]?.startFrame ?? Infinity) - beat.startFrame) / fps;
    if (!prev) return { kind: "cut", seconds: 0 };
    if (flow === "auto") {
      const plan = direction![i]!;
      if (plan.cut !== "original") return { kind: plan.cut, seconds: plan.blend };
      return { kind: "original", seconds: Math.min(.65, beat.durationFrames / fps * .35) };
    }
    if (!flow || scene?.locks?.scene || previous?.locks?.scene)
      return { kind: "original", seconds: Math.min(.65, beat.durationFrames / fps * .35) };
    const role = scene?.role ?? scene?.direction?.role;
    const cut = flowCut(flow, i, (beat.startFrame - prev.startFrame) / fps, after,
      role === "payoff" || role === "emphasis");
    if (cut.kind === "wipe" || cut.kind === "zoom") {
      if (i === accentAt + 1) return { kind: "cut", seconds: 0 };
      accentAt = i;
    }
    return cut;
  });

  // Hold each scene until the next beat starts so inter-beat
  // voice gaps (silence between takes) never show a blank frame.
  for (let i = 0; i < timeline.length; i++) {
    const beat = timeline[i];
    const scene = bySceneId.get(beat.sceneId);
    if (!scene || (section && !section.sceneIds.has(scene.id))) {
      // Keep the index used by the global look and incoming handoff.
      sceneBlocks.push("");
      continue;
    }
    const next = timeline[i + 1];
    const endFrame = next
      ? next.startFrame
      : beat.startFrame + beat.durationFrames;
    const holdFrames = Math.max(1, endFrame - beat.startFrame);
    const start = framesToSeconds(beat.startFrame, fps);
    // Retain the outgoing image while the incoming scene animates in. Beat and
    // audio timings stay unchanged; only the visual clip tail overlaps.
    const handoff = boundaries[i + 1]?.seconds ?? 0;
    const duration = framesToSeconds(holdFrames, fps) + handoff;
    beats.push({ id: scene.id, start, duration });
    const absoluteStart = start + coverSeconds;
    const exitWindow = Math.min(
      0.35,
      framesToSeconds(transitionFrames, fps) / Math.max(0.05, duration),
    );

    const adaptive = buildAdaptiveScene(
      { scene, tokens, absoluteStart, duration, exitWindow, transitionClass },
      width,
      height,
      beat.durationFrames / fps,
      sequence,
      fps,
    );
    if (adaptive) {
      sceneBlocks.push(adaptive);
      continue;
    }
    const shot = motionSpec?.shots[i];
    const showpiece = buildShowpieceScene(
      { scene, tokens, absoluteStart, duration, exitWindow, transitionClass },
      storySource,
      { width, height, fps, spokenWords: props.spokenWords },
      beat.startFrame,
      beat.durationFrames / fps,
    );
    if (showpiece) {
      sceneBlocks.push(showpiece);
      continue;
    }
    const semanticScene = buildSemanticScene(
      { scene, tokens, absoluteStart, duration, exitWindow, transitionClass },
      storySource,
    );
    if (semanticScene) {
      sceneBlocks.push(semanticScene);
      continue;
    }
    const graphScene =
      shot &&
      compileMotionShot(
        shot,
        tokens,
        fps,
        absoluteStart,
        duration,
        transitionClass,
      );
    if (graphScene) {
      sceneBlocks.push(graphScene);
      continue;
    }
    const motionArgs = {
      width,
      height,
      scene,
      tokens,
      absoluteStart,
      duration,
      exitWindow,
      transitionClass,
    };
    const authoredMotionScene =
      buildMultiSeriesScene(motionArgs) ??
      buildRegisteredMotionScene(motionArgs) ??
      buildStoryMotionScene(motionArgs) ??
      buildMediaMotionScene(motionArgs) ??
      buildDiagramMotionScene(motionArgs) ??
      buildDataMotionScene(motionArgs) ??
      buildTypeMotionScene(motionArgs);
    const motionScene = authoredMotionScene?.replace(
      /(<div\b[^>]*class="fx-stage[^>]*>)/,
      '$1<div class="ml-ambient" aria-hidden="true"></div><div class="ml-trace" aria-hidden="true"></div>',
    );
    // Media recipes stage their own timed source. Keep a single decoder;
    // all other treatments continue using the shared background video layer.
    if (
      !motionScene ||
      !isMediaMotionRecipe(scene.motion?.recipeId ?? "type-impact")
    ) {
      const videoBlock = timedVideoLayer(scene, absoluteStart, duration);
      if (videoBlock) videoBlocks.push(videoBlock);
    }
    if (motionScene) {
      sceneBlocks.push(
        scene.background?.url &&
          !isMediaMotionRecipe(scene.motion?.recipeId ?? "type-impact")
          ? addBackgroundToPresetScene(
              motionScene,
              backgroundLayer(scene, absoluteStart, duration),
            )
          : motionScene,
      );
      continue;
    }

    if (props.preset) {
      const presetScene = buildHyperframesPresetScene(props.preset.id, {
        scene,
        tokens,
        absoluteStart,
        duration,
        exitWindow,
        transitionClass,
        motionStiffness,
      });
      if (presetScene) {
        sceneBlocks.push(
          addBackgroundToPresetScene(
            presetScene,
            scene.background?.type === "video" ||
              (props.preset.id === "data-story" &&
                scene.chart &&
                scene.background?.type === "image")
              ? backgroundLayer(scene, absoluteStart, duration)
              : "",
          ),
        );
        continue;
      }
    }

    const presetMetadata =
      props.preset && scene.role
        ? ` data-production-preset="${escapeHtml(props.preset.id)}" data-preset-version="${escapeHtml(props.preset.version)}" data-scene-role="${escapeHtml(scene.role)}"`
        : "";

    const catalog = getCatalogBlockByTemplateId(
      scene.templateId,
      props.catalogRevision,
    );
    if (catalog) {
      const built = buildCatalogSceneBlock({
        scene,
        tokens,
        absoluteStart,
        duration,
        exitWindow,
        transitionClass,
        accent,
        motionStiffness,
        backgroundHtml: backgroundLayer(scene, absoluteStart, duration),
        catalogRevision: props.catalogRevision,
      });
      if (built) {
        sceneBlocks.push(
          presetMetadata
            ? built.html.replace("<section ", `<section${presetMetadata} `)
            : built.html,
        );
        continue;
      }
    }

    // Scenes that frame their picture (media split, device mockup) draw a still
    // image inside the panel instead of full-bleed behind it.
    const framedUrl =
      sceneDefinitionForTemplate(scene.templateId)?.framedMedia &&
      scene.background?.type === "image"
        ? scene.background.url
        : undefined;
    // A picture scene (hf-broll) lets the photograph be the scene: no mesh, a
    // light shade only behind the headline (.photo-hero).
    const pictureFirst =
      scene.templateId === "hf-broll" &&
      scene.background?.type === "image" &&
      !framedUrl;
    sceneBlocks.push(`
      <section${presetMetadata} id="scene-${escapeHtml(scene.id)}" class="clip scene ${transitionClass}${scene.background?.type === "image" || scene.background?.type === "video" ? " has-photo" : ""}${pictureFirst ? " photo-hero" : ""}" data-scene-id="${escapeHtml(scene.id)}"
               data-start="${absoluteStart.toFixed(3)}"
               data-duration="${duration.toFixed(3)}"
               data-track-index="1"
               data-exit-window="${exitWindow.toFixed(3)}"
               style="--accent:${accent};--motion-stiffness:${motionStiffness}">
        ${framedUrl ? "" : backgroundLayer(scene, absoluteStart, duration)}
        ${buildCinematicClassicVisual({
          scene,
          tokens,
          innerHtml: sceneInnerHtml(scene, tokens),
          mediaUrl: framedUrl,
          heroLineChars:
            look?.scenes[props.scenes.indexOf(scene)]?.layout === "hero"
              ? heroLineChars(width, height)
              : undefined,
        })}
      </section>`);
  }

  // A silent section can omit later scenes while retaining their global timing.
  const contentDuration =
    timeline.reduce(
      (max, beat) =>
        Math.max(max, (beat.startFrame + beat.durationFrames) / fps),
      0,
    ) || 1;
  const totalFrames =
    opts.totalFrames ??
    Math.max(1, Math.round((contentDuration + coverSeconds) * fps));
  if (!Number.isInteger(totalFrames) || totalFrames < 1)
    throw new Error("Invalid composition frame endpoint.");
  const totalSeconds = totalFrames / fps;
  const audioMix = buildAudioMixPlan({
    fps,
    totalFrames,
    musicVolume: props.musicVolume,
    narration: props.audioUrl
      ? props.timeline.map((beat) => ({
          startFrame: cover + beat.startFrame,
          durationFrames: beat.durationFrames,
        }))
      : [],
  });

  const audioTags: string[] = [];
  if (props.audioUrl) {
    audioTags.push(
      `<audio id="vo" preload="auto" data-role="voice" data-start="${coverSeconds.toFixed(3)}" data-duration="${contentDuration.toFixed(3)}" data-track-index="10" src="${escapeHtml(props.audioUrl)}"></audio>`,
    );
  }
  if (props.musicUrl) {
    const vol = Math.max(0, Math.min(1, (props.musicVolume ?? 20) / 100));
    audioTags.push(
      `<audio id="music" preload="auto" loop data-loop="true" data-role="music" data-start="0" data-duration="${totalSeconds.toFixed(3)}" data-track-index="11" data-volume="${vol}" data-fade-in="${audioMix.fadeFrames}" data-fade-out="${audioMix.fadeFrames}" src="${escapeHtml(props.musicUrl)}"></audio>`,
    );
  }
  const fpsSafe = Math.max(1, fps);
  for (const [i, cue] of (props.sfxCues ?? []).entries()) {
    const startSec = coverSeconds + cue.startFrame / fpsSafe;
    audioTags.push(
      `<audio id="sfx-${i}" preload="auto" data-role="sfx" data-fade-seconds="${cue.fadeSeconds ?? 0.08}" data-start="${startSec.toFixed(3)}" data-duration="2" data-track-index="${12 + i}" data-volume="${Math.max(0, Math.min(1, cue.volume)).toFixed(3)}" src="${escapeHtml(cue.url)}"></audio>`,
    );
  }

  const coverBlock = props.coverUrl
    ? `<div class="cover" data-start="0" data-duration="${coverSeconds.toFixed(3)}" data-track-index="0" style="background-image:url('${escapeHtml(props.coverUrl)}')"></div>`
    : "";

  const progress = hideProgress
    ? ""
    : `<div class="progress" style="background:${accent}"></div>`;

  const captionResolved = resolveCaptionRenderStyle({
    style: props.captions?.style,
    tokens,
    layout,
    engine: "hyperframes",
  });
  const captionInner = captionResolved.inner;
  const redundantCues = redundantCaptionCueIds(props);
  const captionBlocks =
    props.captions?.enabled === true
      ? props.captions.cues
          .filter((cue) => !redundantCues.has(cue.id))
          .map((cue, index) => {
            if (!inSection(cover + cue.startFrame, cover + cue.endFrame))
              return "";
            const start = coverSeconds + cue.startFrame / fpsSafe;
            const duration =
              Math.max(1, cue.endFrame - cue.startFrame) / fpsSafe;
            const content = captionCueHtml({
              cue,
              coverSeconds,
              fps: fpsSafe,
              maxWordsPerLine:
                captionResolved.style.presetId === "legacy"
                  ? Number.MAX_SAFE_INTEGER
                  : captionResolved.style.maxWordsPerLine,
              maxLines: captionResolved.style.maxLines,
              highlightMode: captionResolved.style.highlightMode,
              activeWordColor: captionInner.activeWordColor,
              emphasis: emphasisForCue(props, cue.startFrame),
            });
            return `<div id="subtitle-${escapeHtml(cue.id || String(index + 1))}" class="clip rs-subtitle" data-caption-style-version="${captionResolved.style.version}" data-caption-style="${captionResolved.style.presetId}" data-start="${start.toFixed(3)}" data-duration="${duration.toFixed(3)}" data-track-index="20" aria-label="Subtitle ${index + 1}"><span dir="auto" data-layout-allow-overlap data-layout-allow-occlusion style="font-size:${Math.round(captionInner.fontSize * content.lineScale)}px">${content.html}</span></div>`;
          })
          .join("\n")
      : "";

  // Layout debugging: safe area (green), content region (cyan), caption band (magenta).
  const debugOverlay = props.debugLayout
    ? (() => {
        const box = (rect: string, color: string, label: string) =>
          `<div style="position:absolute;${rect};border:3px dashed ${color};z-index:99999;pointer-events:none;box-sizing:border-box"><span style="position:absolute;left:8px;top:6px;font:600 ${Math.round(height * 0.014)}px monospace;color:${color}">${label}</span></div>`;
        const s = layout.safeArea;
        const regionTop = layout.region?.top ?? s.top;
        const regionHeight = layout.region?.height ?? Math.round(height * 0.6);
        const bandBottom = layout.captionBottom;
        const bandHeight = Math.round(height * 0.1);
        return [
          box(
            `left:${s.left}px;top:${s.top}px;right:${s.right}px;bottom:${s.bottom}px`,
            "#22c55e",
            "safe area",
          ),
          box(
            `left:${s.left}px;right:${s.right}px;top:${regionTop}px;height:${regionHeight}px`,
            "#06b6d4",
            "content region",
          ),
          box(
            `left:${s.left}px;right:${s.right}px;bottom:${bandBottom}px;height:${bandHeight}px`,
            "#d946ef",
            "caption band",
          ),
        ].join("");
      })()
    : "";
  // The person's choice, off by default: a one-second tag over the very end of the video.
  const endTag =
    props.tokens.endTag && totalSeconds > 2
      ? `<div class="clip end-tag" aria-hidden="true" data-start="${(totalSeconds - 1).toFixed(3)}" data-duration="1.000" data-track-index="22" data-layout-allow-overlap data-layout-allow-occlusion>Made with Reel Studio</div>`
      : "";
  // An animated presenter: clips of a still face, a mouth and a blink, shown by time.
  const presenterSetting = props.tokens.presenter;
  const presenterCharacter = getCharacter(presenterSetting?.character);
  const presenter =
    presenterSetting && presenterCharacter && opts.presenterTrack
      ? buildPresenterClips({
          character: presenterCharacter,
          placement: presenterSetting.placement,
          frame: { width, height },
          total: totalSeconds,
          mouth: opts.presenterTrack.mouth,
          blinks: opts.presenterTrack.blinks,
          nods: (opts.presenterTrack.accents ?? [])
            .filter((a) => a.kind === "nod")
            .map((a) => a.at),
          off: (presenterSetting.off ?? []).flatMap((index) => {
            const beat = props.timeline[index];
            return beat
              ? [
                  {
                    start: coverSeconds + beat.startFrame / fpsSafe,
                    end:
                      coverSeconds +
                      (beat.startFrame + beat.durationFrames) / fpsSafe,
                  },
                ]
              : [];
          }),
        })
      : undefined;
  const grainAttr = chrome.grainOpacity > 0 ? "1" : "0";
  // Preview-only paint savings. Producer output always retains the authored look.
  const previewStyles =
    props.previewQuality === "draft" && !opts.producerMode
      ? "#root[data-grain]::before{display:none!important}#root .scene .content{filter:none!important}"
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Reel Studio · HyperFrames</title>
  <style>${STYLES}${previewStyles}${HYPERFRAMES_PRESET_STYLES}${TYPE_MOTION_STYLES}
${ADAPTIVE_STYLES}${CELESTIAL_STYLES}${SHOWPIECE_STYLES}${SEMANTIC_GRAPHIC_STYLES}${REGISTERED_MOTION_STYLES}${DATA_MOTION_STYLES}${DIAGRAM_MOTION_STYLES}${MEDIA_MOTION_STYLES}${STORY_MOTION_STYLES}${MOTION_LIBRARY_STYLES}
    ${presenter?.css ?? ""}${presenter && !opts.producerMode ? "[data-presenter-clip]{visibility:hidden}" : ""}
    .end-tag{position:absolute;z-index:60;left:50%;top:calc(var(--safe-top,0px) + var(--frame-h,1920px)*0.02);transform:translateX(-50%);padding:.5em 1.1em;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font-family:var(--brand-font);font-weight:700;font-size:calc(var(--frame-h,1920px)*0.02);line-height:1;letter-spacing:.02em;white-space:nowrap;pointer-events:none}
    .rs-subtitle{position:absolute;z-index:50;inset:0;box-sizing:border-box;display:flex;flex-direction:column;justify-content:${captionResolved.outer.justifyContent};align-items:${captionResolved.outer.alignItems};padding:${captionResolved.outer.paddingTop}px ${captionResolved.outer.paddingRight}px ${captionResolved.outer.paddingBottom}px ${captionResolved.outer.paddingLeft}px;pointer-events:none;${opts.producerMode ? "" : "opacity:0;visibility:hidden"}}
    .rs-subtitle>span{display:block;max-width:${captionInner.maxWidth}px;padding:${captionInner.padding};border-radius:${captionInner.borderRadius}px;background:${captionInner.background};color:${captionInner.color};font-family:${cssFontStack(captionInner.fontFamily)};font-weight:${captionInner.fontWeight};line-height:${captionInner.lineHeight};letter-spacing:${captionInner.letterSpacing};text-align:${captionInner.textAlign};text-shadow:${captionInner.textShadow};${captionInner.WebkitTextStroke ? `-webkit-text-stroke:${captionInner.WebkitTextStroke};` : ""}overflow-wrap:anywhere}
    .rs-caption-emph>span:first-child{color:var(--brand-accent-text,var(--accent))}.rs-caption-line{display:block}.rs-caption-word{display:inline-block;position:relative}.rs-caption-active{position:absolute;inset:0;${opts.producerMode ? "" : "opacity:0;visibility:hidden"}}
  </style>
</head>
<body>
  <div id="fit-wrap"
       data-composition-id="reel"
       data-no-timeline
       data-start="0"
       data-duration="${totalSeconds.toFixed(3)}"
       data-width="${Math.round(width * draftScale)}"
       data-height="${Math.round(height * draftScale)}"
       data-fps="${fps}"
       style="width:${Math.round(width * draftScale)}px;height:${Math.round(height * draftScale)}px">
    <div id="root"
         ${draftScale !== 1 ? `data-draft-scale="${draftScale}"` : ""}
         data-total-frames="${totalFrames}"
         data-style="${styleId}"
         data-energy="${energy}"
         data-hide-progress="${hideProgress ? "1" : "0"}"
         data-grain="${grainAttr}"
         data-orientation="${layout.orientation}"
         ${theme ? themeRootAttributes(theme, look?.background) : ""}
         ${props.tokens.reduceMotion ? 'data-reduce-motion="1"' : ""}
         data-palette-tone="${(colorContrast(tokens.background, "#000000") ?? 0) > (colorContrast(tokens.background, "#FFFFFF") ?? 0) ? "light" : "dark"}"
         style="${draftScale !== 1 ? `transform:scale(${draftScale});transform-origin:0 0;` : ""}width:${width}px;height:${height}px;--brand-background:${tokens.background};--brand-foreground:${tokens.foreground};--brand-muted:${tokens.muted};--brand-accent-foreground:${tokens.accentForeground};--brand-accent-text:${(colorContrast(tokens.accent, tokens.background) ?? 0) >= 4.5 ? tokens.accent : tokens.foreground};--motion-radius:${tokens.radius}px;--motion-gap:${Math.min(width * 0.032, height * 0.045, 48)}px;--brand-font:${escapeHtml(cssFontStack(hyperframesBrandFont(tokens.fontFamily)))};font-family:var(--brand-font);--accent:${accent};--grain-opacity:${chrome.grainOpacity};--motion-stiffness:${motionStiffness};--frame-h:${height}px;--region-top:${layout.region?.top ?? layout.safeArea.top}px;--region-height:${layout.region?.height ?? Math.round(height * 0.6)}px;--safe-top:${layout.safeArea.top}px;--safe-right:${layout.safeArea.right}px;--safe-bottom:${layout.safeArea.bottom}px;--safe-left:${layout.safeArea.left}px;--content-max-width:${layout.contentMaxWidth}px;--caption-max-width:${layout.captionMaxWidth}px;--caption-bottom:${layout.captionBottom}px;--type-scale:${layout.typeScale}${theme ? `;${themeRootStyle(theme)}` : ""}">
      ${coverBlock}
      ${progress}
      ${endTag}
      ${videoBlocks.join("\n")}
      ${sceneBlocks
        .map((block) => {
          const id = /data-scene-id="([^"]+)"/.exec(block)?.[1];
          return celestialStory && id && atmosphereSceneIds.has(id)
            ? decorateCelestialType(block)
            : block;
        })
        .map(markPhotoText)
        .map((block, index) => {
          const boundary = boundaries[index]!;
          const shot = direction?.[index];
          const auto = shot && !shot.keep ? shot : undefined;
          const directed = boundary.kind !== "original" && (index > 0 || auto);
          const transition = directed ? "cut" : transitions?.[index] ?? "cut";
          const style = auto ? {
            layout: auto.layout, arrange: auto.arrange, camera: "none",
            motion: auto.beat === "turn" ? "slide" : auto.flow === "smooth" ? "drift" : "rise",
          } : look?.scenes[index];
          const appearance = style
            ? ` data-layout="${style.layout}" data-arrange="${style.arrange}" data-motion="${style.motion}" data-camera="${style.camera}"` : "";
          const lens = auto
            ? ` data-beat="${auto.beat}" data-lens="${auto.camera}" data-land="${auto.land}" data-span="${timeline[index]!.durationFrames / fps}"` : "";
          const handoff = `data-flow="${boundary.kind}" data-blend="${boundary.seconds.toFixed(3)}"${lens}`;
          return block.replace(
            /(<section\b[^>]*>)([\s\S]*)(<\/section>\s*)$/,
            (_, open: string, body: string, close: string) =>
              `${transitions || auto ? open.replace("<section ", `<section data-transition="${transition}"${appearance} `) : open}${open.includes("data-motion-recipe=") ? '<div class="ml-backplate" aria-hidden="true"></div>' : ""}<div class="scene-handoff" style="--handoff:${index === 0 || boundary.kind === "cut" ? "1" : "0"}" ${handoff} data-first-scene="${index === 0 ? "1" : "0"}">${body}</div>${close}`,
          );
        })
        .join("\n")}
      ${buildSequenceHandoffs(sequence, tokens, fps, width, height, section && inSection)}
      ${presenter?.html ?? ""}
      ${captionBlocks}
      ${debugOverlay}
      ${audioTags.join("\n")}
    </div>
  </div>
  ${buildGsapMotionBootScript(opts.runtimeUrl)}
  ${buildTextFitScript()}
  ${opts.stablePaint ? HYPERFRAMES_PAINT_BARRIER : ""}
  ${opts.producerMode ? "" : buildSeekScript(beats, coverSeconds, totalSeconds, fps, hideProgress, audioMix)}
</body>
</html>`;
  const runtimeUrl = opts.runtimeUrl ?? GSAP_PREVIEW_URL;
  const localized = LOCALIZABLE_GSAP_URLS.reduce(
    (value, original) => value.replaceAll(original, runtimeUrl),
    html,
  );
  return localizeHyperframesRenderFonts(
    localized,
    opts.producerMode ? "/_runtime" : "/reel-runtime",
  );
}

export function compositionTotalFrames(props: ReelProps): number {
  const fps = props.fps || 30;
  const cover = coverFrames(fps, Boolean(props.coverUrl));
  const content = props.timeline.reduce(
    (max, b) => Math.max(max, b.startFrame + b.durationFrames),
    0,
  );
  return Math.max(1, content + cover);
}
