/**
 * Language versions of a series episode (M9.5): the pure half. The words to
 * translate (spoken lines, and the words on screen), a translated copy with
 * them put back, the voice for its language, and word cues turned into line
 * cues (a translated line no longer has the source's words).
 */
import { DEFAULT_KOKORO_VOICE_BY_LANGUAGE } from "@/providers/voice/kokoro";

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** A spoken line to translate: its caption `text` (and `say`, when it has one). */
export interface SeriesSpokenLine {
  path: string;
  scene: string;
  text: string;
  say?: string;
}

/** A word on screen to translate, by its JSON path. */
export interface SeriesScreenText {
  path: string;
  text: string;
}

/** Keys whose string values are words on screen (anything else is left as is: ids, icons, colours, files). */
const SCREEN_KEYS = new Set([
  "mark",
  "text",
  "title",
  "subtitle",
  "label",
  "caption",
  "headline",
  "kicker",
  "note",
  "body",
  "quote",
  "sub",
  "question",
  "answer",
  "options",
  "fact",
  "items",
  "myth",
  "truth",
  "before",
  "after",
  "verdict",
  "source",
  "by",
  "why",
  "twist",
  "past",
]);
/** Branches that are not words on screen. */
const SKIP_KEYS = new Set(["lines", "score", "voice", "cast", "brand", "sfx"]);

const hasWords = (s: string) => /\p{L}{2,}/u.test(s);

/** The spoken lines of an episode, in order. */
export function seriesSpokenLines(episode: unknown): SeriesSpokenLine[] {
  const scenes =
    isObj(episode) && Array.isArray(episode.scenes) ? episode.scenes : [];
  const out: SeriesSpokenLine[] = [];
  scenes.forEach((scene, s) => {
    if (!isObj(scene) || !Array.isArray(scene.lines)) return;
    scene.lines.forEach((line, n) => {
      if (!isObj(line) || typeof line.text !== "string") return;
      out.push({
        path: `scenes.${s}.lines.${n}`,
        scene: String(scene.id ?? s),
        text: line.text,
        ...(typeof line.say === "string" ? { say: line.say } : {}),
      });
    });
  });
  return out;
}

