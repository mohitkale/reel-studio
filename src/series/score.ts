import { directorSound } from "./visual-director";
import { routineGrid } from "@/video/routine";
import { reactionSeconds } from "./reaction";
import { illustratedPlan } from "@/engines/hyperframes/double-coffee/illustrated";
import { foley, type CafeAudio } from "@/engines/hyperframes/double-coffee/foley";
/**
 * Score a series episode from its JSON: the series synth (vendored unchanged)
 * plays a bed that follows each scene's mood, the story moments the episode
 * asks for, the series sting and end card, and the scenes' sound effects. The
 * music keeps its configured gain during narration. Creator audio can replace
 * the generated bed. All mixing stays local.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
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
  whoosh(tEnd: number, length: number, gain: number, rise?: boolean): void;
  pluck(t: number, midi: number, gain: number, pan: number, len: number): void;
  tom(t: number, gain: number, f0: number): void;
  hat(t: number, gain: number, open: boolean, pan: number): void;
  tick(t: number, gain: number, pan: number, frequency: number): void;
  clap(t: number, gain: number): void;
  bell(t: number, midi: number, gain: number, pan: number, length: number): void;
  kick(t: number, gain: number, len: number): void;
  alarm(t0: number, t1: number, gain: number): void;
  errBeep(t: number, gain: number): void;
  cue(t: number, type: string, gain: number, dur: number): void;
  finish(dir: string, fadeFrom: number, trim?: { music?: number; sfx?: number }): void;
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
  thud: 4,
  scratch: 4,
  alarm: 3,
  error: 3,
  boing: 2,
  slip: 2,
};

/**
 * Comic effects for skits, built from the synth's own instruments (the vendored
 * synth stays unchanged): a springy boing, a body thud, a record scratch for a
 * freeze frame, a falling slide whistle, an alarm and an error beep.
 */
