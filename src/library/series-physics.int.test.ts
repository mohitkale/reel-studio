// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import board from "../../examples/series/stickman-2/physics.json";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { renderSeriesEpisode } from "./series-render";

it.skipIf(process.platform === "win32")("exports the four synthetic physics scenes", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "series-physics-"));
  try {
    vi.stubEnv("PRODUCER_LOW_MEMORY_MODE", "true");
    vi.stubEnv("PRODUCER_BROWSER_GPU_MODE", "software");
    const { episode } = compileSeries(board);
    const result = await renderSeriesEpisode({
      episode, timeline: draftTimeline(episode), quality: "check", episodeDir: dir,
      projectDir: path.join(dir, "project"), out: path.join(dir, "physics.mp4"),
    });
    expect(result.timeline.scenes).toHaveLength(4);
    expect(result.contactSheet).toBeTruthy();
    if (process.env.GITHUB_ACTIONS && process.env.RUNNER_TEMP)
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", result.video,
        "-vf", "fps=2,scale=320:-2,tile=6x6", "-frames:v", "1", "-q:v", "2",
        path.join(process.env.RUNNER_TEMP, "physics-frames.jpg")]);
  } finally {
    vi.unstubAllEnvs();
    rmSync(dir, { force: true, recursive: true });
  }
}, 150_000);
