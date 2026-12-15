// @vitest-environment node
import { it, expect, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { results, resultStore, observation } from "./series-results";
vi.mock("./series-comparison", () => ({
  comparison: async ({ id, batch }: { id: string; batch: string }) => ({
    id,
    batch,
    revision: "e".repeat(64),
    rows: ["a", "b"].map((v) => ({
      variant: v.repeat(64),
      video: "local.mp4",
      sha256: v.repeat(64),
      name: v,
      changes: { opening: v },
      duration: 9,
    })),
  }),
}));
const id = "ep_0123456789",
  batch = "d".repeat(64);
const sample = {
  version: 1 as const,
  id,
  batch,
  platform: "X",
  post: "post-1",
  published: "2026-01-01T00:00:00Z",
  observed: "2026-01-03T00:00:00Z",
  hours: 48,
  variant: "a".repeat(64),
  exportDigest: "a".repeat(64),
  metrics: { views: 0 },
};
async function temporary(clean: (fn: () => Promise<void>) => void) {
  const dir = await mkdtemp(path.join(tmpdir(), "results-"));
  vi.stubEnv("REEL_STUDIO_HOME", dir);
  clean(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });
}
it("keeps private dated snapshots and guards project identity and edits", async ({
  onTestFinished,
}) => {
  await temporary(onTestFinished);
  const base = { action: "results" as const, id };
  const create = {
    ...base,
    operation: "create" as const,
    revision: 0,
    record: sample,
  };
  expect(
    observation.safeParse({ ...sample, metrics: { views: -1 } }).success,
  ).toBe(false);
  expect(observation.safeParse({ ...sample, hours: 49 }).success).toBe(false);
  const first = await results(create);
  expect(first.records[0]!.record.metrics).toEqual({ views: 0 });
  await expect(results({ ...create, id: "ep_0000000000" })).rejects.toThrow(
    /project/,
  );
  await expect(
    results({ ...create, record: { ...sample, variant: "f".repeat(64) } }),
  ).rejects.toThrow(/variant/);
  const change = {
    ...create,
    operation: "correct" as const,
    key: first.records[0]!.key,
    record: { ...sample, metrics: { views: 20 } },
  };
  await expect(results(change)).rejects.toThrow(/revision/);
  await results({ ...change, revision: 1 });
  expect(resultStore(id).records[0]!.record.metrics.views).toBe(20);
  await results({ ...base, operation: "remove", key: change.key, revision: 2 });
  expect(resultStore(id).records).toEqual([]);
});
