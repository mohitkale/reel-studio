import { geoPacks } from "./geo-packs";
import { storyPacks } from "./story-packs";
import { documentaryPacks } from "./documentary-packs";
import { essayPack } from "./essay";
import { learningPacks } from "./learning";
/**
 * The series format catalog: the kinds of video the series engine makes, each
 * backed by bundled examples in `examples/series/`. A format is what a person
 * picks instead of a blank page ("New → From a format"): it starts as one of
 * its examples in a click, or is planned from a topic with the format's MCP or
 * chat prompt. Pure data, shared by the dashboard, the API and MCP.
 */
import { performancePacks } from "./performance-packs";
import type { SeriesAspect } from "./aspect";

export type { SeriesAspect };

/** A field of a format's form: what the planner needs to write a new one. */
export interface SeriesFormatField {
  key: "topic" | "minutes" | "title" | "cast";
  label: string;
  kind: "text" | "textarea";
  required?: boolean;
  placeholder?: string;
  help?: string;
}

export interface SeriesFormatExample {
  /** The file name in examples/series without .json. */
  id: string;
  /** The frame its thumbnail shows (examples/series/thumbs/<id>.jpg, `npm run series:thumbs`). */
  thumb: { scene: string; at?: number };
}

export interface SeriesFormat {
  optionalAssets?: Array<"cast" | "image" | "video" | "table">;
  compiler?: {
    version: 1;
    kind: "dialogue" | "facts" | "cinematic";
    sample: string;
    activity?: "count" | "shapes" | "choice";
    performance?: "dialogue" | "ensemble" | "silent";
    look: {
      set?: "office" | "blueprint" | "coffee-shop" | "classroom" | "home";
      accent?: string;
    };
  };
  id: string;
  name: string;
  /** One or two sentences: what the video is and who it suits. */
  description: string;
  family: "explainer" | "stickman" | "showcase";
  aspects: SeriesAspect[];
  /** Typical length in minutes, as a hint for the form. */
  minutes: number;
  /** The bundled examples, the first being the one a click starts from. */
  examples: SeriesFormatExample[];
  /** The MCP prompt that writes one (prompts/get), and the chat assistant's way in. */
  prompt: string;
  /** What the planner asks for to make a new one; empty for a showcase. */
  fields: SeriesFormatField[];
  /** Elements and recipes it leans on, for agents choosing a format. */
  uses: string[];
  /**
   * A format pack's own instructions for the writer (M6): added to the outline the
   * planner starts from, and to the pack's MCP prompt.
   */
  guide?: string;
}

const topic: SeriesFormatField = {
  key: "topic",
  label: "Topic",
  kind: "textarea",
  required: true,
  placeholder:
    "What it covers, the viewer's question, an everyday comparison per idea",
};
const title: SeriesFormatField = {
  key: "title",
  label: "Title",
  kind: "text",
  placeholder: "The Engine Room",
};
const castField = (placeholder: string, help: string): SeriesFormatField => ({
  key: "cast",
  label: "Cast",
  kind: "text",
  placeholder,
  help,
});
const minutes = (n: number): SeriesFormatField => ({
  key: "minutes",
  label: "Minutes",
  kind: "text",
  placeholder: String(n),
});

