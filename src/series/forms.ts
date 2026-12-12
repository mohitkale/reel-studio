/**
 * Format forms (M9.1, M9.2): a short made from plain fields, no AI. A form is
 * a set of columns (the fields of one short); one row of a sheet, or one
 * filled-in form, becomes one episode: the format's example gives the look,
 * voice and music, the row gives the words. Built scenes are the format's
 * recipes, so the episode renders like the hand-written examples.
 */
import type { SeriesAspect } from "./aspect";

export interface SeriesFormColumn {
  key: string;
  label: string;
  required?: boolean;
  help?: string;
  /** A sample value, for the form's placeholder and the sheet template. */
  example?: string;
}

export interface SeriesForm {
  id: "quiz" | "countdown" | "fact" | "chat";
  /** The catalog format it belongs to. */
  format: string;
  name: string;
  description: string;
  /** The bundled example whose look, voice and music it starts from. */
  example: string;
  columns: SeriesFormColumn[];
}

export type SeriesFormRow = Record<string, string | undefined>;

export interface SeriesFormBuild {
  /** The episode JSON (valid when issues is empty). */
  episode: Record<string, unknown> | null;
  /** What is missing or wrong in the row, by column. */
  issues: Array<{ column: string; message: string }>;
}

const MAX_QUIZ = 5;
const MAX_PLACES = 10;

const quizColumns: SeriesFormColumn[] = [
  { key: "title", label: "Title", required: true, example: "Space quiz" },
  ...Array.from({ length: MAX_QUIZ }, (_, i): SeriesFormColumn[] => {
    const n = i + 1;
    return [
      {
        key: `q${n}`,
        label: `Question ${n}`,
        required: n === 1,
        example: n === 1 ? "Which planet has the shortest day?" : undefined,
      },
      {
        key: `q${n}_type`,
        label: `Question ${n} type`,
        help: "choice (default), tf (true or false), emoji or wyr (would you rather)",
        example: n === 1 ? "choice" : undefined,
      },
      {
        key: `q${n}_options`,
        label: `Question ${n} options`,
        help: "Separated by |. For wyr: the two choices.",
        example: n === 1 ? "Mercury | Earth | Jupiter | Neptune" : undefined,
      },
      {
        key: `q${n}_answer`,
        label: `Question ${n} answer`,
        help: "The right option as written, or true / false; none for wyr.",
        example: n === 1 ? "Jupiter" : undefined,
      },
      {
        key: `q${n}_fact`,
        label: `Question ${n} fact`,
        help: "Said after the answer.",
        example: n === 1 ? "One day there lasts under ten hours." : undefined,
      },
      {
        key: `q${n}_emoji`,
        label: `Question ${n} emoji`,
        help: "For emoji: the emoji to guess from.",
      },
    ];
  }).flat(),
  {
    key: "comment",
    label: "Closing comment prompt",
    example: "Comment your score",
  },
];

const countdownColumns: SeriesFormColumn[] = [
  {
    key: "title",
    label: "Title",
    required: true,
    example: "Fastest animals",
  },
  ...Array.from({ length: MAX_PLACES }, (_, i): SeriesFormColumn[] => {
    const n = i + 1;
    return [
      {
        key: `item${n}`,
        label: `Number ${n}`,
        required: n <= 2,
        help: n === 1 ? "Number one, the final." : undefined,
        example: ["Peregrine falcon", "Cheetah", "Pronghorn"][i],
      },
      {
        key: `why${n}`,
        label: `Why number ${n}`,
        example: [
          "Over 300 km/h in a dive.",
          "The fastest runner on land, in short bursts.",
          "Almost 90 km/h, for minutes.",
        ][i],
      },
      {
        key: `icon${n}`,
        label: `Icon for number ${n}`,
        help: "An icon name (rocket, trophy, bulb, ...).",
      },
    ];
  }).flat(),
];

const factColumns: SeriesFormColumn[] = [
  {
    key: "fact",
    label: "The fact",
    required: true,
    example: "An octopus has three hearts.",
  },
  {
    key: "explain",
    label: "Why it is true",
    example: "Two pump blood to the gills, and one to the rest of the body.",
  },
  {
    key: "hook",
    label: "Replay hook",
    example: "Watch again and count the hearts.",
  },
  {
    key: "source",
    label: "Source",
    required: true,
    help: "Where the fact comes from.",
    example: "a marine biology textbook",
  },
  { key: "icon", label: "Icon", example: "bulb" },
];

