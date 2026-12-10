// @vitest-environment node
import { expect, it, vi } from "vitest";
import { mkdtemp, rm, readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import fixture from "../../examples/series/seasons/studio-season.json";
import { runSeriesSeason } from "./series-season";
import { updateSeriesEpisode } from "./series-episodes";
it("checks an invalid season without writes, checkpoints cancellation, resumes and invalidates only descendants", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-season-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const invalid = structuredClone(fixture);
    invalid.episodes[0]!.storyboard.pack.id = "unknown-pack";
    const dry = await runSeriesSeason({ action: "check", manifest: invalid });
    expect(dry.rows.map((r) => r.status)).toEqual([
      "invalid",
      "blocked",
      "ready",
      "ready",
      "ready",
    ]);
    await expect(
      runSeriesSeason({ action: "run", manifest: fixture }, undefined, {
        maxBatchSize: 1,
        maxDurationSeconds: 100,
      }),
    ).rejects.toThrow(/allowance/);
    expect(await readdir(dir)).toEqual([]);
    const manifest = { ...fixture, concurrency: 1 };
    const start = await runSeriesSeason({ action: "check", manifest });
    const active = runSeriesSeason({ action: "run", manifest });
    const firstFile = path.join(dir, start.rows[0]!.output!);
    await vi.waitFor(
      async () => {
        expect(JSON.parse(await readFile(firstFile, "utf8")).kind).toBe(
          "series-episode",
        );
      },
      { interval: 1, timeout: 4000 },
    );
    const cancelled = await runSeriesSeason({
      action: "cancel",
      run: start.run,
    });
    expect(cancelled.cancelled).toBe(true);
    const partial = await active;
    expect(partial.cancelled).toBe(true);
    expect(partial.progress.done).toBeLessThan(5);
    const done = await runSeriesSeason({ action: "resume", run: start.run });
    expect(done.progress.done).toBe(5);
    const read = await runSeriesSeason({ action: "status", run: start.run });
    expect("manifest" in read && read.manifest.episodes.length).toBe(5);
    const retry = await runSeriesSeason({
      action: "resume",
      run: start.run,
      only: ["comic"],
    });
    expect(retry.rows[4]?.reused).toBe(true);
    const changed = structuredClone(manifest);
    changed.episodes[0]!.storyboard.scenes[0]!.narration =
      "Who moved the clock?";
    const rerun = await runSeriesSeason({ action: "run", manifest: changed });
    expect(rerun.rows.map((r) => r.reused)).toEqual([
      false,
      false,
      true,
      true,
      true,
    ]);
    const ending = JSON.parse(
      await readFile(path.join(dir, rerun.rows[1]!.output!), "utf8"),
    );
    expect(ending.channel.effective.number).toBe(2);
    const comic = rerun.rows[4]!;
    const edited = JSON.parse(
      await readFile(path.join(dir, comic.output!), "utf8"),
    );
    edited.episode.mark = "Creator edit";
    await updateSeriesEpisode(comic.id!, { episode: edited });
    const collision = await runSeriesSeason({
      action: "resume",
      run: rerun.run,
      only: ["comic"],
    });
    expect(collision.rows[4]).toMatchObject({
      status: "failed",
      error: expect.stringContaining("edited"),
    });
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});
