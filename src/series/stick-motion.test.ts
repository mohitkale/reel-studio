import { samplePose, restAngles, type PoseKey } from "./stick-motion";
import { lookNames } from "./stick-looks";
import { storyIds } from "./stick-stories";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { compileSeries } from "./compile";
import fixture from "../../examples/series/growth/lost-phone.json";
function sceneWith(stick: unknown) {
  const b = structuredClone(fixture);
  Reflect.deleteProperty(b.scenes[0].staging, "reaction");
  Object.assign(b.scenes[0].staging, { stick });
  return b;
}
const w = {
  STICKMAN: {} as {
    keyedPose: (
      keys: PoseKey[],
      at: number,
      walking: boolean,
    ) => typeof restAngles;
    bend: (...v: number[]) => number[];
    stepFeet: (d: number, l: number, h: number, g: string) => number[][];
  },
};
runInNewContext(readFileSync("src/series/compose/stickman.js", "utf8"), {
  window: w,
});
it("keeps feet fixed in world space and clamps two-link reach on arbitrary seeks", () => {
  const { bend, stepFeet } = w.STICKMAN;
  const feet = (x: number) => stepFeet(x, 300, 140, "brisk");
  const first = feet(15);
  expect(feet(30)[1][0] + 30).toBeCloseTo(first[1][0] + 15);
  expect(feet(15)).toEqual(first);
  for (const x of [0, 55, 300]) {
    const [a, b] = bend(x, 20, 60, 56, 1).map((v) => (v * Math.PI) / 180);
    expect(
      Math.hypot(
        60 * Math.sin(a) + 56 * Math.sin(a + b),
        60 * Math.cos(a) + 56 * Math.cos(a + b),
      ),
    ).toBeCloseTo(Math.min(Math.hypot(x, 20), 116), 2);
  }
});
it("keeps the two shoes separated at each end and maintains contact across steps", () => {
  for (const size of [90,130,132,138,142]) {
    for (const gait of ["brisk","careful","bounce"]) {
      const feet = (d:number) => w.STICKMAN.stepFeet(d,356,size,gait);
      const stance=feet(0);
      expect(stance[0][0]-stance[1][0]).toBeGreaterThan(Math.max(36,size*.32));
      for (const foot of [0,1]) expect(feet(356)[foot][0]).toBeCloseTo(stance[foot][0]);
      for (let d=1;d<=356;d++) {
        const before=feet(d-1), current=feet(d);
        const planted=current.findIndex(f=>f[1]===0);
        expect(planted).toBeGreaterThanOrEqual(0);
        // At a support change the new shoe was still descending one
        // sample earlier. Check for a continuous landing at the new mark.
        const drift=Math.abs(current[planted][0]+1-before[planted][0]);
        if (before[planted][1]===0) expect(drift).toBeLessThan(.001);
        else expect(drift).toBeLessThan(.5);
      }
    }
  }
});

it("expands bounded tracks, rejects missing actors and respects reduced motion", () => {
  const track = {
    actor: "kit",
    walk: { at: 0.2, x: 950, duration: 1 },
    reach: { at: 1, target: [985, 566], duration: 1 },
  };
  const b = sceneWith({ tracks: [track] });
  const result = compileSeries(b).episode.scenes[0].compose!.elements[0];
  expect(result).toMatchObject({
    tracks: [track],
    do: expect.arrayContaining([expect.objectContaining({ move: 950 })]),
  });
  expect(
    compileSeries({ ...b, reduceMotion: true }).episode.scenes[0].compose!
      .elements[0],
  ).not.toHaveProperty("tracks");
  for (const tracks of [
    [track, track],
    [{ actor: "absent" }],
    [{ ...track, walk: { ...track.walk, x: -1 } }],
  ])
    expect(() => compileSeries(sceneWith({ tracks }))).toThrow(
      "/staging/stick",
    );
});

