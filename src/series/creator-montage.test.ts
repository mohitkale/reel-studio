import { expect, it } from "vitest";
import { creatorMontage, montageExample, scoreCreatorReel } from "./creator-montage";

it("stages a narrated build with a real synth bed and a cue before the payoff", () => {
  const lines = montageExample.split("\n");
  const { scenes, score } = scoreCreatorReel(creatorMontage(lines), "Build");
  expect(scenes.map((s) => s.lines[0]?.text)).toEqual(lines);
  expect(scenes.map((s) => s.mood?.level)).toEqual([1, 1, 2, 3]);
  expect(scenes[0]?.compose?.elements[0]).toMatchObject({ type: "cinematic", direction: { startBeat: 0 } });
  expect(score.moments).toMatchObject([{ scene: "s03", type: "riser", from: "end" }]);
  expect(scenes.at(-1)?.sfx.length).toBeGreaterThan(0);
});

it("keeps authored moods and offers a true voice-only mix without mutating the source", () => {
  const scenes = creatorMontage(["One more rep."]);
  scenes[0]!.mood = { level: 2, progression: "warm", pad: 0.8 };
  expect(scoreCreatorReel(scenes, "Drive").scenes[0]?.mood).toEqual(scenes[0]!.mood);
  const off = scoreCreatorReel(scenes, "Voice only");
  expect(off.score).toMatchObject({ musicVolume: 0, sfxVolume: 0, moments: [] });
  expect(off.scenes[0]?.sfx).toEqual([]);
  expect(scenes[0]?.sfx.length).toBeGreaterThan(0);
});
