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
for (const file of ["atlas-geometry", "geo-data", "geo-flow", "geo-map"])
  runInNewContext(readFileSync(`src/series/compose/${file}.js`, "utf8"), ctx);
const renderer = ctx.window.COMPOSE_ELEMENTS!["geo-map"]!;
const base = {
  ...geo.scenes[0]!.staging.map,
  style: "dark",
  center: [-177, -16],
  zoom: 17,
};
const flow = {
  kind: "trade",
  unit: "crates",
  at: 1,
  dur: 2,
  links: [
    { from: 0, to: 1, amount: 250 },
    { from: 1, to: 0, amount: 90 },
  ],
};
const from = "2026-01-01",
  middle = "2026-01-06",
  to = "2026-02-01";
const data = {
  sourceId: "synthetic-weather",
  unit: "°C",
  sha256: "a".repeat(64),
  rows: [
    { date: to, region: "FJI", value: 0 },
    { date: from, region: "FJI", value: -4 },
    { date: from, region: "WSM", value: 3 },
    { date: middle, region: "FJI", value: null },
    { date: to, region: "WSM", value: 12 },
  ],
};
const playback = { from, to, at: 1, secondsPerDate: 2 };
const weather = { data, playback, measure: "anomaly" };

function render(edit: object) {
  const map = atlasMapSchema.parse({ ...base, ...edit });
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
  const flowAt = (i: number) =>
    root.querySelector<SVGPathElement>(`[data-flow="${i}"]`)!;
  const value = (id: string) =>
    root.querySelector<SVGElement>(`[data-region="${id}"]`)?.dataset.value;
  return { root, seek, flowAt, value };
}

it.each(["trade", "migration", "transport"])(
  "draws two directional %s weights across the date line and unwinds cleanly",
  (kind) => {
    const { root, seek, flowAt } = render({ flow: { ...flow, kind } });
    const key = root.querySelector("[data-flow-key]")!;
    expect(key.textContent?.toLowerCase()).toContain(kind);
    expect(key.textContent).toMatch(/Illustrative/i);
    expect(key.textContent).toContain("1s–3s");
    expect(key.textContent).toContain(flow.unit);
    expect(key.textContent).toContain("1→2 250");
    expect(key.textContent).toContain("2→1 90");
    seek(0);
    expect(flowAt(0).dataset.progress).toBe("0");
    seek(2);
    expect(Number(flowAt(0).dataset.progress)).toBeCloseTo(0.5);
    expect(flowAt(0).dataset.amount).toBe("250");
    expect(flowAt(1).dataset.amount).toBe("90");
    expect(Number(flowAt(0).getAttribute("stroke-width"))).toBeGreaterThan(
      Number(flowAt(1).getAttribute("stroke-width")),
    );
    expect(flowAt(0).getAttribute("d")).not.toEqual(
      flowAt(1).getAttribute("d"),
    );
    const arrows = root.querySelectorAll("[data-flow-arrow]");
    expect(arrows.length).toBeGreaterThanOrEqual(2);
    const halfway = root.querySelector("[data-flows]")!.innerHTML;
    seek(8);
    expect(flowAt(0).dataset.progress).toBe("1");
    expect(flowAt(0).getAttribute("aria-label")).toContain("Suva → Apia");
    for (const [i, link] of flow.links.entries()) {
      const path = flowAt(i)
        .getAttribute("d")!
        .replace(/[MQ]/g, "")
        .split(" ")
        .map(Number);
      for (const [offset, index] of [
        [0, link.from],
        [4, link.to],
      ] as const) {
        const pin = root.querySelector(`[data-stop="${index}"]`)!;
        expect(path[offset]).toBeCloseTo(Number(pin.getAttribute("cx")));
        expect(path[offset + 1]).toBeCloseTo(Number(pin.getAttribute("cy")));
      }
    }
    seek(2);
    expect(root.querySelector("[data-flows]")!.innerHTML).toEqual(halfway);
  },
);

it("steps only through observed dates, preserves missing readings and reverses on a stable scale", () => {
  const { root, seek, value } = render(weather);
  const legend = root.querySelector<HTMLElement>("[data-geo-legend]")!;
  for (const [time, date, fiji, samoa] of [
    [0, from, "-4", "3"],
    [2.99, from, "-4", "3"],
    [3, middle, "missing", "missing"],
    [4.99, middle, "missing", "missing"],
    [5, to, "0", "12"],
    [8, to, "0", "12"],
    [3.5, middle, "missing", "missing"],
    [1, from, "-4", "3"],
  ] as const) {
    seek(time);
    expect(legend.querySelector("strong")?.textContent).toContain(date);
    expect(legend.textContent).toContain("2s/date");
    expect(legend.textContent).toContain(data.unit);
    expect(legend.dataset.min).toBe("-12");
    expect(legend.dataset.max).toBe("12");
    expect(value("FJI")).toBe(fiji);
    expect(value("WSM")).toBe(samoa);
  }
});

it("holds a final weather comparison and full links in reduced motion", () => {
  const climate = render({ ...weather, reducedMotion: true });
  const movement = render({ flow, reducedMotion: true });
  for (const t of [0, 2, 8, 1]) {
    climate.seek(t);
    movement.seek(t);
    expect(movement.flowAt(0).dataset.progress).toBe("1");
    expect(climate.value("FJI")).toBe("0");
    expect(climate.root.textContent).toContain(from);
    expect(climate.root.textContent).toContain(to);
    expect(climate.root.textContent).toContain("FJI -4 → 0");
    expect(climate.root.textContent).toContain("WSM 3 → 12");
  }
});

it("rejects bad links and ambiguous observation windows", () => {
  const links = [
    ...flow.links,
    { from: 1, to: 2, amount: 25 },
    { from: 2, to: 0, amount: 100 },
  ];
  const valid = {
    ...base,
    stops: [...base.stops, { place: "Valletta" }],
    flow: { ...flow, links },
  };
  expect(atlasMapSchema.safeParse(valid).success).toBe(true);
  expect(
    atlasMapSchema.safeParse({
      ...valid,
      flow: { ...flow, links: [...links, { from: 0, to: 2, amount: 50 }] },
    }).success,
  ).toBe(false);
  for (const links of [
    [],
    [flow.links[0], flow.links[0]],
    [{ from: 0, to: 0, amount: 1 }],
    [{ from: 0, to: 2, amount: 1 }],
    [{ from: 0, to: 1, amount: 0 }],
    [{ from: 0, to: 1, amount: -1 }],
  ])
    expect(
      atlasMapSchema.safeParse({ ...base, flow: { ...flow, links } }).success,
    ).toBe(false);
  for (const invalid of [
    { date: from },
    { data: undefined },
    { playback: { ...playback, to: from } },
    { playback: { ...playback, from: to, to: from } },
    { playback: { ...playback, to: "2026-01-15" } },
    { playback: { ...playback, secondsPerDate: 0.1 } },
    { playback: { ...playback, secondsPerDate: 61 } },
  ])
    expect(
      atlasMapSchema.safeParse({ ...base, ...weather, ...invalid }).success,
    ).toBe(false);
});
