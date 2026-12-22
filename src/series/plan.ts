/**
 * The outline planner (V2 step 6): an outline becomes a series episode in two
 * writing steps, each one JSON reply from any writer (a chat assistant, Claude
 * over MCP). Everything else is deterministic:
 *
 *   1. Script: the writer gets the outline, the series context and the previous
 *      episode's voice, and replies with every scene's narration, a short
 *      on-screen title and a visual brief. The planner adds the thumbnail card,
 *      the sting, the end card, the series mark, the voice and the HUD, and gives
 *      every scene a plain title card, so the episode renders as a rough cut.
 *   2. Visuals, one scene at a time: the writer gets that scene's exact lines,
 *      its brief, the element catalogue and the two most similar finished scenes,
 *      and replies with the scene's compose JSON (and sound cues).
 */
import { z } from "zod";

import type { SeriesAspect } from "./aspect";
import {
  PACK_RECIPES,
  elementSchema,
  composeSchema,
  recipeSchema,
} from "./compose/schema";
import type { SeriesOutline } from "./outline";
import { storyComposition, storyFormat, storyHeading } from "./creator-story";
import { quickPace, quickTiming, quickVisual, type ReelPace } from "./reel-pace";
import { splitScript, scriptHeadline } from "./script";
import { scriptSequel } from "./script-sequel";
import { outlinePosition } from "./outline-source";
import {
  buildSkitScriptPrompt,
  castLines,
  isSkitEpisode,
  roughCutSkit,
  skitSceneRules,
  skitTitleScene,
} from "./skit-plan";
import {
  lineSchema,
  sfxCueSchema,
  type SeriesEpisode,
  type SeriesScene,
} from "./schema";

// ---------- step 1: the script ----------

const slugSchema = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{0,39}$/,
    "a short lowercase slug, like api-waiter",
  );

export const seriesScriptSchema = z.object({
  /** The thumbnail card: two or three short upper-case lines. */
  thumb: z.object({
    lines: z.array(z.string().min(1).max(24)).min(2).max(3),
    highlight: z.array(z.string().min(1).max(24)).max(3).optional(),
    badge: z.string().min(1).max(24).optional(),
    expression: z.enum(["shock", "smug", "worry", "angry", "happy"]).optional(),
    icon: z.string().min(1).max(20).optional(),
  }),
  scenes: z
    .array(
      z.object({
        slug: slugSchema,
        /** The on-screen headline of the scene, 2 to 6 words. */
        title: z.string().min(1).max(48),
        lines: z.array(lineSchema).min(1).max(8),
        mood: z
          .object({
            level: z.number().int().min(0).max(3),
            progression: z.enum(["Am", "dark", "warm"]),
            pad: z.number().min(0).max(1.5).optional(),
          })
          .optional(),
        /** What the viewer sees: the brief for the visuals step. */
        visual: z.string().min(1).max(700),
        /** HUD counters that change at this scene: { "DAY": 52 }. */
        hud: z.record(z.string().min(1).max(20), z.number()).optional(),
      }),
    )
    .min(6)
    .max(30),
});
export type SeriesScript = z.infer<typeof seriesScriptSchema>;
const shortScript = seriesScriptSchema.extend({
  scenes: z.array(seriesScriptSchema.shape.scenes.element).min(2).max(30),
});

// Manual narration can be shorter than the writing prompt, even for a long show.
export const manualScriptSchema = shortScript.extend({
  thumb: z.object({ lines: z.array(z.string().min(1).max(24)).min(1).max(3) }),
});
export const manualStorySchema = manualScriptSchema.extend({
  scenes: z.array(seriesScriptSchema.shape.scenes.element).min(1).max(30),
  credit: z.string().max(60).optional(),
});

