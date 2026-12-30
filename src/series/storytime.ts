import { z } from "zod";

export const builds = ["regular", "slim", "broad"] as const;
export const hairstyles = ["bun", "quiff", "bob", "coils", "braids", "beanie"] as const;
export const wardrobes = ["hoodie", "sweater", "overalls", "varsity", "raincoat", "sailor", "kurta"] as const;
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
const png = (limit:number) => z.string().min(60).max(limit).regex(/^iVBORw0KGgoAAAANSUhEUg[A-Za-z0-9+/]*={0,2}$/)
  .refine(value => {
    if (value.length % 4 || !/^[A-Za-z0-9+/]{32}/.test(value)) return false;
    const bytes = Uint8Array.from(atob(value.slice(0,32)), c=>c.charCodeAt(0));
    const header = new DataView(bytes.buffer);
    const width = header.getUint32(16), height = header.getUint32(20);
    return width>0 && width<=3840 && height>0 && height<=2160;
  }, "Choose a PNG up to 3840 × 2160.");
export const cel = png(180000);

export const credit = z.strictObject({
  name: z.string().trim().min(1).max(44).describe("Brand name or creator credit."),
  logo: png(360000).optional().describe("Transparent PNG lockup as base64. Replaces the name visually."),
  link: z.string().trim().min(1).max(80).optional().describe("End card address, shown as plain text."),
});

// A recording covers the entire cut, including pauses and any recorded effects.
// Raw samples avoid loading external files or invoking a codec on storyboard input.
const recording = z.strictObject({
  pcm: z.string().min(6400).max(1920000).regex(/^[A-Za-z0-9+/]+={0,2}$/)
    .describe("Optional recorded cut. Base64 signed 16-bit little-endian mono PCM at 24 kHz, up to 30 seconds."),
  start: z.number().min(0).max(30).describe("First spoken sound in this cut, in seconds."),
  end: z.number().positive().max(30).describe("End of speech before any recorded effects."),
  mouth: z.string().max(720).regex(/^[ aeioumflsrj]+$/).optional()
    .describe("Mouth shapes at 24 per second from speech start. Omit for automatic audio-driven movement."),
}).superRefine(({pcm,start,end,mouth},ctx)=>{
  const bytes=pcm.length/4*3-(pcm.endsWith("==")?2:pcm.endsWith("=")?1:0);
  if(pcm.length%4 || bytes%2 || start>=end || end>bytes/48000)
    ctx.addIssue({code:"custom",path:["pcm"],message:"Use whole mono samples and keep the speech interval inside the recording."});
  if(mouth && Math.abs(mouth.length-(end-start)*24)>1)
    ctx.addIssue({code:"custom",path:["mouth"],message:"Supply 24 shapes per second of speech, including pauses."});
});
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
  take: recording.optional().describe("Use your own recording for a single line instead of synthesizing it."),
  boxStyle: z.enum(["gift","shipping"]).optional().describe("Choose ribbon or cardboard and tape for a box."),
  counter: z.strictObject({
    item: z.enum(["pet-bed","clear"]).describe("Show a pet bed or leave the kitchen counter empty."),
    price: z.string().trim().min(1).max(8).optional().describe("Text on the pet bed tag, such as $80. Omit for a clear counter."),
  }).optional().describe("Dress the kitchen counter. A pet bed can have a swinging price tag."),
  present: z.strictObject({
    at: z.number().min(0).max(29).describe("Start raising the hand this many seconds into the shot."),
    until: z.number().positive().max(30).describe("End time in seconds from the start of the shot, at least 0.3 seconds after at."),
    side: z.enum(["left","right"]).optional().describe("Side of the drawing before mirroring. Defaults to right."),
  }).optional().describe("Raise an open hand on the named side of the drawing before mirroring, then lower it. Times are seconds from this cut."),
  pushIn: z.strictObject({
    at: z.number().min(0).max(29).describe("Start the camera move this many seconds into the shot."),
    duration: z.number().min(.1).max(8).describe("Seconds to reach the close-up. Finish the move by second 30."),
    target: z.enum(["face","prop","animal"]).describe("Center the actor’s face, the held prop or an animal riding on it."),
    zoom: z.number().min(1).max(3.5).describe("Final magnification relative to the starting frame. Use 2 to double the size."),
  }).optional().describe("Ease toward the actor, held object or riding animal, then hold the close-up."),
  meowAt: z.number().min(0).max(29).optional().describe("Kitten meow in seconds from the cut. A recording supplies its own audio."),
  outro: z.number().min(1).max(8).optional().describe("Append this many seconds of end card using pack.world.credit."),
  dynamics: dynamics.optional().describe("Tune the automatic Matter.js grip for a mug or box. Leave out releaseAt to carry through the cut."),
  ballArt: z.enum(["basketball","yarn","clock"]).optional().describe("Artwork for the circular ball bodies in full shots. Shape, size, mass and bounces stay physical."),
  hands: z.enum(["both","left","right"]).optional().describe("Use both hands, or the character's own left or right hand as seen from their perspective."),
  animal: z.enum([...species,"none"]).optional().describe("Optional guest in the object or on the stage."),
  guest:guest.optional().describe("Direct the lead animal separately from its human co-stars."),
  animals:z.array(stageAnimal).max(6).optional().describe("Additional floor animals with independent actions. Up to six animals total in full framing."),
  fps: z.union([z.literal(12),z.literal(15),z.literal(24)]).optional().describe("Drawings per second. Camera motion and audio keep their original timing."),
  messy: z.boolean().optional().describe("Start the shot with foam on the actor after an earlier splash."),
  keys: z.array(drawingKey).min(1).max(24).describe("Ordered acting drawings. Use repeated poses to leave time for a joke."),
}).superRefine(({keys,animal,animals,prop,dynamics,guest,framing,boxStyle,counter,present,pushIn,meowAt,set},ctx)=>{
  const portrait=framing!=="full" && framing!=="sheet";
  if(boxStyle && prop!=="box") ctx.addIssue({code:"custom",path:["boxStyle"],message:"Choose a box first."});
  if(counter && (!portrait || set!=="kitchen" || (counter.price && counter.item==="clear")))
    ctx.addIssue({code:"custom",path:["counter"],message:"Use a kitchen portrait with a pet bed for a price tag."});
  if(present && (!portrait || prop!=="none" || present.until-present.at<.3))
    ctx.addIssue({code:"custom",path:["present"],message:"Use free hands in a portrait and allow at least 0.3 seconds."});
  if(pushIn && (!portrait || pushIn.at+pushIn.duration>30 || (pushIn.target!=="face" && prop==="none") ||
      (pushIn.target==="animal" && (!animal || animal==="none" || guest?.keys?.some(k=>k.action==="hop")))))
    ctx.addIssue({code:"custom",path:["pushIn"],message:"Choose a visible target in a portrait and finish the move by 30 seconds."});
  if(meowAt!==undefined && (animal!=="kitten" || !portrait))
    ctx.addIssue({code:"custom",path:["meowAt"],message:"Use a kitten portrait for a meow."});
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
