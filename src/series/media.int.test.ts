// @vitest-environment node
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { elementSchema } from "./compose/schema";
import { formatComposition } from "./formats";
import { scenePreviewPage, draftSceneTiming } from "./preview";
import { seriesAddons, seriesMediaFiles, writeSeriesProject } from "./project";
import { episodeSchema, type SeriesTimeline } from "./schema";

const base = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/recipes-demo.json", "utf8")),
);
const scene = (id: string, elements: unknown[]) => ({
  id,
  slug: `m-${id}`,
  format: "compose",
  lines: [{ text: "A line to time the scene." }],
  compose: { set: { type: "dark" }, elements },
});
const episode = episodeSchema.parse({
  ...base,
  scenes: [
    scene("s01", [
      {
        type: "media",
        src: "media/shot.png",
        frame: "browser",
        x: 360,
        y: 200,
      },
    ]),
    scene("s02", [
      { type: "media", src: "media/clip.mp4", start: 1.5, x: 480, y: 270 },
    ]),
  ],
});
const tmp = mkdtempSync(path.join(tmpdir(), "reel-media-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("media elements", () => {
  it("take a relative path to an image or clip, never one outside the episode", () => {
    const ok = (src: string) =>
      elementSchema.safeParse({ type: "media", src }).success;
    expect(ok("media/shot.png")).toBe(true);
    expect(ok("clips/a b.mp4")).toBe(true);
    expect(ok("../secret.png")).toBe(false);
    expect(ok("media/../../x.jpg")).toBe(false);
    expect(ok("/etc/x.png")).toBe(false);
    expect(ok("C:/x.png")).toBe(false);
    expect(ok("media/notes.txt")).toBe(false);
  });

  it("point images at the project's copies and put a clip's <video> in the scene", () => {
    const image = formatComposition(episode.scenes[0]!)!;
    expect(image).toContain('"src":"assets/media/media/shot.png"');
    expect(image).not.toContain("<video");
    const clip = formatComposition(episode.scenes[1]!)!;
    expect(clip).toContain(
      '<video id="s02-mv0" src="assets/media/media/clip.mp4" muted playsinline preload="auto" data-media-start="1.5"',
    );
    expect(clip).toContain('"ref":"s02-mv0"');
    // in a preview, from where the studio serves the episode folder
    expect(
      formatComposition(episode.scenes[0]!, "16:9", {
        media: "/media/series/ep_x/",
      }),
    ).toContain('"src":"/media/series/ep_x/media/shot.png"');
    expect(formatComposition(episode.scenes[1]!, "9:16")).toContain(
      '<video id="s02-mv0"',
    );
  });

  it("copy the files into the project and load media.js only when used", () => {
    mkdirSync(path.join(tmp, "ep", "media"), { recursive: true });
    writeFileSync(path.join(tmp, "ep", "media", "shot.png"), "png");
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=320x180:rate=30:duration=3",
      "-pix_fmt",
      "yuv420p",
      path.join(tmp, "ep", "media", "clip.mp4"),
    ]);
    expect(seriesAddons(episode)).toEqual(["media.js"]);
    expect(seriesMediaFiles(episode)).toEqual([
      "media/shot.png",
      "media/clip.mp4",
    ]);
    expect(seriesAddons(base)).toEqual([]);
    let t = 0;
    const timeline: SeriesTimeline = { total: 0, scenes: [] };
    for (const s of episode.scenes) {
      const d = draftSceneTiming(s);
      timeline.scenes.push({ ...d, start: t });
      t += d.dur;
    }
    timeline.total = t;
    const dir = path.join(tmp, "project");
    writeSeriesProject({
      episode,
      timeline,
      episodeDir: path.join(tmp, "ep"),
      dir,
    });
    expect(
      existsSync(path.join(dir, "assets", "media", "media", "shot.png")),
    ).toBe(true);
    // the clip, cut into frames from its start for the scene's length: no <video> in the render
    const frames = path.join(dir, "assets", "media", "frames", "s02-mv0");
    const n = Math.round(Math.min(3 - 1.5, timeline.scenes[1]!.dur) * 30);
    expect(Math.abs(readdirSync(frames).length - n)).toBeLessThanOrEqual(1);
    const s02 = readFileSync(
      path.join(dir, "compositions", "s02-m-s02.html"),
      "utf8",
    );
    expect(s02).not.toContain("<video");
    expect(s02).toContain('"frames":{"dir":"assets/media/frames/s02-mv0"');
    expect(existsSync(path.join(dir, "_kit", "media.js"))).toBe(true);
    expect(readFileSync(path.join(dir, "index.html"), "utf8")).toContain(
      '<script src="_kit/media.js"></script>',
    );
    const preview = scenePreviewPage({
      episode,
      sceneId: "s01",
      timing: draftSceneTiming(episode.scenes[0]!),
      kit: "/kit",
      media: "/media/series/ep_x/",
    });
    expect(preview).toContain('<script src="/kit/media.js"></script>');
    expect(preview).toContain("window.SERIES_PREVIEW = true;");
    expect(() =>
      writeSeriesProject({
        episode,
        timeline,
        episodeDir: path.join(tmp, "nowhere"),
        dir: path.join(tmp, "p2"),
      }),
    ).toThrow(/Media file not found: media\/shot.png/);
    // ffmpeg cuts the clip: slow when the whole suite shares the machine
  }, 30_000);
});
