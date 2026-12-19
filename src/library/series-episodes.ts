/**
 * Series episodes in the studio: each one is a folder under media/series/<id>
 * holding the episode JSON (the only input), an optional cover image, and the
 * renders made from it. Renders run as durable `series_episode` production jobs
 * on the worker, through the same path as `npm run series:render`.
 */
import { scriptSequel } from "@/series/script-sequel";
import { outlineShow, outlinePreview } from "@/series/outline-source";
import { communityPin } from "@/series/community-pin";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  existsSync,
  promises as fs,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import type { cinematicUpload } from "@/series/cinematic-track";
import { importSeriesTrack } from "./series-soundtrack";

import { linkCreated, readClientWork } from "@/library/client-work";
import { canonicalEpisode } from "@/series/episode-revision";
import { showSummary, type ShowSummary } from "@/series/continue-channels";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";
import {
  SERIES_PLATFORMS,
  SERIES_PLATFORM_PRESETS,
  seriesPlatformFit,
  withPlatformCaptions,
  type SeriesPlatform,
} from "@/series/platforms";
import { requireSeriesReadiness, seriesReadiness } from "./series-readiness";
import { writePlatformExport } from "@/library/series-platform-export";
import { episodeSchema, type SeriesEpisode } from "@/series/schema";
import {
  outroSchema,
  withSeriesOutro,
  OUTRO_SECONDS,
  type SeriesOutro,
} from "@/series/outro";
import { seriesWarnings } from "@/series/warnings";
import { MEDIA_IMAGE_EXT, MEDIA_VIDEO_EXT } from "@/series/compose/schema";
import {
  isScreenshotFailure,
  renderSeriesEpisode,
  type SeriesRenderProgress,
} from "@/library/series-render";
import type { ClaimedProductionJob } from "@/production/jobs";
import type { ProductionJobExecution } from "@/library/production-worker";
import {
  enqueueProductionJob,
  getProductionJob,
  getProductionJobByIdempotencyKey,
  upsertProductionJobStep,
} from "@/library/repositories/production-jobs";
import { createProgressWriter } from "@/library/progress-writer";
import { ProviderError } from "@/providers/voice/types";

const execFileAsync = promisify(execFile);

export const SERIES_EPISODE_ID = /^ep_[a-z0-9]{10}$/;
const ROOT = () => path.join(process.cwd(), "media", "series");
const COVER_TYPES = [".jpg", ".jpeg", ".png", ".webp"] as const;

export const seriesQualitySchema = z.enum([
  "check",
  "preview",
  "draft",
  "standard",
  "high",
]);

export const seriesEpisodeJobInputSchema = z.object({
  episodeId: z.string().regex(SERIES_EPISODE_ID),
  outro: outroSchema.optional(),
  quality: seriesQualitySchema.default("standard"),
  /** A cut in another frame than the episode's own (a 9:16 cut of a 16:9 episode). */
  aspect: z.enum(SERIES_ASPECTS).optional(),
  /** Rendered for a platform (M9.4): its frame and caption style, then encoded for it. */
  platform: z.enum(SERIES_PLATFORMS).optional(),
  /** The episode exactly as it was when the render was asked for. */
  episode: z.unknown(),
});

const continuationSchema = z.object({
  previousId: z.string().regex(SERIES_EPISODE_ID).optional(),
  targetSeconds: z.number().int().positive().optional(),
  exportSettings: z.object({
    quality: seriesQualitySchema,
    platform: z.enum(SERIES_PLATFORMS).nullable(),
    aspect: z.enum(SERIES_ASPECTS),
  }).optional(),
});
type Continuation = z.infer<typeof continuationSchema>;

const metaSchema = z.object({
  continuation: continuationSchema.optional(),
  creationHash: z.string().optional(),
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** The cover image file in the episode folder, if one was set. */
  cover: z.string().nullable().default(null),
  renders: z
    .array(
      z.object({
        jobId: z.string(),
        version: z.number().int().positive().optional(),
        stem: z
          .string()
          .regex(/^[a-z0-9-]{1,100}$/)
          .optional(),
        quality: seriesQualitySchema,
        outro: outroSchema.optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        platform: z.enum(SERIES_PLATFORMS).optional(),
        createdAt: z.string(),
      }),
    )
    .default([]),
});
type Meta = z.infer<typeof metaSchema>;

export interface SeriesIssue {
  path: string;
  message: string;
}

export interface SeriesEpisodeStats {
  scenes: number;
  lines: number;
  words: number;
  elements: number;
  /** A rough length from the word count; the real one comes from the voice. */
  estimatedSeconds: number;
  formats: Record<string, number>;
}

export interface SeriesCheck {
  ok: boolean;
  issues: SeriesIssue[];
  /** Things that render, but probably not as meant (a cue word not in its line). */
  warnings: SeriesIssue[];
  stats?: SeriesEpisodeStats;
  episode?: SeriesEpisode;
}

function notFound(): never {
  throw new ProviderError("Series episode not found", 404);
}

export function seriesEpisodeDir(id: string): string {
  return dirOf(id);
}

function dirOf(id: string): string {
  if (!SERIES_EPISODE_ID.test(id)) notFound();
  return path.join(ROOT(), id);
}

/** The public URL of a file in an episode folder (served by /media). */
export function seriesMediaUrl(id: string, file: string): string {
  return `/media/series/${id}/${file.split(path.sep).join("/")}`;
}

function stats(episode: SeriesEpisode): SeriesEpisodeStats {
  const formats: Record<string, number> = {};
  let lines = 0;
  let words = 0;
  let elements = 0;
  let seconds = 0;
  for (const scene of episode.scenes) {
    formats[scene.format] = (formats[scene.format] ?? 0) + 1;
    lines += scene.lines.length;
    const w = scene.lines
      .map((l) => (l.say ?? l.text).split(/\s+/).filter(Boolean).length)
      .reduce((a, b) => a + b, 0);
    words += w;
    elements += scene.compose?.elements.length ?? 0;
    // About 3 words a second at the series pace, plus the pauses around lines (within ~5% of the real voice).
    seconds += Math.max(
      (scene.lines.length ? scene.lead : 0) +
        scene.tail +
        w / (3 * episode.voice.speed) +
        Math.max(0, scene.lines.length - 1) * 0.2,
      scene.hold ?? 0,
    );
  }
  return {
    scenes: episode.scenes.length,
    lines,
    words,
    elements,
    estimatedSeconds: Math.round(seconds),
    formats,
  };
}

/**
 * Cues that point at a spoken line or word the scene does not have. The
 * runtime falls back (to the line's start, or the element's default time), so
 * they render, just not on the intended beat.
 */
function cueWarnings(episode: SeriesEpisode): SeriesIssue[] {
  const out: SeriesIssue[] = [];
  episode.scenes.forEach((scene, n) => {
    const walk = (v: unknown, at: string) => {
      if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${at}.${i}`));
      if (typeof v !== "object" || v === null) return;
      const o = v as Record<string, unknown>;
      if (typeof o.line === "number" && Number.isInteger(o.line)) {
        const line = scene.lines[o.line];
        if (!line)
          out.push({
            path: at,
            message: `Scene ${scene.id}: a cue points at line ${o.line}, but the scene has ${scene.lines.length} line(s) (numbered from 0)`,
          });
        else if (
          typeof o.word === "string" &&
          !line.text.includes(o.word) &&
          !line.say?.includes(o.word)
        )
          out.push({
            path: `${at}.word`,
            message: `Scene ${scene.id}: "${o.word}" is not in line ${o.line} ("${line.text.slice(0, 60)}${line.text.length > 60 ? "…" : ""}"); the cue falls back to the line's start`,
          });
      }
      for (const [k, x] of Object.entries(o)) walk(x, `${at}.${k}`);
    };
    walk(scene.compose, `scenes.${n}.compose`);
    walk(scene.sfx, `scenes.${n}.sfx`);
  });
  return out.slice(0, 50);
}

/**
 * Check an episode the way a render would read it. The studio takes JSON only:
 * no custom (hand-written HTML) scenes, and a cover image comes from the cover
 * upload, not from a file path in the JSON.
 */