/** Every line is spoken. Only a leading "Credit: Name" and chat speaker labels are metadata. */
function storyScript(text: string, title: string, base: SeriesEpisode, format: "story" | "chat") {
  const credit = format === "story" ? /^Credit:[ \t]*([^\r\n]+)(?:\r?\n|$)/i.exec(text) : null;
  const blocks = text.slice(credit?.[0].length ?? 0).trim().split(/\r?\n\s*\n/).filter(Boolean);
  const cast = base.cast ?? [];
  let turn = 0;
  const scenes = blocks.map((block, i) => {
    const lines = block.trim().split(/\r?\n/).map((line) => {
      if (format === "story") return { text: line.trim() };
      const [name, ...rest] = line.split(":");
      const key = name!.trim().toLowerCase();
      const speaker = rest.length > 0 && cast.find((c) =>
        [c.id, c.name].some((s) => s.toLowerCase() === key));
      const who = speaker || cast[turn % (cast.length || 1)];
      turn = who ? cast.indexOf(who) + 1 : turn + 1;
      return { who: who?.id, text: speaker ? rest.join(":").trim() : line.trim() };
    });
    const heading = format === "chat" ? "Conversation " + (i + 1)
      : storyHeading(lines[0]!.text, i, blocks.length, title.length <= 48 ? title : undefined);
    return {
      slug: format + "-" + (i + 1), title: heading, lines,
      visual: lines.map((line) => line.text).join(" ").slice(0, 700),
    };
  });
  return { credit: credit?.[1]?.trim(), scenes };
}

export function manualScript(text: string, title: string, base: SeriesEpisode) {
  const rows: string[] = [];
  for (const word of title.trim().split(/\s+/)) {
    const last = rows.at(-1);
    if (last && last.length + word.length < 24) rows[rows.length - 1] += " " + word;
    else if (rows.length < 3) rows.push(word.slice(0, 24));
  }
  const skit = isSkitEpisode(base);
  const format = storyFormat(base);
  if (format) return { thumb: { lines: rows }, ...storyScript(text.trim(), title, base, format) };
  const blocks = text.trim().split(/\r?\n\s*\n/);
  const scenes = splitScript(text).map((card, i) => {
    const raw = blocks[i]!.trim().split(/\r?\n/);
    const lines = skit ? raw.map((line) => {
      const [name, ...rest] = line.split(":");
      const key = name!.trim().toLowerCase();
      const speaker = base.cast?.find((c) => [c.id, c.name].some((s) => s.toLowerCase() === key));
      return { who: speaker?.id, text: rest.join(":").trim() };
    }) : [{ text: card.narration }];
    const heading = skit ? scriptHeadline(lines[0]!.text, i) : card.headline;
    const caption = heading.length <= 48 || (!skit && raw.length > 1) ? heading : "Scene " + (i + 1);
    const spoken = lines.map((line) => line.text).join(" ");
    return {
      slug: "beat-" + (i + 1), title: caption, lines,
      visual: (caption + " " + spoken).slice(0, 700),
    };
  });
  return { thumb: { lines: rows }, scenes };
}

function compact(base: SeriesEpisode, seconds?: number) {
  return !!storyFormat(base) || !!scriptSequel(base) || (!isSkitEpisode(base) && !!seconds && seconds <= 60);
}

export function scriptSchemaFor(base: SeriesEpisode, seconds?: number) {
  return compact(base, seconds) ? shortScript : seriesScriptSchema;
}

/** Words a minute of narration takes in this series (S1E02: 898 words, 5:25). */
const WORDS_PER_SECOND = 2.75;

function seriesName(base: SeriesEpisode): string {
  if (base.episode.mark === "Demo · Story narration") return "Storytime";
  if (base.episode.mark === "Demo · Chat story") return "Chat";
  const reel = scriptSequel(base);
  if (reel) return reel.name;
  return base.episode.mark.split(/\s*·|\s+S\d+\s*E\d+/i)[0]?.trim() || "Glimpse";
}

/** S, E and the title of the new episode: from the outline, or one after the base. */
export function episodeCode(outline: SeriesOutline, base: SeriesEpisode) {
  const prev = outlinePosition(base.episode.mark);
  const season = outline.season ?? prev?.season ?? 1;
  const number = outline.number ?? (base.channel?.continuation.number ?? prev?.number ?? (scriptSequel(base) ? 1 : 0)) + 1;
  return { season, number, ee: String(number).padStart(2, "0") };
}

/** Lines of the base episode's scenes with these slugs, as samples of the voice. */
function voiceSamples(base: SeriesEpisode): string {
  const picks = ["recap", "cold", "call", "cliff"];
  const scenes = base.scenes.filter(
    (s) => s.format === "compose" && picks.some((p) => s.slug.startsWith(p)),
  );
  const topic = base.scenes.filter(
    (s) => s.format === "compose" && !picks.some((p) => s.slug.startsWith(p)),
  );
  return [...scenes, ...topic.slice(1, 3)]
    .map((s) => `[${s.slug}]\n${s.lines.map((l) => `  ${l.text}`).join("\n")}`)
    .join("\n");
}

