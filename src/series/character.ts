import { z } from "zod";
import { appearanceSchema } from "./continuity";
const id = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const characterRightsSchema = z.strictObject({
  license: z
    .enum(["MIT", "CC0-1.0", "CC-BY-4.0", "Creator-owned"])
    .describe("Rights to the original artwork."),
  attribution: z.string().trim().min(1).max(120).describe("Artist credit."),
});
export const characterSourceSchema = z.strictObject({
  name: z.string().trim().min(1).max(48).describe("Character name."),
  rights: characterRightsSchema.describe("Artist and rights."),
  source: z.discriminatedUnion("format", [
    z.strictObject({
      format: z.literal("svg"),
      content: z.string().min(1).max(65536),
    }),
    z.strictObject({
      format: z.literal("png"),
      content: z
        .string()
        .min(12)
        .max(175000)
        .regex(/^[a-zA-Z0-9+/]+=*$/),
    }),
    z.strictObject({
      format: z.literal("builtin"),
      appearance: appearanceSchema,
    }),
  ]),
});
const layer = z.strictObject({
  id: id.describe("Stable drawing layer name."),
  png: z
    .string()
    .min(12)
    .max(96000)
    .regex(/^[A-Za-z0-9+/]+=*$/)
    .describe("Local normalized 128-pixel PNG in base64."),
  hash: hash.describe("SHA-256 of decoded image bytes."),
});
export const characterBundleSchema = z.strictObject({
  version: z.literal(1).describe("Portable character bundle version."),
  id: z
    .string()
    .regex(/^char-[a-f0-9]{24}$/)
    .describe("Content-addressed character ID."),
  name: z.string().trim().min(1).max(48).describe("Character name."),
  rights: characterRightsSchema.describe("Artist and rights."),
  layers: z
    .array(layer)
    .min(1)
    .max(12)
    .describe("Ordered, flattened drawing layers."),
});
export type CharacterBundle = z.infer<typeof characterBundleSchema>;
