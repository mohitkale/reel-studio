/**
 * Encode a finished series render for a platform (M9.4): the video at the
 * platform's frame and bitrate, and its thumbnails, next to the render as
 * `<render>.<platform>.mp4` and `<render>.<platform>.<thumb>.jpg`.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import {
  platformEncodeArgs,
  platformThumbArgs,
  SERIES_PLATFORM_PRESETS,
  type SeriesPlatform,
} from "@/series/platforms";

const run = promisify(execFile);

export interface PlatformExportFiles {
  video: string;
  thumbs: Array<{ name: string; label: string; file: string }>;
}

export async function writePlatformExport(input: {
  video: string;
  outputBase?: string;
  platform: SeriesPlatform;
  /** Where the thumbnails' frame is (0: the thumbnail card). */
  thumbAt: number;
}): Promise<PlatformExportFiles> {
  const base = input.outputBase ?? input.video.replace(/\.mp4$/i, "");
  const video = `${base}.${input.platform}.mp4`;
  await run("ffmpeg", platformEncodeArgs(input.platform, input.video, video), {
    timeout: 30 * 60_000,
  });
  const thumbs = [];
  for (const t of SERIES_PLATFORM_PRESETS[input.platform].thumbs) {
    const file = `${base}.${input.platform}.${t.name}.jpg`;
    await run("ffmpeg", platformThumbArgs(t, video, file, input.thumbAt), {
      timeout: 120_000,
    });
    thumbs.push({ name: t.name, label: t.label, file });
  }
  return { video, thumbs };
}
