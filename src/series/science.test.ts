// @vitest-environment node
import { expect, it } from "vitest";
import planets from "../../examples/series/storyboards/scale-planets.json";
import zoom from "../../examples/series/storyboards/scale-workshop.json";
import particles from "../../examples/series/storyboards/scale-particles.json";
import { scienceSchema, scienceModel } from "./science";
import { compileSeries } from "./compile";
it("uses a consistent length unit, full-precision ratio and independent extreme-scale legend", () => {
  const p = scienceModel(
    scienceSchema.parse(planets.scenes[0]!.staging.science),
  );
  expect(p.steps[1]!.marks[1]!.ratio).toBeCloseTo(3389.5 / 6371.0084, 10);
  expect(p.steps[1]!.detail).toBe("0.532× the largest length");
  const z = scienceModel(scienceSchema.parse(zoom.scenes[0]!.staging.science));
  expect(z.steps[2]!.detail).toBe("Magnification 20000×");
  expect(z.steps[2]!.marks.map((v) => v.ratio)).toEqual([20000, 500, 1]);
  expect(z.steps[0]!.marks[2]!.label).toContain("0.0001 m");
  const reversed = structuredClone(zoom);
  reversed.scenes[0]!.staging.science.objects.reverse();
  expect(() => compileSeries(reversed)).toThrow(/larger to smaller/);
});
it("pins particle tracks to seed and gives every sampled state a line in both motion settings", () => {
  const s = scienceSchema.parse(particles.scenes[0]!.staging.science),
    model = scienceModel(s);
  expect(model).toEqual(scienceModel(s));
  expect(model.particles).toHaveLength(6);
  if (s.kind !== "particles") throw Error("missing particles");
  expect(scienceModel({ ...s, seed: 34 }).particles).not.toEqual(
    model.particles,
  );
  for (const p of model.particles) {
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.y).toBeLessThan(1);
  }
  for (const motion of ["full", "reduced"]) {
    const e = compileSeries({
      ...particles,
      pack: { ...particles.pack, motion },
    }).episode.scenes[0]!;
    expect(e.lines.slice(1).map((l) => l.text)).toEqual(
      model.steps.map((s) => s.caption + ". " + s.detail + "."),
    );
    expect(e.compose!.elements[0]).toMatchObject({
      reduced: motion === "reduced",
    });
  }
  expect(() => scienceSchema.parse({ ...s, count: 300 })).toThrow();
  expect(() => scienceSchema.parse({ ...s, times: [0, 3, 2] })).toThrow();
});
