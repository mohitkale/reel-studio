import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { mathInputSchema, mathValue, workedMath } from "./worked-math";
import eq from "../../examples/series/storyboards/math-equation.json";
import area from "../../examples/series/storyboards/math-area.json";
import graph from "../../examples/series/storyboards/math-plot.json";
import { draftSceneTiming } from "./preview";
it("checks precedence, bounded exponents and arithmetic without executing text", () => {
  expect(mathValue("-(x^2) + 4 / (1 + 1) * 3", 2)).toBe(2);
  expect(mathValue("2^-2", 0)).toBe(0.25);
  for (const expr of [
    "1/0",
    "x^20",
    "sin(x)",
    "x.constructor",
    "1 2",
    "()",
    "0^0",
    "(2+3",
    "10000*10000",
  ])
    expect(() => mathValue(expr, 0), expr).toThrow();
});
it("checks the fractional solution, areas and plotted points with their units", () => {
  const read = (s: typeof eq | typeof area | typeof graph) =>
    workedMath(mathInputSchema.parse(s.scenes[0]!.staging.math));
  expect(read(eq).steps[1]!.text).toBe("x = 1/2");
  expect(read(area).steps.at(-1)?.text).toBe("8 + 12 = 20 m²");
  expect(read(graph).plot?.y).toEqual([3, 0, -1, 0, 3]);
  const plot = graph.scenes[0]!.staging.math;
  expect(() =>
    workedMath(mathInputSchema.parse({ ...plot, y: [3, 0, 4, 0, 3] })),
  ).toThrow(/Inconsistent answer/);
  expect(() =>
    workedMath(mathInputSchema.parse({ ...plot, x: [0, 0, 1, 2, 3] })),
  ).toThrow(/increasing/);
  expect(() =>
    workedMath(mathInputSchema.parse({ ...eq.scenes[0]!.staging.math, a: 0 })),
  ).toThrow(/nonzero/);
  expect(
    workedMath(
      mathInputSchema.parse({ ...plot, note: "Try another curve." }),
    ).steps.at(-1),
  ).toMatchObject({ unchecked: true });
});
it("anchors all changes after the question and its response hold", () => {
  for (const source of [eq, area, graph]) {
    const scene = compileSeries(source).episode.scenes[0]!,
      timing = draftSceneTiming(scene);
    expect(
      timing.lines[1]!.start - timing.lines[0]!.end,
    ).toBeGreaterThanOrEqual(2.5);
    const e = scene.compose!.elements[0];
    if (e?.type !== "recipe" || e.recipe !== "worked-board")
      throw new Error("Expected a worked board.");
    expect(e.lesson.steps.map((s) => s.line)).toEqual(
      scene.lines.slice(1).map((_, i) => i + 1),
    );
  }
});
