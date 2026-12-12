// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import geo from "../../examples/series/storyboards/geo-story.json";
import { atlasMapSchema } from "./atlas";
import { compileSeries } from "./compile";
import { formatComposition } from "./formats";

interface Renderer {
  markup(element: unknown, prefix: string, helpers: unknown): string;
  setup(
    node: HTMLElement,
    element: unknown,
    timing: unknown,
  ): (time: number) => void;
}
const ctx: {
  window: { COMPOSE_ELEMENTS?: Record<string, Renderer> };
  document: Document;
} = { window: {}, document };
for (const file of ["atlas-geometry", "geo-map"])
  runInNewContext(readFileSync(`src/series/compose/${file}.js`, "utf8"), ctx);
const renderer = ctx.window.COMPOSE_ELEMENTS!["geo-map"]!;
const pan = {
  kind: "pan",
  at: { line: 0, word: "ocean" },
  dur: 1,
  center: [-176, -16],
};
const camera = [
  pan,
  { kind: "zoom", at: { t: 2 }, dur: 1, zoom: 14 },
  { kind: "focus", at: 3, dur: 1, stop: 1, zoom: 18 },
  { kind: "hold", at: 4, dur: 1 },
  { kind: "fit-route", at: { end: -3 }, dur: 1 },
];
const sha256 = "a".repeat(64);
const map = {
  ...geo.scenes[0]!.staging.map,
  projection: "equirectangular",
  center: [176, -16],
  zoom: 2,
  fit: "manual",
  style: "dark",
  camera,
  stops: [
    { point: [178, -18], label: "A" },
    { point: [-172, -14], label: "B" },
  ],
  raster: {
    file: `slots/${sha256}.png`,
    sha256,
    projection: "equirectangular",
    extent: [170, -24, -170, -8],
    kind: "synthetic",
    credit: "Studio",
    rights: "Synthetic fixture",
  },
};

type Anchor =
  number | { line?: number; word?: string; t?: number; end?: number };
function player(edit: object = {}, wordTime = 1, media = "assets/media/") {
  const { episode } = compileSeries({
    ...geo,
    scenes: [
      {
        ...geo.scenes[0],
        narration: "Cross the ocean.",
        staging: { map: { ...map, ...edit } },
      },
    ],
  });
  const html = formatComposition(episode.scenes[0]!, "9:16", { media })!;
  const spec = JSON.parse(html.match(/COMPOSE\([^,]+, (\{.*\})\);/)![1]!) as {
    elements: Array<{ type: string; layer: string }>;
  };
  const element = spec.elements.find((el) => el.type === "geo-map")!;
  expect(element.layer).toBe("screen");
  const root = document.createElement("div");
  root.innerHTML = renderer.markup(element, "camera", {
    esc: (s: string) => s,
  });
  const T = (a: Anchor) => {
    if (typeof a === "number") return a;
    if (a.t !== undefined) return a.t;
    if (a.end !== undefined) return 8 + a.end;
    expect(a).toMatchObject({ line: 0, word: "ocean" });
    return wordTime;
  };
  const seek = renderer.setup(root, element, { tIn: 0, tOut: 8, DUR: 8, T });
  const svg = root.querySelector("svg")!;
  return {
    svg,
    at(time: number) {
      seek(time);
      return {
        center: svg.dataset.center?.split(",").map(Number),
        zoom: Number(svg.dataset.zoom),
        pins: [...svg.querySelectorAll("[data-stop]")].map((el) => [
          Number(el.getAttribute("cx")),
          Number(el.getAttribute("cy")),
        ]),
        transform: svg.querySelector("[data-world]")?.getAttribute("transform"),
      };
    },
  };
}

it("uses the shorter Pacific arc and keeps hold, focus and route fits reversible", () => {
  const { at } = player();
  expect(at(0)).toMatchObject({ center: [176, -16], zoom: 2 });
  expect(Math.abs(at(1.5).center![0]!)).toBeCloseTo(180);
  expect(at(2)).toMatchObject({ center: [-176, -16], zoom: 2 });
  expect(at(3)).toMatchObject({ center: [-176, -16], zoom: 14 });
  expect(at(4)).toMatchObject({ center: [-172, -14], zoom: 18 });
  expect(at(4.9)).toEqual(at(4));
  expect(at(6).center).toEqual([-177, -16]);
  const frames = Array.from({ length: 31 }, (_, i) => at(1 + i / 30));
  for (let i = 30; i >= 0; i--) {
    expect(at(1 + i / 30)).toEqual(frames[i]);
    expect(Math.abs(frames[i]!.center![0]!)).toBeGreaterThanOrEqual(176);
  }
});

