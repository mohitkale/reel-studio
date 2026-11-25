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
  ]),
  z.string().regex(/^#[0-9a-fA-F]{6}$/),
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
  enter: z.enum(["fade", "rise", "pop", "slam", "slide", "left"]).optional(),
};

const short = z.string().min(1).max(80);

export const elementSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("note"),
    w: z.number().min(100).max(1800).optional(),
    h: z.number().min(100).max(1000).optional(),
    title: short.optional(),
    items: z.array(short).max(8).default([]),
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
    type: z.literal("text"),
    text: z.string().min(1).max(300),
    font: z.enum(["display", "serif", "mono", "hand"]).optional(),
    size: z.number().min(12).max(400).optional(),
    color: colorSchema.optional(),
    w: z.number().min(50).max(1920).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
  }),
]);

export const composeSchema = z.object({
  /** The backdrop: "desk" (a lamp-lit wooden table with a cup and a pen) or "dark". */
  set: z
    .object({
      type: z.enum(["desk", "dark"]),
      cup: z
        .union([z.literal(false), z.object({ x: z.number(), y: z.number() })])
        .optional(),
      pen: z
        .union([z.literal(false), z.object({ x: z.number(), y: z.number() })])
        .optional(),
    })
    .default({ type: "dark" }),
  /** Camera keyframes for the "world" layer; the first one is the opening framing. */
  camera: z
    .array(
      z.object({
        at: anchorSchema.optional(),
        zoom: z.number().min(0.3).max(4).default(1),
        focus: z.tuple([z.number(), z.number()]).optional(),
        dur: z.number().min(0.1).max(10).optional(),
      }),
    )
    .max(12)
    .default([]),
  /** The world point the camera is centred on at zoom 1. */
  cameraAnchor: z.tuple([z.number(), z.number()]).optional(),
  elements: z.array(elementSchema).max(40).default([]),
  fadeIn: z.number().min(0).max(3).optional(),
  fadeOut: z.number().min(0).max(3).optional(),
  seed: z.number().int().optional(),
});

export type ComposeSpec = z.infer<typeof composeSchema>;
export type ComposeElement = z.infer<typeof elementSchema>;
