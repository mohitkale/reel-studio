import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  platformEncodeArgs,
  platformThumbArgs,
  SERIES_PLATFORM_PRESETS,
  SERIES_PLATFORMS,
  seriesPlatformFit,
  withPlatformCaptions,
} from "./platforms";
import { TEXT_CHECK_PLATFORMS } from "./text-check.mjs";
import { SERIES_FRAMES } from "./aspect";

describe("platform presets (M9.4)", () => {
  it("keeps every platform's words inside its frame, and the text check in step", () => {
    for (const id of SERIES_PLATFORMS) {
      const p = SERIES_PLATFORM_PRESETS[id];
      const f = SERIES_FRAMES[p.aspect];
      expect([p.w, p.h]).toEqual([f.w, f.h]);
      expect(p.safe.l).toBeGreaterThanOrEqual(0);
      expect(p.safe.r).toBeLessThanOrEqual(f.w);
      expect(p.safe.b).toBeLessThanOrEqual(f.h);
      expect(TEXT_CHECK_PLATFORMS[id]).toEqual({
        aspect: p.aspect,
        safe: p.safe,
      });
    }
  });

  it("says what changes and refuses what is too long", () => {
    const short = seriesPlatformFit("shorts", { aspect: "16:9", seconds: 60 });
    expect(short).toMatchObject({ ok: true, aspect: "9:16", cut: true });
    expect(short.notes.join(" ")).toMatch(/9:16 cut/);
    expect(short.notes.join(" ")).toMatch(/karaoke/);
    expect(short.notes.join(" ")).toMatch(/x 90–960/);
    const long = seriesPlatformFit("reels", {
      aspect: "9:16",
      seconds: 400,
      captions: "line",
    });
    expect(long.ok).toBe(false);
    expect(long.cut).toBe(false);
    expect(long.notes.join(" ")).toMatch(/up to 3 minutes/);
    expect(
      seriesPlatformFit("youtube", { aspect: "16:9", captions: "line" }).notes,
    ).toEqual([]);
  });

  it("sets a caption style only when the episode has none", () => {
    const ep = { episode: { mark: "M" } };
    expect(withPlatformCaptions(ep, "tiktok")).toEqual({
      episode: { mark: "M", captions: { style: "pop" } },
    });
    const own = { episode: { captions: { style: "comic", box: true } } };
    expect(withPlatformCaptions(own, "tiktok")).toEqual(own);
    expect(ep).toEqual({ episode: { mark: "M" } });
  });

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
});
