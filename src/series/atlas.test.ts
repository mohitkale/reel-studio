// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import pacific from "../../examples/series/storyboards/vector-atlas.json";
import { SERIES_ASPECTS } from "./aspect";
import { atlasMapSchema, resolveStop, searchPlaces } from "./atlas";
import { compileSeries } from "./compile";
import { frameBox } from "./compose/recipes-packs";
import { formatComposition } from "./formats";

const seed = {
  dataset: "natural-earth-5.1.2",
  title: "Field trip",
  projection: "equirectangular",
  center: [0, 0],
  zoom: 1,
  regions: ["MLT"],
  stops: [],
};
function draw(input: object, { w, h } = { w: 1006, h: 600 }) {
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
    { map: { ...map, stops: map.stops.map(resolveStop) }, w, h },
    "a",
    { esc: (s: string) => s },
  );
}
function visiblePins(frame: string, count: number) {
  const [, w, h] = frame.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
  const pins = [
    ...frame.matchAll(/data-stop="\d+" cx="([^"]+)" cy="([^"]+)"/g),
  ];
  expect(pins).toHaveLength(count);
  return pins.map(([, x, y]) => {
    expect(Number(x)).toBeGreaterThan(9);
    expect(Number(x)).toBeLessThan(Number(w) - 9);
    expect(Number(y)).toBeGreaterThan(9);
    expect(Number(y)).toBeLessThan(Number(h) - 9);
    return Number(x) / Number(w);
  });
}
describe("Natural Earth local atlas", () => {
  it("keeps saved city spellings distinct while allowing accent-free search", () => {
    for (const [place, id] of [
      ["Kōchi", "1159149935"],
      ["Kochi", "1159150009"],
      ["San Jose", "1159150479"],
      ["San José", "1159150849"],
    ] as const) {
      const saved = resolveStop({ place: id });
      expect(resolveStop({ place })).toEqual(saved);
      expect(
        resolveStop({ place: place.toUpperCase().normalize("NFD") }),
      ).toEqual(saved);
    }
    expect(searchPlaces("San Jose").map((p) => p.region)).toEqual([
      "USA",
      "CRI",
    ]);
    expect(resolveStop({ place: "San Jose", region: "CRI" }).label).toBe(
      "San José",
    );
    expect(resolveStop({ place: "Zurich" }).label).toBe("Zürich");
  });

  it("narrows city names by region and still requires an ID within the same region", () => {
    expect(searchPlaces("vancouver", "CAN").map((p) => p.id)).toEqual([
      "1159151555",
    ]);
    const hit = searchPlaces("vancou", "CAN")[0]!;
    hit.point[0] = 0;
    expect(() => resolveStop({ place: "vancou", region: "CAN" })).toThrow();
    expect(resolveStop({ place: "Vancouver", region: "CAN" }).point).toEqual([
      -123.12359, 49.275362,
    ]);
    expect(
      searchPlaces("Suzhou", "CHN")
        .map((p) => p.id)
        .sort(),
    ).toEqual(["1159149145", "1159149795"]);
    expect(() => resolveStop({ place: "Suzhou", region: "CHN" })).toThrow(
      /Ambiguous/,
    );
    expect(() => resolveStop({ place: "1159151555", region: "USA" })).toThrow();
    expect(searchPlaces("Made up city")).toEqual([]);
  });

  it("reopens the Pacific example offline with two disambiguated cities and a named coordinate", () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      throw new Error("Offline");
    });
    try {
      const board = structuredClone(pacific);
      const maps = board.scenes.map((s) => s.staging.compose.elements[0]!.map);
      const stops = [
        { place: "Suva" },
        { point: [180, -16], label: "Notebook" },
        { place: "Apia" },
      ];
      const cities = [
        { place: "Vancouver", region: "CAN" },
        { place: "1159149795" },
      ];
      Object.assign(maps[0]!, { fit: "auto", stops });
      Object.assign(maps[2]!, { fit: "route", stops: cities });
      const { episode } = compileSeries(board);
      const reopened = compileSeries(
        JSON.parse(JSON.stringify(episode)),
      ).episode;
      expect(reopened).toEqual(episode);
      const plans = reopened.scenes.map((s) =>
        formatComposition(s, reopened.episode.aspect),
      );
      expect(plans[0]).toContain('"point":[180,-16]');
      expect(plans[2]).toContain('"point":[-123.12359,49.275362]');
      expect(plans[2]).toContain('"point":[116.976943,33.638057]');
      for (const plan of plans)
        expect(plan).toContain('"dataset":"natural-earth-5.1.2"');
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });

  it.each(SERIES_ASPECTS)(
    "fits the short Pacific span and keeps eight crowded stops in the key at %s",
    (aspect) => {
      const box = frameBox(aspect);
      const stops = [{ place: "Suva" }, { place: "Apia" }];
      const [a, b] = visiblePins(draw({ fit: "route", stops }, box), 2);
      expect(a).toBeLessThan(0.5);
      expect(b).toBeGreaterThan(0.5);
      const crowded = Array.from({ length: 8 }, (_, i) => ({
        place: "Valletta",
        label: "Visit " + (i + 1),
      }));
      const frame = draw({ fit: "auto", stops: crowded }, box);
      visiblePins(frame, 8);
      for (const [i, s] of crowded.entries())
        expect(frame).toContain(`${i + 1}. ${s.label}`);
      expect(() =>
        draw({ fit: "auto", stops: [...crowded, stops[0]] }, box),
      ).toThrow();
    },
  );

  it("includes an island highlight away from a stop and clamps a polar point", () => {
    const island = draw({
      fit: "auto",
      stops: [{ point: [24, 36], label: "Offshore" }],
    });
    expect(island).toMatch(/data-region="MLT" d="M/);
    visiblePins(island, 1);
    const pole = draw({
      fit: "route",
      projection: "mercator",
      stops: [{ point: [0, 90], label: "North" }],
    });
    expect(visiblePins(pole, 1)[0]).toBeCloseTo(0.5);
    expect(pole).not.toMatch(/NaN|Infinity/);
  });

  it("keeps the original manual frame by default and lists offscreen stops", () => {
    const manual = { center: [0, 0], zoom: 48, stops: [{ place: "Suva" }] };
    const frame = draw({ ...manual, fit: "manual" });
    expect(frame).toEqual(draw(manual));
    expect(frame).toContain("1. Suva");
  });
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
