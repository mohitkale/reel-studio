/**
 * Voice a series episode the way the series does: local Kokoro, one voice, and
 * the timing the scene compositions are written against.
 *
 * Short passages can flow across lines. Longer passages use measured line
 * durations and punctuation-aware pauses. Takes are cached by text, voice
 * and speed so a new reading can reuse unchanged phrases.
 *
 * Writes the episode timeline (the shape the series kit reads) and one voice
 * track at Kokoro's native 24 kHz.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  lineVoice,
  isCloudVoice,
  type SeriesVoice,
  type CloudVoice,
} from "./voice-selection";
import type { SpeechWord } from "@/lib/speech-words";
import { parseWav, pcmToWav } from "@/lib/wav";
import type { SeriesEpisode, SeriesScene, SeriesTimeline } from "./schema";
import { routineLineStarts } from "@/video/routine";
import { scenePauses } from "./skit-pause";
import { breathSeconds, narrationPhrases } from "./narration";
import { envelopeMouth, visemeTrack } from "./visemes";

export const SERIES_VOICE_RATE = 24000;
const LEAD = 0.5;
const GAP = 0.5;
const TAIL = 0.6;
/** Expected silence between two lines inside one take, in seconds. */
const LINE_PAUSE = 0.45;
/** kokoro-js truncates past 510 phoneme tokens; keep each take well inside it. */
const MAX_TAKE_CHARS = 320;

export type Synthesize = (text: string) => Promise<Float32Array>;

/** 16-bit mono WAV of a take. */
export function monoWav(
  samples: Float32Array,
  rate = SERIES_VOICE_RATE,
): Buffer {
  const pcm = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]!));
    pcm.writeInt16LE(Math.round(v < 0 ? v * 0x8000 : v * 0x7fff), i * 2);
  }
  return pcmToWav(pcm, { sampleRate: rate, channels: 1, bitsPerSample: 16 });
}

export function readMono16(buf: Buffer): Float32Array {
  const info = parseWav(buf);
  const out = new Float32Array(info.dataLength / 2);
  for (let i = 0; i < out.length; i++)
    out[i] = buf.readInt16LE(info.dataOffset + i * 2) / 32768;
  return out;
}

/** Trim leading and trailing silence, keeping 10 ms before and 25 ms after. */
function trimSilence(a: Float32Array): Float32Array {
  let first = -1;
  let last = -1;
  for (let i = 0; i < a.length; i++)
    if (Math.abs(a[i]!) > 0.004) {
      if (first < 0) first = i;
      last = i;
    }
  if (first < 0) return a;
  return a.slice(Math.max(0, first - 240), Math.min(a.length, last + 600));
}

/** Sentence groups short enough for one Kokoro pass each. */
export function splitForKokoro(text: string, max = MAX_TAKE_CHARS): string[] {
  if (text.length <= max) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const groups: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && (current + sentence).length > max) {
      groups.push(current.trim());
      current = "";
    }
    current += sentence;
  }
  if (current.trim()) groups.push(current.trim());
  return groups;
}

