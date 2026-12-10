import { expect, it } from "vitest";
import framingStory from "../../examples/series/storyboards/lantern-framing.json";
import { framedScene } from "./formats";
import lantern from "../../examples/series/storyboards/six-beat-lantern.json";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { shotTimeline } from "./direction";

it("covers six beats with seeded shots, a word cue, and an intentional hold", () => {
  const { episode } = compileSeries(lantern);
  const timeline = draftTimeline(episode),
    shots = shotTimeline(episode, timeline);
  expect(compileSeries(lantern).episode).toEqual(episode);
  expect(shots).toHaveLength(6);
  expect(new Set(shots.map((s) => s.shot)).size).toBeGreaterThanOrEqual(3);
  expect(shots[0]?.shot).toBe("detail");
  for (let i = 1; i < 5; i++)
    expect(shots[i]!.shot).not.toBe(shots[i - 1]!.shot);
  expect(shots[5]!.shot).toBe(shots[4]!.shot);
  expect(
    shots.every(
      (s) =>
        s.reason &&
        s.recipe &&
        s.transition &&
        s.cueSeconds >= s.start &&
        s.cueSeconds < s.end,
    ),
  ).toBe(true);
  const first = timeline.scenes[0]!.lines[0]!;
  first.words = [{ text: "circle", startSeconds: 0.68, endSeconds: 0.82 }];
  expect(shotTimeline(episode, timeline)[0]!.cueSeconds).toBeCloseTo(
    first.start + 0.68,
  );
  for (const s of timeline.scenes) {
    s.start /= 2;
    s.dur /= 2;
    for (const l of s.lines) {
      l.start /= 2;
      l.end /= 2;
      for (const w of l.words ?? []) {
        w.startSeconds /= 2;
        w.endSeconds /= 2;
      }
    }
  }
  const faster = shotTimeline(episode, timeline);
  expect(faster.map((s) => s.shot)).toEqual(shots.map((s) => s.shot));
  for (let i = 1; i < faster.length; i++)
    expect(faster[i]!.start).toBeCloseTo(faster[i - 1]!.end, 2);
  expect(faster[0]!.cueSeconds).toBeCloseTo(first.start + 0.34);
});
it.each([{ line: 99 }, { line: 0, word: "nonexistent" }])(
  "rejects an impossible cue at its JSON pointer",
  (at) => {
    const scenes = structuredClone(lantern.scenes);
    Object.assign(scenes[0]!.staging.direction, { at });
    expect(() => compileSeries({ ...lantern, scenes })).toThrow(
      /\/scenes\/0\/staging\/direction\/at\/(line|word)/,
    );
  },
);

it("fits the cast and prop in every aspect, retains locked focus and a fixed reduced-motion camera", () => {
  for (const format of ["16:9", "1:1", "9:16"] as const) {
    const { episode } = compileSeries({ ...framingStory, format });
    for (const scene of episode.scenes) {
      const framed = framedScene(scene, format);
      expect(framed.compose?.steadyCamera).toBe(true);
      expect(scene.hold).toBeGreaterThanOrEqual(3);
      expect(
        framed.compose?.camera.every(
          (k) => k.zoom >= 1 && k.zoom <= scene.direction!.zoom,
        ),
      ).toBe(true);
    }
    expect(
      framedScene(episode.scenes[0]!, format).compose?.cameraAnchor,
    ).toEqual([960, 540]);
    expect(episode.scenes[2]!.compose?.camera).toHaveLength(1);
    expect(episode.scenes[2]!.compose?.transition).toBe("cut");
  }
  const bad = structuredClone(framingStory);
  bad.scenes[0]!.staging.direction.focus = [0, 0];
  expect(() => compileSeries(bad)).toThrow(/focus/);
});
