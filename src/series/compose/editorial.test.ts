import { expect, it } from "vitest";
import fixture from "../../../examples/series/storyboards/print-room-notes.json";
import { compileSeries } from "../compile";
import { expandSceneRecipes } from "./recipes";
import { editorialTreatments } from "./editorial-schema";
import { recipeSchema, elementSchema } from "./schema";
it("expands six treatments inside each frame and preserves values, units, exact text and cue", () => {
  const { episode } = compileSeries(fixture);
  for (const aspect of ["16:9", "1:1", "9:16"] as const) {
    const treatments = episode.scenes
      .slice(0, 6)
      .map((s) =>
        elementSchema.parse(expandSceneRecipes(s, aspect)?.elements?.[0]),
      );
    expect(
      treatments.map((e) => e.type === "editorial" && e.treatment),
    ).toEqual(editorialTreatments);
    expect(treatments[2]).toMatchObject({
      excerpt: "The tray held 12 blue sheets and 8 cream sheets.",
      highlight: "8 cream sheets",
      emphasizeAt: { line: 0, offset: 0.55 },
    });
    expect(treatments[3]).toMatchObject({
      items: [
        { value: 12, unit: "sheets" },
        { value: 8, unit: "sheets" },
      ],
    });
  }
});
it("rejects paraphrased highlights, mismatched sources and incomparable chart units", () => {
  const quote = fixture.scenes[2]!.staging.compose!.elements[0]!;
  expect(
    recipeSchema.safeParse({ ...quote, highlight: "Eight sheets" }).success,
  ).toBe(false);
  const changed = structuredClone(fixture);
  Object.assign(changed.scenes[2]!.staging.compose!.elements[0]!, {
    excerpt: "Changed 8 cream sheets.",
  });
  expect(() => compileSeries(changed)).toThrow(/verbatim/);
  expect(
    recipeSchema.safeParse({
      ...quote,
      recipe: "chart-annotation",
      items: [
        { label: "A", unit: "cm", value: 3 },
        { label: "B", unit: "mm", value: 3 },
      ],
    }).success,
  ).toBe(false);
});
