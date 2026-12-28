/**
 * Voice, score, build and render one series episode from its JSON: the one path
 * shared by the `series:render` CLI and the studio's series render jobs.
 * Everything runs locally (Kokoro voice, synthesized score, HyperFrames export).
 */
import { execFileSync } from "node:child_process";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { SERIES_FRAMES, type SeriesAspect } from "@/series/aspect";
import {
  SERIES_PLATFORM_PRESETS,
  type SeriesPlatform,
} from "@/series/platforms";
import { writeSeriesProject } from "@/series/project";
import { monoWav } from "@/series/voice";
import { mixEpisode, scoreEpisode } from "@/series/score";
import { checkPromoFiles, promoAudio } from "./series-promo-media";
import { requireSeriesReadiness } from "./series-readiness";
import { seriesTrackMix } from "./series-soundtrack";
import { voiceSeries } from "@/library/series-speech";
import { renderHyperframesProjectDir } from "@/library/hyperframes-render";

/**
 * `check` is 360p for verifying the JSON fast, `preview` is 720p for checking
 * an episode; the others are 1080p.
 */
export type SeriesRenderQuality =
  "check" | "preview" | "draft" | "standard" | "high";

/** `render` is frame capture, nearly all of the time; `encode` writes the video. */
export type SeriesRenderStage =
  "voice" | "score" | "build" | "prepare" | "render" | "encode" | "finish";

/**
 * Producer settings for series renders, each overridable from the environment.
 * The graphics card draws the frames when there is one ("auto" falls back to
 * software), and each capture worker gets its own Chrome instead of sharing one
 * compositor. Measured on a 32-second 1080p clip: capture 163 s → 70 s, with the
 * same frames (45–47 dB PSNR, encoding noise).
 */
export function seriesProducerEnv(
  host = process.platform,
): Record<string, string> {
  const gpu = process.env.PRODUCER_BROWSER_GPU_MODE ?? "auto";
  return {
    PRODUCER_BROWSER_GPU_MODE: gpu,
    // macOS screenshots otherwise queue a second, disk-based encode.
    // Bound GPU memory contention while leaving CPU-only sizing to HyperFrames.
    ...(host === "darwin"
      ? {
          HF_CAPTURE_PARALLEL_STREAM:
            process.env.HF_CAPTURE_PARALLEL_STREAM ?? "true",
          ...(gpu !== "software" && !process.env.PRODUCER_MAX_WORKERS
            ? { PRODUCER_MAX_WORKERS: "2" }
            : {}),
        }
      : {}),
    PRODUCER_ENABLE_BROWSER_POOL:
      process.env.PRODUCER_ENABLE_BROWSER_POOL ?? "false",
  };
}

function platformEncoderEnv(
  platform: SeriesPlatform | undefined,
): Record<string, string> {
  if (
    !platform ||
    process.platform === "win32" ||
    process.env.HYPERFRAMES_FFMPEG_PATH
  )
    return {};
  const adapter = path.resolve("scripts/hyperframes-platform-ffmpeg.mjs");
  try {
    accessSync(adapter, constants.X_OK);
  } catch {
    return {};
  }
  return {
    HYPERFRAMES_FFMPEG_PATH: adapter,
    REEL_PLATFORM_KBPS: String(SERIES_PLATFORM_PRESETS[platform].videoKbps),
  };
}

export function isScreenshotFailure(message?: string | null) {
  return (
    !!message &&
    /Protocol error \(Page\.captureScreenshot\): Unable to capture screenshot\b/i.test(
      message,
    )
  );
}

