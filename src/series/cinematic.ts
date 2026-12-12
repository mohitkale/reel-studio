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

import type { CinematicSettings, CinematicShot } from "./cinematic-schema";

/** A single source of timing for initial compilation, reordering and live edits. */
export function directShots(
  entries: { id: string; shot: CinematicShot }[],
  settings: CinematicSettings,
  seed: number,
) {
  const { bpm, motion, palette, loop } = settings;
  let startBeat = 0;
  const moments: SeriesEpisode["score"]["moments"] = [];
  const scenes = entries.map(({ id, shot }, index) => {
    // Round boundaries once. Three one-beat cuts at 180 BPM must occupy
    // 333, 334 and 333 milliseconds in both preview and export.
    const boundary = (n: number) => Math.round((n * 60000) / bpm);
    const hold =
      (boundary(startBeat + shot.beats) - boundary(startBeat)) / 1000;
    const base = { scene: id, from: "start" as const, offset: 0, toOffset: 0 };
    const sfx: SeriesScene["sfx"] = [];
    if (shot.cue !== "quiet") {
      moments.push({
        ...base,
        type: "groove",
        length: hold,
        level: shot.cue === "drop" ? 3 : shot.cue === "rise" ? 2 : 1,
        gain: 0.74,
      });
      if (shot.cue === "rise")
        moments.push({ ...base, type: "riser", length: hold, gain: 0.65 });
      if (shot.cue === "drop")
        moments.push({
          ...base,
          type: "braam",
          notes: [33, 45],
          length: Math.min(hold, 2),
          gain: 0.72,
        });
      if (shot.cue === "chime") sfx.push([0, "chime", 0.75, 0.6]);
      else if (shot.cue === "drop") sfx.push([0, "impact", 0.64, 0.4]);
      else if (index && shot.transition !== "cut")
        sfx.push([0, "whoosh", 0.48, 0.4]);
    }
    const previous = entries[index - 1]?.shot;
    const direction = {
      shot,
      bpm,
      startBeat,
      ...(previous && shot.transition !== "cut" ? { previous } : {}),
      ...(loop && index === entries.length - 1
        ? { returnTo: entries[0]!.shot }
        : {}),
    };
    startBeat += shot.beats;
    const element = {
      type: "cinematic" as const,
      motion,
      palette,
      seed,
      direction,
      in: { t: 0, offset: -1 },
    };
    return { id, hold, sfx, element };
  });
  return { scenes, moments, beats: startBeat };
}
