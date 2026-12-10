// @vitest-environment node
import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { redactCaseSource } from "./case-files";
import { readFileSync } from "node:fs";
import { draftSceneTiming } from "./preview";
const read = (id = "case-lost-stamp") =>
  JSON.parse(
    readFileSync("examples/series/storyboards/" + id + ".json", "utf8"),
  );
it("withholds private clue text from compiled lines, visuals and saved authoring metadata", () => {
  const input = read(),
    cf = input.scenes[1].staging.caseFile;
  cf.clues.find((c: { redacted?: boolean }) => c.redacted).text =
    "Synthetic confidential observation";
  const prior = JSON.stringify(input),
    publicBoard = redactCaseSource(input);
  expect(JSON.stringify(publicBoard)).not.toContain("confidential");
  expect(JSON.stringify(compileSeries(input))).not.toContain("confidential");
  expect(JSON.stringify(input)).toEqual(prior);
  input.scenes[0].narration = "Synthetic confidential observation";
  expect(() => compileSeries(input)).toThrow(/public field/);
});
it("rechecks clue order and rejects unavailable links, premature answers and child presets", () => {
  const edits = [
    (d: ReturnType<typeof read>) =>
      d.scenes[1].staging.caseFile.clues.reverse(),
    (d: ReturnType<typeof read>) =>
      (d.scenes[1].staging.caseFile.solution.clues = ["withheld"]),
    (d: ReturnType<typeof read>) => (d.scenes[0].narration = "Drawer three"),
    (d: ReturnType<typeof read>) => (d.pack.id = "preschool-counting"),
  ];
  for (const edit of edits) {
    const d = read();
    edit(d);
    expect(() => compileSeries(d)).toThrow();
  }
});
it("keeps answers on their own spoken cue after the configured hold and requires verified evidence", () => {
  for (const name of [
    "case-lost-stamp",
    "case-shelf-order",
    "case-water-log",
  ]) {
    const d = read(name),
      scene = compileSeries(d).episode.scenes[1]!,
      cf = d.scenes[1].staging.caseFile;
    const timing = draftSceneTiming(scene),
      last = scene.lines.length - 1;
    expect(
      timing.lines[last]!.start - timing.lines[last - 1]!.end,
    ).toBeGreaterThanOrEqual(cf.hold - 0.001);
    expect(
      scene.lines
        .slice(0, last)
        .map((l) => l.text)
        .join(" "),
    ).not.toContain(cf.solution.answer);
    expect(scene.lines[last]!.text).toContain(cf.solution.answer);
  }
  const d = read("case-water-log");
  d.pack.evidence.reviewedClaims = [];
  expect(() => compileSeries(d)).toThrow(/Unverified/);
});