/** The prompt for step 1. Paste it into any assistant; it replies with the script JSON. */
export function buildScriptPrompt(input: {
  pace?: ReelPace;
  outline: SeriesOutline;
  base: SeriesEpisode;
}): string {
  const { outline, base } = input;
  const { season, number, ee } = episodeCode(outline, base);
  const series = seriesName(base);
  const reel = scriptSequel(base);
  const format = storyFormat(base);
  const seconds = outline.seconds ?? (reel || format ? 30 : 330);
  if (compact(base, seconds)) {
    const count = Math.max(2, Math.min(30, Math.round(seconds / 7.5), reel ? base.scenes.length : 8));
    const gap = quickPace(input.pace ?? "auto", seconds) ? quickTiming.tail : 1.2;
    const words = Math.max(2, Math.round((seconds - count * gap) * WORDS_PER_SECOND));
    return `Write a short reel for ${series} S${season} E${ee}. Reply with one storyboard JSON object.
${outline.text}

${format
  ? format === "chat"
    ? "Write a text conversation. Give every line a who from this cast: " +
      base.cast?.map((c) => JSON.stringify(c.id) + ": " + c.name).join(", ")
    : "Tell a first-person story. Keep headings spoiler-free and save the reveal for the final beat."
  : `Previous episode: "${base.episode.mark}". Match its voice and frame (${base.episode.aspect ?? "16:9"}).
${voiceSamples(base)}`}
The following target overrides any other duration in the outline. No separate sting, recap or end card.
Aim for ${seconds} seconds, about ${words} words across ${count} scenes. Start with a hook, show the idea and finish with a useful takeaway. Each scene needs a fresh slug, headline, spoken lines and a visual brief. Use only supplied facts. Supply two short lines for the cover.
${JSON.stringify(z.toJSONSchema(shortScript, { io: "input" }))}`;
  }
  const target = Math.round(seconds * WORDS_PER_SECOND);
  const hud = base.episode.hud.map((h) => {
    const last = h.keys[h.keys.length - 1];
    return `${h.label} (it ended the last episode at ${last ? last[1] : 0})`;
  });
  const schema = JSON.stringify(
    z.toJSONSchema(seriesScriptSchema, { io: "input" }),
  );
  if (isSkitEpisode(base))
    return buildSkitScriptPrompt({
      outline,
      base,
      code: { season, ee },
      series,
      schema,
      wordsPerSecond: WORDS_PER_SECOND,
    });
  return `You are writing the narration for ${series} S${season} E${ee}, an explainer series made of short scenes. Reply with one JSON object only, no other text.

THE OUTLINE (from the series author; follow it closely)
${outline.text}

THE SERIES
- Previous episode: "${base.episode.mark}". Its narration, as a sample of the voice to match:
${voiceSamples(base)}
${
  base.cast?.length
    ? `- The cast speaks the lines: give every line "who" (a cast id below), each in its own voice. Short, natural sentences; no em dashes.
THE CAST
${castLines(base.cast)}`
    : `- One narrator, warm and plain: short spoken sentences, everyday words, "you" and "we". No jargon without a one-line everyday comparison (a waiter, a fridge, a ticket rail). No em dashes.`
}
- Facts: only the outline's real facts may be presented as real. Other numbers belong to the fictional app and stay illustrative.

WHAT TO WRITE
- About ${target} words of narration in total (${Math.round((seconds / 60) * 10) / 10} minutes at this pace), in ${seconds > 240 ? "14 to 17" : "8 to 12"} scenes, in order.
${number > 1 ? `- Scene 1, slug "recap": "Previously on ${series}." in one line, then the last episode's question to the viewer and its answer${outline.recap ? ` (${outline.recap})` : ""}.\n` : ""}- Then slug "cold": a cold open that drops the viewer into the problem of this episode.
- The previous episode's scenes, in order, as the shape to follow: ${base.scenes
    .filter((s) => s.format === "compose")
    .map((s) => s.slug)
    .join(
      ", ",
    )}. Keep its recurring scenes in the same places (for example a real-story scene and a recap of the blueprint before the call), with new content.
