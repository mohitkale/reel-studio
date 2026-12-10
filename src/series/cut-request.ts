import { z } from "zod";
import { SERIES_PLATFORMS } from "./platforms";
const slug = z.string().min(1).max(80);
export const cutRequestSchema = z.strictObject({
  master: z.record(z.string(), z.unknown()),
  sourceRevision: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  name: slug,
  scenes: z.array(slug).min(2).max(90),
  aspect: z.enum(["9:16", "1:1", "16:9"]),
  platform: z.enum(SERIES_PLATFORMS).optional(),
  translation: z
    .strictObject({
      language: z.literal("es"),
      voiceId: z.string().regex(/^e[fm]_[a-z0-9_]+$/),
      castVoices: z
        .record(z.string(), z.string().regex(/^e[fm]_[a-z0-9_]+$/))
        .optional(),
      lines: z
        .array(
          z.strictObject({
            text: z.string().min(1).max(600),
            ipa: z.string().trim().min(1).max(490),
          }),
        )
        .min(1)
        .max(2000),
      screen: z
        .record(z.string().max(200), z.string().min(1).max(600))
        .optional(),
    })
    .optional(),
});
export const cutProvenanceSchema = z.object({
  name: slug,
  sourceRevision: z.string().length(64),
  kept: z.array(slug),
  removed: z.array(slug),
  remapped: z.number().int(),
  aspect: z.enum(["9:16", "1:1", "16:9"]),
  language: z.string().optional(),
});
