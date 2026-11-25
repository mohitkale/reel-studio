/**
 * Score a series episode from its JSON: the series synth (vendored unchanged)
 * plays a bed that follows each scene's mood, the story moments the episode
 * asks for, the series sting and end card, and the scenes' sound effects. The
 * mix puts the voice on top and ducks only the music under it, as the series
 * does. Everything is synthesised, deterministic and local.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import type { SeriesEpisode, SeriesTimeline } from "./schema";

type Progression = Array<[number, number[]]>;

/** The parts of the series synth (kit/tools/audio.mjs) the scorer uses. */
interface SeriesSynth {
  PROG: Record<"Am" | "dark" | "warm", Progression>;
  music(fn: () => void): void;
  sfx(fn: () => void): void;
  pads(
    bpm: number,
    t0: number,
    t1: number,
    gain: number,
    prog: Progression,
  ): void;
  groove(
    bpm: number,
    t0: number,
    t1: number,
    level: number,
    prog: Progression,
    gain: number,
  ): void;
  drone(
    t0: number,
    t1: number,
    midi: number,
    gain: number,
    attack: number,
    release: number,
  ): void;
  riser(t0: number, t1: number, gain: number, m0: number, m1: number): void;
  motif(t: number, style: string, gain: number): void;
  braam(t: number, midis: number[], length: number, gain: number): void;
  stab(t: number, midis: number[], length: number, gain: number): void;
  shutter(t: number, gain: number): void;
  pad(
    t0: number,
    t1: number,
    midis: number[],
    gain: number,
    attack: number,
    release: number,
    cut: number,
  ): void;
  impact(t: number, gain: number): void;
  whoosh(tEnd: number, length: number, gain: number): void;
  cue(t: number, type: string, gain: number, dur: number): void;
  finish(dir: string, fadeFrom: number): void;
}

const SYNTH = path.resolve("src/series/glimpse/kit/tools/audio.mjs");

/** How strongly a cue type claims its moment when cues compete. */
const RANK: Record<string, number> = {
  impact: 5,
  stamp: 5,
  cash: 4,
  flip: 4,
  bell: 3,
  chime: 3,
  whoosh: 2,
  "swoosh-down": 2,
  notif: 2,
  type: 1,
  pop: 0,
};
/** Cues closer than this to a stronger one are dropped, so each one lands. */
const MIN_CUE_GAP = 2.4;
/** When the sting's title slams in, seconds from the start of the sting. */
const STING_SLAM = 1.4;

export interface ScoredCue {
  t: number;
  type: string;
  gain: number;
  dur: number;
}

/** The episode's sound-effect cues on the episode clock, strongest kept. */
export function episodeCues(
  episode: SeriesEpisode,
  timeline: SeriesTimeline,
): ScoredCue[] {
  const all: ScoredCue[] = [];
  episode.scenes.forEach((scene, i) => {
    const sc = timeline.scenes[i]!;
    for (const cue of scene.sfx) {
      let local: number;
      let type: string;
      let gain: number;
      let dur: number;
      if (Array.isArray(cue)) {
        [local, type] = cue;
        gain = cue[2] ?? 1;
        dur = cue[3] ?? 0.5;
      } else {
        const line = sc.lines[cue.line];
        if (!line) continue;
        let at = line.start;
        if (cue.word) {
          const index = line.text.indexOf(cue.word);
          at +=
            (Math.max(0, index) / line.text.length) * (line.end - line.start);
        }
        local = at - sc.start + cue.offset;
        ({ type, gain, dur } = cue);
      }
      if (local < 0 || local > sc.dur) continue;
      all.push({ t: sc.start + local, type, gain, dur });
    }
  });
  const strong = all
    .filter((c) => !(c.type === "pop" && c.gain < 0.6))
    .sort(
      (a, b) => (RANK[b.type] ?? 0) - (RANK[a.type] ?? 0) || b.gain - a.gain,
    );
  const kept: ScoredCue[] = [];
  for (const c of strong)
    if (kept.every((k) => Math.abs(k.t - c.t) >= MIN_CUE_GAP)) kept.push(c);
  return kept.sort((a, b) => a.t - b.t);
}