- Then one scene per idea from the outline, each with one everyday comparison. A scene is 2 to 5 lines; a line is one or two sentences.
- Near the end, slug "call": ask the viewer the episode's question${outline.call ? ` (${outline.call})` : ""} and ask them to answer in the comments. Two lines.
- Last, slug "cliff": the cliffhanger${outline.cliffhanger ? ` (${outline.cliffhanger})` : ""}. Do not write the sting, the thumbnail or the end card; they are added for you.
- "say": add it to a line only where the voice must pronounce something differently from the caption, such as letters (API as "Eh P I", MVP as "M V P") or symbols.
- "title": the scene's on-screen headline, 2 to 6 words.
- "visual": what the viewer sees, for the designer who draws the scene: the objects, what appears on which spoken words, and one strong moment. 1 to 3 sentences.
- "mood": the music: level 0 (calm) to 3 (driving), progression "Am" (neutral), "warm" (good news) or "dark" (tension).
${hud.length ? `- "hud": the series' on-screen counters: ${hud.join(", ")}. Give a scene a new value only when the story moves it, for example { "${base.episode.hud[0]!.label}": ${Number(base.episode.hud[0]!.keys.at(-1)?.[1] ?? 0) + 1} }.\n` : ""}- "thumb": the thumbnail card for episode ${number}: 2 or 3 punchy upper-case lines of at most 18 letters, one word to "highlight", a "badge" sticker and the bot's "expression".

