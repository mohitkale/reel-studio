import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { episodeSchema } from "./schema";
import { draftSceneTiming } from "./preview";
import { practiceGlyphs } from "./practice";
import fonts from "./practice-fonts.json";
import vocab from "../../examples/series/storyboards/practice-vocabulary.json";
import dialogue from "../../examples/series/storyboards/practice-dialogue.json";
import quiz from "../../examples/series/storyboards/practice-concept.json";
it("preserves supplied translation, pronunciation, repetitions and response time", () => {
  const s = compileSeries(vocab).episode.scenes[0]!,
    t = draftSceneTiming(s);
  const i = s.lines.findIndex((l) => l.text === "ventana");
  expect(s.lines.slice(i, i + 2)).toEqual([
    { text: "ventana", say: "ven tah nah", who: undefined },
    { text: "ventana", say: "ven tah nah", who: undefined },
  ]);
  expect(t.lines[i]!.start - t.lines[i - 1]!.end).toBeGreaterThanOrEqual(3);
  const b = structuredClone(vocab);
  b.scenes[0]!.staging.practice.hold = 5;
  b.scenes[0]!.staging.practice.translation = "Donaudampfschifffahrt";
  const edited = compileSeries(b).episode;
  expect(edited.scenes[0]!.dialogueHolds?.[0]!.seconds).toBe(5);
  expect(edited.episode.noCaps).toEqual([]);
});
it("uses the two local speakers and rejects unavailable voices, languages and glyphs", () => {
  const s = compileSeries(dialogue).episode.scenes[0]!;
  expect(
    s.lines
      .filter(
        (x) =>
          x.text === "May I borrow a pencil?" ||
          x.text === "Of course. Here you go.",
      )
      .map((l) => l.who),
  ).toEqual(["ana", "bob"]);
  expect(() =>
    compileSeries({
      ...vocab,
      pack: { ...vocab.pack, practiceFallback: undefined },
    }),
  ).toThrow(/fallback/i);
  expect(() =>
    compileSeries({ ...quiz, voice: { voiceId: "af_unknown" } }),
  ).toThrow(/installed/);
  expect(() =>
    compileSeries({
      ...vocab,
      scenes: [
        {
          ...vocab.scenes[0],
          staging: {
            practice: { ...vocab.scenes[0]!.staging.practice, translation: "" },
          },
        },
      ],
    }),
  ).toThrow(/translation/);
  const ep = compileSeries(quiz).episode;
  ep.scenes[0]!.lines[0]!.text = "🪻";
  expect(episodeSchema.safeParse(ep).success).toBe(false);
  expect(practiceGlyphs("café हिंदी")).toEqual([]);
  for (const [name, font] of Object.entries(fonts))
    expect(
      createHash("sha256")
        .update(readFileSync("src/series/glimpse/kit/fonts/" + name))
        .digest("hex"),
    ).toBe(font.sha256);
});
