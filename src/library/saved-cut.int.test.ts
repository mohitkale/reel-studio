import { it, expect, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import short from "../../examples/series/cuts/shelf-short.json";
import { compileSeries } from "@/series/compile";
import { createSeriesEpisode, seriesEpisodeDir } from "./series-episodes";
import { savedCut } from "./series-cut";
it("checks, copies current local media and reconnects to the same independent cut", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "creator-cut-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const master = await createSeriesEpisode({
      episode: compileSeries(short.master).episode,
    });
    const media = path.join(seriesEpisodeDir(master.id), "media");
    await mkdir(media, { recursive: true });
    await writeFile(path.join(media, "test.png"), "sample");
    const spec = {
      id: master.id,
      aspect: "9:16" as const,
      name: "Test",
      scenes: short.scenes,
    };
    const check = await savedCut(spec);
    const save = {
      ...spec,
      sourceRevision: check.revision,
      requestKey: "cut-1",
    };
    const { id } = await savedCut(save);
    expect(id).not.toBe(master.id);
    expect((await savedCut(save)).id).toBe(id);
    expect(
      await readFile(
        path.join(seriesEpisodeDir(id!), "media/test.png"),
        "utf8",
      ),
    ).toBe("sample");
    await expect(
      savedCut({ ...save, sourceRevision: "0".repeat(64) }),
    ).rejects.toThrow(/revision/);
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});
