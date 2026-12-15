import { z } from "zod";

export const promoFile = z
  .string()
  .regex(/^media\/[a-zA-Z0-9_-][\w .-]{0,150}\.(mp4|webm|png|jpe?g|webp)$/i);
const fraction = z.number().min(0).max(1);
export const promoPin = z.strictObject({
  file: promoFile.describe("File already imported into this episode."),
  sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .describe("Approved content digest."),
  width: z
    .number()
    .int()
    .positive()
    .max(4096)
    .describe("Displayed width in pixels."),
  height: z
    .number()
    .int()
    .positive()
    .max(4096)
    .describe("Displayed height in pixels."),
  duration: z
    .number()
    .min(0)
    .max(120)
    .describe("Clip seconds or zero for a still."),
  rotation: z
    .union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
    .describe("Display rotation in degrees."),
  audio: z.boolean().describe("Whether the source has an audio stream."),
});
export const promoClip = promoPin.extend({
  scene: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/)
    .describe("Opening or demo key."),
  start: z.number().min(0).max(120).describe("First visible second."),
  end: z
    .number()
    .min(0)
    .max(120)
    .describe("Exclusive end, or zero for still images."),
  fit: z
    .enum(["contain", "cover"])
    .describe("Show the entire image or fill and crop."),
  focus: z
    .tuple([fraction, fraction])
    .describe("Focus as fractions of displayed width and height."),
  volume: fraction
    .optional()
    .describe("Imported track volume. Muted unless positive."),
  fallback: z
    .boolean()
    .optional()
    .describe(
      "Explicitly use the generated step while retaining the approved file details.",
    ),
  credit: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .describe("Author and license or ownership."),
});
export type PromoClip = z.infer<typeof promoClip>;
export const inspectPromo = z.strictObject({
  id: z.string().regex(/^ep_[a-z0-9]{10}$/),
  promoFile,
});
export const promoBox = (opening: boolean) =>
  opening
    ? { x: 690, y: 76, w: 540, h: 304 }
    : { x: 260, y: 215, w: 1400, h: 525 };
export function cropNote(c: PromoClip, opening: boolean) {
  const box = promoBox(opening),
    scale = Math.max(box.w / c.width, box.h / c.height);
  if (
    c.fit === "cover" &&
    (scale * c.width > box.w + 1 || scale * c.height > box.h + 1)
  ) {
    const [x, y] = c.focus;
    return Math.min(x, 1 - x, y, 1 - y) < 0.12
      ? "Focus is near a cropped edge. Choose contain to keep the face safe."
      : "Crop trims the outside edges. Check the focus or use contain.";
  }
}
