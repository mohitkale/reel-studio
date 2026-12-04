/**
 * The planner's stickman side: a skit episode (series "stickman" with a cast)
 * is planned like an explainer, but its script is dialogue (every line has a
 * speaker), its rough cut is already a talking skit (the cast on a set, mouths
 * moving on their lines), and each scene's prompt carries the skit vocabulary.
 * Kept apart from plan.ts so the Glimpse prompts stay exactly as they were.
 */
import {
  composeSchema,
  SKIT_ACTIONS,
  SKIT_HOLDABLE,
  SKIT_REACTIONS,
  SKIT_PROPS,
  SKIT_SETS,
  STICK_EXPRESSIONS,
  STICK_HOLDABLE,
  STICK_POSES,
  STICK_PROPS,
  STICK_SETS,
  STICK_SPOTS,
} from "./compose/schema";
import type { SeriesOutline } from "./outline";
import {
  sfxTypeSchema,
  type CastMember,
  type SeriesEpisode,
  type SeriesScene,
} from "./schema";

/** A skit episode: the stickman series with a cast. */
export function isSkitEpisode(ep: Pick<SeriesEpisode, "series" | "cast">) {
  return ep.series === "stickman" && (ep.cast?.length ?? 0) > 0;
}

/** The cast as the writer reads it: id, name, look and personality. */
export function castLines(cast: CastMember[]): string {
  return cast
    .map((c) =>
      `- "${c.id}": ${c.name}, a ${c.style} stickman${c.color ? ` (${c.color})` : ""}${c.voice ? `, voice ${c.voice.voiceId}` : ""}. ${c.notes ?? ""}`.trim(),
    )
    .join("\n");
}

/** The previous episode's dialogue, as a sample of the voices. */
function dialogueSample(base: SeriesEpisode): string {
  return base.scenes
    .filter((s) => s.format === "compose" && s.lines.length)
    .slice(0, 4)
    .map(
      (s) =>
        `[${s.slug}]\n${s.lines.map((l) => `  ${l.who ?? "narrator"}: ${l.text}`).join("\n")}`,
    )
    .join("\n");
}

/** The words of the skit vocabulary, for prompts and the guide. */
export function skitVocabulary(): string {
  return [
    `- poses: ${STICK_POSES.join(", ")} (walk and run happen by themselves when a cue has "move")`,
    `- expressions: ${STICK_EXPRESSIONS.join(", ")} (several show an emote: ? ! sweat, an anger vein, a tear, sparkles, zzz)`,
    `- props: ${[...STICK_PROPS, ...SKIT_PROPS].join(", ")}; a character can hold ${[...STICK_HOLDABLE, ...SKIT_HOLDABLE].join(", ")} ("hold": "coffee" or { "kind": "sign", "text": "DOWN" }; "none" puts it down)`,
    `- prop effects ("fx"): smoke, fire, sparks, shake, alarm, ok, glow, open (a padlock or a door), off, launch (a rocket), drive (a car drives off), rain (money)`,
    `- spots on the floor: ${STICK_SPOTS.join(", ")}, or an x in frame pixels`,
    `- sets (set.type): ${[...STICK_SETS, ...SKIT_SETS].join(", ")}`,
    `- look: auto (whoever talks; the default), viewer, left, right, or a cast id`,
    `- two-character actions ("actions": [{ "at", "type", "who", "with" }]): ${SKIT_ACTIONS.join(", ")} (hand-over takes "item"; push can "fall"; they last "until" or "dur")`,
    `- lip sync: "episode": { "lipSync": "phonemes" } moves the mouths from the voice's phonemes (the default reads the letters)`,
    `- meme reactions ("reactions": [{ "at", "type", "who" }]): ${SKIT_REACTIONS.join(", ")} (record-scratch takes "text"; each lasts "dur")`,
    `- comic sound effects: boing, thud, scratch (a freeze), slip, alarm, error`,
  ].join("\n");
}

