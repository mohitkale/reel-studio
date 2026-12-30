import { storyIllustrations } from "@/video/visual-director";
import { sceneFlowSchema } from "@/video/motion-flow";
import { physicsCueSchema } from "@/video/physics";
import { siteColor, sitePicture } from "../site-promo";
import { siteCamera } from "../site-tour";
import { tracksSchema } from "../stick-motion";
import { scienceSchema } from "../science";
import { cinematicDirection, cinematicLook } from "../cinematic-schema";
import { dataStorySchema } from "../data-story";
import { experimentSchema } from "../experiment";
import { historySchema } from "../history";
import { atlasMapSchema } from "../atlas";
import { lessonBoardSchema } from "../worked-math";
import {
  editorialTreatments,
  editorialContent,
  checkEditorial,
  type EditorialTreatment,
} from "./editorial-schema";
import { learningSchema } from "../learning-schema";
import { rigCuesSchema } from "../rig";
/**
 * Compose scenes: a scene written as data. A backdrop, an optional camera, and
 * elements placed in 1920 x 1080 pixels that appear and leave on a spoken line
 * or word. The compose runtime (runtime.js) builds and animates them, so an
 * episode needs no scene code at all.
 */
import { z } from "zod";

/**
 * When something happens, in seconds into the scene: a number, `{ t }`,
 * `{ end: -0.8 }` (before the scene ends), or a spoken line, optionally a word
 * in it: `{ line: 3, word: "nobody", offset: -0.1 }` (`at: "end"` for the line's end).
 */
export const anchorSchema = z.union([
  z.number().min(0),
  z
    .object({
      t: z.number().min(0).optional(),
      end: z.number().max(0).optional(),
      line: z.number().int().min(0).optional(),
      word: z.string().min(1).optional(),
      at: z.enum(["start", "end"]).optional(),
      offset: z.number().min(-10).max(10).optional(),
    })
    .refine(
      (a) => a.t !== undefined || a.end !== undefined || a.line !== undefined,
      {
        message: "An anchor needs t, end or line",
      },
    ),
]);