/** Retry only the built project, never narration, scoring or a cancelled job. */
export async function captureSeriesFrames(
  project: Pick<
    Parameters<typeof renderHyperframesProjectDir>[0],
    "projectDir" | "outputPath" | "fps" | "quality"
  >,
  options: {
    platform?: SeriesPlatform;
    singleWorker?: boolean;
    screenshot?: boolean;
    signal?: AbortSignal;
    onProgress?: (progress: SeriesRenderProgress) => void;
  },
) {
  const capture = async (singleWorker: boolean) => {
    options.signal?.throwIfAborted();
    const { onProgress } = options;
    onProgress?.({
      stage: "prepare",
      progress: 0,
      message: singleWorker
        ? "Preparing frames with one capture worker"
        : "Preparing frames",
    });
    // The producer's normal sizing can choose at least two workers on long
    // projects. Low-memory mode pins one browser. After a screenshot error,
    // GPU capture can silently produce white bands even in one browser.
    const env = singleWorker
      ? {
          PRODUCER_LOW_MEMORY_MODE: "true",
          PRODUCER_BROWSER_GPU_MODE: "software",
          PRODUCER_ENABLE_BROWSER_POOL: "false",
        }
      : seriesProducerEnv();
    const pageErrors = new Set<string>();
    const track = renderProgressTracker((p) => onProgress?.(p));
    await renderHyperframesProjectDir({
      ...project,
      env: {
        ...env,
        ...(options.screenshot ? { PRODUCER_FORCE_SCREENSHOT: "true" } : {}),
        ...(project.quality === "standard" || project.quality === "high"
          ? platformEncoderEnv(options.platform)
          : {}),
      },
      onProgress: track.percent,
      onLog: (line) => {
        const m = /\[Browser:PAGEERROR\]\s*(.*)/.exec(line);
        if (m?.[1]) pageErrors.add(m[1].trim());
        track.log(line);
      },
    });
    if (pageErrors.size)
      throw new Error(
        `A scene script failed in the browser, so some frames are wrong: ${[...pageErrors].slice(0, 5).join(" | ")}`,
      );
  };
  if (options.singleWorker) return capture(true);
  try {
    await capture(false);
  } catch (error) {
    if (!(error instanceof Error) || !isScreenshotFailure(error.message))
      throw error;
    await capture(true);
  }
}

/** Linear size of a preview against 1080p: 1280×720. */
export const PREVIEW_SCALE = 2 / 3;
/** Linear size of a check render against 1080p: 640×360. */
export const CHECK_SCALE = 1 / 3;
/**
 * Frames a second of a check render. Scenes, captions and cues are timed in
 * seconds and the finished mix is muxed afterwards, so half the frames keep
 * everything in sync.
 */
export const CHECK_FPS = 15;

/** The stage scale, frame rate and producer encode each quality renders with. */
export function seriesQualityFrame(quality: SeriesRenderQuality): {
  scale: number;
  fps: number;
  encode: "draft" | "standard" | "high";
} {
  if (quality === "check")
    return { scale: CHECK_SCALE, fps: CHECK_FPS, encode: "draft" };
  // a preview is a smaller page with the quick encode
  if (quality === "preview")
    return { scale: PREVIEW_SCALE, fps: 30, encode: "draft" };
  return { scale: 1, fps: 30, encode: quality };
}

export interface SeriesRenderProgress {
  stage: SeriesRenderStage;
  /** 0..1 within the stage. */
  progress: number;
  message?: string;
  /** Frames captured so far and in all, while frames are rendering. */
  frames?: number;
  totalFrames?: number;
  /** The producer is encoding concurrently with capture. */
  streaming?: boolean;
}

export interface BuildSeriesEpisodeInput {
  episode: SeriesEpisode;
  /** Folder that relative paths in the episode (a cover image) resolve against. */
  episodeDir: string;
  /** Project folder to write; a temporary one when omitted. */
  projectDir?: string;
  /** Studio muxes the mastered WAV itself. Standalone projects keep playable audio. */
  muxAudioSeparately?: boolean;
  /** Voice and score the episode (default); false writes a silent voice-only mix. */
  score?: boolean;
  /** An existing timing and mix instead of voicing (parity checks). */
  timeline?: SeriesTimeline;
  audioPath?: string;
  onProgress?: (p: SeriesRenderProgress) => void;
  signal?: AbortSignal;
  /** Render the frame smaller (a preview); 1 is 1920×1080. */
  scale?: number;
  /** Build in this frame instead of the episode's own (a 9:16 cut of a 16:9 episode). */
  aspect?: SeriesAspect;
}

export interface BuiltSeriesEpisode {
  projectDir: string;
  timeline: SeriesTimeline;
  /** The finished mix (or the voice alone) played under the episode. */
  audioPath?: string;
  cues?: { kept: number; total: number };
}

