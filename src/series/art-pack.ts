import { z } from "zod";
const id = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const ink = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const coord = z.number().int().min(0).max(95);
const dim = z.number().int().min(1).max(96);
const shape = z.strictObject({
  shape: z.enum(["rect", "ellipse"]).describe("Filled rectangle or ellipse."),
  x: coord.describe("Left in the 96 pixel design."),
  y: coord.describe("Top in the 96 pixel design."),
  w: dim.describe("Width in pixels."),
  h: dim.describe("Height in pixels."),
  color: ink.describe("Six-digit fill color."),
});
const asset = z.strictObject({
  id: id.describe("Unique graphic ID."),
  name: z.string().trim().min(1).max(60).describe("Graphic title."),
  ref: id.optional().describe("Use a bundled graphic or another entry's ID."),
  shapes: z
    .array(shape)
    .min(1)
    .max(16)
    .optional()
    .describe("Original shapes on a 96 by 96 transparent canvas."),
});
export const artPackSchema = z.strictObject({
  version: z.literal(1).describe("Pinned artwork manifest version."),
  id: id.describe("Stable art pack ID."),
  license: z
    .enum(["MIT", "CC0-1.0", "CC-BY-4.0"])
    .describe("License of the contributed artwork."),
  attribution: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .describe("Contributor credit."),
  assets: z
    .array(asset)
    .min(1)
    .max(32)
    .describe("Up to 32 reusable graphics or references."),
});
export type ArtPack = z.infer<typeof artPackSchema>;
