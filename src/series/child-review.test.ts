import { expect, it } from "vitest";
import pass from "../../examples/series/storyboards/count-stars.json";
import fail from "../../examples/series/review/preschool-needs-edits.json";
import { compileSeries } from "./compile";
import { reviewChildEpisode } from "./child-review";
import { draftSceneTiming } from "./preview";
it("passes original local activities and resolves explicit reading and response holds", () => {
  const e = compileSeries({
    ...pass,
    pack: { ...pass.pack, childPacing: { readingHold: 2, answerHold: 10 } },
  }).episode;
  expect(e.audience).toBe("preschool");
  expect(reviewChildEpisode(e).ok).toBe(true);
  const s = e.scenes[1]!,
    t = draftSceneTiming(s);
  expect(s.tail).toBe(2);
  expect(t.lines[1]!.start - t.lines[0]!.end).toBeGreaterThanOrEqual(10);
});
it("reports scene and editing advice for individual audience, provenance and motion issues", () => {
  const e = compileSeries(fail).episode;
  const before = JSON.stringify(e);
  const r = reviewChildEpisode(e);
  expect(r.ok).toBe(false);
  expect(r.findings.map((f) => f.rule)).toEqual(
    expect.arrayContaining([
      "abrupt-cut",
      "small-text",
      "low-contrast",
      "answer-spoiler",
      "response-hold",
      "rapid-pulses",
      "engagement",
      "personal-details",
      "external-link",
      "character-provenance",
    ]),
  );
  expect(
    r.findings.every(
      (f) => f.scene && f.path.startsWith("/scenes/") && f.suggestion,
    ),
  ).toBe(true);
  expect(JSON.stringify(e)).toBe(before);
});
