// Optional Storyboard v1 fields for the local Series compiler.
import { z } from "zod";

const castId = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const set = z.enum([
  "night",
  "blueprint",
  "desk",
  "office",
  "home",
  "coffee-shop",
  "classroom",
  "stage",
  "outdoors",
]);
export const packLookSchema = z.strictObject({
  set: set.optional(),
  accent: z
    .string()
    .regex(/^#[\da-fA-F]{6}$/)
    .optional(),
});
export const packSceneSchema = packLookSchema.extend({
  speaker: castId
    .optional()
    .describe("Cast id speaking this scene's narration."),
  additionalLines: z
    .array(
      z.strictObject({ speaker: castId, text: z.string().min(1).max(400) }),
    )
    .max(12)
    .optional(),
  compose: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Manual Series compose JSON, validated against the Series schema before saving.",
    ),
  locked: z
    .boolean()
    .optional()
    .describe("Retain this scene's manual edits when recompiling."),
  key: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
    .optional()
    .describe("Stable scene key for edits and reordering."),
});
export const seriesPackSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
  version: z.literal(1),
  profile: packLookSchema.optional(),
  cast: z
    .array(
      z.strictObject({
        id: castId,
        name: z.string().min(1).max(24),
        voiceId: z.string().regex(/^[a-z][fm]_[a-z0-9_]+$/),
        color: z
          .string()
          .regex(/^#[\da-fA-F]{6}$/)
          .optional(),
      }),
    )
    .min(1)
    .max(6)
    .optional(),
});