export function checkSeriesEpisode(input: unknown): SeriesCheck {
  const parsed = episodeSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      warnings: [],
      issues: parsed.error.issues.slice(0, 50).map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    };
  const episode = parsed.data;
  const issues: SeriesIssue[] = [];
  episode.scenes.forEach((scene, n) => {
    if (scene.format === "custom")
      issues.push({
        path: `scenes.${n}.format`,
        message: `Scene ${scene.id}: custom scenes need a hand-written HTML file; studio episodes are JSON only. Use "compose".`,
      });
    if (scene.format === "thumb" && scene.data.image !== undefined)
      issues.push({
        path: `scenes.${n}.data.image`,
        message: `Scene ${scene.id}: set the cover with the cover upload instead of a file path.`,
      });
  });
  return {
    ok: !issues.length,
    issues,
    warnings: [...cueWarnings(episode), ...seriesWarnings(episode)].slice(
      0,
      80,
    ),
    stats: stats(episode),
    episode,
  };
}

function renderStem(
  name: string,
  version: number,
  quality: string,
  aspect?: SeriesAspect,
) {
  const slug =
    name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "episode";
  return `${slug}-v${version}-${quality}${aspect && aspect !== "16:9" ? "-" + aspect.replace(":", "x") : ""}`;
}

async function readMeta(id: string): Promise<Meta> {
  try {
    const meta = metaSchema.parse(
      JSON.parse(await fs.readFile(path.join(dirOf(id), "meta.json"), "utf8")),
    );
    // Pin legacy names and versions on the next metadata write, including a rename.
    meta.renders.forEach((r, index) => {
      r.version ??= index + 1;
      r.stem ??= renderStem(meta.name, r.version, r.quality, r.aspect);
    });
    return meta;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    notFound();
  }
}

async function writeMeta(meta: Meta): Promise<void> {
  const file = path.join(dirOf(meta.id), "meta.json");
  const temp = file + "." + randomBytes(8).toString("hex") + ".tmp";
  await fs.writeFile(temp, JSON.stringify(meta, null, 2));
  await fs.rename(temp, file);
}

function nameOf(input: unknown, fallback: string): string {
  const mark = (input as { episode?: { mark?: unknown } })?.episode?.mark;
  return (typeof mark === "string" && mark.trim()) || fallback;
}

const progressSchema = z.object({
  step: z.enum(["script", "visuals", "done"]),
  scenes: z.record(z.string(), z.object({ status: z.enum(["draft", "written"]) })),
});

// Keep the dashboard and editor in sync without loading the previous episode
// or building a writer prompt just to display the current plan's progress.
async function planStatus(id: string) {
  const file = path.join(dirOf(id), "plan.json");
  if (!existsSync(file)) return {};
  try {
    const plan = progressSchema.parse(JSON.parse(await fs.readFile(file, "utf8")));
    if (plan.step === "script") return { planStatus: "Needs script" };
    const drafts = Object.values(plan.scenes).filter((s) => s.status === "draft");
    return drafts.length
      ? { planStatus: `Rough cut · ${drafts.length} draft visual${drafts.length === 1 ? "" : "s"}` }
      : {};
  } catch {
    return { planStatus: "Check the saved plan" };
  }
}

export interface SeriesEpisodeSummary {
  previousId?: string;
  planStatus?: string;
  id: string;
  name: string;
  show?: ShowSummary;
  outline?: ReturnType<typeof outlineShow>;
  script?: NonNullable<ReturnType<typeof scriptSequel>> & { seconds: number };
  promoCalendar?: { product: string; start: string };
  createdAt: string;
  updatedAt: string;
  coverUrl: string | null;
  scenes: number;
  estimatedSeconds: number | null;
  valid: boolean;
  hasNarration?: boolean;
  renderState?: string;
  latestVideoUrl: string | null;
  latestThumbnailUrl: string | null;
}

export interface SeriesRenderView {
  outro?: SeriesOutro;
  jobId: string;
  version?: number;
  quality: z.infer<typeof seriesQualitySchema>;
  /** The frame it was rendered in (the episode's own, or a cut's). */
  aspect: SeriesAspect;
  /** The platform it was rendered for, if any (M9.4). */
  platform: SeriesPlatform | null;
  /** Its platform encodes and thumbnails (M9.4), once made. */
  exports: SeriesPlatformExportView[];
  /** Seconds into the video its platform thumbnails are taken at. */
  thumbAt: number;
  createdAt: string;
  state: string;
  stage: SeriesRenderProgress["stage"] | null;
  /** 0..100 over the whole render. */
  percent: number;
  error: string | null;
  videoUrl: string | null;
  sizeBytes?: number;
  trailers?: string[];
  thumbnailUrl: string | null;
  contactSheetUrl: string | null;
  seconds: number | null;
  durationSeconds: number | null;
  /** When the worker picked the render up (ISO), for the elapsed clock. */
  startedAt: string | null;
  /** Seconds left, once the frame rendering has gone far enough to judge its pace. */
  etaSeconds: number | null;
  /** Frames captured and in all, while frames render. */
  frames: number | null;
  totalFrames: number | null;
  /** Frames captured per second, so far. */
  fps: number | null;
}

/**
 * Each stage's share of the bar, in the order they run, so the bar only moves
 * forward and its length matches time: capturing frames is nearly all of a
 * render (a 5-minute episode: about 25 minutes of capture, a few of the rest).
 */
export const SERIES_STAGE_SPAN: Record<
  SeriesRenderProgress["stage"],
  [number, number]
> = {
  voice: [0, 4],
  score: [4, 1],
  build: [5, 1],
  prepare: [6, 2],
  render: [8, 82],
  encode: [90, 8],
  finish: [98, 2],
};
const STAGE_SPAN = SERIES_STAGE_SPAN;

/**
 * After capture: encoding and assembling take about 25 ms a frame at 1080p and
 * 12 ms at 720p, whatever the capture speed, plus about 15 s for the audio mux,
 * the thumbnail and the contact sheet. Measured: S1E02 (9,738 frames, 1080p)
 * encoded and assembled in 243 s; a 973-frame clip in 38 s. A 360p check is
 * mostly the audio pass: S1E03 at 15 fps (4,568 frames) took 59 s after capture.
 */
export function seriesAfterCaptureSeconds(
  totalFrames: number,
  quality: string,
  streaming = false,
): number {
  // Streaming already paid for the video encode. Allow for muxing, assembly,
  // thumbnails and checks without counting that encode a second time.
  if (streaming) return FINISH_SECONDS + Math.round(totalFrames * 0.002);
  const perFrame =
    quality === "check" ? 0.0095 : quality === "preview" ? 0.012 : 0.025;
  return Math.round(FINISH_SECONDS + totalFrames * perFrame);
}
const FINISH_SECONDS = 15;

const detailSchema = z.object({
  stage: z
    .enum(["voice", "score", "build", "prepare", "render", "encode", "finish"])
    .optional(),
  progress: z.number().optional(),
  message: z.string().optional(),
  video: z.string().optional(),
  thumbnail: z.string().optional(),
  contactSheet: z.string().optional(),
  seconds: z.number().optional(),
  durationSeconds: z.number().optional(),
  /** Epoch ms when the current stage began. */
  stageStartedAt: z.number().optional(),
  /** How long frame capture took, once it is done. */
  renderSeconds: z.number().optional(),
  /** Epoch ms when this attempt began (a recovered job starts again). */
  runStartedAt: z.number().optional(),
  frames: z.number().optional(),
  totalFrames: z.number().optional(),
  /** Expected seconds of encoding, assembling and finishing after capture. */
  afterCaptureSeconds: z.number().optional(),
  /** Where platform thumbnails are taken (s): the thumbnail card, or into the first scene. */
  thumbAt: z.number().optional(),
});

/**
 * Seconds left in a running render: the frames left at the capture rate so far,
 * then encoding, assembling and finishing (which depend on the frame count, not
 * on how fast capture ran). Nothing before capture has run long enough to tell
 * (voicing is cached per line), so it waits for 2% of the frames.
 */
