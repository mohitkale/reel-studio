// @vitest-environment node
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => ({ n: 0 }));
vi.mock("@/library/series-readiness", () => ({
  requireSeriesReadiness: vi.fn(),
}));
vi.mock("@/library/repositories/production-jobs", () => ({
  enqueueProductionJob: vi.fn(async () => ({ id: `job${++jobs.n}` })),
  getProductionJob: vi.fn(async () => null),
  upsertProductionJobStep: vi.fn(),
}));

const { batchSeriesEpisodes } = await import("@/library/series-batch");
const store = await import("@/library/series-episodes");

const repo = process.cwd();
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-batch-"));
  mkdirSync(path.join(dir, "examples", "series"), { recursive: true });
  for (const f of readdirSync(path.join(repo, "examples", "series")))
    if (f.endsWith(".json"))
      copyFileSync(
        path.join(repo, "examples", "series", f),
        path.join(dir, "examples", "series", f),
      );
  vi.spyOn(process, "cwd").mockReturnValue(dir);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const SHEET = `fact,explain,source,icon,colour
An octopus has three hearts,Two pump blood to the gills,a biology textbook,bulb,
Honey never goes off,,an archaeology report,,
Bananas are berries,,,,
`;

it("checks the rows, then makes one episode and one render per valid row", async () => {
  const checked = await batchSeriesEpisodes({
    form: "fact",
    sheet: SHEET,
    check: true,
  });
  expect(checked).toMatchObject({ checked: true, created: 0, queued: 0 });
  expect(checked.unknownColumns).toEqual(["colour"]);
  expect(checked.rows.map((r) => r.ok)).toEqual([true, true, false]);
  expect(checked.rows[2]!.issues).toEqual([
    { column: "source", message: "Source is required" },
  ]);
  expect((await store.listSeriesEpisodes()).length).toBe(0);

  const made = await batchSeriesEpisodes({
    form: "fact",
    sheet: SHEET,
    aspect: "1:1",
    render: "check",
  });
  expect(made).toMatchObject({ created: 2, queued: 2 });
  expect(made.rows[0]).toMatchObject({
    ok: true,
    title: "An octopus has three hearts",
    jobId: "job1",
  });
  const saved = await store.getSeriesEpisode(made.rows[0]!.id!);
  expect(saved.ok).toBe(true);
  expect((saved.json as { episode: { aspect: string } }).episode.aspect).toBe(
    "1:1",
  );
}, 30_000);

it("refuses an empty sheet and too many rows", async () => {
  await expect(
    batchSeriesEpisodes({ form: "fact", sheet: "fact,source\n" }),
  ).rejects.toThrow(/no rows/);
  await expect(
    batchSeriesEpisodes({
      form: "fact",
      rows: Array.from({ length: 51 }, () => ({ fact: "x", source: "y" })),
    }),
  ).rejects.toThrow(/Up to 50 rows/);
});
