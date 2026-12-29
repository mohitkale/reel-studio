import { z } from "zod";

export const builds = ["regular", "slim", "broad"] as const;
export const hairstyles = ["bun", "quiff", "bob", "coils", "braids", "beanie"] as const;
export const wardrobes = ["hoodie", "sweater", "overalls", "varsity", "raincoat", "sailor"] as const;
export const species = ["kitten","chick","puppy","rabbit","fox","panda"] as const;
export const expressions = ["proud", "joy", "content", "curious", "uneasy", "shock", "squint", "flat", "angry", "tender"] as const;
export const poses = ["rest", "show", "sip", "listen", "inspect", "flinch", "brace", "shrug", "hug", "place"] as const;
export const framings = ["medium", "close", "insert", "reaction", "full", "sheet"] as const;
export const transitions = ["ease", "hold", "anticipate", "snap", "spring"] as const;
export const reveals = ["hidden", "ears", "peek", "up"] as const;
export const guestActions = ["look-left","look-right","blink","wave","hop","flutter"] as const;
export const effects = ["surprise", "splash", "hearts", "rattle", "shine"] as const;

const hex = z.string().regex(/^#[\da-f]{6}$/i);
export const modelSheet = z.strictObject({
  build: z.enum(builds).optional().describe("Torso and shoulder proportions. Defaults to regular."),
  hair: z.enum(hairstyles).describe("Hairstyle reused across this actor's storytime shots."),
  outfit: z.enum(wardrobes).describe("Clothing cut. The cast color supplies the fabric color."),
  hairColor: hex.optional().describe("Hair color in six-digit hex, including #."),
  accent: hex.optional().describe("Clip, collar or strap detail in six-digit hex, including #."),
  glasses: z.boolean().optional().describe("Add round glasses that follow the eyes."),
  freckles: z.boolean().optional().describe("Draw small marks on both cheeks."),
});

// A cel is optional local artwork. Never put user SVG, URLs or paths into
// the stage. A short, bounded PNG sequence is enough for replacement poses.
export const cel = z.string().min(60).max(180000).regex(/^iVBORw0KGgoAAAANSUhEUg[A-Za-z0-9+/]*={0,2}$/)
  .refine(value => {
    if (value.length % 4 || !/^[A-Za-z0-9+/]{32}/.test(value)) return false;
    const bytes = Uint8Array.from(atob(value.slice(0,32)), c=>c.charCodeAt(0));
    const header = new DataView(bytes.buffer);
    const width = header.getUint32(16), height = header.getUint32(20);
    return width>0 && width<=3840 && height>0 && height<=2160;
  }, "Choose a PNG up to 3840 × 2160.");
export const drawingKey = z.strictObject({
  at: z.number().min(0).max(29).describe("Time in seconds from the cut when this pose arrives. Start at zero."),
  pose: z.enum(poses).describe("Body pose, arm gesture and held prop position."),
  face: z.enum(expressions).describe("Eye, brow and mouth drawing. Speech follows the recorded line."),
  view: z.enum(["front","three-quarter","profile"]).optional().describe("Head angle. Defaults to three-quarter. Facing mirrors all three drawings."),
  look: z.enum(["prop","viewer","away","up"]).optional().describe("Gaze target. Defaults to the held object."),
  motion: z.enum(transitions).optional().describe("How to enter this drawing. Hold keeps the previous pose until this key."),
  reveal: z.enum(reveals).optional().describe("How far the animal rises from the prop. Defaults to hidden."),
  squeeze: z.number().min(0).max(1).optional().describe("Grip pressure for the lead’s mug or box, from a light touch to a firm squeeze."),
  effect: z.enum(effects).optional().describe("Short visual accent at this key. Splash leaves foam until the next cut."),
  sound: z.enum(["clink","purr","pop","splash","squeak","rustle","ring","thud"]).optional().describe("Locally synthesized effect triggered on this key."),
  cel: cel.optional().describe("Optional base64 PNG of your own full 16:9 illustration. Replaces the stage until the next key."),
});
export const supportingKeys = z.array(drawingKey.omit({cel:true, reveal:true, squeeze:true})).min(1).max(24)
  .superRefine((keys,ctx)=>{
    keys.forEach(({at},i)=>{
      if(i===0 ? at!==0 : at<=keys[i-1]!.at)
        ctx.addIssue({code:"custom",path:[i,"at"],message:"Start at zero and give each drawing a later time."});
    });
  });

export const guestKey=z.strictObject({
  at:z.number().min(0).max(29).describe("Seconds from the cut, independent of the human drawings."),
  action:z.enum(guestActions).describe("Turn the gaze, blink, wave, hop away from a support or flutter for extra lift."),
  vx:z.number().min(-950).max(950).optional().describe("Hop velocity across the stage in pixels per second. Negative goes left."),
  vy:z.number().min(-900).max(-120).optional().describe("Upward hop velocity, in pixels per second."),
});
const guest=z.strictObject({
  x:z.number().min(64).max(1856).optional().describe("Start on the floor here in full framing with prop none. Otherwise start inside the mug or box."),
  mass:z.number().min(.08).max(2).optional().describe("Guest mass in hand units."),
  bounce:z.number().min(0).max(.75).optional().describe("Guest restitution on landing."),
  keys:z.array(guestKey).max(16).optional().describe("Time the animal separately. Hop leaves the container and flutter adds lift."),
});
const stageAnimal=guest.extend({
  id:z.string().regex(/^[a-z][a-z0-9-]{0,23}$/).describe("Stable ID for this animal in the shot."),
  species:z.enum(species).describe("Animal design and articulated body."),
  x:guest.shape.x.unwrap().describe("Floor position from the left of the full stage, in pixels."),
  scale:z.number().min(.65).max(1.6).optional().describe("Animal size relative to the default."),
});
const dynamics=z.strictObject({
  mass:z.number().min(.2).max(5).optional().describe("Held object mass in units of one hand. Higher values add more lag."),
  bounce:z.number().min(0).max(.9).optional().describe("Restitution after contact, from zero to 0.9."),
  releaseAt:z.number().min(.1).max(29).optional().describe("Open the hands this many seconds after the cut. The object keeps moving under gravity."),
});
export const storyShot = z.strictObject({
  set: z.enum(["kitchen","study"]).describe("Background for this illustrated acting shot."),
  framing: z.enum(framings).describe("Choose a medium shot, close-up, prop insert, facial reaction, full-body ensemble or a six-pose reference sheet."),
  facing: z.enum(["left","right"]).optional().describe("Mirror a portrait. In full framing this is the lead’s default orientation."),
  prop: z.enum(["mug","box","pot","none"]).describe("Object illustrated with the lead. Use none to leave both hands free for gestures or physics."),
  dynamics: dynamics.optional().describe("Tune the automatic Matter.js grip for a mug or box. Leave out releaseAt to carry through the cut."),
  ballArt: z.enum(["basketball","yarn","clock"]).optional().describe("Artwork for the circular ball bodies in full shots. Shape, size, mass and bounces stay physical."),
  hands: z.enum(["both","left","right"]).optional().describe("Use both hands, or the character's own left or right hand as seen from their perspective."),
  animal: z.enum([...species,"none"]).optional().describe("Optional guest in the object or on the stage."),
  guest:guest.optional().describe("Direct the lead animal separately from its human co-stars."),
  animals:z.array(stageAnimal).max(6).optional().describe("Additional floor animals with independent actions. Up to six animals total in full framing."),
  fps: z.union([z.literal(12),z.literal(15),z.literal(24)]).optional().describe("Drawings per second. Camera motion and audio keep their original timing."),
  messy: z.boolean().optional().describe("Start the shot with foam on the actor after an earlier splash."),
  keys: z.array(drawingKey).min(1).max(24).describe("Ordered acting drawings. Use repeated poses to leave time for a joke."),
}).superRefine(({keys,animal,animals,prop,dynamics,guest,framing},ctx)=>{
  if(dynamics && prop!=="mug" && prop!=="box")
    ctx.addIssue({code:"custom",path:["dynamics"],message:"Use dynamics with a mug or box."});
  if(guest && (!animal || animal==="none" || prop==="pot"))
    ctx.addIssue({code:"custom",path:["guest"],message:"Direct an animal with a mug, box or floor mark."});
  if(guest?.x!==undefined && (framing!=="full" || prop!=="none"))
    ctx.addIssue({code:"custom",path:["guest","x"],message:"Floor guests need full framing and prop none."});
  if(prop==="none" && animal && animal!=="none" && guest?.x===undefined)
    ctx.addIssue({code:"custom",path:["animal"],message:"Choose an object or give the guest a floor mark."});
  if(animals?.length && (framing!=="full" || animals.length+(animal && animal!=="none"?1:0)>6))
    ctx.addIssue({code:"custom",path:["animals"],message:"Use full framing and at most six animals including the lead guest."});
  const ids=new Set<string>();
  const marks=guest?.x===undefined?[]:[{x:guest.x,scale:1}];
  for(const [i,a] of (animals??[]).entries()){
    if(ids.has(a.id))ctx.addIssue({code:"custom",path:["animals",i,"id"],message:"Use distinct animal IDs."});
    ids.add(a.id);
    const scale=a.scale??1;
    if(marks.some(m=>Math.abs(m.x-a.x)<44*(m.scale+scale)))
      ctx.addIssue({code:"custom",path:["animals",i,"x"],message:"Separate the starting floor positions."});
    marks.push({x:a.x,scale});
  }
  for(const [n,member] of [guest,...(animals??[])].entries()) member?.keys?.forEach((k,i,all)=>{
    const path=n?["animals",n-1,"keys",i]:["guest","keys",i];
    if(i && k.at<=all[i-1]!.at)
      ctx.addIssue({code:"custom",path:[...path,"at"],message:"Give each guest action a later time."});
    if(k.action!=="hop" && (k.vx!==undefined || k.vy!==undefined))
      ctx.addIssue({code:"custom",path,message:"Only a hop takes a launch velocity."});
  });
  keys.forEach((key,i)=>{
    if(key.squeeze!==undefined && prop!=="mug" && prop!=="box")
      ctx.addIssue({code:"custom",path:["keys",i,"squeeze"],message:"Squeeze a mug or box."});
    if(i===0 ? key.at!==0 : key.at<=keys[i-1]!.at)
      ctx.addIssue({code:"custom",path:["keys",i,"at"],message:"Start at zero and give each drawing a later time."});
    if(key.reveal && key.reveal!=="hidden" && (!animal || animal==="none"))
      ctx.addIssue({code:"custom",path:["keys",i,"reveal"],message:"Choose an animal before revealing it."});
  });
});
export type StoryShot = z.infer<typeof storyShot>;
export type ModelSheet = z.infer<typeof modelSheet>;
