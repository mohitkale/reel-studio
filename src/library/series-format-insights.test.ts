// @vitest-environment node
import { expect, it } from "vitest";
import { insights, verifiedLeader } from "./series-insights";
import type { Ledger } from "./series-results";

const id = "ep_1234567890";
const query = {
  id, action: "insights", hours: 48, group: "format",
  sort: "rate", numerator: "signups", denominator: "visits",
} as const;
function history(): Ledger {
  return {
    version: 1, revision: 5, imports: [], accountDeltas: [],
    records: Array.from({ length: 6 }, (_, i) => ({
      title: "Demo", source: "e".repeat(64), duration: 12, key: String(i),
      revision: "c".repeat(64), changes: { opening: "How?", reaction: i < 3 ? "aha" : "side-eye" },
      record: {
        id, version: 1, post: String(i), platform: "Shorts",
        variant: (i < 3 ? "a" : "b").repeat(64), batch: "d".repeat(64),
        exportDigest: "e".repeat(64), published: "2026-01-01T00:00:00Z",
        observed: "2026-01-03T00:00:00Z", hours: 48,
        metrics: { signups: i < 3 ? 2 : 1, visits: 100 },
      },
    })),
  };
}
it("compares combinations inside one source and platform and withholds sparse or tied leads", () => {
  const v = history();
  const first = insights(query, v).cohorts[0]!;
  expect(first.groups.map((g) => g.rate)).toEqual([2, 1]);
  expect(first.leader?.label).toContain("aha");
  v.records[0]!.source = "f".repeat(64);
  expect(insights(query, v).cohorts).toHaveLength(2);
  expect(insights(query, v).cohorts.some((c) => c.leader)).toBe(false);
  v.records[0]!.source = "e".repeat(64);
  v.records[0]!.record.platform = "Reels";
  expect(insights(query, v).cohorts).toHaveLength(2);
  v.records[0]!.record.platform = "Shorts";
  v.records[5]!.record.metrics.signups = 4;
  expect(insights(query, v).cohorts[0]?.reason).toMatch(/tied/);
  v.records[0]!.record.hours = 24;
  expect(insights(query, v).excluded).toHaveLength(1);
});
it("isolates the chosen test from unrelated drafts and counts missing observations per option", () => {
  const v = history();
  const pair: [string, string] = ["a".repeat(64), "b".repeat(64)];
  const extra = structuredClone(v.records[0]!);
  extra.record.variant = "c".repeat(64);
  v.records.push(extra);
  expect(insights(query, v).cohorts[0]?.leader).toBeUndefined();
  const result = insights({ ...query, pair }, v);
  expect(result.cohorts[0]?.leader?.variant).toBe(pair[0]);
  expect(result.excluded[0]?.reason).toMatch(/Outside/);
  v.records.splice(3, 3);
  const incomplete = insights({ ...query, pair }, v).cohorts[0]!;
  expect(incomplete.remaining?.map((r) => r.needed)).toEqual([0, 3]);
  expect(incomplete.leader).toBeUndefined();
});
it("recomputes the lead and refuses stale edits, changed metrics and runner-up substitutions", () => {
  const v = history();
  const request = {
    action: "replicate", query, revision: 5, platform: "Shorts",
    source: "e".repeat(64), variant: "a".repeat(64), factor: "reaction",
  } as const;
  expect(verifiedLeader(request, v).changes.reaction).toBe("aha");
  expect(() => verifiedLeader({ ...request, revision: 4 }, v)).toThrow(/again/);
  expect(() => verifiedLeader({ ...request, variant: "b".repeat(64) }, v)).toThrow(/again/);
  v.records[0]!.record.metrics.signups = undefined;
  expect(() => verifiedLeader(request, v)).toThrow(/again/);
});