/** The words on screen: the series mark and the text fields of scenes, by path. */
export function seriesScreenTexts(episode: unknown): SeriesScreenText[] {
  const out: SeriesScreenText[] = [];
  const walk = (v: unknown, path: string, key: string | null, on: boolean) => {
    if (typeof v === "string") {
      if (on && hasWords(v)) out.push({ path, text: v });
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${path}.${i}`, key, on));
      return;
    }
    if (!isObj(v)) return;
    for (const [k, x] of Object.entries(v)) {
      if (SKIP_KEYS.has(k)) continue;
      walk(x, path ? `${path}.${k}` : k, k, SCREEN_KEYS.has(k));
    }
  };
  if (isObj(episode)) {
    if (isObj(episode.episode) && typeof episode.episode.mark === "string")
      out.push({ path: "episode.mark", text: episode.episode.mark });
    walk(episode.scenes, "scenes", null, false);
  }
  return out;
}

const getAt = (root: unknown, path: string): unknown =>
  path
    .split(".")
    .reduce<unknown>(
      (v, k) => (isObj(v) || Array.isArray(v) ? (v as Loose)[k] : undefined),
      root,
    );
const setAt = (root: unknown, path: string, value: unknown) => {
  const keys = path.split(".");
  const last = keys.pop()!;
  const parent = getAt(root, keys.join("."));
  if (isObj(parent) || Array.isArray(parent)) (parent as Loose)[last] = value;
};

/** Words a second, for placing a cue that was on a word somewhere in its line. */
const WORDS_PER_SECOND = 2.6;

/**
 * Every cue on a word (`{ line, word }`) becomes a cue on its line, moved by
 * about as long as the words before it take to say. Returns how many changed.
 */
export function wordCuesToLineCues(episode: unknown): number {
  let changed = 0;
  const scenes =
    isObj(episode) && Array.isArray(episode.scenes) ? episode.scenes : [];
  for (const scene of scenes) {
    if (!isObj(scene)) continue;
    const lines = Array.isArray(scene.lines) ? scene.lines : [];
    const walk = (v: unknown) => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!isObj(v)) return;
      if (typeof v.line === "number" && typeof v.word === "string") {
        const line = lines[v.line];
        const text =
          isObj(line) && typeof line.text === "string" ? line.text : "";
        const at = text.indexOf(v.word);
        const before =
          at > 0
            ? text.slice(0, at).trim().split(/\s+/).filter(Boolean).length
            : 0;
        const offset =
          (typeof v.offset === "number" ? v.offset : 0) +
          before / WORDS_PER_SECOND;
        delete v.word;
        v.offset = Math.max(-5, Math.min(10, Math.round(offset * 100) / 100));
        changed++;
      }
      for (const [k, x] of Object.entries(v)) if (k !== "lines") walk(x);
    };
    walk(scene);
  }
  return changed;
}

/** The Kokoro voice for a language (a code such as "es" or "pt-BR", or a name such as "Spanish"). */
export function seriesVoiceFor(language: string): string | undefined {
  const names: Record<string, string> = {
    english: "en-US",
    american: "en-US",
    british: "en-GB",
    spanish: "es",
    french: "fr",
    hindi: "hi",
    italian: "it",
    japanese: "ja",
    portuguese: "pt-BR",
    brazilian: "pt-BR",
    chinese: "zh",
    mandarin: "zh",
  };
  const key = language.trim();
  const code =
    names[key.toLowerCase()] ??
    Object.keys(DEFAULT_KOKORO_VOICE_BY_LANGUAGE).find(
      (c) => c.toLowerCase() === key.toLowerCase(),
    ) ??
    Object.keys(DEFAULT_KOKORO_VOICE_BY_LANGUAGE).find(
      (c) => c.split("-")[0] === key.toLowerCase().split("-")[0],
    );
  return code ? DEFAULT_KOKORO_VOICE_BY_LANGUAGE[code] : undefined;
}

/** Whether the series voice can speak a Kokoro voice's language (its phonemizer is English-only). */
export function seriesVoiceSpeaks(voiceId: string): boolean {
  return /^[ab][fm]_/.test(voiceId);
}

export interface SeriesTranslation {
  language: string;
  /** One per spoken line, in order: the new caption text (and `say`, optional). */
  lines: Array<string | { text: string; say?: string }>;
  /** Words on screen by path (from seriesScreenTexts); paths left out keep their words. */
  screen?: Record<string, string>;
  voiceId?: string;
}

/** A translated copy of the episode: lines and words put back, cues on lines, the language's voice. */
export function seriesLanguageVersion<T>(
  episode: T,
  t: SeriesTranslation,
): { episode: T; cues: number; voiceId: string | undefined } {
  const source = seriesSpokenLines(episode);
  if (t.lines.length !== source.length)
    throw new Error(
      `Give ${source.length} translated lines (one per spoken line); got ${t.lines.length}.`,
    );
  const out = structuredClone(episode) as Loose;
  // cues first, while the lines still hold the source words
  const cues = wordCuesToLineCues(out);
  source.forEach((line, i) => {
    const next = t.lines[i]!;
    const text = (typeof next === "string" ? next : next.text).trim();
    if (!text) throw new Error(`Line ${i + 1} is empty.`);
    const target = getAt(out, line.path) as Loose;
    target.text = text;
    if (typeof next !== "string" && next.say) target.say = next.say;
    else delete target.say;
  });
  const allowed = new Set(seriesScreenTexts(episode).map((s) => s.path));
  for (const [path, text] of Object.entries(t.screen ?? {})) {
    if (!allowed.has(path))
      throw new Error(`${path} is not a word on screen of this episode.`);
    if (text.trim()) setAt(out, path, text.trim());
  }
  const cloud = (v: unknown): v is Loose =>
    isObj(v) && (v.provider === "cartesia" || v.provider === "elevenlabs");
  const language = /^(hi|hindi|hinglish)(-|$)/i.test(t.language)
    ? "hi"
    : /^(en|english)(-|$)/i.test(t.language)
      ? "en"
      : undefined;
  const updateCloud = (v: Loose) => {
    if (!language)
      throw new Error(
        "This cloud selection supports English and Hindi. Choose a compatible voice before translating.",
      );
    v.language = language;
  };
  let voiceId = t.voiceId ?? seriesVoiceFor(t.language);
  if (cloud(out.voice)) {
    updateCloud(out.voice);
    // The language dialog supplies a Kokoro suggestion. Preserve a compatible cloud identity.
    if (t.voiceId && !/^[a-z][fm]_/.test(t.voiceId))
      out.voice.voiceId = t.voiceId;
    voiceId = String(out.voice.voiceId);
  } else if (voiceId)
    out.voice = { ...(isObj(out.voice) ? out.voice : {}), voiceId };
  if (Array.isArray(out.cast))
    for (const c of out.cast)
      if (isObj(c) && cloud(c.voice)) updateCloud(c.voice);
  out.language = t.language;
  return { episode: out as T, cues, voiceId };
}

/** The prompt that asks a chat assistant for the translation, as JSON we can read back. */
export function seriesTranslationPrompt(
  episode: unknown,
  language: string,
): string {
  const lines = seriesSpokenLines(episode).map((l) => l.text);
  const screen = Object.fromEntries(
    seriesScreenTexts(episode).map((s) => [s.path, s.text]),
  );
  return [
    `Translate this short video into ${language}.`,
    "Keep each spoken line about as long as the original (the voice is timed from it), natural to say aloud, and keep numbers and names.",
    "Keep the words on screen short: they sit in titles, cards and labels.",
    'Reply with JSON only: { "lines": [one string per spoken line, same order], "screen": { same keys, translated } }.',
    "",
    JSON.stringify({ lines, screen }, null, 1),
  ].join("\n");
}