const chatColumns: SeriesFormColumn[] = [
  { key: "title", label: "Title", required: true, example: "The cake" },
  {
    key: "messages",
    label: "Messages",
    required: true,
    help: 'One per line (or separated by " / "): "Name: message". The first name is whose phone it is.',
    example:
      "Mia: Where is the cake I left? / Sam: What cake? / Mia: The one with my name on it. / Sam: Turn around. Happy birthday!",
  },
  {
    key: "twist",
    label: "Twist",
    help: "A few words slammed in on the last message.",
    example: "SURPRISE!",
  },
  {
    key: "theme",
    label: "Theme",
    help: "imessage (default), whatsapp or discord",
    example: "imessage",
  },
];

export const SERIES_FORMS: SeriesForm[] = [
  {
    id: "quiz",
    format: "quiz",
    name: "Quiz",
    description:
      "Up to five questions, one scene each, with a running score and a comment prompt at the end.",
    example: "quiz-demo",
    columns: quizColumns,
  },
  {
    id: "countdown",
    format: "top-n",
    name: "Top-N countdown",
    description:
      "A countdown from the highest number to number one, one place per scene.",
    example: "topn-demo",
    columns: countdownColumns,
  },
  {
    id: "fact",
    format: "top-n",
    name: "Did you know",
    description: "One fact, why it is true, and a replay hook.",
    example: "topn-demo",
    columns: factColumns,
  },
  {
    id: "chat",
    format: "chat-story",
    name: "Chat story",
    description:
      "A text conversation between two or three people, a few messages a scene, with an optional twist.",
    example: "chat-story-demo",
    columns: chatColumns,
  },
];

export function findSeriesForm(id: string): SeriesForm | undefined {
  return SERIES_FORMS.find((f) => f.id === id);
}

/** The forms of a catalog format (top-n has two). */
export function seriesFormsFor(format: string): SeriesForm[] {
  return SERIES_FORMS.filter((f) => f.format === format);
}

const TINTS = ["blue", "violet", "warm", "teal", "green", "rose"];
const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
const CAST_COLORS = ["#0a84ff", "#ff9f43", "#34c759"];
const CAST_STYLES = ["classic", "round", "classic"];
const CAST_VOICES = ["af_heart", "am_michael", "bf_emma"];

