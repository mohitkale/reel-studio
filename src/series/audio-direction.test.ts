import { it, expect } from "vitest";
import { directSpeech, readDictionary } from "./audio-direction";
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
