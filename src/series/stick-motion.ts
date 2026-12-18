import { storyIds } from "./stick-stories";
import { z } from "zod";

const seconds = z.number().min(0).max(600);
const actor = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const point = z.tuple([
  z.number().min(0).max(1920),
  z.number().min(0).max(1080),
]);
export const trackSchema = z.strictObject({
  actor,
  gait: z.enum(["careful", "brisk", "bounce"]).optional(),
  walk: z
    .strictObject({
      at: seconds,
      x: z.number().min(0).max(1920),
      duration: z.number().min(0.3).max(30),
    })
    .optional(),
  reach: z
    .strictObject({
      at: seconds,
      target: point,
      duration: z.number().min(0.3).max(30),
    })
    .optional(),
});
export const tracksSchema = z
  .array(trackSchema)
  .min(1)
  .max(6)
  .refine(
    (items) => new Set(items.map((t) => t.actor)).size === items.length,
    "Choose one track per actor.",
  );
export const stickSchema = z.strictObject({
  auto: z
    .boolean()
    .optional()
    .describe("Override pack.autoStories here. Explicit stories always win."),
  camera: z
    .enum(["follow", "shoulder", "close", "object", "hold"])
    .optional()
    .describe(
      "Track the lead, frame their partner over the shoulder, punch in, follow a prop or hold still.",
    ),
  focus: point.optional().describe("Object focus on the 1920 × 1080 stage."),
  cut: z.enum(["cut", "whip", "zoom-through"]).optional(),
  story: z
    .enum(storyIds)
    .optional()
    .describe("Local choreography. Use actor to choose the lead."),
  actor: actor.optional(),
  tracks: tracksSchema
    .optional()
    .describe(
      "One motion track per onstage actor. Scene seconds and 1920 × 1080 stage coordinates.",
    ),
});
export type StickPlan = z.infer<typeof stickSchema>;