/** Voice and score the episode, then write its HyperFrames project. No video yet. */
export async function buildSeriesEpisode(
  input: BuildSeriesEpisodeInput,
): Promise<BuiltSeriesEpisode> {
  const { episode, onProgress, signal } = input;
  checkPromoFiles(episode, input.episodeDir);
  const dir =
    input.projectDir ?? mkdtempSync(path.join(tmpdir(), "reel-series-"));
  mkdirSync(dir, { recursive: true });
  let timeline = input.timeline;
  let audioPath = input.audioPath;
  let cues: BuiltSeriesEpisode["cues"];
  if (!timeline) {
    onProgress?.({ stage: "voice", progress: 0, message: "Loading the voice" });
    const total = Math.max(
      1,
      episode.scenes.reduce((n, s) => n + s.lines.length, 0),
    );
    let done = 0;
    const voiced = await voiceSeries(
      episode,
      () =>
        onProgress?.({ stage: "voice", progress: Math.min(1, ++done / total) }),
      signal,
    );
    timeline = voiced.timeline;
    // Kept with the project, so episodes that share a folder do not overwrite each other.
    writeFileSync(
      path.join(dir, "timeline.voiced.json"),
      JSON.stringify(timeline, null, 1),
    );
    const voicePath = path.join(dir, "voice.wav");
    writeFileSync(voicePath, monoWav(voiced.voice));
    if (audioPath === undefined && input.score !== false) {
      signal?.throwIfAborted();
      onProgress?.({ stage: "score", progress: 0, message: "Scoring" });
      // The series bed, story moments, sting and sound effects under the voice.
      const scored = await scoreEpisode(
        episode,
        timeline,
        path.join(dir, "audio"),
        seriesTrackMix(episode, input.episodeDir, timeline.total),
      );
      audioPath = path.join(dir, "mix.wav");
      mixEpisode({
        voice: voicePath,
        music: path.join(dir, "audio", "music.wav"),
        sfx: path.join(dir, "audio", "sfx.wav"),
        out: audioPath,
        total: timeline.total,
        musicVolume: episode.score.musicVolume,
        sfxVolume: episode.score.sfxVolume,
        stings: brandStings(episode, input.episodeDir),
        sources: promoAudio(episode, input.episodeDir, timeline),
      });
      cues = { kept: scored.kept, total: scored.cues };
      onProgress?.({ stage: "score", progress: 1 });
    }
    audioPath ??= voicePath;
  }
  const ids = episode.scenes.map((s) => s.id).join(",");
  if (timeline.scenes.map((s) => s.id).join(",") !== ids)
    throw new Error(
      `The timeline's scenes do not match the episode's (${ids}).`,
    );
  signal?.throwIfAborted();
  onProgress?.({ stage: "build", progress: 0, message: "Building scenes" });
  writeSeriesProject({
    episode,
    timeline,
    episodeDir: input.episodeDir,
    dir,
    audioPath: input.muxAudioSeparately ? undefined : audioPath,
    scale: input.scale,
    ...(input.aspect ? { aspect: input.aspect } : {}),
  });
  onProgress?.({ stage: "build", progress: 1 });
  return { projectDir: dir, timeline, audioPath, cues };
}

export interface RenderedSeriesEpisode extends BuiltSeriesEpisode {
  video: string;
  /** The first frame as a JPEG when the episode opens on a thumbnail card (or a compose scene with `data.thumbnail`). */
  thumbnail?: string;
  /** A sheet of one frame per scene, for review. */
  contactSheet?: string;
  seconds: number;
}

