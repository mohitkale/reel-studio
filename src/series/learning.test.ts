import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { draftSceneTiming } from "./preview";
import { learningPacks, learningAnswer } from "./learning";
import { readFileSync } from "node:fs";
import story from "../../examples/series/storyboards/friends-bridge.json";
import count from "../../examples/series/storyboards/count-stars.json";
import local from "../../examples/series/storyboards/garden-rig.json";

it.each(learningPacks)(
  "compiles the three $name activities with timed answers",
  (pack) => {
    for (const ex of pack.examples) {
      const board = JSON.parse(
        readFileSync("examples/series/storyboards/" + ex.id + ".json", "utf8"),
      );
      const e = compileSeries(board).episode;
      expect(e.cast!.map((c) => c.name)).toEqual(["Moss", "Pip"]);
      const s = e.scenes[1]!,
        activity = s.compose!.elements.find((e) => e.type === "learning")!;
      expect(s.lines[1]!.text).toBe(learningAnswer(activity.activity));
      const time = draftSceneTiming(s);
      expect(time.lines[1]!.start - time.lines[0]!.end).toBeGreaterThanOrEqual(
        2.5,
      );
      expect(s.direction!.reducedMotion).toBe(true);
    }
  },
);
it("resolves the selected story ending without affecting the cast or the opening", () => {
  const next = structuredClone(story);
  next.scenes[1]!.staging.activity!.selected = 1;
  const a = compileSeries(story).episode,
    b = compileSeries(next).episode;
  expect(b.cast).toEqual(a.cast);
  expect(b.scenes[0]).toEqual(a.scenes[0]);
  expect(b.scenes[1]!.lines[1]!.text).not.toBe(a.scenes[1]!.lines[1]!.text);
  next.scenes[1]!.staging.activity!.selected = 2;
  expect(() => compileSeries(next)).toThrow(
    "/scenes/1/staging/activity/selected",
  );
});
it("accepts a locally imported rig for either role", () => {
  const cast = structuredClone(local.pack.cast);
  cast[0]!.rig = cast[1]!.rig;
  const ep = compileSeries({
    ...count,
    pack: { ...count.pack, cast, characters: local.pack.characters },
  }).episode;
  expect(ep.cast![0]!.rig?.character).toBe(cast[1]!.rig.character);
});