export function estimateSeriesRenderLeft(
  d: {
    stage?: string;
    progress?: number;
    stageStartedAt?: number;
    afterCaptureSeconds?: number;
  },
  now: number,
): number | null {
  const k = d.progress ?? 0;
  if (!d.stageStartedAt) return null;
  const spent = Math.max(0, (now - d.stageStartedAt) / 1000);
  const after = d.afterCaptureSeconds ?? 60;
  if (d.stage === "render") {
    if (k < 0.02 || spent < 20) return null;
    return Math.round((spent / k) * (1 - k) + after);
  }
  if (d.stage === "encode")
    return Math.round(
      Math.max(10, after - FINISH_SECONDS - spent) + FINISH_SECONDS,
    );
  if (d.stage === "finish")
    return Math.max(5, Math.round(FINISH_SECONDS * (1 - k)));
  return null;
}

export interface SeriesPlatformExportView {
  platform: SeriesPlatform;
  name: string;
  videoUrl: string;
  thumbs: Array<{ name: string; label: string; url: string }>;
}

/** The platform encodes made of a render (files next to it). */
function platformExports(
  id: string,
  video?: string,
): SeriesPlatformExportView[] {
  if (!video) return [];
  const base = video.replace(/\.mp4$/i, "");
  return SERIES_PLATFORMS.flatMap((platform) => {
    const p = SERIES_PLATFORM_PRESETS[platform];
    const file = `${base}.${platform}.mp4`;
    if (!existsSync(path.join(dirOf(id), file))) return [];
    return [
      {
        platform,
        name: p.name,
        videoUrl: seriesMediaUrl(id, file),
        thumbs: p.thumbs
          .map((t) => ({
            name: t.name,
            label: t.label,
            file: `${base}.${platform}.${t.name}.jpg`,
          }))
          .filter((t) => existsSync(path.join(dirOf(id), t.file)))
          .map((t) => ({
            name: t.name,
            label: t.label,
            url: seriesMediaUrl(id, t.file),
          })),
      },
    ];
  });
}

type RenderEntry = Meta["renders"][number];

function deliveryBase(id: string, r: RenderEntry) {
  if (!/^[a-zA-Z0-9_-]+$/.test(r.jobId) || !r.stem)
    throw new ProviderError("Render not found", 404);
  return path.join(dirOf(id), "renders", r.stem);
}

async function linkLegacyFile(source: string, target: string, retire = false) {
  if (!existsSync(target)) {
    try {
      await fs.link(source, target);
    } catch (error) {
      if (
        (error as NodeJS.ErrnoException).code !== "EEXIST" &&
        !existsSync(target)
      )
        throw error;
    }
  }
  if (retire) {
    const old = await fs.lstat(source).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== "ENOENT") throw err;
      return null;
    });
    const saved = await fs.lstat(target);
    if (old?.isFile() && old.dev === saved.dev && old.ino === saved.ino)
      await fs.rm(source, { force: true });
  }
}

// Earlier releases wrote job-id basenames or human-readable files in a job-id directory.
function legacyBases(id: string, entry: RenderEntry) {
  const job = path.join(dirOf(id), "renders", entry.jobId);
  return [path.join(job, entry.stem!), job];
}

function artifactSuffixes() {
  return [
    ".remix.json",
    ".sheet.jpg",
    ...COVER_TYPES.map((ext) => ".thumbnail" + ext),
    ...SERIES_PLATFORMS.flatMap(platformSuffixes),
  ];
}

function isTrailerSuffix(suffix: string) {
  return /^(?:\.(?:youtube|shorts|reels|tiktok|linkedin))?\.trailer-(?:scenes-)?[0-9.xs-]+(?:-[a-f0-9]{12})?\.mp4$/.test(
    suffix,
  );
}

async function finishedFiles(
  id: string,
  entry: RenderEntry,
  video: string,
  thumbnail?: string,
  cover?: string | null,
  collect = false,
) {
  const dir = dirOf(id);
  const base = deliveryBase(id, entry);
  const folder = path.dirname(base);
  const old = legacyBases(id, entry);
  const primarySuffix = entry.platform ? "." + entry.platform + ".mp4" : ".mp4";
  const source = path.join(dir, video);
  if (
    ![base, ...old].some(
      (b) => source === b + ".mp4" || source === b + primarySuffix,
    )
  )
    return null;

  if (
    old.some((b) => source === b + ".mp4" || source === b + primarySuffix) &&
    !existsSync(deletionMarker(id, entry.jobId))
  ) {
    // Preserve old media URLs while exposing readable names in the episode folder.
    const selectedExists = [base, ...old].some((b) =>
      existsSync(b + primarySuffix),
    );
    const suffixes = artifactSuffixes();
    if (collect || !entry.platform || !selectedExists) suffixes.push(".mp4");
    for (const prefix of old) {
      for (const suffix of suffixes) {
        if (existsSync(prefix + suffix))
          await linkLegacyFile(prefix + suffix, base + suffix, collect);
      }
    }
    const oldNames = await fs
      .readdir(path.dirname(old[0]!))
      .catch((err: NodeJS.ErrnoException) => {
        if (err.code !== "ENOENT") throw err;
        return [];
      });
    for (const name of oldNames) {
      if (
        name.startsWith(entry.stem!) &&
        isTrailerSuffix(name.slice(entry.stem!.length))
      )
        await linkLegacyFile(
          path.join(path.dirname(old[0]!), name),
          path.join(folder, name),
          collect,
        );
    }
    if (collect)
      await fs
        .rmdir(path.dirname(old[0]!))
        .catch((err: NodeJS.ErrnoException) => {
          if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(err.code ?? ""))
            throw err;
        });
    const uploadedAt = cover?.match(/^cover-([0-9a-z]+)\./)?.[1];
    const oldThumb =
      uploadedAt && parseInt(uploadedAt, 36) <= Date.parse(entry.createdAt)
        ? cover
        : thumbnail;
    if (
      oldThumb &&
      existsSync(path.join(dir, oldThumb)) &&
      !COVER_TYPES.some((ext) => existsSync(base + ".thumbnail" + ext))
    )
      await linkLegacyFile(
        path.join(dir, oldThumb),
        base + ".thumbnail" + path.extname(oldThumb),
      );
  }
  const primary = [base + primarySuffix, base + ".mp4", source].find(
    existsSync,
  );
  if (!primary) return null;
  const stat = await fs.stat(primary);
  const names = await fs.readdir(folder);
  const url = (file: string) => seriesMediaUrl(id, path.relative(dir, file));
  const thumb = COVER_TYPES.map((ext) => base + ".thumbnail" + ext).find(
    existsSync,
  );
  const exports = platformExports(id, path.relative(dir, base + ".mp4")).filter(
    (e) =>
      e.platform !== entry.platform ||
      !["check", "preview"].includes(entry.quality),
  );
  return {
    sizeBytes: stat.size,
    videoUrl: url(primary),
    thumbnailUrl: thumb
      ? url(thumb)
      : (exports.find((e) => e.platform === entry.platform)?.thumbs[0]?.url ??
        null),
    contactSheetUrl: existsSync(base + ".sheet.jpg")
      ? url(base + ".sheet.jpg")
      : null,
    exports,
    trailers: names
      .filter(
        (name) =>
          name.startsWith(entry.stem!) &&
          isTrailerSuffix(name.slice(entry.stem!.length)),
      )
      .sort()
      .map((name) => url(path.join(folder, name))),
  };
}

