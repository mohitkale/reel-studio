// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import legacy from "../../examples/series/glimpse-elements-demo-3.json";
import fieldbook from "../../examples/series/storyboards/fieldbook-marsh.json";
import geo from "../../examples/series/storyboards/geo-story.json";
import pacific from "../../examples/series/storyboards/vector-atlas.json";
import savedPacific from "../../examples/series/vector-atlas.json";
import { compileSeries } from "./compile";
import { formatComposition } from "./formats";

function plans(input: unknown) {
  const { episode } = compileSeries(input);
  return episode.scenes.map((scene) =>
    formatComposition(scene, episode.episode.aspect),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  { name: "legacy atlas", input: legacy, type: "atlas" },
  { name: "manual vector map", input: pacific, type: "geo-map" },
  { name: "saved Pacific episode", input: savedPacific, type: "geo-map" },
  { name: "Geography fieldbook", input: fieldbook, type: "historical-panel" },
  { name: "typed map", input: geo, type: "geo-map" },
])("repeats the $name plan offline and after reopening", ({ input, type }) => {
  const fetch = vi.fn(() => {
    throw new Error("Offline");
  });
  vi.stubGlobal("fetch", fetch);
  const first = plans(input);
  expect(first.join("")).toContain(`"type":"${type}"`);
  expect(plans(structuredClone(input))).toEqual(first);
  const saved = JSON.stringify(compileSeries(input).episode);
  expect(plans(JSON.parse(saved))).toEqual(first);
  expect(fetch).not.toHaveBeenCalled();
});

it("preserves the typed map's coordinate order through expansion", () => {
  const map = geo.scenes[0]!.staging.map;
  const { episode } = compileSeries(geo);
  expect(episode.scenes[0]!.compose!.elements).toContainEqual(
    expect.objectContaining({ type: "recipe", recipe: "vector-map", map }),
  );
  expect(plans(episode)[0]).toContain('"point":[178.44,-18.14]');
});

it.each([
  { path: "dataset", edit: { dataset: "remote-tiles" } },
  { path: "zoom", edit: { zoom: Number.NaN } },
  { path: "projection", edit: { projection: "unknown" } },
  { path: "center/1", edit: { center: [0, 91] } },
  { path: "regions/0", edit: { regions: ["XXX"] } },
  { path: "regions", edit: { regions: Array(17).fill("FJI") } },
  { path: "stops", edit: { stops: Array(9).fill({ place: "Apia" }) } },
  {
    path: "stops/0/point/0",
    edit: { stops: [{ label: "Impossible", point: [181, 0] }] },
  },
])("points writers to the invalid map field $path", ({ path, edit }) => {
  const input = structuredClone(geo);
  Object.assign(input.scenes[0]!.staging.map, edit);
  expect(() => compileSeries(input)).toThrow(`/scenes/0/staging/map/${path}`);
});
