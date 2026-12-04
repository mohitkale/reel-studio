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