THE REPLY: JSON matching this JSON Schema
${schema}`;
}

const TINTS = ["navy", "violet", "blue", "rose", "green", "warm", "ink"];

/** The plain title card a scene shows until its visuals are written. */
export function roughCutCompose(
  scene: { slug: string; title: string; visual: string },
  index: number,
) {
  return composeSchema.parse({
    set: { type: "night", tint: TINTS[index % TINTS.length], grid: true },
    elements: [
      {
        type: "kicker",
        label: `DRAFT · ${scene.slug.toUpperCase()}`,
        color: "#9aa0b2",
        x: 160,
        y: 300,
        in: 0.2,
      },
      {
        type: "title",
        text: scene.title,
        size: 120,
        x: 0,
        y: 360,
        w: 1920,
        enter: "rise",
        in: { line: 0 },
      },
      {
        type: "text",
        font: "serif",
        size: 34,
        color: "#c9ccd8",
        text:
          scene.visual.length > 180
            ? `${scene.visual.slice(0, 177).trimEnd()}…`
            : scene.visual,
        x: 260,
        y: 560,
        w: 1400,
        align: "center",
        enter: "fade",
        in: { line: 0, offset: 0.6 },
      },
    ],
  });
}

/** Only these presentation settings survive a change of scene IDs. */
function seriesPresentation({
  aspect,
  rotate,
  captions,
  lipSync,
  letterbox,
}: SeriesEpisode["episode"]) {
  return structuredClone({ aspect, rotate, captions, lipSync, letterbox });
}

/**
 * The episode a script makes: the series furniture from the base episode, the
 * thumbnail card, the sting, every scene as a plain title card, and the end card.
 */
export function episodeFromScript(input: {
  credit?: string;
  pace?: ReelPace;
  script: SeriesScript;
  outline: SeriesOutline;
  base: SeriesEpisode;
}): SeriesEpisode {
  const { script, outline, base } = input;
  const { season, ee } = episodeCode(outline, base);
  const series = seriesName(base);
  const title = outline.title.replace(/\s*\(.*\)\s*$/, "").trim();
  if (isSkitEpisode(base))
    return skitEpisodeFromScript({ script, base, season, ee, series, title });
  const id = (n: number) => `s${String(n).padStart(2, "0")}`;
  const quick = compact(base, outline.seconds) && quickPace(input.pace ?? "auto", outline.seconds ?? 30);
  const format = storyFormat(base);
  const baseThumb = base.scenes.find((s) => s.format === "thumb");
  const baseSting = base.scenes.find((s) => s.format === "sting");
  const baseEnd = base.scenes.find((s) => s.format === "end");

  const thumbData = { ...(baseThumb?.data ?? {}) } as Record<string, unknown>;
  delete thumbData.image;
  const scenes: SeriesScene[] = [
    {
      id: "s00",
      slug: "thumb",
      format: "thumb",
      lead: 0,
      tail: baseThumb?.tail ?? 1.6,
      lines: [],
      sfx: [],
      data: {
        ...thumbData,
        ...script.thumb,
        kicker: `${series.toUpperCase()} · S${season} E${ee}`,
      },
    },
    {
      id: "s01",
      slug: "sting",
      format: "sting",
      lead: 0,
      tail: baseSting?.tail ?? 4.4,
      lines: [],
      sfx: [],
      data: { kicker: `S${season} · E${ee}`, sub: title.toUpperCase() },
    },
    ...script.scenes.map((s, i): SeriesScene => ({
      id: id(i + 2),
      slug: s.slug,
      format: "compose",
      lead: 0.5,
      tail: s.slug.startsWith("cliff") ? 2.2 : 0.7,
      ...(quick ? quickTiming : {}),
      lines: s.lines,
      mood: s.mood
        ? {
            level: s.mood.level,
            progression: s.mood.progression,
            pad: s.mood.pad ?? 0.6,
          }
        : undefined,
      sfx: [],
      data: {},
      compose: {
        ...(format
          ? storyComposition(format, s.lines[0]!.text, i, script.scenes.length, { title, credit: input.credit }, base.cast)
          : roughCutCompose(s, i)),
        ...(quick ? quickVisual : {}),
      },
    })),
  ];
  const endId = id(script.scenes.length + 2);
  scenes.push({
    id: endId,
    slug: "end",
    format: "end",
    lead: baseEnd?.lead ?? 0.8,
    tail: baseEnd?.tail ?? 2,
    lines: baseEnd?.lines ?? [],
    sfx: [],
    data: baseEnd?.data ?? {},
  });

  // A short script needs no additional sting, recap or end-card time.
  if (script.scenes.length && !format && scriptSequel(base)) {
    return {
      version: 1, kind: "series-episode", series: base.series,
      episode: {
        ...seriesPresentation(base.episode),
        scriptInput: base.episode.scriptInput ?? "headlines",
        mark: `${series} · S${season} · E${ee} · ${title}`.slice(0, 80),
        coverHeadline: script.thumb.lines.join(" ").slice(0, 80),
        noCaps: [], hud: [],
      },
      voice: base.voice,
      score: { bpm: base.score.bpm, musicVolume: base.score.musicVolume, sfxVolume: base.score.sfxVolume, moments: [] },
      scenes: scenes.slice(2, -1).map((s, i) => ({ ...s, slug: "scene-" + (i + 1) })),
    };
  }
  const short = script.scenes.length > 0 && compact(base, outline.seconds);
  // the series mark runs from the first scene to the viewer's call
  const callIndex = script.scenes.findIndex((s) => s.slug.startsWith("call"));
  const markTo = id(
    (callIndex >= 0 ? callIndex : script.scenes.length - 1) + 2,
  );
  // HUD counters carry on from where the last episode left them
  const labels = [
    ...base.episode.hud.map((h) => h.label),
    ...script.scenes.flatMap((s) => Object.keys(s.hud ?? {})),
  ].filter((l, i, a) => a.indexOf(l) === i);
  const hud = labels.slice(0, 4).map((label) => {
    const prev = base.episode.hud.find((h) => h.label === label);
    const last = prev?.keys[prev.keys.length - 1];
    const keys: Array<[string, number | string]> = [
      ["s02", last ? last[1] : 0],
    ];
    script.scenes.forEach((s, i) => {
      const v = s.hud?.[label];
      if (v == null) return;
      const at = id(i + 2);
      if (at === "s02") keys[0] = ["s02", v];
      else keys.push([at, v]);
    });
    return {
      label,
      keys,
      ...(prev?.prefix ? { prefix: prev.prefix } : {}),
      ...(prev?.suffix ? { suffix: prev.suffix } : {}),
    };
  });
  return {
    version: 1,
    kind: "series-episode",
    series: base.series,
    episode: {
      mark: `${series} · S${season} · E${ee} · ${title}`.slice(0, 80),
      ...(!format ? { markFrom: "s02", markTo } : {}),
      noCaps: short ? (format ? scenes.slice(2, -1).map((s) => s.id) : []) : [endId],
      ...(short ? { coverHeadline: script.thumb.lines.join(" ").slice(0, 80) } : {}),
      hud,
      ...seriesPresentation(base.episode),
    },
    ...(base.cast?.length ? { cast: base.cast } : {}),
    ...(base.language ? { language: base.language } : {}),
    voice: base.voice,
    score: {
      bpm: base.score.bpm,
      musicVolume: base.score.musicVolume,
      sfxVolume: base.score.sfxVolume,
      moments: [],
    },
    scenes: short ? scenes.slice(2, -1) : scenes,
  };
}

/** Where the script's scenes start in a planned episode: after the thumbnail card and sting, or a skit's title card. */
export function scriptStart(base: SeriesEpisode, seconds?: number) {
  return compact(base, seconds) ? 0 : isSkitEpisode(base) ? 1 : 2;
}

/**
 * A skit episode from its script: the title card (also the thumbnail), every
 * scene as a talking rough cut (the speakers on the set the brief names), and the
 * end card. The cast and voice come from the base episode.
 */
function skitEpisodeFromScript(input: {
  script: SeriesScript;
  base: SeriesEpisode;
  season: number;
  ee: string;
  series: string;
  title: string;
}): SeriesEpisode {
  const { script, base, season, ee, series, title } = input;
  const cast = base.cast ?? [];
  const id = (n: number) => `s${String(n).padStart(2, "0")}`;
  const baseEnd = base.scenes.find((s) => s.format === "end");
  const scenes: SeriesScene[] = [
    skitTitleScene({
      thumb: script.thumb,
      kicker: `${series.toUpperCase()} · S${season} E${ee}`,
      cast,
    }),
    ...script.scenes.map((s, i): SeriesScene => ({
      id: id(i + 1),
      slug: s.slug,
      format: "compose",
      lead: 0.5,
      tail: i === script.scenes.length - 1 ? 1.6 : 0.9,
      lines: s.lines,
      mood: s.mood
        ? {
            level: s.mood.level,
            progression: s.mood.progression,
            pad: s.mood.pad ?? 0.6,
          }
        : undefined,
      sfx: [],
      data: {},
      compose: roughCutSkit(s, cast),
    })),
  ];
  const endId = id(script.scenes.length + 1);
  scenes.push({
    id: endId,
    slug: "end",
    format: "end",
    lead: baseEnd?.lead ?? 0.3,
    tail: baseEnd?.tail ?? 3,
    lines: [],
    sfx: [],
    data: baseEnd?.data ?? {},
  });
  // counters only when the script asks for them
  const labels = [
    ...new Set(script.scenes.flatMap((s) => Object.keys(s.hud ?? {}))),
  ].slice(0, 4);
  const hud = labels.map((label) => ({
    label,
    keys: script.scenes.flatMap((s, i): Array<[string, number]> =>
      s.hud?.[label] != null ? [[id(i + 1), s.hud[label]!]] : [],
    ),
  }));
  return {
    version: 1,
    kind: "series-episode",
    series: "stickman",
    episode: {
      mark: `${series} · S${season} · E${ee} · ${title}`.slice(0, 80),
      ...(script.scenes.length ? { markFrom: "s01", markTo: endId } : {}),
      noCaps: [endId],
      hud,
      ...seriesPresentation(base.episode),
    },
    ...(base.language ? { language: base.language } : {}),
    voice: base.voice,
    cast,
    score: {
      bpm: base.score.bpm,
      musicVolume: base.score.musicVolume,
      sfxVolume: base.score.sfxVolume,
      moments: [],
    },
    scenes,
  };
}

// ---------- step 2: one scene's visuals ----------

/** Every element type and its fields, generated from the schema so it never drifts. */
export function elementCatalog(): string {
  type Json = {
    const?: unknown;
    enum?: unknown[];
    type?: string;
    items?: Json;
    properties?: Record<string, Json>;
    anyOf?: Json[];
  };
  // recipes are listed on their own (recipeCatalog): they are a union, not one shape
  const options = (
    elementSchema as unknown as {
      options: Array<z.ZodType & { shape?: unknown }>;
    }
  ).options.filter((o) => o.shape !== undefined);
  const shapes = options.map(
    (o) =>
      (z.toJSONSchema(o, { io: "input", unrepresentable: "any" }) as Json)
        .properties ?? {},
  );
  const common = Object.keys(shapes[0] ?? {}).filter((k) =>
    shapes.every((s) => k in s),
  );
  const describe = (k: string, v: Json, depth = 0): string => {
    const one = v.anyOf?.find((a) => a.type !== "null") ?? v;
    if (one.enum) return `${k} (${one.enum.join("|")})`;
    if (one.type === "array" && one.items?.properties && depth === 0)
      return `${k}[]{${Object.entries(one.items.properties)
        .map(([kk, vv]) => describe(kk, vv, 1))
        .join(", ")}}`;
    if (one.type === "object" && one.properties && depth === 0)
      return `${k}{${Object.entries(one.properties)
        .map(([kk, vv]) => describe(kk, vv, 1))
        .join(", ")}}`;
    return k;
  };
  const rows = shapes.map((s) => {
    const type = String(s.type?.const ?? "?");
    const fields = Object.entries(s)
      .filter(([k]) => k !== "type" && !common.includes(k))
      .map(([k, v]) => describe(k, v));
    return `- ${type}: ${fields.join(", ")}`;
  });
  const colours =
    " (alarm|money|cyan|sun|pink|violet|gold|paper|warm|gradient)";
  return `Every element also takes: ${common.filter((k) => k !== "type").join(", ")}.
