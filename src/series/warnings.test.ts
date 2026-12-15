import { repairCue } from "./cue-repair";
import { describe, expect, it } from "vitest";

import { cueWordMatches } from "./warnings";

describe("cue word matches (M8.6)", () => {
  it("counts whole words and sees a match inside a longer word", () => {
    expect(cueWordMatches("a cloud and a sad cloud", "cloud")).toEqual({
      whole: 2,
      insideWord: false,
    });
    expect(cueWordMatches("so happy, the app works", "app")).toEqual({
      whole: 1,
      insideWord: true,
    });
    expect(cueWordMatches("Amazon's warehouse", "Amazon")).toEqual({
      whole: 1,
      insideWord: false,
    });
    // a cue that starts with punctuation needs no boundary before it
    expect(cueWordMatches("Why? Any idea?", "? Any")).toEqual({
      whole: 1,
      insideWord: false,
    });
    expect(cueWordMatches("next word, then words", "word").whole).toBe(1);
  });
});

it("offers an undoable first-match repair without changing offsets or unrelated data", () => {
  const draft = {
    scenes: [
      {
        lines: [{ text: "The cat sat. The cat slept." }],
        compose: {
          elements: [{ in: { line: 0, word: "The cat", offset: 0.2 } }],
        },
      },
    ],
  };
  const path = "scenes.0.compose.elements.0.in.word";
  const fixed = repairCue(draft, path)!;
  expect(fixed.phrase).toBe("The cat sat.");
  expect(draft.scenes[0]!.compose.elements[0]!.in.word).toBe("The cat");
  expect(fixed.apply().scenes[0]!.compose.elements[0]!.in.offset).toBe(0.2);
  expect(repairCue(fixed.apply(), path)).toBeUndefined();
  expect(repairCue(draft, "scenes.0.__proto__.word")).toBeUndefined();
});
