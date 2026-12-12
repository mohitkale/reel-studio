import type { SeriesEpisode, SeriesScene } from "@/series/schema";

/** Four bars in 4/4, measured from the first downbeat of one silent scene. */
export function cinematicTiming(
  bpm: number,
  sceneId: string,
): {
  hold: number;
  score: SeriesEpisode["score"];
  sfx: SeriesScene["sfx"];
} {
  if (!Number.isFinite(bpm) || bpm < 60 || bpm > 180)
    throw new RangeError("Choose a tempo from 60 to 180 BPM.");
  const beat = 60 / bpm;
  const drop = 8 * beat;
  const start = { scene: sceneId, from: "start", toOffset: 0 } as const;
  return {
    hold: 16 * beat,
    score: {
      bpm,
      musicVolume: 0.75,
      sfxVolume: 0.36,
      moments: [
        {
          ...start,
          type: "groove",
          offset: 0,
          length: drop,
          level: 2,
          gain: 0.72,
        },
        {
          ...start,
          type: "riser",
          offset: 4 * beat,
          length: 4 * beat,
          gain: 0.8,
        },
        { ...start, type: "groove", offset: drop, level: 3, gain: 0.95 },
        {
          ...start,
          type: "braam",
          offset: drop,
          notes: [36, 43],
          length: 3 * beat,
          gain: 0.7,
        },
      ],
    },
    // The synth peaks 250/300 ms after each cue. Land on the portal and the match cut.
    sfx: [
      [4 * beat - 0.25, "whoosh", 1, 0.4],
      [14 * beat - 0.3, "swoosh-down", 0.8, 0.5],
    ],
  };
}