Colour fields take alarm, money, cyan, sun, pink, violet, gold, paper, warm, gradient or a "#rrggbb".
${rows.join("\n").split(colours).join("")}`;
}

/**
 * Every scene recipe and its fields, generated from the schema: a scene written
 * as one recipe element is a few lines of content, laid out at build time.
 */
export function recipeCatalog(): string {
  type Json = {
    const?: unknown;
    type?: string;
    items?: Json;
    properties?: Record<string, Json>;
    anyOf?: Json[];
  };
  const shared = new Set(["type", "recipe", "in", "out", "layout", "accent"]);
  const field = (k: string, v: Json): string => {
    const one = v.anyOf?.find((a) => a.type !== "null") ?? v;
    const inner = one.type === "array" ? one.items : one;
    return inner?.type === "object" && inner.properties
      ? `${k}${one.type === "array" ? "[]" : ""}{${Object.keys(inner.properties).join(", ")}}`
      : k;
  };
  const rows = recipeSchema.options.map((o) => {
    const props =
      (z.toJSONSchema(o, { io: "input", unrepresentable: "any" }) as Json)
        .properties ?? {};
    const name = String(props.recipe?.const ?? "?");
    return `- ${name}: ${Object.entries(props)
      .filter(([k]) => !shared.has(k))
      .map(([k, v]) => field(k, v))
      .join(", ")}`;
  });
  return `A recipe is one element that lays out a whole scene from content, no coordinates:
{ "type": "recipe", "recipe": "versus", "left": { "title": "Server", "icon": "server" }, "right": { "title": "Cache", "icon": "fridge" } }
Its parts appear on the scene's lines in order (or give a part "at"); "layout": 1 or 2 picks the arrangement (left out, scenes alternate);
"accent" sets its colour; "in"/"out" time the whole recipe. Text is sized to fit, so keep within the field lengths.
${rows.join("\n")}`;
}

const STOP = new Set(
  "the a an and or of to in on for is it its this that with as at by be are was we you our your from but not they them then than so if into one two three".split(
    " ",
  ),
);
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );

/** The finished scenes most like this one (by the words of their lines, slug and texts). */
export function similarScenes(
  target: { slug: string; lines: Array<{ text: string }>; brief: string },
  library: SeriesScene[],
  count = 2,
): SeriesScene[] {
  const want = tokens(
    `${target.slug} ${target.brief} ${target.lines.map((l) => l.text).join(" ")}`,
  );
  const score = (s: SeriesScene) => {
    const have = tokens(
      `${s.slug} ${s.lines.map((l) => l.text).join(" ")} ${JSON.stringify(s.compose?.elements ?? []).replace(/"[a-zA-Z]+":/g, " ")}`,
    );
    let n = 0;
    for (const w of want) if (have.has(w)) n += 1;
    // the same recurring role (recap, cold, call, cliff) is the best teacher
    const role = ["recap", "cold", "call", "cliff", "map", "insta"].find((r) =>
      target.slug.startsWith(r),
    );
    return n + (role && s.slug.startsWith(role) ? 50 : 0);
  };
  return library
    .filter((s) => s.format === "compose" && s.compose)
    .map((s) => ({ s, n: score(s) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((x) => x.s);
}

const GLIMPSE_RULES = `RULES
- The frame is 1920 × 1080. Keep words between x 120 and 1800. The series mark and the counters sit above y 110, and captions sit below y 900: keep important things between them.
- Make each idea appear on the word that says it: "in": { "line": 1, "word": "waiter" }. When the narration moves on, swap the group: give the old elements an "out" and the new ones an "in" at the same beat. At most about 8 things on screen at once.
- Use real objects (phones, browsers, cards, diagrams, receipts, counters) rather than words alone, and one strong moment per scene (a stamp, a count-up, a pulse, a camera push).
- 10 to 35 elements. Mark deliberate overlaps (a stamp, a pill on an edge) with "overlay": true.
- "sfx": sounds on visual events, anchored like cues: { "line": 0, "word": "tap", "type": "pop", "gain": 0.5 }. Types: whoosh, swoosh-down, pop, notif, stamp, cash, flip, impact, bell, chime, type.
`;

/** The rules for a skit scene: the frame, then the cast and the skit vocabulary. */
function skitRules(episode: SeriesEpisode): string {
  return `RULES
