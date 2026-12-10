/**
 * Warnings that matter (M8.6): things that validate and render, but not as
 * meant. Each names the JSON path to fix.
 *   - a skit character that is not in the episode's cast, or a beat's `who`
 *     that is not on that skit's stage (a line's `who` is already an issue);
 *   - a `point` target off the 1920 x 1080 stage;
 *   - a freeze-and-label card on screen for less than 1 s;
 *   - a cue word that occurs more than once in its line (the cue fires on the first);
 *   - a voice the series voice cannot speak yet: its phonemizer reads English only (M9.5).
 */
import { draftSceneTiming } from "./preview";
import type { SeriesEpisode } from "./schema";
import { isCloudVoice, lineVoice, localHindiSpeech } from "./voice-selection";
import { seriesVoiceSpeaks } from "./language";

export interface SeriesWarning {
  path: string;
  message: string;
}

type Scene = SeriesEpisode["scenes"][number];
type Timing = ReturnType<typeof draftSceneTiming>;
type Anchor =
  | number
  | {
      t?: number;
      end?: number;
      line?: number;
      word?: string;
      at?: "start" | "end";
      offset?: number;
    };

/** Seconds into the scene, the way the compose runtime resolves a cue (draft timing). */
export function anchorSeconds(
  a: unknown,
  timing: Timing,
  text: (n: number) => string | undefined,
): number | null {
  if (a == null) return null;
  if (typeof a === "number") return a;
  if (typeof a !== "object") return null;
  const o = a as Exclude<Anchor, number>;
  const off = o.offset ?? 0;
  if (o.t != null) return o.t + off;
  if (o.end != null) return timing.dur + o.end + off;
  const line = o.line != null ? timing.lines[o.line] : undefined;
  if (!line) return null;
  if (o.at === "end") return line.end + off;
  if (!o.word) return line.start + off;
  const L = text(o.line!) ?? "";
  const i = Math.max(0, L.indexOf(o.word));
  return (
    line.start + (i / Math.max(1, L.length)) * (line.end - line.start) + off
  );
}

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/**
 * Where a cue word lands: how often it occurs as a whole word, and whether the
 * runtime's match (the first `indexOf`) sits inside a longer word ("app" in
 * "happy").
 */
export function cueWordMatches(
  text: string,
  word: string,
): { whole: number; insideWord: boolean } {
  if (!word) return { whole: 0, insideWord: false };
  // an edge of the cue that is punctuation ("? Any") needs no boundary there
  const bounded = (i: number) =>
    (!isWordChar(word[0]) || !isWordChar(text[i - 1])) &&
    (!isWordChar(word[word.length - 1]) || !isWordChar(text[i + word.length]));
  let whole = 0;
  for (
    let i = text.indexOf(word);
    i >= 0;
    i = text.indexOf(word, i + word.length)
  )
    if (bounded(i)) whole += 1;
  const first = text.indexOf(word);
  return { whole, insideWord: first >= 0 && !bounded(first) };
}

const STAGE = { w: 1920, h: 1080 };
const offStage = (p: [number, number]) =>
  p[0] < 0 || p[0] > STAGE.w || p[1] < 0 || p[1] > STAGE.h;