/** Write music.wav and sfx.wav for the episode into `dir`. */
export async function scoreEpisode(
  episode: SeriesEpisode,
  timeline: SeriesTimeline,
  dir: string,
): Promise<{ cues: number; kept: number }> {
  mkdirSync(dir, { recursive: true });
  const { score } = (await import(pathToFileURL(SYNTH).href)) as {
    score: (seconds: number) => SeriesSynth;
  };
  const A = score(timeline.total);
  const { bpm, moments } = episode.score;
  const scene = (id: string) => timeline.scenes.find((s) => s.id === id)!;
  const end = (id: string) => scene(id).start + scene(id).dur;
  const momentTime = (m: (typeof moments)[number]) => {
    const sc = scene(m.scene);
    if (m.line !== undefined && sc.lines[m.line])
      return sc.lines[m.line]!.start + m.offset;
    return (m.from === "end" ? end(m.scene) : sc.start) + m.offset;
  };

  A.music(() => {
    episode.scenes.forEach((s, i) => {
      const sc = timeline.scenes[i]!;
      if (s.format === "sting") {
        const slam = sc.start + STING_SLAM;
        A.shutter(sc.start + 0.02, 1);
        A.braam(slam, [33, 45], 2.6, 0.9);
        A.stab(slam, [33, 45, 52, 57, 64], 2.4, 0.8);
        A.motif(slam + 0.35, "big", 0.85);
      }
      if (s.format === "end") {
        A.motif(sc.start + 0.5, "box", 0.7);
        A.pad(
          sc.start,
          timeline.total,
          [41, 48, 57, 60, 64],
          0.8,
          0.6,
          1.0,
          0.016,
        );
      }
      if (s.mood) {
        const prog = A.PROG[s.mood.progression];
        const a = sc.start;
        const b = sc.start + sc.dur - 0.05;
        A.pads(bpm, a, b, s.mood.pad, prog);
        if (s.mood.level) A.groove(bpm, a + 0.1, b, s.mood.level, prog, 0.85);
      }
    });
    for (const m of moments) {
      const t = momentTime(m);
      const sc = scene(m.scene);
      const until =
        m.toLine !== undefined && sc.lines[m.toLine]
          ? sc.lines[m.toLine]!.start + m.toOffset
          : undefined;
      if (m.type === "drone")
        A.drone(
          t,
          until ?? (m.length ? t + m.length : end(m.scene)),
          m.notes?.[0] ?? 33,
          m.gain,
          m.attack ?? 1.5,
          m.release ?? 0.6,
        );
      else if (m.type === "groove") {
        const s = episode.scenes.find((x) => x.id === m.scene);
        A.groove(
          bpm,
          t,
          until ?? (m.length ? t + m.length : end(m.scene) - 0.05),
          m.level ?? 3,
          A.PROG[s?.mood?.progression ?? "Am"],
          m.gain,
        );
      } else if (m.type === "riser") {
        const length = m.length ?? 3;
        // A riser named from the end of its scene builds up to that point.
        const [t0, t1] =
          until !== undefined
            ? [t, until]
            : m.from === "end" && m.line === undefined
              ? [t - length, t]
              : [t, t + length];
        A.riser(t0, t1, m.gain, m.notes?.[0] ?? 50, m.notes?.[1] ?? 76);
      } else if (m.type === "motif") A.motif(t, m.style ?? "box", m.gain);
      else A.braam(t, m.notes ?? [33, 45], m.length ?? 2.4, m.gain);
    }
  });

  const cues = episodeCues(episode, timeline);
  A.sfx(() => {
    for (const c of cues) A.cue(c.t, c.type, c.gain * 0.9, c.dur);
    episode.scenes.forEach((s, i) => {
      if (s.format === "thumb") {
        // The thumbnail card punches out into the next scene on a whoosh.
        const sc = timeline.scenes[i]!;
        A.whoosh(sc.start + sc.dur, Math.min(0.5, sc.dur * 0.4), 0.8);
        return;
      }
      if (s.format !== "sting") return;
      const slam = timeline.scenes[i]!.start + STING_SLAM;
      A.impact(slam, 0.9);
      A.whoosh(slam - 0.02, 0.35, 0.8);
    });
  });

  const log = console.log;
  console.log = () => {};
  try {
    A.finish(dir, timeline.total - 1.5);
  } finally {
    console.log = log;
  }
  return {
    cues: episode.scenes.reduce((n, s) => n + s.sfx.length, 0),
    kept: cues.length,
  };
}

/**
 * The series mix: voice on top, music ducked under the voice only, sound
 * effects steady, then limited and loudness-normalised (-16 LUFS, -1.5 dBTP).
 */
export function mixEpisode(input: {
  voice: string;
  music: string;
  sfx: string;
  out: string;
  total: number;
  musicVolume: number;
  sfxVolume: number;
}): void {
  const total = (input.total + 0.05).toFixed(3);
  const graph = [
    "[0:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.7,apad[vo]",
    "[vo]asplit=2[vo1][vo2]",
    `[1:a]volume=${input.musicVolume}[mus]`,
    "[mus][vo1]sidechaincompress=threshold=0.025:ratio=6:attack=30:release=420:makeup=1[duck]",
    `[2:a]volume=${input.sfxVolume}[fx]`,
    `[duck][fx][vo2]amix=inputs=3:normalize=0,alimiter=limit=0.89,loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:${total}[out]`,
  ].join(";");
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-i",
      input.voice,
      "-i",
      input.music,
      "-i",
      input.sfx,
      "-filter_complex",
      graph,
      "-map",
      "[out]",
      "-ar",
      "44100",
      "-ac",
      "2",
      input.out,
    ],
    { stdio: "inherit" },
  );
}
