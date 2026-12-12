import { expect, it } from "vitest";
import original from "../../examples/series/vinyl-to-saturn.json";
import board from "../../examples/series/storyboards/vinyl-to-saturn.json";
import { SERIES_FORMATS } from "./catalog";
import { compileSeries } from "./compile";
import { discoverFormats } from "./discovery";
import { draftSceneTiming } from "./preview";
import { episodeCues } from "./score";
import { voiceEpisode } from "./voice";

it("discovers the editable pilot and compiles the exact cut used for export", () => {
  for (const topic of [
    "Cinematic edits",
    "beat-synced montage",
    "Vinyl to Saturn",
  ])
    expect(discoverFormats(SERIES_FORMATS, { topic })[0]!.format.id).toBe(
      "cinematic-edits",
    );
  expect(compileSeries(board).episode).toEqual(original);
  expect(compileSeries(original).episode).toEqual(original);
});

it.each([60, 98, 120.5, 180])(
  "scores sixteen beats at %s BPM without invoking speech",
  async (bpm) => {
    const { episode } = compileSeries({
      ...board,
      pack: { ...board.pack, cinematic: { bpm } },
    });
    const { timeline } = await voiceEpisode(episode, async () => {
      throw new Error("Unexpected voice call");
    });
    expect(timeline.total).toBeCloseTo(960 / bpm, 3);
    expect(timeline.total).toBe(draftSceneTiming(episode.scenes[0]!).dur);
    expect(episodeCues(episode, timeline)).toHaveLength(2);
    expect(
      episode.score.moments.find((m) => m.type === "braam")?.offset,
    ).toBeCloseTo(480 / bpm);
  },
);

it("locks camera motion and honours mute choices independently", () => {
  const { episode } = compileSeries({
    ...board,
    reduceMotion: true,
    music: "none",
  });
  expect(episode.scenes[0]!.compose!.elements[0]).toMatchObject({
    type: "cinematic",
    motion: 0,
  });
  expect(episode.score.musicVolume).toBe(0);
  expect(episode.score.sfxVolume).toBeGreaterThan(0);
  const quiet = compileSeries({ ...board, sfx: "off" }).episode;
  expect(quiet.score.sfxVolume).toBe(0);
  expect(quiet.score.musicVolume).toBeGreaterThan(0);
});

it("points at unsupported cinematic inputs instead of dropping the creator's settings", () => {
  for (const [patch, pointer] of [
    [{ format: "16:9" }, "/format"],
    [{ voice: { enabled: true } }, "/voice/enabled"],
    [{ scenes: [...board.scenes, ...board.scenes] }, "/scenes"],
    [
      { pack: { ...board.pack, cinematic: { bpm: 59 } } },
      "/pack/cinematic/bpm",
    ],
    [{ pack: { ...board.pack, id: "recipe-explainer" } }, "/pack/cinematic"],
    [
      { scenes: [{ ...board.scenes[0], staging: { compose: {} } }] },
      "/scenes/0/staging/compose",
    ],
  ] as const)
    expect(() => compileSeries({ ...board, ...patch })).toThrow(pointer);
});