/** The script prompt for a skit episode: dialogue between the cast. */
export function buildSkitScriptPrompt(input: {
  outline: SeriesOutline;
  base: SeriesEpisode;
  code: { season: number; ee: string };
  series: string;
  schema: string;
  wordsPerSecond: number;
}): string {
  const { outline, base, code, series, schema } = input;
  const cast = base.cast ?? [];
  const seconds = outline.seconds ?? 120;
  const target = Math.round(seconds * input.wordsPerSecond * 0.9);
  return `You are writing a stickman skit: ${series} S${code.season} E${code.ee}, a short comedy that explains one tech idea through a conversation. Reply with one JSON object only, no other text.

THE OUTLINE (from the series author; follow it closely)
${outline.text}

THE CAST (use these ids as "who" on every line)
${castLines(cast)}

THE SERIES
- Previous episode: "${base.episode.mark}". Its dialogue, as a sample of the voices:
${dialogueSample(base)}
- Spoken, everyday words; one or two short sentences per line; the speakers take turns. One character explains with one everyday comparison per idea; the other asks the question the viewer is thinking and gets the jokes. No em dashes.
- The viewer may watch with the sound off: every line is a caption, the speaker's name tag lights up, so each line must make sense on its own and name the thing it is about.
- Facts: only the outline's real facts may be presented as real.

WHAT TO WRITE
- About ${target} words of dialogue in total (${Math.round((seconds / 60) * 10) / 10} minutes with the pauses between speakers), in 6 to 9 scenes, in order.
- Start with a cold open (slug "cold-open"): the problem lands in the first line.
- One scene per idea. A scene is 3 to 6 lines. Every line has "who" (a cast id) and "text".
- At most one jargon term per scene, and say it plainly right after it is named; the designer freezes the frame and defines it on screen.
- End with a short tag or a "next time" tease. Do not write the title card or the end card; they are added for you.
- "say": only where the voice must pronounce something differently from the caption (API as "Eh P I").
- "title": the scene's name, 2 to 6 words. "visual": the brief for the designer: the set (${[...STICK_SETS, ...SKIT_SETS].join(", ")}), who stands where, what they do and hold on which words (poses: ${STICK_POSES.join(", ")}; faces: ${STICK_EXPRESSIONS.join(", ")}), props, the jargon term to freeze on, and any diagram, code or checklist a character points at. 1 to 3 sentences.
- "mood": the music: level 0 to 3, progression "Am", "warm" (good news) or "dark" (tension).
- "thumb": the title card and thumbnail: 2 or 3 punchy upper-case lines of at most 18 letters (the episode's question works well), one word to "highlight", and an "expression" (shock, smug, worry, angry or happy) for the character in trouble.

THE REPLY: JSON matching this JSON Schema
${schema}`;
}

type SkitSet = (typeof STICK_SETS)[number] | (typeof SKIT_SETS)[number];
const SET_WORDS: Array<[SkitSet, RegExp]> = [
  ["server-room", /server room|data ?cent(er|re)|racks?\b/i],
  ["meeting-room", /meeting|conference|stand-?up|boardroom/i],
  ["classroom", /class ?room|school|lesson|teacher|chalkboard/i],
  ["hospital", /hospital|doctor|clinic|ward|nurse/i],
  ["airport", /airport|flight|gate|plane|boarding/i],
  ["home", /\bhome\b|sofa|couch|living room|kitchen/i],
  ["outdoors", /outdoors?|park|garden|picnic|field/i],
  ["coffee-shop", /coffee|caf[eé]|barista/i],
  ["street", /street|outside|road|city/i],
  ["stage", /stage|audience|spotlight|show/i],
];

/** The set a brief asks for (office when it names none). */
export function setFromBrief(brief: string): SkitSet {
  return SET_WORDS.find(([, re]) => re.test(brief))?.[0] ?? "office";
}

/**
 * A skit scene's rough cut: its set, its speakers standing apart (mouths move on
 * their lines, name tags light up) and the scene's name, until its visuals are written.
 */
export function roughCutSkit(
  scene: {
    slug: string;
    title: string;
    visual: string;
    lines: Array<{ who?: string }>;
  },
  cast: CastMember[],
) {
  const speakers = [
    ...new Set(scene.lines.map((l) => l.who).filter((w): w is string => !!w)),
  ];
  const ids = (speakers.length ? speakers : cast.map((c) => c.id)).slice(0, 4);
  const xs = [560, 1360, 960, 1660];
  return composeSchema.parse({
    set: { type: setFromBrief(scene.visual) },
    elements: [
      {
        type: "kicker",
        label: `DRAFT · ${scene.slug.toUpperCase()}`,
        color: "#9aa0b2",
        x: 160,
        y: 140,
        in: 0.2,
      },
      {
        type: "title",
        text: scene.title,
        size: 90,
        x: 160,
        y: 190,
        w: 1600,
        enter: "rise",
        in: { line: 0 },
      },
      {
        type: "skit",
        cast: ids.map((id, i) => ({ id, at: xs[i] })),
      },
    ],
  });
}