it("tracks a narration edit using the shared word clock", () => {
  const before = player({ camera: [pan] }, 1);
  const after = player({ camera: [pan] }, 3);
  expect(after.at(1.5)).toEqual(before.at(0));
  expect(after.at(3.5)).toEqual(before.at(1.5));
  expect(after.at(4)).toEqual(before.at(2));
});

it("keeps the raster, numbered pins and coastlines together in preview and export", () => {
  const preview = player({}, 1, "/local-preview/");
  const output = player();
  const image = output.svg.querySelector("[data-raster]")!;
  expect(image.getAttribute("href")).toContain("assets/media/");
  expect(
    preview.svg.querySelector("[data-raster]")?.getAttribute("href"),
  ).toContain("/local-preview/");
  const coast = output.svg.querySelector('[data-region="FJI"]')!;
  const outline = coast.getAttribute("d");
  expect(outline).toMatch(/^M/);
  const attr = (node: Element, name: string) => Number(node.getAttribute(name));
  for (const time of [0, 1.5, 2.2, 3.5, 5.9, 1.25]) {
    const frame = output.at(time);
    expect(frame).toEqual(preview.at(time));
    expect(coast.getAttribute("d")).toBe(outline);
    const [, tx, ty, k] = frame
      .transform!.match(/^translate\((\S+) (\S+)\) scale\((\S+)\)$/)!
      .map(Number);
    // The PNG spans 170 E to 170 W and 8 S to 24 S. Both points are
    // known fractions of that rectangle, even across wrapped world copies.
    for (const [i, fx, fy] of [
      [0, 0.4, 0.625],
      [1, 0.9, 0.375],
    ] as const) {
      const [x, y] = frame.pins[i]!;
      const pin = output.svg.querySelector(`[data-pin="${i}"]`)!;
      expect(attr(pin, "x")).toBe(x);
      expect(attr(pin, "y")).toBe(y);
      const px = tx! + k! * (attr(image, "x") + fx * attr(image, "width"));
      const world = k! * 3600;
      expect(x).toBeCloseTo(px + world * Math.round((x! - px) / world));
      expect(y).toBeCloseTo(
        ty! + k! * (attr(image, "y") + fy * attr(image, "height")),
      );
    }
  }
});

it("clamps polar camera centers within the Mercator limit", () => {
  const polar = player({
    projection: "mercator",
    raster: undefined,
    camera: [
      {
        kind: "pan",
        center: [176, 90],
        dur: 1,
        at: 0,
      },
    ],
  });
  expect(polar.at(1).center![1]).toBeCloseTo(85.05113);
  expect(polar.at(1).pins.flat().every(Number.isFinite)).toBe(true);
});

it("keeps a saved manual crop for static and reduced motion maps", () => {
  const fixed = player({ camera: undefined });
  const reduced = player({ reducedMotion: true });
  const pins = fixed.at(0).pins;
  expect(pins).toHaveLength(2);
  for (const t of [0, 2, 5, 7, 1]) {
    expect(fixed.at(t).pins).toEqual(pins);
    expect(reduced.at(t).pins).toEqual(pins);
  }
});

it.each([
  { kind: "focus", stop: 2 },
  { kind: "focus", stop: -1 },
  { kind: "pan", center: [181, 10] },
  { kind: "zoom", zoom: 49 },
  { kind: "zoom", zoom: 0 },
  { kind: "hold", dur: -1 },
  { kind: "fit-route", at: { line: -1 } },
])("rejects invalid camera cue %o", (cue) => {
  const result = atlasMapSchema.safeParse({
    ...map,
    camera: [{ at: 0, dur: 1, ...cue }],
  });
  expect(result.error?.issues[0]?.path.slice(0, 2)).toEqual(["camera", 0]);
});
