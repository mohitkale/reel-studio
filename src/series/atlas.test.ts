// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { atlasMapSchema, resolveStop } from "./atlas";

const seed = {
  dataset: "natural-earth-5.1.2",
  title: "Field trip",
  projection: "equirectangular",
  center: [0, 0],
  zoom: 1,
  regions: ["MLT"],
  stops: [],
};
function draw(input: object) {
  const map = atlasMapSchema.parse({ ...seed, ...input });
  const ctx = { window: {} } as {
    window: {
      COMPOSE_ELEMENTS?: Record<
        string,
        { markup(e: unknown, p: string, h: unknown): string }
      >;
    };
  };
  for (const file of ["atlas-geometry", "geo-map"])
    runInNewContext(
      readFileSync("src/series/compose/" + file + ".js", "utf8"),
      ctx,
    );
  return ctx.window.COMPOSE_ELEMENTS!["geo-map"]!.markup(
    { map: { ...map, stops: map.stops.map(resolveStop) }, w: 1006, h: 600 },
    "a",
    { esc: (s: string) => s },
  );
}
describe("Natural Earth local atlas", () => {
  it("resolves stable IDs and coordinates, requires a selection for ambiguous names", () => {
    expect(resolveStop({ place: "Valletta" }).point).toEqual([
      14.514711, 35.899732,
    ]);
    expect(() => resolveStop({ place: "Vancouver" })).toThrow(
      /1159149217.*1159151555/,
    );
    expect(resolveStop({ place: "1159151555" }).point).toEqual([
      -123.12359, 49.275362,
    ]);
    expect(() => draw({ stops: [{ place: "invented city" }] })).toThrow(
      /Unknown place/,
    );
  });
  it("enforces zoom, coordinate and region bounds", () => {
    for (const invalid of [
      { zoom: 0 },
      { zoom: 49 },
      { center: [181, 0] },
      { center: [0, 91] },
      { regions: ["N/A"] },
    ])
      expect(() => draw(invalid)).toThrow();
  });
  it("uses both projections and keeps the antipodal seam out of the route", () => {
    const stops = [
      { point: [179, 60], label: "A" },
      { point: [-179, 60], label: "B" },
    ];
    const latitude = (projection: string) =>
      Number(
        draw({ stops, projection }).match(
          /data-stop="0" cx="[^"]+" cy="([^"]+)"/,
        )![1],
      );
    expect(latitude("equirectangular") - latitude("mercator")).toBeCloseTo(
      (((Math.log(Math.tan((Math.PI * 5) / 12)) * 180) / Math.PI - 60) * 1000) /
        360,
    );
    const frame = draw({ stops, center: [180, 60], zoom: 10 });
    const x = [...frame.matchAll(/data-stop="\d" cx="([^"]+)"/g)].map((m) =>
      Number(m[1]),
    );
    expect(x[1]! - x[0]!).toBeCloseTo((2 * 10000) / 360);
    for (const leg of frame.matchAll(
      /data-leg="1" d="M([-\d.]+) [-\d.]+L([-\d.]+)/g,
    ))
      expect(Math.abs(Number(leg[1]) - Number(leg[2]))).toBeLessThan(56);
  });
  it("retains the island and places coincident labels in separate boxes, with a full stop list", () => {
    const frame = draw({
      center: [14.5, 35.9],
      zoom: 48,
      stops: ["Landing", "Workshop", "Museum", "Pier", "Hill"].map((label) => ({
        point: [14.5, 35.9],
        label,
      })),
    });
    expect(frame).toMatch(/data-region="MLT" d="M/);
    const rects = [
      ...frame.matchAll(
        /data-map-label><rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g,
      ),
    ].map((m) => m.slice(1).map(Number));
    expect(rects.length).toBeGreaterThan(1);
    for (const [i, [x, y, w, h]] of rects.entries())
      for (const [a, b, c, d] of rects.slice(i + 1))
        expect(
          x! < a! + c! && a! < x! + w! && y! < b! + d! && b! < y! + h!,
        ).toBe(false);
    expect(frame).toContain("5. Hill");
  });
});
