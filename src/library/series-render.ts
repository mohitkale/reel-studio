/**
 * Voice, score, build and render one series episode from its JSON: the one path
 * shared by the `series:render` CLI and the studio's series render jobs.
 * Everything runs locally (Kokoro voice, synthesized score, HyperFrames export).
 */
import { execFileSync } from "node:child_process";
import {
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
import { writeSeriesProject } from "@/series/project";
import {
  cachedSynth,
  joinTakes,
  monoWav,
  phonemesOf,
  splitPhonemes,
  voiceEpisode,
  type Synthesize,
} from "@/series/voice";
import { mixEpisode, scoreEpisode } from "@/series/score";
import { voiceModelCacheDir } from "@/library/voice-model";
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
export function seriesProducerEnv(): Record<string, string> {
  return {
    PRODUCER_BROWSER_GPU_MODE: process.env.PRODUCER_BROWSER_GPU_MODE ?? "auto",
    PRODUCER_ENABLE_BROWSER_POOL:
      process.env.PRODUCER_ENABLE_BROWSER_POOL ?? "false",
  };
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
}

type KokoroGenerate = (
  text: string,
  voice: string,
  speed: number,
) => Promise<Float32Array>;

let kokoro:
  Promise<{ generate: KokoroGenerate; precision: string }> | undefined;

/** The series voice: Kokoro phonemized and batched the way kokoro_onnx does, cached per text. */
async function seriesSynth(
  voiceId: string,
  speed: number,
): Promise<Synthesize> {
  kokoro ??= (async () => {
    const { KokoroTTS } = await import("kokoro-js");
    const { env } = await import("@huggingface/transformers");
    env.allowRemoteModels = false;
    const fp32 = existsSync(
      path.join(await voiceModelCacheDir(), "onnx", "model.onnx"),
    );
    const tts = await KokoroTTS.from_pretrained(
      "onnx-community/Kokoro-82M-v1.0-ONNX",
      { dtype: fp32 ? "fp32" : "q8" },
    );
    const { phonemize } = await import("phonemizer");
    // The speaker and speed come per call; this holds only the loaded model.
    const generate: KokoroGenerate = async (text, voice, rate) => {
      const phonemes = await phonemesOf(text, async (t) =>
        (await phonemize(t, "en-us")).join(" "),
      );
      const parts: Float32Array[] = [];
      for (const batch of splitPhonemes(phonemes)) {
        const { input_ids } = tts.tokenizer(batch, { truncation: true });
        parts.push(
          (
            await tts.generate_from_ids(input_ids, {
              voice: voice as "af_heart",
              speed: rate,
            })
          ).audio,
        );
      }
      return joinTakes(parts);
    };
    return { precision: fp32 ? "fp32" : "q8", generate };
  })();
  const { generate, precision } = await kokoro;
  return cachedSynth(
    (text) => generate(text, voiceId, speed),
    `${voiceId}|${speed}|${precision}|kokoro-onnx-batches`,
    undefined,
    (text) => [text],
  );
}

/** How many synth calls voicing the episode makes (one take per scene plus one per line). */
function voiceCalls(episode: SeriesEpisode): number {
  return episode.scenes.reduce(
    (n, s) =>
      n +
      (s.lines.length ? s.lines.length + (s.data.flow !== false ? 1 : 0) : 0),
    0,
  );
}

export interface BuildSeriesEpisodeInput {
  episode: SeriesEpisode;
  /** Folder that relative paths in the episode (a cover image) resolve against. */
  episodeDir: string;
  /** Project folder to write; a temporary one when omitted. */
  projectDir?: string;
  /** Voice and score the episode (default); false writes a silent voice-only mix. */
  score?: boolean;
  /** An existing timing and mix instead of voicing (parity checks). */
  timeline?: SeriesTimeline;
  audioPath?: string;
  onProgress?: (p: SeriesRenderProgress) => void;
  signal?: AbortSignal;
  /** Render the frame smaller (a preview); 1 is 1920×1080. */
  scale?: number;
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
  const dir =
    input.projectDir ?? mkdtempSync(path.join(tmpdir(), "reel-series-"));
  mkdirSync(dir, { recursive: true });
  let timeline = input.timeline;
  let audioPath = input.audioPath;
  let cues: BuiltSeriesEpisode["cues"];
  if (!timeline) {
    onProgress?.({ stage: "voice", progress: 0, message: "Loading the voice" });
    const synth = await seriesSynth(episode.voice.voiceId, episode.voice.speed);
    const total = Math.max(1, voiceCalls(episode));
    let done = 0;
    const counted =
      (speak: (text: string) => Promise<Float32Array>) =>
      async (text: string) => {
        signal?.throwIfAborted();
        const audio = await speak(text);
        done += 1;
        onProgress?.({ stage: "voice", progress: Math.min(1, done / total) });
        return audio;
      };
    const voiced = await voiceEpisode(episode, counted(synth), {
      // a cast member with their own Kokoro voice (stickman skits)
      ttsFor: (v) => {
        const own = seriesSynth(v.voiceId, v.speed);
        return counted(async (text) => (await own)(text));
      },
    });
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
    audioPath,
    scale: input.scale,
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
    quality?: SeriesRenderQuality;
  },
): Promise<RenderedSeriesEpisode> {
  const started = Date.now();
  const quality = input.quality ?? "standard";
  const frame = seriesQualityFrame(quality);
  const built = await buildSeriesEpisode({
    ...input,
    scale: frame.scale !== 1 ? frame.scale : input.scale,
  });
  const { onProgress } = input;
  const out = path.resolve(input.out);
  mkdirSync(path.dirname(out), { recursive: true });
  onProgress?.({ stage: "prepare", progress: 0, message: "Preparing frames" });
  // A scene script that throws still renders (as empty frames), so page errors fail the run.
  const pageErrors = new Set<string>();
  const track = renderProgressTracker((p) => onProgress?.(p));
  await renderHyperframesProjectDir({
    projectDir: built.projectDir,
    outputPath: out,
    quality: frame.encode,
    fps: frame.fps,
    onProgress: track.percent,
    env: seriesProducerEnv(),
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
  onProgress?.({ stage: "finish", progress: 0, message: "Finishing" });
  // The producer's own audio pass leaves the mix about 0.9 dB quieter; ship the
  // finished mix itself (already at -16 LUFS, -1.5 dBTP), encoded once.
  if (built.audioPath && existsSync(built.audioPath)) {
    const muxed = `${out}.mux.mp4`;
    execFileSync("ffmpeg", [
      ...["-v", "error", "-y", "-i", out, "-i", built.audioPath],
      ...["-map", "0:v", "-map", "1:a", "-c:v", "copy"],
      ...["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest"],
      ...["-movflags", "+faststart", muxed],
    ]);
    renameSync(muxed, out);
  }
  const base = out.replace(/\.mp4$/i, "");
  let thumbnail: string | undefined;
  // a thumbnail card, or a compose scene marked as the thumbnail (a stickman title card)
  const first = input.episode.scenes[0];
  if (
    first?.format === "thumb" ||
    (first?.format === "compose" && first.data.thumbnail === true)
  ) {
    thumbnail = `${base}.thumbnail.jpg`;
    execFileSync("ffmpeg", [
      ...["-v", "error", "-y", "-i", out, "-frames:v", "1"],
      ...["-vf", "scale=1280:720", "-q:v", "2", thumbnail],
    ]);
  }
  const contactSheet = writeContactSheet(
    out,
    built.timeline,
    `${base}.sheet.jpg`,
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
): string | undefined {
  const scenes = timeline.scenes.filter((s) => s.dur > 0.5);
  if (!scenes.length) return undefined;
  const tmp = mkdtempSync(path.join(tmpdir(), "reel-series-sheet-"));
  try {
    scenes.forEach((s, i) => {
      const t = s.start + s.dur * (s.lines.length ? 0.55 : 0.5);
      execFileSync("ffmpeg", [
        ...["-v", "error", "-y", "-ss", t.toFixed(2), "-i", video],
        ...["-frames:v", "1", "-vf", "scale=480:270"],
        path.join(tmp, `f${String(i).padStart(3, "0")}.png`),
      ]);
    });
    const cols = Math.min(4, scenes.length);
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