async function renderView(
  id: string,
  r: RenderEntry,
  cover?: string | null,
  collect = false,
): Promise<SeriesRenderView> {
  const job = await getProductionJob(r.jobId);
  const step = job?.steps.find((s) => s.key === "render_export");
  const parsed = detailSchema.safeParse(
    step?.detailJson ? JSON.parse(step.detailJson) : {},
  );
  const d = parsed.success ? parsed.data : {};
  const span = d.stage ? STAGE_SPAN[d.stage] : null;
  const done = job?.state === "succeeded";
  const file = (f?: string) =>
    f && existsSync(path.join(dirOf(id), f)) ? seriesMediaUrl(id, f) : null;
  const artifacts =
    done && d.video
      ? await finishedFiles(id, r, d.video, d.thumbnail, cover, collect)
      : null;
  return {
    jobId: r.jobId,
    version: r.version,
    outro: r.outro,
    sizeBytes: artifacts?.sizeBytes,
    trailers: artifacts?.trailers ?? [],
    quality: r.quality,
    aspect: r.aspect ?? "16:9",
    platform: r.platform ?? null,
    exports: artifacts?.exports ?? [],
    thumbAt: d.thumbAt ?? (d.thumbnail ? 0 : 1),
    createdAt: r.createdAt,
    state: job?.state ?? "missing",
    stage: d.stage ?? null,
    percent: done
      ? 100
      : span
        ? Math.round(span[0] + span[1] * (d.progress ?? 0))
        : 0,
    error: job?.error ?? null,
    videoUrl: artifacts?.videoUrl ?? null,
    thumbnailUrl: artifacts?.thumbnailUrl ?? null,
    contactSheetUrl:
      artifacts?.contactSheetUrl ?? (done ? file(d.contactSheet) : null),
    seconds: d.seconds ?? null,
    durationSeconds: d.durationSeconds ?? null,
    startedAt: d.runStartedAt
      ? new Date(d.runStartedAt).toISOString()
      : (job?.startedAt?.toISOString() ?? null),
    etaSeconds:
      job?.state === "running" ? estimateSeriesRenderLeft(d, Date.now()) : null,
    frames: d.stage === "render" ? (d.frames ?? null) : null,
    totalFrames: d.stage === "render" ? (d.totalFrames ?? null) : null,
    fps:
      d.stage === "render" && d.frames && d.stageStartedAt
        ? Math.round(
            (d.frames / Math.max(1, (Date.now() - d.stageStartedAt) / 1000)) *
              10,
          ) / 10
        : null,
  };
}

// Deletion is independent of meta.json so a concurrent save or render submission
// cannot restore a deleted version or lose the entry for another job.
function deletionMarker(id: string, jobId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(jobId))
    throw new ProviderError("Render not found", 404);
  return path.join(dirOf(id), "renders", `${jobId}.deleted`);
}

function isRenderDeleted(id: string, entry: RenderEntry) {
  const { jobId } = entry;
  if (!existsSync(deletionMarker(id, jobId))) return false;
  return ![deliveryBase(id, entry), ...legacyBases(id, entry)].some(
    (base) =>
      existsSync(base + ".mp4") ||
      (entry.platform && existsSync(base + "." + entry.platform + ".mp4")),
  );
}

function visibleRenders(meta: Meta) {
  return meta.renders.filter((r) => !isRenderDeleted(meta.id, r));
}

