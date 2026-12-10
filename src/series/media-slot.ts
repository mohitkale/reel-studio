import { z } from "zod";
export const slotSchema = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,39}$/)
    .describe("Stable media slot name."),
  fallback: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,79}$/)
    .describe("Bundled art ID displayed when creator media is absent."),
  file: z
    .string()
    .max(160)
    .regex(
      /^media\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(png|jpg|jpeg|webp|gif|mp4|webm)$/i,
    )
    .optional()
    .describe("Optional local file within the episode media folder."),
  strict: z
    .boolean()
    .optional()
    .describe("Require the specified local creator media before rendering."),
  credit: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .optional()
    .describe("Creator attribution for the supplied file."),
  fit: z
    .enum(["cover", "contain"])
    .optional()
    .describe("Crop to fill or display the entire picture."),
  focus: z
    .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
    .optional()
    .describe("Horizontal and vertical focal point from zero to one."),
  box: z
    .tuple([
      z.number().min(0).max(1860),
      z.number().min(0).max(1020),
      z.number().min(60).max(1920),
      z.number().min(60).max(1080),
    ])
    .optional()
    .describe("Stage rectangle as left, top, width and height in pixels."),
  start: z
    .number()
    .min(0)
    .max(3600)
    .optional()
    .describe("Source clip offset in seconds."),
});
