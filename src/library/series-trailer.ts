import { execFile } from "node:child_process";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";

import { OUTRO_SECONDS, outroSchema, outroSvg } from "@/series/outro";
import { seriesBrandSchema, timelineSchema } from "@/series/schema";
import { pickTrailerScenes } from "@/series/trailer-scenes";
import { SERIES_ASPECTS } from "@/series/aspect";
import { ProviderError } from "@/providers/voice/types";
import {
  episodeRevision,
  seriesEpisodeDir,
  seriesArtifactBase,
  getSeriesRender,
  seriesMediaUrl,
  seriesRenderFilePath,
} from "./series-episodes";

const run = promisify(execFile);
const precapSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="208" viewBox="0 0 220 52">
  <rect x="1" y="1" width="218" height="50" rx="25" fill="#090c16" fill-opacity=".94" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>
  <circle cx="28" cy="26" r="9" fill="#ff5c76"/>
  <text x="127" y="36" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="28" letter-spacing="2" fill="white">PRECAP</text>
</svg>`;
// FLAC stores s32 as 24-bit audio. Keep silent cards and AAC-derived scenes
// identical so the concat decoder can read every part with the first header.
const trailerSampleFormat = "s32";
export const trailerOptions = z.object({
  outro: outroSchema.optional(),
  mode: z.enum(["scenes", "range"]).optional(),
  start: z.number().nonnegative().multipleOf(0.001).optional(),
  duration: z.number().positive().multipleOf(0.001),
  aspect: z.enum(SERIES_ASPECTS),
});

const probeSchema = z.object({
  streams: z.array(
    z.object({
      codec_type: z.string(),
      width: z.number().positive().optional(),
      height: z.number().positive().optional(),
      r_frame_rate: z.string().optional(),
    }),
  ),
  format: z.object({ duration: z.coerce.number().positive() }),
});

const snapshotSchema = z.object({
  timeline: timelineSchema,
  episode: z.object({
    brand: seriesBrandSchema.optional(),
    scenes: z.array(z.object({ id: z.string(), format: z.string() })),
  }),
});

async function snapshot(base: string) {
  try {
    return snapshotSchema.parse(
      JSON.parse(await fs.readFile(base + ".remix.json", "utf8")),
    );
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      error instanceof z.ZodError ||
      (error as NodeJS.ErrnoException).code === "ENOENT"
    )
      return null;
    throw error;
  }
}

function sceneSelection(
  data: z.infer<typeof snapshotSchema> | null,
  target: number,
  seconds: number,
) {
  const message =
    "This render has no usable scene timings. Choose Exact time range to clip it.";
  if (!data) throw new ProviderError(message, 409);
  const formats = new Map(data.episode.scenes.map((s) => [s.id, s.format]));
  // A trailer opts into its own outro independently of the full export.
  const scenes = data.timeline.scenes.filter(
    (s) => s.slug !== "subscribe-outro",
  );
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
      slug: s.slug,
      text: s.lines.map((line) => line.text).join(" "),
      start: s.start,
      dur: s.dur,
      format: formats.get(s.id) ?? (s.slug === "cover" ? "thumb" : undefined),
    })),
    target,
  );
}

/** Keep a cut starting on the opening card intact. Never duplicate that card. */
export function trailerOpening(
  start: number,
  firstDuration: number | undefined,
  opensOnThumb: boolean,
) {
  if (start === 0 || (opensOnThumb && firstDuration && start < firstDuration))
    return 0;
  return 1.6;
}

/** Clip a finished MP4, keeping every pixel of the original composition in frame. */
export async function createSeriesTrailer(
  id: string,
  jobId: string,
  options: z.infer<typeof trailerOptions>,
  signal?: AbortSignal,
) {
  const source = await seriesRenderFilePath(id, jobId);
  const {
    start = 0,
    duration,
    aspect,
    mode,
    outro,
  } = trailerOptions.parse(options);
  // Carry forward the original API contract for callers supplying a start time.
  const automatic = mode ? mode === "scenes" : options.start === undefined;
  const { stdout } = await run(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,width,height,r_frame_rate:format=duration",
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

  const video = probe.streams.find((s) => s.codec_type === "video");
  if (!video?.width || !video.height)
    throw new ProviderError("No video stream in this render.", 409);
  const { width, height } = video;
  const audio = probe.streams.some((s) => s.codec_type === "audio");
  const fps =
    video.r_frame_rate && /^[1-9]\d*\/[1-9]\d*$/.test(video.r_frame_rate)
      ? video.r_frame_rate
      : "30";
  const [w, h] =
    aspect === "16:9" ? [16, 9] : aspect === "9:16" ? [9, 16] : [1, 1];
  const unit = Math.max(
    2,
    2 * Math.round(Math.max(width, height) / Math.max(w, h) / 2),
  );
  const [outW, outH] =
    width * h === height * w ? [width, height] : [w * unit, h * unit];
  const fit = `scale=${outW}:${outH}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${outW}:${outH}:(ow-iw)/2:(oh-ih)/2,setsar=1`;
  const render = await getSeriesRender(id, jobId);
  const base = seriesArtifactBase(source, render.platform);
  const data = await snapshot(base);
  const scenes = automatic
    ? sceneSelection(data, duration, probe.format.duration)
    : null;
  const ranges: { start: number; dur: number }[] = [];
  for (const s of scenes ?? [{ start, dur: duration }]) {
    const prev = ranges.at(-1);
    if (prev && Math.abs(s.start - (prev.start + prev.dur)) < 0.003)
      prev.dur = s.start + s.dur - prev.start;
    else ranges.push({ start: s.start, dur: s.dur });
  }
  const first = ranges[0]!;
  const thumb = trailerOpening(
    first.start,
    data?.timeline.scenes[0]?.dur,
    render.thumbAt === 0,
  );
  const brand = outro
    ? data
      ? data.episode.brand
      : seriesBrandSchema
          .optional()
          .parse(
            JSON.parse(
              await fs.readFile(
                path.join(seriesEpisodeDir(id), "episode.json"),
                "utf8",
              ),
            ).brand,
          )
    : undefined;
  const length =
    ranges.reduce((n, r) => n + r.dur, 0) + thumb + (outro ? OUTRO_SECONDS : 0);
  const label = automatic ? `scenes-${duration}s` : `${start}s-${duration}s`;
  const variant =
    "-" +
    episodeRevision({
      precap: 1,
      scenes: scenes?.map((s) => s.id),
      thumb,
      outro,
      brand,
      audio: trailerSampleFormat,
    }).slice(0, 12);
  const clip =
    source.slice(0, -4) + `.trailer-${label}-${w}x${h}${variant}.mp4`;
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
      const sharp = (await import("sharp")).default;
      const badge = path.join(folder, "precap.png");
      const badgeWidth =
        2 * Math.round((outW * (aspect === "16:9" ? 0.115 : 0.2)) / 2);
      await sharp(Buffer.from(precapSvg))
        .resize(badgeWidth)
        .png()
        .toFile(badge);
      const parts: string[] = [];
      let elapsed = 0;
      const multiple = ranges.length > 1 || !!thumb || !!outro;
      // Give still cards and clips identical frame sizes, pixel formats and audio layouts.
      const append = async (
        inputs: string[],
        seconds: number,
        still = false,
      ) => {
        const part = `part-${parts.length}.mkv`;
        const videoIndex = still && audio ? 1 : 0;
        // Use the output clock so that a cut never restarts the pulse.
        const opacity = `0.84+0.16*cos(PI*(T+${elapsed.toFixed(3)}))`;
        const filter = [
          `[${videoIndex}:v:0]${fit}[base]`,
          `[${videoIndex + 1}:v:0]format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(${opacity})'[mark]`,
          `[base][mark]overlay=x=W-w-W*0.03:y=H-h-H*${aspect === "9:16" ? 0.12 : aspect === "1:1" ? 0.012 : 0.025}:shortest=1[video]`,
        ].join(";");
        await encode([
          ...inputs,
          "-loop",
          "1",
          "-framerate",
          fps,
          "-i",
          badge,
          "-t",
          String(seconds),
          "-map",
          "[video]",
          ...(audio ? ["-map", "0:a:0"] : []),
          "-filter_complex",
          filter,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "18",
          "-pix_fmt",
          "yuv420p",
          ...(multiple
            ? [
                ...(audio
                  ? [
                      "-ar",
                      "48000",
                      "-ac",
                      "2",
                      "-c:a",
                      "flac",
                      "-sample_fmt",
                      trailerSampleFormat,
                    ]
                  : []),
                path.join(folder, part),
              ]
            : ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", temp]),
        ]);
        elapsed += seconds;
        parts.push(part);
      };
      const card = (file: string, seconds: number) =>
        append(
          [
            ...(audio
              ? ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
              : []),
            "-loop",
            "1",
            "-framerate",
            fps,
            "-i",
            file,
          ],
          seconds,
          true,
        );
      if (thumb) {
        const file = path.join(folder, "opening.png");
        const image =
          render.thumbnailUrl &&
          path.join(path.dirname(source), path.basename(render.thumbnailUrl));
        // Use the version's saved image, including covers attached to legacy videos.
        const at = render.thumbAt < probe.format.duration ? render.thumbAt : 0;
        const input =
          image && existsSync(image)
            ? ["-i", image]
            : ["-ss", String(at), "-i", source];
        await encode([...input, "-frames:v", "1", file]);
        await card(file, thumb);
      }
      for (const range of ranges)
        await append(["-ss", String(range.start), "-i", source], range.dur);
      if (outro) {
        const file = path.join(folder, "outro.png");

        await sharp(Buffer.from(outroSvg(outro, aspect, brand)))
          .png()
          .toFile(file);
        await card(file, OUTRO_SECONDS);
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
          "-xerror",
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
