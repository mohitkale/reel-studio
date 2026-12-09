import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it } from "vitest";

import {
  platformEncodeArgs,
  platformThumbArgs,
  SERIES_PLATFORM_PRESETS,
} from "./platforms";

it("encodes a clip at the platform's frame and makes its thumbnails", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "platform-"));
  try {
    const src = path.join(dir, "src.mp4");
    execFileSync("ffmpeg", [
      ...["-v", "error", "-y", "-f", "lavfi"],
      ...["-i", "testsrc2=size=1080x1920:rate=30:duration=1"],
      ...["-f", "lavfi", "-i", "sine=duration=1", "-shortest"],
      ...["-c:v", "libx264", "-pix_fmt", "yuv420p", src],
    ]);
    const out = path.join(dir, "out.mp4");
    execFileSync("ffmpeg", platformEncodeArgs("reels", src, out));
    const probe = JSON.parse(
      spawnSync(
        "ffprobe",
        ["-v", "error", "-show_streams", "-of", "json", out],
        { encoding: "utf8" },
      ).stdout,
    ) as { streams: Array<Record<string, unknown>> };
    const v = probe.streams.find((s) => s.codec_type === "video")!;
    const a = probe.streams.find((s) => s.codec_type === "audio")!;
    expect([v.width, v.height, v.pix_fmt]).toEqual([1080, 1920, "yuv420p"]);
    expect([a.codec_name, a.sample_rate]).toEqual(["aac", "48000"]);
    const grid = SERIES_PLATFORM_PRESETS.reels.thumbs[1]!;
    const jpg = path.join(dir, "grid.jpg");
    execFileSync("ffmpeg", platformThumbArgs(grid, out, jpg, 0));
    const t = JSON.parse(
      spawnSync(
        "ffprobe",
        ["-v", "error", "-show_streams", "-of", "json", jpg],
        { encoding: "utf8" },
      ).stdout,
    ) as { streams: Array<{ width: number; height: number }> };
    expect([t.streams[0]!.width, t.streams[0]!.height]).toEqual([1080, 1440]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 60_000);