export async function listSeriesEpisodes(): Promise<SeriesEpisodeSummary[]> {
  let ids: string[] = [];
  try {
    ids = (await fs.readdir(ROOT())).filter((d) => SERIES_EPISODE_ID.test(d));
  } catch {
    return [];
  }
  const rows = await Promise.all(
    ids.map(async (id): Promise<SeriesEpisodeSummary | null> => {
      try {
        const meta = await readMeta(id);
        const raw = JSON.parse(
          await fs.readFile(path.join(dirOf(id), "episode.json"), "utf8"),
        );
        const check = checkSeriesEpisode(raw);
        const show = check.ok ? showSummary(check.episode) : undefined;
        let renderState: string | undefined;
        let latest: SeriesRenderView | undefined;
        for (const r of [...visibleRenders(meta)].reverse()) {
          const view = await renderView(id, r, meta.cover);
          renderState ??= view.state;
          if (view.videoUrl) {
            latest = view;
            break;
          }
        }
        // Raw authoring metadata identifies edited legacy scripts and excludes variations.
        const script = check.ok ? scriptSequel(raw) : undefined;
        return {
          id,
          name: meta.name,
          script: script && {
            ...script,
            seconds: meta.continuation?.targetSeconds ?? latest?.durationSeconds ?? check.stats?.estimatedSeconds ?? 30,
          },
          ...(show ? { show } : {}),
          ...(await planStatus(id)),
          ...(check.episode && !raw.cut && !raw.authoring?.variation
            ? { outline: outlineShow(check.episode) } : {}),
          createdAt: meta.createdAt,
          updatedAt: meta.updatedAt,
          coverUrl: meta.cover ? seriesMediaUrl(id, meta.cover) : null,
          scenes: Array.isArray(raw?.scenes) ? raw.scenes.length : 0,
          estimatedSeconds: check.stats?.estimatedSeconds ?? null,
          valid: check.ok,
          previousId: meta.continuation?.previousId,
          hasNarration: Boolean(check.stats?.words),
          renderState,
          latestVideoUrl: latest?.videoUrl ?? null,
          latestThumbnailUrl: latest?.thumbnailUrl ?? null,
        } satisfies SeriesEpisodeSummary;
      } catch {
        return null;
      }
    }),
  );
  const episodes = rows.filter((r): r is SeriesEpisodeSummary => r !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  // A named sequel links its original in the listing only. Never rename or
  // rewrite the standalone episode, and never override an existing show.
  const byId = new Map(episodes.map((episode) => [episode.id, episode]));
  for (const { previousId, outline, valid } of episodes) {
    if (!previousId || !valid || !outline || outline.number < 2) continue;
    const original = byId.get(previousId);
    if (original?.valid && original.outline && !original.outline.number && !original.show)
      original.outline = { ...outline, number: 1 };
  }
  return episodes;
}

export interface SeriesEpisodeDetail extends SeriesCheck {
  frame?: SeriesAspect;
  continuation?: Continuation;
  planStatus?: string;
  outlinePreview?: ReturnType<typeof outlinePreview>;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  coverUrl: string | null;
  /** The JSON exactly as saved. */
  json: unknown;
  renders: SeriesRenderView[];
  /** Planned from an outline: the Plan tab and plan_series_episode apply. */
  planned: boolean;
}

export async function getSeriesEpisode(
  id: string,
): Promise<SeriesEpisodeDetail> {
  const meta = await readMeta(id);
  const json = JSON.parse(
    await fs.readFile(path.join(dirOf(id), "episode.json"), "utf8"),
  );
  const check = checkSeriesEpisode(json);
  const renders = await Promise.all(
    visibleRenders(meta)
      .reverse()
      .map((r) => renderView(id, r, meta.cover)),
  );
  return {
    id,
    name: meta.name,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    coverUrl: meta.cover ? seriesMediaUrl(id, meta.cover) : null,
    json,
    frame: check.episode?.episode.aspect ?? "16:9",
    continuation: meta.continuation,
    ok: check.ok,
    issues: check.issues,
    warnings: check.warnings,
    stats: check.stats,
    renders,
    ...(check.episode ? { outlinePreview: outlinePreview(check.episode) } : {}),
    planned: existsSync(path.join(dirOf(id), "plan.json")),
    ...(await planStatus(id)),
  };
}

/** Even a work-in-progress episode is shareable. Reject credentials before raw JSON is stored. */
export function rejectEpisodeCredentials(raw: unknown): void {
  if (!raw || typeof raw !== "object") return;
  for (const [k, v] of Object.entries(raw)) {
    if (
      /^(api[-_]?key|access[-_]?token|authorization|client[-_]?secret|cartesia_api_key|elevenlabs_api_key)$/i.test(
        k,
      )
    )
      throw new ProviderError(
        "Keep credentials in local Settings. Remove the credential field from this episode.",
        400,
      );
    rejectEpisodeCredentials(v);
  }
}

/**
 * Save a new episode. Invalid JSON is saved too (so work in progress is never
 * lost), but the response lists its issues and it cannot be rendered.
 */
export function episodeRevision(input: unknown) {
  const canonical = canonicalEpisode(input);
  return createHash("sha256").update(canonical).digest("hex");
}

export function episodeRequestHash(
  requestKey: string,
  active = readClientWork().active,
) {
  return episodeRevision(active ? [active, requestKey] : requestKey);
}

/** Copy only reusable settings from the last successful export. */
export function continuationForEpisode(saved: SeriesEpisodeDetail, aspect: SeriesAspect, seconds?: number): Continuation {
  const previous = saved.renders.find((render) => render.videoUrl) ?? saved.continuation?.exportSettings;
  const targetSeconds = seconds ?? saved.continuation?.targetSeconds;
  const sameFrame = aspect === (saved.frame ?? "16:9");
  const platform = previous?.platform;
  const compatible = platform && (!targetSeconds || targetSeconds <= SERIES_PLATFORM_PRESETS[platform].maxSeconds);
  return {
    previousId: saved.id,
    targetSeconds,
    ...(previous ? {
      exportSettings: {
        quality: previous.quality,
        platform: sameFrame && compatible ? platform ?? null : null,
        aspect: sameFrame && (!platform || compatible) ? previous.aspect : aspect,
      },
    } : {}),
  };
}

export async function createSeriesEpisode(input: {
  continuation?: Continuation;
  episode: unknown;
  name?: string;
  requestKey?: string;
  copyMediaFrom?: string;
}): Promise<SeriesEpisodeDetail> {
  rejectEpisodeCredentials(input.episode);
  const active = readClientWork().active;
  const keyHash = input.requestKey
    ? episodeRequestHash(input.requestKey, active)
    : undefined;
  const creationHash = keyHash
    ? episodeRevision(input.continuation ? [keyHash, input.episode, input.continuation] : [keyHash, input.episode])
    : undefined;
  const id = "ep_" + (keyHash ?? randomBytes(8).toString("hex")).slice(0, 10);
  const dir = dirOf(id);
  await fs.mkdir(ROOT(), { recursive: true });
  const stage = await fs.mkdtemp(path.join(ROOT(), ".create-"));
  try {
    const now = new Date().toISOString();
    const meta: Meta = {
      id,
      name: input.name?.trim() || nameOf(input.episode, "Untitled episode"),
      createdAt: now,
      updatedAt: now,
      cover: null,
      renders: [],
      creationHash,
      continuation: input.continuation,
    };
    await fs.writeFile(
      path.join(stage, "episode.json"),
      JSON.stringify(input.episode, null, 2),
    );
    await fs.writeFile(
      path.join(stage, "meta.json"),
      JSON.stringify(meta, null, 2),
    );
    if (input.copyMediaFrom) {
      const source = path.join(dirOf(input.copyMediaFrom), "media");
      if (existsSync(source))
        await fs.cp(source, path.join(stage, "media"), {
          recursive: true,
          filter: async (file) => {
            const stat = await fs.lstat(file);
            if (!stat.isFile() && !stat.isDirectory())
              throw new ProviderError(
                "Only regular episode media can be copied.",
                400,
              );
            return true;
          },
        });
    }
    let created = false;
    try {
      await fs.rename(stage, dir);
      created = true;
    } catch (error) {
      if (!creationHash || !existsSync(dir)) throw error;
      if ((await readMeta(id)).creationHash !== creationHash)
        throw new ProviderError(
          "This request key already belongs to another episode input.",
          409,
        );
    }
    if (created) linkCreated(active, "episode:" + id);
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
  return getSeriesEpisode(id);
}

export async function updateSeriesEpisode(
  id: string,
  input: { episode?: unknown; name?: string; revision?: string },
): Promise<SeriesEpisodeDetail> {
  const meta = await readMeta(id);
  if (input.episode !== undefined) {
    rejectEpisodeCredentials(input.episode);
    const file = path.join(dirOf(id), "episode.json");
    // SQLite's process lock is released by the OS if an editor exits mid-save.
    const lock = new DatabaseSync(path.join(ROOT(), ".episode-edits.sqlite"), {
      timeout: 5000,
    });
    try {
      lock.exec("BEGIN IMMEDIATE");
      if (
        input.revision &&
        episodeRevision(JSON.parse(readFileSync(file, "utf8"))) !==
          input.revision
      )
        throw new ProviderError(
          "The episode changed. Preview the new diff before applying it.",
          409,
        );
      writeFileSync(file + ".tmp", JSON.stringify(input.episode, null, 2));
      renameSync(file + ".tmp", file);
    } finally {
      lock.close();
    }
  }
  await writeMeta({
    ...meta,
    name: input.name?.trim() || meta.name,
    updatedAt: new Date().toISOString(),
  });
  return getSeriesEpisode(id);
}

export async function deleteSeriesEpisode(id: string): Promise<void> {
  await readMeta(id);
  await fs.rm(dirOf(id), { recursive: true, force: true });
}

/** Set (or clear, with null) the episode's cover image: it replaces the thumbnail card as frame 0. */
export async function setSeriesCover(
  id: string,
  image: { bytes: Buffer; ext: string } | null,
): Promise<SeriesEpisodeDetail> {
  const meta = await readMeta(id);
  const dir = dirOf(id);
  if (meta.cover) await fs.rm(path.join(dir, meta.cover), { force: true });
  let cover: string | null = null;
  if (image) {
    const ext = image.ext.toLowerCase();
    if (!(COVER_TYPES as readonly string[]).includes(ext))
      throw new ProviderError(
        "The cover must be a .jpg, .png or .webp image",
        400,
      );
    if (image.bytes.length > 15 * 1024 * 1024)
      throw new ProviderError("The cover image is larger than 15 MB", 400);
    // A new name each time, so browsers do not show the old cover from cache.
    cover = `cover-${Date.now().toString(36)}${ext}`;
    await fs.writeFile(path.join(dir, cover), image.bytes);
  }
  await writeMeta({ ...meta, cover, updatedAt: new Date().toISOString() });
  return getSeriesEpisode(id);
}

export type SeriesMediaAdded = { url: string } & (
  { src: string; kind: "image" | "video" } | z.infer<typeof cinematicUpload>
);

const MEDIA_MAX = 200 * 1024 * 1024;

/**
 * Import a creator file into this episode. Visuals get unique filenames.
 * Audio is pinned by content hash until the creator applies a reviewed grid.
 */
export async function addSeriesMedia(
  id: string,
  input: ({ bytes: Buffer; name: string } | { assetId: string }) & {
    keepAudio?: boolean;
  },
): Promise<SeriesMediaAdded> {
  const dir = dirOf(id);
  if (!existsSync(dir)) notFound();
  let bytes: Buffer;
  let name: string;
  if ("assetId" in input) {
    const { prisma } = await import("@/library/db");
    const { getAssetStore } = await import("@/library/storage");
    const asset = await prisma.asset.findUnique({
      where: { id: input.assetId },
    });
    if (!asset) throw new ProviderError("No such asset", 404);
    bytes = await getAssetStore().get(asset.path);
    name = asset.name ?? path.basename(asset.path);
    if (!path.extname(name)) name += path.extname(asset.path);
  } else {
    bytes = input.bytes;
    name = input.name;
  }
  const ext = path.extname(name).toLowerCase();
  const audio = await importSeriesTrack(dir, bytes, ext);
  if (audio) return { ...audio, url: seriesMediaUrl(id, audio.src) };
  const kind = MEDIA_VIDEO_EXT.includes(ext)
    ? "video"
    : MEDIA_IMAGE_EXT.includes(ext)
      ? "image"
      : null;
  if (!kind)
    throw new ProviderError(
      "Choose a JPG, PNG, WebP or GIF image, MP4 or WebM clip, or WAV, MP3, FLAC or OGG track.",
      400,
    );
  if (bytes.length > MEDIA_MAX)
    throw new ProviderError("The file is larger than 200 MB", 400);
  const stem =
    path
      .basename(name, path.extname(name))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "media";
  await fs.mkdir(path.join(dir, "media"), { recursive: true });
  // The transcoder writes H.264 in an MP4 container for every supported input.
  const outputExt = kind === "video" ? ".mp4" : ext;
  let file = `${stem}${outputExt}`;
  for (let n = 2; existsSync(path.join(dir, "media", file)); n++)
    file = `${stem}-${n}${outputExt}`;
  const target = path.join(dir, "media", file);
  if (kind === "video") {
    // Frequent keyframes for seeking. Only a promo can opt into retaining audio.
    const raw = `${target}.upload`;
    await fs.writeFile(raw, bytes);
    try {
      await execFileAsync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-y",
          "-protocol_whitelist",
          "file",
          "-f",
          ext === ".webm" ? "matroska" : "mov",
          "-i",
          raw,
          "-map",
          "0:v:0",
          ...(input.keepAudio ? ["-map", "0:a:0?", "-c:a", "aac"] : ["-an"]),
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-preset",
          "veryfast",
          "-crf",
          "20",
          "-g",
          "30",
          "-keyint_min",
          "30",
          "-movflags",
          "+faststart",
          target,
        ],
        { timeout: 300_000 },
      );
    } catch (e) {
      throw new ProviderError(
        `Could not read the clip: ${(e as Error).message.split(/\r?\n/)[0]}`,
        400,
      );
    } finally {
      await fs.rm(raw, { force: true });
    }
  } else await fs.writeFile(target, bytes);
  const src = `media/${file}`;
  return { src, url: seriesMediaUrl(id, src), kind };
}

