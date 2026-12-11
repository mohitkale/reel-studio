import { expect, it } from "vitest";
import { lessonBoard, lessonDefaults } from "./lesson-start";
import { compileSeries } from "./compile";
import { reviewChildEpisode } from "./child-review";
import { draftSceneTiming } from "./preview";
it.each([
  ["count", "There are two stars."],
  ["shapes", "The gold star."],
  ["choice", lessonDefaults.alternative],
])("builds a coherent %s activity", (kind, answer) => {
  const ep = compileSeries(
    lessonBoard("Play time", "9:16", { ...lessonDefaults, kind, selected: 1 }),
  ).episode;
  expect(reviewChildEpisode(ep).findings).toEqual([]);
  const s = ep.scenes[1],
    t = draftSceneTiming(s);
  expect(s.dialogueHolds?.[0].seconds).toBe(4);
  expect(t.lines[1].start - t.lines[0].end).toBeGreaterThanOrEqual(4);
  expect(s.lines[1].text).toBe(answer);
  expect(s.compose!.elements.find((e) => e.type === "learning")).toMatchObject({
    largeObjects: true,
    revealAt: { line: 1 },
  });
  if (kind === "count")
    expect(ep.scenes[2].lines[1].text).toBe("There are three stars.");
});
it("does not silently truncate a counting round", () =>
  expect(() =>
    lessonBoard("count", "1:1", { ...lessonDefaults, count: 8 }),
  ).toThrow(/seven/));
