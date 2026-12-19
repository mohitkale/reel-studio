// @vitest-environment node
import { it, expect, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { runSeriesCompile } from "./series-compile";
import { variationSpec, variationPlan } from "./series-variations";
import { comparison, selectCut } from "./series-comparison";
import { runBatch } from "./series-variation-run";
import { replicate } from "./series-insights";
import { resultStore } from "./series-results";
import storyboard from "../../examples/series/growth/promo-solution.json";
import single from "../../examples/series/growth/variations.json";
const jobs = new Map<
  string,
  { id: string; state: string; steps: never[]; inputSnapshot: string }
>();
vi.mock("./series-readiness", () => ({ requireSeriesReadiness: vi.fn() }));
vi.mock("./repositories/production-jobs", () => ({
  getProductionJobByIdempotencyKey: vi.fn(),
  enqueueProductionJob: async (input: { inputSnapshot: unknown }) => {
    const id = "job" + jobs.size;
    const job = {
      id,
      state: "queued",
      steps: [],
      inputSnapshot: JSON.stringify(input.inputSnapshot),
    };
    jobs.set(id, job);
    return job;
  },
  getProductionJob: async (id: string) => jobs.get(id),
  requestProductionJobCancellation: async (id: string) => {
    jobs.get(id)!.state = "cancelled";
  },
}));
it("queues once, isolates cancellations and retries only selected failures", async ({
  onTestFinished,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), "batch-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("REEL_STUDIO_HOME", dir);
  onTestFinished(async () => {
    cwd.mockRestore();
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });
  const saved = await runSeriesCompile({ storyboard });
  if (!("id" in saved)) throw Error();
  const { id } = saved;
  const spec = variationSpec.parse(single);
  const { report: p } = await variationPlan(id, spec);
  const x = {
    action: "batch",
    operation: "start",
    id,
    batch: p.accept!,
    spec,
    revision: p.revision,
  } as const;
  await expect(runBatch({ ...x, batch: "a".repeat(64) })).rejects.toThrow(
    /plan/,
  );
  await Promise.allSettled([runBatch(x), runBatch(x)]);
  const m = await runBatch(x);
  expect(m.rows.map((r) => r.state)).toEqual(["queued", "queued", "queued"]);
  expect(jobs.size).toBe(3);
  const partial = await comparison({ action: "compare", id, batch: x.batch });
  expect(partial.preferred).toBeNull();
  expect(partial.rows[0]?.beats).toEqual([]);
  await expect(
    selectCut({
      action: "choose",
      id,
      batch: x.batch,
      revision: p.revision,
      preferenceRevision: partial.preferenceRevision,
      variant: p.control!,
      sha256: "a".repeat(64),
    }),
  ).rejects.toThrow(/changed/);
  expect(jobs.size).toBe(3);
  await runBatch({ ...x, operation: "cancel" });
  const result = await runBatch({
    ...x,
    operation: "retry",
    variants: [m.rows[1]!.variant],
  });
  expect(result.rows.map((r) => r.attempt)).toEqual([0, 1, 0]);
  expect(jobs.size).toBe(4);
  await runBatch({ ...x, operation: "resume" });
  expect(jobs.size).toBe(6);
  const winner = m.rows[1]!;
  const ledger = resultStore(id, 0, (previous) => ({
    ...previous,
    records: Array.from({ length: 6 }, (_, index) => {
      const row = index < 3 ? winner : m.rows[0]!;
      return {
        key: String(index).repeat(64), revision: m.revision, title: row.name,
        duration: 12, changes: row.changes, source: m.revision,
        record: {
          id, version: 1 as const, batch: m.batch, variant: row.variant,
          exportDigest: row.variant, platform: "Reels", post: String(index),
          published: "2026-01-01T00:00:00Z", observed: "2026-01-03T00:00:00Z",
          hours: 48, metrics: { views: 100, clicks: index < 3 ? 10 : 5 },
        },
      };
    }),
  }));
  const next = await replicate({
    action: "replicate", platform: "Reels", source: m.revision, variant: winner.variant,
    revision: ledger.revision, factor: "reaction",
    query: { action: "insights", id, hours: 48, group: "format", sort: "rate", denominator: "views" },
  }, 3);
  expect(next.control).toBe(winner.variant);
  expect(next.rows).toHaveLength(3);
  expect(next.rows.slice(1).map((row) => row.diff.map((diff) => diff.field)))
    .toEqual([["reaction"], ["reaction"]]);
  expect(jobs.size).toBe(6);
}, 30000);
