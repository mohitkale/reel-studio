// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { formatComposition } from "./formats";
import { seriesAddons } from "./project";
import { episodeSchema, type SeriesScene } from "./schema";
import { withTransition } from "./transitions";

const demo = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/transitions-demo.json", "utf8")),
);
const recipes = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/recipes-demo.json", "utf8")),
);
const at = (id: string) => demo.scenes.find((s) => s.id === id)!;
const around = (id: string) => {
  const i = demo.scenes.findIndex((s) => s.id === id);
  return { prev: demo.scenes[i - 1], next: demo.scenes[i + 1] };
};
const spec = (scene: SeriesScene) =>
  withTransition(scene.compose, {
    scene,
    ...around(scene.id),
    aspect: "16:9",
  })!;
const last = (s: ReturnType<typeof spec>) =>
  s.elements.at(-1) as unknown as Record<string, unknown>;

describe("scene transitions", () => {
  it("give each side of a cut its half", () => {
    // s02 cuts in (no fade in) and whips out to s03
    expect(spec(at("s02"))).toMatchObject({ fadeIn: 0, fadeOut: 0 });
    expect(last(spec(at("s02")))).toEqual({
      type: "transition",
      exit: { kind: "whip", dur: 0.28 },
    });
    expect(last(spec(at("s03")))).toMatchObject({
      enter: { kind: "whip" },
      exit: { kind: "wipe", color: "gradient" },
    });
    expect(last(spec(at("s05")))).toMatchObject({
      enter: { kind: "zoom-through", dur: 0.45 },
    });
  });

  it("glide the shared element of a match cut from where it stood", () => {
    const s06 = spec(at("s06"));
    // CACHE stood at (1100, 620) at size 110; here it is at (660, 380) at 220
    expect(last(s06)).toEqual({
      type: "transition",
      enter: { kind: "match", dur: 0.8, target: 0, dx: 440, dy: 240, s: 0.5 },
    });
    expect(s06.elements[0]).toMatchObject({ text: "CACHE", in: { t: 0 } });
    // the scene before just cuts
    expect(spec(at("s05")).fadeOut).toBe(0);
  });

  it("leave scenes beside plain fades exactly as they were", () => {
    for (const [i, scene] of recipes.scenes.entries()) {
      expect(
        formatComposition(scene, "16:9", {
          prev: recipes.scenes[i - 1],
          next: recipes.scenes[i + 1],
        }),
      ).toBe(formatComposition(scene));
    }
    expect(seriesAddons(recipes)).toEqual([]);
    expect(seriesAddons(demo)).toEqual(["sets.js", "transitions.js"]);
  });
});
