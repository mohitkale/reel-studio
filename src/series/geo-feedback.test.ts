import { it, expect } from "vitest";
import { compileSeries, SeriesCompileError } from "./compile";
import { geoBoard } from "./geo-start";

it("bounds repeated invalid place feedback and gives both Vancouver IDs", () => {
  const board = geoBoard("Vancouver", "9:16", "Which city?", "dark", [
    { place: "Suva" },
  ])!;
  const scene = board.scenes[0]!;
  scene.staging.map.stops = [
    { place: "Vancouver" },
    { place: "/local/private/key" },
  ];
  const input = {
    ...board,
    scenes: Array.from({ length: 32 }, (_, i) => ({
      ...scene,
      staging: { ...scene.staging, key: "map-" + i },
    })),
  };
  expect.assertions(5);
  try {
    compileSeries(input);
  } catch (e) {
    expect(e).toBeInstanceOf(SeriesCompileError);
    const error = e as SeriesCompileError;
    expect(error.issues).toHaveLength(20);
    expect(error.message).toMatch(/Ambiguous place Vancouver.*CAN/);
    expect(error.message).toContain("USA");
    expect(error.message).not.toContain("/local/private");
  }
});
