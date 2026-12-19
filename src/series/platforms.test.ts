import { describe, expect, it } from "vitest";

import {
  SERIES_PLATFORM_PRESETS,
  SERIES_PLATFORMS,
  portraitCaptionBand,
  seriesPlatformFit,
  withPlatformCaptions,
} from "./platforms";
import { TEXT_CHECK_PLATFORMS } from "./text-check.mjs";
import { SERIES_FRAMES } from "./aspect";
import { platformStreamArgs, platformVideoArgs } from "./platform-video";

describe("direct platform video", () => {
  // HyperFrames 0.8.111 streaming FFmpeg arguments.
  const pipe = (
    "-f image2pipe -vcodec mjpeg -framerate 30 -i - -r 30 " +
    "-c:v libx264 -preset medium -crf 18 -bf 0 -x264-params colormatrix=bt709 " +
    "-colorspace:v bt709 -vf scale=out_color_matrix=bt709 -pix_fmt yuv420p " +
    "-avoid_negative_ts make_zero -metadata hyperframes_renderer=hyperframes -y out.mp4"
  ).split(" ");
  it("uses the same rate control and GOP, retains BT.709 and avoids a time offset", () => {
    for (const { videoKbps } of Object.values(SERIES_PLATFORM_PRESETS)) {
      const args = platformStreamArgs(pipe, videoKbps);
      expect(args.join(" ")).toContain(platformVideoArgs(videoKbps).join(" "));
      expect(args).toContain("scale=out_color_matrix=bt709");
      expect(args).toContain("hyperframes_renderer=hyperframes");
      expect(args).not.toContain("-crf");
      expect(args).not.toContain("-avoid_negative_ts");
    }
  });
  it("preserves the high encoder preset", () => {
    const high = pipe.map((x) =>
      x === "medium" ? "slow" : x === "18" ? "15" : x,
    );
    expect(platformStreamArgs(high, 10000).join(" ")).toContain(
      "-preset slow -r 30 -g 60",
    );
  });
  it("passes other invocations through untouched", () => {
    for (const args of [
      ["-version"],
      ["-i", "mix.wav", "out.aac"],
      pipe.map((x) => (x === "30" ? "15" : x)),
      pipe.map((x) => (x === "libx264" ? "hevc" : x)),
      pipe.map((x) => (x === "bt709" ? "bt2020" : x)),
      [...pipe.slice(0, -2), "-unknown", "true", ...pipe.slice(-2)],
    ])
      expect(platformStreamArgs(args, 10000)).toBe(args);
    expect(platformStreamArgs(pipe, NaN)).toBe(pipe);
  });
});

describe("platform presets (M9.4)", () => {
  it("keeps a shared portrait master's captions inside every matching platform guide", () => {
    for (const { aspect, safe } of Object.values(SERIES_PLATFORM_PRESETS)) {
      if (aspect !== "9:16") continue;
      const band = portraitCaptionBand();
      expect(band.l).toBeGreaterThan(safe.l);
      expect(band.r).toBeLessThan(safe.r);
      expect(band.t).toBeGreaterThan(safe.t);
      expect(band.b).toBeLessThan(safe.b);
      expect(band.b - band.t).toBeGreaterThan(2 * band.font);
    }
  });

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
});