export const SERIES_FORMATS: SeriesFormat[] = [
  {
    id: "explainer",
    name: "Narrated explainer",
    description:
      "One narrator explains a tech idea with diagrams, phones, charts and props that appear on the words that say them: a thumbnail card, the series sting, compose scenes and an end card.",
    family: "explainer",
    aspects: ["16:9"],
    minutes: 5,
    examples: [
      { id: "glimpse-s1e01", thumb: { scene: "s00", at: 0.3 } },
      { id: "glimpse-s1e02", thumb: { scene: "s00", at: 0.3 } },
      { id: "glimpse-s1e03", thumb: { scene: "s00", at: 0.3 } },
    ],
    prompt: "series-explainer",
    fields: [title, topic, minutes(5)],
    uses: [
      "title",
      "cards",
      "diagram",
      "phone",
      "bars",
      "badge",
      "thumb",
      "sting",
    ],
  },
  {
    id: "recipe-explainer",
    optionalAssets: ["image"],
    compiler: {
      version: 1,
      kind: "facts",
      sample: "fraction",
      look: { set: "blueprint", accent: "#51cde4" },
    },
    name: "Recipe explainer",
    description:
      "A fast explainer written in fields, not pixels: every scene is a recipe (versus, steps, big number, myth vs fact, timeline, …) that lays itself out and changes layout from scene to scene.",
    family: "explainer",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 2,
    examples: [
      { id: "recipes-demo", thumb: { scene: "s03" } },
      { id: "harbour-notes", thumb: { scene: "s01", at: 1.2 } },
      { id: "transitions-demo", thumb: { scene: "s06" } },
      { id: "print-room-notes", thumb: { scene: "s02", at: 1.6 } },
      { id: "checkout-experiment", thumb: { scene: "s01", at: 2 } },
      { id: "field-table", thumb: { scene: "s03", at: 2 } },
      { id: "math-plot", thumb: { scene: "s01", at: 9 } },
    ],
    prompt: "series-recipes",
    fields: [title, topic, minutes(2)],
    uses: ["recipe", "vector-map"],
  },
  {
    id: "teaser",
    name: "Cold open",
    description:
      "A scroll-stopping first frame, the series sting and one scene: a teaser or the opening of an episode.",
    family: "explainer",
    aspects: ["16:9"],
    minutes: 0.5,
    examples: [{ id: "glimpse-s1e01-opening", thumb: { scene: "s02" } }],
    prompt: "series-explainer",
    fields: [title, topic],
    uses: ["thumb", "sting", "title", "phone"],
  },
  {
    id: "stickman-skit",
    optionalAssets: ["cast"],
    compiler: {
      version: 1,
      kind: "dialogue",
      sample: "second-cup",
      look: { set: "office", accent: "#22d3ee" },
    },
    name: "Stickman skit",
    description:
      "A cast of stickmen, each in their own voice, act out a tech idea on a set, with props, faces, freeze-and-label beats and explainer elements beside them.",
    family: "stickman",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 2,
    examples: [
      { id: "stickman-pilot", thumb: { scene: "s02" } },
      { id: "stickman-demo", thumb: { scene: "s01" } },
      { id: "stickman-two-demo", thumb: { scene: "s01" } },
    ],
    prompt: "series-stickman",
    fields: [
      title,
      topic,
      minutes(2),
      {
        key: "cast",
        label: "Cast",
        kind: "text",
        placeholder: "Ana (calm SRE), Bob (new dev)",
        help: "Leave empty to reuse the pilot's Ana and Bob.",
      },
    ],
    uses: ["skit", "stickman sets", "freeze-and-label", "cast voices"],
  },
  {
    id: "chat-story",
    optionalAssets: ["cast", "image"],
    name: "Chat story",
    description:
      "A story told as a text conversation: messages pop in on an iMessage-, WhatsApp- or Discord-like screen, the other side types first, receipts turn to Read, and a twist lands at the end. Each person has their own voice.",
    family: "explainer",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "chat-story-demo", thumb: { scene: "s02", at: 6 } }],
    prompt: "series-chat",
    fields: [
      title,
      topic,
      minutes(1),
      castField(
        "Mia (me), Leo (the ex)",
        "Two or three people; the first is the one whose phone it is.",
      ),
    ],
    uses: ["recipe chat", "messenger"],
    guide:
      'Tell it as a text conversation between the cast (each line has "who" and is one message, 3 to 14 words, the way people text). Each scene is one "chat" recipe: the messages come from its lines, so leave "messages" out unless a message is a picture ("image") or is not spoken. Keep "me" the same in every scene. Build tension scene by scene and end the last chat scene with a "twist" on its final line. Pick one theme (imessage, whatsapp, discord) for the whole story.',
  },
  {
    id: "story-narration",
    optionalAssets: ["video"],
    name: "Story narration",
    description:
      "One voice reads a story post, its words lighting up as they are read, over a generated satisfying loop (marbles, a rooftop runner, slime) or a clip of your own; comments and an update follow, with the source and credit on screen.",
    family: "explainer",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "story-demo", thumb: { scene: "s01", at: 5 } }],
    prompt: "series-story",
    fields: [title, topic, minutes(1)],
    uses: ["recipe story", "post", "satisfying set"],
    guide:
      'One narrator reads the story in the first person, short spoken sentences, 2 to 5 lines a scene. Each scene is one "story" recipe whose body is its lines (leave "body" out): "title" is the headline of the post (scene 1) or "UPDATE: ..." later; invent the community and author handles (never real people), and set "source" (where the story comes from: "written for this video", or a source you may use) and "credit". The backdrop is { "type": "satisfying", "kind": "marbles" | "runner" | "slime" }, a different kind from scene to scene, or "clip" for a video of your own. End with an update post that has two or three short "comments".',
  },
  {
    id: "quiz",
    name: "Quiz and challenge",
    description:
      'A quiz short: a question, options that arrive one by one, a countdown ring, the reveal and a running score; would-you-rather, guess-the-emoji, true-or-false and "only 1% get this" variants, ending on a comment prompt.',
    family: "explainer",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "quiz-demo", thumb: { scene: "s01", at: 9 } }],
    prompt: "series-quiz",
    fields: [title, topic, minutes(1)],
    uses: ["recipe quiz", "quiz"],
    guide:
      'One scene per question, each one "quiz" recipe: the first line asks it, a short line gives the viewer time ("You have five seconds"), and the last line says the answer and one fact about it (the reveal comes on the last line). Mix the variants (choice with 3 or 4 options and the right "answer", "tf", "emoji" with the emoji to guess, "wyr" with a "share" per option and no answer); set "score": { "n", "of" } so it ticks up from question to question, "hard": true on the toughest, and end the last scene with "comment" (for example "Comment your score").',
  },
  {
    id: "top-n",
    name: "Top-N countdown and facts",
    description:
      'A countdown from number N to number one, a place per scene: the rank badge slams in, a ladder tracks the places, and number one is a big gold final. Also "did you know" single-fact shorts that end on a replay hook.',
    family: "explainer",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "topn-demo", thumb: { scene: "s03", at: 4 } }],
    prompt: "series-topn",
    fields: [title, topic, minutes(1)],
    uses: ["recipe countdown", "recipe fact", "rank"],
    guide:
      'For a countdown, one scene per place from the highest number down to 1, each one "countdown" recipe: line 1 names it ("Number three. The pronghorn."), line 2 says why (it shows as "text"). Set "n" and "of" on every scene and list the places already counted in "past" (from the highest up), so the ladder fills in; number one is the final. For a fact short, one "fact" recipe: the first line states the fact, the next explains it, and the last line is the replay hook (also in "hook"); give a "source".',
  },
  {
    id: "data-race",
    optionalAssets: ["table"],
    name: "Data race",
    description:
      "A bar chart race from a table of entity, period and value (CSV or JSON): bars overtake each other with value labels, flags or icons, a period counter and a line of commentary per period; or a map race where countries light up by value.",
    family: "explainer",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 1,
    examples: [{ id: "race-demo", thumb: { scene: "s01", at: 7 } }],
    prompt: "series-race",
    fields: [title, topic, minutes(1)],
    uses: ["recipe race", "race"],
    guide:
      'Each scene is one "race" recipe over a table ("rows" of entity, period, value, or "csv" with that header line): use real figures only with their source named in a line or the title, and mark invented ones "(demo data)". The periods pass during the scene, so write one line per two or three periods saying who leads and why, and the same in "commentary" ({ period, text }). Give "entities" a flag (emoji) or an icon each; for "style": "map" give each a "lon" and "lat". "top" picks how many bars show.',
  },
  {
    id: "iceberg",
    name: "Iceberg explainer",
    description:
      "A topic as an iceberg, from what everyone sees at the surface to what almost nobody knows in the abyss: tier by tier the view sinks, each with a depth label and a few items.",
    family: "explainer",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 1,
    examples: [{ id: "iceberg-demo", thumb: { scene: "s01", at: 14 } }],
    prompt: "series-iceberg",
    fields: [title, topic, minutes(1)],
    uses: ["recipe iceberg", "iceberg"],
    guide:
      'An "iceberg" recipe holds 2 to 5 tiers, surface first: each has a "name", a "depth" label ("SURFACE", "-200 M", "THE ABYSS") and up to four short "items". Write one line per tier (it is revealed on its line), from the obvious to the obscure. A longer video uses one iceberg scene per tier group, or a title card first; vary the depth labels for fun.',
  },
  {
    id: "whiteboard",
    name: "Whiteboard explainer",
    description:
      "A process drawn by hand on a whiteboard: a marker writes the title and underlines it, then draws each step's icon, writes its label and links the steps with arrows, and circles the key step at the end.",
    family: "explainer",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 1,
    examples: [{ id: "whiteboard-demo", thumb: { scene: "s01", at: 19.5 } }],
    prompt: "series-whiteboard",
    fields: [title, topic, minutes(1)],
    uses: ["recipe whiteboard", "sketch", "whiteboard set"],
    guide:
      'Each scene is one "whiteboard" recipe on the set { "type": "whiteboard" } (or "paper"), with "captions": { "box": true } on the episode so captions read on the light board. Give it a short "title" and 2 to 6 "steps", each a short "text" (a few words) and an "icon" (iphone, globe, server, lock, cloud, database, mail, key, person, bulb, rocket, money, ...). Write one line per step (it is drawn on its line); "circle" (a step index) rings the key step at the end. For a free drawing use a "sketch" element: items to "draw" (text, icon, arrow, circle, underline, box, check, cross) at x, y in its box.',
  },
  {
    id: "documentary",
    optionalAssets: ["image"],
    name: "Documentary and history",
    description:
      "History told like a documentary: archive stills that drift slowly under film grain and a sepia tone, a date typed out with the place under it, an old map that flies to where it happened, and a timeline spine that walks through the years.",
    family: "explainer",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 2,
    examples: [
      { id: "docu-demo", thumb: { scene: "s02", at: 3 } },
      { id: "vector-atlas", thumb: { scene: "s01", at: 2 } },
      { id: "river-archive", thumb: { scene: "s01", at: 2 } },
    ],
    prompt: "series-documentary",
    fields: [title, topic, minutes(2)],
    uses: [
      "recipe dateline",
      "recipe chronicle",
      "atlas",
      "archival",
      "archive set",
    ],
    guide:
      'Tell it in order, one moment per scene, on the set { "type": "archive" }. A moment is a "dateline" recipe: "date" ("12 APRIL 1961"), "place" and a short "note", over a "photo" (an archive still of your own, in the media folder; it drifts slowly and gets the film look: "tone" sepia or bw) or a "map" ({ lon, lat, zoom 3 to 12, label }) that the camera flies to. "card": "card" pins the date on the picture like a museum label. Close with a "chronicle" recipe: 3 to 8 "events" ({ date, text }), one line each. Use real dates and places only, and name the source of facts in a line or the note; never invent quotes.',
  },
  {
    id: "calm",
    name: "Motivation and calm",
    description:
      "A quote that surfaces slowly, word by word, over a gentle ambient loop (aurora, rain on glass, a turning night sky, evening waves); a soft voice or music only, a breathing guide, and scenes that can rest for minutes.",
    family: "showcase",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "calm-demo", thumb: { scene: "s02", at: 9 } }],
    prompt: "series-calm",
    fields: [title, topic, minutes(1)],
    uses: ["recipe verse", "verse", "breathe", "calm set", "scene hold"],
    guide:
      'Each scene is one "verse" recipe on the set { "type": "calm", "kind": "aurora" | "rain" | "stars" | "waves" }, a different kind from scene to scene. Write your own short lines (never quote real people unless the user gives the quote and its author): a soft voice reads one or two lines and the verse is those lines, each word as it is said (leave "text" out); for music only, give no lines, put the words in "text" and give the scene a "hold" (seconds it lasts, up to an hour for a long calm video). "breathe": true adds a breathing guide. Set the voice speed near 0.88, a low "bpm" (60 to 72) and each scene\'s "mood" level 0 with a "warm" progression; list the scenes in "noCaps" when the verse already shows the words.',
  },
  {
    id: "versus",
    name: "Versus",
    description:
      "Two things side by side, one scene each matchup: their names, a line under each and up to three points, VS between them, and a verdict at the end.",
    family: "explainer",
    aspects: ["16:9", "9:16", "1:1"],
    minutes: 1,
    examples: [{ id: "versus-demo", thumb: { scene: "s01", at: 8 } }],
    prompt: "series-versus",
    fields: [title, topic, minutes(1)],
    uses: ["recipe versus"],
    guide:
      'Each scene is one "versus" recipe: "left" and "right" each with a "title" (one or two words), a "sub" and up to three short "points" (two in 9:16), an "icon" each, and a short "verdict". Write three lines a scene: the left side, the right side, the verdict. Keep it fair: the same kind of points on both sides.',
  },
  {
    id: "before-after",
    name: "Before and after",
    description:
      "A change in two beats: what it was like before, an arrow, and what it is like after, with a title over both.",
    family: "explainer",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "before-after-demo", thumb: { scene: "s01", at: 6 } }],
    prompt: "series-before-after",
    fields: [title, topic, minutes(1)],
    uses: ["recipe before-after"],
    guide:
      'Each scene is one "before-after" recipe: a short "title" and "before" and "after", each with a "title" (a number or two or three words), a "sub" and an "icon". Write two lines a scene: before, then after; the after is the payoff, so make it concrete (a number, a time, a result).',
  },
  {
    id: "myth-fact",
    name: "Myth or fact",
    description:
      "A common belief, then the truth: the myth in its own colour, then the fact under it while the myth dims.",
    family: "explainer",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "myth-fact-demo", thumb: { scene: "s01", at: 5 } }],
    prompt: "series-myth-fact",
    fields: [title, topic, minutes(1)],
    uses: ["recipe myth-fact"],
    guide:
      'Each scene is one "myth-fact" recipe: the "myth" (what people believe, one sentence) and the "fact" (what is true, one or two short sentences). Write two lines a scene: the myth, then the fact. Only facts you are sure of, said plainly; no scare words.',
  },
  {
    id: "pov",
    name: "POV",
    description:
      '"POV: you are ...": the situation at the top like the meme, then beats one at a time (a big emoji and a short line), and a punchline slammed in at the end.',
    family: "showcase",
    aspects: ["9:16", "16:9", "1:1"],
    minutes: 1,
    examples: [{ id: "pov-demo", thumb: { scene: "s01", at: 6 } }],
    prompt: "series-pov",
    fields: [title, topic, minutes(1)],
    uses: ["recipe pov"],
    guide:
      'Each scene is one "pov" recipe: "pov" (the situation after "POV:", in lower case, "you are the office printer"), 1 to 5 "beats" ({ text, emoji }) and an optional "twist" ({ text }, a few words). Write one line per beat and one for the twist, starting with "Point of view: ..." so the voice reads it naturally. Keep it kind: laugh at situations, never at people.',
  },
  {
    id: "building-blocks",
    name: "Building blocks",
    description:
      "Short demos of every element type: open one to see what a scene can hold, then copy the parts you need.",
    family: "showcase",
    aspects: ["16:9"],
    minutes: 1,
    examples: [
      { id: "glimpse-elements-demo", thumb: { scene: "s03" } },
      { id: "glimpse-elements-demo-2", thumb: { scene: "s05" } },
      { id: "glimpse-elements-demo-3", thumb: { scene: "s01", at: 9 } },
    ],
    prompt: "series-explainer",
    fields: [],
    uses: ["every element"],
  },
  ...performancePacks,
  ...learningPacks,
  essayPack,
  ...documentaryPacks,
  ...storyPacks,
  ...geoPacks,
  {
    id: "cinematic-edits",
    name: "Cinematic Edits",
    description:
      "Direct original worlds shot by shot. Choose the camera path, beat grid, light, transitions and score, or start with Vinyl to Saturn.",
    family: "showcase",
    aspects: ["9:16"],
    minutes: 16 / 98,
    fields: [],
    compiler: {
      version: 1,
      kind: "cinematic",
      sample: "vinyl-to-saturn",
      look: {},
    },
    prompt: "series-cinematic-edits",
    guide:
      "Use 9:16 and disable voice. Set pack.cinematic bpm (60–180), motion (0–1), palette (solar, aurora, noir) and optional loop. For original edits use 1–30 scenes, each with staging.shot including subject, environment, beats (1–32), camera, light, effects, cue and transition. Headline and narration describe action silently. Use shot.label for visible text. Omit shot only for the one-scene 16-beat Vinyl to Saturn pilot. Choose music auto or none.",
    uses: ["cinematic", "beat sync", "match cut", "camera roll"],
    examples: [
      { id: "vinyl-to-saturn", thumb: { scene: "s01", at: 6.2 } },
      { id: "aurora-pressing", thumb: { scene: "s01", at: 0.1 } },
      { id: "red-shift", thumb: { scene: "s01", at: 2.45 } },
    ],
  },
];