/** Punctuation kept as is between phonemized runs (kokoro-js's own pattern). */
const PUNCTUATION = /(\s*[;:,.!?¡¿—…"«»“”(){}[\]]+\s*)+/g;

/**
 * The phonemes of a text as Kokoro reads them: runs of words phonemized (with
 * stress marks), punctuation kept between them.
 */
export async function phonemesOf(
  text: string,
  phonemize: (text: string) => Promise<string>,
): Promise<string> {
  let out = "";
  let at = 0;
  for (const m of text.matchAll(PUNCTUATION)) {
    if (m.index! > at) out += await phonemize(text.slice(at, m.index));
    out += m[0];
    at = m.index! + m[0].length;
  }
  if (at < text.length) out += await phonemize(text.slice(at));
  // the symbol fixes Kokoro applies before tokenising
  return out
    .replace(/ʲ/g, "j")
    .replace(/r/g, "ɹ")
    .replace(/x/g, "k")
    .replace(/ɬ/g, "l")
    .trim();
}

/**
 * Batches of at most 510 phonemes, cut only at punctuation: a port of
 * kokoro_onnx's _split_phonemes, which voiced the series. Kokoro picks its
 * speaking style from each batch's length, so cutting differently (say at a
 * fixed number of characters) changes the pace of the whole take.
 */
export function splitPhonemes(phonemes: string, max = 510): string[] {
  const batches: string[] = [];
  let current = "";
  for (const raw of phonemes.split(/([.,!?;])/)) {
    const part = raw.trim();
    if (!part) continue;
    if (current.length + part.length + 1 >= max) {
      batches.push(current.trim());
      current = part;
    } else if (".,!?;".includes(part)) current += part;
    else current += (current ? " " : "") + part;
  }
  if (current) batches.push(current.trim());
  return batches;
}

/** Trim each part's edges and join them, as the series' voicing did per batch. */
export function joinTakes(parts: Float32Array[]): Float32Array {
  return concat(parts.map(trimSilence));
}

function concat(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Quiet stretches of at least 50 ms, inside the take (not at its edges), in seconds. */
export function quietRuns(
  a: Float32Array,
  rate = SERIES_VOICE_RATE,
): Array<[number, number]> {
  const hop = Math.floor(0.01 * rate);
  const n = Math.floor(a.length / hop);
  const rms = Array.from({ length: n }, (_, i) => {
    let sum = 0;
    for (let k = i * hop; k < (i + 1) * hop; k++) sum += a[k]! * a[k]!;
    return Math.sqrt(sum / hop);
  });
  const sorted = [...rms].sort((x, y) => x - y);
  const p90 =
    sorted[
      Math.min(sorted.length - 1, Math.floor(0.9 * (sorted.length - 1)))
    ] ?? 0;
  const threshold = Math.max(0.006, 0.06 * p90);
  const runs: Array<[number, number]> = [];
  for (let i = 0; i < n;) {
    if (rms[i]! < threshold) {
      let j = i;
      while (j < n && rms[j]! < threshold) j++;
      if (j - i >= 5 && i > 0 && j < n) runs.push([i * 0.01, j * 0.01]);
      i = j;
    } else i++;
  }
  return runs;
}

/**
 * Where each line of a flowing take ends and the next begins: the pause
 * nearest to where the lines, voiced alone, say the boundary should be.
 */
export function lineBounds(
  take: Float32Array,
  soloSeconds: number[],
  rate = SERIES_VOICE_RATE,
): Array<[number, number]> {
  const d = take.length / rate;
  const scale =
    d /
    (soloSeconds.reduce((a, b) => a + b, 0) +
      LINE_PAUSE * (soloSeconds.length - 1));
  const runs = quietRuns(take, rate).filter(([a, b]) => b - a >= 0.12);
  const bounds: Array<[number, number]> = [];
  let after = 0;
  for (let n = 0; n < soloSeconds.length - 1; n++) {
    const expected =
      scale *
      (soloSeconds.slice(0, n + 1).reduce((a, b) => a + b, 0) +
        LINE_PAUSE * n +
        LINE_PAUSE / 2);
    const candidates = runs.filter(
      ([a, b]) => a > after + 0.2 && Math.abs((a + b) / 2 - expected) < 0.9,
    );
    const run = candidates.length
      ? candidates.reduce((best, r) =>
          Math.abs((r[0] + r[1]) / 2 - expected) - (r[1] - r[0]) <
          Math.abs((best[0] + best[1]) / 2 - expected) - (best[1] - best[0])
            ? r
            : best,
        )
      : ([expected - 0.05, expected + 0.05] as [number, number]);
    bounds.push(run);
    after = run[1];
  }
  return bounds;
}

/** A synthesiser that caches every take on disk, keyed by text, voice and speed. */
export function cachedSynth(
  synth: (text: string) => Promise<Float32Array>,
  key: string,
  cacheDir = process.env.REEL_SERIES_LOCAL_TAKE_DIR ||
    path.join(os.homedir(), ".cache", "reel-studio", "series-vo"),
  /** How a long text is cut into Kokoro passes (default: by characters). */
  split: (text: string) => Promise<string[]> | string[] = splitForKokoro,
): Synthesize {
  mkdirSync(cacheDir, { recursive: true });
  return async (text) => {
    const hash = createHash("sha256")
      .update(`${text}|${key}`)
      .digest("hex")
      .slice(0, 32);
    const file = path.join(cacheDir, `${hash}.wav`);
    if (existsSync(file)) return readMono16(readFileSync(file));
    const parts: Float32Array[] = [];
    for (const group of await split(text))
      parts.push(trimSilence(await synth(group)));
    const audio = concat(parts);
    writeFileSync(file, monoWav(audio));
    return audio;
  };
}

export interface SeriesVoiceResult {
  timeline: SeriesTimeline;
  /** The whole episode's narration at 24 kHz. */
  voice: Float32Array;
}

/** Seconds between two speakers' lines when a scene changes voice (a dialogue turn). */
const TURN_GAP = 0.3;

export async function voiceEpisode(
  episode: SeriesEpisode,
  tts: Synthesize,
  options: {
    onLine?: () => void;
    cloudTake?: (
      v: CloudVoice,
      text: string,
      location: string,
    ) => Promise<{ samples: Float32Array; words?: SpeechWord[] }>;
    flow?: (sceneId: string) => boolean;
    /** The synthesiser for a cast member's own voice (lines with `who`); default: `tts`. */
    ttsFor?: (voice: SeriesVoice) => Synthesize;
    /** The phonemes Kokoro reads for a text: with `lipSync: "phonemes"`, each line gets a mouth track. */
    phonemes?: (text: string) => Promise<string>;
  } = {},
): Promise<SeriesVoiceResult> {
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const say = (line: { text: string; say?: string; ipa?: string }) =>
    line.ipa ?? line.say ?? line.text;
  const clips: Array<[number, Float32Array]> = [];
  const scenes: SeriesTimeline["scenes"] = [];
  const voices = new Map(
    (episode.cast ?? []).flatMap((c) =>
      c.voice ? [[c.id, c.voice] as const] : [],
    ),
  );
  const synths = new Map<string, Synthesize>();
  let speed: number | undefined;
  const selectedVoice = (who?: string) => {
    const v =
      (who ? voices.get(who) : undefined) ??
      (speed !== undefined ? episode.voice : undefined);
    return v && speed !== undefined && !isCloudVoice(v) ? { ...v, speed } : v;
  };
  /** A line's voice: its speaker's, or the episode's. */
  const voiceKey = (line: { who?: string }) => {
    const v = selectedVoice(line.who);
    return v && (options.ttsFor || isCloudVoice(v)) ? JSON.stringify(v) : "";
  };
  const synthFor = (line: { who?: string }): Synthesize => {
    const key = voiceKey(line);
    if (!key) return tts;
    if (!synths.has(key))
      synths.set(key, options.ttsFor!(selectedVoice(line.who)!));
    return synths.get(key)!;
  };
  const phonemes =
    episode.episode.lipSync === "phonemes" ? options.phonemes : undefined;
  /** A line's mouth track over [a, b] of its take, when lip sync reads phonemes. */
  const track = async (
    line: { text: string; say?: string; ipa?: string },
    take: Float32Array,
    a: number,
    b: number,
  ) =>
    phonemes
      ? {
          vis: visemeTrack(line.ipa ?? (await phonemes(say(line))), take, a, b),
        }
      : {};
  let t = 0;
  for (const scene of episode.scenes) {
    speed = scene.opening?.delivery?.speed;
    const s0 = t;
    const {take:recorded,outro=0}=scene.world?.storytime ?? {};
    if (recorded) {
      const line=scene.lines[0]!;
      const bytes=Buffer.from(recorded.pcm,"base64");
      const samples=new Float32Array(bytes.length/2);
      for(let i=0;i<samples.length;i++) samples[i]=bytes.readInt16LE(i*2)/32768;
      const voice=samples.subarray(Math.round(recorded.start*SERIES_VOICE_RATE),Math.round(recorded.end*SERIES_VOICE_RATE));
      const vis=recorded.mouth ?? envelopeMouth(voice);
      const dur=Math.max(scene.hold??0,samples.length/SERIES_VOICE_RATE)+outro;
      clips.push([s0,samples]);
      scenes.push({id:scene.id,slug:scene.slug,start:r3(s0),dur:r3(dur),lines:[{
        n:0,text:line.text,who:line.who,start:r3(s0+recorded.start),end:r3(s0+recorded.end),vis,
      }]});
      options.onLine?.();
      t+=dur;
      continue;
    }
    const lines: SeriesTimeline["scenes"][number]["lines"] = [];
    let cur = s0 + (scene.lines.length ? (scene.lead ?? LEAD) : 0);
    const flow = options.flow
      ? options.flow(scene.id)
      : scene.data.flow !== false;
    // Runs of lines in one voice: each run is read as the series reads a scene
    // (one flowing take, or a take per line); a change of speaker is a short turn gap.
    // A freeze that pauses the voice (a label's `pause`) ends a run and adds its silence.
    const pauses = scenePauses(scene);
    const starts = routineLineStarts(scene.world?.routine);
    const runs: Array<Array<[number, SeriesScene["lines"][number]]>> = [];
    scene.lines.forEach((line, n) => {
      const last = runs[runs.length - 1];
      if (
        last &&
        voiceKey(last[0]![1]) === voiceKey(line) &&
        starts[n] === undefined &&
        !pauses.has(n - 1)
      )
        last.push([n, line]);
      else runs.push([[n, line]]);
    });
    const turnGap =
      typeof scene.data.turnGap === "number" ? scene.data.turnGap : TURN_GAP;
    for (const [r, run] of runs.entries()) {
      if (r > 0) {
        const prev = runs[r - 1]!;
        const [n0, last] = prev[prev.length - 1]!;
        cur += pauses.get(n0) ?? 0;
        if (voiceKey(last) !== voiceKey(run[0]![1])) cur += turnGap;
      }
      const cue = starts[run[0]![0]];
      if (cue !== undefined) cur = Math.max(cur, s0 + cue);
      const selection = lineVoice(episode, run[0]![1].who);
      const cloud = isCloudVoice(selection);
      const speak = cloud ? tts : synthFor(run[0]![1]);
      const entry = (
        n: number,
        line: SeriesScene["lines"][number],
        a: number,
        b: number,
        vis: { vis?: string } = {},
      ) => ({
        n,
        text: line.text,
        ...(line.who ? { who: line.who } : {}),
        start: r3(a),
        end: r3(b),
        ...vis,
      });
      const passage = run.map(([, l]) => say(l)).join(" ");
      if (
        flow &&
        !cloud &&
        run.length > 1 &&
        scene.data.gap === undefined &&
        narrationPhrases(passage).length === 1
      ) {
        const take = await speak(passage);
        const d = take.length / SERIES_VOICE_RATE;
        const solo: number[] = [];
        for (const [, line] of run)
          solo.push((await speak(say(line))).length / SERIES_VOICE_RATE);
        const bounds = lineBounds(take, solo);
        let start = 0;
        for (const [k, [n, line]] of run.entries()) {
          const end = k < bounds.length ? bounds[k]![0] : d;
          lines.push(
            entry(
              n,
              line,
              cur + start,
              cur + end,
              await track(line, take, start, end),
            ),
          );
          if (k < bounds.length) start = bounds[k]![1];
          options.onLine?.();
        }
        clips.push([cur, take]);
        cur += d;
      } else {
        for (const [k, [n, line]] of run.entries()) {
          if (cloud && !options.cloudTake)
            throw new Error("Cloud voice needs a prepared take");
          const cached = cloud
            ? await options.cloudTake!(
                selection,
                say(line),
                `scenes.${episode.scenes.indexOf(scene)}.lines.${n}`,
              )
            : undefined;
          const take = cached?.samples ?? (await speak(say(line)));
          const d = take.length / SERIES_VOICE_RATE;
          clips.push([cur, take]);
          lines.push({
            ...entry(
              n,
              line,
              cur,
              cur + d,
              cloud ? {} : await track(line, take, 0, d),
            ),
            ...(cached
              ? {
                  vis: envelopeMouth(take),
                  mouthSource: "envelope" as const,
                  words: cached.words,
                  timingSource: cached.words
                    ? ("provider" as const)
                    : ("estimated" as const),
                }
              : {}),
          });
          const gap =
            typeof scene.data.gap === "number"
              ? scene.data.gap
              : flow
                ? breathSeconds(say(line))
                : GAP;
          cur += d + (k < run.length - 1 ? gap : 0);
          options.onLine?.();
        }
      }
    }
    // a pause after the last line holds the scene before its tail
    cur += pauses.get(scene.lines.length - 1) ?? 0;
    const end = Math.max(
      cur + (scene.tail ?? TAIL),
      scene.hold != null ? s0 + scene.hold : 0,
    ) + outro;
    scenes.push({
      id: scene.id,
      slug: scene.slug,
      start: r3(s0),
      dur: r3(end - s0),
      lines,
    });
    t = end;
  }
  const voice = new Float32Array(Math.ceil((t + 0.2) * SERIES_VOICE_RATE));
  for (const [start, take] of clips) {
    const i = Math.round(start * SERIES_VOICE_RATE);
    for (let k = 0; k < take.length && i + k < voice.length; k++)
      voice[i + k]! += take[k]!;
  }
  return { timeline: { total: r3(t), scenes }, voice };
}
