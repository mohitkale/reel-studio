import { execFile } from "node:child_process";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";

import { timelineSchema } from "@/series/schema";
import { pickTrailerScenes } from "@/series/trailer-scenes";
import { SERIES_ASPECTS } from "@/series/aspect";
import { ProviderError } from "@/providers/voice/types";
import {
  seriesEpisodeDir,
  seriesArtifactBase,
  getSeriesRender,
  seriesMediaUrl,
  seriesRenderFilePath,
} from "./series-episodes";

const run = promisify(execFile);
export const trailerOptions = z.object({
  mode: z.enum(["scenes", "range"]).optional(),
  start: z.number().nonnegative().multipleOf(0.001).optional(),
  duration: z.number().positive().multipleOf(0.001),
  aspect: z.enum(SERIES_ASPECTS),
});

const probeSchema = z.object({
  streams: z
    .array(
      z.object({ width: z.number().positive(), height: z.number().positive() }),
    )
    .nonempty(),
  format: z.object({ duration: z.coerce.number().positive() }),
});

const snapshotSchema = z.object({
  timeline: timelineSchema,
  episode: z.object({
    scenes: z.array(z.object({ id: z.string(), format: z.string() })),
  }),
});

async function sceneSelection(base: string, target: number, seconds: number) {
  const message =
    "This render has no usable scene timings. Choose Exact time range to clip it.";
  let data;
  try {
    data = snapshotSchema.parse(
      JSON.parse(await fs.readFile(base + ".remix.json", "utf8")),
    );
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      error instanceof z.ZodError ||
      (error as NodeJS.ErrnoException).code === "ENOENT"
    )
      throw new ProviderError(message, 409);
    throw error;
  }
  const formats = new Map(data.episode.scenes.map((s) => [s.id, s.format]));
  const scenes = data.timeline.scenes;
  // The render can have a fraction of a frame of extra container padding.
  if (
    !scenes.length ||
    scenes.length > 100 ||
    scenes.some(
      (s, i) =>
        s.start + s.dur > seconds + 0.1 ||
        (i > 0 && s.start < scenes[i - 1]!.start + scenes[i - 1]!.dur - 0.003),
    )
  )
    throw new ProviderError(message, 409);
  return pickTrailerScenes(
    scenes.map((s) => ({
      id: s.id,
      start: s.start,
      dur: s.dur,
      format: formats.get(s.id) ?? (s.slug === "cover" ? "thumb" : undefined),
    })),
    target,
  );
}

/** Clip a finished MP4, keeping every pixel of the original composition in frame. */
export async function createSeriesTrailer(
  id: string,
  jobId: string,
  options: z.infer<typeof trailerOptions>,
  signal?: AbortSignal,
) {
  const source = await seriesRenderFilePath(id, jobId);
  const { start = 0, duration, aspect, mode } = trailerOptions.parse(options);
  // Carry forward the original API contract for callers supplying a start time.
  const automatic = mode ? mode === "scenes" : options.start === undefined;
  const { stdout } = await run(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height:format=duration",
      "-of",
      "json",
      source,
    ],
    { signal, timeout: 30_000 },
  );
  const probe = probeSchema.parse(JSON.parse(stdout));
  // The player and historical render records round the duration to tenths.
  if (
    !automatic &&
    (start >= probe.format.duration ||
      start + duration > probe.format.duration + 0.1)
  )
    throw new ProviderError(
      "Choose a clip within the finished video's duration.",
      400,
    );

  const { width, height } = probe.streams[0]!;
  const [w, h] =
    aspect === "16:9" ? [16, 9] : aspect === "9:16" ? [9, 16] : [1, 1];
  const unit = Math.max(
    2,
    2 * Math.round(Math.max(width, height) / Math.max(w, h) / 2),
  );
  const fit =
    width * h === height * w
      ? []
      : [
          "-vf",
          `scale=${w * unit}:${h * unit}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${w * unit}:${h * unit}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
        ];
  const scenes = automatic
    ? await sceneSelection(
        seriesArtifactBase(source, (await getSeriesRender(id, jobId)).platform),
        duration,
        probe.format.duration,
      )
    : null;
  const ranges: { start: number; dur: number }[] = [];
  for (const s of scenes ?? [{ start, dur: duration }]) {
    const prev = ranges.at(-1);
    if (prev && Math.abs(s.start - (prev.start + prev.dur)) < 0.003)
      prev.dur = s.start + s.dur - prev.start;
    else ranges.push({ start: s.start, dur: s.dur });
  }
  const length = ranges.reduce((n, r) => n + r.dur, 0);
  const label = automatic ? `scenes-${duration}s` : `${start}s-${duration}s`;
  const clip = source.slice(0, -4) + `.trailer-${label}-${w}x${h}.mp4`;
  const marker = path.join(seriesEpisodeDir(id), "renders", jobId + ".deleted");
  if (existsSync(marker))
    throw new ProviderError("Render deletion in progress", 409);
  if (!existsSync(clip)) {
    const folder = await fs.mkdtemp(path.join(path.dirname(source), ".clip-"));
    const temp = path.join(folder, "trailer.mp4");
    const encode = (args: string[]) =>
      run("ffmpeg", ["-nostdin", "-v", "error", ...args], {
        signal,
        timeout: 30 * 60_000,
      });
    try {
      const parts: string[] = [];
      for (const range of ranges) {
        const part = `part-${parts.length}.mkv`;
        await encode([
          "-ss",
          String(range.start),
          "-i",
          source,
          "-t",
          String(range.dur),
          "-map",
          "0:v:0",
          "-map",
          "0:a:0?",
          ...fit,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "18",
          "-pix_fmt",
          "yuv420p",
          ...(ranges.length === 1
            ? ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", temp]
            : ["-c:a", "flac", path.join(folder, part)]),
        ]);
        parts.push(part);
      }
      if (parts.length > 1) {
        // Each seek decodes only the chosen scene. Copy the encoded pictures
        // and encode the joined audio once, without inserting AAC priming gaps.
        const list = path.join(folder, "parts.txt");
        await fs.writeFile(
          list,
          parts.map((p) => "file " + p).join("\n") + "\n",
        );
        await encode([
          "-f",
          "concat",
          "-safe",
          "1",
          "-i",
          list,
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-movflags",
          "+faststart",
          temp,
        ]);
      }
      await fs.rename(temp, clip);
      if (existsSync(marker)) {
        await fs.rm(clip, { force: true });
        throw new ProviderError("The source render was deleted", 409);
      }
    } finally {
      await fs.rm(folder, { recursive: true, force: true });
    }
  }
  return {
    url: seriesMediaUrl(id, path.relative(seriesEpisodeDir(id), clip)),
    ...(scenes
      ? {
          sceneIds: scenes.map((s) => s.id),
          duration: Number(length.toFixed(3)),
        }
      : {}),
  };
}