- The frame is 1920 × 1080. The series mark sits above y 110 and captions below y 900. Use a stickman set ("set": { "type": "office" }, server-room, coffee-shop, street, stage, meeting-room, classroom, home, airport, hospital or outdoors).
- 1 to 8 elements: the skit, plus explainer elements (diagram, code, checklist, title, badge, ...) only where the dialogue explains something. Make each appear on the word that says it.
- One strong moment per scene (a freeze and label, a fall, smoke from a server, a celebration).
- "sfx": sounds on visual events, anchored like cues: { "line": 0, "word": "down", "type": "error" }.

${skitSceneRules(episode.cast ?? [])}
`;
}

/** The prompt for one scene's visuals. The reply is { "compose": {...}, "sfx": [...] }. */
export function buildScenePrompt(input: {
  episode: SeriesEpisode;
  sceneId: string;
  brief: string;
  examples: SeriesScene[];
  /** The compose part of the series guide (docs/SERIES.md). */
  guide: string;
}): string {
  const { episode, sceneId, brief, examples, guide } = input;
  const skit = isSkitEpisode(episode);
  const i = episode.scenes.findIndex((s) => s.id === sceneId);
  const scene = episode.scenes[i];
  if (!scene) throw new Error(`No scene ${sceneId}`);
  const near = (s: SeriesScene | undefined, label: string) =>
    s && s.format === "compose"
      ? `${label} ${s.id} "${s.slug}": ${s.lines[0]?.text ?? ""}`
      : "";
  const example = (s: SeriesScene) =>
    JSON.stringify({
      slug: s.slug,
      lines: s.lines.map((l) => (l.who ? `${l.who}: ${l.text}` : l.text)),
      compose: s.compose,
      sfx: s.sfx,
    });
  return `You are designing one scene of "${episode.episode.mark}" as JSON: the visuals that go with its narration. Reply with one JSON object only: { "compose": { ... }, "sfx": [ ... ] }.

