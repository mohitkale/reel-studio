import { expect, it } from "vitest";
import { fieldBoard, fieldDefaults } from "./field-note";
import { compileSeries } from "./compile";
import { seriesBibliography } from "./evidence";
it.each(["chart", "history"])("keeps the source with the %s", (mode) => {
  const e = compileSeries(
    fieldBoard("Log", "9:16", { ...fieldDefaults, mode, reviewed: true }),
  ).episode;
  expect(seriesBibliography(e).bibliography[0].excerpt).toBe(
    fieldDefaults.excerpt,
  );
  expect(e.scenes[1].evidence?.claims).toEqual(["observation"]);
});
it("rejects unreviewed evidence and missing numbers", () => {
  expect(() => fieldBoard("Log", "1:1", fieldDefaults)).toThrow(/claim/);
  expect(() =>
    fieldBoard("Log", "1:1", { ...fieldDefaults, reviewed: true, a: "" }),
  ).toThrow(/number/);
});
it("checks the expected solution before teaching it", () => {
  const lesson = (answer: string) =>
    compileSeries(
      fieldBoard("Math", "16:9", { ...fieldDefaults, mode: "math", answer }),
    );
  expect(lesson("0.5").episode.scenes[0].lines.length).toBeGreaterThan(1);
  expect(() => lesson("2")).toThrow();
});
