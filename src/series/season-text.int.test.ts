// @vitest-environment node
import { expect, it, vi } from "vitest";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getSeriesEpisode } from "@/library/series-episodes";
import { runSeriesSeason } from "@/library/series-season";
import { episodeSchema } from "./schema";
import { seasonSamples, textSeason } from "./season-text";

it("checks both starter seasons without writes and saves linked skit drafts once", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-text-season-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const scripts = textSeason("Stars", "script", "9:16", seasonSamples.script);
    const manifest = textSeason("Tomorrow", "skit", "9:16", seasonSamples.skit);
    for (const batch of [scripts, manifest]) {
      const check = await runSeriesSeason({ action: "check", manifest: batch });
      expect(check).toMatchObject({
        progress: { ready: 2 },
        overBudget: false,
      });
      expect(check.duration).toBeGreaterThan(0);
    }
    expect(await readdir(dir)).toEqual([]);
    const saved = await runSeriesSeason({ action: "run", manifest });
    expect(saved.progress.done).toBe(2);
    const [a, b] = await Promise.all(
      saved.rows.map(async (r) =>
        episodeSchema.parse((await getSeriesEpisode(r.id!)).json),
      ),
    );
    expect(b.cast).toEqual(a.cast);
    expect(b.channel?.continuation.number).toBe(2);
    expect(b.scenes[0].lines[0]).toMatchObject({
      who: "b",
      text: "You said you'd tell me today.",
    });
    const retried = await runSeriesSeason({ action: "run", manifest });
    expect(retried.rows.map((r) => r.reused)).toEqual([true, true]);
    expect(retried.rows.map((r) => r.id)).toEqual(saved.rows.map((r) => r.id));
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});