THE SCENE ${scene.id} "${scene.slug}"
${skit ? "Dialogue" : "Narration"} (line numbers matter: cues point at them; a cue "word" must be copied exactly from its line):
${scene.lines.map((l, n) => `  ${n}: ${l.who ? `${l.who}: ` : ""}${l.text}`).join("\n")}
What the viewer should see: ${brief}
${near(episode.scenes[i - 1], "Before it:")}
${near(episode.scenes[i + 1], "After it:")}

${skit ? skitRules(episode) : GLIMPSE_RULES}
${
  skit
    ? ""
    : `THE RECIPES (prefer one when the scene is a title, a number, a comparison, a before/after, a myth, steps, a ranking, a timeline, a quote, a definition, a flow or a chapter card; a format pack's scenes use its own: ${PACK_RECIPES.join(", ")})
${recipeCatalog()}
${frameNote(episode.episode.aspect)}
`
}THE ELEMENTS (type: fields)
${elementCatalog()}

THE GUIDE
${guide.trim()}

FINISHED SCENES FROM THIS SERIES, AS EXAMPLES OF THE LOOK
${examples.map(example).join("\n\n")}

THE REPLY: { "compose": { "set": ..., "camera": ..., "elements": [...] }, "sfx": [...] }`;
}

export const sceneReplySchema = z.object({
  compose: composeSchema,
  sfx: z.array(sfxCueSchema).max(60).optional(),
});
export type SceneReply = z.infer<typeof sceneReplySchema>;

/** A scene reply may be { compose, sfx } or the compose object on its own. */
export function normaliseSceneReply(value: unknown): unknown {
  if (
    value &&
    typeof value === "object" &&
    !("compose" in value) &&
    "elements" in value
  )
    return { compose: value };
  return value;
}

/** What a scene writer needs to know about a 9:16 or 1:1 frame (nothing for 16:9). */
export function frameNote(aspect: SeriesAspect | undefined): string {
  if (!aspect || aspect === "16:9") return "";
  return `THE FRAME is ${aspect}: a recipe lays out natively for it, so use one recipe per scene; placed elements keep their 1920 x 1080 layout and are shown at the frame's width (about half size), so keep them few and large.
`;
}
