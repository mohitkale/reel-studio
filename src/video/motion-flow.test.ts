import { expect, it } from "vitest";
import { flowCut } from "./motion-flow";
import { nextCut, reviewWindow, sceneAt, stepFrame } from "./preview-timing";
import { lintStoryboard } from "@/storyboard/lint";

it("motion flow protects short inserts, spaces accents and survives Storyboard v1 lint", () => {
  expect(flowCut("smooth", 3, 4, 0.72, true)).toEqual({ kind: "cut", seconds: 0 });
  expect(flowCut("smooth", 3, 4, 4)).toEqual({ kind: "wipe", seconds: 0.38 });
  expect(flowCut("punchy", 1, 4, 4, true)).toEqual({ kind: "zoom", seconds: 0.2 });
  const result = lintStoryboard({ version: 1, title: "Launch", motionFlow: "smooth",
    scenes: [{ type: "hook", headline: "Lift off", narration: "Here we go." }] });
  expect(result.storyboard).toMatchObject({ motionFlow: "smooth" });
});

it("motion flow frame review wraps cuts and clamps short clips and end frames", () => {
  expect(reviewWindow(0.1, 0.6)).toMatchObject({ start: 0, end: 0.6 });
  expect(reviewWindow(4.8, 5)).toMatchObject({ start: 3, end: 5 });
  expect(nextCut([1, 3], 3)).toBe(1);
  expect(nextCut([1, 3], 1)).toBe(3);
  expect(stepFrame(0, -1, 30, 5)).toBe(0);
  expect(stepFrame(5, 1, 30, 5)).toBe(149 / 30);
  expect(sceneAt([0, 1, 3], stepFrame(29/30, 1, 30, 5))).toEqual({ index: 1, local: 0 });
  expect(sceneAt([0, 1, 3], stepFrame(1, -1, 30, 5))).toEqual({ index: 0, local: 29/30 });
});
