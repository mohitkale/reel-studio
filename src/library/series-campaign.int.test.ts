// @vitest-environment node
import { it, expect, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { campaignBoard } from "./campaign-board";
import { campaign, campaignPlan } from "./series-campaign";
import { variationPlan } from "./series-variations";

const brief = {
  product: "One Tray", problem: "Lost another note?", first: "Open your inbox.",
  next: "Drag a note.", benefit: "See your list.", call: "Try it today.",
  start: "2028-02-28", days: 30,
};
it("gives each day a different pairing and honours scoped limits across leap day", () => {
  const { batches } = campaignPlan(brief, 4);
  expect(batches).toHaveLength(8);
  const rows = batches.flatMap((b) => b.rows!);
  expect(rows[1]?.name).toContain("2028-02-29");
  expect(new Set(rows.map((r) => JSON.stringify(r.changes))).size).toBe(30);
});
it("alternates two renderable cuts across at least six dates with only one factor changing", () => {
  const test = { factor: "opening", alternate: "Forgot something?", reaction: "aha",
    hours: 48, metric: "signups/visits" } as const;
  const input = { ...brief, days: 6, test };
  const { days, batches } = campaignPlan(input, 10);
  expect(days.map((d) => d.name[0])).toEqual(["A", "B", "A", "B", "A", "B"]);
  expect(batches[0]?.rows).toHaveLength(2);
  expect(new Set(days.map((d) => d.changes.reaction)).size).toBe(1);
  expect(() => campaignPlan(input, 1)).toThrow(/six/);
  expect(() => campaignPlan({ ...input, days: 5 }, 10)).toThrow(/six/);
  expect(() => campaignPlan({ ...input, problem: test.alternate }, 10)).toThrow(/different/);
  const other = campaignPlan({ ...input, test: { ...test, factor: "reaction", otherReaction: "side-eye" } }, 10);
  expect(other.days[1]?.changes).toEqual({ opening: brief.problem, reaction: "side-eye" });
});
it("pins the whole calendar before saving and reopens reviewable batches", async ({ onTestFinished }) => {
  const dir = await mkdtemp(path.join(tmpdir(), "calendar-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("REEL_STUDIO_HOME", dir);
  onTestFinished(async () => {
    cwd.mockRestore();
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });
  const request = { action: "campaign", brief } as const;
  const preview = await campaign(request, 10);
  if (!("accept" in preview)) throw Error();
  const save = { ...request, accept: preview.accept };
  await expect(campaign({ ...save, brief: { ...brief, days: 5 } }, 10)).rejects.toThrow(/changed/);
  const saved = await campaign(save, 10);
  if (!("id" in saved) || !saved.id) throw Error();
  const calendar = await campaign({ action: "calendar", id: saved.id }, 10);
  expect(calendar.batches).toEqual(preview.batches);
  const board = await campaignBoard(saved.id, 10);
  expect(board.days[10]).toMatchObject({ group: 1, cut: 0, date: "2028-03-09" });
  expect(board.days.every((d) => !d.latest)).toBe(true);
  expect(board.groups[0]?.spec).toEqual(calendar.batches[0]);
  const { report } = await variationPlan(saved.id, calendar.batches[0]!);
  expect(report.issues).toEqual([]);
  expect(report.total).toBe(10);
}, 30000);
