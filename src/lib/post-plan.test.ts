import { it, expect } from "vitest";
import { matchedSlots, slotInstant, planWarnings, type PlannedPost, type ResultSlot } from "./post-plan";
it("normalizes an Indian local date and rejects daylight saving gaps and overlaps", () => {
  expect(slotInstant("2027-01-01T02:00", "Asia/Kolkata")).toBe(
    "2026-12-31T20:30:00.000Z",
  );
  for (const t of ["2026-03-08T02:30", "2026-11-01T01:30"])
    expect(() => slotInstant(t, "America/New_York")).toThrow();
  expect(() => slotInstant("2026-02-30T10:30", "UTC")).toThrow();
});
it("only links an exact local file and job to the account and suggested time", () => {
  const episode = "ep_0123456789";
  const slot: ResultSlot = {
    id: "one", cut: "episode:" + episode + ":full", fingerprint: "a".repeat(64),
    account: "Studio", scheduled: true, platform: "shorts", local: "2027-01-01T02:00",
    zone: "Asia/Kolkata", at: "2026-12-31T20:30:00.000Z",
  };
  const clips = [
    { episode, job: "check", sha256: slot.fingerprint! },
    { episode, job: "full", sha256: slot.fingerprint! },
  ];
  expect(matchedSlots([slot], clips)).toEqual([{ ...slot, index: 1 }]);
  expect(matchedSlots([{ ...slot, fingerprint: "b".repeat(64) }], clips)).toEqual([]);
  expect(matchedSlots([slot], clips.slice(0, 1))).toEqual([]);
  expect(slotInstant("2027-01-01T02:15", slot.zone)).toBe("2026-12-31T20:45:00.000Z");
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
