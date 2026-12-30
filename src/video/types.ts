import type { BrandTokens } from "./tokens";
import type { MotionSpec } from "./motion-spec";
import type { ShotDirection } from "./shot-direction";
import type { EnergyId, StyleId } from "./visual-style";
import type { ProductionLayout } from "@/production/layout";
import type { ProductionPresetId } from "@/production/presets";
import type { ProductionSceneRole } from "@/production/roles";
import type { MotionDirection } from "@/production/motion";
import type { CaptionStyleSnapshot } from "@/lib/caption-style";
import type { SequenceConfig } from "./sequence-direction";

/** Image pan/zoom animations available for a background image. */
export type PanEffect =
  "ken-burns" | "pan-left" | "pan-right" | "pan-up" | "pan-down";

/**
 * Emotional/visual tone a scene can carry, mirrored from src/library/schemas.ts.
 * Drives which dynamic background treatment is used when a scene has no photo
 * background (see components/background-treatments.tsx).
 */
export type SceneMood =
  | "energetic"
  | "calm"
  | "dramatic"
  | "playful"
  | "inspiring"
  | "tech"
  | "nature";

/**
 * Optional full-bleed background for a scene, independent of the template.
 * An image animates with the chosen `effect`; a video plays muted by default
 * (so it never competes with the voiceover) unless `muted` is set false.
 */
export interface SceneBackground {
  type: "image" | "video";
  url: string;
  /** Marks provider-selected media so renderers can enforce the stock contract. */
  stock?: boolean;
  /** Image only. */
  effect?: PanEffect;
  /** Explicit cue into a supplied recording, in seconds. */
  startSeconds?: number;
  /** Video only — defaults to true and is always true for stock media. */
  muted?: boolean;
}

export interface SceneChartSeries {
  label: string;
  values: number[];
  unit?: string;
}

/** User-supplied chart data. Renderers must never synthesize missing values. */
export interface SceneChartData {
  labels: string[];
  series: SceneChartSeries[];
  sourceAttribution?: string;
  /** How to draw it; absent means bars. */
  kind?: "bar" | "line" | "donut";
}

/** A scene as the video engine consumes it (template + text + emphasis + optional visual). */
export interface ReelScene {
  id: string;
  templateId: string;
  text: string;
  /** Source context for semantic illustration labels; audio remains owned by the take. */
  spokenText?: string;
  emphasis: string[];
  visual?: string;
  /** Per-scene full-bleed background (image or video), any template. */
  background?: SceneBackground;
  /** Explicit list items for list/checklist templates (overrides text splitting). */
  items?: string[];
  chart?: SceneChartData;
  /** Structured data for registered scene types (steps, timeline, comparison, ...). */
  panel?: Record<string, unknown>;
  /** Resolved project-owned image URLs available to reviewed carousel adapters. */
  carouselImages?: string[];
  /** Engine-independent purpose used by versioned production presets. */
  role?: ProductionSceneRole;
  /** Explicit scene recipe; absent keeps the existing preset/template appearance. */
  motion?: MotionDirection;
  direction?: ShotDirection;
  /** Persisted author locks; automatic atmosphere must respect scene ownership. */
  locks?: { scene: boolean; copy: boolean; assets: boolean };
  /** When true, suppress the on-screen text/visual and show just the background. */
  hideText?: boolean;
  /** Emotional/visual tone; picks the dynamic background treatment when there's no photo/video background. */
  mood?: SceneMood;
  /** This scene's position in the reel, used to deterministically vary the background treatment when no mood is set. */
  order?: number;
}

/** Per-beat frame timing, from a voice take or estimated for silent preview. */
export interface ReelBeat {
  sceneId: string;
  startFrame: number;
  durationFrames: number;
}

export interface ReelCaptionCue {
  id: string;
  startFrame: number;
  endFrame: number;
  text: string;
  words?: Array<{
    text: string;
    startFrame: number;
    endFrame: number;
  }>;
}

