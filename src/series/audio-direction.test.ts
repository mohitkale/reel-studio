import { it, expect } from "vitest";
import { directSpeech, mixes, readDictionary } from "./audio-direction";
import { episodeSchema } from "./schema";

it("keeps the quieter balanced default in sync and preserves explicit music levels", () => {
  const score = episodeSchema.shape.score;
  expect(mixes.Balanced).toEqual({ musicVolume: 0.33, sfxVolume: 0.62 });
  for (const input of [undefined, { bpm: 100 }])
    expect(score.parse(input)).toMatchObject(mixes.Balanced);
  for (const musicVolume of [0, 0.42, 1])
    expect(score.parse({ musicVolume }).musicVolume).toBe(musicVolume);
});
it("applies whole phrases once while keeping captions, IPA and existing overrides", () => {
  const scenes = [
    {
      lines: [
        { text: "C++ and SQL Server, MySQL, SQL." },
        { text: "SQL", say: "custom" },
        { text: "SQL", ipa: "keep" },
      ],
    },
  ];
  const result = directSpeech(
    scenes,
    "C++ = C plus plus\nSQL = sequel\nSQL Server = SQL database",
  );
  expect(result.changed).toEqual([
    "C plus plus and SQL database, MySQL, sequel.",
  ]);
  expect(result.skipped).toBe(2);
  expect(result.next[0].lines![0].text).toBe(scenes[0].lines[0].text);
  expect(scenes[0].lines[0].say).toBeUndefined();
});
it("rejects incomplete and conflicting entries", () => {
  expect(() => readDictionary("SQL")).toThrow(/both sides/);
  expect(() => readDictionary("A=a\nA=b")).toThrow(/one pronunciation/);
});