/** Build the episode and export it to an MP4 with its thumbnail and a contact sheet. */
export async function renderSeriesEpisode(
  input: BuildSeriesEpisodeInput & {
    out: string;
    platform?: SeriesPlatform;
    uploadedThumbnail?: string;
    singleWorker?: boolean;
    quality?: SeriesRenderQuality;
  },
): Promise<RenderedSeriesEpisode> {
  await requireSeriesReadiness(
    input.episode,
    input.episodeDir,
    Boolean(input.timeline),
  );
  const started = Date.now();
  const quality = input.quality ?? "standard";
  const frame = seriesQualityFrame(quality);
  const built = await buildSeriesEpisode({
    ...input,
    muxAudioSeparately: Boolean(input.platform),
    scale: frame.scale !== 1 ? frame.scale : input.scale,
  });
  const { onProgress } = input;
  const out = path.resolve(input.out);
  const aspect = input.aspect ?? input.episode.episode.aspect ?? "16:9";
  mkdirSync(path.dirname(out), { recursive: true });
  await captureSeriesFrames(
    {
      projectDir: built.projectDir,
      outputPath: out,
      quality: frame.encode,
      fps: frame.fps,
    },
    {
      ...input,
      screenshot: !!(input.episode.cafe || input.episode.world),
      platform:
        input.platform &&
        SERIES_PLATFORM_PRESETS[input.platform].aspect === aspect &&
        frame.scale === 1 &&
        (input.scale ?? 1) === 1 &&
        built.audioPath
          ? input.platform
          : undefined,
    },
  );
  onProgress?.({ stage: "finish", progress: 0, message: "Finishing" });
  // The producer's own audio pass leaves the mix about 0.9 dB quieter; ship the
  // finished mix itself, with headroom for a single AAC encode.
  if (built.audioPath && existsSync(built.audioPath)) {
    const muxed = `${out}.mux.mp4`;
    execFileSync("ffmpeg", [
      ...["-v", "error", "-y", "-i", out, "-i", built.audioPath],
      ...["-map", "0:v", "-map", "1:a", "-c:v", "copy"],
      ...["-c:a", "aac", "-b:a", "192k", "-ar", "48000"],
      ...(input.platform ? ["-ac", "2"] : []),
      "-shortest",
      ...["-movflags", "+faststart", muxed],
    ]);
    renameSync(muxed, out);
  }
  const base = out.replace(/\.mp4$/i, "");
  let thumbnail = input.uploadedThumbnail;
  const { coverHeadline, coverScene, mark } = input.episode.episode;
  if (!thumbnail && aspect === "16:9") {
    const selected = built.timeline.scenes.find((s) => s.id === coverScene);
    if (selected) {
      thumbnail = base + ".thumbnail.jpg";
      execFileSync("ffmpeg", [
        "-v", "error", "-y", "-ss", (selected.start + selected.dur / 2).toFixed(3),
        "-i", out, "-frames:v", "1", "-vf", "scale=1280:720", "-q:v", "2", thumbnail,
      ]);
    } else if (coverHeadline) {
      const { landscapeCover } = await import("@/series/portrait-cover");
      const sharp = (await import("sharp")).default;
      thumbnail = base + ".thumbnail.jpg";
      await sharp(Buffer.from(landscapeCover(mark, coverHeadline))).jpeg({ quality: 94 }).toFile(thumbnail);
    }
  }
  // a thumbnail card, or a compose scene marked as the thumbnail (a stickman title card)
  const first = input.episode.scenes[0];
  if (
    !thumbnail &&
    (first?.format === "thumb" ||
      (first?.format === "compose" && first.data.thumbnail === true))
  ) {
    thumbnail = `${base}.thumbnail.jpg`;
    execFileSync("ffmpeg", [
      ...["-v", "error", "-y", "-i", out, "-frames:v", "1"],
      ...["-vf", `scale=${tile(aspect, 1280)}`, "-q:v", "2", thumbnail],
    ]);
  }
  if (!input.uploadedThumbnail && aspect === "9:16" &&
      (!thumbnail || input.episode.episode.coverHeadline)) {
    const { portraitCover } = await import("@/series/portrait-cover");
    const sharp = (await import("sharp")).default;
    thumbnail = base + ".thumbnail.jpg";
    await sharp(Buffer.from(portraitCover(mark, false, coverHeadline)))
      .jpeg({ quality: 94 }).toFile(thumbnail);
  }
  const contactSheet = writeContactSheet(
    out,
    built.timeline,
    `${base}.sheet.jpg`,
    aspect,
  );
  onProgress?.({ stage: "finish", progress: 1 });
  return {
    ...built,
    video: out,
    thumbnail,
    contactSheet,
    seconds: (Date.now() - started) / 1000,
  };
}