/** The episode as it renders: the uploaded cover goes on the thumbnail card (added when missing). */
export function withStudioCover(
  episode: SeriesEpisode,
  cover: string | null,
): SeriesEpisode {
  if (!cover) return episode;
  const scenes = [...episode.scenes];
  if (scenes[0]?.format === "thumb")
    scenes[0] = { ...scenes[0], data: { ...scenes[0].data, image: cover } };
  else {
    const ids = new Set(scenes.map((s) => s.id));
    const id = Array.from(
      { length: 100 },
      (_, i) => "s" + String(i).padStart(2, "0"),
    ).find((id) => !ids.has(id));
    if (!id)
      throw new ProviderError(
        "Use a thumbnail scene for the uploaded cover when all 100 scene IDs are in use.",
        400,
      );
    scenes.unshift({
      id,
      slug: "cover",
      format: "thumb",
      data: { image: cover },
      lead: 0,
      tail: 1.6,
      lines: [],
      sfx: [],
    });
  }
  return { ...episode, scenes };
}

/** The same snapshot and local assets used by the queue's readiness gate. */
export async function savedSeriesReadiness(id: string) {
  const dir = dirOf(id);
  const meta = await readMeta(id);
  const check = checkSeriesEpisode(
    JSON.parse(await fs.readFile(path.join(dir, "episode.json"), "utf8")),
  );
  if (!check.ok || !check.episode)
    throw new ProviderError(
      "Fix the saved episode JSON before checking render readiness.",
      400,
    );
  return seriesReadiness(withStudioCover(check.episode, meta.cover), dir);
}

/** Queue a render of the episode as it is saved now. */
export type SeriesRenderAccess = {
  expectedRevision?: string;
  outro?: SeriesOutro;
  approval?: boolean;
  maxSeconds?: number;
  maxRows?: number;
  requestKey?: string;
};
export async function submitSeriesRender(
  id: string,
  quality: z.infer<typeof seriesQualitySchema> = "standard",
  /** Render in this frame instead of the episode's own (a vertical cut). */
  aspectCut?: SeriesAspect,
  /** Render for a platform (M9.4): its frame, caption style and encode. */
  platform?: SeriesPlatform,
  access: SeriesRenderAccess = {},
): Promise<SeriesRenderView> {
  const meta = await readMeta(id);
  const json = JSON.parse(
    await fs.readFile(path.join(dirOf(id), "episode.json"), "utf8"),
  );
  const check = checkSeriesEpisode(json);
  if (!check.ok)
    throw new ProviderError(
      `The episode has ${check.issues.length} issue(s) to fix before it can render: ${check.issues
        .slice(0, 3)
        .map((i) => `${i.path}: ${i.message}`)
        .join("; ")}`,
      400,
    );
  if (
    access.expectedRevision &&
    episodeRevision(json) !== access.expectedRevision
  )
    throw new ProviderError("Render input changed. Review a new copy.", 409);
  const outro = access.outro && outroSchema.parse(access.outro);
  if (platform) {
    const own = check.episode?.episode.aspect ?? "16:9";
    // the length is estimated from the words here, so only a clear overrun is refused
    const estimate = check.stats?.estimatedSeconds;
    const fit = seriesPlatformFit(platform, {
      aspect: own,
      ...(estimate !== undefined
        ? { seconds: estimate / 1.15 + (outro ? OUTRO_SECONDS : 0) }
        : {}),
    });
    if (!fit.ok) throw new ProviderError(fit.notes.join(" "), 400);
    if (aspectCut && aspectCut !== fit.aspect)
      throw new ProviderError(
        `${SERIES_PLATFORM_PRESETS[platform].name} is ${fit.aspect}; leave the frame out or pick ${fit.aspect}.`,
        400,
      );
    aspectCut = fit.cut ? fit.aspect : undefined;
  }
  if (
    access.maxSeconds !== undefined &&
    (await import("@/series/draft")).draftTimeline(
      withSeriesOutro(check.episode!, outro),
    ).total > access.maxSeconds
  )
    throw new ProviderError(
      "This episode exceeds the render duration allowed by the token.",
      403,
    );
  const snapshot = {
    episodeId: id,
    ...(outro ? { outro } : {}),
    quality,
    ...(aspectCut ? { aspect: aspectCut } : {}),
    ...(platform ? { platform } : {}),
    episode: json,
  };
  const idempotencyKey =
    "series-episode:" +
    id +
    ":" +
    (access.requestKey
      ? episodeRevision(access.requestKey)
      : randomBytes(8).toString("hex"));
  const prior = access.requestKey
    ? await getProductionJobByIdempotencyKey(idempotencyKey)
    : null;
  if (
    prior &&
    episodeRevision(JSON.parse(prior.inputSnapshot)) !==
      episodeRevision(snapshot)
  )
    throw new ProviderError(
      "This requestKey belongs to a different render. Use a new key.",
      409,
    );
  const existing = prior && meta.renders.find((r) => r.jobId === prior.id);
  if (
    prior &&
    (existing
      ? isRenderDeleted(id, existing)
      : existsSync(deletionMarker(id, prior.id)))
  )
    throw new ProviderError(
      "This render was deleted. Start a new render with a new requestKey.",
      410,
    );
  if (existing) return renderView(id, existing, meta.cover);
  const busy = await Promise.all(
    meta.renders.map((r) => getProductionJob(r.jobId)),
  );
  if (
    !prior &&
    busy.some(
      (j) => j && ["queued", "running", "awaiting_approval"].includes(j.state),
    )
  )
    throw new ProviderError(
      "This episode is already rendering; wait for it or cancel it first",
      409,
    );
  await requireSeriesReadiness(
    withStudioCover(check.episode!, meta.cover),
    dirOf(id),
  );
  const job =
    prior ??
    (await enqueueProductionJob({
      kind: "series_episode",
      state: access.approval ? "awaiting_approval" : "queued",
      idempotencyKey,
      inputSnapshot: snapshot,
    }));
  if (
    access.requestKey &&
    episodeRevision(JSON.parse(job.inputSnapshot)) !== episodeRevision(snapshot)
  )
    throw new ProviderError("Request key conflict. Use a new key.", 409);
  const aspect = aspectCut ?? check.episode?.episode.aspect;
  const latest = await readMeta(id);
  const queued = latest.renders.find((r) => r.jobId === job.id);
  if (queued) return renderView(id, queued, latest.cover);
  const version = (latest.renders.at(-1)?.version ?? 0) + 1;
  const entry = {
    version,
    ...(outro ? { outro } : {}),
    stem: renderStem(latest.name, version, quality, aspect),
    jobId: job.id,
    quality,
    ...(aspect && aspect !== "16:9" ? { aspect } : {}),
    ...(platform ? { platform } : {}),
    createdAt: new Date().toISOString(),
  };
  await writeMeta({
    ...latest,
    renders: [...latest.renders, entry].slice(-20),
  });
  return renderView(id, entry);
}

/** The episode a render belongs to, found by its jobId alone (M10.2). */
export async function findSeriesRender(
  jobId: string,
): Promise<{ episodeId: string; name: string; render: SeriesRenderView }> {
  let ids: string[] = [];
  try {
    ids = (await fs.readdir(ROOT())).filter((d) => SERIES_EPISODE_ID.test(d));
  } catch {
    /* no episodes */
  }
  for (const id of ids) {
    const meta = await readMeta(id).catch(() => null);
    const entry = meta?.renders.find((r) => r.jobId === jobId);
    if (meta && entry && !isRenderDeleted(id, entry))
      return {
        episodeId: id,
        name: meta.name,
        render: await renderView(id, entry, meta.cover),
      };
  }
  throw new ProviderError("Render not found", 404);
}