const colorSchema = z.union([
  z.enum([
    "alarm",
    "money",
    "cyan",
    "sun",
    "pink",
    "violet",
    "gold",
    "paper",
    "warm",
    /** The series' orange-pink-violet gradient (clipped type on text). */
    "gradient",
  ]),
  z.string().regex(/^#[0-9a-fA-F]{6}$/),
]);

/** A marker colour (the whiteboard pack), or any colour. */
const markerSchema = z.union([
  z.enum(["black", "blue", "red", "green", "orange", "purple"]),
  colorSchema,
]);

const base = {
  x: z.number().min(-1920).max(3840).optional(),
  y: z.number().min(-1080).max(2160).optional(),
  rotate: z.number().min(-180).max(180).optional(),
  /** "world" moves with the camera; "screen" (default) stays put. */
  layer: z.enum(["world", "screen"]).optional(),
  in: anchorSchema.optional(),
  out: anchorSchema.optional(),
  /** Bring the element back after it left (it re-enters from where it went). */
  back: anchorSchema.optional(),
  backScale: z.number().min(0.2).max(3).optional(),
  enter: z
    .enum(["fade", "rise", "pop", "slam", "slide", "left", "drop"])
    .optional(),
  /** Glide to a new place (top-left, frame pixels), size or opacity on a beat; moves run in order. */
  moves: z
    .array(
      z.object({
        at: anchorSchema,
        x: z.number().optional(),
        y: z.number().optional(),
        scale: z.number().min(0.05).max(5).optional(),
        opacity: z.number().min(0).max(1).optional(),
        dur: z.number().min(0.05).max(10).optional(),
      }),
    )
    .max(8)
    .optional(),
  /** A short bump with a glow on a beat (or several). */
  pulse: z.union([anchorSchema, z.array(anchorSchema).max(12)]).optional(),
  pulseColor: z.string().max(10).optional(),
  /** Which point of the element x is: its left edge (default), its centre or its right edge. */
  anchor: z.enum(["left", "center", "right"]).optional(),
  /**
   * Drawn over other things on purpose (a stamp, a big "?", a pill on a box's edge):
   * the text check does not flag it. Slams and highlights are overlays unless set to false.
   */
  overlay: z.boolean().optional(),
  /** Bob gently up and down (true, or the height in pixels). */
  float: z.union([z.boolean(), z.number().min(1).max(60)]).optional(),
};

const short = z.string().min(1).max(80);

/** A beat track: a number (held) or keys `[{ at, to, dur }]` that ease from the field's start value. */
const trackSchema = z.union([
  z.number().min(0).max(1),
  z
    .array(
      z.object({
        at: anchorSchema,
        to: z.number().min(0).max(1).optional(),
        dur: z.number().min(0.05).max(10).optional(),
      }),
    )
    .max(8),
]);

/**
 * Typed text: the characters appear one by one, with a blinking caret. `true` starts just after
 * the element appears, at 28 characters a second; or set `at`, `cps`, and `caret: false`.
 */
const typedSchema = z.union([
  z.boolean(),
  z.object({
    at: anchorSchema.optional(),
    cps: z.number().min(2).max(200).optional(),
    caret: z.boolean().optional(),
  }),
]);

/** The stickman vocabulary (stickman.js draws each of these; tests keep the two in step). */
export const STICK_POSES = [
  "stand",
  "point",
  "wave",
  "shrug",
  "think",
  "facepalm",
  "type",
  "walk",
  "run",
  "jump",
  "celebrate",
  "fall",
  "sit",
  "hold",
  "cross",
  "panic",
] as const;
export const STICK_EXPRESSIONS = [
  "neutral",
  "happy",
  "confused",
  "shocked",
  "smug",
  "worried",
  "angry",
  "sad",
  "excited",
  "sleepy",
] as const;
export const STICK_STYLE_NAMES = [
  "classic",
  "round",
  "thick",
  "chibi",
  "robot",
] as const;
export const STICK_PROPS = [
  "hourglass",
  "envelope",
  "battery",
  "books",
  "compass",
  "bulb",
  "laptop",
  "phone",
  "server",
  "padlock",
  "cloud",
  "database",
  "whiteboard",
  "coffee",
  "desk",
  "plant",
  "sign",
] as const;
/** Props a character can hold. */
export const STICK_HOLDABLE = [
  "laptop",
  "phone",
  "coffee",
  "padlock",
  "sign",
  "database",
  "cloud",
  "server",
] as const;
export const STICK_SPOTS = [
  "far-left",
  "left",
  "center-left",
  "center",
  "center-right",
  "right",
  "far-right",
] as const;
export const STICK_SETS = [
  "skit-minimal-ink",
  "skit-notebook",
  "skit-noir",
  "skit-cartoon",
  "skit-whiteboard",
  "skit-retro-tv",
  "skit-neon",
  "skit-paper-cut",
  "skit-rooftop",
  "office",
  "server-room",
  "coffee-shop",
  "street",
  "stage",
] as const;
/** Round-two sets, props and held props (skit-plus.js, M7.4). */
export const SKIT_SETS = [
  "meeting-room",
  "classroom",
  "home",
  "airport",
  "hospital",
  "outdoors",
] as const;
export const SKIT_PROPS = [
  "door",
  "car",
  "chart",
  "money",
  "trophy",
  "bug",
  "rocket",
] as const;
export const SKIT_HOLDABLE = ["money", "trophy", "bug", "rocket"] as const;
/** Prop effects the add-on runs: a door opens, a car drives off, a rocket launches, money rains. */
export const SKIT_PROP_FX = ["launch", "drive", "rain"] as const;
/** Two-character actions of a skit (skit-plus.js, M7.3). */
export const SKIT_ACTIONS = [
  "hand-over",
  "high-five",
  "handshake",
  "push",
  "hug",
  "call",
  "table",
] as const;
/** Meme reactions of a skit (skit-plus.js, M7.5). */
export const SKIT_REACTIONS = [
  "big-eyes",
  "sweat",
  "record-scratch",
  "shake",
  "speed-lines",
] as const;
/** Ways into a compose scene (transitions.js runs all but fade and cut). */
export const TRANSITIONS = [
  "fade",
  "cut",
  "whip",
  "wipe",
  "zoom-through",
  "match",
] as const;
/** Backdrops from sets.js (loaded only by episodes that use one): see `set`. */
export const EXTRA_SETS = [
  "paper",
  "mesh",
  "studio",
  "data-grid",
  "ambient",
] as const;
/** The looks `rotate` picks from, in order (paper is light, so it is never picked unasked). */
/** Backdrops of the format packs (each loads its pack's file): see `set`. */
export const PACK_SETS = [
  "satisfying",
  "whiteboard",
  "archive",
  "calm",
] as const;
export const ROTATE_LOOKS = [
  "night",
  "mesh",
  "studio",
  "data-grid",
  "ambient",
  "blueprint",
] as const;
export const rotateSchema = z.union([
  z.boolean(),
  z
    .array(z.enum(["night", "blueprint", "dark", ...EXTRA_SETS]))
    .min(1)
    .max(8),
]);
const castRef = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
/** Media files a `media` element may show. */
export const MEDIA_IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
export const MEDIA_VIDEO_EXT = [".mp4", ".webm"];
/** A relative path inside the episode's folder: no "..", no drive or leading slash. */
const mediaSrc = z
  .string()
  .min(1)
  .max(160)
  .regex(
    /^(?!.*(^|\/)\.\.(\/|$))[A-Za-z0-9_][A-Za-z0-9 ._\-/]*\.(jpe?g|png|webp|gif|mp4|webm)$/i,
    "a relative path to a .jpg, .png, .webp, .gif, .mp4 or .webm file",
  );
const colorHex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const spotSchema = z.union([
  z.enum(STICK_SPOTS),
  z.number().min(-400).max(2320),
]);
/** Where a character looks: "auto" (at whoever talks), "viewer", "left", "right" or a cast id. */
const lookSchema = z.union([
  z.enum(["auto", "viewer", "left", "right"]),
  castRef,
]);
/** A prop in the hand: a kind, or { kind, text } for a screen or a sign. */
const holdSchema = z.union([
  z.enum([...STICK_HOLDABLE, ...SKIT_HOLDABLE]),
  z.object({
    kind: z.enum([...STICK_HOLDABLE, ...SKIT_HOLDABLE]),
    text: z.string().min(1).max(16).optional(),
    color: colorHex.optional(),
  }),
]);

/**
 * Scene recipes: a whole scene layout written as fields, never coordinates.
 * `{ "type": "recipe", "recipe": "versus", "left": {...}, "right": {...} }`
 * expands at build time (recipes.ts) into ordinary placed elements, with text
 * sized to fit and parts that appear on the scene's lines in order. `layout`
 * picks one of two arrangements; without it scenes alternate, so two scenes in
 * a row never look the same.
 */
/** Recipes of the format packs (recipes-packs.ts): laid out for every frame by one module. */
export const PACK_RECIPES = [
  "dated-history",
  "comic-panels",
  "science-lab",
  "data-story",
  "experiment",
  "vector-map",
  "worked-board",
  ...editorialTreatments,
  "source-card",
  "chat",
  "story",
  "quiz",
  "countdown",
  "fact",
  "race",
  "iceberg",
  "whiteboard",
  "dateline",
  "chronicle",
  "verse",
  "pov",
] as const;
const recipeBase = {
  type: z.literal("recipe"),
  /** When the first part appears (default: the scene's first line). */
  in: anchorSchema.optional(),
  /** Every part leaves here (default: the scene's end). */
  out: anchorSchema.optional(),
  /** 1 or 2; without it scenes alternate between the two. */
  layout: z.union([z.literal(1), z.literal(2)]).optional(),
  /** The accent colour of highlights, numbers and the first side. */
  accent: colorSchema.optional(),
};
/** When a part appears: an anchor, or left out to spread the parts over the lines. */
const partAt = anchorSchema.optional();
const recipeSide = z.object({
  title: z.string().min(1).max(24),
  sub: z.string().max(40).optional(),
  icon: z.string().max(30).optional(),
  points: z.array(z.string().min(1).max(32)).max(3).optional(),
  at: partAt,
});

function editorialRecipe<K extends EditorialTreatment>(kind: K) {
  return z
    .object({
      ...recipeBase,
      recipe: z.literal(kind),
      ...editorialContent.shape,
      emphasizeAt: partAt,
      reducedMotion: z.boolean().optional(),
    })
    .superRefine((r, ctx) => checkEditorial(kind, r, ctx));
}
const illustrationSchema = z.strictObject({
  subject: z.enum([
    ...storyIllustrations,
    "tech",
    "food",
    "travel",
    "review",
    "mystery",
    "business",
    "science",
    "language",
    "sports",
    "gaming",
    "culture",
    "motivation",
    "news",
    "craft",
    "updates",
    "tab-close",
    "tab-restore",
    "page-search",
    "page-highlight",
    "page-match",
    "address-bar",
    "address-entry",
    "profiles",
    "paused",
    "guest-list",
    "identity-check",
    "reveal",
    "question",
  ]),
  query: z.string().regex(/^[\p{L}\p{N}]{1,12}$/u).optional(),
  framing: z.enum(["reverse", "focus"]).optional(),
  still: z.boolean().optional(),
  episode: z.number().int().min(1).max(9999).optional(),
});
export const recipeSchema = z.discriminatedUnion("recipe", [
  z.object({
    ...recipeBase,
    recipe: z.literal("science-lab"),
    science: scienceSchema,
    title: short,
    reduced: z.boolean().optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("comic-panels"),
    headline: z.string().min(1).max(120),
    label: short,
    turns: z
      .array(z.object({ by: short, text: z.string().min(1).max(200) }))
      .min(1)
      .max(13),
    reaction: short,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("data-story"),
    chart: dataStorySchema,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("experiment"),
    title: z.string().min(1).max(120),
    experiment: experimentSchema,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("dated-history"),
    history: historySchema,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("vector-map"),
    map: atlasMapSchema,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("worked-board"),
    hosted: z.boolean().optional(),
    lesson: lessonBoardSchema,
  }),
  editorialRecipe("paper-collage"),
  editorialRecipe("document-markup"),
  editorialRecipe("quote-highlight"),
  editorialRecipe("chart-annotation"),
  editorialRecipe("split-comparison"),
  editorialRecipe("cutout-study"),

  z.object({
    ...recipeBase,
    recipe: z.literal("source-card"),
    title: z.string().min(1).max(140),
    text: z.string().min(1).max(140),
    by: z.string().max(100),
  }),
  z
    .object({
      ...recipeBase,
      recipe: z.literal("title-card"),
      illustration: illustrationSchema.optional(),
      kicker: z.string().max(40).optional(),
      /** Up to three lines, split with "\n". */
      title: z.string().min(1).max(60),
      highlight: z.array(z.string().min(1)).max(6).optional(),
      sub: z.string().max(90).optional(),
      subAt: partAt,
    })
    .refine(
      (r) =>
        !r.illustration ||
        (!r.highlight?.length && !r.sub && r.subAt === undefined),
      {
        message:
          "Use a plain title and kicker with an illustrated card. Remove the illustration for a subtitle or highlighted words.",
      },
    ),
  z.object({
    ...recipeBase,
    recipe: z.literal("big-number"),
    value: z.number(),
    from: z.number().optional(),
    decimals: z.number().int().min(0).max(3).optional(),
    prefix: z.string().max(4).optional(),
    suffix: z.string().max(8).optional(),
    label: z.string().max(40).optional(),
    note: z.string().max(90).optional(),
    noteAt: partAt,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("versus"),
    left: recipeSide,
    right: recipeSide,
    verdict: z.string().max(40).optional(),
    verdictAt: partAt,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("before-after"),
    title: z.string().max(50).optional(),
    before: recipeSide,
    after: recipeSide,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("myth-fact"),
    myth: z.string().min(1).max(100),
    fact: z.string().min(1).max(100),
    mythAt: partAt,
    factAt: partAt,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("steps"),
    title: z.string().max(50).optional(),
    steps: z
      .array(
        z.object({
          title: z.string().min(1).max(22),
          text: z.string().max(48).optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(6),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("ranked-list"),
    title: z.string().max(50).optional(),
    /** Best first: items[0] is number one. */
    items: z
      .array(
        z.object({
          title: z.string().min(1).max(22),
          text: z.string().max(40).optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(8),
    /** Reveal from the last place up to number one. */
    countdown: z.boolean().optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("timeline"),
    title: z.string().max(50).optional(),
    events: z
      .array(
        z.object({
          when: z.string().min(1).max(14),
          title: z.string().min(1).max(20),
          text: z.string().max(36).optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(5),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("quote"),
    text: z.string().min(1).max(140),
    by: z.string().max(40).optional(),
    kicker: z.string().max(40).optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("definition"),
    term: z.string().min(1).max(28),
    /** What kind of word it is ("noun", "acronym"), shown beside the term. */
    kind: z.string().max(20).optional(),
    meaning: z.string().min(1).max(120),
    example: z.string().max(80).optional(),
    meaningAt: partAt,
    exampleAt: partAt,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("how-it-works"),
    title: z.string().max(50).optional(),
    boxes: z
      .array(
        z.object({
          text: z.string().min(1).max(16),
          sub: z.string().max(28).optional(),
          icon: z.string().max(30).optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(5),
    /** Send a packet along the arrows once every box is in (default true). */
    flow: z.boolean().optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("chapter"),
    number: z.number().int().min(1).max(99).optional(),
    title: z.string().min(1).max(36),
    sub: z.string().max(80).optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("skit-with-diagram"),
    title: z.string().max(50).optional(),
    /** The diagram, left to right; the first character points at each box as it appears. */
    boxes: z
      .array(
        z.object({
          text: z.string().min(1).max(16),
          sub: z.string().max(28).optional(),
          icon: z.string().max(30).optional(),
          shape: z.enum(["box", "cylinder"]).optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(4),
    /** Who explains (first) and who listens (cast ids; the scene's lines say who talks). */
    cast: z
      .array(
        z.object({
          id: castRef,
          pose: z.enum(STICK_POSES).optional(),
          expression: z.enum(STICK_EXPRESSIONS).optional(),
        }),
      )
      .min(1)
      .max(2),
    /** Send a packet along the arrows once every box is in (default true). */
    flow: z.boolean().optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("chat"),
    /** A heading beside the chat (16:9 layout 2) or above it. */
    title: z.string().max(40).optional(),
    theme: z.enum(["imessage", "whatsapp", "discord"]).optional(),
    dark: z.boolean().optional(),
    frame: z.enum(["phone", "full"]).optional(),
    /** The chat's name (default: the other speaker). */
    name: z.string().min(1).max(30).optional(),
    me: z.string().min(1).max(24).optional(),
    group: z.boolean().optional(),
    /** Left out: one message per spoken line, from its speaker. */
    messages: z
      .array(
        z.object({
          from: z.string().min(1).max(24),
          text: z.string().min(1).max(220).optional(),
          image: z
            .object({
              icon: z.string().max(30).optional(),
              label: z.string().max(30).optional(),
            })
            .optional(),
          at: partAt,
        }),
      )
      .max(40)
      .optional(),
    twist: z
      .object({ at: anchorSchema, text: z.string().min(1).max(24).optional() })
      .optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("story"),
    community: z.string().min(1).max(32).optional(),
    author: z.string().max(32).optional(),
    ago: z.string().max(10).optional(),
    votes: z.number().int().min(0).optional(),
    title: z.string().min(1).max(160),
    /** Left out: the scene's spoken lines, lit word by word as they are read. */
    body: z.string().min(1).max(3000).optional(),
    comments: z
      .array(
        z.object({
          author: z.string().max(32).optional(),
          text: z.string().min(1).max(200),
          votes: z.number().int().min(0).optional(),
          at: partAt,
        }),
      )
      .max(4)
      .optional(),
    source: z.string().max(80).optional(),
    credit: z.string().max(60).optional(),
    theme: z.enum(["light", "dark"]).optional(),
    /** A clip or picture (episode media) beside or under the post; else the backdrop shows. */
    clip: mediaSrc.optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("quiz"),
    variant: z.enum(["choice", "wyr", "emoji", "tf"]).optional(),
    question: z.string().min(1).max(140).optional(),
    /** emoji: the emoji to guess, shown large. */
    emoji: z.string().min(1).max(24).optional(),
    /** 2 to 4 (true/false fills in True and False); `share` is a would-you-rather percentage. */
    options: z
      .array(
        z.object({
          text: z.string().min(1).max(60),
          emoji: z.string().max(8).optional(),
          share: z.number().min(0).max(100).optional(),
        }),
      )
      .min(2)
      .max(4)
      .optional(),
    /** The right option (0-based); left out for would-you-rather. */
    answer: z.number().int().min(0).max(3).optional(),
    /** The countdown's length (default 5 s); it starts once the options are in. */
    seconds: z.number().min(1).max(30).optional(),
    countdownAt: partAt,
    /** Default: the scene's last line (say the answer there). */
    revealAt: partAt,
    countdown: z.boolean().optional(),
    hard: z.boolean().optional(),
    kicker: z.string().max(30).optional(),
    /** A running score: n of `of` after this question (`right: false`: no point here). */
    score: z
      .object({
        n: z.number().int().min(0).max(99),
        of: z.number().int().min(1).max(99),
        right: z.boolean().optional(),
      })
      .optional(),
    /** A comment prompt at the end ("Comment your score"). */
    comment: z.string().min(1).max(40).optional(),
    commentAt: partAt,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("countdown"),
    /** This item's place, counting down from `of` (number 1 is the big final). */
    n: z.number().int().min(1).max(20),
    of: z.number().int().min(2).max(20),
    title: z.string().min(1).max(40),
    text: z.string().max(120).optional(),
    icon: z.string().max(30).optional(),
    /** The names of the places already counted down, from `of` up (they show on the ladder). */
    past: z.array(z.string().min(1).max(30)).max(19).optional(),
    ladder: z.boolean().optional(),
    final: z.boolean().optional(),
    textAt: partAt,
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("fact"),
    /** The fact, said on the scene's first line. */
    fact: z.string().min(1).max(160),
    /** Default "DID YOU KNOW?". */
    kicker: z.string().min(1).max(30).optional(),
    icon: z.string().max(30).optional(),
    source: z.string().max(80).optional(),
    /** The replay hook at the end ("Watch again: did you spot the ...?"). */
    hook: z.string().min(1).max(60).optional(),
    hookAt: partAt,
  }),
  z
    .object({
      ...recipeBase,
      recipe: z.literal("race"),
      title: z.string().max(60).optional(),
      /** The data: rows of entity, period, value (or the same as `csv` with that header). */
      rows: z
        .array(
          z.object({
            entity: z.string().min(1).max(40),
            period: z.union([z.string().min(1).max(20), z.number()]),
            value: z.number(),
          }),
        )
        .max(800)
        .optional(),
      csv: z.string().min(1).max(40000).optional(),
      /** Colour, icon, flag (an emoji) and, for the map, the point (lon, lat) per entity. */
      entities: z
        .array(
          z.object({
            name: z.string().min(1).max(40),
            color: colorSchema.optional(),
            icon: z.string().max(30).optional(),
            flag: z.string().max(8).optional(),
            lon: z.number().min(-180).max(180).optional(),
            lat: z.number().min(-60).max(75).optional(),
          }),
        )
        .max(40)
        .optional(),
      /** A line of commentary from a period on. */
      commentary: z
        .array(
          z.object({
            period: z.union([z.string().min(1).max(20), z.number()]),
            text: z.string().min(1).max(80),
          }),
        )
        .max(30)
        .optional(),
      style: z.enum(["bars", "map"]).optional(),
      /** How many bars (or leaderboard rows on the map) show (default 8). */
      top: z.number().int().min(3).max(15).optional(),
      /** When the last period is reached (default: the end of the scene's last line). */
      until: anchorSchema.optional(),
      prefix: z.string().max(4).optional(),
      suffix: z.string().max(8).optional(),
      decimals: z.number().int().min(0).max(3).optional(),
    })
    .refine((r) => (r.rows?.length ?? 0) > 0 || !!r.csv, {
      message: "A race needs rows or csv",
    }),
  z.object({
    ...recipeBase,
    recipe: z.literal("iceberg"),
    title: z.string().max(60).optional(),
    /** Surface first, abyss last: each tier is revealed in turn and the view sinks to it. */
    tiers: z
      .array(
        z.object({
          name: z.string().min(1).max(30),
          /** A depth label ("0 M", "LEVEL 3"). */
          depth: z.string().max(16).optional(),
          items: z.array(z.string().min(1).max(40)).max(4).optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(5),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("whiteboard"),
    /** Written at the top and underlined. */
    title: z.string().min(1).max(40).optional(),
    /** 2 to 6 steps, each an icon (drawn) and a short label (written), joined by arrows. */
    steps: z
      .array(
        z.object({
          text: z.string().min(1).max(28),
          icon: z.string().min(1).max(40).optional(),
          color: markerSchema.optional(),
          at: partAt,
        }),
      )
      .min(2)
      .max(6),
    /** Circle one step (its index) at the end, or at `circleAt`. */
    circle: z.number().int().min(0).max(5).optional(),
    circleAt: partAt,
    /** Leave out the drawing hand. */
    hand: z.boolean().optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("dateline"),
    /** Typed out first ("12 APRIL 1961"). */
    date: z.string().min(1).max(40),
    place: z.string().min(1).max(60).optional(),
    note: z.string().min(1).max(80).optional(),
    title: z.string().min(1).max(60).optional(),
    /** A still (or clip) behind the card, with a slow Ken Burns move and the film look. */
    photo: mediaSrc.optional(),
    move: z
      .enum([
        "zoom-in",
        "zoom-out",
        "pan-left",
        "pan-right",
        "pan-up",
        "pan-down",
      ])
      .optional(),
    focus: z
      .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
      .optional(),
    /** Instead of a photo: the map flies to this place. */
    map: z
      .object({
        lon: z.number().min(-180).max(180),
        lat: z.number().min(-80).max(80),
        zoom: z.number().min(1).max(200).optional(),
        label: z.string().min(1).max(30).optional(),
      })
      .optional(),
    /** The film look over the scene: sepia (default), bw, or none (no overlay). */
    tone: z.enum(["sepia", "bw", "none"]).optional(),
    /** The card's look: a lower third (default) or a museum label. */
    card: z.enum(["lower", "card"]).optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("chronicle"),
    title: z.string().min(1).max(60).optional(),
    /** 2 to 10 dated events, oldest first; each appears on its line. */
    events: z
      .array(
        z.object({
          date: z.string().min(1).max(20),
          text: z.string().min(1).max(90),
          at: partAt,
        }),
      )
      .min(2)
      .max(10),
    /** The film look over the spine (grain and vignette, no tone) unless false. */
    film: z.boolean().optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("verse"),
    /** The quote; left out, the scene's spoken lines are the quote, each word as it is said. */
    text: z.string().min(1).max(280).optional(),
    by: z.string().min(1).max(60).optional(),
    kicker: z.string().min(1).max(40).optional(),
    font: z.enum(["serif", "sans", "hand"]).optional(),
    /** A breathing guide under the quote. */
    breathe: z.boolean().optional(),
    pace: z.number().min(0.05).max(5).optional(),
  }),
  z.object({
    ...recipeBase,
    recipe: z.literal("pov"),
    /** The situation, after "POV:" ("you push to main at 5 pm on a Friday"). */
    pov: z.string().min(1).max(90),
    /** 1 to 5 beats, each a big emoji and a short line, one after another on the lines. */
    beats: z
      .array(
        z.object({
          text: z.string().min(1).max(60),
          emoji: z.string().min(1).max(8).optional(),
          at: partAt,
        }),
      )
      .min(1)
      .max(5),
    /** The punchline, slammed in at the end (default: on the last line's end). */
    twist: z.object({ text: z.string().min(1).max(40), at: partAt }).optional(),
  }),
]);
export const RECIPE_NAMES = recipeSchema.options.map(
  (option) => option.shape.recipe.value,
);

export type RecipeElement = z.infer<typeof recipeSchema>;

export const elementSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("site-card"),
    tour: siteCamera.optional(),
    picture: sitePicture,
    logo: sitePicture.optional(),
    name: z.string().min(1).max(48),
    text: z.string().min(1).max(60),
    address: z.string().max(80).optional(),
    accent: siteColor,
    secondary: siteColor,
    portrait: z.boolean(),
    step: z.number().int().min(1).max(8),
    steps: z.number().int().min(4).max(8),
    still: z.boolean().optional(),
  }),
  z.object({
    ...base,
    type: z.literal("cinematic"),
    ...cinematicLook.shape,
    direction: cinematicDirection.optional(),
    seed: z.number().int().min(0).max(0xffffffff).default(216),
  }),
  z.object({
    ...base,
    type: z.literal("illustrated-title"),
    illustration: illustrationSchema,
    title: z.string().min(1).max(60),
    kicker: z.string().max(40).optional(),
    accent: colorSchema,
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z.object({
    ...base,
    type: z.literal("science-board"),
    science: scienceSchema,
    title: short,
    reduced: z.boolean().optional(),
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z.object({
    ...base,
    type: z.literal("data-board"),
    chart: dataStorySchema,
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z.object({
    ...base,
    type: z.literal("experiment-board"),
    title: z.string().min(1).max(120),
    experiment: experimentSchema,
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z.object({
    ...base,
    type: z.literal("historical-panel"),
    history: historySchema,
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z.object({
    ...base,
    type: z.literal("geo-map"),
    map: atlasMapSchema,
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z.object({
    ...base,
    type: z.literal("lesson-board"),
    lesson: lessonBoardSchema,
    w: z.number().min(200).max(1920),
    h: z.number().min(160).max(2600),
  }),
  z
    .object({
      ...base,
      type: z.literal("editorial"),
      treatment: z.enum(editorialTreatments),
      ...editorialContent.shape,
      emphasizeAt: partAt,
      reducedMotion: z.boolean().optional(),
      w: z.number().min(200).max(1920),
      h: z.number().min(160).max(2600),
    })
    .superRefine((e, ctx) => checkEditorial(e.treatment, e, ctx)),
  z.object({
    ...base,
    type: z.literal("note"),
    w: z.number().min(100).max(1800).optional(),
    h: z.number().min(100).max(1000).optional(),
    title: short.optional(),
    items: z.array(short).max(8).default([]),
    /** Handwriting sizes and spacing, in pixels. */
    titleSize: z.number().min(16).max(200).optional(),
    itemSize: z.number().min(12).max(160).optional(),
    itemTop: z.number().min(0).max(900).optional(),
    itemGap: z.number().min(20).max(300).optional(),
    /** Rubber stamps slammed onto the note, each on its own beat. */
    stamps: z
      .array(
        z.object({
          text: short,
          at: anchorSchema,
          item: z.number().int().min(0).optional(),
          y: z.number().optional(),
          rotate: z.number().min(-45).max(45).optional(),
        }),
      )
      .max(8)
      .default([]),
    ring: z.boolean().optional(),
  }),
  z.object({
    ...base,
    type: z.literal("icon-grid"),
    label: short.optional(),
    labelX: z.number().optional(),
    labelY: z.number().optional(),
    items: z
      .array(
        z.object({
          name: short,
          icon: z.string().min(1).max(30),
          x: z.number(),
          y: z.number(),
        }),
      )
      .min(1)
      .max(30),
    cracked: z.boolean().optional(),
    /**
     * Fade part of the grid back when something else takes that side of the
     * frame: the tiles at x >= fromX (default 960), or the listed item indexes.
     */
    dim: z
      .object({
        at: anchorSchema,
        fromX: z.number().optional(),
        items: z.array(z.number().int().min(0)).max(30).optional(),
        amount: z.number().min(0).max(1).optional(),
      })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("code"),
    w: z.number().min(200).max(1800).optional(),
    h: z.number().min(100).max(1000).optional(),
    file: z.string().max(60).optional(),
    lines: z.array(z.string().max(120)).min(1).max(20),
    status: z
      .object({
        text: short,
        at: anchorSchema.optional(),
        color: colorSchema.optional(),
      })
      .optional(),
    strike: z.object({ at: anchorSchema }).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("counter"),
    label: short,
    value: z.union([z.string().max(20), z.number()]).optional(),
    /** Count up to this number when the counter appears. */
    to: z.number().optional(),
    countDur: z.number().min(0.1).max(10).optional(),
    color: colorSchema.optional(),
  }),
  z.object({
    ...base,
    type: z.literal("aside"),
    w: z.number().min(100).max(1200).optional(),
    kicker: short.optional(),
    text: z.string().min(1).max(200),
    color: colorSchema.optional(),
    /** A hand-drawn arrow, placed relative to the aside. */
    arrow: z.object({ x: z.number(), y: z.number() }).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("slam"),
    text: short,
    size: z.number().min(24).max(400).optional(),
    w: z.number().min(100).max(1900).optional(),
    color: colorSchema.optional(),
  }),
  z.object({
    ...base,
    type: z.literal("roadmap"),
    title: short.optional(),
    steps: z.array(z.string().min(1).max(16)).min(2).max(6),
    gap: z.number().min(150).max(600).optional(),
    /** The last step lights up here; steps light up evenly from the roadmap's entrance. */
    until: anchorSchema.optional(),
  }),
  z.object({
    ...base,
    type: z.literal("title"),
    text: z.string().min(1).max(120),
    size: z.number().min(24).max(400).optional(),
    w: z.number().min(100).max(1920).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    color: colorSchema.optional(),
    /** Words drawn in the accent colour. */
    highlight: z.array(z.string().min(1)).max(10).optional(),
    accent: colorSchema.optional(),
    /** Words struck through with a red line, drawn at strikeAt. */
    strike: z.array(z.string().min(1)).max(5).optional(),
    strikeAt: anchorSchema.optional(),
    strikeColor: colorSchema.optional(),
    kicker: short.optional(),
    kickerColor: colorSchema.optional(),
    /** Type the title out character by character. */
    typed: typedSchema.optional(),
  }),
  z.object({
    ...base,
    type: z.literal("kicker"),
    label: short,
    text: z.string().max(120).optional(),
    color: colorSchema.optional(),
  }),
  z.object({
    ...base,
    type: z.literal("quote"),
    text: z.string().min(1).max(200),
    by: short.optional(),
    w: z.number().min(200).max(1800).optional(),
    tail: z.enum(["left", "center", "right"]).optional(),
    size: z.number().min(20).max(200).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("phone"),
    title: z.string().max(30).optional(),
    badge: z.union([z.string().max(4), z.number()]).optional(),
    label: short.optional(),
    labelColor: colorSchema.optional(),
    color: colorSchema.optional(),
    theme: z.enum(["warm", "cool"]).optional(),
    rowGap: z.number().min(50).max(120).optional(),
    items: z
      .array(
        z.object({
          text: z.string().min(1).max(24),
          color: colorSchema.optional(),
          count: z.union([z.string().max(4), z.number()]).optional(),
          /** When this row appears (default: in turn after the phone). */
          at: anchorSchema.optional(),
        }),
      )
      .max(8)
      .default([]),
    /** Light one row up and dim the rest. */
    highlight: z
      .object({
        item: z.number().int().min(0),
        at: anchorSchema,
        color: colorSchema.optional(),
      })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("bars"),
    /** false hides the numbers above the bars (e.g. when a stat shows the value). */
    showValues: z.boolean().optional(),
    title: short.optional(),
    titleColor: colorSchema.optional(),
    w: z.number().min(200).max(1800).optional(),
    h: z.number().min(100).max(800).optional(),
    max: z.number().positive().optional(),
    unit: z.string().max(6).optional(),
    barWidth: z.number().min(10).max(300).optional(),
    baseColor: z.string().max(30).optional(),
    step: z.number().min(0).max(3).optional(),
    items: z
      .array(
        z.object({
          label: z.string().max(20),
          value: z.number().min(0).default(0),
          color: colorSchema.optional(),
          /** A stacked bar: its parts, bottom first (the value is their sum). */
          segments: z
            .array(z.object({ value: z.number().min(0), color: colorSchema }))
            .max(8)
            .optional(),
          /** Shown once the count-up ends, e.g. "$1.8k". */
          display: z.string().max(12).optional(),
        }),
      )
      .min(1)
      .max(12),
    highlight: z
      .object({ item: z.number().int().min(0), at: anchorSchema })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("stat"),
    value: z.number(),
    from: z.number().optional(),
    decimals: z.number().int().min(0).max(3).optional(),
    prefix: z.string().max(6).optional(),
    suffix: z.string().max(12).optional(),
    label: short.optional(),
    labelColor: colorSchema.optional(),
    note: z.string().max(120).optional(),
    size: z.number().min(40).max(500).optional(),
    color: colorSchema.optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    countDur: z.number().min(0.1).max(10).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("cards"),
    /** Card titles in this colour (default: each card's colour). */
    titleColor: colorSchema.optional(),
    /** Size of the letter badge ("A", "B"), in pixels (default 64). */
    letterSize: z.number().min(24).max(200).optional(),
    /** A rubber stamp slammed over the cards ("ROLLED BACK") on its beat, centred on them. */
    stamp: z
      .object({
        text: z.string().min(1).max(24),
        at: anchorSchema,
        color: colorSchema.optional(),
        rotate: z.number().min(-45).max(45).optional(),
        size: z.number().min(24).max(200).optional(),
        /** Nudge from the centre of the cards, in pixels. */
        dx: z.number().optional(),
        dy: z.number().optional(),
      })
      .optional(),
    cols: z.number().int().min(1).max(6).optional(),
    w: z.number().min(150).max(1800).optional(),
    h: z.number().min(80).max(900).optional(),
    gap: z.number().min(0).max(400).optional(),
    step: z.number().min(0).max(3).optional(),
    items: z
      .array(
        z.object({
          title: z.string().min(1).max(40),
          sub: z.string().max(80).optional(),
          note: z.string().max(80).optional(),
          kicker: z.string().max(40).optional(),
          tag: z.string().max(20).optional(),
          icon: z.string().max(30).optional(),
          /** A big letter badge instead of an icon ("A", "B"). */
          letter: z.string().max(2).optional(),
          titleColor: colorSchema.optional(),
          color: colorSchema.optional(),
          bullets: z.array(z.string().max(60)).max(8).optional(),
          /** A sparkline along the bottom of the card, drawn just after it lands (values scale to their own range). */
          spark: z.array(z.number()).min(2).max(60).optional(),
          x: z.number().optional(),
          y: z.number().optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(12),
    highlight: z
      .object({ item: z.number().int().min(0), at: anchorSchema })
      .optional(),
    /**
     * Change state on a beat: every card's accent (or one `item`'s) blends to `color` (its
     * border, a tint, its icon, tag and title), e.g. a dashboard going red, then green.
     */
    tone: z
      .array(
        z.object({
          at: anchorSchema,
          color: colorSchema,
          item: z.number().int().min(0).optional(),
        }),
      )
      .max(24)
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("board"),
    w: z.number().min(400).max(1900).optional(),
    h: z.number().min(100).max(900).optional(),
    poolY: z.number().optional(),
    poolW: z.number().min(200).max(1900).optional(),
    /** Chips with no column fade away once sorting is done (default true). */
    fadeUnsorted: z.boolean().optional(),
    /** "card": cream story cards with an optional sub line, instead of pills. */
    chipStyle: z.enum(["pill", "card"]).optional(),
    chipW: z.number().min(80).max(800).optional(),
    chipGap: z.number().min(40).max(200).optional(),
    /** Light one column up and dim the others. */
    highlight: z
      .object({ col: z.number().int().min(0), at: anchorSchema })
      .optional(),
    columns: z
      .array(
        z.object({
          title: z.string().min(1).max(20),
          label: z.string().max(20).optional(),
          color: colorSchema.optional(),
          /** When the column appears; also when its chips move in, unless a chip has its own at. */
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(6),
    chips: z
      .array(
        z.object({
          text: z.string().min(1).max(30),
          sub: z.string().max(30).optional(),
          col: z.number().int().min(0).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
        }),
      )
      .max(40),
  }),
  z.object({
    ...base,
    type: z.literal("diagram"),
    style: z.enum(["blueprint", "dark"]).optional(),
    step: z.number().min(0).max(3).optional(),
    nodes: z
      .array(
        z.object({
          id: z.string().max(30).optional(),
          text: z.string().min(1).max(30),
          sub: z.string().max(60).optional(),
          icon: z.string().max(30).optional(),
          x: z.number(),
          y: z.number(),
          w: z.number().min(60).max(1800).optional(),
          h: z.number().min(30).max(400).optional(),
          color: colorSchema.optional(),
          mono: z.boolean().optional(),
          /** Big condensed type (Bebas) instead of mono. */
          display: z.boolean().optional(),
          size: z.number().min(10).max(120).optional(),
          at: anchorSchema.optional(),
          /** This box's padlock opens on this beat, whatever `locks.open` says. */
          open: anchorSchema.optional(),
          /** "cylinder": a database drawn as a cylinder filling w x h (default 160 x 170), its label inside. */
          shape: z.enum(["box", "cylinder"]).optional(),
          /** A spotlight falls on this box from above on this beat. */
          spot: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(40),
    /** A dashed frame drawn around every box, with a label on its bottom edge. */
    frame: z
      .object({
        label: z.string().max(40).optional(),
        at: anchorSchema.optional(),
        pad: z.number().min(0).max(200).optional(),
        /** An explicit rectangle (all four), e.g. to hold labels outside the boxes too. */
        x: z.number().optional(),
        y: z.number().optional(),
        w: z.number().min(50).max(1920).optional(),
        h: z.number().min(50).max(1080).optional(),
      })
      .optional(),
    /** Padlocks snap onto every box at `at`; from `open` they open one by one and the box fills with the gradient. */
    locks: z
      .object({
        at: anchorSchema.optional(),
        open: anchorSchema.optional(),
        step: z.number().min(0).max(2).optional(),
      })
      .optional(),
    links: z
      .array(
        z.object({
          from: z.string().min(1),
          to: z.string().min(1),
          at: anchorSchema.optional(),
          /** "side": an S-curve from the side of one box to the side of the other (a fan-in), instead of bottom-to-top. */
          route: z.enum(["auto", "side"]).optional(),
          /**
           * Packets: a dot travels from `from` to `to` on each beat (`back`: the reply, to -> from)
           * in `dur` seconds. `count` sends a train `gap` seconds apart; `stop` (0-1) halts the
           * dots part-way, where they queue up (requests stuck waiting).
           */
          packets: z
            .array(
              z.object({
                at: anchorSchema,
                color: colorSchema.optional(),
                back: z.boolean().optional(),
                dur: z.number().min(0.1).max(10).optional(),
                count: z.number().int().min(1).max(20).optional(),
                gap: z.number().min(0.02).max(3).optional(),
                stop: z.number().min(0).max(1).optional(),
                size: z.number().min(2).max(20).optional(),
              }),
            )
            .max(12)
            .optional(),
        }),
      )
      .max(60)
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("browser"),
    w: z.number().min(400).max(1800).optional(),
    h: z.number().min(300).max(1000).optional(),
    url: z.string().max(60).optional(),
    icon: z.string().max(30).optional(),
    color: colorSchema.optional(),
    title: z.string().max(40).optional(),
    text: z.string().max(80).optional(),
    input: z.string().max(40).optional(),
    button: z.string().max(30).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("list"),
    w: z.number().min(200).max(1800).optional(),
    gap: z.number().min(40).max(200).optional(),
    step: z.number().min(0).max(3).optional(),
    items: z
      .array(
        z.object({
          title: z.string().min(1).max(30),
          text: z.string().max(80).optional(),
          tag: z.string().max(24).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(10),
  }),
  /**
   * A meter: a `bar` (w, h), `ring` (r) or `dial` (r; `from`, `to` at its ends; `scale` "down"
   * runs green to red) that fills from `start` to `value` of `max` (default 100) by `until`,
   * moves again on `steps`, turns red past `limit`, and shows `marks` (a dial's first is a red
   * limit line). `prefix` and `unit` go before and after the number (unit default "%" when
   * max is 100).
   */
  z.object({
    ...base,
    type: z.literal("meter"),
    style: z.enum(["bar", "ring", "dial"]).optional(),
    value: z.number().min(0),
    max: z.number().positive().optional(),
    start: z.number().min(0).optional(),
    until: anchorSchema.optional(),
    steps: z
      .array(
        z.object({
          at: anchorSchema,
          value: z.number().min(0),
          dur: z.number().min(0.05).max(10).optional(),
        }),
      )
      .max(8)
      .optional(),
    limit: z.number().min(0).optional(),
    marks: z
      .array(
        z.object({
          value: z.number().min(0),
          label: z.string().max(14).optional(),
        }),
      )
      .max(6)
      .optional(),
    label: z.string().max(40).optional(),
    /** Before and after the number ("$", "%"). */
    prefix: z.string().max(4).optional(),
    unit: z.string().max(6).optional(),
    showValue: z.boolean().optional(),
    color: colorSchema.optional(),
    from: z.string().max(16).optional(),
    to: z.string().max(16).optional(),
    scale: z.enum(["up", "down"]).optional(),
    w: z.number().min(200).max(1800).optional(),
    h: z.number().min(10).max(200).optional(),
    r: z.number().min(60).max(600).optional(),
  }),
  /**
   * A device: a `phone` (default), `tablet`, `laptop`, `tv` or `watch` (`w` its screen width),
   * `theme` dark, warm or light. Its screen shows a `title` and `badge`, `rows` that arrive on
   * their beats (one can light up with `highlight`), or a big `icon` and `text`. `notify` drops
   * a notification in on its beat; `on` lights a dark screen.
   */
  z.object({
    ...base,
    type: z.literal("device"),
    kind: z.enum(["phone", "tablet", "laptop", "tv", "watch"]).optional(),
    w: z.number().min(120).max(1400).optional(),
    theme: z.enum(["dark", "warm", "light"]).optional(),
    label: short.optional(),
    labelColor: colorSchema.optional(),
    on: anchorSchema.optional(),
    screen: z
      .object({
        title: z.string().max(30).optional(),
        color: colorSchema.optional(),
        badge: z.union([z.string().max(4), z.number()]).optional(),
        rowGap: z.number().min(50).max(120).optional(),
        rows: z
          .array(
            z.object({
              text: z.string().min(1).max(24),
              color: colorSchema.optional(),
              count: z.union([z.string().max(4), z.number()]).optional(),
              at: anchorSchema.optional(),
            }),
          )
          .max(8)
          .optional(),
        highlight: z
          .object({
            item: z.number().int().min(0),
            at: anchorSchema,
            color: colorSchema.optional(),
          })
          .optional(),
        icon: z.string().max(30).optional(),
        text: z.string().max(40).optional(),
      })
      .optional(),
    notify: z
      .object({
        text: z.string().min(1).max(60),
        title: z.string().max(30).optional(),
        icon: z.string().max(30).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
  }),
  /**
   * A place: a `house` (spots window-left, window-right, window-low, door, back-door, roof),
   * `shop` (window, door, sign), `office` (roof, top, lobby, door) or `tower` (roof, top, door),
   * `w` wide (default 800). `lit` lights windows on beats ("all" or window indexes; `off` puts
   * them out). Each of `spots` shows a `badge` (lock, check, cross, alert, dot or a short text)
   * from `at`, and turns green with a tick on `check` or red with a cross on `cross`.
   */
  z.object({
    ...base,
    type: z.literal("place"),
    kind: z.enum(["house", "shop", "office", "tower"]).optional(),
    w: z.number().min(200).max(1400).optional(),
    color: colorSchema.optional(),
    lit: z
      .array(
        z.object({
          at: anchorSchema.optional(),
          windows: z
            .union([z.literal("all"), z.array(z.number().int().min(0)).max(40)])
            .optional(),
          color: colorSchema.optional(),
          off: z.boolean().optional(),
        }),
      )
      .max(8)
      .optional(),
    spots: z
      .array(
        z.object({
          spot: z.string().max(20),
          badge: z.string().max(6).optional(),
          label: z.string().max(20).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
          check: anchorSchema.optional(),
          cross: anchorSchema.optional(),
        }),
      )
      .max(8)
      .optional(),
  }),
  /**
   * A prop: any `icon` (`size`, default 160) in a soft ring (`ring: false` leaves it out) with a
   * `label`. Each of `states` changes its icon, colour, label or `badge` on its beat; `motion`
   * (float, spin, shake, pulse, bounce, swing) runs from `motionAt`.
   */
  z.object({
    ...base,
    type: z.literal("prop"),
    icon: z.string().min(1).max(30),
    size: z.number().min(40).max(600).optional(),
    color: colorSchema.optional(),
    label: z.string().max(30).optional(),
    ring: z.boolean().optional(),
    states: z
      .array(
        z.object({
          at: anchorSchema,
          icon: z.string().max(30).optional(),
          color: colorSchema.optional(),
          label: z.string().max(30).optional(),
          badge: z.union([z.string().max(6), z.number(), z.null()]).optional(),
        }),
      )
      .max(8)
      .optional(),
    motion: z
      .enum(["none", "float", "spin", "shake", "pulse", "bounce", "swing"])
      .optional(),
    motionAt: anchorSchema.optional(),
  }),
  /**
   * A messenger (the chat story pack, chat.js): an "imessage", "whatsapp" or "discord" chat,
   * light or `dark`, in a phone `frame` or filling its box ("full"; w x h, text `size`).
   * `messages` arrive on their beats; left out, every spoken line becomes a message from its
   * speaker (`who`). `me` is the side on the right (default: the first sender); the other side
   * types first (`typing: false` skips the dots). `from` is a cast id (name and colour from
   * the cast) or any name. `image` is a picture card. Read receipts show under the last sent
   * message (`receipts: false` hides them). A `twist` slams a card over the chat and shakes the
   * scene on its beat.
   */
  z.object({
    ...base,
    type: z.literal("messenger"),
    theme: z.enum(["imessage", "whatsapp", "discord"]).optional(),
    dark: z.boolean().optional(),
    frame: z.enum(["phone", "full"]).optional(),
    w: z.number().min(240).max(1920).optional(),
    h: z.number().min(300).max(1080).optional(),
    size: z.number().min(12).max(60).optional(),
    /** The chat's name in the header (default: the other speaker's name). */
    title: z.string().min(1).max(30).optional(),
    status: z.string().max(24).optional(),
    me: z.string().min(1).max(24).optional(),
    group: z.boolean().optional(),
    avatar: colorSchema.optional(),
    receipts: z.boolean().optional(),
    readAt: anchorSchema.optional(),
    messages: z
      .array(
        z.object({
          from: z.string().min(1).max(24),
          text: z.string().min(1).max(220).optional(),
          image: z
            .object({
              icon: z.string().max(30).optional(),
              label: z.string().max(30).optional(),
              color: colorSchema.optional(),
            })
            .optional(),
          at: anchorSchema.optional(),
          typing: z.boolean().optional(),
        }),
      )
      .max(40)
      .optional(),
    twist: z
      .object({
        at: anchorSchema,
        text: z.string().min(1).max(24).optional(),
        color: colorSchema.optional(),
      })
      .optional(),
  }),
  /**
   * A film overlay (the documentary pack, docu.js) over its w x h box (default the frame):
   * `tone` sepia (default), bw or none of what is under it, film `grain` (0 to 1), dust, a
   * scratch now and then (`scratches: false` stops them), a soft `flicker` and a `vignette`
   * (0 to 1). Put it after the picture it covers.
   */
  z.object({
    ...base,
    type: z.literal("archival"),
    w: z.number().min(100).max(1920).optional(),
    h: z.number().min(100).max(1280).optional(),
    tone: z.enum(["sepia", "bw", "none"]).optional(),
    grain: z.number().min(0).max(1).optional(),
    vignette: z.number().min(0).max(1).optional(),
    scratches: z.boolean().optional(),
    flicker: z.boolean().optional(),
    fps: z.number().int().min(4).max(30).optional(),
  }),
  /**
   * A date typed out letter by letter, then the `place` (and a `note`) under it (the
   * documentary pack): `style` "lower" (default, a lower third) or "card" (a museum label,
   * `tilt` degrees). `size` is the date's size; `rate` seconds a letter; `placeAt` when the
   * place shows (default: once the date is typed).
   */
  z.object({
    ...base,
    type: z.literal("dateline"),
    date: z.string().min(1).max(40),
    place: z.string().min(1).max(60).optional(),
    note: z.string().min(1).max(80).optional(),
    style: z.enum(["lower", "card"]).optional(),
    w: z.number().min(100).max(1800).optional(),
    size: z.number().min(12).max(120).optional(),
    color: colorSchema.optional(),
    tilt: z.number().min(-15).max(15).optional(),
    rate: z.number().min(0.01).max(0.5).optional(),
    placeAt: anchorSchema.optional(),
    /** A lower third sits on a soft dark shade so it reads on a picture (false: none). */
    shade: z.boolean().optional(),
  }),
  /**
   * A dotted map (the documentary pack) that flies from `from` (default the whole world) to
   * each of its `stops` in turn (lon, lat, `zoom` 1 to 200, default 6), drawing a dashed route
   * and dropping a pin with its `label` on arrival. A flight starts on its stop's `at` (never
   * before the one before lands) and takes `dur` seconds. `style` archive (default, sepia
   * paper) or night. w x h, label `size`.
   */
  z.object({
    ...base,
    type: z.literal("atlas"),
    w: z.number().min(100).max(1920).optional(),
    h: z.number().min(100).max(1280).optional(),
    style: z.enum(["archive", "night"]).optional(),
    size: z.number().min(10).max(80).optional(),
    route: z.boolean().optional(),
    from: z
      .object({
        lon: z.number().min(-180).max(180),
        lat: z.number().min(-80).max(80),
        zoom: z.number().min(1).max(200).optional(),
      })
      .optional(),
    stops: z
      .array(
        z.object({
          lon: z.number().min(-180).max(180),
          lat: z.number().min(-80).max(80),
          zoom: z.number().min(1).max(200).optional(),
          label: z.string().min(1).max(30).optional(),
          at: anchorSchema.optional(),
          dur: z.number().min(0.3).max(10).optional(),
        }),
      )
      .min(1)
      .max(8),
  }),
  /**
   * A timeline spine (the documentary pack): dated `events` appear on their beats and the
   * spine slides so the newest is in view; across a wide box, down a tall one (`direction`).
   * w x h, `size`, `color`.
   */
  z.object({
    ...base,
    type: z.literal("chronicle"),
    w: z.number().min(200).max(1920).optional(),
    h: z.number().min(150).max(1280).optional(),
    direction: z.enum(["across", "down"]).optional(),
    size: z.number().min(12).max(120).optional(),
    color: colorSchema.optional(),
    events: z
      .array(
        z.object({
          date: z.string().min(1).max(20),
          text: z.string().min(1).max(90),
          at: anchorSchema.optional(),
        }),
      )
      .min(2)
      .max(10),
  }),
  /**
   * A quote that surfaces slowly, word by word out of a blur (the calm pack, calm.js), with
   * its attribution (`by`) after and an optional `kicker` above. Without `text` it is the
   * scene's spoken lines, each word arriving as it is said; with `text` the words spread
   * evenly (`pace` seconds a word, or until `until`). With `h` it is centred in that height. `font` serif (default), sans or hand;
   * w, `size`, `align`, `color`, `accent` (kicker and attribution), `fade` seconds a word.
   */
  z.object({
    ...base,
    type: z.literal("verse"),
    text: z.string().min(1).max(280).optional(),
    /** A box height: the quote sits in its middle. */
    h: z.number().min(40).max(1280).optional(),
    by: z.string().min(1).max(60).optional(),
    kicker: z.string().min(1).max(40).optional(),
    font: z.enum(["serif", "sans", "hand"]).optional(),
    w: z.number().min(100).max(1800).optional(),
    size: z.number().min(16).max(200).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    color: colorSchema.optional(),
    accent: colorSchema.optional(),
    pace: z.number().min(0.05).max(5).optional(),
    until: anchorSchema.optional(),
    fade: z.number().min(0.2).max(6).optional(),
  }),
  /**
   * A breathing guide (the calm pack): a soft circle (radius `r`) that grows while you
   * breathe in (`inhale` seconds, default 4), rests (`hold`, default 0), shrinks while you
   * breathe out (`exhale`, default 6) and waits (`rest`), with the words under it
   * (`inText`, `holdText`, `outText`). `cycles` stops it after that many breaths.
   */
  z.object({
    ...base,
    type: z.literal("breathe"),
    r: z.number().min(40).max(500).optional(),
    color: colorSchema.optional(),
    inhale: z.number().min(1).max(20).optional(),
    hold: z.number().min(0).max(20).optional(),
    exhale: z.number().min(1).max(20).optional(),
    rest: z.number().min(0).max(20).optional(),
    cycles: z.number().int().min(1).max(200).optional(),
    inText: z.string().min(1).max(24).optional(),
    holdText: z.string().min(1).max(24).optional(),
    outText: z.string().min(1).max(24).optional(),
  }),
  /**
   * Marker drawings (the whiteboard pack, sketch.js) that appear stroke by stroke, one item
   * after another: handwritten `text`, an `icon` traced stroke by stroke, an `arrow` (to
   * `to`), a `circle` or a rough `box` (w x h) around something, an `underline` (w wide), a
   * `check` or a `cross`. Each item's x, y is its centre in the element's w x h box; it starts
   * on its `at` (never before the one before it ends) and takes `dur` seconds. A hand with
   * a marker follows the tip (`hand: false` leaves it out). Marker `color`s: black, blue,
   * red, green, orange, purple (or any colour); `stroke` is the line width.
   */
  z.object({
    ...base,
    type: z.literal("sketch"),
    w: z.number().min(100).max(1920).optional(),
    h: z.number().min(100).max(1280).optional(),
    color: markerSchema.optional(),
    size: z.number().min(16).max(200).optional(),
    stroke: z.number().min(1).max(30).optional(),
    hand: z.boolean().optional(),
    handSize: z.number().min(0.2).max(2).optional(),
    items: z
      .array(
        z.object({
          draw: z.enum([
            "text",
            "icon",
            "arrow",
            "circle",
            "underline",
            "box",
            "check",
            "cross",
          ]),
          x: z.number().min(-400).max(2320),
          y: z.number().min(-400).max(1680),
          w: z.number().min(10).max(1920).optional(),
          h: z.number().min(10).max(1280).optional(),
          text: z.string().min(1).max(60).optional(),
          icon: z.string().min(1).max(40).optional(),
          to: z.tuple([z.number(), z.number()]).optional(),
          /** An arrow's curve (0 straight, default 0.12; negative bends the other way). */
          bend: z.number().min(-1).max(1).optional(),
          color: markerSchema.optional(),
          size: z.number().min(16).max(400).optional(),
          weight: z.number().min(1).max(30).optional(),
          at: anchorSchema.optional(),
          dur: z.number().min(0.1).max(10).optional(),
        }),
      )
      .min(1)
      .max(40),
  }),
  /**
   * A forum post (the story pack, story.js): `community`, `author`, `ago`, `votes`, `title`
   * and a body that lights up word by word as it is read (left out, the body is the scene's
   * spoken lines; `highlight: false` turns the marking off) and scrolls when long. `comments`
   * slide in over its lower part on their beats (default: during the last line). `source`
   * and `credit` show in its footer. `theme` light (default) or dark; w x h, text `size`.
   */
  z.object({
    ...base,
    type: z.literal("post"),
    w: z.number().min(240).max(1920).optional(),
    h: z.number().min(200).max(1080).optional(),
    size: z.number().min(12).max(60).optional(),
    theme: z.enum(["light", "dark"]).optional(),
    color: colorSchema.optional(),
    community: z.string().min(1).max(32).optional(),
    author: z.string().max(32).optional(),
    ago: z.string().max(10).optional(),
    votes: z.number().int().min(0).optional(),
    commentCount: z.number().int().min(0).optional(),
    title: z.string().min(1).max(160).optional(),
    titleSize: z.number().min(0.6).max(2.5).optional(),
    body: z.string().min(1).max(3000).optional(),
    highlight: z.boolean().optional(),
    comments: z
      .array(
        z.object({
          author: z.string().max(32).optional(),
          text: z.string().min(1).max(200),
          votes: z.number().int().min(0).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .max(4)
      .optional(),
    source: z.string().max(80).optional(),
    credit: z.string().max(60).optional(),
  }),
  /**
   * A quiz (the quiz pack, quiz.js): a `question`, 2 to 4 `options` one after another, a
   * countdown ring and the reveal (the `answer` turns green with a tick; would-you-rather
   * fills each option to its `share`). `variant`: choice, wyr, emoji (guess the `emoji`), tf
   * (True / False). `hard` adds an "only 1% get this" banner, `score` a running score.
   * w, text `size`, `columns` (1 or 2), accent `color`.
   */
  z.object({
    ...base,
    type: z.literal("quiz"),
    w: z.number().min(240).max(1920).optional(),
    /** Available height above the caption band and optional comment prompt. */
    h: z.number().min(100).max(1280).optional(),
    size: z.number().min(12).max(80).optional(),
    color: colorSchema.optional(),
    columns: z.union([z.literal(1), z.literal(2)]).optional(),
    variant: z.enum(["choice", "wyr", "emoji", "tf"]).optional(),
    question: z.string().min(1).max(140).optional(),
    /** emoji: the emoji to guess, shown large. */
    emoji: z.string().min(1).max(24).optional(),
    /** 2 to 4 (true/false fills in True and False); `share` is a would-you-rather percentage. */
    options: z
      .array(
        z.object({
          text: z.string().min(1).max(60),
          emoji: z.string().max(8).optional(),
          share: z.number().min(0).max(100).optional(),
        }),
      )
      .min(2)
      .max(4)
      .optional(),
    /** The right option (0-based); left out for would-you-rather. */
    answer: z.number().int().min(0).max(3).optional(),
    /** The countdown's length (default 5 s); it starts once the options are in. */
    seconds: z.number().min(1).max(30).optional(),
    countdownAt: anchorSchema.optional(),
    revealAt: anchorSchema.optional(),
    countdown: z.boolean().optional(),
    hard: z.boolean().optional(),
    kicker: z.string().max(30).optional(),
    /** A running score: n of `of` after this question (`right: false`: no point here). */
    score: z
      .object({
        n: z.number().int().min(0).max(99),
        of: z.number().int().min(1).max(99),
        right: z.boolean().optional(),
      })
      .optional(),
  }),
  /**
   * One item of a top-N countdown (the top-N pack, topn.js): place `n` of `of`, its badge
   * slams in, `title` rises, `text` follows (on `textAt`, default the scene's second line),
   * an `icon` floats beside it, and a ladder shows every place, those in `past` ticked with
   * their names. Number one (or `final`) is gold with rays and confetti. w x h, `size`.
   */
  z.object({
    ...base,
    type: z.literal("rank"),
    w: z.number().min(240).max(1920).optional(),
    h: z.number().min(200).max(1080).optional(),
    size: z.number().min(12).max(120).optional(),
    color: colorSchema.optional(),
    /** This item's place, counting down from `of` (number 1 is the big final). */
    n: z.number().int().min(1).max(20),
    of: z.number().int().min(2).max(20),
    title: z.string().min(1).max(40),
    text: z.string().max(120).optional(),
    icon: z.string().max(30).optional(),
    /** The names of the places already counted down, from `of` up (they show on the ladder). */
    past: z.array(z.string().min(1).max(30)).max(19).optional(),
    ladder: z.boolean().optional(),
    final: z.boolean().optional(),
    titleAt: anchorSchema.optional(),
    textAt: anchorSchema.optional(),
  }),
  /**
   * A data race (the race pack, race.js): `rows` (entity, period, value) or `csv` play over
   * the scene, the periods passing until `until`; bars overtake each other with value labels,
   * flags or icons, a period counter and `commentary` per period. `style: "map"` fills the
   * land around each entity's point (`lon`, `lat` in `entities`) in its colour by value,
   * beside a leaderboard (`reach`: how far in degrees). w x h, `size`.
   */
  z
    .object({
      ...base,
      type: z.literal("race"),
      w: z.number().min(300).max(1920).optional(),
      h: z.number().min(200).max(1080).optional(),
      size: z.number().min(12).max(60).optional(),
      nameWidth: z.number().min(0.08).max(0.4).optional(),
      reach: z.number().min(3).max(40).optional(),
      /** The data: rows of entity, period, value (or the same as `csv` with that header). */
      rows: z
        .array(
          z.object({
            entity: z.string().min(1).max(40),
            period: z.union([z.string().min(1).max(20), z.number()]),
            value: z.number(),
          }),
        )
        .max(800)
        .optional(),
      csv: z.string().min(1).max(40000).optional(),
      /** Colour, icon, flag (an emoji) and, for the map, the point (lon, lat) per entity. */
      entities: z
        .array(
          z.object({
            name: z.string().min(1).max(40),
            color: colorSchema.optional(),
            icon: z.string().max(30).optional(),
            flag: z.string().max(8).optional(),
            lon: z.number().min(-180).max(180).optional(),
            lat: z.number().min(-60).max(75).optional(),
          }),
        )
        .max(40)
        .optional(),
      /** A line of commentary from a period on. */
      commentary: z
        .array(
          z.object({
            period: z.union([z.string().min(1).max(20), z.number()]),
            text: z.string().min(1).max(80),
          }),
        )
        .max(30)
        .optional(),
      style: z.enum(["bars", "map"]).optional(),
      /** How many bars (or leaderboard rows on the map) show (default 8). */
      top: z.number().int().min(3).max(15).optional(),
      /** When the last period is reached (default: the end of the scene's last line). */
      until: anchorSchema.optional(),
      prefix: z.string().max(4).optional(),
      suffix: z.string().max(8).optional(),
      decimals: z.number().int().min(0).max(3).optional(),
    })
    .refine((e) => (e.rows?.length ?? 0) > 0 || !!e.csv, {
      message: "A race needs rows or csv",
    }),
  z.object({
    ...base,
    type: z.literal("media"),
    editorialInset: z.boolean().optional(),
    /**
     * An image (.jpg, .png, .webp, .gif) or a short clip (.mp4, .webm), relative to the
     * episode file (the studio keeps uploads in the episode's media/ folder). Copied into
     * the project when it is built; a clip plays muted under the voice.
     */
    src: mediaSrc,
    /** The box (frame pixels; x, y its top-left). */
    w: z.number().min(60).max(1920).optional(),
    h: z.number().min(60).max(1080).optional(),
    /** "cover" fills the box and crops (default); "contain" shows all of it. */
    fit: z.enum(["cover", "contain"]).optional(),
    /** The box's frame: rounded corners (default), none, a browser window, a phone. */
    frame: z.enum(["rounded", "none", "browser", "phone"]).optional(),
    /** Ken Burns over the time it shows: zoom in or out, or pan (default: a slow zoom in on an image, none on a clip). */
    move: z
      .enum([
        "none",
        "zoom-in",
        "zoom-out",
        "pan-left",
        "pan-right",
        "pan-up",
        "pan-down",
      ])
      .optional(),
    /** How far the move goes (0.02–0.4 of the size, default 0.12). */
    amount: z.number().min(0.02).max(0.4).optional(),
    /** Where a zoom aims, 0–1 across and down the picture (default the middle). */
    focus: z
      .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
      .optional(),
    /** A line under the picture. */
    caption: z.string().min(1).max(80).optional(),
    /** A clip: where in it to start, in seconds (default 0). */
    start: z.number().min(0).max(3600).optional(),
    trimEnd: z.number().min(0).max(3600).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("logo"),
    size: z.number().min(16).max(600).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("gauge"),
    /** 0 to 100: where the needle lands. */
    value: z.number().min(0).max(100),
    r: z.number().min(60).max(600).optional(),
    from: z.string().max(16).optional(),
    to: z.string().max(16).optional(),
    showValue: z.boolean().optional(),
    until: anchorSchema.optional(),
    /** Where the needle starts, 0 to 100 (default 0): a value that falls when below `value`. */
    start: z.number().min(0).max(100).optional(),
    /** "risk": the arc runs green to red (low is good), instead of red to green. */
    scale: z.enum(["proof", "risk"]).optional(),
    /** A red limit line across the arc at this value (0 to 100), with an optional label beside it. */
    mark: z
      .object({
        value: z.number().min(0).max(100),
        label: z.string().max(12).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
    /** A caption under the dial ("REPORTS"), in the series' display type. */
    label: z.string().max(24).optional(),
    labelSize: z.number().min(16).max(80).optional(),
    /** Labels around the arc, each at its value (0 to 100), e.g. "1%" at 50. */
    ticks: z
      .array(
        z.object({
          value: z.number().min(0).max(100),
          label: z.string().max(8),
        }),
      )
      .max(8)
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("people"),
    count: z.number().int().min(1).max(60).optional(),
    cols: z.number().int().min(1).max(20).optional(),
    size: z.number().min(30).max(300).optional(),
    gap: z.number().min(0).max(200).optional(),
    mood: z.enum(["smile", "neutral", "sad"]).optional(),
    /** Moods repeated across the grid, e.g. ["smile", "neutral", "neutral"]. */
    moods: z
      .array(z.enum(["smile", "neutral", "sad"]))
      .max(60)
      .optional(),
    seed: z.number().int().optional(),
    step: z.number().min(0).max(2).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("notes"),
    step: z.number().min(0).max(3).optional(),
    items: z
      .array(
        z.object({
          text: z.string().min(1).max(30),
          x: z.number(),
          y: z.number(),
          color: colorSchema.optional(),
          rotate: z.number().min(-45).max(45).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(30),
  }),
  z.object({
    ...base,
    type: z.literal("line-chart"),
    values: z.array(z.number()).min(2).max(200),
    labels: z.array(z.string().max(16)).max(12).optional(),
    title: short.optional(),
    titleColor: colorSchema.optional(),
    color: colorSchema.optional(),
    w: z.number().min(100).max(1800).optional(),
    h: z.number().min(50).max(900).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    area: z.boolean().optional(),
    /** When the line reaches its last point. */
    until: anchorSchema.optional(),
  }),
  z.object({
    ...base,
    type: z.literal("dots"),
    count: z.number().int().min(1).max(2000).optional(),
    cols: z.number().int().min(1).max(100).optional(),
    size: z.number().min(2).max(60).optional(),
    gap: z.number().min(0).max(40).optional(),
    color: colorSchema.optional(),
    /** The share of dots lit at the end, 0 to 1. */
    fill: z.number().min(0).max(1).optional(),
    until: anchorSchema.optional(),
    /** Lit dots switch off one by one (in a fixed shuffled order, `seed`) from this beat, over `offDur` seconds (default 2). */
    off: anchorSchema.optional(),
    offDur: z.number().min(0.1).max(20).optional(),
    seed: z.number().int().optional(),
    /** A waffle chart: lit dots take each share's colour in turn, e.g. [{ share: 0.73, color: "#3a4256" }, { share: 0.27, color: "alarm" }]. */
    colors: z
      .array(z.object({ share: z.number().min(0).max(1), color: colorSchema }))
      .min(1)
      .max(6)
      .optional(),
    /** Scatter the colours over the grid (seeded) instead of filling them in runs: memory in use and garbage. */
    scatter: z.boolean().optional(),
  }),
  z.object({
    ...base,
    type: z.literal("timeline"),
    w: z.number().min(100).max(1800).optional(),
    color: colorSchema.optional(),
    stops: z
      .array(
        z.object({
          label: z.string().min(1).max(20),
          /** Where on the axis, 0 to 1 (default: evenly spaced). */
          pos: z.number().min(0).max(1).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(2)
      .max(10),
  }),
  z.object({
    ...base,
    type: z.literal("receipt"),
    w: z.number().min(200).max(1000).optional(),
    kicker: z.string().max(40).optional(),
    title: z.string().max(30).optional(),
    items: z
      .array(z.object({ label: z.string().max(30), value: z.string().max(16) }))
      .max(30)
      .optional(),
    /** The lines scroll upwards on a loop in a window `h` tall (default 560) at `speed` px a second (default 90): a bill too long to read. */
    scroll: z
      .union([
        z.literal(true),
        z.object({
          h: z.number().min(100).max(900).optional(),
          speed: z.number().min(0).max(600).optional(),
        }),
      ])
      .optional(),
    /** A magnifier glides over the scrolling lines (true: just after it appears, or from `at`). */
    lens: z
      .union([z.literal(true), z.object({ at: anchorSchema.optional() })])
      .optional(),
    total: z
      .object({
        label: z.string().max(20),
        value: z.string().max(16),
        color: colorSchema.optional(),
      })
      .optional(),
    printDur: z.number().min(0.1).max(6).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("ticket"),
    w: z.number().min(300).max(1800).optional(),
    h: z.number().min(100).max(1000).optional(),
    gap: z.number().min(40).max(160).optional(),
    tag: z.string().max(30).optional(),
    lines: z
      .array(
        z.object({
          /** Printed grey before the typed text ("As a"). */
          pre: z.string().max(30).optional(),
          text: z.string().max(60),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(8),
  }),
  z.object({
    ...base,
    type: z.literal("checklist"),
    title: short.optional(),
    color: colorSchema.optional(),
    w: z.number().min(200).max(1800).optional(),
    step: z.number().min(0).max(3).optional(),
    items: z
      .array(
        z.object({
          text: z.string().min(1).max(60),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(8),
  }),
  z.object({
    ...base,
    type: z.literal("badge"),
    /** "sans" for plain bold text instead of the mono label look. */
    font: z.enum(["mono", "sans"]).optional(),
    text: z.string().min(1).max(60),
    /** "ring": an outline circle (size x 4 across), e.g. an alert ring; see `expand`. */
    style: z.enum(["pill", "circle", "cta", "ring"]).optional(),
    color: colorSchema.optional(),
    size: z.number().min(10).max(80).optional(),
    icon: z.string().max(30).optional(),
    dot: z.boolean().optional(),
    /**
     * A ring grows from its centre to `to` times its size (default 3) and fades over `dur`
     * seconds (default 1.2) from its entrance; `every` repeats it until `until`, so rings ripple out.
     */
    expand: z
      .object({
        to: z.number().min(1).max(12).optional(),
        dur: z.number().min(0.1).max(8).optional(),
        every: z.number().min(0.1).max(10).optional(),
        until: anchorSchema.optional(),
      })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("notification"),
    /** Width of the notification, including its icon and padding. */
    w: z.number().min(300).max(1800).optional(),
    app: z.string().max(30).optional(),
    title: z.string().min(1).max(60),
    body: z.string().max(80).optional(),
    when: z.string().max(12).optional(),
    icon: z
      .enum(["glimpse", "store", "sms", "bank", "alert", "cloud"])
      .optional(),
    tone: z.string().max(20).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("app-phone"),
    /** The series app's screens: a wireframe, the hi-fi design, the live feed, reels or the store page. */
    screen: z.enum(["wire", "hifi", "feed", "reels", "store"]).optional(),
    scale: z.number().min(0.3).max(3).optional(),
    seed: z.number().int().optional(),
    likes: z.string().max(12).optional(),
    live: z.boolean().optional(),
    glitch: z.boolean().optional(),
    button: z.enum(["big", "small"]).optional(),
    /** A stalled download over the screen: it dims, a spinner turns and `text` ("40 MB") shows, from `at` until `until`. */
    stall: z
      .object({
        at: anchorSchema,
        until: anchorSchema.optional(),
        text: z.string().max(16).optional(),
        label: z.string().max(24).optional(),
      })
      .optional(),
    /** An orange call-to-action button ("Get started") at the foot of the screen, from `at`. */
    cta: z
      .object({ text: z.string().min(1).max(24), at: anchorSchema.optional() })
      .optional(),
    /**
     * A singer on a lit stage over the screen (a silhouette with a mic, never a real person): a
     * `handle` and `followers`, side counts, a `caption` bar from `captionAt` and a share count
     * that runs up to `shares.to` between `shares.at` and `shares.until`.
     */
    singer: z
      .object({
        handle: z.string().max(24).optional(),
        followers: z.string().max(24).optional(),
        caption: z.string().max(60).optional(),
        captionAt: anchorSchema.optional(),
        shares: z
          .object({
            to: z.number().min(1),
            at: anchorSchema.optional(),
            until: anchorSchema.optional(),
          })
          .optional(),
      })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("iceberg"),
    w: z.number().min(200).max(1920).optional(),
    /** Up to five layer labels, top to bottom. */
    labels: z.array(z.string().min(1).max(30)).max(5).optional(),
    reveal: z.array(anchorSchema).max(5).optional(),
    /** Draw a clear water line across the berg (at its waterline) with a cool wash below it. */
    water: z.boolean().optional(),
    /** A glowing armour plate bolted under the berg's keel (a shield in the middle), from this beat. */
    armour: z
      .object({ at: anchorSchema, color: colorSchema.optional() })
      .optional(),
    /**
     * A twin (a second region): from `at` a green band bolts on below the keel, a tether draws
     * out and a ghost of the berg surfaces beside it, with an optional mono `label` under it.
     */
    twin: z
      .object({
        at: anchorSchema,
        color: colorSchema.optional(),
        label: z.string().max(40).optional(),
        /** Where the ghost berg sits, as a share of the berg's width from its left (default 0.92). */
        x: z.number().min(0.5).max(2).optional(),
      })
      .optional(),
    /** An eye band (watching): a cyan band with an eye bolts across the upper berg from `at`. */
    eye: z
      .object({ at: anchorSchema, color: colorSchema.optional() })
      .optional(),
    /**
     * A meter: from `at` a gold orbit draws round the middle layer, a small gauge shows `value`
     * (its needle at `needle`, 0-1; `gauge: false` hides it), and `tags` down the right edge show
     * "$" and flip to their text on their beats.
     */
    meter: z
      .object({
        at: anchorSchema,
        color: colorSchema.optional(),
        value: z.string().max(12).optional(),
        needle: z.number().min(0).max(1).optional(),
        gauge: z.boolean().optional(),
        tags: z
          .array(
            z.object({
              text: z.string().min(1).max(8),
              at: anchorSchema.optional(),
            }),
          )
          .max(10)
          .optional(),
      })
      .optional(),
    /** A vault at the core, from `at` (it takes the meter gauge's place); `close` swings its door shut, `ring` adds cipher characters. */
    core: z
      .object({
        at: anchorSchema,
        close: anchorSchema.optional(),
        ring: z.boolean().optional(),
      })
      .optional(),
    /** A passport: a lower orbit draws round the berg, stamps land along it one by one and a Glimpse passport booklet sits at its left end, from `at`. */
    passport: z
      .object({ at: anchorSchema, color: colorSchema.optional() })
      .optional(),
    /**
     * A glass lens: a prism ring (violet, cyan, pink) draws round the peak from `at` and locks with a
     * pulse; `signals` (icon names) orbit it, `label` ("FEED") tags the ring and `caption` runs
     * above it ("SIGNALS · RANKING · AUCTION"). The captions stand in one column right of the signal
     * orbit (caption, the watchtower plate, FEED, the fine-print tag), so none overlaps the ring or
     * the icons; `labelPos` and `captionPos` ([x, y], top-left, in the berg's 1600-wide units) move one.
     */
    lens: z
      .object({
        at: anchorSchema,
        label: z.string().max(16).optional(),
        caption: z.string().max(60).optional(),
        signals: z.array(z.string().min(1).max(30)).max(8).optional(),
        labelPos: z.tuple([z.number(), z.number()]).optional(),
        captionPos: z.tuple([z.number(), z.number()]).optional(),
      })
      .optional(),
    /**
     * The fine print: from `at` a parchment band unrolls round the tip, a red wax seal stamps its
     * middle and a `tag` plate ("GLIMPSE ✓") rides beside it (with a lens it joins the lens' caption
     * column; `tagPos` [x, y] places it, in the berg's 1600-wide units).
     */
    print: z
      .object({
        at: anchorSchema,
        tag: z.string().max(20).optional(),
        tagPos: z.tuple([z.number(), z.number()]).optional(),
      })
      .optional(),
    /**
     * The halo: from `at` a small glowing AI core lights at the berg's heart and a ring of guard
     * rails (posts, a back and a front rail) draws round it and locks green with a ripple.
     */
    halo: z
      .object({ at: anchorSchema, color: colorSchema.optional() })
      .optional(),
    /**
     * The watchtower: from `at` a small lit lifeguard tower rises on the left of the crest, its lamp
     * lights and a beam sweeps the water. An optional `label` plate ("AI FILTERS · HUMAN REVIEW · ...",
     * split in two lines at the middle " · ") shows right of the crest (with a lens it joins the lens' caption column; `labelPos`
     * [x, y] places it, in the berg's 1600-wide units).
     */
    watchtower: z
      .object({
        at: anchorSchema,
        color: colorSchema.optional(),
        label: z.string().max(80).optional(),
        labelPos: z.tuple([z.number(), z.number()]).optional(),
      })
      .optional(),
    /**
     * The circuit breaker: a steel panel with hazard stripes, four small breakers and a big main
     * switch bolts onto the left flank at `at`; `flip` throws the main switch from OFF to ON (green
     * shock ring), `lights` (up to four beats) light the small breakers, `off` pulls it down again
     * (red).
     */
    breaker: z
      .object({
        at: anchorSchema,
        flip: anchorSchema.optional(),
        off: anchorSchema.optional(),
        lights: z.array(anchorSchema).max(4).optional(),
        label: z.string().max(20).optional(),
      })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("skyline"),
    seed: z.number().int().optional(),
  }),
  /** A framed photo of the series' procedural landscape (sun or moon over mountains). */
  z.object({
    ...base,
    type: z.literal("photo"),
    /** Outer size in pixels (h defaults to w). */
    w: z.number().min(30).max(1400).optional(),
    h: z.number().min(30).max(1000).optional(),
    /** Palette 0-5: 0 dusk orange, 1 ocean, 2 rose, 3 forest, 4 sunset, 5 violet night (default). */
    seed: z.number().int().min(0).max(50).optional(),
    /** "polaroid" (cream border, default), "none", "post" (a feed post with a name and a heart), "video" or "magazine" (a printed page). */
    frame: z.enum(["polaroid", "none", "post", "video", "magazine"]).optional(),
    /** The name on a "post" frame. */
    user: z.string().max(24).optional(),
    /** A "magazine" frame's masthead and the date beside it. */
    title: z.string().max(20).optional(),
    kicker: z.string().max(20).optional(),
    /** A mono label above the photo. */
    label: z.string().max(40).optional(),
    labelColor: colorSchema.optional(),
    /** A size tag below the photo ("12.0 MB"), shown from tagAt. */
    tag: z.string().max(24).optional(),
    tagColor: colorSchema.optional(),
    tagAt: anchorSchema.optional(),
    /** The photo starts blurred and sharpens on this beat (a blur-up preview). */
    blur: anchorSchema.optional(),
    /** The photo arrives chunk by chunk, left to right: full by this beat, or levels [{ at, to: 0-1 }]. */
    fill: z
      .union([
        anchorSchema,
        z
          .array(z.object({ at: anchorSchema, to: z.number().min(0).max(1) }))
          .min(1)
          .max(6),
      ])
      .optional(),
    chunks: z.number().int().min(2).max(24).optional(),
    /** A pixel grid over the image (a heavy original). */
    grid: z.boolean().optional(),
    /** A play button and a progress bar (a video). */
    play: z.boolean().optional(),
    /** A coloured glow around the frame. */
    glow: colorSchema.optional(),
    /** "wedding": guests either side of a couple under a flowered arch, instead of the landscape. */
    subject: z.enum(["landscape", "wedding"]).optional(),
    /** A wedding guest (0-4, left to right) marked with a red hat and outline, from `highlightAt`. */
    highlight: z.number().int().min(0).max(4).optional(),
    highlightAt: anchorSchema.optional(),
  }),
  /** A dotted world map with pins, arcs carrying packets between them, and a wave of lit nodes. */
  z.object({
    ...base,
    type: z.literal("world-map"),
    w: z.number().min(300).max(1900).optional(),
    h: z.number().min(150).max(1000).optional(),
    /** The land dots' colour and spacing in pixels. */
    color: colorSchema.optional(),
    dot: z.number().min(6).max(40).optional(),
    pins: z
      .array(
        z.object({
          lon: z.number().min(-180).max(180),
          lat: z.number().min(-60).max(75),
          kind: z.enum(["datacenter", "warehouse", "person", "dot"]).optional(),
          label: z.string().max(30).optional(),
          labelColor: colorSchema.optional(),
          /** The label's offset from the pin, in pixels (default above; below a data centre). */
          labelDx: z.number().optional(),
          labelDy: z.number().optional(),
          /** One or two letters on a warehouse's sign instead of its lines. */
          sign: z.string().max(2).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
          out: anchorSchema.optional(),
        }),
      )
      .max(16)
      .default([]),
    arcs: z
      .array(
        z.object({
          /** Pin indexes. */
          from: z.number().int().min(0),
          to: z.number().int().min(0),
          /** "far": a dashed arc (default); "near": a short solid glowing line. */
          style: z.enum(["far", "near"]).optional(),
          lift: z.number().min(0).max(600).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
          out: anchorSchema.optional(),
        }),
      )
      .max(16)
      .optional(),
    /** From this beat, a share of the land lights up in a wave from the first pin. */
    lights: anchorSchema.optional(),
  }),
  /**
   * A shopfront on a street: a fascia sign, an awning, a window and a door with a
   * hanging sign. "dim" is a dark neighbouring shop.
   */
  z.object({
    ...base,
    type: z.literal("shopfront"),
    w: z.number().min(300).max(1400).optional(),
    h: z.number().min(240).max(900).optional(),
    style: z.enum(["lit", "dim"]).optional(),
    /** The name on the fascia, and a small mono line after it. */
    name: z.string().max(30).optional(),
    sub: z.string().max(30).optional(),
    /** The fascia and outline colour of a "dim" shop. */
    color: colorSchema.optional(),
    /** One or two letters tucked on the fascia's right (a hidden letter). */
    letter: z.string().max(2).optional(),
    /** A ribbon above the shop ("GRAND OPENING"). */
    banner: z.string().max(30).optional(),
    /** "gradient" (default), "stripes" (pink and white) or "none". */
    awning: z.enum(["gradient", "stripes", "none"]).optional(),
    /** "photos": app screenshots in one big window (default); "panes": two paned windows, door in the middle. */
    window: z.enum(["photos", "panes"]).optional(),
    /** The window's warm light comes on here (default: lit from the start). */
    light: anchorSchema.optional(),
    /** The sign on the door ("CLOSED"); from `open` the door swings open and it reads `openText` ("OPEN"). */
    door: z.string().max(12).optional(),
    openText: z.string().max(12).optional(),
    open: anchorSchema.optional(),
  }),
  /** A crack: a jagged hairline from (x, y) along `angle`, with side cracks, drawn on a beat. Seeded. */
  z.object({
    ...base,
    type: z.literal("crack"),
    /** Length in pixels (default 900) and direction in degrees (0 = right, 90 = down). */
    length: z.number().min(40).max(3000).optional(),
    angle: z.number().min(-360).max(360).optional(),
    color: colorSchema.optional(),
    /** When it shoots out (default: its entrance) and how long that takes (default 0.16 s). */
    at: anchorSchema.optional(),
    dur: z.number().min(0.02).max(5).optional(),
    /** Side cracks (default 3), jaggedness in pixels (default 40), line width (default 3). */
    branches: z.number().int().min(0).max(8).optional(),
    jag: z.number().min(0).max(200).optional(),
    width: z.number().min(0.5).max(12).optional(),
    /** Another seed draws another crack. */
    seed: z.number().int().optional(),
  }),
  /** A labelled switch that slides on or off on beats (a settings row, or a row on a card). */
  z.object({
    ...base,
    type: z.literal("toggle"),
    label: z.string().min(1).max(40),
    sub: z.string().max(40).optional(),
    /** Its state before the first flip (default off). */
    on: z.boolean().optional(),
    /** Each beat flips the switch. */
    flips: z.array(anchorSchema).max(8).optional(),
    /** The track's colour when on (default money green). */
    color: colorSchema.optional(),
    /** "row" (switch, then label; default) or "card" (label left, switch right, on a panel `w` wide). */
    style: z.enum(["row", "card"]).optional(),
    w: z.number().min(200).max(1600).optional(),
    /** Strike the label through while the switch is off. */
    strike: z.boolean().optional(),
    /** The label's size in pixels (default 32); the switch scales with it. */
    size: z.number().min(14).max(80).optional(),
  }),
  /**
   * A heart-monitor trace sweeping left to right: beats at `bpm` (default 72, rising to `bpmTo`
   * by the element's end), big `spikes` on beats, and a flatline from `flat`.
   */
  z.object({
    ...base,
    type: z.literal("ekg"),
    w: z.number().min(200).max(1920).optional(),
    h: z.number().min(60).max(800).optional(),
    color: colorSchema.optional(),
    bpm: z.number().min(0).max(300).optional(),
    bpmTo: z.number().min(0).max(300).optional(),
    /** Seconds the trace takes to cross the width (default 3). */
    sweep: z.number().min(0.5).max(20).optional(),
    spikes: z.array(anchorSchema).max(16).optional(),
    spikeSize: z.number().min(0.5).max(3).optional(),
    flat: anchorSchema.optional(),
    /** A faint monitor grid behind the trace. */
    grid: z.boolean().optional(),
    width: z.number().min(1).max(12).optional(),
  }),
  /**
   * A rotating dotted globe (2r + 80 px square): land as dots, and regions (a glowing cluster with
   * a label) that appear on `at` and go dark on `dark`; staggered beats make a wave.
   */
  z.object({
    ...base,
    type: z.literal("globe"),
    r: z.number().min(80).max(500).optional(),
    color: colorSchema.optional(),
    /** Degrees a second it turns (default 8), its tilt toward you (default 18) and the longitude facing you at its entrance. */
    spin: z.number().min(-90).max(90).optional(),
    tilt: z.number().min(-60).max(60).optional(),
    lon: z.number().min(-360).max(360).optional(),
    /** Degrees between land dots (default 3.4). */
    dot: z.number().min(2).max(10).optional(),
    seed: z.number().int().optional(),
    regions: z
      .array(
        z.object({
          lon: z.number().min(-180).max(180),
          lat: z.number().min(-80).max(80),
          label: z.string().max(30).optional(),
          /** The label once dark ("REGION 2 · DARK"). */
          darkLabel: z.string().max(30).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
          dark: anchorSchema.optional(),
          /** The series app's tile sits in this region (true: just after it appears, or on a beat); it blinks out when the region goes dark. */
          app: z.union([z.boolean(), anchorSchema]).optional(),
        }),
      )
      .max(12)
      .default([]),
    /** Dashed arcs between neighbouring regions. */
    arcs: z.boolean().optional(),
  }),
  /**
   * A run of pipe with flanges (x, y is the top-left of the horizontal run). Fits a burst pipe
   * (elbow, valve, burst, puddle) and a leak meter (drip, flow, plug and its pill).
   */
  z.object({
    ...base,
    type: z.literal("pipe"),
    /** Length of the run (default 1500) and its thickness (default 56). */
    w: z.number().min(100).max(1920).optional(),
    size: z.number().min(10).max(120).optional(),
    color: colorSchema.optional(),
    /** Flange count (default one every ~320 px). */
    flanges: z.number().int().min(0).max(12).optional(),
    /** The pipe bends down at this end to a floor line `drop` px below (default 340). */
    elbow: z.enum(["left", "right"]).optional(),
    drop: z.number().min(60).max(900).optional(),
    /** Without an elbow, where falling water stops (px below the pipe top; default size + 300). */
    floor: z.number().min(20).max(900).optional(),
    /** A valve wheel at `x` (0-1 along the run) that turns shut on `at`, which stops the burst. */
    valve: z
      .object({
        x: z.number().min(0).max(1).optional(),
        at: anchorSchema.optional(),
        color: colorSchema.optional(),
      })
      .optional(),
    /** A crack at `x` that sprays water from `at` until the valve shuts. */
    burst: z
      .object({
        x: z.number().min(0).max(1).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
    /** A puddle under the burst that grows until the valve shuts (`w`: its final width). */
    puddle: z
      .union([z.literal(true), z.object({ w: z.number().min(40).max(1600) })])
      .optional(),
    /** A drop falls from `x` every 0.9 s from `at` until the plug goes on (`fall`: px it falls). */
    drip: z
      .object({
        x: z.number().min(0).max(1).optional(),
        at: anchorSchema.optional(),
        fall: z.number().min(20).max(600).optional(),
      })
      .optional(),
    /** Dashes flowing along the pipe (cyan, green once plugged). */
    flow: z.boolean().optional(),
    /** A green plug snaps onto `x` on `at`. */
    plug: z
      .object({
        x: z.number().min(0).max(1).optional(),
        at: anchorSchema,
      })
      .optional(),
    /** A pill above the pipe ("LEAK 1 FOUND", red); once plugged it reads `plugLabel` (default label + " · PLUGGED ✓") in green. */
    label: z.string().max(40).optional(),
    plugLabel: z.string().max(40).optional(),
    seed: z.number().int().optional(),
  }),
  /**
   * A side-view bus (windows with seats, riders in some) or car that drives in from the left
   * along an optional road line; on `swap` it turns into the other one.
   */
  z.object({
    ...base,
    type: z.literal("vehicle"),
    kind: z.enum(["bus", "car"]).optional(),
    /** The bus's length (default 1080); the car is `carW` (default a third of it). */
    w: z.number().min(200).max(1800).optional(),
    carW: z.number().min(120).max(1200).optional(),
    /** Its colour (bus default sun yellow, car default money green), and the other one's. */
    color: colorSchema.optional(),
    toColor: colorSchema.optional(),
    /** Bus windows (default 11) and which hold a rider (default [3]); the car has one rider unless `rider: false`. */
    windows: z.number().int().min(2).max(20).optional(),
    riders: z.array(z.number().int().min(0)).max(20).optional(),
    rider: z.boolean().optional(),
    /** A small sign on the bus ("50 SEATS"). */
    sign: z.string().max(12).optional(),
    /** A road strip under the wheels, across the frame. */
    road: z.boolean().optional(),
    /** Drive in from off the left edge (default true) over `driveDur` seconds (default 1.6). */
    drive: z.boolean().optional(),
    driveDur: z.number().min(0.2).max(8).optional(),
    /** The bus shrinks away and the car rolls in (or the other way round). */
    swap: anchorSchema.optional(),
  }),
  /**
   * A progress bar on a card: fills to `value` of `max` by `until`, counting up, with threshold
   * `marks`; past `limit` it turns red; `steps` move it again on later beats.
   */
  z.object({
    ...base,
    type: z.literal("progress"),
    w: z.number().min(200).max(1800).optional(),
    /** The bar's height (default 56). */
    h: z.number().min(10).max(200).optional(),
    max: z.number().positive(),
    value: z.number().min(0).optional(),
    from: z.number().min(0).optional(),
    until: anchorSchema.optional(),
    steps: z
      .array(
        z.object({
          at: anchorSchema,
          value: z.number().min(0),
          dur: z.number().min(0.05).max(10).optional(),
        }),
      )
      .max(8)
      .optional(),
    limit: z.number().min(0).optional(),
    marks: z
      .array(
        z.object({
          value: z.number().min(0),
          label: z.string().max(24).optional(),
          color: colorSchema.optional(),
          /** The label above the bar instead of below. */
          top: z.boolean().optional(),
        }),
      )
      .max(6)
      .optional(),
    /** Mono label top left and note top right; `text` sits inside the bar. */
    label: z.string().max(60).optional(),
    note: z.string().max(30).optional(),
    text: z.string().max(30).optional(),
    /** The value: "below" the bar (default), in the "header" (instead of the note) or "none". */
    show: z.enum(["below", "header", "none"]).optional(),
    prefix: z.string().max(4).optional(),
    suffix: z.string().max(6).optional(),
    decimals: z.number().int().min(0).max(3).optional(),
    /** Add " · 80%" (of `limit`, or `max`) after the value. */
    pct: z.boolean().optional(),
    valueColor: colorSchema.optional(),
    /** The fill colour (default blue), or `gradient`: green to amber along the track. */
    color: colorSchema.optional(),
    gradient: z.boolean().optional(),
    /** The card (default on) and its border colour. */
    card: z.boolean().optional(),
    border: colorSchema.optional(),
    /**
     * A second bar in the same card, under the first (COSTS over REVENUE), with its own label,
     * value, steps and marks; it fades in at `in`. `max` and the scale are shared.
     */
    pair: z
      .object({
        value: z.number().min(0).optional(),
        from: z.number().min(0).optional(),
        until: anchorSchema.optional(),
        steps: z
          .array(
            z.object({
              at: anchorSchema,
              value: z.number().min(0),
              dur: z.number().min(0.05).max(10).optional(),
            }),
          )
          .max(8)
          .optional(),
        limit: z.number().min(0).optional(),
        marks: z
          .array(
            z.object({
              value: z.number().min(0),
              label: z.string().max(24).optional(),
              color: colorSchema.optional(),
              top: z.boolean().optional(),
            }),
          )
          .max(6)
          .optional(),
        label: z.string().max(60).optional(),
        note: z.string().max(30).optional(),
        text: z.string().max(30).optional(),
        color: colorSchema.optional(),
        valueColor: colorSchema.optional(),
        in: anchorSchema.optional(),
      })
      .optional(),
  }),
  /** A kitchen pass: plates slide in under heat lamps with hanging price tags; a chef at the end. */
  z.object({
    ...base,
    type: z.literal("pass"),
    w: z.number().min(600).max(1800).optional(),
    plates: z
      .array(
        z.object({
          price: z.string().min(1).max(8),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(6),
    /** The small line on every tag (default "PER PLATE"). */
    label: z.string().max(16).optional(),
    chef: z.boolean().optional(),
    /** On `at`, one plate's tag flips red to `value` and a "!" pops above it. */
    alert: z
      .object({
        item: z.number().int().min(0),
        value: z.string().min(1).max(8),
        at: anchorSchema,
      })
      .optional(),
  }),
  /** Cardboard boxes: a neat stack whose handwritten labels are written on their beats, or a jumbled `pile` (seeded) with red "?" stickers. */
  z.object({
    ...base,
    type: z.literal("boxes"),
    style: z.enum(["stack", "pile"]).optional(),
    /** A box's width (default 200). */
    size: z.number().min(60).max(400).optional(),
    step: z.number().min(0).max(2).optional(),
    seed: z.number().int().optional(),
    items: z
      .array(
        z.object({
          label: z.string().max(14).optional(),
          color: colorSchema.optional(),
          /** When the label is written (default just after the box lands). */
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(15),
  }),
  /** An open hotel minibar: priced snacks on lit shelves; `take` carries one out of the room. */
  z.object({
    ...base,
    type: z.literal("minibar"),
    w: z.number().min(200).max(900).optional(),
    items: z
      .array(
        z.object({
          kind: z.enum(["water", "chocolate", "nuts", "chips", "soda", "wine"]),
          price: z.string().max(8).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
        }),
      )
      .max(6)
      .default([]),
    take: z
      .object({ item: z.number().int().min(0), at: anchorSchema })
      .optional(),
  }),
  /**
   * A round vault door (`size` across, default 520): gold rim, bolts, a three-spoke handle and a
   * cyan dial. With `close` it starts open and swings shut on that beat as the handle spins;
   * `ring` adds a ring of cipher characters drifting round it.
   */
  z.object({
    ...base,
    type: z.literal("vault"),
    size: z.number().min(80).max(1000).optional(),
    close: anchorSchema.optional(),
    ring: z.boolean().optional(),
  }),
  /**
   * An email being written: To, From and Subject rows, body sections with numbered coloured
   * headers whose text types out on their beats, a highlighted section, a Send button that pulses.
   */
  z.object({
    ...base,
    type: z.literal("email"),
    w: z.number().min(400).max(1600).optional(),
    h: z.number().min(200).max(1000).optional(),
    title: z.string().max(40).optional(),
    to: z.string().max(40).optional(),
    from: z.string().max(40).optional(),
    subject: z.string().max(60).optional(),
    sections: z
      .array(
        z.object({
          title: z.string().min(1).max(40),
          text: z.string().max(80).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
        }),
      )
      .max(6)
      .optional(),
    highlight: z
      .object({
        section: z.number().int().min(0),
        at: anchorSchema,
        color: colorSchema.optional(),
      })
      .optional(),
    send: z.union([anchorSchema, z.array(anchorSchema).max(6)]).optional(),
  }),
  /**
   * A house front (`w` wide, default 800): a gable roof, two windows, a front and a back door,
   * each with a padlock in a ring that turns green with a tick on its beat in `checks` (left
   * window, right window, front door, back door).
   */
  z.object({
    ...base,
    type: z.literal("house"),
    w: z.number().min(200).max(1400).optional(),
    color: colorSchema.optional(),
    checks: z.array(anchorSchema).max(4).optional(),
  }),
  /** A see-through highlight over other content (a code row, a column): outlined and translucent, it sweeps in on `at`. */
  z.object({
    ...base,
    type: z.literal("highlight"),
    w: z.number().min(10).max(1920).optional(),
    h: z.number().min(10).max(1080).optional(),
    color: colorSchema.optional(),
    /** Fill opacity (default 0.14) and corner radius (default 10). */
    fill: z.number().min(0).max(1).optional(),
    radius: z.number().min(0).max(200).optional(),
    at: anchorSchema.optional(),
    /** A scanner: a bright beam sweeps along the band and an icon (a fingerprint by default) sits at its right end. */
    scan: z
      .union([
        z.literal(true),
        z.object({ icon: z.string().max(30).optional() }),
      ])
      .optional(),
  }),
  /**
   * A round clock: shows `from` ("12:00"), and each step turns its hands forward to `time`
   * ("5:30") on its beat. `label` sits on the face ("UTC"); `ring` adds a second glowing ring.
   */
  z.object({
    ...base,
    type: z.literal("clock"),
    /** Diameter in pixels (default 360). */
    size: z.number().min(60).max(800).optional(),
    color: colorSchema.optional(),
    label: z.string().max(8).optional(),
    from: z
      .string()
      .regex(/^\d{1,2}:\d{2}$/)
      .optional(),
    ring: z.boolean().optional(),
    steps: z
      .array(
        z.object({
          at: anchorSchema,
          time: z.string().regex(/^\d{1,2}:\d{2}$/),
          dur: z.number().min(0.1).max(10).optional(),
        }),
      )
      .max(8)
      .optional(),
  }),
  /** A QR code (seeded) on a white card with orange corner brackets and a scan line that sweeps up and down from `scan`. */
  z.object({
    ...base,
    type: z.literal("qr"),
    /** Side in pixels (default 300). */
    size: z.number().min(80).max(800).optional(),
    seed: z.number().int().optional(),
    color: colorSchema.optional(),
    scan: anchorSchema.optional(),
  }),
  /**
   * A formal paper letter: letterhead (`org`, `dept`, `tag`), a `re` subject line, a highlighted
   * `quote` line that sweeps in with a red underline, grey body `lines`, a signature (`sign`) and a
   * round red `seal` that stamps down on its beat.
   */
  z.object({
    ...base,
    type: z.literal("letter"),
    w: z.number().min(300).max(1400).optional(),
    h: z.number().min(200).max(900).optional(),
    org: z.string().max(30).optional(),
    dept: z.string().max(30).optional(),
    tag: z.string().max(24).optional(),
    re: z.string().max(60).optional(),
    quote: z
      .object({ text: z.string().min(1).max(40), at: anchorSchema.optional() })
      .optional(),
    lines: z.number().int().min(0).max(8).optional(),
    sign: z.string().max(30).optional(),
    seal: anchorSchema.optional(),
    /** A big serif figure under the letterhead ("$1,200,000,000 for Glimpse": `accent` takes the gradient). */
    amount: z
      .object({
        text: z.string().min(1).max(30),
        accent: z.string().max(20).optional(),
        size: z.number().min(20).max(120).optional(),
      })
      .optional(),
    /** Number dots 1, 2, 3... pop under each word of the `quote`, from this beat, 0.3 s apart. */
    nums: anchorSchema.optional(),
  }),
  /**
   * A column of social-post cards (440 x 116, pitch 132): initials avatar, name, meta, a heart count
   * and a thumbnail. `kind` "wed" has a gold rim and wedding art, "meme" is grey filler, "ad" has an
   * amber rim and a "Sponsored" chip, "slot" is an empty dashed AD SLOT row; `score` hangs a cyan chip
   * off the right edge. `scroll` moves the column up on beats; `reorder` glides the cards to new
   * slots on a beat (by score, or by an explicit `order` of post indexes).
   */
  z.object({
    ...base,
    type: z.literal("feed"),
    /** Card width (default 440) and the distance from one card to the next (default 132). */
    w: z.number().min(200).max(900).optional(),
    pitch: z.number().min(60).max(300).optional(),
    /** Draw the whole column bigger or smaller (default 1). */
    scale: z.number().min(0.2).max(2.5).optional(),
    /** Show only a window this tall (frame pixels, before `scale`): cards scrolled past it are cut off. */
    h: z.number().min(100).max(1400).optional(),
    /** With `h`: fade the top and bottom edges of the window out softly. */
    fade: z.boolean().optional(),
    posts: z
      .array(
        z.object({
          kind: z.enum(["post", "wed", "meme", "ad", "slot"]).optional(),
          ini: z.string().max(3).optional(),
          name: z.string().max(40).optional(),
          col: colorSchema.optional(),
          meta: z.string().max(40).optional(),
          likes: z.string().max(12).optional(),
          seed: z.number().int().optional(),
          score: z.string().max(8).optional(),
          /** When the card slides in (default: one after another from the element's `in`). */
          at: anchorSchema.optional(),
          /** When its score chip pops in (default just after the card). */
          scoreAt: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(60),
    /** Move the column up: `y` pixels in total from the top, reached over `dur` seconds (default 0.9). */
    scroll: z
      .array(
        z.object({
          at: anchorSchema,
          y: z.number().min(0).max(8000),
          dur: z.number().min(0.1).max(10).optional(),
        }),
      )
      .max(12)
      .optional(),
    /** Cards glide to new slots: sorted by score (highest first), or by `order` (post indexes, top to bottom). */
    reorder: z
      .array(
        z.object({
          at: anchorSchema,
          dur: z.number().min(0.1).max(10).optional(),
          order: z.array(z.number().int().min(0)).max(60).optional(),
        }),
      )
      .max(4)
      .optional(),
  }),
  /**
   * A funnel of stacked trapezoids narrowing downwards (cyan outline), with dots falling through
   * and thinning at each stage. Each stage has a big `text` and a mono `sub`, lights on its `at`
   * and keeps `keep` of the dots; the last stage is green.
   */
  z.object({
    ...base,
    type: z.literal("funnel"),
    /** Width of the top stage (default 1400); the others narrow to 29% of it. */
    w: z.number().min(300).max(1800).optional(),
    stages: z
      .array(
        z.object({
          text: z.string().min(1).max(24),
          sub: z.string().max(40).optional(),
          at: anchorSchema.optional(),
          /** How many of the 90 falling dots get past this stage. */
          keep: z.number().int().min(0).max(90).optional(),
          color: colorSchema.optional(),
        }),
      )
      .min(2)
      .max(6),
    /** When the dots start falling (default: the first stage's beat). */
    drop: anchorSchema.optional(),
  }),
  /**
   * A stick figure with props: `variant` "waiter" (tray and cup, walks in), "auctioneer" (at a
   * podium with a gavel and bidders' paddles), "shop" (a shop assistant and a customer with a
   * basket) or "performer" (a street performer juggling, with a hat and a crowd). `say` draws a
   * speech bubble on its beat.
   */
  z.object({
    ...base,
    type: z.literal("figure"),
    variant: z.enum(["waiter", "auctioneer", "shop", "performer", "referee"]),
    /** Draw it bigger or smaller (default 1). */
    scale: z.number().min(0.2).max(3).optional(),
    color: colorSchema.optional(),
    say: z
      .object({
        /** The bubble's words; a line break (\n) makes a second line. */
        text: z.string().min(1).max(80),
        at: anchorSchema,
        out: anchorSchema.optional(),
        /** Bubble position inside the figure's box, in pixels before `scale`. */
        x: z.number().optional(),
        y: z.number().optional(),
        /** The bubble's text size in pixels (default 40). */
        size: z.number().min(16).max(80).optional(),
      })
      .optional(),
    /** shop: draw the shop's front too, with this name on its sign ("THE SHOP"). */
    sign: z.string().max(16).optional(),
    /** waiter: when it walks from the right to the table, and for how long. */
    walk: z
      .object({ at: anchorSchema, dur: z.number().min(0.2).max(8).optional() })
      .optional(),
    /** auctioneer: the gavel strikes. */
    hits: z.array(anchorSchema).max(6).optional(),
    /** auctioneer: when the bidders' paddles come up (default just after it appears) and how many (default 4). */
    bidAt: anchorSchema.optional(),
    bidders: z.number().int().min(1).max(4).optional(),
    /** shop: the assistant leans toward the customer between `at` and `until`. */
    lean: z
      .object({ at: anchorSchema, until: anchorSchema.optional() })
      .optional(),
    /** shop: the customer shakes their head. */
    shake: anchorSchema.optional(),
    /** performer: add a till beside the stage; coins flow from it to the hat from this beat. */
    till: anchorSchema.optional(),
    /**
     * referee: a referee on a pitch with a VAR monitor. It appears on `at`, blows the whistle on
     * `whistle` (a FAST CALL chip), the monitor shows REVIEW with a scan line from `review` and turns
     * green "✓ CHECKED" on `checked`. `callText`, `reviewText` and `checkedText` replace the words.
     */
    at: anchorSchema.optional(),
    whistle: anchorSchema.optional(),
    review: anchorSchema.optional(),
    checked: anchorSchema.optional(),
    callText: z.string().max(14).optional(),
    reviewText: z.string().max(12).optional(),
    checkedText: z.string().max(14).optional(),
    /** performer: when the crowd gathers (default just after it appears) and how many (default 18, up to 26). */
    crowdAt: anchorSchema.optional(),
    crowd: z.number().int().min(0).max(26).optional(),
  }),
  /**
   * A crowd of dots split by a coin flip into two shop windows (A wider than B): the coin spins on
   * `flip`, people walk to their shop from `walk` (default just after the flip), and two "walk in"
   * pills count up to `rates` (percent) from `cmp`.
   */
  z.object({
    ...base,
    type: z.literal("ab-split"),
    /** People in the crowd (default 40). */
    crowd: z.number().int().min(4).max(60).optional(),
    names: z.array(z.string().max(16)).max(2).optional(),
    shopsAt: anchorSchema.optional(),
    /** When the awnings and the goods in the windows appear (default just after the shops). */
    awningAt: anchorSchema.optional(),
    goodsAt: anchorSchema.optional(),
    flip: anchorSchema.optional(),
    walk: anchorSchema.optional(),
    cmp: anchorSchema.optional(),
    /** Walk-in rates in percent, [A, B]; the pills read "walk in 12.0%". */
    rates: z
      .tuple([z.number().min(0).max(100), z.number().min(0).max(100)])
      .optional(),
    /** The pill's words before the number (default "walk in"). */
    pillText: z.string().max(16).optional(),
    /** Pill B turns green when the count ends. */
    win: z.boolean().optional(),
  }),
  /**
   * A white survey card: a `question`, a mono `sub` line and three face buttons (meh, ok, glad);
   * each pick turns its face green on its beat.
   */
  z.object({
    ...base,
    type: z.literal("survey"),
    w: z.number().min(400).max(1400).optional(),
    question: z.string().min(1).max(60),
    sub: z.string().max(60).optional(),
    picks: z
      .array(
        z.object({ at: anchorSchema, face: z.number().int().min(0).max(2) }),
      )
      .max(6)
      .optional(),
  }),
  /**
   * Vertical audio bars (seeded). They draw in from `at`; `live` makes them bob. With `match` the
   * bars turn gold on that beat and a gold MATCH badge pops. `card` puts them on a dark card.
   */
  z.object({
    ...base,
    type: z.literal("waveform"),
    w: z.number().min(40).max(1600).optional(),
    h: z.number().min(20).max(600).optional(),
    n: z.number().int().min(4).max(80).optional(),
    seed: z.number().int().optional(),
    color: colorSchema.optional(),
    card: z.boolean().optional(),
    /** Extra room to the right of the bars inside the card (px): the MATCH badge sits in it. */
    tail: z.number().min(0).max(600).optional(),
    live: z.boolean().optional(),
    at: anchorSchema.optional(),
    match: anchorSchema.optional(),
    matchText: z.string().max(12).optional(),
  }),
  /**
   * A green umbrella over the Glimpse building that drops in on `at`, while a rain of copyright
   * notices falls from `rain` and deflects off it. `label` is printed on the canopy.
   */
  z.object({
    ...base,
    type: z.literal("umbrella"),
    /** Draw it bigger or smaller (default 1; the box is 520 x 660). */
    scale: z.number().min(0.2).max(3).optional(),
    label: z.string().max(20).optional(),
    name: z.string().max(12).optional(),
    at: anchorSchema.optional(),
    rain: anchorSchema.optional(),
    drops: z.number().int().min(4).max(40).optional(),
  }),
  /** A burst of confetti from a point (`cx`, `cy`, default 940 x 520) on `at`, over the whole frame. */
  z.object({
    ...base,
    type: z.literal("confetti"),
    at: anchorSchema.optional(),
    colors: z.array(colorSchema).min(1).max(8).optional(),
    count: z.number().int().min(10).max(160).optional(),
    cx: z.number().optional(),
    cy: z.number().optional(),
  }),
  /**
   * Floating reactions: little chat bubbles (an initials avatar, a coloured vote letter and a
   * message) that pop in on their beat, drift up `rise` pixels and fade; `side` "right" hugs the
   * right edge of the `w` wide box.
   */
  z.object({
    ...base,
    type: z.literal("chat-bubbles"),
    w: z.number().min(200).max(1920).optional(),
    rise: z.number().min(0).max(1000).optional(),
    dur: z.number().min(0.5).max(10).optional(),
    items: z
      .array(
        z.object({
          text: z.string().min(1).max(40),
          vote: z.string().max(3).optional(),
          ini: z.string().max(3).optional(),
          color: colorSchema.optional(),
          col: colorSchema.optional(),
          side: z.enum(["left", "right"]).optional(),
          at: anchorSchema,
        }),
      )
      .min(1)
      .max(12),
  }),
  /**
   * The assistant: a chat phone ("Hey Glimpse", 440 x 740). `messages` appear on their beats (`who`
   * "u" is a user bubble, "a" an assistant bubble). A user message with `type` is typed into the
   * input bar from that beat and sent on `at`. An assistant message can show typing `dots` from a
   * beat until it arrives, type itself out (`typed`, or `until` the beat it should finish), carry a
   * green `source` chip and a red `stamp` slammed over it. `header: "human"` makes it a support
   * agent; `alert` makes the phone border pulse red.
   */
  z.object({
    ...base,
    type: z.literal("chat"),
    scale: z.number().min(0.3).max(2).optional(),
    title: z.string().max(24).optional(),
    sub: z.string().max(30).optional(),
    header: z.enum(["assistant", "human"]).optional(),
    alert: anchorSchema.optional(),
    messages: z
      .array(
        z.object({
          who: z.enum(["u", "a"]),
          text: z.string().min(1).max(200),
          at: anchorSchema.optional(),
          /** user: when it starts typing in the input bar. */
          type: anchorSchema.optional(),
          /** assistant: when the typing dots appear (they leave as the message arrives). */
          dots: anchorSchema.optional(),
          typed: z.boolean().optional(),
          cps: z.number().min(2).max(200).optional(),
          /** assistant: the beat its typing should finish by. */
          until: anchorSchema.optional(),
          /** assistant: width in pixels (default 360). */
          w: z.number().min(120).max(380).optional(),
          /** "good": a green rim (a grounded answer). */
          tone: z.enum(["good"]).optional(),
          source: z
            .object({
              text: z.string().min(1).max(30),
              at: anchorSchema.optional(),
            })
            .optional(),
          stamp: z
            .object({
              text: z.string().min(1).max(24),
              at: anchorSchema.optional(),
              color: colorSchema.optional(),
              size: z.number().min(20).max(80).optional(),
              /** Also strike the message text through in red once the stamp lands. */
              strike: z.boolean().optional(),
            })
            .optional(),
        }),
      )
      .max(8)
      .default([]),
  }),
  /**
   * Predict the next word: a card whose sentence (`base`) grows one word per step. Each step shows
   * its candidates `options` as [word, probability 0-1] rows with bars; the `pick`ed one (default
   * the first) turns green and joins the sentence on `pickAt` (default a second after `at`).
   */
  z.object({
    ...base,
    type: z.literal("predict"),
    w: z.number().min(400).max(1400).optional(),
    base: z.string().max(60).optional(),
    steps: z
      .array(
        z.object({
          at: anchorSchema.optional(),
          options: z
            .array(
              z.tuple([z.string().min(1).max(14), z.number().min(0).max(1)]),
            )
            .min(1)
            .max(4),
          pick: z.number().int().min(0).optional(),
          pickAt: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(6),
  }),
  /**
   * Tokens: each word fades into little mono tiles (its pieces) on its `split` beat, with a
   * "3 TOKENS" caption. `size` is the word's size in pixels (default 84).
   */
  z.object({
    ...base,
    type: z.literal("tokens"),
    size: z.number().min(30).max(200).optional(),
    gap: z.number().min(0).max(400).optional(),
    words: z
      .array(
        z.object({
          text: z.string().min(1).max(20),
          pieces: z.array(z.string().min(1).max(12)).min(1).max(6),
          at: anchorSchema.optional(),
          split: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(4),
  }),
  /**
   * An exam sheet: `rows` of a question and its agreed answer, each marked pass or fail on its
   * beat, an optional `version` chip ("v7") and a `score` banner at the foot.
   */
  z.object({
    ...base,
    type: z.literal("exam"),
    w: z.number().min(400).max(1400).optional(),
    title: z.string().max(40).optional(),
    version: z.string().max(10).optional(),
    rows: z
      .array(
        z.object({
          q: z.string().min(1).max(44),
          a: z.string().min(1).max(44),
          result: z.enum(["pass", "fail"]).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(6),
    score: z
      .object({
        text: z.string().min(1).max(40),
        at: anchorSchema.optional(),
        color: colorSchema.optional(),
      })
      .optional(),
  }),
  /**
   * A taxi meter: a "FARE" panel of amber digits that runs from `from` up to `value` by `until`
   * and moves again on each `steps` beat (green once it falls); `label` is the unit ("PER DAY"),
   * `tokens` a running total of tokens that counts up with the first rise.
   */
  z.object({
    ...base,
    type: z.literal("taxi"),
    w: z.number().min(260).max(1000).optional(),
    title: z.string().max(10).optional(),
    prefix: z.string().max(4).optional(),
    value: z.number(),
    from: z.number().optional(),
    until: anchorSchema.optional(),
    steps: z
      .array(
        z.object({
          at: anchorSchema,
          value: z.number(),
          dur: z.number().min(0.05).max(10).optional(),
        }),
      )
      .max(6)
      .optional(),
    decimals: z.number().int().min(0).max(4).optional(),
    label: z.string().max(24).optional(),
    tokens: z.number().min(0).optional(),
  }),
  /**
   * A deepfake reel on a 360 x 640 phone card: a violet silhouette in a spotlight with a talking
   * waveform, a "@handle ✓ / followers" header, a heart/comment/share rail with a live share
   * counter, a caption bar and a progress bar. `shares` is a number (held) or `{ to, at, until }`
   * (counts up). `glitch` keys `[{ at, to, dur, burst }]` ease the RGB-split and glitch slices to
   * a level 0-1 (`burst` adds a decaying spike); `crack` draws a white crack; `still` stops the
   * talking; `alarm` pulses a red border; `dim` darkens the card.
   */
  z.object({
    ...base,
    type: z.literal("fake-video"),
    scale: z.number().min(0.2).max(3).optional(),
    handle: z.string().max(24).optional(),
    followers: z.string().max(24).optional(),
    /** The caption bar (a line break makes a second line). */
    caption: z.string().max(80).optional(),
    shares: z
      .union([
        z.number().min(0),
        z.object({
          to: z.number().min(0),
          at: anchorSchema.optional(),
          until: anchorSchema.optional(),
        }),
      ])
      .optional(),
    glitch: z
      .array(
        z.object({
          at: anchorSchema,
          to: z.number().min(0).max(1).optional(),
          dur: z.number().min(0.01).max(5).optional(),
          burst: z.number().min(0).max(1).optional(),
        }),
      )
      .max(8)
      .optional(),
    crack: z
      .object({
        at: anchorSchema,
        dur: z.number().min(0.05).max(5).optional(),
      })
      .optional(),
    still: anchorSchema.optional(),
    alarm: anchorSchema.optional(),
    dim: anchorSchema.optional(),
  }),
  /**
   * The support office at night, drawn in frame pixels (no x or y needed): a window skyline, a wall
   * clock creeping to 3 AM, five desks under lamp cones, two staff and a founder, a ticket counter
   * top right, and three AI agents. Beats: `slump` (staff nod off), `slept` (z marks), `founder`
   * (the founder stands, circled; `decide` pulses the ring), `lights` (the lamps go out one by one,
   * 0.3 s apart) and `agents` (three bots light up at the desks).
   */
  z.object({
    ...base,
    type: z.literal("office"),
    label: z.string().max(10).optional(),
    slump: anchorSchema.optional(),
    slept: anchorSchema.optional(),
    founder: anchorSchema.optional(),
    decide: anchorSchema.optional(),
    lights: anchorSchema.optional(),
    agents: anchorSchema.optional(),
    /** The ticket counter: runs from `from` to `to` between `at` and `until`. */
    tickets: z
      .object({
        from: z.number().min(0).optional(),
        to: z.number().min(0).optional(),
        at: anchorSchema.optional(),
        /** When the number starts to count (default `at`). */
        count: anchorSchema.optional(),
        until: anchorSchema.optional(),
        label: z.string().max(40).optional(),
        /** Baseline of the big number (default 262). */
        y: z.number().optional(),
      })
      .optional(),
  }),
  /**
   * A moderation conveyor: post tiles ride a belt through a cyan scanner gate (a score chip lands
   * on each) and flagged tiles divert down a ramp to an officer at a desk. Draw it at x 0, y 220
   * for the whole frame, or shrink it with `scale`. The belt runs from the element's start; the
   * first tile reaches the gate after `scan`; `officer` brings in the ramp and the officer; `flag`
   * is when a flagged tile leaves the belt.
   */
  z.object({
    ...base,
    type: z.literal("conveyor"),
    scale: z.number().min(0.2).max(2).optional(),
    n: z.number().int().min(6).max(24).optional(),
    speed: z.number().min(60).max(500).optional(),
    scan: anchorSchema.optional(),
    officer: anchorSchema.optional(),
    flag: anchorSchema.optional(),
    beltLabel: z.string().max(24).optional(),
    scannerLabel: z.string().max(24).optional(),
    officerLabel: z.string().max(24).optional(),
  }),
  /**
   * A see-saw with a hanging card on each side. It tips to the left on `left.at`, to the right on
   * `right.at`, then settles level on `level`; `leftHot` / `rightHot` glow a card on a beat.
   * The element's top-left is the left card's far edge; it is 1240 x 420.
   */
  z.object({
    ...base,
    type: z.literal("balance"),
    left: z
      .object({
        title: z.string().min(1).max(20),
        sub: z.string().max(30).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
    right: z
      .object({
        title: z.string().min(1).max(20),
        sub: z.string().max(30).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
    level: anchorSchema.optional(),
    leftHot: anchorSchema.optional(),
    rightHot: anchorSchema.optional(),
  }),
  /**
   * A magnifier that glides from `from` to `to` (frame pixels, centres) between `at` and `until`,
   * and circles flaws with labelled `callouts` at frame points. Placed in frame pixels (x and y
   * are ignored); the lens fades with the element.
   */
  z.object({
    ...base,
    type: z.literal("magnifier"),
    r: z.number().min(40).max(300).optional(),
    color: colorSchema.optional(),
    calloutColor: colorSchema.optional(),
    from: z.tuple([z.number(), z.number()]).optional(),
    to: z.tuple([z.number(), z.number()]).optional(),
    at: anchorSchema.optional(),
    until: anchorSchema.optional(),
    callouts: z
      .array(
        z.object({
          text: z.string().min(1).max(20),
          x: z.number(),
          y: z.number(),
          at: anchorSchema.optional(),
          out: anchorSchema.optional(),
          side: z.enum(["left", "right"]).optional(),
          /** The label plate's top-left in frame pixels (default: beside the spot, on `side`). */
          lx: z.number().optional(),
          ly: z.number().optional(),
        }),
      )
      .max(6)
      .optional(),
  }),
  /**
   * The series agent: the bot inside a LOOK, DECIDE, DO, CHECK loop ring with a comet. `agent` picks
   * the look (0 TRIAGE amber, 1 OPS cyan, 2 COST green); `tag` and `job` override the name pill and
   * the mono job line. `loop` starts the comet circling (`speed` segments a second); `alarm` turns
   * the ring and the bot red; `dim` greys it; `tagAt` / `jobAt` fade the pill and job line in.
   * The box is 240 x 340 before `scale` (the ring centre is 120 across, 120 down).
   */
  z.object({
    ...base,
    type: z.literal("agent"),
    agent: z.number().int().min(0).max(2).optional(),
    scale: z.number().min(0.3).max(3).optional(),
    color: colorSchema.optional(),
    mood: z.enum(["happy", "focus"]).optional(),
    tag: z.string().max(14).optional(),
    job: z.string().max(30).optional(),
    loop: anchorSchema.optional(),
    speed: z.number().min(0.1).max(6).optional(),
    alarm: anchorSchema.optional(),
    dim: anchorSchema.optional(),
    tagAt: anchorSchema.optional(),
    jobAt: anchorSchema.optional(),
  }),
  /**
   * Two region tiles (1520 x 440): MAIN (blue, six racks, a dotted map) and STANDBY (green, a pilot
   * light, a `dr-standby` chip and two racks) with a COPY line and a red FAILOVER arrow between.
   * Each beat field is a number (held) or keys `[{ at, to, dur }]`: `alarm` (MAIN goes red),
   * `mainDark`, `sbDim`, `sync` (the copy line), `fail` (the arrow), `servers` (standby racks,
   * default 1), `flame` (the pilot light, default 1), `empty` ("STANDBY: 0 SERVERS" in red dashes)
   * and `glow` (healthy green). `hit` pops the empty outline.
   */
  z.object({
    ...base,
    type: z.literal("regions"),
    scale: z.number().min(0.3).max(2).optional(),
    mainTitle: z.string().max(14).optional(),
    mainChip: z.string().max(24).optional(),
    standbyTitle: z.string().max(14).optional(),
    standbyChip: z.string().max(24).optional(),
    copyText: z.string().max(12).optional(),
    failoverText: z.string().max(14).optional(),
    emptyText: z.string().max(30).optional(),
    alarm: trackSchema.optional(),
    mainDark: trackSchema.optional(),
    sbDim: trackSchema.optional(),
    sync: trackSchema.optional(),
    fail: trackSchema.optional(),
    servers: trackSchema.optional(),
    flame: trackSchema.optional(),
    empty: trackSchema.optional(),
    glow: trackSchema.optional(),
    hit: anchorSchema.optional(),
  }),
  /**
   * A logbook: rows of time, agent, action and reason that write in left to right and scroll up
   * once more than `visible` (default 9) are shown. Agents TRIAGE, OPS and COST take their colours;
   * `key` rings a row in red, `bad` tints it. `reasonAt` lights every reason gold.
   */
  z.object({
    ...base,
    type: z.literal("logbook"),
    w: z.number().min(600).max(1700).optional(),
    visible: z.number().int().min(3).max(12).optional(),
    title: z.string().max(40).optional(),
    columns: z.string().max(40).optional(),
    reasonAt: anchorSchema.optional(),
    rows: z
      .array(
        z.object({
          time: z.string().min(1).max(10),
          agent: z.string().min(1).max(10),
          action: z.string().min(1).max(40),
          reason: z.string().min(1).max(40),
          color: colorSchema.optional(),
          key: z.boolean().optional(),
          bad: z.boolean().optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(24),
  }),
  /**
   * A risk pyramid that builds from the bottom (800 x 560 at `w` 800): `tiers` (bottom to top; the
   * EU AI Act four when omitted) each with a `name`, `sub` line, `color` and `at` beat; `glow` lights
   * one tier by index.
   */
  z.object({
    ...base,
    type: z.literal("pyramid"),
    w: z.number().min(300).max(1600).optional(),
    at: anchorSchema.optional(),
    tiers: z
      .array(
        z.object({
          name: z.string().min(1).max(14),
          sub: z.string().max(30).optional(),
          color: colorSchema.optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(2)
      .max(6)
      .optional(),
    glow: z
      .object({
        tier: z.number().int().min(0).max(5),
        at: anchorSchema.optional(),
        until: anchorSchema.optional(),
      })
      .optional(),
  }),
  /** An ID badge on a lanyard (360 x 480): a photo slot, a `name` and an `access` strip that can change to `then.text` on a beat; it drops in and sways. */
  z.object({
    ...base,
    type: z.literal("idbadge"),
    scale: z.number().min(0.3).max(2).optional(),
    name: z.string().max(16).optional(),
    access: z.string().max(30).optional(),
    lanyard: colorSchema.optional(),
    then: z
      .object({ at: anchorSchema, text: z.string().min(1).max(30) })
      .optional(),
  }),
  /**
   * A sandbox: a dashed copy of the product (`label`) with a "PRACTICE NIGHT" chip, fake `items`
   * (an alarm or a ticket, each marked FAKE) sliding in on their beats, a hazard-striped `drill`
   * sign that swings in and a green PASS stamp. Put other elements (the agent) inside it by position.
   */
  z.object({
    ...base,
    type: z.literal("sandbox"),
    w: z.number().min(600).max(1700).optional(),
    h: z.number().min(300).max(900).optional(),
    label: z.string().max(40).optional(),
    night: z.string().max(24).optional(),
    nightAt: anchorSchema.optional(),
    items: z
      .array(
        z.object({
          kind: z.enum(["alarm", "ticket"]).optional(),
          title: z.string().min(1).max(24),
          sub: z.string().max(30).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .max(4)
      .optional(),
    drill: z
      .object({
        text: z.string().max(24).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
    pass: z
      .object({
        text: z.string().max(14).optional(),
        at: anchorSchema.optional(),
      })
      .optional(),
  }),
  /**
   * A hospital corridor at night (1680 x 620): three labelled doors and a hazard-striped generator
   * room, a light switch by each door, and a lit ward with two heart monitors. `flips` are four
   * beats when each door's switch goes off and its lamp dies (the last is the generator); the ward
   * turns red on `alarm` (default the last flip); `generatorAt` glows the generator label.
   */
  z.object({
    ...base,
    type: z.literal("hospital"),
    scale: z.number().min(0.3).max(1.2).optional(),
    title: z.string().max(30).optional(),
    labels: z.array(z.string().max(10)).max(3).optional(),
    generator: z.string().max(20).optional(),
    ward: z.string().max(14).optional(),
    flips: z.array(anchorSchema).max(4).optional(),
    generatorAt: anchorSchema.optional(),
    alarm: anchorSchema.optional(),
  }),
  /**
   * The buyer's skyscraper: a tapered grey glass tower (`w` x `h`, default 240 x 580) with an antenna,
   * a blinking red tip lamp and lit windows that flicker. `label` hangs a mono name under it.
   */
  z.object({
    ...base,
    type: z.literal("tower"),
    w: z.number().min(80).max(600).optional(),
    h: z.number().min(200).max(900).optional(),
    seed: z.number().int().optional(),
    flicker: z.boolean().optional(),
    label: z.string().max(24).optional(),
  }),
  /**
   * A phone call that ends (320 x 640): an avatar (the buyer's tower, or an icon name), a `name`, a
   * timer that counts from `from` to `to` seconds (default 19:52 to 20:00) and, on `ended`, "CALL ENDED"
   * (`endedLabel`), the status line `status` and a greyed red button.
   */
  z.object({
    ...base,
    type: z.literal("call"),
    name: z.string().max(20).optional(),
    avatar: z.string().max(20).optional(),
    from: z.number().int().min(0).max(36000).optional(),
    to: z.number().int().min(0).max(36000).optional(),
    ended: anchorSchema.optional(),
    endedLabel: z.string().max(20).optional(),
    status: z.string().max(24).optional(),
  }),
  /**
   * The due-diligence clipboard: a grey board with a metal clip, a count "n / total" with a green bar
   * (`count`: from, value, at, until) and the question being asked, each `items` entry with a checkbox that
   * ticks on `tick` (default 0.9 s after it appears). `size` "mini" (460 x 250, one question at a time) or
   * "full" (640 x 740, every question as a row with its `tag`). `copy` hangs a gold chip (FOUNDER'S COPY).
   */
  z.object({
    ...base,
    type: z.literal("clipboard"),
    size: z.enum(["mini", "full"]).optional(),
    w: z.number().min(300).max(900).optional(),
    h: z.number().min(180).max(900).optional(),
    label: z.string().max(24).optional(),
    total: z.number().int().min(1).max(9999).optional(),
    count: z
      .object({
        from: z.number().min(0).optional(),
        value: z.number().min(0).optional(),
        at: anchorSchema.optional(),
        until: anchorSchema.optional(),
      })
      .optional(),
    items: z
      .array(
        z.object({
          text: z.string().min(1).max(40),
          tag: z.string().max(40).optional(),
          at: anchorSchema.optional(),
          tick: anchorSchema.optional(),
        }),
      )
      .max(12)
      .optional(),
    copy: z.string().max(24).optional(),
    copyAt: anchorSchema.optional(),
  }),
  /**
   * An exhibit: labelled dark-glass drawers (`items` side by side, 300 wide before `scale`, default 1.3)
   * that slide open on each item's `at` and pour a cone of cyan light, raising a miniature of the episode
   * (a tiny screen showing its `icon`) into the beam. The element's top-left is the top of the beams.
   */
  z.object({
    ...base,
    type: z.literal("exhibit"),
    scale: z.number().min(0.4).max(2).optional(),
    gap: z.number().min(0).max(900).optional(),
    items: z
      .array(
        z.object({
          code: z.string().min(1).max(10),
          title: z.string().max(18).optional(),
          icon: z.string().max(20).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(4),
  }),
  /**
   * The orchard at night, in frame pixels (put it on `layer: "world"` to let the camera push into the
   * basket and pull back): a basket of this year's apples (`basketLabel`), four trees `labels` (users,
   * growth, coming back, the team), saplings, three team avatars with a lantern, wind and a hanging price
   * sign (`sign`, `signSub`). Beats: `basket`, `users`, `growth`, `back`, `team`, `wind`, `signAt`,
   * `pullback` (when the camera is back out and the other trees fill).
   */
  z.object({
    ...base,
    type: z.literal("orchard"),
    ground: z.number().min(500).max(1000).optional(),
    basketLabel: z.string().max(16).optional(),
    labels: z
      .array(z.tuple([z.string().max(20), z.string().max(26)]))
      .length(4)
      .optional(),
    sign: z.string().max(16).optional(),
    signSub: z.string().max(24).optional(),
    signX: z.number().optional(),
    signY: z.number().optional(),
    basket: anchorSchema.optional(),
    /** When the basket's apples pop in and its label shows (default 0.3 s after the basket). */
    apples: anchorSchema.optional(),
    users: anchorSchema.optional(),
    growth: anchorSchema.optional(),
    back: anchorSchema.optional(),
    team: anchorSchema.optional(),
    wind: anchorSchema.optional(),
    signAt: anchorSchema.optional(),
    pullback: anchorSchema.optional(),
  }),
  /**
   * A Glimpse passport booklet (500 x 320): the sunset cover beside a page that collects stamps, each
   * slammed down on its `at`. Default one stamp, DATA STAYS HERE.
   */
  z.object({
    ...base,
    type: z.literal("passport"),
    scale: z.number().min(0.3).max(2).optional(),
    stamps: z
      .array(
        z.object({
          text: z.string().min(1).max(20),
          color: colorSchema.optional(),
          rotate: z.number().min(-20).max(20).optional(),
          size: z.number().min(16).max(44).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .max(3)
      .optional(),
  }),
  /**
   * A phone home screen (300 x 620): twelve app tiles, each with a small iceberg tip under it that
   * glints on in turn from `glints`.
   */
  z.object({
    ...base,
    type: z.literal("tiles"),
    scale: z.number().min(0.3).max(2).optional(),
    glints: anchorSchema.optional(),
  }),
  /**
   * A gold coin with a price on its face, sliced into a pie: each of `slices` pulls out on its `at`,
   * takes its colour and gets a label with its share. `r` is the coin radius (default 170); the element
   * is 2r + 560 wide, so place it by its centre.
   */
  z.object({
    ...base,
    type: z.literal("coin"),
    r: z.number().min(60).max(300).optional(),
    text: z.string().max(10).optional(),
    slices: z
      .array(
        z.object({
          label: z.string().min(1).max(20),
          value: z.number().min(0.1).max(100),
          color: colorSchema.optional(),
          display: z.string().max(10).optional(),
          /** Nudge the label (frame pixels) when two small slices sit close together. */
          dx: z.number().min(-300).max(300).optional(),
          dy: z.number().min(-300).max(300).optional(),
          at: anchorSchema.optional(),
        }),
      )
      .min(1)
      .max(6)
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("text"),
    text: z.string().min(1).max(300),
    /** "display" (Bebas, default), "serif", "mono", "hand" or "sans" (DM Sans: interface copy, a chat reply). */
    font: z.enum(["display", "serif", "mono", "hand", "sans"]).optional(),
    /** Type the text out character by character. */
    typed: typedSchema.optional(),
    size: z.number().min(12).max(400).optional(),
    color: colorSchema.optional(),
    w: z.number().min(50).max(1920).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
  }),
  z.object({
    ...base,
    /**
     * A stickman skit (stickman.js): characters on the floor line, their poses, faces and props,
     * driven by cues on the spoken lines. It lays out its parts in frame pixels and lives on the
     * world layer by default, so it stays on the set's floor when the camera moves.
     */
    type: z.literal("skit"),
    wardrobe: z.literal("rooftop").optional(),
    insert: z
      .strictObject({
        kind: z.enum(["coin", "receipt"]),
        label: z
          .string()
          .max(10)
          .regex(/^[$€£]\d{1,3}(?:,\d{3})*(?:\.\d{2})?$/),
        at: anchorSchema,
        x: z.number().finite(),
        y: z.number().finite(),
        reduced: z.boolean(),
      })
      .optional(),
    tracks: tracksSchema.optional(),
    metaphor: z
      .strictObject({
        kind: z.enum(["papers", "dominoes", "fork", "debug", "doors"]),
        x: z.number().min(-400).max(2320),
        still: z.boolean(),
      })
      .optional(),
    closedRest: z.boolean().optional(),
    rigActions: rigCuesSchema.optional(),
    /** The floor line the feet stand on (y, default 820, which the stickman sets share). */
    floor: z.number().min(300).max(1060).optional(),
    /** Draws every character bigger or smaller (default 1, about 340 px tall). */
    scale: z.number().min(0.3).max(2.5).optional(),
    /** Name tags under the feet, lit while that character talks (default on). */
    tags: z.boolean().optional(),
    /** A stool appears under a character who sits (default on). */
    seats: z.boolean().optional(),
    cast: z
      .array(
        z.object({
          /** A cast id (the episode's cast gives name, style and colour; the fields below override). */
          id: castRef,
          /** Where they stand: a spot or an x in frame pixels. */
          at: spotSchema.optional(),
          name: z.string().min(1).max(24).optional(),
          style: z.enum(STICK_STYLE_NAMES).optional(),
          color: colorHex.optional(),
          scale: z.number().min(0.3).max(2.5).optional(),
          /** The direction they face before anyone talks (then they turn to the speaker). */
          facing: z.enum(["left", "right"]).optional(),
          pose: z.enum(STICK_POSES).optional(),
          /** Where a starting `point` aims, in frame pixels. */
          target: z.tuple([z.number(), z.number()]).optional(),
          expression: z.enum(STICK_EXPRESSIONS).optional(),
          look: lookSchema.optional(),
          hold: holdSchema.optional(),
          /** Walk on from a side (or drop in from the top) on a beat. */
          enter: z
            .object({
              at: anchorSchema,
              from: z.enum(["left", "right", "top"]).optional(),
            })
            .optional(),
          /** Walk off to a side on a beat. */
          exit: z
            .object({
              at: anchorSchema,
              to: z.enum(["left", "right"]).optional(),
              run: z.boolean().optional(),
            })
            .optional(),
        }),
      )
      .min(1)
      .max(6),
    /**
     * Beats: on `at`, character `who` takes a pose, changes expression, looks somewhere, walks to a
     * spot (`move`; `pose` "run" runs there), picks up or puts down a prop (`hold`, "none"), or says
     * something in a bubble (`say`, shown for `dur` seconds).
     */
    do: z
      .array(
        z
          .object({
            at: anchorSchema,
            who: castRef,
            pose: z.enum(STICK_POSES).optional(),
            /** `point`: where the arm aims, in frame pixels (a diagram box, a prop). */
            target: z.tuple([z.number(), z.number()]).optional(),
            expression: z.enum(STICK_EXPRESSIONS).optional(),
            look: lookSchema.optional(),
            move: spotSchema.optional(),
            hold: z.union([holdSchema, z.literal("none")]).optional(),
            say: z.string().min(1).max(60).optional(),
            dur: z.number().min(0.2).max(20).optional(),
          })
          .refine(
            (d) =>
              d.pose !== undefined ||
              d.expression !== undefined ||
              d.look !== undefined ||
              d.move !== undefined ||
              d.hold !== undefined ||
              d.say !== undefined,
            {
              message: "A cue needs pose, expression, look, move, hold or say",
            },
          ),
      )
      .max(80)
      .optional(),
    /** Things on the floor (or at a y): a server rack, a whiteboard, a desk, ... with effects on beats. */
    props: z
      .array(
        z.object({
          kind: z.enum([...STICK_PROPS, ...SKIT_PROPS]),
          x: z.number().min(-400).max(2320),
          /** The prop's bottom edge (default: the floor). */
          y: z.number().min(0).max(1080).optional(),
          scale: z.number().min(0.2).max(3).optional(),
          /** Drawn in front of the characters (a desk someone sits behind). */
          front: z.boolean().optional(),
          /** laptop, phone and sign: a word on the screen or the sign ("500", "DOWN"). */
          text: z.string().min(1).max(16).optional(),
          color: colorHex.optional(),
          /** whiteboard: handwritten lines, each on screen from the start or from its `at`. */
          lines: z
            .array(
              z.union([
                z.string().min(1).max(22),
                z.object({ text: z.string().min(1).max(22), at: anchorSchema }),
              ]),
            )
            .max(5)
            .optional(),
          in: anchorSchema.optional(),
          out: anchorSchema.optional(),
          /**
           * Effects: smoke, fire, sparks, shake, alarm (red, blinking), ok (green), glow, open (a
           * padlock or a door), off (dark), launch (a rocket), drive (a car drives off), rain (money).
           */
          fx: z
            .array(
              z.object({
                at: anchorSchema,
                type: z.enum([
                  "smoke",
                  "fire",
                  "sparks",
                  "shake",
                  "alarm",
                  "ok",
                  "glow",
                  "open",
                  "off",
                  ...SKIT_PROP_FX,
                ]),
                until: anchorSchema.optional(),
              }),
            )
            .max(8)
            .optional(),
        }),
      )
      .max(10)
      .optional(),
    /**
     * Freeze and label: on `at` the skit holds still and greys, and a card defines a term
     * (`kicker`, `term`, `text`) until `until` (or for `dur` seconds, default 3).
     */
    labels: z
      .array(
        z
          .object({
            at: anchorSchema,
            until: anchorSchema.optional(),
            dur: z.number().min(0.5).max(15).optional(),
            term: z.string().min(1).max(28),
            text: z.string().min(1).max(140).optional(),
            kicker: z.string().min(1).max(28).optional(),
            x: z.number().optional(),
            y: z.number().optional(),
            color: colorHex.optional(),
            /** false: show the card without freezing the skit. */
            freeze: z.boolean().optional(),
            /**
             * Seconds of silence in the voice after the line `at` names, so the card can be
             * read; the freeze lasts until the voice goes on (unless `until` or `dur` say).
             * `at` must name a line ({ "line": 2, "word": "cache" }).
             */
            pause: z.number().min(0.3).max(10).optional(),
          })
          .refine(
            (l) =>
              l.pause === undefined ||
              (typeof l.at === "object" && l.at.line !== undefined),
            { message: "A label with pause needs an at on a line" },
          ),
      )
      .max(6)
      .optional(),
    /**
     * Two-character actions (M7.3): on `at`, `who` and `with` step together, face each other and
     * do it: "hand-over" (`item` passes from who to with), "high-five", "handshake", "push"
     * (`fall`: with falls over), "hug", "call" (a phone call in split view; both keep their
     * places) or "table" (both sit at one table between them). Lasts until `until` (or `dur`
     * seconds; a call or a table lasts the scene). `x`: where they meet (default halfway).
     */
    actions: z
      .array(
        z
          .object({
            at: anchorSchema,
            type: z.enum(SKIT_ACTIONS),
            who: castRef,
            with: castRef,
            until: anchorSchema.optional(),
            dur: z.number().min(0.3).max(60).optional(),
            item: holdSchema.optional(),
            x: z.number().min(100).max(1820).optional(),
            fall: z.boolean().optional(),
          })
          .refine((a) => a.who !== a.with, {
            message: "An action needs two different characters",
          }),
      )
      .max(12)
      .optional(),
    /**
     * Meme reactions (M7.5), each on `at` for `dur` seconds: "big-eyes" (the camera punches in
     * on `who`'s face and the eyes go huge), "sweat" (a slow push-in and a big drop of sweat),
     * "record-scratch" (the picture freezes and a card says `text`, default "Yep, that's me.",
     * with an arrow at `who`), "shake" (the camera shakes) or "speed-lines" (lines rush in
     * around `who`, or the middle without one).
     */
    reactions: z
      .array(
        z.object({
          at: anchorSchema,
          type: z.enum(SKIT_REACTIONS),
          who: castRef.optional(),
          dur: z.number().min(0.3).max(6).optional(),
          text: z.string().min(1).max(40).optional(),
        }),
      )
      .max(8)
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal("learning"),
    largeObjects: z.boolean().optional(),
    activity: learningSchema,
    answer: z.string().max(200),
    revealAt: anchorSchema,
    w: z.number().min(200).max(1920),
  }),
  recipeSchema,
]);

export const composeSchema = z.object({
  physics: physicsCueSchema.extend({ reduced: z.boolean().optional() }).optional(),
  /** Inset the authored landscape layout as a unit, leaving the HUD and captions full size. */
  contentScale: z.number().min(0.75).max(1).optional(),
  /**
   * The backdrop: "desk" (a lamp-lit wooden table with a cup and a pen), "dark", "night", "blueprint",
   * "sea", "paper" (light: write dark text on it), "mesh" (soft colour fields), "studio" (a lit
   * seamless backdrop), "data-grid" (a perspective grid floor), "ambient" (drifting orbs), or a stickman set ("office", "server-room", "coffee-shop", "street", "stage") whose floor
   * line is `floor` (default 820, where a skit stands).
   */
  set: z
    .object({
      type: z.enum([
        "desk",
        "dark",
        "night",
        "blueprint",
        "sea",
        ...STICK_SETS,
        ...SKIT_SETS,
        ...EXTRA_SETS,
        ...PACK_SETS,
      ]),
      /** satisfying: the loop (marbles, runner or slime); calm: aurora, rain, stars or waves. */
      kind: z
        .enum([
          "marbles",
          "runner",
          "slime",
          "aurora",
          "rain",
          "stars",
          "waves",
        ])
        .optional(),
      /**
       * Vary the look per scene without hand edits: true picks a backdrop (night, mesh, studio,
       * data-grid, ambient, blueprint), a tint and glows from the scene's number; a list of
       * backdrops picks from those. The episode's `rotate` does the same for every scene on a
       * plain set (dark, night, blueprint) that does not say `rotate: false`.
       */
      rotate: rotateSchema.optional(),
      /** sea: the horizon's y (default 432). */
      horizon: z.number().min(100).max(900).optional(),
      /** A stickman set's floor line (y, default 820). */
      floor: z.number().min(300).max(1060).optional(),
      /** office: leave out the window or the wall clock (room for a title or a diagram). */
      window: z.boolean().optional(),
      clock: z.boolean().optional(),
      /**
       * More backdrops that fade in over this one on beats, each above the one before: [{ at, dur, type, ...}]
       * (a desk, a dusk sea, the desk again). Each takes the fields of its own type; `sky` beats do not run.
       */
      then: z
        .array(
          z.object({
            at: anchorSchema,
            dur: z.number().min(0.1).max(10).optional(),
            type: z.enum([
              "desk",
              "dark",
              "night",
              "blueprint",
              "sea",
              ...STICK_SETS,
              ...SKIT_SETS,
              ...EXTRA_SETS,
              ...PACK_SETS,
            ]),
            kind: z
              .enum([
                "marbles",
                "runner",
                "slime",
                "aurora",
                "rain",
                "stars",
                "waves",
              ])
              .optional(),
            tint: z.string().max(10).optional(),
            grid: z.boolean().optional(),
            lines: z.boolean().optional(),
            horizon: z.number().min(100).max(900).optional(),
            vignette: z.number().min(0).max(1).optional(),
            cup: z
              .union([
                z.literal(false),
                z.object({ x: z.number(), y: z.number() }),
              ])
              .optional(),
            pen: z
              .union([
                z.literal(false),
                z.object({ x: z.number(), y: z.number() }),
              ])
              .optional(),
          }),
        )
        .max(4)
        .optional(),
      /** night: the centre colour (navy, blue, violet, warm, green, rose, ink or #hex). */
      tint: z.string().max(10).optional(),
      grid: z.boolean().optional(),
      /** desk: how dark the corner vignette is, 0 (none) to 1 (default). */
      vignette: z.number().min(0).max(1).optional(),
      lines: z.boolean().optional(),
      /**
       * night: the sky lightens behind everything: "dawn" or "day" from the start, or keyframes
       * [{ at, to: "night" | "dawn" | "day", dur }] that blend over `dur` seconds (default 2.5).
       */
      sky: z
        .union([
          z.enum(["night", "dawn", "day"]),
          z
            .array(
              z.object({
                at: anchorSchema,
                to: z.enum(["night", "dawn", "day"]),
                dur: z.number().min(0.1).max(20).optional(),
              }),
            )
            .max(6),
        ])
        .optional(),
      glows: z
        .array(
          z.object({
            x: z.number(),
            y: z.number(),
            w: z.number().optional(),
            h: z.number().optional(),
            color: colorSchema.optional(),
            opacity: z.number().min(0).max(1).optional(),
          }),
        )
        .max(6)
        .optional(),
      cup: z
        .union([z.literal(false), z.object({ x: z.number(), y: z.number() })])
        .optional(),
      pen: z
        .union([z.literal(false), z.object({ x: z.number(), y: z.number() })])
        .optional(),
    })
    .default({ type: "dark" }),
  /**
   * In a 9:16 or 1:1 episode, how this 16:9 scene sits in the frame: `scale`
   * (default: fit the width; 1 for a skit) and the stage point at the centre.
   */
  reframe: z
    .object({
      scale: z.number().min(0.3).max(2).optional(),
      focus: z.tuple([z.number(), z.number()]).optional(),
    })
    .optional(),
  /** Camera keyframes for the "world" layer; the first one is the opening framing. */
  camera: z
    .array(
      z.object({
        at: anchorSchema.optional(),
        zoom: z.number().min(0.3).max(4).default(1),
        focus: z.tuple([z.number(), z.number()]).optional(),
        dur: z.number().min(0.1).max(30).optional(),
      }),
    )
    .max(12)
    .default([]),
  /** Optional generated movement for this scene. */
  motionFlow: sceneFlowSchema.optional(),
  steadyCamera: z.boolean().optional(),
  parallax: z.boolean().optional(),
  /** The world point the camera is centred on at zoom 1. */
  cameraAnchor: z.tuple([z.number(), z.number()]).optional(),
  elements: z.array(elementSchema).max(40).default([]),
  /** Display elements cued at the opening immediately. Later cues still animate. */
  immediate: z.boolean().optional(),
  fadeIn: z.number().min(0).max(3).optional(),
  fadeOut: z.number().min(0).max(3).optional(),
  /**
   * The way into this scene from the one before: "fade" (through black, the default), "cut",
   * "whip" (a fast blurred slide), "wipe" (a colour panel sweeps across; `color`),
   * "zoom-through" (the camera flies through into this scene) or "match" (a shared element,
   * the same type and text in both scenes or `from`/`to` element indexes, glides from its old
   * place to its new one). `dur` is the seconds each side of the cut takes.
   */
  transition: z
    .union([
      z.enum(TRANSITIONS),
      z.object({
        type: z.enum(TRANSITIONS),
        continuous: z.boolean().optional(),
        dur: z.number().min(0.1).max(2).optional(),
        color: colorSchema.optional(),
        from: z.number().int().min(0).optional(),
        to: z.number().int().min(0).optional(),
      }),
    ])
    .optional(),
  seed: z.number().int().optional(),
});

export type ComposeSpec = z.infer<typeof composeSchema>;
export type ComposeElement = z.infer<typeof elementSchema>;
