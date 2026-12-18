import { storyIds } from "./stick-stories";
import { z } from "zod";

const seconds = z
  .number()
  .min(0)
  .max(600)
  .describe("Time from the scene start in seconds.");
const actor = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const point = z.tuple([
  z.number().min(0).max(1920),
  z.number().min(0).max(1080),
]);
export const restAngles = {
  aF: 18,
  eF: 10,
  aB: -18,
  eB: 5,
  hF: 12,
  kF: -5,
  hB: -6,
  kB: -9,
  lean: 0,
  head: 0,
};
export const joints = Object.keys(restAngles) as (keyof typeof restAngles)[];
const angle = z.number().min(-180).max(180).describe("Joint angle in degrees.");
export const poseKey = z.strictObject({
  at: seconds,
  ease: z
    .enum(["linear", "smooth", "hold"])
    .describe("Interpolation from this pose to the next."),
  aF: angle,
  eF: angle,
  aB: angle,
  eB: angle,
  hF: angle,
  kF: angle,
  hB: angle,
  kB: angle,
  lean: angle,
  head: angle,
});
export type PoseKey = z.infer<typeof poseKey>;
export function samplePose(keys: PoseKey[], at: number): PoseKey {
  const index = keys.findIndex((k) => k.at > at);
  const a = keys[index < 0 ? keys.length - 1 : Math.max(0, index - 1)] ?? {
    at: 0,
    ease: "smooth" as const,
    ...restAngles,
  };
  const b = keys[index] ?? a;
  const u = b === a ? 0 : (at - a.at) / (b.at - a.at);
  const q =
    a.ease === "hold" ? 0 : a.ease === "smooth" ? u * u * (3 - 2 * u) : u;
  const result = { ...a, at };
  for (const joint of joints)
    result[joint] = a[joint] + (b[joint] - a[joint]) * q;
  return result;
}
export const trackSchema = z.strictObject({
  keys: z
    .array(poseKey)
    .min(1)
    .max(48)
    .refine(
      (keys) => keys.every((k, i) => !i || k.at > keys[i - 1].at),
      "Use increasing key times.",
    )
    .optional()
    .describe(
      "Scene seconds. Degrees for arms a, elbows e, hips h, knees k, front F or back B. Ease governs the next interval.",
    ),
  actor: actor.describe("Onstage character ID for this track."),
  gait: z
    .enum(["careful", "brisk", "bounce"])
    .optional()
    .describe("Walk stride and foot lift."),
  walk: z
    .strictObject({
      at: seconds,
      x: z
        .number()
        .min(0)
        .max(1920)
        .describe("Destination on the stage in pixels."),
      duration: z
        .number()
        .min(0.3)
        .max(30)
        .describe("Walk duration in seconds."),
    })
    .optional()
    .describe("Walk to a stage position."),
  reach: z
    .strictObject({
      at: seconds,
      target: point.describe("Front hand target in stage pixels."),
      duration: z
        .number()
        .min(0.3)
        .max(30)
        .describe("Reach and return duration in seconds."),
    })
    .optional()
    .describe("Pin the hand to a target then release."),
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
  cut: z
    .enum(["cut", "whip", "zoom-through"])
    .optional()
    .describe("Transition into the shot."),
  story: z
    .enum(storyIds)
    .optional()
    .describe("Local choreography. Use actor to choose the lead."),
  actor: actor
    .optional()
    .describe("Lead character ID. Defaults to the first speaker."),
  tracks: tracksSchema
    .optional()
    .describe(
      "One motion track per onstage actor. Scene seconds and 1920 × 1080 stage coordinates.",
    ),
});
export type StickPlan = z.infer<typeof stickSchema>;