export async function getSeriesRender(
  id: string,
  jobId: string,
): Promise<SeriesRenderView> {
  const meta = await readMeta(id);
  const entry = meta.renders.find((r) => r.jobId === jobId);
  if (!entry || isRenderDeleted(id, entry))
    throw new ProviderError("Render not found", 404);
  return renderView(id, entry, meta.cover);
}

export async function seriesRenderFilePath(id: string, jobId: string) {
  const render = await getSeriesRender(id, jobId);
  if (!render.videoUrl)
    throw new ProviderError("The finished MP4 is unavailable", 404);
  return path.join(
    dirOf(id),
    path.relative(seriesMediaUrl(id, ""), render.videoUrl),
  );
}

/** Resolve bookmarked media URLs issued before renders shared an episode folder. */
export async function legacySeriesMediaKey(parts: string[]) {
  const [series, id, renders, ...tail] = parts;
  if (
    series !== "series" ||
    !id ||
    !SERIES_EPISODE_ID.test(id) ||
    renders !== "renders" ||
    (tail.length !== 1 && tail.length !== 2)
  )
    return null;
  const jobId = tail[0]!.split(".")[0]!;
  const entry = (await readMeta(id)).renders.find((r) => r.jobId === jobId);
  if (!entry || isRenderDeleted(id, entry)) return null;
  const oldStem = tail.length === 1 ? jobId : entry.stem!;
  const name = tail.at(-1)!;
  if (!name.startsWith(oldStem + ".")) return null;
  const suffix = name.slice(oldStem.length);
  if (
    suffix !== ".mp4" &&
    !artifactSuffixes().includes(suffix) &&
    !isTrailerSuffix(suffix)
  )
    return null;
  const base = deliveryBase(id, entry);
  const file =
    suffix === ".mp4" && !existsSync(base + suffix) && entry.platform
      ? base + "." + entry.platform + ".mp4"
      : base + suffix;
  return path.posix.join("series", id, "renders", path.basename(file));
}

/** Collect old and new versions in the directory opened by the player's file button. */
export async function episodeRendersFolder(id: string, jobId: string) {
  await seriesRenderFilePath(id, jobId);
  const meta = await readMeta(id);
  const folder = path.join(dirOf(id), "renders");
  const names = await fs.readdir(folder);
  for (const entry of visibleRenders(meta)) {
    if (
      names.some(
        (name) => name === entry.jobId || name.startsWith(entry.jobId + "."),
      )
    )
      await renderView(id, entry, meta.cover, true);
  }
  return folder;
}

export function seriesArtifactBase(
  video: string,
  platform: SeriesPlatform | null,
) {
  const suffix = "." + platform + ".mp4";
  return platform && video.endsWith(suffix)
    ? video.slice(0, -suffix.length)
    : video.slice(0, -4);
}

function platformSuffixes(platform: SeriesPlatform) {
  return [
    `.${platform}.mp4`,
    ...SERIES_PLATFORM_PRESETS[platform].thumbs.map(
      (t) => `.${platform}.${t.name}.jpg`,
    ),
  ];
}

export async function deleteSeriesRender(id: string, jobId: string) {
  const meta = await readMeta(id);
  const entry = meta.renders.find((r) => r.jobId === jobId);
  if (!entry) throw new ProviderError("Render not found", 404);
  const marker = deletionMarker(id, jobId);
  if (isRenderDeleted(id, entry)) return;
  if ((await getProductionJob(jobId))?.state !== "succeeded")
    throw new ProviderError("Only a finished render can be deleted", 409);

  const base = deliveryBase(id, entry);
  const prefixes = [base, ...legacyBases(id, entry)];
  const primary = entry.platform ? "." + entry.platform + ".mp4" : ".mp4";
  await fs.writeFile(marker, "", { flag: "a" });
  for (const prefix of prefixes) {
    const dir = path.dirname(prefix);
    const stem = path.basename(prefix);
    const names = await fs.readdir(dir).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== "ENOENT") throw err;
      return [];
    });
    const suffixes = artifactSuffixes();
    for (const name of names) {
      const suffix = name.slice(stem.length);
      if (
        name.startsWith(stem) &&
        suffix !== primary &&
        (suffixes.includes(suffix) || isTrailerSuffix(suffix))
      )
        await fs.rm(path.join(dir, name), { force: true });
    }
  }
  // Remove playable files last so a partially failed deletion can be retried.
  for (const prefix of prefixes) {
    await fs.rm(prefix + ".mp4", { force: true });
    if (entry.platform) await fs.rm(prefix + primary, { force: true });
  }
}

/**
 * Encode a finished render for a platform (M9.4): the video at its frame and
 * bitrate, and its thumbnails. The render must be in the platform's frame (a
 * cut, rendered with `platform` or `aspect`), within its length, and a draft,
 * standard or high render.
 */
export async function exportSeriesRender(
  id: string,
  jobId: string,
  platform: SeriesPlatform,
): Promise<{ render: SeriesRenderView; export: SeriesPlatformExportView }> {
  const render = await getSeriesRender(id, jobId);
  const p = SERIES_PLATFORM_PRESETS[platform];
  if (render.state !== "succeeded" || !render.videoUrl)
    throw new ProviderError("The render is not finished", 409);
  if (["check", "preview"].includes(render.quality))
    throw new ProviderError(
      `A ${render.quality} render is too small to publish; render at draft, standard or high.`,
      400,
    );
  if (render.aspect !== p.aspect)
    throw new ProviderError(
      `${p.name} is ${p.aspect} and this render is ${render.aspect}: render it for ${p.name} (or as a ${p.aspect} cut) first.`,
      400,
    );
  if (render.durationSeconds && render.durationSeconds > p.maxSeconds)
    throw new ProviderError(
      seriesPlatformFit(platform, {
        aspect: render.aspect,
        seconds: render.durationSeconds,
      }).notes.join(" "),
      400,
    );
  const video = await seriesRenderFilePath(id, jobId);
  if (!existsSync(video)) throw new ProviderError("The video is missing", 404);
  const existing = render.exports.find(
    (e) => e.platform === platform && e.videoUrl === render.videoUrl,
  );
  if (existing) return { render, export: existing };
  const base = seriesArtifactBase(video, render.platform);
  const marker = deletionMarker(id, jobId);
  if (existsSync(marker))
    throw new ProviderError("Render deletion in progress", 409);
  try {
    await writePlatformExport({
      video,
      outputBase: base,
      platform,
      thumbAt: render.thumbAt,
    });
  } finally {
    if (existsSync(marker)) {
      await Promise.all(
        platformSuffixes(platform).map((suffix) =>
          fs.rm(base + suffix, { force: true }),
        ),
      );
    }
  }
  const next = await getSeriesRender(id, jobId);
  const made = next.exports.find((e) => e.platform === platform);
  if (!made) throw new ProviderError("The export was not written", 500);
  return { render: next, export: made };
}

