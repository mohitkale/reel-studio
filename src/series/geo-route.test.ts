// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import geo from "../../examples/series/storyboards/geo-story.json";
import { atlasMapSchema } from "./atlas";
import { compileSeries } from "./compile";
import { formatComposition } from "./formats";
import { seriesAddons } from "./project";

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
for (const file of ["atlas-geometry", "geo-route", "geo-map"])
  runInNewContext(readFileSync(`src/series/compose/${file}.js`, "utf8"), ctx);
const renderer = ctx.window.COMPOSE_ELEMENTS!["geo-map"]!;
const journey = {
  kind: "illustrative",
  arrows: true,
  legs: [{ at: 1, dur: 2 }],
  borders: [{ region: "FJI", at: 2, dur: 2 }],
};
const map = {
  ...geo.scenes[0]!.staging.map,
  fit: "route",
  style: "political",
  journey,
  stops: [{ place: "Suva" }, { place: "Apia" }],
};

function player(edit: object = {}) {
  const { episode } = compileSeries({
    ...geo,
    scenes: [{ ...geo.scenes[0], staging: { map: { ...map, ...edit } } }],
  });
  const saved = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
  expect(seriesAddons(saved)).toContain("geo-route.js");
  const html = formatComposition(saved.scenes[0]!, "9:16")!;
  expect(html).toEqual(formatComposition(episode.scenes[0]!, "9:16"));
  const spec = JSON.parse(html.match(/COMPOSE\([^,]+, (\{.*\})\);/)![1]!) as {
    elements: Array<{ type: string }>;
  };
  const element = spec.elements.find((el) => el.type === "geo-map")!;
  const root = document.createElement("div");
  root.innerHTML = renderer.markup(element, "atlas", { esc: (s: string) => s });
  const seek = renderer.setup(root, element, {
    tIn: 0,
    tOut: 9,
    DUR: 9,
    T: (t: number) => t,
  });
  const all = (selector: string) => [
    ...root.querySelectorAll<SVGElement>(selector),
  ];
  const visible = (selector: string) =>
    all(selector).filter((node) => node.style.visibility === "visible");
  const [, , width, height] = root
    .querySelector("svg")!
    .getAttribute("viewBox")!
    .split(" ")
    .map(Number);
  const read = (t: number) => {
    seek(t);
    return {
      legs: all("[data-leg]").map((node) => Number(node.dataset.progress)),
      active: root.querySelector('[data-key][aria-current="step"]')
        ?.textContent,
      // Only count a traveller inside the viewport, excluding the clipped world copies.
      markers: visible("[data-traveller]")
        .map((n) => [
          Number(n.getAttribute("cx")),
          Number(n.getAttribute("cy")),
        ])
        .filter(
          ([x, y]) => x! >= 0 && y! >= 0 && x! <= width! && y! <= height!,
        ),
    };
  };
  return { root, all, visible, read };
}

it("keeps the traveller on the short crossing, reveals island borders and replays the key offline", ({
  onTestFinished,
}) => {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    throw new Error("Offline");
  });
  onTestFinished(() => {
    fetch.mockRestore();
  });
  const { root, read, all, visible } = player({
    camera: [{ kind: "pan", at: 1, dur: 2, center: [-174, -16] }],
  });
  expect(root.textContent).toContain("Illustrative route");
  expect(read(0).legs.every((n) => n === 0)).toBe(true);
  const halfway = read(2);
  expect(halfway.legs.length).toBeGreaterThan(0);
  for (const progress of halfway.legs) expect(progress).toBeCloseTo(0.5);
  expect(halfway.markers).toHaveLength(1);
  const [a, b] = all("[data-stop]");
  for (const [i, field] of ["cx", "cy"].entries()) {
    expect(halfway.markers[0]![i]).toBeCloseTo(
      (Number(a!.getAttribute(field)) + Number(b!.getAttribute(field))) / 2,
      1,
    );
  }
  read(2.5);
  expect(visible("[data-arrow]").length).toBeGreaterThan(0);
  const borders = all('[data-border="FJI"]');
  expect(borders.length).toBeGreaterThan(1);
  for (const ring of borders)
    expect(ring.getAttribute("d")?.match(/M/g)).toHaveLength(1);
  read(3);
  expect(borders.some((p) => Number(p.dataset.progress) > 0)).toBe(true);
  expect(borders.some((p) => Number(p.dataset.progress) < 1)).toBe(true);
  expect(read(9).active).toContain("Apia");
  expect(borders.every((p) => Number(p.dataset.progress) === 1)).toBe(true);
  expect(read(2)).toEqual(halfway);
  expect(fetch).not.toHaveBeenCalled();
});

it("holds at Agra before continuing to Jaipur", () => {
  const { read } = player({
    regions: ["IND"],
    stops: [{ place: "Delhi" }, { place: "Agra" }, { place: "Jaipur" }],
    journey: {
      kind: "illustrative",
      legs: [
        { at: 1, dur: 2, hold: 2 },
        { at: 3, dur: 2 },
      ],
    },
  });
  const pause = read(3.1);
  expect(pause.active).toContain("Agra");
  expect(read(4.9)).toEqual(pause);
  expect(read(6).legs).toContain(0.5);
  expect(read(7.1).active).toContain("Jaipur");
  expect(read(4)).toEqual(pause);
});

it("suppresses direction arrows on coincident stops and leaves a complete static route in reduced motion", () => {
  const repeated = player({ stops: [{ place: "Apia" }, { place: "Apia" }] });
  repeated.read(2.5);
  expect(repeated.visible("[data-arrow]")).toHaveLength(0);
  expect(repeated.root.innerHTML).not.toMatch(/NaN|Infinity/);
  const reduced = player({ reducedMotion: true });
  const start = reduced.read(0);
  expect(start.legs.every((p) => p === 1)).toBe(true);
  expect(start.markers).toHaveLength(0);
  expect(reduced.read(9)).toEqual(start);
  expect(reduced.all("[data-key]")).toHaveLength(2);
});

it("requires one timing per leg and a measured route reference for recorded tracks", () => {
  for (const invalid of [
    { legs: [] },
    { legs: [...journey.legs, ...journey.legs] },
    { kind: "recorded" },
    { borders: [{ region: "XXX", at: 1, dur: 1 }] },
  ]) {
    expect(
      atlasMapSchema.safeParse({ ...map, journey: { ...journey, ...invalid } })
        .success,
    ).toBe(false);
  }
  const recorded = {
    ...map,
    journey: { ...journey, kind: "recorded" },
    sources: [
      { layer: "route", kind: "measured", sourceId: "log", revision: "v1" },
    ],
  };
  expect(atlasMapSchema.safeParse(recorded).success).toBe(true);
  expect(player(recorded).root.textContent).toContain("Recorded track");
});

it("holds both islands in frame for reduced journeys with a fit cue", () => {
  const { root, read, all } = player({
    reducedMotion: true,
    center: [178, -18],
    zoom: 48,
    camera: [{ kind: "fit-route", at: 2, dur: 1 }],
  });
  read(1);
  const w = Number(
    root.querySelector("svg")!.getAttribute("viewBox")!.split(" ")[2],
  );
  for (const pin of all("[data-stop]")) {
    expect(Number(pin.getAttribute("cx"))).toBeGreaterThan(0);
    expect(Number(pin.getAttribute("cx"))).toBeLessThan(w);
  }
});
