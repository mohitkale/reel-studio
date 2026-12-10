import { z } from "zod";
import type { CharacterBundle } from "./character";
const layer = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/);
export const roles = [
  "body",
  "head",
  "arm",
  "leg",
  "eyes",
  "mouth",
  "decoration",
] as const;
export const rigAction = z.enum([
  "hold",
  "move",
  "wave",
  "walk",
  "blink",
  "speak",
  "point",
]);
export const rigPartSchema = z.strictObject({
  layer: layer.describe("Layer ID in the character bundle."),
  role: z.enum(roles).describe("Animated body part."),
  parent: layer
    .optional()
    .describe("Optional parent layer for inherited transforms."),
  pivot: z
    .tuple([z.number().min(0).max(128), z.number().min(0).max(128)])
    .describe("Joint x and y on the 128-pixel image."),
});
export const rigSchema = z.strictObject({
  character: z
    .string()
    .regex(/^char-[a-f0-9]{24}$/)
    .describe("Content ID of the character."),
  parts: z
    .array(rigPartSchema)
    .max(12)
    .describe("Ordered part mapping. Flat art uses no joints."),
});
export const rigCuesSchema = z
  .array(
    z.strictObject({
      who: z
        .string()
        .regex(/^[a-z][a-z0-9-]{0,23}$/)
        .describe("Cast member performing the action."),
      action: rigAction.describe("Named rig action."),
      line: z.number().int().min(0).max(39).describe("Zero-based line cue."),
      seconds: z
        .number()
        .min(0.15)
        .max(10)
        .describe("Action duration in seconds."),
    }),
  )
  .max(24);
export type Rig = z.infer<typeof rigSchema>;
export function mappedRig(bundle: CharacterBundle): Rig {
  const pivots: Record<string, [number, number]> = {
    arm: [84, 66],
    leg: [54, 88],
    head: [64, 64],
    eyes: [64, 44],
    mouth: [64, 54],
    body: [64, 82],
  };
  return {
    character: bundle.id,
    parts:
      bundle.layers.length === 1
        ? []
        : bundle.layers.map((l) => ({
            layer: l.id,
            role: roles.find((r) => r === l.id) ?? "decoration",
            pivot: pivots[l.id] ?? [64, 64],
          })),
  };
}
export function rigCapabilities(rig: Rig) {
  const needed = {
    wave: "arm",
    walk: "leg",
    blink: "eyes",
    speak: "mouth",
    point: "arm",
  } as const;
  return rigAction.options.filter(
    (a) =>
      a === "hold" ||
      a === "move" ||
      rig.parts.some((p) => p.role === needed[a]),
  );
}
export function rigProblem(rig: Rig, bundle: CharacterBundle | undefined) {
  if (!bundle) return "character: Bundle is missing.";
  if (bundle.layers.length === 1 && rig.parts.length)
    return "parts: Flat artwork supports cutout movement only.";
  const byId = new Map(rig.parts.map((p) => [p.layer, p]));
  for (const [i, p] of rig.parts.entries()) {
    const prefix = "parts/" + i + "/";
    if (rig.parts.findIndex((q) => q.layer === p.layer) !== i)
      return prefix + "layer: Duplicate layer binding.";
    if (!bundle.layers.some((l) => l.id === p.layer))
      return prefix + "layer: Layer is missing.";
    let cursor = p.parent;
    const seen = new Set([p.layer]);
    while (cursor) {
      if (seen.has(cursor)) return prefix + "parent: Cyclic parent.";
      seen.add(cursor);
      const parent = byId.get(cursor);
      if (!parent) return prefix + "parent: Parent is missing.";
      cursor = parent.parent;
    }
  }
}
