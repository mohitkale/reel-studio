// @vitest-environment node
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import sharp from "sharp";
import { compileSeries } from "@/series/compile";
import { MYSTERY } from "@/series/plan.fixtures";
import { suggestedVisual } from "@/series/visual-suggestions";
import { scriptBoard, splitScript } from "@/series/script";
import { portraitCover } from "@/series/portrait-cover";
import { writeCreatorBundle } from "./series-creator-bundle";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { draftTimeline } from "@/series/draft";
import { episodeSchema } from "@/series/schema";
import { renderSeriesEpisode } from "./series-render";
import {
  matchesStreamedPlatform,
  writePlatformExport,
} from "./series-platform-export";

it.skipIf(process.platform === "win32")("renders the six local brief illustrations", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "brief-scenes-"));
  try {
    vi.stubEnv("PRODUCER_LOW_MEMORY_MODE", "true");
    vi.stubEnv("PRODUCER_BROWSER_GPU_MODE", "software");
    const board = scriptBoard("Identity", "16:9", MYSTERY.map(([headline], i) => ({
      key: "scene-" + (i + 1), headline, narration: headline,
    })));
    board.scenes.forEach((scene, i) => {
      scene.staging.compose = suggestedVisual(scene.headline, scene.narration, i, MYSTERY[i]![1]).compose;
    });
    const { episode } = compileSeries(board);
    episode.episode.coverScene = episode.scenes[1]!.id;
    episode.episode.coverHeadline = "One face, two names";
    const result = await renderSeriesEpisode({
      episode, timeline: draftTimeline(episode), quality: "check", episodeDir: dir,
      projectDir: path.join(dir, "project"), out: path.join(dir, "brief.mp4"),
    });
    expect(result.contactSheet).toBeTruthy();
    const selected = result.timeline.scenes[1]!;
    const frame = path.join(dir, "selected.jpg");
    execFileSync("ffmpeg", ["-v", "error", "-ss", (selected.start + selected.dur / 2).toFixed(3),
      "-i", result.video, "-frames:v", "1", "-vf", "scale=1280:720", "-q:v", "2", frame]);
    expect(readFileSync(result.thumbnail!).equals(readFileSync(frame))).toBe(true);
    if (process.env.GITHUB_ACTIONS && process.env.RUNNER_TEMP)
      copyFileSync(result.contactSheet!, path.join(process.env.RUNNER_TEMP, "brief-frames.jpg"));
  } finally {
    vi.unstubAllEnvs();
    rmSync(dir, { force: true, recursive: true });
  }
}, 120_000);

it.skipIf(process.platform === "win32")(
  "exports the approved cover and both Reels crops with an illustrated script",
  async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "series-reel-"));
    try {
      vi.stubEnv("PRODUCER_LOW_MEMORY_MODE", "true");
      vi.stubEnv("PRODUCER_BROWSER_GPU_MODE", "software");
      const mark = "Tiny Browser Tips · S1 · E02 · Find a word fast";
      const input = scriptBoard(mark, "9:16", splitScript(
        "Find a word fast\nSearch the browser page.\n\n" +
        "Find on page\nOn a Mac, press Cmd + F. On Windows, press Ctrl + F.\n\n" +
        "Skip to the next match\nType the word, then press Enter to jump between matches.\n\n" +
        "Skip the mouse\nJump to the address bar.\n\n" +
        "Type and go\nThe address is selected. Type a new one.",
      ));
      const { episode } = compileSeries(input);
      const timeline = draftTimeline(episode);
      const result = await renderSeriesEpisode({
        episode, timeline, quality: "check",
        episodeDir: dir,
        projectDir: path.join(dir, "project"),
        out: path.join(dir, "script.mp4"),
      });
      expect(result.contactSheet).toBeTruthy();
      const opening = path.join(dir, "opening.jpg");
      execFileSync("ffmpeg", ["-v", "error", "-i", result.video, "-frames:v", "1", "-q:v", "2", opening]);
      const stats = await sharp(opening).stats();
      expect(stats.channels[0]!.max).toBeGreaterThan(200);
      const artwork = portraitCover(mark);
      expect(artwork).toContain(">Tiny Browser Tips · S1 E02</text>");
      expect(artwork).toContain(">Find a</text>");
      expect(artwork).toContain(">word fast</text>");
      const approved = await sharp(Buffer.from(artwork))
        .jpeg({ quality: 94 }).toBuffer();
      expect(readFileSync(result.thumbnail!).equals(approved)).toBe(true);
      await writeCreatorBundle(dir, "delivery", result.video, {
        episode, input, timeline, platform: "reels",
        quality: "check", credits: [], cover: false,
      });
      const evidence = process.env.GITHUB_ACTIONS && process.env.RUNNER_TEMP;
      for (const [name, height] of [["cover", 1920], ["grid", 1440]] as const) {
        const file = path.join(dir, "delivery", "reels." + name + ".jpg");
        const expected = await sharp(approved).resize(1080, height)
          .jpeg({ quality: 92 }).toBuffer();
        expect(readFileSync(file).equals(expected)).toBe(true);
        if (evidence) copyFileSync(file, path.join(evidence, "script-" + name + ".jpg"));
      }
      if (evidence) {
        copyFileSync(opening, path.join(evidence, "opening.jpg"));
        copyFileSync(result.contactSheet!, path.join(evidence, "script-frames.jpg"));
      }
    } finally {
      vi.unstubAllEnvs();
      rmSync(dir, { force: true, recursive: true });
    }
  },
  120_000,
);

it.skipIf(process.platform === "win32")(
  "ships the streamed video with its mastered audio and thumbnail without re-encoding",
  async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "series-stream-"));
    try {
      vi.stubEnv("PRODUCER_LOW_MEMORY_MODE", "true");
      vi.stubEnv("PRODUCER_BROWSER_GPU_MODE", "software");
      vi.stubEnv("PRODUCER_ENABLE_STREAMING_ENCODE", "true");
      vi.stubEnv("PRODUCER_EXPERIMENTAL_FAST_CAPTURE", "false");
      vi.stubEnv("HYPERFRAMES_FFMPEG_PATH", undefined);
      const episode = episodeSchema.parse({
        version: 1,
        kind: "series-episode",
        series: "glimpse",
        episode: { mark: "Sample" },
        voice: { voiceId: "af_heart", speed: 1 },
        scenes: [
          {
            id: "s01",
            slug: "sting",
            format: "sting",
            lead: 0,
            tail: 1,
            data: { kicker: "TEST", sub: "STREAMING" },
            lines: [],
          },
        ],
      });
      const audioPath = path.join(dir, "tone.wav");
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "sine=duration=1",
        audioPath,
      ]);
      const { video } = await renderSeriesEpisode({
        episode,
        episodeDir: dir,
        projectDir: path.join(dir, "project"),
        timeline: draftTimeline(episode),
        audioPath,
        out: path.join(dir, "source.mp4"),
        platform: "youtube",
      });
      expect(await matchesStreamedPlatform(video, "youtube")).toBe(true);
      expect(await matchesStreamedPlatform(video, "reels")).toBe(false);
      const exported = await writePlatformExport({
        video,
        platform: "youtube",
        thumbAt: 0.5,
        checkStreamedVideo: true,
      });
      expect(readFileSync(video).equals(readFileSync(exported.video))).toBe(
        true,
      );
      expect(readFileSync(exported.thumbs[0]!.file).length).toBeGreaterThan(
        100,
      );
    } finally {
      vi.unstubAllEnvs();
      rmSync(dir, { force: true, recursive: true });
    }
  },
  120_000,
);