/** Props every template component receives. */
export interface TemplateProps {
  scene: ReelScene;
  tokens: BrandTokens;
  /** Length of this scene's sequence, for entrance/exit easing. */
  durationInFrames: number;
}

/**
 * Input props for the root ReelComposition. Shared by the HTML compiler and editor.
 */
export type ReelProps = {
  /** Explicit opt-in; absent preserves saved M1/M2 composition behavior. */
  sequenceDirection?: SequenceConfig;
  /** Whole-sequence shot for an isolated editor preview. */
  previewShot?: import("./visual-director").DirectorShot;
  /** Current full-story copy for an isolated scene preview; never frozen quotations. */
  storySource?: string;
  /** Versioned engine-neutral graph prototype; absent preserves legacy visuals. */
  motionSpec?: MotionSpec;
  /** Measured narration windows from the current audible take, in content frames. */
  spokenWords?: Array<{ startFrame: number; endFrame: number; text?: string }>;
  /** Internal native still measurement; omitted from playback and exports. */
  reviewLayout?: boolean;
  scenes: ReelScene[];
  timeline: ReelBeat[];
  audioUrl?: string;
  /** Optional background music track, mixed under the voiceover. */
  musicUrl?: string;
  /** Background music level, 0-100. */
  musicVolume?: number;
  /**
   * Timed SFX one-shots (absolute content timeline frames, pre-cover).
   * Cover offset is applied inside the composition via the wrapping Sequence.
   */
  sfxCues?: Array<{
    url: string;
    startFrame: number;
    volume: number;
    fadeSeconds?: number;
  }>;
  /** Editable subtitle track on the content timeline, separate from scene copy. */
  captions?: {
    enabled: boolean;
    timingSource: "provider" | "local-transcription" | "estimated" | "imported";
    /** Versioned appearance snapshot. Missing values use the 0.4 legacy look. */
    style?: CaptionStyleSnapshot;
    cues: ReelCaptionCue[];
  };
  tokens: BrandTokens;
  /** Optional cover image baked as the reel's opening (thumbnail) frame. */
  coverUrl?: string;
  /** Render canvas size (orientation). Falls back to REEL_WIDTH/HEIGHT. */
  width?: number;
  height?: number;
  fps?: number;
  /** When true, suppress the top progress bar on every scene. */
  hideProgressBar?: boolean;
  /**
   * Editor-only preview fidelity switch: "draft" omits grain and
   * text blur for smoother scrubbing.
   * Renders always use "standard" (the default).
   */
  previewQuality?: "standard" | "draft";
  /** Whole-reel look family. Defaults to bold-hook. */
  styleId?: StyleId;
  /** Cut / text snappiness. Defaults to normal. */
  energy?: EnergyId;
  /** Draw the safe area, content region and caption band over every frame (layout debugging). */
  debugLayout?: boolean;
  /** Resolved safe areas shared by preview and export for this exact canvas. */
  layout?: ProductionLayout;
  /** Versioned preset identity retained by both preview and export. */
  preset?: { id: ProductionPresetId; version: string };
  /** Immutable HyperFrames catalog selection used by saved production specs. */
  catalogRevision?: string;
};

export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;
export const REEL_FPS = 30;

/** How long the cover/thumbnail frame is held at the very start of the reel. */
export const COVER_DURATION_SECONDS = 1.5;

/** Cover hold length in frames for a given fps (0 when no cover). */
export function coverFrames(fps: number, hasCover: boolean): number {
  return hasCover ? Math.round(fps * COVER_DURATION_SECONDS) : 0;
}

/** Total composition length for HTML preview and exports. */
export function reelDurationFrames(
  props: Pick<ReelProps, "timeline" | "coverUrl" | "fps">,
): number {
  const fps = props.fps ?? REEL_FPS;
  const content = props.timeline.reduce(
    (max, beat) =>
      Math.max(max, beat.startFrame + Math.max(1, beat.durationFrames)),
    0,
  );
  return Math.max(1, content + coverFrames(fps, Boolean(props.coverUrl)));
}
