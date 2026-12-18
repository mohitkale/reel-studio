// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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
