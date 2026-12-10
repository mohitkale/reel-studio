import { expect, it } from "vitest";
import dialogue from "../../examples/series/storyboards/second-cup.json";
import facts from "../../examples/series/storyboards/fraction.json";
import bell from "../../examples/series/storyboards/silent-bell.json";
import bridge from "../../examples/series/storyboards/paper-bridge.json";
import shadows from "../../examples/series/storyboards/shadows.json";
import checksum from "../../examples/series/storyboards/checksum.json";
import { compileSeries } from "./compile";
import { episodeSchema } from "./schema";

it.each([dialogue, facts, bell, bridge, shadows, checksum])(
  "compiles $title deterministically and preserves expanded manual compositions",
  (input) => {
    const { episode } = compileSeries(input);
    expect(compileSeries(JSON.parse(JSON.stringify(input))).episode).toEqual(
      episode,
    );
    expect(episodeSchema.safeParse(episode).success).toBe(true);
    expect(compileSeries(episode).episode).toEqual(episode);
    expect(episode.scenes.map((s) => s.slug)).toEqual(
      input.scenes.map((s) => s.staging.key),
    );
    expect(JSON.stringify(episode)).not.toMatch(/DRAFT ·/);
  },
);
it("applies scene, profile, pack and engine settings in order", () => {
  const scene = facts.scenes[0]!;
  const result = (profile?: object, overrides?: object) =>
    compileSeries({
      ...facts,
      pack: { ...facts.pack, profile },
      scenes: [{ ...scene, staging: { ...scene.staging, ...overrides } }],
    }).episode.scenes[0]!.compose!;
  expect(result().set.type).toBe("blueprint");
  expect(result({ set: "desk" }).set.type).toBe("desk");
  expect(result({ set: "desk" }, { set: "night" }).set.type).toBe("night");
  const compose = {
    set: { type: "dark" },
    elements: [
      { type: "recipe", recipe: "title-card", title: "A manual edit" },
    ],
  };
  expect(result(undefined, { compose })).toMatchObject(compose);
});
it("names invalid inputs with JSON pointers", () => {
  const first = dialogue.scenes[0]!;
  for (const [input, pointer] of [
    [{ ...facts, pack: { ...facts.pack, version: 2 } }, "/pack/version"],
    [{ ...facts, pack: { ...facts.pack, id: "unknown" } }, "/pack/id"],
    [
      { ...dialogue, scenes: [{ ...first, staging: {} }] },
      "/scenes/0/staging/speaker",
    ],
    [
      {
        ...dialogue,
        scenes: [
          { ...first, staging: { speaker: "ana", set: "home", compose: {} } },
        ],
      },
      "/scenes/0/staging/compose",
    ],
    [
      { ...facts, scenes: [{ ...facts.scenes[0], definition: undefined }] },
      "/scenes/0/definition",
    ],
  ] as const)
    expect(() => compileSeries(input)).toThrow(pointer);
});