function comicCue(
  A: SeriesSynth,
  t: number,
  type: string,
  g: number,
  d: number,
): boolean {
  switch (type) {
    case "boing":
      A.pluck(t, 43, 0.9 * g, 0, 0.7);
      A.pluck(t + 0.02, 55, 0.5 * g, 0, 0.5);
      A.tom(t, 0.35 * g, 160);
      return true;
    case "thud":
      A.kick(t, 0.8 * g, 0.4);
      A.tom(t + 0.01, 0.6 * g, 70);
      return true;
    case "scratch":
      A.whoosh(t + 0.1, 0.1, 0.9 * g, true);
      A.whoosh(t + 0.22, 0.12, 0.9 * g, false);
      A.whoosh(t + 0.3, 0.08, 0.7 * g, true);
      return true;
    case "slip":
      A.riser(t, t + 0.5, 2.2 * g, 86, 62);
      return true;
    case "alarm":
      A.alarm(t, t + Math.max(0.6, Math.min(4, d)), 0.8 * g);
      return true;
    case "error":
      A.errBeep(t, 1.2 * g);
      return true;
    default:
      return false;
  }
}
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
export function cueReport(episode: SeriesEpisode, timeline: SeriesTimeline) {
  const suppressed: { path: string; reason: string }[] = [];
  const paths = new Map<ScoredCue, string>();
  const all: ScoredCue[] = [];
  episode.scenes.forEach((scene, i) => {
    const sc = timeline.scenes[i]!;
    for (const [n, cue] of directorSound(scene).entries()) {
      const path = "/scenes/" + i + "/sfx/" + n;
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
        if (!line) {
          suppressed.push({ path, reason: "Choose an existing spoken line." });
          continue;
        }
        let at = line.start;
        if (cue.word && scene.reaction && line.text.includes(cue.word))
          at = reactionSeconds(cue, sc);
        else if (cue.word) {
          const index = line.text.indexOf(cue.word);
          at +=
            line.words?.find((w) => w.text === cue.word)?.startSeconds ??
            (Math.max(0, index) / line.text.length) * (line.end - line.start);
        }
        local = at - sc.start + cue.offset;
        ({ type, gain, dur } = cue);
      }
      if (local < 0 || local > sc.dur) {
        suppressed.push({ path, reason: "Move cue inside scene." });
        continue;
      }
      const event = { t: sc.start + local, type, gain, dur };
      paths.set(event, path);
      all.push(event);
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
  for (const event of all)
    if (!kept.includes(event))
      suppressed.push({
        path: paths.get(event)!,
        reason:
          event.type === "pop" && event.gain < 0.6
            ? "Raise pop gain to 0.6."
            : "Separate competing cues by " + MIN_CUE_GAP + " seconds.",
      });
  return { kept: kept.sort((a, b) => a.t - b.t), suppressed };
}
export function episodeCues(
  episode: SeriesEpisode,
  timeline: SeriesTimeline,
): ScoredCue[] {
  return cueReport(episode, timeline).kept;
}

type Moment = SeriesEpisode["score"]["moments"][number];

/** Where a score moment starts and (when it names one) ends, on the episode clock. */
function momentSpan(
  m: Moment,
  timeline: SeriesTimeline,
): { t: number; until?: number; sceneEnd: number } {
  const sc = timeline.scenes.find((s) => s.id === m.scene)!;
  const sceneEnd = sc.start + sc.dur;
  const t =
    m.line !== undefined && sc.lines[m.line]
      ? sc.lines[m.line]!.start + m.offset
      : (m.from === "end" ? sceneEnd : sc.start) + m.offset;
  const until =
    m.toLine !== undefined && sc.lines[m.toLine]
      ? sc.lines[m.toLine]!.start + m.toOffset
      : undefined;
  return { t, until, sceneEnd };
}

/** The music's silent windows [from, to] in seconds: the episode's "mute" moments. */
export function musicMutes(
  episode: SeriesEpisode,
  timeline: SeriesTimeline,
): Array<[number, number]> {
  return episode.score.moments
    .filter((m) => m.type === "mute")
    .map((m): [number, number] => {
      const { t, until, sceneEnd } = momentSpan(m, timeline);
      return [Math.max(0, t), until ?? (m.length ? t + m.length : sceneEnd)];
    })
    .filter(([a, b]) => b > a);
}

/** Seconds the music fades out over just before a mute, so it stops without a click. */
const MUTE_FADE = 0.03;

/**
 * Silence windows of a 16-bit PCM WAV in place (the music bed after the synth has mixed and
 * normalised it), so everything outside the windows is left exactly as it was.
 */
export function silenceWav(file: string, windows: Array<[number, number]>) {
  if (!windows.length) return;
  const buf = readFileSync(file);
  const channels = buf.readUInt16LE(22);
  const rate = buf.readUInt32LE(24);
  const data = 44;
  const frames = Math.floor((buf.length - data) / (2 * channels));
  for (const [t0, t1] of windows) {
    const f0 = Math.max(0, Math.round((t0 - MUTE_FADE) * rate));
    const s0 = Math.round(t0 * rate);
    const s1 = Math.min(frames, Math.round(t1 * rate));
    for (let n = f0; n < s1; n++) {
      const k = n < s0 ? (s0 - n) / Math.max(1, s0 - f0) : 0;
      for (let ch = 0; ch < channels; ch++) {
        const at = data + (n * channels + ch) * 2;
        buf.writeInt16LE(Math.round(buf.readInt16LE(at) * k), at);
      }
    }
  }
  writeFileSync(file, buf);
}

/** Write music.wav and sfx.wav for the episode into `dir`. */
export async function scoreEpisode(
  episode: SeriesEpisode,
  timeline: SeriesTimeline,
  dir: string,
  localMusic?: Buffer,
  previewEffects?: CafeAudio,
): Promise<{ cues: number; kept: number }> {
  mkdirSync(dir, { recursive: true });
  // a runtime import the bundler leaves alone, so the studio server can score too
  const { score } = (await import(
    /* webpackIgnore: true */ pathToFileURL(SYNTH).href
  )) as {
    score: (seconds: number) => SeriesSynth;
  };
  const A = score(timeline.total);
  const { bpm, moments } = episode.score;
  const scene = (id: string) => timeline.scenes.find((s) => s.id === id)!;
  const end = (id: string) => scene(id).start + scene(id).dur;

  const automatic = !localMusic && !episode.score.soundtrack && episode.score.musicVolume > 0 &&
    moments.every(m => m.type === "mute");
  const bed = automatic &&
    !episode.scenes.some(s => s.mood || s.world || s.cafe || s.format !== "compose") &&
    episode.scenes.some(s => s.director?.musicBed);
  const cartoon = automatic && (episode.world || episode.cafe) &&
    episode.scenes.every(s => !s.mood && !s.world?.routine && (s.world || s.cafe));
  A.music(() => {
    if (localMusic) return;
    // Keep one pulse across reaction cuts. Leave the last line space to land.
    if (cartoon) {
      const playful = episode.scenes.some(s => s.world?.storytime);
      const beat = 60 / bpm;
      const end = Math.max(0, timeline.total - beat);
      A.pads(bpm, 0, end, 0.24, A.PROG.warm);
      for (let i = 0; i * beat < end; i++) {
        const [bass, chord] = A.PROG.warm[Math.floor(i / 4) % A.PROG.warm.length]!;
        const at = i * beat;
        const note = chord[i % chord.length]!;
        if (i % 2 === 0) A.pluck(at, bass + 12, 0.45, -0.1, beat);
        if (i % 4 === 1 || i % 8 === 7) A.bell(at, note + 12, 0.28, 0.15, beat);
        if (playful) {
          if (i % 4 === 2) A.pluck(at + beat / 2, note, 0.26, 0.18, 0.21);
        } else {
          if (i % 2) A.tom(at, 0.12, 145);
          A.hat(at + beat / 2, 0.13, false, 0.15);
        }
      }
    }
    if (bed) {
      // Use the local warm preset. Carry the same bar clock through adjacent
      // shots, leaving gaps wherever a creator kept their original direction.
      let start: number | undefined;
      episode.scenes.forEach((s,i) => {
        if (!s.director?.musicBed) return;
        const sc = timeline.scenes[i]!;
        start ??= sc.start;
        if (episode.scenes[i+1]?.director?.musicBed) return;
        const until = sc.start + sc.dur;
        A.pads(bpm, start, until, 0.55, A.PROG.warm);
        A.groove(bpm, start, until, 1, A.PROG.warm, 0.35);
        start = undefined;
      });
    }
    // A single pulse bridges speech-led cuts, including a short last shot.
    if (episode.score.musicVolume && episode.scenes.every(s =>
      s.compose?.elements.some(e => e.type === "site-card" && e.tour))) {
      A.pads(bpm, 0, timeline.total, 0.5, A.PROG.warm);
      A.groove(bpm, 0.05, timeline.total, 2, A.PROG.warm, 0.8);
    }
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
      const routine = s.world?.routine;
      if (routine && episode.score.musicVolume) {
        // The usual groove quantizes to episode zero. Schedule the same local
        // instruments on the shot's explicit anchors, including a late downbeat.
        const grid = routineGrid(routine);
        for (let k=0;k<grid.total;k++) {
          const at=sc.start+grid.time(k);
          const next=sc.start+grid.time(Math.min(k+1,grid.total));
          const [bass,chord]=A.PROG.warm[Math.floor(k/4)%A.PROG.warm.length]!;
          const half=k+.5<grid.total?sc.start+grid.time(k+.5):undefined;
          const beat=k%4;
          if(routine.style==="salsa"){
            // A two-bar clave, offbeat chords and anticipated bass. Evaluate
            // every subdivision on the marker grid, even across tempo changes.
            if(!beat) A.kick(at,.28,.19);
            if([0,3,5,6].includes(k%8)) A.tick(at,.85,-.24,1560);
            if(beat===3 || k===0) A.pluck(at,bass+12,.59,0,.33);
            if(beat===2) A.clap(at,.22);
            if(half!==undefined){
              if(k%8===1) A.tick(half,.85,-.24,1560);
              if(beat===1) A.pluck(half,bass+19,.46,0,.31);
              if(beat!==2) A.stab(half,chord,Math.min(.18,next-half),beat===1?.18:.11);
              A.hat(half,beat%2?.25:.42,false,.29);
            }
            if(k%8===4 || k%8===7) A.bell(at,chord[beat%3]!+12,.21,.25,.56);
            continue;
          }
          if(routine.style==="action"){
            const move=grid.moves.findLast(m=>m.at<=k)!;
            const soft=move.step==="rest" || move.step==="kneel";
            if(!beat) A.pad(at,sc.start+grid.time(Math.min(k+4,grid.total)),chord,.54,.1,.24,.035);
            if(soft){
              if(!(k%2)) A.bell(at,chord[k%3]!+12,.25,.22,.85);
              continue;
            }
            if(!beat || beat===3) A.kick(at,beat?.26:.45,.23);
            if(beat===2) A.clap(at,.33);
            A.pluck(at,beat%2?chord[k%3]!:bass+12,beat%2?.25:.51,-.16,.4);
            if(half!==undefined){
              A.hat(half,.39,false,.32);
              if(beat===1 || beat===3) A.tom(half,.19,beat===1?147:96);
            }
            continue;
          }
          if(k%4===0) A.pad(at,sc.start+grid.time(Math.min(k+4,grid.total)),chord,.43,.12,.2,.025);
          A.kick(at,k%4===0?.6:.37,Math.min(.24,next-at));
          A.pluck(at,bass,.43,0,Math.min(.28,next-at));
          if(k+.5<grid.total) A.tom(sc.start+grid.time(k+.5),.16,k%2?206:280);
        }
      } else if (s.mood) {
        const prog = A.PROG[s.mood.progression];
        const a = sc.start;
        const b = sc.start + sc.dur - 0.05;
        A.pads(bpm, a, b, s.mood.pad, prog);
        if (s.mood.level) A.groove(bpm, a + 0.1, b, s.mood.level, prog, 0.85);
      }
    });
    for (const m of moments) {
      // a mute is applied to the finished music below
      if (m.type === "mute") continue;
      const { t, until } = momentSpan(m, timeline);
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
    for (const c of cues)
      if (!comicCue(A, c.t, c.type, c.gain * 0.9, c.dur))
        A.cue(c.t, c.type, c.gain * 0.9, c.dur);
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
    // The synth normalizes each stem separately. A lone quiet accent would
    // otherwise be promoted to the same peak as a full-scale authored hit.
    const accentsOnly = cues.length > 0 && episode.scenes.every(s => !s.sfx.length && s.format === "compose");
    A.finish(dir, timeline.total - 1.5, {
      ...(bed ? { music: 0.49 } : cartoon ? { music: 0.29 } : {}),
      ...(accentsOnly ? { sfx: 0.37 } : {}),
    });
  } finally {
    console.log = log;
  }
  const music = path.join(dir, "music.wav");
  if (localMusic) writeFileSync(music, localMusic);
  silenceWav(music, musicMutes(episode, timeline));
  if (episode.cafe || episode.world) {
    const plan = previewEffects ?? illustratedPlan(episode, timeline);
    writeFileSync(path.join(dir,"sfx.wav"),foley(plan));
    return { cues: plan.sounds.length, kept: plan.sounds.length };
  }
  return {
    cues: episode.scenes.reduce((n, s) => n + directorSound(s).length, 0),
    kept: cues.length,
  };
}

const TARGET_LUFS = -16;
// Leave half a decibel of headroom for AAC reconstruction above the WAV.
const MIX_PEAK_DB = -2;

/** Mix voice, music and effects at fixed gains, then master the combined audio. */
export function mixEpisode(input: {
  voice: string;
  music: string;
  sfx: string;
  out: string;
  total: number;
  musicVolume: number;
  sfxVolume: number;
  /** The brand's stings (M9.3): the intro plays from the start, the outro ends with the episode. */
  stings?: { intro?: string; outro?: string };
  sources?: Array<{
    file: string;
    gain: number;
    start: number;
    duration: number;
    at: number;
    lines: Array<{ start: number; end: number }>;
  }>;
}): void {
  const total = (input.total + 0.05).toFixed(3);
  const stings = [input.stings?.intro, input.stings?.outro];
  const extra: string[] = [];
  const graphExtra: string[] = [];
  const labels: string[] = [];
  stings.forEach((file, i) => {
    if (!file) return;
    const k = 3 + extra.length / 2;
    const at = i === 0 ? 0 : Math.max(0, input.total - probeSeconds(file));
    const delay = Math.round(at * 1000);
    labels.push(`[st${k}]`);
    extra.push("-i", file);
    graphExtra.push(
      `[${k}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${delay}|${delay}[st${k}]`,
    );
  });
  for (const clip of input.sources ?? []) {
    const k = 3 + extra.length / 2,
      delay = Math.round(clip.at * 1000);
    extra.push("-i", clip.file);
    const dialogue = clip.lines
      .map((l) => "between(t," + l.start + "," + l.end + ")")
      .join("+");
    const duck = dialogue ? ",volume=0.22:enable='" + dialogue + "'" : "";
    labels.push("[src" + k + "]");
    graphExtra.push(
      "[" +
        k +
        ":a:0]atrim=start=" +
        clip.start +
        ":duration=" +
        clip.duration +
        ",asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=stereo,volume=" +
        clip.gain +
        ",adelay=" +
        delay +
        "|" +
        delay +
        duck +
        "[src" +
        k +
        "]",
    );
  }
  const graph = [
    "[0:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.7,apad[vo]",
    `[1:a]volume=${input.musicVolume}[mus]`,
    `[2:a]volume=${input.sfxVolume}[fx]`,
    ...graphExtra,
    `[mus][fx][vo]${labels.join("")}amix=inputs=${3 + labels.length}:normalize=0,atrim=0:${total}`,
  ].join(";");
  const inputs = [
    "-i",
    input.voice,
    "-i",
    input.music,
    "-i",
    input.sfx,
    ...extra,
  ];
  // A single-pass loudnorm also rides the music as speech starts and stops.
  // Measure the entire mix first, then apply one constant gain.
  const measurement = spawnSync(
    "ffmpeg",
    [
      "-nostdin",
      "-hide_banner",
      "-nostats",
      ...inputs,
      "-filter_complex",
      graph +
        `,loudnorm=I=${TARGET_LUFS}:TP=${MIX_PEAK_DB}:LRA=11:print_format=json[out]`,
      "-map",
      "[out]",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  if (measurement.error) throw measurement.error;
  const report = measurement.stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
  if (measurement.status !== 0 || !report)
    throw new Error("Could not measure Series audio: " + measurement.stderr);
  const stats = z
    .object({ input_i: z.string(), input_tp: z.string() })
    .parse(JSON.parse(report[0]));
  const loudness = Number(stats.input_i),
    peak = Number(stats.input_tp);
  // Silent or very short clips can report -inf. Never amplify those.
  const measurable = Number.isFinite(loudness) && Number.isFinite(peak);
  const gain = measurable
    ? TARGET_LUFS - loudness
    : Number.isFinite(peak)
      ? Math.min(0, MIX_PEAK_DB - peak)
      : 0;
  // A single consonant or effect must not turn down an entire episode.
  // Limit just the oversampled peaks, disable automatic makeup gain and
  // compensate for lookahead so speech stays aligned with the captions.
  const limiter =
    measurable && peak + gain > MIX_PEAK_DB
      ? `,aresample=192000,alimiter=limit=${10 ** (MIX_PEAK_DB / 20)}:level=false:latency=true,aresample=44100,ebur128=framelog=quiet`
      : "";
  const writeMix = (db: number) => {
    const result = spawnSync(
      "ffmpeg",
      [
        "-nostdin",
        "-hide_banner",
        "-nostats",
        "-y",
        ...inputs,
        "-filter_complex",
        graph + `,volume=${db}dB${limiter}[out]`,
        "-map",
        "[out]",
        "-ar",
        "44100",
        "-ac",
        "2",
        input.out,
      ],
      { encoding: "utf8" },
    );
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw new Error("Could not mix Series audio: " + result.stderr);
    return Number(result.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  };
  // Dense peaks can bring the measured mix below target. Correct once from
  // the original tracks with the same ceiling, never boosting gated silence.
  const after = writeMix(gain);
  if (limiter && after > -70 && after < TARGET_LUFS - 0.3)
    writeMix(gain + Math.min(3, TARGET_LUFS - after));
}

/** A file's length in seconds (0 when ffprobe cannot read it). */
function probeSeconds(file: string): number {
  try {
    const out = execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ],
      { encoding: "utf8" },
    );
    const s = Number(out.trim());
    return Number.isFinite(s) && s > 0 ? s : 0;
  } catch {
    return 0;
  }
}
