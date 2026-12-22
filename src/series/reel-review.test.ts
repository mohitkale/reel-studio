import { expect, it } from "vitest";
import { creatorReel, reelExample } from "./creator-reel";
import { openingChoices, reelAdvice } from "./reel-review";

it("compares two openings without losing the cast, newlines or original", () => {
  const text = "Ana: Last night, I made a mistake.\r\nBob: What happened?";
  const [a, b] = openingChoices(text, "I lost $10.", 1.1);
  expect(a.script).toBe(text);
  expect(b.script).toBe("Ana: I lost $10.\r\nBob: What happened?");
  expect(b.seconds).toBeLessThan(a.seconds);
});

it("finds placeholders, repeated speech, text-only cuts and an empty music bed despite a volume setting", () => {
  const cut = creatorReel({ ...reelExample("tutorial"), script: "Wait.\nWait.\nDone.", energy: "Voice only" });
  cut.score.musicVolume = 1;
  cut.scenes[0]!.compose!.elements = [{ type: "recipe", recipe: "title-card", title: "Scene 1" }];
  const notes = reelAdvice(cut).join(" ");
  for (const text of ["placeholder", "repeats an earlier", "plain title cards", "No backing"])
    expect(notes).toContain(text);
  expect(reelAdvice(creatorReel(reelExample("montage")))).toEqual([]);
  expect(reelAdvice({ scenes: null })).toEqual([]);
});
