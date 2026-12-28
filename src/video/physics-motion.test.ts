import { expect, it } from "vitest";
import { physicsCueSchema } from "./physics";
import { physicsMotion } from "./physics-motion";

it.each(physicsCueSchema.shape.preset.options)("bakes repeatable finite %s frames and contacts", preset => {
  const motion = physicsMotion({ preset });
  expect(motion).toEqual(physicsMotion({ preset }));
  expect(motion.frames).toHaveLength(301);
  expect(motion.frames.flat().every(Number.isFinite)).toBe(true);
  expect(motion.hits[0].tick).toBeGreaterThan(1);
  const still = physicsMotion({ preset }, true);
  expect(still.frames).toEqual([motion.frames[0]]);
  expect(still.hits).toEqual([]);
});

it("uses gravity and surface restitution for the first impact and rebound", () => {
  const hard = physicsMotion({ preset: "bounce", bounce: 0.85 });
  const soft = physicsMotion({ preset: "bounce", bounce: 0 });
  const slow = physicsMotion({ preset: "bounce", gravity: 0.4 });
  expect(slow.hits[0].tick).toBeGreaterThan(hard.hits[0].tick);
  expect(hard.frames[70][1]).toBeLessThan(soft.frames[70][1] - 60);
});

it.each([0.4, 1, 2])("topples the last domino at gravity %s", gravity => {
  const { frames } = physicsMotion({ preset: "dominoes", gravity });
  expect(frames[0].at(-1)).toBe(0);
  expect(frames[170].at(-1)).toBeGreaterThan(75);
});

it("keeps the pendulum tethered while dislodging the top crate", () => {
  const { frames, pivot } = physicsMotion({ preset: "pendulum" });
  expect(frames.every(([x, y]) => Math.abs(Math.hypot(x - pivot!.x, y - pivot!.y) - 240) < 1)).toBe(true);
  expect(frames[300].at(-2)).toBeGreaterThan(-100);
});

it("rejects unbounded and executable settings", () => {
  for (const extra of [{ gravity: Infinity }, { bounce: 1 }, { at: -1 }, { script: "run()" }])
    expect(physicsCueSchema.safeParse({ preset: "bounce", ...extra }).success).toBe(false);
});