export function findSeriesFormat(id: string): SeriesFormat | undefined {
  return SERIES_FORMATS.find((f) => f.id === id);
}

/**
 * The outline the planner starts a format's episode from: a title line with
 * the length, then what it covers. The same shape a chat assistant writes.
 */
export function formatOutline(
  format: Pick<SeriesFormat, "id" | "name" | "minutes" | "guide">,
  values: Partial<Record<SeriesFormatField["key"], string>>,
): string {
  const m = Number.parseFloat(values.minutes ?? "");
  const len = Number.isFinite(m) && m > 0 ? m : format.minutes;
  const mm = Math.floor(len);
  const ss = Math.round((len - mm) * 60);
  const freeLength = (format.id === "story-narration" || format.id === "chat-story") &&
    !(Number.isFinite(m) && m > 0);
  const clock = freeLength ? "" : ` · ${mm}:${String(ss).padStart(2, "0")}`;
  const head = `# ${values.title?.trim() || "New episode"}${clock}`;
  const lines = [head, `Format: ${format.name}.`];
  if (values.topic?.trim()) lines.push(`Covers: ${values.topic.trim()}`);
  if (values.cast?.trim()) lines.push(`Cast: ${values.cast.trim()}`);
  if (format.id === "recipe-explainer")
    lines.push(
      "Write each scene's visuals as one recipe element (fields only), a different recipe or layout from the scene before.",
    );
  if (format.guide) lines.push(format.guide);
  return lines.join("\n");
}
