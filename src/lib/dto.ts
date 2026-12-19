/** Plain data shapes returned by the API and consumed by the client (no Prisma types). */

import type { BrandTokens } from "@/video/tokens";
import type { SceneBackground, SceneChartData } from "@/video/types";
import type { EnergyId, StyleId } from "@/video/visual-style";
import type { VideoEngineId } from "@/engines/types";
import type { ProductionPresetId } from "@/production/presets";
import type { ProductionSceneRole } from "@/production/roles";
import type { MotionDirection } from "@/production/motion";
import type { ShotDirection } from "@/video/shot-direction";
import type { MotionPlanSettings } from "@/production/motion-plan";
import type { MusicMap } from "@/production/music-map";
import type { CaptionTimingSource, CaptionWord } from "@/lib/captions";
import type { CaptionStyleSnapshot } from "@/lib/caption-style";
import type { MediaPreference } from "@/lib/media-preference";

export type { SceneBackground, SceneChartData };
export type { VideoEngineId };

export interface BeatTimingDTO {
  sceneId: string;
  startFrame: number;
  durationFrames: number;
  text: string;
  words?: import("@/lib/captions").CaptionWord[];
}

export type VoiceMode = "oneshot" | "per_scene";
export type VoiceTakeSource = "oneshot" | "assembled" | "edited";

export interface SceneDTO {
  id: string;
  scriptId: string;
  order: number;
  templateId: string;
  /** On-screen display text. */
  text: string;
  /**
   * Voiceover script. null = same as `text` (typical). Set when narration
   * should differ from what appears on screen.
   */
  spokenText: string | null;
  emphasis: string[];
  visual?: string;
  background?: SceneBackground;
  /** Preferred stock-media kind for automatic planning. */
  mediaPreference?: MediaPreference;
  items?: string[];
  /** Explicit labels and values for chart templates; never inferred from prose. */
  chart?: SceneChartData;
  /** Structured data for registered scene types (steps, timeline, comparison, ...). */
  panel?: Record<string, unknown>;
  /** Per-scene override for on-screen text. null = inherit the script default. */
  hideText: boolean | null;
  /** Emotional/visual tone (AI-suggested or manually set); drives dynamic backgrounds + music. */
  mood?: string;
  /** Free-text music vibe hint (e.g. "uplifting lo-fi"), used for auto music suggestions. */
  musicMood?: string;
  /** Active SceneVoiceClip in per_scene mode; null = none selected. */
  selectedVoiceClipId: string | null;
  /** Engine-independent role selected by a versioned production preset. */
  role?: ProductionSceneRole;
  motion?: MotionDirection;
  direction?: ShotDirection;
  /** Uploaded assets retained by id for reproducible planning and regeneration. */
  assetRefs?: string[];
  /** Image asset URLs resolved server-side for carousel preview and export. */
  carouselImages?: string[];
  locks?: { copy: boolean; assets: boolean; scene: boolean };
  proof?: import("zod").infer<
    typeof import("@/production/product-proof").sceneProofSchema
  >;
}

export interface SceneVoiceClipDTO {
  id: string;
  scriptId: string;
  sceneId: string;
  providerId: string;
  voiceId: string;
  modelId: string | null;
  text: string;
  textHash: string;
  audioUrl: string;
  durationFrames: number;
  fps: number;
  label: string | null;
  isPlaceholder: boolean;
  createdAt: string;
}

export interface VoiceTakeDTO {
  id: string;
  scriptId: string;
  label: string | null;
  providerId: string;
  voiceId: string;
  modelId: string | null;
  fps: number;
  totalFrames: number;
  timeline: BeatTimingDTO[];
  audioUrl: string;
  isPlaceholder: boolean;
  source: VoiceTakeSource;
  createdAt: string;
}

export interface ScriptDTO {
  editorialStoryboard?: import("@/production/editorial-storyboard").EditorialStoryboard;
  productProof?: import("@/production/product-proof").ProductProof;
  editorialWorkflow?: import("@/production/editorial").EditorialWorkflow;
  researchEvidence?: import("@/research/contracts").EvidencePack;
  creationSettings?: import("@/research/creation-settings").CreationSettings;
  outputType?: "video" | "voiceover";
  visualTheme?: import("@/production/creative-direction").VisualTheme;
  id: string;
  projectId: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  /** Inherited from the parent project; fixed at project creation. */
  videoEngine: VideoEngineId;
  scenes: SceneDTO[];
  takes: VoiceTakeDTO[];
  /** Per-scene voice clip versions (per_scene mode). */
  voiceClips: SceneVoiceClipDTO[];
  /** oneshot = full takes; per_scene = clip library + assemble. */
  voiceMode: VoiceMode;
  brandKitId: string | null;
  brandTokens: BrandTokens;
  coverUrl: string | null;
  /** Optional background music track URL, mixed under the voiceover. */
  musicUrl: string | null;
  /** Background music level, 0-100. */
  musicVolume: number;
  /** When false, skip mixing bundled SFX. */
  sfxEnabled: boolean;
  /** JSON string of ScriptSfxState, or null when unset. */
  sfxJson: string | null;
  /** Global default: hide on-screen scene text (per-scene hideText overrides this). */
  hideText: boolean;
  /** Global: hide the top progress bar on every scene. */
  hideProgressBar: boolean;
  /** Whole-reel look family (Bold Hook, Clean Story, …). */
  styleId: StyleId;
  /** How fast and punchy cuts/text feel. */
  energy: EnergyId;
  /** Versioned preset snapshot; absent for legacy and manually empty projects. */
  productionPreset?: { id: ProductionPresetId; version: string };
  motionPlan?: MotionPlanSettings;
  musicMap?: MusicMap;
  audioMastering?: import("@/production/audio-mastering").AudioMastering;
  chapterPlan?: import("@/production/chapters").ChapterPlan;
  factoryLineage?: import("zod").infer<
    typeof import("@/production/factory-lineage").factoryLineageSchema
  >;
  chapterDraft?: import("@/production/chapter-draft").ChapterDraft;
  captionTracks?: CaptionTrackDTO[];
  /** Look seed of a storyboard video; Shuffle look re-rolls it. */
  lookSeed?: string;
  /** True when a series owns the look, so Shuffle look is unavailable. */
  lookLocked?: boolean;
}