/** The title card that opens a skit episode and is its thumbnail (complete on frame 0). */
export function skitTitleScene(input: {
  thumb: { lines: string[]; highlight?: string[]; expression?: string };
  kicker: string;
  cast: CastMember[];
}): SeriesScene {
  const first = { t: 0, offset: -1 };
  const face: Record<string, string> = {
    shock: "shocked",
    smug: "smug",
    worry: "worried",
    angry: "angry",
    happy: "happy",
  };
  const [a, b] = input.cast;
  return {
    id: "s00",
    slug: "title",
    format: "compose",
    lead: 0,
    tail: 1.6,
    lines: [],
    data: { thumbnail: true },
    sfx: [[1.3, "whoosh", 0.8]],
    compose: composeSchema.parse({
      fadeIn: 0,
      set: { type: "office", window: false, clock: false, floor: 1010 },
      elements: [
        {
          type: "title",
          in: first,
          text: input.thumb.lines.join(" "),
          x: 960,
          y: 70,
          anchor: "center",
          size: 150,
          // the title matches words without their punctuation ("DOWN?" lights "DOWN")
          highlight: input.thumb.highlight?.map((w) =>
            w.replace(/[^\p{L}\p{N}]/gu, ""),
          ),
          accent: "alarm",
          kicker: input.kicker,
        },
        {
          type: "skit",
          in: first,
          tags: false,
          scale: 1.55,
          floor: 1010,
          cast: [
            ...(a
              ? [
                  {
                    id: a.id,
                    at: 1150,
                    pose: "cross",
                    expression: "smug",
                    facing: "left",
                  },
                ]
              : []),
            ...(b
              ? [
                  {
                    id: b.id,
                    at: 620,
                    pose: "panic",
                    expression:
                      face[input.thumb.expression ?? "shock"] ?? "shocked",
                  },
                ]
              : []),
          ],
        },
      ],
    }),
  };
}

/** Problems with a skit script beyond its schema: lines without a speaker, unknown speakers. */
export function skitScriptIssues(
  script: { scenes: Array<{ lines: Array<{ who?: string }> }> },
  cast: CastMember[],
): Array<{ path: string; message: string }> {
  const ids = new Set(cast.map((c) => c.id));
  const issues: Array<{ path: string; message: string }> = [];
  script.scenes.forEach((s, i) =>
    s.lines.forEach((l, n) => {
      const path = `scenes.${i}.lines.${n}.who`;
      if (!l.who)
        issues.push({
          path,
          message: `Every line needs "who": one of ${[...ids].join(", ")}`,
        });
      else if (!ids.has(l.who))
        issues.push({
          path,
          message: `"${l.who}" is not in the cast (${[...ids].join(", ")})`,
        });
    }),
  );
  return issues;
}

/** The skit part of a scene prompt: the cast, the vocabulary and the rules. */
export function skitSceneRules(cast: CastMember[]): string {
  const sfx = sfxTypeSchema.options.join(", ");
  return `THE CAST (ids for "who" in cues and the skit's cast)
${castLines(cast)}

THE SKIT
- Put one "skit" element in the scene, with the characters who appear in it ("cast": [{ "id", "at": a spot or x }]). Its feet stand on y 820 (the stickman sets share that floor) and heads reach about y 480, so keep diagrams, code and lists between y 110 and y 460, or beside the characters.
- Automatic: the speaker's mouth moves on their lines, their name tag lights up, everyone blinks and breathes, and listeners turn to the speaker. Do not cue those.
- "do" cues change a character on a beat: { "at": { "line": 1, "word": "down" }, "who": "bob", "pose": "facepalm", "expression": "sad" }. Also "look", "move" (walk to a spot; with "pose": "run" they run), "hold", "say" (a short bubble, with "dur"), and "target": [x, y] for "point" (aim at a diagram box or a prop). One or two cues per line is plenty; the pose lasts until the next cue.
- Two characters together: "actions": [{ "at": <the word>, "type": "handshake", "who": "bob", "with": "ana" }]. They step together and do it by themselves: hand-over ("item": "laptop"), high-five, handshake, push ("fall": true), hug, call (split view, both keep their places) or table (both sit at one table). Use them where the script has a greeting, a gift, a win, a fight or a phone call.
- A punchline can get a meme reaction: "reactions": [{ "at": <the word>, "type": "big-eyes", "who": "bob" }]: big-eyes (a punch-in on a shocked face), sweat (a slow push-in, a big drop), record-scratch (a freeze with "Yep, that's me." or your "text", put a "scratch" sound on it), shake or speed-lines. One or two per scene at most.
- Entrances and exits: a cast member's "enter": { "at", "from": "left" | "right" | "top" } and "exit": { "at", "to", "run" }.
- "props": things on the floor with effects on beats: { "kind": "server", "x": 1500, "fx": [{ "at": ..., "type": "smoke" }] }; "front": true draws a desk in front of whoever sits behind it.
- Freeze and label, at most one per scene: "labels": [{ "at": <the word>, "until": <the next line>, "term": "LOAD BALANCER", "text": "one plain sentence" }], with a "scratch" sound on it. To let the viewer read a longer card, give it "pause": 2 (seconds) instead of "until": the voice stops after that line and the freeze holds until it goes on.
- The vocabulary:
${skitVocabulary()}
- "sfx" types: ${sfx}.`;
}
