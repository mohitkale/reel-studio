import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const x = z.number().min(0).max(1920).describe("Horizontal stage position in pixels from the left.");
const y = z.number().min(-480).max(890).describe("Vertical stage position in pixels from the top. The floor is at 880.");
const velocity = z.number().min(-1800).max(1800);
const size = z.number().min(20).max(760);

const body = z.strictObject({
  id: id.describe("Unique name for contacts and joints."), x, y,
  shape: z.enum(["ball", "crate", "tile", "plank", "wheel"]).describe("Shape and appearance of the prop."),
  width: size.optional().describe("Width in pixels. Use the diameter for balls and wheels."),
  height: size.optional().describe("Height of rectangular props in pixels."),
  angle: z.number().min(-360).max(360).optional().describe("Starting rotation in degrees clockwise."),
  vx: velocity.optional().describe("Horizontal speed in pixels per second. Positive moves right."),
  vy: velocity.optional().describe("Vertical speed in pixels per second. Negative moves up."),
  spin: z.number().min(-720).max(720).optional().describe("Starting rotation speed in degrees per second."),
  fixed: z.boolean().optional().describe("Keep this prop anchored when hit."),
  density: z.number().min(.1).max(10).optional().describe("Mass per area relative to the default material."),
  bounce: z.number().min(0).max(.95).optional().describe("Restitution on impact. Higher values rebound farther."),
  color: z.string().regex(/^#[a-f0-9]{6}$/i).optional().describe("Fill color as a six-digit hex value with a leading #."),
});

// Pin to a point in stage space, or tether the centers of two props.
const member = id.describe("Name of the body to tether.");
const length = z.number().min(0).max(1500).optional()
  .describe("Rest length in pixels. Omit for the initial distance or use zero for a pivot.");
const joint = z.union([
  z.strictObject({ body:member, x, y, length }),
  z.strictObject({ body:member, other:id.describe("Name of the second body."), length }),
]);

export const worldPresets = ["chain", "pendulum", "catapult", "custom", "clear"] as const;
const timing = {
  at: z.number().min(0).max(24).optional().describe("Release time in seconds after the cut."),
  gravity: z.number().min(.2).max(3).optional().describe("Downward acceleration setting. Defaults to 1.45."),
  speed: z.number().min(.35).max(1.5).optional().describe("Playback speed of the simulation. Use 1 for normal speed."),
};
export const worldPhysics = z.discriminatedUnion("preset",[
  z.strictObject({preset:z.enum(["chain","pendulum","catapult"]).describe("Ready-made prop arrangement."), ...timing}),
  z.strictObject({preset:z.literal("clear").describe("Remove the previous physical props.")}),
  z.strictObject({
    preset:z.literal("custom").describe("Build the arrangement from bodies and joints."), ...timing,
    bodies:z.array(body).min(1).max(24).describe("Named bodies to place on the stage."),
    joints:z.array(joint).max(12).optional().describe("Pin a body to a fixed point or connect two different bodies."),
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

export const ground = 880;
export const dimensions = {
  ball: [100,100], wheel: [126,126], plank: [400,38], crate: [120,120], tile: [36,172],
} as const;

export function layout(cue: WorldPhysics): { bodies: PropBody[]; joints: PropJoint[] } {
  switch (cue.preset) {
    case "chain":
      return {
        bodies: [
          {id:"ball", shape:"ball", x:450, y:830, vx:910, spin:540, density:2},
          ...Array.from({length:10}, (_,i): PropBody => ({
            id:"tile"+i, shape:"tile", x:710+76*i, y:ground-85-i*4, height:170+i*8,
          })),
        ], joints:[],
      };
    case "pendulum":
      return {
        bodies: [
          {id:"weight", shape:"wheel", width:150, x:530, y:350, density:4},
          ...Array.from({length:9}, (_,i): PropBody => ({
            id:"box"+i, shape:"crate", x:1150+i%3*124, y:820-Math.floor(i/3)*121,
          })),
        ], joints:[{body:"weight",x:1040,y:118}],
      };
    case "catapult":
      return {
        bodies:[
          {id:"lever",shape:"plank",x:960,y:713,width:690,height:42},
          {id:"weight",shape:"crate",x:708,y:120,width:160,height:160,density:5},
          {id:"ball",shape:"ball",x:1220,y:641,bounce:.63},
        ], joints:[{body:"lever",x:960,y:713,length:0}],
      };
    case "custom": return {bodies:cue.bodies,joints:cue.joints ?? []};
    case "clear": return {bodies:[],joints:[]};
  }
}
