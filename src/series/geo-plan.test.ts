// @vitest-environment node
import { expect, it } from "vitest";
import fold from "../../examples/series/storyboards/geo-fold.json";
import weather from "../../examples/series/storyboards/geo-weather.json";
import archive from "../../examples/series/storyboards/geo-dispute.json";
import ordinary from "../../examples/series/storyboards/checksum.json";
import { compileSeries } from "./compile";
import { geographyPlan } from "./geo-plan";

it("resolves the rendered stop, draft word anchor, globe arrival and preceding leg hold", () => {
  const { episode } = compileSeries(fold);
  const [first, second] = geographyPlan(episode);
  expect(first).toMatchObject({
    scene: "s01",
    element: 0,
    start: 0,
    duration: 5.2,
    dataset: "natural-earth-5.1.2",
    stops: [
      { point: [178.441707, -18.133016], label: "Suva, Fiji · 178° E" },
      { point: [-170.706645, -14.276611] },
    ],
    flight: { at: 0.26, dur: 1.05, stop: 0 },
  });
  expect(second).toMatchObject({
    scene: "s02",
    start: 5.2,
    camera: [{ kind: "fit-route", at: 1.378, dur: 1.2 }],
  });
  const el = episode.scenes[1].compose!.elements[0];
  if (el.type !== "recipe" || el.recipe !== "vector-map")
    throw Error("Expected map");
  el.map.journey!.legs[1].at = 0;
  el.map.flight = { at: { line: 0 }, dur: 2, stop: 0 };
  const result = geographyPlan(episode)[1];
  expect(result).toMatchObject({
    camera: [{ at: 2.5 }],
    legs: [
      { at: 0.22, hold: 0.32 },
      { from: 1, to: 2, at: 1.26 },
    ],
  });
});

it("keeps activated dates and history gaps, omitting evidence and raw observations", () => {
  const map = geographyPlan(compileSeries(weather).episode);
  expect(map[0]).toMatchObject({
    dates: ["2026-01-01", "2026-01-02", "2026-01-03"],
    playback: { at: 0.5, secondsPerDate: 6.2 },
  });
  const history = geographyPlan(compileSeries(archive).episode);
  expect(history[0]).toMatchObject({
    kind: "territory",
    comparison: "split",
    frames: [
      { year: 1810, status: "reconstruction" },
      { year: 1820, status: "unavailable", at: 5.384 },
      { year: 1830, status: "disputed", from: 1825, to: 1830 },
    ],
  });
  expect(JSON.stringify([map, history])).not.toMatch(
    /workshop|excerpt|sourceId|sha256|rows|value|outline|longitude|Reed Pier/,
  );
});

it("does not expose spoken words, credentials, media or path-like labels from hand-placed maps", () => {
  const { episode } = compileSeries(fold);
  const scene = episode.scenes[0];
  const recipe = scene.compose!.elements[0];
  if (recipe.type !== "recipe" || recipe.recipe !== "vector-map")
    throw Error("Expected map");
  scene.lines[0].text = "Our private voice line.";
  const map = {
    ...recipe.map,
    stops: [
      { point: [0, 1] as [number, number], label: "/tmp/client-notes" },
      { point: [2, 3] as [number, number], label: "Bearer privateToken" },
    ],
    camera: [
      {
        kind: "zoom" as const,
        at: { line: 0, word: "private" },
        zoom: 12,
        dur: 1,
      },
    ],
  };
  scene.compose!.elements = [
    { type: "geo-map", x: 0, y: 0, w: 500, h: 400, in: 0.8, map },
  ];
  const plan = geographyPlan(episode);
  expect(plan[0]).toMatchObject({
    stops: [{ label: "Stop 1" }, { label: "Stop 2" }],
    flight: { at: 0.8 },
  });
  expect(JSON.stringify(plan)).not.toMatch(
    /private|client|tmp|Bearer|word|paper-plane|narration|media/i,
  );
});

it("leaves ordinary episodes alone", () => {
  expect(geographyPlan(compileSeries(ordinary).episode)).toEqual([]);
});
