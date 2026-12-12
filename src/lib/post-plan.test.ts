import { it, expect } from "vitest";
import { slotInstant, planWarnings, type PlannedPost } from "./post-plan";
it("normalizes an Indian local date and rejects daylight saving gaps and overlaps", () => {
  expect(slotInstant("2027-01-01T02:00", "Asia/Kolkata")).toBe(
    "2026-12-31T20:30:00.000Z",
  );
  for (const t of ["2026-03-08T02:30", "2026-11-01T01:30"])
    expect(() => slotInstant(t, "America/New_York")).toThrow();
  expect(() => slotInstant("2026-02-30T10:30", "UTC")).toThrow();
});
it("spots revised drafts, conflicts and missing media independently per campaign", () => {
  const p: PlannedPost = {
    id: "one",
    channel: "Tips",
    campaign: null,
    at: "2026-03-02T01:00:00.000Z",
    platform: "shorts",
    title: "Title",
    key: "video:test",
    href: "/editor/script",
    local: "2026-03-02T01:00",
    zone: "UTC",
    revision: 1,
    posted: null,
    sourceRevision: "a",
    cut: null,
    fingerprint: null,
  };
  const source = {
    key: p.key,
    title: p.title,
    href: p.href,
    channel: p.channel,
    revision: "b",
    campaign: null,
  };
  expect(
    planWarnings(p, [p, { ...p, id: "two" }], source, undefined, "2027"),
  ).toHaveLength(4);
  const clients = ["a", "b"].map((id) => ({ ...p, id, campaign: id }));
  expect(
    planWarnings(clients[0], clients, undefined, undefined, "2027").join(" "),
  ).not.toMatch(/slot/);
  expect(
    planWarnings(
      { ...p, cut: "video:old" },
      [],
      undefined,
      undefined,
      "2027",
    ).join(" "),
  ).toMatch(/missing or replaced/);
  expect(
    planWarnings({ ...p, posted: "2027" }, [], undefined, undefined, "2027"),
  ).toEqual([]);
});
