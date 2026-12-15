import { it, expect } from "vitest";
import source from "../../examples/series/growth/lost-phone.json";
import openings from "../../examples/series/growth/lost-phone-openings.json";
import { compileSeries } from "./compile";
import { productionFindings } from "./production-review";
import { voiceEpisode } from "./voice";
import { sceneAudioKey } from "./preview";
const take = (preset: string, index = 0) =>
  compileSeries({
    ...source,
    pack: {
      ...source.pack,
      opening: { ...openings[index], delivery: { preset } },
    },
  }).episode;
it("directs identical words with opening-only speed and measured gaps", async () => {
  const a = take("quick"),
    b = take("deadpan");
  expect(a.scenes[0].lines).toEqual(b.scenes[0].lines);
  expect(sceneAudioKey(a, a.scenes[0])).not.toEqual(
    sceneAudioKey(b, b.scenes[0]),
  );
  expect(sceneAudioKey(a, a.scenes[1])).toEqual(sceneAudioKey(b, b.scenes[1]));
  for (const ep of [a, b]) {
    const { timeline } = await voiceEpisode(
      ep,
      async () => new Float32Array(24000),
      {
        ttsFor: (v) => async () =>
          new Float32Array(Math.round(24000 / v.speed)),
      },
    );
    const [first, second] = timeline.scenes[0].lines;
    expect(second.start - first.end).toBeCloseTo(ep === a ? 0.9 : 2.2, 2);
    expect(first.end - first.start).toBeCloseTo(
      1 / (ep === a ? 1.18 : 0.88),
      2,
    );
  }
});
it("reviews a missing bed, lost effect, budget and tail, respecting intentional silence", () => {
  const ep = take("deadpan");
  const s = ep.scenes[0];
  delete s.mood;
  s.sfx = [];
  s.opening!.budget = 1;
  s.reaction!.duration = 5;
  s.dialogueHolds = [];
  expect(productionFindings(ep).map((f) => f.rule)).toEqual(
    expect.arrayContaining([
      "music-bed",
      "reaction-effect",
      "opening-budget",
      "reaction-tail",
    ]),
  );
  const silent = take("quick", 6);
  expect(
    productionFindings(silent).filter(
      (f) => f.rule === "music-bed" || f.rule === "reaction-effect",
    ),
  ).toEqual([]);
});
