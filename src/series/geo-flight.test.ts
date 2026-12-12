// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import legacy from "../../examples/series/glimpse-elements-demo-2.json";
import geo from "../../examples/series/storyboards/geo-story.json";
import { resolveSeriesSlots } from "@/library/series-media-slots";
import { SERIES_ASPECTS, type SeriesAspect } from "./aspect";
import { atlasMapSchema, resolveStop } from "./atlas";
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
for (const file of ["atlas-geometry", "geo-globe", "geo-map"])
  runInNewContext(readFileSync(`src/series/compose/${file}.js`, "utf8"), ctx);
const renderer = ctx.window.COMPOSE_ELEMENTS!["geo-map"]!;
const flight = { stop: 0, at: 1, dur: 2, returnAt: 6 };
const map = {
  ...geo.scenes[0]!.staging.map,
  center: [178, -16],
  zoom: 12,
  style: "vintage",
  flight,
  stops: [{ place: "Apia" }],
};
function player(aspect: SeriesAspect, override: object = {}) {
  const input = compileSeries({
    ...geo,
    format: aspect,
    scenes: [{ ...geo.scenes[0], staging: { map: { ...map, ...override } } }],
  }).episode;
  const { episode } = resolveSeriesSlots(input);
  expect(seriesAddons(episode)).toContain("geo-globe.js");
  const html = formatComposition(episode.scenes[0]!, aspect)!;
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
  const svg = root.querySelector("svg")!;
  const globe = svg.querySelector("[data-globe]")!;
  const flat = svg.querySelector("[data-flat]")!;
  return {
    root,
    svg,
    globe,
    at(t: number) {
      seek(t);
      return {
        globe: Number(globe.getAttribute("opacity")),
        flat: Number(flat.getAttribute("opacity")),
        transform: globe.getAttribute("transform"),
        center: svg.dataset.center?.split(",").map(Number),
        zoom: Number(svg.dataset.zoom),
      };
    },
  };
}

it.each(SERIES_ASPECTS)(
  "lands on the resolved island and mainland coordinates and returns on cue at %s",
  (aspect) => {
    for (const [place, region, hidden] of [
      ["Nairobi", "KEN", "WSM"],
      ["Apia", "WSM", "KEN"],
    ] as const) {
      const stop = { place };
      const { root, svg, globe, at } = player(aspect, {
        stops: [stop],
        regions: [region],
      });
      expect(root.querySelector("section")?.dataset.style).toBe("vintage");
      const country = globe.querySelector(`[data-globe-region="${region}"]`)!;
      expect(country.getAttribute("fill")).toBe(
        svg.querySelector(`[data-region="${region}"]`)?.getAttribute("fill"),
      );
      expect(globe.querySelector(`[data-globe-region="${hidden}"]`)).toBeNull();
      expect(globe.querySelector("[data-globe-focus]")).not.toBeNull();
      expect(at(1)).toMatchObject({ globe: 1, flat: 0 });
      const middle = at(2);
      expect(middle.globe).toBeGreaterThan(0);
      expect(middle.flat).toBeGreaterThan(0);
      expect(middle.globe + middle.flat).toBeCloseTo(1);
      expect(at(3)).toMatchObject({
        globe: 0,
        flat: 1,
        center: resolveStop(stop).point,
        zoom: 12,
      });
      const [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      const pin = svg.querySelector('[data-stop="0"]')!;
      expect(Number(pin.getAttribute("cx"))).toBeCloseTo(w! / 2);
      expect(Number(pin.getAttribute("cy"))).toBeCloseTo(h! / 2);
      expect(at(6)).toMatchObject({ globe: 0, flat: 1 });
      expect(at(8)).toMatchObject({ globe: 1, flat: 0 });
      expect(at(2)).toEqual(middle);
    }
  },
);

it("cuts between held views for reduced motion and keeps the vector fallback", () => {
  const { root, at } = player("9:16", {
    reducedMotion: true,
    raster: {
      file: "media/absent.png",
      sha256: "a".repeat(64),
      projection: "equirectangular",
      extent: [165, -30, -150, 0],
      kind: "synthetic",
      credit: "Workshop",
      rights: "Original",
      fallback: "vector",
    },
  });
  expect(root.textContent).toContain("Vector fallback");
  expect(root.querySelector("[data-raster]")).toBeNull();
  expect(at(1.9)).toEqual(at(0));
  expect(at(2.1)).toMatchObject({ globe: 0, flat: 1 });
  expect(at(6.9)).toEqual(at(2.1));
  expect(at(7.1)).toMatchObject({ globe: 1, flat: 0 });
});

it("keeps a polar flight finite and passes control to a later zoom", () => {
  const { at, svg } = player("1:1", {
    stops: [{ point: [179, 89.9], label: "Polar camp" }],
    camera: [{ kind: "zoom", at: 4, zoom: 24, dur: 1 }],
  });
  expect(at(3).center).toEqual([179, 89.9]);
  expect(at(5).zoom).toBe(24);
  expect(svg.innerHTML).not.toMatch(/NaN|Infinity/);
});

it("requires an existing stop and a positive flight duration", () => {
  for (const edit of [{ stop: 1 }, { dur: -1 }, { returnAt: 1.5 }]) {
    expect(
      atlasMapSchema.safeParse({ ...map, flight: { ...flight, ...edit } })
        .success,
    ).toBe(false);
  }
});

it("opens legacy dotted globes without loading the flight add-on", () => {
  const { episode } = compileSeries(legacy);
  expect(seriesAddons(episode)).not.toContain("geo-globe.js");
  const globes = episode.scenes.flatMap(
    (s) => s.compose?.elements.filter((el) => el.type === "globe") ?? [],
  );
  expect(globes).toMatchObject([
    { spin: 6, lon: -50 },
    { spin: 0, lon: -20 },
  ]);
});