/**
 * The HyperFrames producer reports 0–25% while it prepares, 25–80% while it
 * captures frames and 80–100% while it encodes. Capture is nearly all of the
 * time, so it gets its own stage, measured in frames when the log says so.
 */
export function renderProgressTracker(emit: (p: SeriesRenderProgress) => void) {
  let frames = 0;
  let total = 0;
  let streaming = false;
  let stage: SeriesRenderStage = "prepare";
  const send = (next: SeriesRenderStage, progress: number) => {
    // stages only move forward
    const order = ["prepare", "render", "encode"];
    if (order.indexOf(next) < order.indexOf(stage)) return;
    stage = next;
    const k = Math.max(0, Math.min(1, progress));
    emit({
      stage,
      progress: k,
      ...(streaming ? { streaming } : {}),
      ...(stage === "render" && total
        ? { frames: Math.round(k * total), totalFrames: total }
        : {}),
    });
  };
  return {
    percent: (pct: number) => {
      if (pct < 0.25) send("prepare", pct / 0.25);
      else if (pct < 0.8) send("render", Math.max(frames, (pct - 0.25) / 0.55));
      else send("encode", (pct - 0.8) / 0.2);
    },
    log: (line: string) => {
      if (line.includes('"phase":"capture_streaming"')) streaming = true;
      if (line.includes('"phase":"capture_disk"')) streaming = false;
      const done = /"framesCompleted":(\d+)/.exec(line);
      const all = /"totalFrames":(\d+)/.exec(line);
      if (all && +all[1]! > 0) total = +all[1]!;
      if (done && total && +done[1]! > 0) {
        frames = Math.max(frames, +done[1]! / total);
        if (stage !== "encode") send("render", frames);
      }
      if (/"phase":"encode","status":"start"/.test(line)) send("encode", 0);
    },
  };
}

/** One frame from the middle of each scene, four to a row, for a quick review. */
export function writeContactSheet(
  video: string,
  timeline: SeriesTimeline,
  out: string,
  aspect: SeriesAspect = "16:9",
): string | undefined {
  const scenes = timeline.scenes.filter((s) => s.dur > 0.5);
  if (!scenes.length) return undefined;
  const tmp = mkdtempSync(path.join(tmpdir(), "reel-series-sheet-"));
  try {
    scenes.forEach((s, i) => {
      const t = s.start + s.dur * (s.lines.length ? 0.55 : 0.5);
      execFileSync("ffmpeg", [
        ...["-v", "error", "-y", "-ss", t.toFixed(2), "-i", video],
        ...["-frames:v", "1", "-vf", `scale=${tile(aspect, 480)}`],
        path.join(tmp, `f${String(i).padStart(3, "0")}.png`),
      ]);
    });
    const cols = Math.min(aspect === "9:16" ? 6 : 4, scenes.length);
    const rows = Math.ceil(scenes.length / cols);
    execFileSync("ffmpeg", [
      ...["-v", "error", "-y", "-i", path.join(tmp, "f%03d.png")],
      ...["-vf", `tile=${cols}x${rows}`, "-frames:v", "1", "-q:v", "3", out],
    ]);
    return out;
  } catch {
    return undefined;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** A frame's size (ffmpeg scale) with its longer side `long` pixels: 480:270 for 16:9. */
function tile(aspect: SeriesAspect, long: number): string {
  const { w, h } = SERIES_FRAMES[aspect];
  const k = long / Math.max(w, h);
  return `${Math.round(w * k)}:${Math.round(h * k)}`;
}

/** The brand's intro and outro stings, as files (M9.3); a missing one is an error. */
function brandStings(
  episode: SeriesEpisode,
  episodeDir: string,
): { intro?: string; outro?: string } {
  const out: { intro?: string; outro?: string } = {};
  for (const key of ["intro", "outro"] as const) {
    const rel = episode.brand?.[key];
    if (!rel) continue;
    const file = path.resolve(episodeDir, rel);
    if (!existsSync(file))
      throw new Error(
        `Brand ${key} sting not found: ${rel} (looked in ${file})`,
      );
    out[key] = file;
  }
  return out;
}