/** The worker side of a series render: voice, score, build, export, thumbnail and contact sheet. */
export async function executeSeriesEpisodeJob(
  job: ClaimedProductionJob,
  context: ProductionJobExecution,
): Promise<void> {
  const input = seriesEpisodeJobInputSchema.parse(job.inputSnapshot);
  const dir = dirOf(input.episodeId);
  const meta = await readMeta(input.episodeId);
  const check = checkSeriesEpisode(input.episode);
  if (!check.ok || !check.episode)
    throw new Error(
      `The episode is not valid: ${check.issues.map((i) => i.message).join("; ")}`,
    );
  const authoredEpisode = withSeriesOutro(
    input.platform
      ? withPlatformCaptions(check.episode, input.platform)
      : check.episode,
    input.outro,
  );
  const cover =
    meta.cover && existsSync(path.join(dir, meta.cover)) ? meta.cover : null;
  const writer = createProgressWriter<
    SeriesRenderProgress & {
      stageStartedAt: number;
      renderSeconds?: number;
      runStartedAt: number;
      afterCaptureSeconds?: number;
    }
  >((p) =>
    upsertProductionJobStep(job.id, "render_export", {
      state: "running",
      progress:
        (STAGE_SPAN[p.stage][0] + STAGE_SPAN[p.stage][1] * p.progress) / 100,
      detail: p,
      leaseOwner: job.leaseOwner,
    }),
  );
  let stage = "";
  let stageStartedAt = Date.now();
  const runStartedAt = Date.now();
  let renderSeconds: number | undefined;
  let afterCaptureSeconds: number | undefined;
  const projectDir = path.join(dir, "work", job.id);
  const published: string[] = [];
  const staging = path.join(projectDir, "delivery");
  const base = path.join(staging, "episode");
  const out = base + ".mp4";
  const uploadedThumb = cover
    ? base + ".thumbnail" + path.extname(cover)
    : undefined;
  try {
    await fs.mkdir(staging, { recursive: true });
    if (cover && uploadedThumb)
      await fs.copyFile(path.join(dir, cover), uploadedThumb);
    // A manual retry after a capture failure should start in recovery mode.
    let singleWorker = false;
    for (const previous of visibleRenders(meta).reverse()) {
      if (previous.jobId === job.id) continue;
      const lastJob = await getProductionJob(previous.jobId);
      if (!lastJob || lastJob.state === "canceled") continue;
      singleWorker =
        lastJob.state === "failed" && isScreenshotFailure(lastJob.error);
      break;
    }
    const done = await renderSeriesEpisode({
      singleWorker,
      platform: input.platform,
      episode: withStudioCover(
        authoredEpisode,
        uploadedThumb ? path.relative(dir, uploadedThumb) : null,
      ),
      episodeDir: dir,
      uploadedThumbnail: uploadedThumb,
      projectDir,
      out,
      quality: input.quality,
      ...(input.aspect ? { aspect: input.aspect } : {}),
      signal: context.signal,
      onProgress: (p) => {
        context.signal.throwIfAborted();
        const changed = p.stage !== stage;
        if (changed) {
          if (stage === "render")
            renderSeconds = (Date.now() - stageStartedAt) / 1000;
          stageStartedAt = Date.now();
        }
        stage = p.stage;
        if (p.totalFrames)
          afterCaptureSeconds = seriesAfterCaptureSeconds(
            p.totalFrames,
            input.quality,
            p.streaming,
          );
        writer.push(
          {
            ...p,
            stageStartedAt,
            renderSeconds,
            runStartedAt,
            afterCaptureSeconds,
          },
          changed,
        );
      },
    });
    // the thumbnail card, or the first scene once its words are up
    const first = done.timeline.scenes[0];
    const thumbAt = done.thumbnail
      ? 0
      : Math.round((first ? first.start + first.dur * 0.6 : 1) * 100) / 100;
    let video = done.video;
    if (input.platform) {
      if (["check", "preview"].includes(input.quality)) {
        video = base + "." + input.platform + ".mp4";
        await fs.rename(done.video, video);
      } else {
        if (
          done.timeline.total >
          SERIES_PLATFORM_PRESETS[input.platform].maxSeconds
        )
          throw new ProviderError(
            "The finished video exceeds the selected platform’s duration limit.",
            400,
          );
        video = (
          await writePlatformExport({
            video: done.video,
            checkStreamedVideo: true,
            platform: input.platform,
            thumbAt,
          })
        ).video;
        await fs.unlink(done.video);
      }
    }
    const slotCredits = path.join(
      projectDir,
      "assets",
      "media",
      "credits.json",
    );
    const authored = z
      .object({
        authoring: z
          .object({ source: z.unknown(), community: communityPin.optional() })
          .optional(),
      })
      .parse(input.episode);
    const normalized = {
      ...authoredEpisode,
      episode: {
        ...authoredEpisode.episode,
        aspect: input.aspect ?? authoredEpisode.episode.aspect ?? "16:9",
      },
    };
    const variation = z
      .object({
        authoring: z.object({
          variation: z.object({
            id: z.string().regex(SERIES_EPISODE_ID),
            revision: z.string().regex(/^[a-f0-9]{64}$/),
            variant: z.string().regex(/^[a-f0-9]{64}$/),
          }),
        }),
      })
      .safeParse(input.episode);
    const outputDigest = variation.success
      ? createHash("sha256")
          .update(await fs.readFile(video))
          .digest("hex")
      : undefined;
    // Persist real speech timing before disposing of the render project.
    await fs.writeFile(
      out.replace(/\.mp4$/i, ".remix.json"),
      JSON.stringify({
        input: authored.authoring?.source ?? check.episode,
        episode: normalized,
        community: authored.authoring?.community,
        ...(variation.success
          ? {
              variation: variation.data.authoring.variation,
              variant: variation.data.authoring.variation.variant,
              outputDigest,
            }
          : {}),
        timeline: done.timeline,
        quality: input.quality,
        platform: input.platform ?? null,
        cover: Boolean(cover),
        credits: existsSync(slotCredits)
          ? JSON.parse(await fs.readFile(slotCredits, "utf8"))
          : [],
      }),
    );
    await writer.flush();
    await writer.stop();
    const entry = (await readMeta(input.episodeId)).renders.find(
      (r) => r.jobId === job.id,
    );
    if (!entry)
      throw new Error("The queued render no longer belongs to this episode.");
    const target = deliveryBase(input.episodeId, entry);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const delivered = (f: string) => target + f.slice(base.length);
    const rel = (f?: string) =>
      f ? path.relative(dir, delivered(f)) : undefined;
    for (const name of await fs.readdir(staging)) {
      const file = path.join(staging, name);
      const destination = delivered(file);
      await fs.rename(file, destination);
      published.push(destination);
    }
    if (variation.success && input.quality === "check") {
      const folder = path.join(
        dir,
        "variations",
        variation.data.authoring.variation.variant,
      );
      await fs.mkdir(folder, { recursive: true });
      const alias = path.join(folder, "check.mp4");
      try {
        await fs.link(delivered(video), alias);
        published.push(alias);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      }
    }
    await upsertProductionJobStep(job.id, "render_export", {
      state: "succeeded",
      progress: 1,
      detail: {
        stage: "finish",
        progress: 1,
        video: rel(video),
        thumbnail: rel(done.thumbnail),
        contactSheet: rel(done.contactSheet),
        seconds: Math.round(done.seconds),
        durationSeconds: Math.round(done.timeline.total * 10) / 10,
        thumbAt,
      },
      leaseOwner: job.leaseOwner,
    });
  } catch (error) {
    await Promise.all(published.map((file) => fs.rm(file, { force: true })));
    throw error;
  } finally {
    // The finished video keeps its own copy of everything; the build folder can go.
    await fs.rm(projectDir, { recursive: true, force: true }).catch(() => {});
    // ...and the work folder itself once no other build is in it.
    await fs.rmdir(path.dirname(projectDir)).catch(() => {});
    await writer.stop();
  }
}

const EXAMPLES_DIR = () => path.join(process.cwd(), "examples", "series");

export interface SeriesExample {
  outlinePreview?: ReturnType<typeof outlinePreview>;
  id: string;
  name: string;
  scenes: number;
}

/** The episode examples that ship with the studio (examples/series), to start from. */
export async function listSeriesExamples(): Promise<SeriesExample[]> {
  let files: string[] = [];
  try {
    files = (await fs.readdir(EXAMPLES_DIR())).filter((f) =>
      f.endsWith(".json"),
    );
  } catch {
    return [];
  }
  const rows = await Promise.all(
    files.map(async (f) => {
      try {
        const json = JSON.parse(
          await fs.readFile(path.join(EXAMPLES_DIR(), f), "utf8"),
        );
        if (json?.kind !== "series-episode") return null;
        const sample = /^glimpse-s\d+e\d+\.json$/.test(f) ? episodeSchema.safeParse(json).data : undefined;
        return {
          id: f.replace(/\.json$/, ""),
          ...(sample ? { outlinePreview: outlinePreview(sample) } : {}),
          name: nameOf(json, f),
          scenes: Array.isArray(json.scenes) ? json.scenes.length : 0,
        };
      } catch {
        return null;
      }
    }),
  );
  return rows
    .filter((r): r is SeriesExample => r !== null)
    .sort((a, b) => a.id.localeCompare(b.id));
}

export async function readSeriesExample(id: string): Promise<unknown> {
  const examples = await listSeriesExamples();
  if (!examples.some((e) => e.id === id))
    throw new ProviderError(`No series example called "${id}"`, 404);
  return JSON.parse(
    await fs.readFile(path.join(EXAMPLES_DIR(), `${id}.json`), "utf8"),
  );
}
