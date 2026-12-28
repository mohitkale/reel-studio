import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const x = z.number().min(0).max(1920);
const y = z.number().min(-480).max(890);
const velocity = z.number().min(-1800).max(1800);
const size = z.number().min(20).max(760);

const body = z.strictObject({
  id, x, y,
  shape: z.enum(["ball", "crate", "tile", "plank", "wheel"]),
  width: size.optional().describe("Width in pixels. Use the diameter for balls and wheels."),
  height: size.optional().describe("Height of rectangular props in pixels."),
  angle: z.number().min(-360).max(360).optional(),
  vx: velocity.optional(), vy: velocity.optional(),
  spin: z.number().min(-720).max(720).optional(),
  fixed: z.boolean().optional(),
  density: z.number().min(.1).max(10).optional(),
  bounce: z.number().min(0).max(.95).optional(),
  color: z.string().regex(/^#[a-f0-9]{6}$/i).optional(),
});

// Pin to a point in stage space, or tether the centers of two props.
const joint = z.union([
  z.strictObject({ body:id, x, y, length:z.number().min(0).max(1500).optional() }),
  z.strictObject({ body:id, other:id, length:z.number().min(0).max(1500).optional() }),
]);

export const worldPresets = ["chain", "pendulum", "catapult", "custom", "clear"] as const;
const timing = {
  at: z.number().min(0).max(24).optional().describe("Release time in seconds after the cut."),
  gravity: z.number().min(.2).max(3).optional(),
  speed: z.number().min(.35).max(1.5).optional(),
};
export const worldPhysics = z.discriminatedUnion("preset",[
  z.strictObject({preset:z.enum(["chain","pendulum","catapult"]), ...timing}),
  z.strictObject({preset:z.literal("clear")}),
  z.strictObject({
    preset:z.literal("custom"), ...timing,
    bodies:z.array(body).min(1).max(24),
    joints:z.array(joint).max(12).optional(),
  }),
]).superRefine((cue,ctx)=>{
  if (cue.preset !== "custom") return;
  const ids = new Set(cue.bodies.map(b=>b.id));
  if (ids.size !== cue.bodies.length)
    ctx.addIssue({code:"custom",path:["bodies"],message:"Body IDs must be unique."});
  for (const [i,j] of (cue.joints ?? []).entries())
    if (!ids.has(j.body) || ("other" in j && (j.body===j.other || !ids.has(j.other))))
      ctx.addIssue({code:"custom",path:["joints",i],message:"Choose existing, distinct bodies for a joint."});
});
export type WorldPhysics = z.infer<typeof worldPhysics>;
export type PropBody = z.infer<typeof body>;
export type PropJoint = z.infer<typeof joint>;
