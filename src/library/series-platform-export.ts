/**
 * Encode a finished series render for a platform (M9.4): the video at the
 * platform's frame and bitrate, and its thumbnails, next to the render as
 * `<render>.<platform>.mp4` and `<render>.<platform>.<thumb>.jpg`.
 */
import { execFile } from "node:child_process";
import { copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { promisify } from "node:util";
import { z } from "zod";

import { platformHandler } from "@/series/platform-video";
import {
  platformEncodeArgs,
  platformThumbArgs,
  SERIES_PLATFORM_PRESETS,
  type SeriesPlatform,
} from "@/series/platforms";

const run = promisify(execFile);

/** Only accept a verified delivery file from the current render. A disk
 * fallback or an unsupported encoder still gets the normal platform pass. */
export async function matchesStreamedPlatform(
  video: string,
  platform: SeriesPlatform,
) {
  const p = SERIES_PLATFORM_PRESETS[platform];
  try {
    const { stdout } = await run(
      "ffprobe",
      ["-v", "error", "-show_streams", "-of", "json", video],
      { timeout: 15_000 },
    );
    return z
      .object({
        streams: z.tuple([
          z.object({
            codec_name: z.literal("h264"),
            profile: z.literal("High"),
            width: z.literal(p.w),
            height: z.literal(p.h),
            pix_fmt: z.literal("yuv420p"),
            r_frame_rate: z.literal("30/1"),
            start_time: z.literal("0.000000"),
            tags: z.object({
              handler_name: z.literal(platformHandler(p.videoKbps)),
            }),
          }),
          z.object({
            codec_name: z.literal("aac"),
            sample_rate: z.literal("48000"),
            channels: z.literal(2),
          }),
        ]),
      })
      .safeParse(JSON.parse(stdout)).success;
  } catch {
    return false;
  }
}

/** Always use the render's immutable cover, including an uploaded custom image. */
export function renderCover(base: string) {
  return [".jpg", ".jpeg", ".png", ".webp"]
    .map((ext) => base + ".thumbnail" + ext)
    .find((file) => existsSync(file));
}

export async function writeCoverCrop(
  source: string | Buffer,
  size: { w: number; h: number },
  file: string,
  fit: "cover" | "contain" = "cover",
) {
  const sharp = (await import("sharp")).default;
  await sharp(source).rotate().resize(size.w, size.h, { fit })
    .jpeg({ quality: 92 }).toFile(file);
}

export interface PlatformExportFiles {
  video: string;
  thumbs: Array<{ name: string; label: string; file: string }>;
}

export async function writePlatformExport(input: {
  video: string;
  outputBase?: string;
  platform: SeriesPlatform;
  checkStreamedVideo?: boolean;
  /** Where the thumbnails' frame is (0: the thumbnail card). */
  thumbAt: number;
}): Promise<PlatformExportFiles> {
  const base = input.outputBase ?? input.video.replace(/\.mp4$/i, "");
  const video = `${base}.${input.platform}.mp4`;
  if (
    input.checkStreamedVideo &&
    (await matchesStreamedPlatform(input.video, input.platform))
  )
    await copyFile(input.video, video);
  else
    await run(
      "ffmpeg",
      platformEncodeArgs(input.platform, input.video, video),
      {
        timeout: 30 * 60_000,
      },
    );
  const thumbs = [];
  const cover = renderCover(base);
  for (const t of SERIES_PLATFORM_PRESETS[input.platform].thumbs) {
    const file = `${base}.${input.platform}.${t.name}.jpg`;
    if (cover) await writeCoverCrop(cover, t, file);
    else await run("ffmpeg", platformThumbArgs(t, video, file, input.thumbAt), {
      timeout: 120_000,
    });
    thumbs.push({ name: t.name, label: t.label, file });
  }
  return { video, thumbs };
}
