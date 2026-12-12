import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { fieldBoard, fieldDefaults } from "./field-note";
import { lessonBoard, lessonDefaults } from "./lesson-start";
import { editLineOrder, missingCueWords } from "./line-edits";
const scene = {
  id: "s01",
  lines: [{ text: "one" }, { text: "two" }, { text: "three" }],
  sfx: [{ line: 2, word: "three" }, [1, "pop"]],
  compose: { elements: [{ in: { line: 1, word: "two" } }] },
  direction: { at: { line: 2 } },
  dialogueHolds: [{ line: 1, seconds: 1 }],
  data: { line: 1 },
};
const draft = {
  scenes: [scene],
  score: {
    moments: [
      { scene: "s01", line: 1, toLine: 2 },
      { scene: "s02", line: 1 },
    ],
  },
};
it("rebases timed scene cues and only the selected scene's score", () => {
  const next = editLineOrder(draft, 0, 0, null);
  expect(next.scenes[0]).toMatchObject({
    lines: [{ text: "two" }, { text: "three" }],
    sfx: [{ line: 1, word: "three" }, [1, "pop"]],
    compose: { elements: [{ in: { line: 0 } }] },
    direction: { at: { line: 1 } },
    dialogueHolds: [{ line: 0 }],
    data: { line: 1 },
  });
  expect(next.score.moments).toEqual([
    { scene: "s01", line: 0, toLine: 1 },
    { scene: "s02", line: 1 },
  ]);
  expect(draft.score.moments[0].line).toBe(1);
  expect(scene.direction.at.line).toBe(2);
});
it("keeps moves reversible and refuses orphaned cues or reversed score ranges", () => {
  const next = editLineOrder(draft, 0, 1, 0);
  expect(next.scenes[0].compose.elements[0].in.line).toBe(0);
  expect(editLineOrder(next, 0, 0, 1)).toEqual(draft);
  expect(() => editLineOrder(draft, 0, 1, null)).toThrow(/timed cue/);
  expect(() => editLineOrder(draft, 0, 2, 1)).toThrow(/music cue/);
  expect(() =>
    editLineOrder(
      { ...draft, score: { moments: [{ scene: "s01", toLine: 0 }] } },
      0,
      0,
      null,
    ),
  ).toThrow(/timed cue/);
});
it("calls out missing cue words at the changed line", () => {
  expect(missingCueWords(scene).size).toBe(0);
  expect([
    ...missingCueWords({
      ...scene,
      lines: [{ text: "one" }, { text: "new" }],
    }).get(1)!,
  ]).toEqual(["two"]);
});

it.each(["count", "shapes", "choice"])(
  "keeps the %s answer after the question and response pause",
  (kind) => {
    const { episode } = compileSeries(
      lessonBoard("Play together", "9:16", { ...lessonDefaults, kind }),
    );
    const before = structuredClone(episode.scenes[1]);
    expect(() => editLineOrder(episode, 1, 1, 0)).toThrow(/question first/);
    expect(() => editLineOrder(episode, 1, 0, 1)).toThrow(/question first/);
    expect(episode.scenes[1]).toEqual(before);
  },
);

it("preserves the order of a worked example and allows unrelated narration to move", () => {
  const { episode } = compileSeries(
    fieldBoard("Solve for x", "16:9", { ...fieldDefaults, mode: "math" }),
  );
  expect(() => editLineOrder(episode, 0, 2, 1)).toThrow(/steps in order/);
  expect(() => editLineOrder(episode, 0, 1, 0)).toThrow(/question first/);
  const lines = episode.scenes[0].lines;
  lines.push({ text: "Another example." });
  const moved = editLineOrder(episode, 0, lines.length - 1, 2);
  expect(moved.scenes[0].lines[2].text).toBe("Another example.");
});
