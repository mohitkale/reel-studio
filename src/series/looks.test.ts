// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { formatComposition } from "./formats";
import { rotatedSet } from "./looks";
import { seriesAddons } from "./project";
import { episodeSchema } from "./schema";

const demo = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/recipes-demo.json", "utf8")),
);

describe("backdrop rotation", () => {
  it("gives a ten-scene episode at least four looks, the same each build", () => {
    const night = { type: "night" as const };
    const ids = Array.from(
      { length: 10 },
      (_, i) => `s${String(i + 1).padStart(2, "0")}`,
    );
    const sets = ids.map((id) => rotatedSet(night, id, true));
    expect(new Set(sets.map((s) => s.type)).size).toBeGreaterThanOrEqual(4);
    // neighbours never share a look and a tint
    sets.slice(1).forEach((s, i) => {
      expect(`${s.type}/${s.tint}`).not.toBe(
        `${sets[i]!.type}/${sets[i]!.tint}`,
      );
    });
    expect(rotatedSet(night, "s03", true)).toEqual(
      rotatedSet(night, "s03", true),
    );
  });

  it("keeps a scene's own room, its opt-out, its tint and its glows", () => {
    expect(rotatedSet({ type: "office" }, "s02", true)).toEqual({
      type: "office",
    });
    expect(rotatedSet({ type: "night", rotate: false }, "s02", true)).toEqual({
      type: "night",
      rotate: false,
    });
    const own = rotatedSet(
      { type: "dark", rotate: ["mesh", "studio"], tint: "rose" },
      "s03",
    );
    expect(own).toMatchObject({ type: "studio", tint: "rose" });
    expect(own).not.toHaveProperty("rotate");
    expect(rotatedSet({ type: "night" }, "s03")).toEqual({ type: "night" });
  });

  it("loads sets.js only when an episode uses a new backdrop or rotates", () => {
    expect(seriesAddons(demo)).toEqual([]);
    expect(
      seriesAddons({ ...demo, episode: { ...demo.episode, rotate: true } }),
    ).toEqual(["sets.js"]);
    const paper = structuredClone(demo);
    paper.scenes[1]!.compose!.set = { type: "paper" };
    expect(seriesAddons(paper)).toEqual(["sets.js"]);
  });

  it("writes the rotated set into the scene and nothing changes without it", () => {
    const scene = demo.scenes[1]!;
    const plain = formatComposition(scene)!;
    expect(formatComposition(scene, "16:9", {})).toBe(plain);
    const rotated = formatComposition(scene, "16:9", { rotate: true })!;
    expect(rotated).toContain(
      '"set":{"type":"mesh","grid":true,"tint":"violet"',
    );
    expect(formatComposition(scene, "9:16", { rotate: true })).toContain(
      '"type":"mesh"',
    );
  });
});