export interface CaptionCueDTO {
  id: string;
  order: number;
  startFrame: number;
  endFrame: number;
  text: string;
  words?: CaptionWord[];
}

export interface CaptionTrackDTO {
  id: string;
  scriptId: string;
  label: string;
  language: string;
  timingSource: CaptionTimingSource;
  sourceTakeId?: string | null;
  sourceFps?: number | null;
  enabled: boolean;
  style: CaptionStyleSnapshot;
  cues: CaptionCueDTO[];
  updatedAt: string;
}

export interface ProjectDTO {
  archivedAt?: string | null;
  series?: string;
  outputType?: "video" | "voiceover";
  thumbnailUrl?: string | null;
  thumbnailFallbackUrl?: string | null;
  openingText?: string;
  status?: "draft" | "ready";
  updatedAt?: string;
  hasExport?: boolean;
  latestVideoUrl?: string;
  id: string;
  name: string;
  createdAt: string;
  scriptCount: number;
  sceneCount: number;
  firstScriptId: string | null;
  brandKitId: string | null;
  videoEngine: VideoEngineId;
}

export interface AssetDTO {
  id: string;
  type: "image" | "lottie" | "audio" | "video";
  name: string | null;
  url: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export interface BrandKitDTO {
  id: string;
  name: string;
  tokens: BrandTokens;
  handle: string | null;
  logoAssetId: string | null;
  introStingAssetId: string | null;
  outroStingAssetId: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RenderDTO {
  id: string;
  scriptId: string;
  voiceTakeId: string | null;
  name: string | null;
  status:
    "pending_approval" | "queued" | "bundling" | "rendering" | "done" | "error";
  /** Speed/resolution tradeoff used for this job. */
  quality: "draft" | "standard" | "high";
  progress: number;
  outputUrl: string | null;
  error: string | null;
  createdAt: string;
}

export type PodcastLengthDTO = "short" | "long";
export type PodcastGenderDTO = "male" | "female" | "neutral";

export interface PodcastBeatTimingDTO {
  turnId: string;
  startFrame: number;
  durationFrames: number;
  text: string;
  characterKey?: string;
}

export interface PodcastChapterDTO {
  id: string;
  title: string;
  startFrame: number;
  endFrame: number;
  startTurnId: string;
  endTurnId: string;
}

export interface PodcastCharacterDTO {
  id: string;
  podcastId: string;
  key: string;
  name: string;
  gender: PodcastGenderDTO;
  /** Personality / role brief for AI script generation. */
  definition: string;
  providerId: string;
  voiceId: string;
  modelId: string | null;
  order: number;
}

export interface PodcastTurnDTO {
  id: string;
  podcastId: string;
  characterId: string;
  characterKey: string;
  characterName: string;
  order: number;
  text: string;
  pauseAfterSeconds: number | null;
}

export interface PodcastMusicAssetDTO {
  id: string;
  name: string;
  url: string;
}

export interface PodcastPronunciationDTO {
  find: string;
  replaceWith: string;
  caseSensitive: boolean;
}

export interface PodcastTakeVoiceDTO {
  key: string;
  name: string;
  providerId: string;
  voiceId: string;
  modelId: string | null;
}

export interface PodcastTakeDTO {
  id: string;
  podcastId: string;
  label: string | null;
  providerId: string;
  voiceId: string;
  modelId: string | null;
  fps: number;
  totalFrames: number;
  timeline: PodcastBeatTimingDTO[];
  chapters: PodcastChapterDTO[];
  /** Cast voices snapshotted at generation time. */
  voices: PodcastTakeVoiceDTO[];
  finishing:
    import("@/library/podcast-schemas").PodcastFinishingSnapshot | null;
  audioUrl: string;
  mp3Url: string | null;
  createdAt: string;
}

export interface PodcastClipSuggestionDTO {
  startTurnId: string;
  endTurnId: string;
  label: string;
  reason?: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  selectedTurnIds: string[];
  /** Exact transcript text for the selected contiguous turn range. */
  quote: string;
}

export interface PodcastSummaryDTO {
  id: string;
  title: string;
  description: string;
  length: PodcastLengthDTO;
  presetId: "solo-narration" | "two-host-discussion" | "interview";
  characterCount: number;
  turnCount: number;
  takeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PodcastDTO {
  id: string;
  title: string;
  description: string;
  length: PodcastLengthDTO;
  presetId: "solo-narration" | "two-host-discussion" | "interview";
  introMusicAssetId: string | null;
  outroMusicAssetId: string | null;
  introMusic: PodcastMusicAssetDTO | null;
  outroMusic: PodcastMusicAssetDTO | null;
  pronunciations: PodcastPronunciationDTO[];
  characters: PodcastCharacterDTO[];
  turns: PodcastTurnDTO[];
  takes: PodcastTakeDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface PodcastAudiogramJobDTO {
  id: string;
  state:
    | "queued"
    | "running"
    | "awaiting_approval"
    | "succeeded"
    | "failed"
    | "canceled";
  progress: number;
  activeStep: string | null;
  error: string | null;
  outputUrl: string | null;
}
