/**
 * A series episode: everything the series engine needs to build and render
 * one episode of a series such as Glimpse. The JSON says what each scene is
 * (a series format filled from data, or a custom composition), what is said,
 * and the episode's on-screen furniture (series mark, HUD counters, glows).
 */
import { z } from "zod";

const sceneId = z
  .string()
  .regex(/^s\d{2}$/, 'Scene ids are "s01", "s02" and so on');

export const lineSchema = z.object({
  /** What the caption shows. */
  text: z.string().min(1).max(600),
  /** What the voice says, when it differs from the caption (pronunciation). */
  say: z.string().min(1).max(600).optional(),
});

const formatSchema = z.enum(["sting", "end", "custom"]);

export const sceneSchema = z
  .object({
    id: sceneId,
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
    format: formatSchema,
    /** custom: the scene composition, relative to the episode file. */
    src: z.string().min(1).optional(),
    /** Data a series format fills itself from (for example the sting's kicker and subtitle). */
    data: z.record(z.string(), z.unknown()).default({}),
    /** Seconds of silence before the first line and after the last. */
    lead: z.number().min(0).max(10).default(0.5),
    tail: z.number().min(0).max(30).default(0.7),
    lines: z.array(lineSchema).max(40).default([]),
  })
  .superRefine((scene, ctx) => {
    if (scene.format === "custom" && !scene.src)
      ctx.addIssue({ code: "custom", message: "A custom scene needs src" });
  });

const hudSchema = z.object({
  label: z.string().min(1).max(20),
  /** [scene, value] or [scene, value, seconds into the scene]; numbers count up. */
  keys: z.array(
    z.union([
      z.tuple([sceneId, z.union([z.number(), z.string()])]),
      z.tuple([sceneId, z.union([z.number(), z.string()]), z.number()]),
    ]),
  ),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
});

export const episodeSchema = z
  .object({
    version: z.literal(1),
    kind: z.literal("series-episode"),
    series: z.literal("glimpse"),
    episode: z.object({
      /** The series mark shown top left, for example "Glimpse · S1 · E01 · The Napkin". */
      mark: z.string().min(1).max(80),
      markFrom: sceneId.optional(),
      markTo: sceneId.optional(),
      noCaps: z.array(sceneId).default([]),
      hud: z.array(hudSchema).max(4).default([]),
      letterbox: z.boolean().optional(),
      /** Per-scene background glow colours: [colour, colour, opacity]. */
      glows: z
        .record(
          sceneId,
          z.tuple([z.string(), z.string(), z.number().optional()]),
        )
        .optional(),
    }),
    voice: z
      .object({
        voiceId: z.string().min(1).default("af_heart"),
        speed: z.number().min(0.7).max(1.3).default(1.04),
      })
      .default({ voiceId: "af_heart", speed: 1.04 }),
    scenes: z.array(sceneSchema).min(1).max(40),
  })
  .superRefine((ep, ctx) => {
    const ids = new Set(ep.scenes.map((s) => s.id));
    if (ids.size !== ep.scenes.length)
      ctx.addIssue({ code: "custom", message: "Scene ids must be unique" });
    const refs = [
      ep.episode.markFrom,
      ep.episode.markTo,
      ...ep.episode.noCaps,
      ...ep.episode.hud.flatMap((h) => h.keys.map((k) => k[0])),
      ...Object.keys(ep.episode.glows ?? {}),
    ].filter((r): r is string => Boolean(r));
    for (const ref of refs)
      if (!ids.has(ref))
        ctx.addIssue({
          code: "custom",
          message: `${ref} is referenced by the episode but is not one of its scenes`,
        });
  });

export type SeriesEpisode = z.infer<typeof episodeSchema>;
export type SeriesScene = z.infer<typeof sceneSchema>;

/** The episode's timing, in the shape the series kit reads (`window.TIMELINE`). */
export const timelineSchema = z.object({
  total: z.number().positive(),
  scenes: z.array(
    z.object({
      id: sceneId,
      slug: z.string(),
      start: z.number().min(0),
      dur: z.number().positive(),
      lines: z.array(
        z.object({
          n: z.number().int().min(0),
          text: z.string(),
          start: z.number().min(0),
          end: z.number().min(0),
        }),
      ),
    }),
  ),
});
export type SeriesTimeline = z.infer<typeof timelineSchema>;