it("stages forty distinct editable stories", () => {
  const takes = storyIds.map((story) => {
    const plan = compileSeries(sceneWith({ story })).episode;
    expect(compileSeries(plan).episode).toEqual(plan);
    const skit = plan.scenes[0].compose!.elements[0];
    expect(skit).toHaveProperty("props.0.kind");
    return JSON.stringify(skit);
  });
  expect(new Set(takes).size).toBe(40);
});

it("holds manual shots and tracks the walker with a moving background", () => {
  const b = sceneWith({
    camera: "follow",
    cut: "whip",
    tracks: [{ actor: "mina", walk: { at: 0.25, x: 1030, duration: 1.5 } }],
  });
  const shot = compileSeries(b).episode.scenes[0].compose!;
  expect(shot.camera[1]).toMatchObject({ dur: 1.5, at: 0.25 });
  expect(shot.transition).toMatchObject({ type: "whip", continuous: true });
  expect(shot.parallax).toBe(true);
  expect(
    compileSeries({ ...b, reduceMotion: true }).episode.scenes[0].compose,
  ).toMatchObject({ transition: "cut", camera: [{ zoom: 1 }] });
  Object.assign(b.scenes[0].staging, {
    direction: { beat: "setup", shot: "wide" },
  });
  expect(compileSeries(b).episode.scenes[0].compose?.parallax).toBeUndefined();
  for (const camera of ["object", "hold", "close", "shoulder"])
    expect(
      compileSeries(sceneWith({ camera })).episode.scenes[0].compose
        ?.steadyCamera,
    ).toBe(true);
});

it.each(lookNames)("coordinates set, cast and captions for %s", (stickLook) => {
  const b = sceneWith({});
  Object.assign(b.pack, { stickLook });
  const e = compileSeries(b).episode;
  expect(e.scenes[0].compose!.set.type).toBe("skit-" + stickLook);
  expect(e.cast?.[0].color).toMatch(/^#/);
  expect(e.episode.captions?.color).toMatch(/^#/);
});

it("explains local matches, keeps locks, manual beats and scene opt-outs", () => {
  const b = sceneWith({});
  Object.assign(b.pack, { autoStories: true });
  b.scenes[0].narration = "There was one small mistake.";
  b.scenes[1].narration = "The workload doubled.";
  const chosen = compileSeries(b);
  expect(chosen.storyChoices?.map((c) => c.story)).toEqual([
    "chain-reaction",
    undefined,
    undefined,
  ]);
  expect(compileSeries(b)).toEqual(chosen);
  Object.assign(b.scenes[0].staging, { stick: { story: "fork" } });
  expect(compileSeries(b).storyChoices?.[0].story).toBe("fork");
  Object.assign(b.scenes[0].staging, { stick: { auto: false } });
  expect(compileSeries(b).storyChoices?.[0].scene).toBe("s02");
});

it("scrubs like the renderer through holds, blends, reverse seeks and JSON round trips", () => {
  for (const ease of ["hold", "linear", "smooth"] as const) {
    const keys = [
      { ...restAngles, at: 0, ease },
      { ...restAngles, aF: 130, at: 2, ease },
    ];
    const b = sceneWith({ tracks: [{ actor: "kit", keys }] });
    const episode = compileSeries(b).episode;
    expect(compileSeries(JSON.parse(JSON.stringify(episode))).episode).toEqual(
      episode,
    );
    for (const at of [1.7, 2, 0.2, 0, 3]) {
      const sample = samplePose(keys, at);
      expect(w.STICKMAN.keyedPose(keys, at, false)).toMatchObject(
        Object.fromEntries(
          Object.keys(restAngles).map((k) => [
            k,
            sample[k as keyof typeof restAngles],
          ]),
        ),
      );
    }
    expect(() =>
      compileSeries(
        sceneWith({ tracks: [{ actor: "kit", keys: keys.reverse() }] }),
      ),
    ).toThrow("/tracks/0/keys");
  }
});