const cell = (row: SeriesFormRow, key: string) => (row[key] ?? "").trim();
const sceneId = (n: number) => `s${String(n).padStart(2, "0")}`;
const slugOf = (s: string, fallback: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || fallback;
/** A line the voice reads: ends with a full stop unless it has its own punctuation. */
const sentence = (s: string) => {
  const t = s.trim();
  return /[.!?…]$/.test(t) ? t : `${t}.`;
};
const options = (s: string) =>
  s
    .split("|")
    .map((o) => o.trim())
    .filter(Boolean);

function composeScene(
  n: number,
  slug: string,
  lines: Array<{ text: string; who?: string }>,
  element: Record<string, unknown>,
  set: Record<string, unknown> = {
    type: "night",
    tint: TINTS[(n - 1) % TINTS.length],
  },
) {
  return {
    id: sceneId(n),
    slug,
    format: "compose",
    lines,
    compose: { set, elements: [{ type: "recipe", ...element }] },
  };
}

function quizScenes(row: SeriesFormRow, issues: SeriesFormBuild["issues"]) {
  const filled = Array.from({ length: MAX_QUIZ }, (_, i) => i + 1).filter((n) =>
    cell(row, `q${n}`),
  );
  const scenes: Array<Record<string, unknown>> = [];
  filled.forEach((n, k) => {
    const q = cell(row, `q${n}`);
    const type = (cell(row, `q${n}_type`) || "choice").toLowerCase();
    const fact = cell(row, `q${n}_fact`);
    const answerText = cell(row, `q${n}_answer`);
    const opts = options(cell(row, `q${n}_options`));
    const ordinal = `Question ${NUMBER_WORDS[k + 1] ?? k + 1}.`;
    const score = { n: k + 1, of: filled.length };
    const col = (c: string) => `q${n}_${c}`;
    if (!["choice", "tf", "emoji", "wyr"].includes(type)) {
      issues.push({
        column: col("type"),
        message: `"${type}" is not choice, tf, emoji or wyr`,
      });
      return;
    }
    if (type === "tf") {
      const a = answerText.toLowerCase();
      if (a !== "true" && a !== "false") {
        issues.push({
          column: col("answer"),
          message: "A true-or-false answer is true or false",
        });
        return;
      }
      scenes.push(
        composeScene(
          k + 1,
          `q${k + 1}`,
          [
            { text: `True or false. ${sentence(q)}` },
            {
              text: `${a === "true" ? "True" : "False"}.${fact ? ` ${sentence(fact)}` : ""}`,
            },
          ],
          {
            recipe: "quiz",
            variant: "tf",
            question: q,
            answer: a === "true" ? 0 : 1,
            seconds: 3,
            score,
          },
        ),
      );
      return;
    }
    if (type === "wyr") {
      if (opts.length !== 2) {
        issues.push({
          column: col("options"),
          message: "Would you rather needs two choices, separated by |",
        });
        return;
      }
      scenes.push(
        composeScene(
          k + 1,
          `wyr-${k + 1}`,
          [
            {
              text: `Would you rather ${opts[0]!.replace(/[.?!]$/, "")}, or ${opts[1]!.replace(/[.?!]$/, "")}?`,
            },
            {
              text: sentence(
                fact || "Tell me in the comments which you picked",
              ),
            },
          ],
          {
            recipe: "quiz",
            variant: "wyr",
            question: q,
            options: opts.map((text) => ({ text })),
            seconds: 4,
          },
        ),
      );
      return;
    }
    if (opts.length < 2 || opts.length > 4) {
      issues.push({
        column: col("options"),
        message: "Give 2 to 4 options, separated by |",
      });
      return;
    }
    const answer = opts.findIndex(
      (o) => o.toLowerCase() === answerText.toLowerCase(),
    );
    if (answer < 0) {
      issues.push({
        column: col("answer"),
        message: `The answer must be one of the options (${opts.join(", ")})`,
      });
      return;
    }
    const emoji = cell(row, `q${n}_emoji`);
    if (type === "emoji" && !emoji) {
      issues.push({ column: col("emoji"), message: "Give the emoji to guess" });
      return;
    }
    scenes.push(
      composeScene(
        k + 1,
        `q${k + 1}`,
        [
          { text: `${ordinal} ${sentence(q)}` },
          { text: "You have five seconds." },
          {
            text: `It is ${opts[answer]!.replace(/[.?!]$/, "")}.${fact ? ` ${sentence(fact)}` : ""}`,
          },
        ],
        {
          recipe: "quiz",
          ...(type === "emoji" ? { variant: "emoji", emoji } : {}),
          question: q,
          options: opts.map((text) => ({ text })),
          answer,
          score,
        },
      ),
    );
  });
  if (!filled.length)
    issues.push({ column: "q1", message: "Give at least one question" });
  const last = scenes[scenes.length - 1] as
    { compose: { elements: Array<Record<string, unknown>> } } | undefined;
  if (last) {
    const comment = cell(row, "comment") || "Comment your score";
    last.compose.elements[0]!.comment = comment;
  }
  return scenes;
}

function countdownScenes(
  row: SeriesFormRow,
  issues: SeriesFormBuild["issues"],
) {
  const places: number[] = [];
  for (let n = 1; n <= MAX_PLACES && cell(row, `item${n}`); n++) places.push(n);
  for (let n = places.length + 2; n <= MAX_PLACES; n++)
    if (cell(row, `item${n}`))
      issues.push({
        column: `item${n}`,
        message: `Number ${places.length + 1} is empty: fill the places from number one up`,
      });
  if (places.length < 2) {
    issues.push({
      column: places.length ? "item2" : "item1",
      message: "A countdown needs at least numbers one and two",
    });
    return [];
  }
  const of = places.length;
  const order = [...places].reverse();
  return order.map((n, k) => {
    const item = cell(row, `item${n}`);
    const why = cell(row, `why${n}`);
    const icon = cell(row, `icon${n}`);
    const past = order.slice(0, k).map((p) => cell(row, `item${p}`));
    const word = NUMBER_WORDS[n] ?? String(n);
    return composeScene(
      k + 1,
      `no-${n}`,
      [
        {
          text:
            n === 1
              ? `And number one. ${sentence(item)}`
              : `Number ${word}. ${sentence(item)}`,
        },
        ...(why ? [{ text: sentence(why) }] : []),
      ],
      {
        recipe: "countdown",
        n,
        of,
        title: item,
        ...(why ? { text: why } : {}),
        ...(icon ? { icon } : n === 1 ? { icon: "trophy" } : {}),
        ...(past.length ? { past } : {}),
      },
    );
  });
}

function factScenes(row: SeriesFormRow) {
  const fact = cell(row, "fact");
  const explain = cell(row, "explain");
  const hook = cell(row, "hook");
  return [
    composeScene(
      1,
      "fact",
      [
        { text: `Did you know? ${sentence(fact)}` },
        ...(explain ? [{ text: sentence(explain) }] : []),
        ...(hook ? [{ text: sentence(hook) }] : []),
      ],
      {
        recipe: "fact",
        fact: explain ? `${sentence(fact)} ${sentence(explain)}` : fact,
        icon: cell(row, "icon") || "bulb",
        source: cell(row, "source"),
        ...(hook ? { hook } : {}),
      },
    ),
  ];
}

/** Messages per chat scene: a new scene every few messages. */
const CHAT_PER_SCENE = 4;

function chatScenes(row: SeriesFormRow, issues: SeriesFormBuild["issues"]) {
  const raw = cell(row, "messages");
  const parts = raw
    .split(/\r?\n|\s\/\s/)
    .map((m) => m.trim())
    .filter(Boolean);
  const messages: Array<{ name: string; text: string }> = [];
  for (const p of parts) {
    const m = /^([^:]{1,24}):\s*(.+)$/.exec(p);
    if (!m) {
      issues.push({
        column: "messages",
        message: `"${p.slice(0, 40)}" has no "Name: " in front`,
      });
      continue;
    }
    messages.push({ name: m[1]!.trim(), text: m[2]!.trim() });
  }
  const names = [...new Set(messages.map((m) => m.name))];
  if (messages.length < 2)
    issues.push({ column: "messages", message: "Give at least two messages" });
  if (names.length > 3)
    issues.push({
      column: "messages",
      message: `Up to three people (found ${names.join(", ")})`,
    });
  const theme = (cell(row, "theme") || "imessage").toLowerCase();
  if (!["imessage", "whatsapp", "discord"].includes(theme))
    issues.push({
      column: "theme",
      message: `"${theme}" is not imessage, whatsapp or discord`,
    });
  if (issues.length) return { scenes: [], cast: [] };
  const ids = new Map<string, string>();
  for (const name of names) {
    let id = slugOf(name, "p").replace(/-/g, "").slice(0, 20) || "p";
    while ([...ids.values()].includes(id)) id = `${id}2`;
    ids.set(name, id);
  }
  const cast = names.map((name, i) => ({
    id: ids.get(name)!,
    name,
    color: CAST_COLORS[i]!,
    style: CAST_STYLES[i]!,
    voice: { voiceId: CAST_VOICES[i]!, speed: 1.04 },
  }));
  const twist = cell(row, "twist");
  const scenes: Array<Record<string, unknown>> = [];
  for (let k = 0; k * CHAT_PER_SCENE < messages.length; k++) {
    const chunk = messages.slice(k * CHAT_PER_SCENE, (k + 1) * CHAT_PER_SCENE);
    const lastScene = (k + 1) * CHAT_PER_SCENE >= messages.length;
    scenes.push(
      composeScene(
        k + 1,
        `part-${k + 1}`,
        chunk.map((m) => ({ who: ids.get(m.name)!, text: m.text })),
        {
          recipe: "chat",
          theme,
          ...(lastScene && twist
            ? { twist: { at: { line: chunk.length - 1 }, text: twist } }
            : {}),
        },
        { type: "mesh", tint: "violet" },
      ),
    );
  }
  return { scenes, cast };
}

/**
 * Build one episode from a form's row. `base` is the form's example episode
 * (its look, voice and music); `aspect` overrides its frame.
 */
export function buildFromForm(
  form: SeriesForm,
  row: SeriesFormRow,
  base: Record<string, unknown>,
  aspect?: SeriesAspect,
): SeriesFormBuild {
  const issues: SeriesFormBuild["issues"] = [];
  for (const c of form.columns)
    if (c.required && !cell(row, c.key))
      issues.push({ column: c.key, message: `${c.label} is required` });
  if (issues.length) return { episode: null, issues };
  let scenes: Array<Record<string, unknown>> = [];
  let cast: unknown[] | undefined;
  if (form.id === "quiz") scenes = quizScenes(row, issues);
  else if (form.id === "countdown") scenes = countdownScenes(row, issues);
  else if (form.id === "fact") scenes = factScenes(row);
  else {
    const chat = chatScenes(row, issues);
    scenes = chat.scenes;
    cast = chat.cast;
  }
  if (issues.length) return { episode: null, issues };
  const baseEpisode = (base.episode ?? {}) as Record<string, unknown>;
  const title =
    form.id === "fact"
      ? cell(row, "title") || "Did you know"
      : cell(row, "title");
  const episode: Record<string, unknown> = {
    ...base,
    episode: {
      ...baseEpisode,
      mark: title.slice(0, 60),
      markFrom: "s01",
      hud: [],
      noCaps: form.id === "chat" ? scenes.map((s) => s.id) : [],
      ...(aspect ? { aspect } : {}),
    },
    ...(cast ? { cast } : {}),
    scenes,
  };
  // the example's score moments, thumbnail and covers point at its own scenes
  const score = base.score as Record<string, unknown> | undefined;
  if (score) episode.score = { ...score, moments: [] };
  delete episode.thumb;
  return { episode, issues: [] };
}

export class SheetError extends Error {
  constructor(
    readonly row: number,
    readonly column: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Read a sheet (CSV, or TSV when the first line has tabs): the first row is
 * the header (column keys, case and spaces ignored), every other non-empty row
 * one short. Quoted cells may hold commas, quotes ("") and line breaks.
 * Strict imports keep empty records and reject malformed or ragged rows.
 */
export function parseSheet(
  text: string,
  { strict = false } = {},
): {
  columns: string[];
  rows: SeriesFormRow[];
} {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = firstLine.includes("\t") ? "\t" : ",";
  const table: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let closed = false;
  const invalid = (message: string, index = row.length) => {
    throw new SheetError(
      Math.max(1, table.length),
      table[0]?.[index]?.trim() || String(index + 1),
      message,
    );
  };
  function finishRow() {
    row.push(value);
    const width = table[0]?.length;
    if (strict && width && row.length !== width)
      invalid(
        `Expected ${width} cells, found ${row.length}.`,
        Math.min(width, row.length),
      );
    table.push(row);
    row = [];
    value = "";
  }
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        value += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
        closed = true;
      } else value += ch;
      continue;
    }
    if (strict && closed && ch !== sep && ch !== "\n" && ch !== "\r")
      invalid("End the cell after its closing quote.");
    closed = false;
    if (ch === '"' && value === "") quoted = true;
    else if (strict && ch === '"')
      invalid("Quote the whole cell and double internal quotes.");
    else if (ch === sep) {
      row.push(value);
      value = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      finishRow();
    } else value += ch;
  }
  if (strict && quoted) invalid("Close the quoted cell.");
  if (value !== "" || row.length || (strict && closed)) finishRow();
  const [header = [], ...body] = strict
    ? table
    : table.filter((r) => r.some((c) => c.trim() !== ""));
  const columns = header.map((h) =>
    h.trim().toLowerCase().replace(/\s+/g, "_"),
  );
  const rows = body.map((r) =>
    Object.fromEntries(columns.map((c, i) => [c, (r[i] ?? "").trim()])),
  );
  return { columns, rows };
}

/** A sheet with the form's header and one sample row, to fill in. */
export function sheetTemplate(form: SeriesForm): string {
  const q = (s: string) =>
    /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const cols = form.columns.filter(
    (c) => c.required || c.example !== undefined,
  );
  return `${cols.map((c) => c.key).join(",")}\n${cols.map((c) => q(c.example ?? "")).join(",")}\n`;
}