function skitWarnings(
  episode: SeriesEpisode,
  scene: Scene,
  n: number,
  out: SeriesWarning[],
): void {
  const castIds = new Set((episode.cast ?? []).map((c) => c.id));
  const timing = draftSceneTiming(scene);
  const text = (k: number) => scene.lines[k]?.text;
  scene.compose?.elements.forEach((el, i) => {
    const at = `scenes.${n}.compose.elements.${i}`;
    if (el.type === "recipe" && el.recipe === "skit-with-diagram") {
      el.cast.forEach((c, k) => {
        if (!castIds.has(c.id))
          out.push({
            path: `${at}.cast.${k}.id`,
            message: `Scene ${scene.id}: "${c.id}" is not in the episode's cast, so it has no name or voice of its own`,
          });
      });
      return;
    }
    if (el.type !== "skit") return;
    const onStage = new Set(el.cast.map((c) => c.id));
    el.cast.forEach((c, k) => {
      if (!castIds.has(c.id))
        out.push({
          path: `${at}.cast.${k}.id`,
          message: `Scene ${scene.id}: "${c.id}" is not in the episode's cast${c.name ? "" : ", so it has no name"}; its lines cannot be voiced as that character`,
        });
      if (c.target && offStage(c.target))
        out.push({
          path: `${at}.cast.${k}.target`,
          message: `Scene ${scene.id}: ${c.id} points at [${c.target.join(", ")}], off the 1920 x 1080 stage`,
        });
    });
    const who = (id: string | undefined, path: string) => {
      if (id && !onStage.has(id))
        out.push({
          path,
          message: `Scene ${scene.id}: "${id}" is not on this skit's stage (its cast is ${[...onStage].join(", ")}); the beat does nothing`,
        });
    };
    (el.do ?? []).forEach((d, k) => {
      who(d.who, `${at}.do.${k}.who`);
      if (d.target && offStage(d.target))
        out.push({
          path: `${at}.do.${k}.target`,
          message: `Scene ${scene.id}: ${d.who} points at [${d.target.join(", ")}], off the 1920 x 1080 stage`,
        });
    });
    (el.actions ?? []).forEach((a, k) => {
      who(a.who, `${at}.actions.${k}.who`);
      who(a.with, `${at}.actions.${k}.with`);
    });
    (el.reactions ?? []).forEach((r, k) =>
      who(r.who, `${at}.reactions.${k}.who`),
    );
    (el.labels ?? []).forEach((l, k) => {
      const from = anchorSeconds(l.at, timing, text);
      if (from == null) return;
      // as the skit holds a card: until, or dur, or (with a pause) the pause, or 3 s
      const until =
        l.until != null ? anchorSeconds(l.until, timing, text) : null;
      const paused =
        l.pause != null && typeof l.at === "object" && l.at.line != null
          ? (timing.lines[l.at.line]?.end ?? from) + l.pause - from
          : null;
      const secs = until != null ? until - from : (l.dur ?? paused ?? 3);
      if (secs < 1)
        out.push({
          path: `${at}.labels.${k}`,
          message: `Scene ${scene.id}: the "${l.term}" card is on screen for ${Math.max(0, secs).toFixed(1)} s; give it at least 1 s to be read`,
        });
    });
  });
}

/** A cue on a word that occurs more than once in its line. */
function repeatedWordWarnings(
  scene: Scene,
  n: number,
  out: SeriesWarning[],
): void {
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${at}.${i}`));
    if (typeof v !== "object" || v === null) return;
    const o = v as Record<string, unknown>;
    if (
      typeof o.line === "number" &&
      typeof o.word === "string" &&
      scene.lines[o.line]
    ) {
      const m = cueWordMatches(scene.lines[o.line]!.text, o.word);
      if (m.insideWord)
        out.push({
          path: `${at}.word`,
          message: `Scene ${scene.id}: "${o.word}" first matches inside a longer word in line ${o.line}; the cue fires there (use more of the line, e.g. two words)`,
        });
      else if (m.whole > 1)
        out.push({
          path: `${at}.word`,
          message: `Scene ${scene.id}: "${o.word}" occurs ${m.whole} times in line ${o.line}; the cue fires on the first (to pick a later one, cue more of the line, e.g. "sad cloud")`,
        });
    }
    for (const [k, x] of Object.entries(o)) walk(x, `${at}.${k}`);
  };
  walk(scene.compose, `scenes.${n}.compose`);
  walk(scene.sfx, `scenes.${n}.sfx`);
}

/** Every M8.6 warning for an episode, in scene order. */
export function seriesWarnings(episode: SeriesEpisode): SeriesWarning[] {
  const out: SeriesWarning[] = [];
  const voices = [
    {
      path: "voice.voiceId",
      id: episode.voice.voiceId,
      cloud: isCloudVoice(episode.voice),
      frozenSpanish: episode.voice.language === "es",
    },
    ...(episode.cast ?? []).flatMap((c, i) =>
      c.voice
        ? [
            {
              path: `cast.${i}.voice.voiceId`,
              id: c.voice.voiceId,
              cloud: isCloudVoice(c.voice),
              frozenSpanish: c.voice.language === "es",
            },
          ]
        : [],
    ),
  ];
  for (const v of voices)
    if (!v.cloud && !v.frozenSpanish && !seriesVoiceSpeaks(v.id))
      out.push({
        path: v.path,
        message: `The series voice reads English phonemes only, so ${v.id} would mispronounce these lines; voice this language elsewhere or keep an English voice until a multilingual phonemizer is installed.`,
      });
  episode.scenes.forEach((scene, n) => {
    scene.lines.forEach((l, i) => {
      if (
        localHindiSpeech(
          lineVoice(episode, l.who),
          episode.language,
          l.say ?? l.text,
        )
      )
        out.push({
          path: `scenes.${n}.lines.${i}`,
          message:
            "This line needs a Hindi-capable voice before speech preparation or render.",
        });
    });
    skitWarnings(episode, scene, n, out);
    repeatedWordWarnings(scene, n, out);
  });
  return out;
}
