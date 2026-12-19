// @vitest-environment node
import { insights } from "./series-insights";
import examples from "../../examples/series/growth/results.json";
import { csv, importResults } from "./series-import";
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
it("previews Unicode, imports once, corrects explicitly and escapes CSV", async ({
  onTestFinished,
}) => {
  await temporary(onTestFinished);
  const mapping = ["a", "b"].map((v, i) => ({
    row: i + 1,
    variant: v.repeat(64),
    exportDigest: v.repeat(64),
  }));
  const input = {
    action: "import" as const,
    id,
    batch,
    format: "json" as const,
    text: JSON.stringify(examples),
    mapping,
    policy: "reject" as const,
  };
  const p = await importResults(input);
  expect(p.report.map((r) => r.state)).toEqual(["accepted", "accepted"]);
  const apply = { ...input, accept: p.accept!, revision: p.revision };
  await expect(importResults(apply, AbortSignal.abort())).rejects.toThrow();
  expect(resultStore(id).revision).toBe(0);
  await importResults(apply);
  await importResults(apply);
  expect(resultStore(id).revision).toBe(1);
  const v = resultStore(id);
  const q = {
    action: "insights",
    id,
    hours: 48,
    sort: "rate",
    denominator: "impressions",
    group: "platform",
  } as const;
  const report = insights(q);
  expect(report.cohorts.map((c) => c.groups[0]?.rate).sort()).toEqual([3, 5]);
  expect(report.total.rate).toBeCloseTo(2200 / 600);
  const funnel = {
    ...v,
    records: v.records.map((s, i) => ({
      ...s, record: { ...s.record, metrics: {
        visits: 50, signups: i ? 0 : 5, downloads: i ? undefined : 10,
        attributedStars: 2,
      } },
    })),
  };
  const conversion = { ...q, numerator: "signups", denominator: "visits" } as const;
  expect(insights(conversion, funnel).total).toMatchObject({ sample: 2, rate: 5 });
  expect(insights({ ...conversion, numerator: "downloads" }, funnel).total)
    .toMatchObject({ sample: 1, rate: 20 });
  expect(csv(funnel)).toContain("attributedStars");
  expect(observation.safeParse({ ...sample, metrics: { signups: -1 } }).success).toBe(false);
  const one = v.records[0]!;
  const extras = [
    { ...one, record: { ...one.record, hours: 24 } },
    { ...one, record: { ...one.record, metrics: {} } },
    {
      ...one,
      record: { ...one.record, metrics: { clicks: 0, impressions: 0 } },
    },
  ];
  expect(insights(q, { ...v, records: extras }).excluded).toHaveLength(3);
  const restore = await importResults({
    ...input,
    mapping: [],
    format: "csv",
    text: csv(resultStore(id)),
  });
  expect(restore.report.map((r) => r.state)).toEqual([
    "duplicate",
    "duplicate",
  ]);
  const update = { ...input, text: input.text.replace("Café", "=Café") };
  expect((await importResults(update)).accept).toBeNull();
  const correct = { ...update, policy: "correct" as const };
  const review = await importResults(correct);
  await importResults({
    ...correct,
    accept: review.accept!,
    revision: review.revision,
  });
  expect(csv(resultStore(id))).toContain("'=Café, notes");
  expect(
    (
      await importResults({
        ...input,
        text: input.text.replace("2026-01", "bad"),
      })
    ).report[0]?.state,
  ).toBe("invalid");
  await expect(
    importResults({ ...input, text: " ".repeat(512001) }),
  ).rejects.toThrow(/bytes/);
});
