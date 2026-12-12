// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import geo from "../../examples/series/storyboards/geo-story.json";
import { atlasMapSchema, resolveStop } from "./atlas";
import { frameBox } from "./compose/recipes-packs";

interface Renderer {
  markup(element: unknown, prefix: string, helpers: unknown): string;
  setup(
    root: HTMLElement,
    element: unknown,
    timing: unknown,
  ): (time: number) => void;
}
const ctx: {
  window: { COMPOSE_ELEMENTS?: Record<string, Renderer> };
  document: Document;
} = { window: {}, document };
for (const file of ["atlas-geometry", "geo-data", "geo-map"])
  runInNewContext(readFileSync(`src/series/compose/${file}.js`, "utf8"), ctx);
const renderer = ctx.window.COMPOSE_ELEMENTS!["geo-map"]!;

const first = "2026-01-01";
const second = "2026-02-01";
const table = {
  sourceId: "synthetic-survey",
  sha256: "a".repeat(64),
  unit: "people/km²",
  rows: [
    { region: "FJI", date: first, value: 25 },
    { region: "WSM", date: first, value: 0 },
    { region: "VUT", date: first, value: null },
    { region: "FJI", date: second, value: 25 },
    { region: "VUT", date: second, value: 100 },
  ],
};
const input = {
  ...geo.scenes[0]!.staging.map,
  center: [179, -16],
  zoom: 6,
  measure: "density",
  data: table,
};
function draw(edit: object = {}) {
  const map = atlasMapSchema.parse({ ...input, ...edit });
  const element = {
    ...frameBox("9:16"),
    map: { ...map, stops: map.stops.map(resolveStop) },
  };
  const root = document.createElement("div");
  root.innerHTML = renderer.markup(element, "atlas", { esc: (s: string) => s });
  const seek = renderer.setup(root, element, {
    tIn: 0,
    tOut: 8,
    DUR: 8,
    T: (t: number) => t,
  });
  seek(0);
  return {
    root,
    seek,
    legend: root.querySelector<HTMLElement>("[data-geo-legend]"),
    region: (code: string) =>
      root.querySelector<SVGElement>(`[data-region="${code}"]`)!,
    point: (label: string) =>
      root.querySelector<SVGCircleElement>(`[data-point="${label}"]`)!,
  };
}

it("keeps the population density scale and colors across dates and marks missing observations", () => {
  const a = draw();
  const b = draw({ date: second });
  for (const panel of [a, b]) {
    expect(panel.legend?.dataset.min).toBe("0");
    expect(panel.legend?.dataset.max).toBe("100");
    expect(panel.legend?.textContent).toMatch(/density/i);
    expect(panel.legend?.textContent).toContain(table.unit);
    expect(panel.legend?.textContent).toContain(table.sourceId);
    expect(panel.legend?.textContent).toMatch(/missing/i);
  }
  expect(a.legend?.textContent).toContain(first);
  expect(b.legend?.textContent).toContain(second);
  expect(a.region("FJI").getAttribute("fill")).toBe(
    b.region("FJI").getAttribute("fill"),
  );
  expect(a.region("WSM").dataset.value).toBe("0");
  expect(a.region("VUT").dataset.value).toBe("missing");
  expect(a.region("VUT").getAttribute("fill")).toMatch(/^url\(#/);
  expect(a.region("WSM").getAttribute("fill")).not.toBe(
    a.region("VUT").getAttribute("fill"),
  );
  expect(b.region("WSM").dataset.value).toBe("missing");
});

it("uses a signed anomaly scale with an accessible zero and outlier", () => {
  const data = {
    ...table,
    unit: "°C",
    rows: [
      { region: "FJI", date: first, value: -2 },
      { region: "VUT", date: first, value: 0 },
      { region: "WSM", date: first, value: 90 },
      { region: "TON", date: first, value: null },
    ],
  };
  const { legend, region } = draw({ measure: "anomaly", data });
  expect(legend?.dataset.min).toBe("-90");
  expect(legend?.dataset.max).toBe("90");
  expect(legend?.textContent).toMatch(/anomaly/i);
  expect(legend?.textContent).toContain("°C");
  for (const [id, value] of [
    ["VUT", "0"],
    ["WSM", "90"],
  ] as const) {
    const swatch = legend?.querySelector<HTMLElement>(
      `[data-swatch][data-value="${value}"]`,
    );
    expect(swatch?.dataset.color).toBe(region(id).getAttribute("fill"));
  }
  expect(region("FJI").dataset.value).toBe("-2");
  expect(region("FJI").getAttribute("aria-label")).toContain("-2 °C");
  expect(region("TON").dataset.value).toBe("missing");
  expect(region("TON").getAttribute("aria-label")).toMatch(/missing/i);
  expect(legend?.getAttribute("aria-label")).toContain("FJI -2");
});

it.each([0, 7, null])("keeps constant readings finite for %s", (value) => {
  const data = {
    ...table,
    unit: "people",
    rows: ["FJI", "WSM"].map((region) => ({ region, date: first, value })),
  };
  const { root, legend, region } = draw({ measure: "total", data });
  expect(legend?.textContent).toMatch(/total/i);
  expect(region("FJI").getAttribute("fill")).toBe(
    region("WSM").getAttribute("fill"),
  );
  expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
});

it("projects point intensity with the same moving map as the stop and preserves a gap", () => {
  const station = { point: [178.44, -18.14], label: "Suva" };
  const data = {
    ...table,
    unit: "°C",
    rows: [
      { ...station, date: first, value: -2 },
      { point: [-172, -14], label: "Apia", date: first, value: null },
    ],
  };
  const { root, point, seek } = draw({
    data,
    measure: "anomaly",
    stops: [station],
    camera: [
      { kind: "zoom", at: 1, dur: 2, zoom: 15 },
      { kind: "pan", at: 3, dur: 2, center: [-179, -16] },
    ],
  });
  const stop = root.querySelector("[data-stop]")!;
  for (const t of [0, 2, 3, 4, 5, 1]) {
    seek(t);
    const reading = point("Suva");
    for (const key of ["cx", "cy"])
      expect(Number(reading.getAttribute(key))).toBeCloseTo(
        Number(stop.getAttribute(key)),
      );
    expect(Number(reading.getAttribute("r"))).toBeGreaterThan(0);
    expect(reading.getAttribute("aria-label")).toContain("Suva");
    expect(point("Apia").dataset.value).toBe("missing");
  }
});

it("rejects unsampled dates and leaves the legacy categorical map alone", () => {
  expect(
    atlasMapSchema.safeParse({ ...input, date: "2026-03-01" }).success,
  ).toBe(false);
  expect(
    atlasMapSchema.safeParse({
      ...input,
      data: { ...table, rows: [{ region: "FJI", date: first, value: -1 }] },
    }).error?.issues[0]?.path,
  ).toEqual(["data", "rows", 0, "value"]);
  expect(atlasMapSchema.safeParse({ ...input, data: undefined }).success).toBe(
    false,
  );
  const categorical = draw({ data: undefined, measure: undefined });
  expect(categorical.legend).toBeNull();
  expect(categorical.region("FJI").getAttribute("fill")).toBe("#dbab60");
});
