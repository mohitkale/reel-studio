// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import skit from "../../examples/series/stickman-2/physics.json";
import explainer from "../../examples/series/storyboards/physics-explainer.json";
import old from "../../examples/series/stickman-2/notebook.json";
import { compileSeries } from "./compile";
import { formatComposition } from "./formats";
import { seriesAddons } from "./project";
import { physicsMotion } from "@/video/physics-motion";

it("keeps physics opt-in, validates the cast and suppresses reactions in reduced motion", () => {
  expect(seriesAddons(compileSeries(old).episode)).not.toContain("physics.js");
  const invalid = structuredClone(skit);
  Object.assign(invalid.scenes[0].staging.physics, { actor: "missing" });
  expect(() => compileSeries(invalid)).toThrow(/actor/);
  const still = compileSeries({ ...skit, reduceMotion: true }).episode;
  expect(still.scenes[0].compose?.physics?.reduced).toBe(true);
  expect(formatComposition(still.scenes[0])).not.toContain('"impact"');
});

it("synchronizes the reaction with the ball collision across all layouts", () => {
  const { episode } = compileSeries(skit);
  const scene = episode.scenes[0];
  const { hits, at, fps } = physicsMotion(scene.compose!.physics!);
  expect(seriesAddons(episode)).toContain("physics.js");
  for (const aspect of ["16:9", "9:16", "1:1"] as const) {
    expect(formatComposition(scene, aspect)).toContain(
      JSON.stringify({ actor: "ana", reaction: "jump", at: at + hits[0].tick / fps }),
    );
  }
  const solo = compileSeries(explainer).episode.scenes[0];
  expect(formatComposition(solo, "9:16")).toContain('"type":"physics"');
  expect(formatComposition(solo)).not.toContain('"impact"');
});

it("seeks a real collision forwards, backwards and beyond the last sample", () => {
  interface Renderer {
    markup(e: unknown): string;
    setup(node: HTMLElement, e: unknown): (t: number) => void;
  }
  const window = { COMPOSE_ELEMENTS: {} as Record<string, Renderer> };
  runInNewContext(readFileSync("src/series/compose/physics.js", "utf8"), { window });
  const renderer = window.COMPOSE_ELEMENTS.physics;
  const node = document.createElement("div");
  const motion = physicsMotion({ preset: "pendulum", at: 1 });
  const e = { motion, floor: 820, scale: 1 };
  node.innerHTML = renderer.markup(e);
  const update = renderer.setup(node, e);
  const seek = (t: number) => {
    update(t);
    return node.innerHTML;
  };
  const original = seek(0);
  const time = 1 + (motion.hits[0].tick + 0.5) / motion.fps;
  const collision = seek(time);
  expect(collision).not.toBe(original);
  expect(Number(node.querySelector("[data-hit]")?.getAttribute("opacity"))).toBeGreaterThan(0);
  expect(seek(8)).toBe(seek(20));
  expect(seek(0.9)).toBe(original);
  expect(seek(time)).toBe(collision);
});
