import { z } from "zod";
import { dimensions, ground, layout, worldPhysics, type PropBody } from "@/video/world-physics";

export const locations = ["street", "park", "market", "station", "court", "cafe"] as const;
export const designs = ["curls", "visor", "beret", "courier", "athlete", "inventor", "skater"] as const;
export const moves = ["stand", "walk", "run", "jump", "wave", "point", "duck", "kick", "push", "cheer", "fall", "dance", "stumble"] as const;
export const views = ["front","profile","back"] as const;
export const moods = ["mixed","surprised","concerned","excited"] as const;
export const angles = ["auto", "wide", "follow", "speaker", "action", "hands"] as const;
export const crowdActions = ["watch","cheer","walk","run"] as const;
const castId = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const position = z.number().min(-240).max(2160);
const recover = z.number().min(0).max(5).optional().describe("Seconds to rest after landing before pushing back up. Omit to stay down.");
const crowd = z.strictObject({
  count: z.number().int().min(0).max(36),
  action: z.enum(crowdActions).optional(),
  direction: z.enum(["left","right","both"]).optional(),
  react: z.boolean().optional(),
  mood: z.enum(moods).optional(),
  avoid: z.boolean().optional().describe("Let floor extras use a passing lane to avoid the cast and oncoming pedestrians."),
  recover,
  ragdolls: z.array(z.number().min(120).max(1800)).max(9).optional()
    .describe("Starting x marks for extras on the action floor. They collide with props and other physical characters."),
}).superRefine((c,ctx)=>{
  const marks=c.ragdolls ?? [];
  if(marks.length>c.count || marks.some((x,i)=>marks.slice(0,i).some(u=>Math.abs(x-u)<210)))
    ctx.addIssue({code:"custom",path:["ragdolls"],message:"Use at most one floor mark per extra and space marks at least 210 pixels apart."});
});
export const worldSettings = z.strictObject({
  environment: z.enum(locations),
  crowd: crowd.optional(),
  characters: z.array(z.strictObject({
    actor: castId,
    design: z.enum(designs),
    skin: z.enum(["umber","honey","peach","copper","sand"]).optional(),
    scale: z.number().min(.65).max(1.16).optional(),
  })).max(6).optional(),
  reduced: z.boolean().optional(),
});
export const blocking = z.strictObject({
  actor: castId,
  action: z.enum(moves).optional(),
  contact: castId.optional().describe("Kick or push a moving ball or wheel by ID. The actor lines up at release."),
  x: position.optional().describe("Starting position from the left on the 1920 pixel stage."),
  to: position.optional().describe("Finish walking, running or jumping here."),
  facing: z.enum(["left","right"]).optional(),
  view: z.enum(views).optional().describe("Show the front, side profile or back of the character."),
  recover,
  expression: z.enum(["smile","flat","gasp","frown"]).optional(),
  at: z.number().min(0).max(24).optional(),
  duration: z.number().min(.35).max(20).optional(),
  react: z.enum(["flinch","duck","fall","stumble","cheer","none"]).optional().describe("Fall, stumble or flinch on direct contact while standing, walking or running. Duck and cheer use the first impact."),
});
const transfer = z.strictObject({
  actor:castId, item:z.enum(["ball","parcel","cup","book"]),
  pickup:z.enum(["grab","catch","carry"]).describe("Grab from the floor, catch an incoming toss or start with the item in hand."),
  at:z.number().min(0).max(20).describe("Pickup time from the cut. Use zero for carry."),
  giveTo:castId.optional().describe("A second standing actor who takes the item after the carry."),
  passAt:z.number().min(1.3).max(24).optional().describe("Time the recipient takes the weight of the item."),
  mass:z.number().min(.2).max(5).optional().describe("Mass in the same solver units as the character's hand (1)."),
  grip:z.enum(["cradle","wrap","pinch"]).optional().describe("Finger placement. Defaults to cradle for a ball or parcel, wrap for a cup and pinch for a book."),
  releaseAt:z.number().min(.6).max(30).optional().describe("Open the current grip this many seconds from the cut and let the item fall."),
});
export const worldBeat = z.strictObject({
  environment: z.enum(locations).optional(),
  camera: z.enum(angles).optional(),
  focus: castId.optional(),
  crowd: crowd.optional(),
  actors: z.array(blocking).min(1).max(6).optional().describe("Only these cast members appear. Omit to show everyone."),
  physics: worldPhysics.optional(),
  handling: transfer.optional(),
  lead: z.number().min(0).max(5).optional(),
  tail: z.number().min(0).max(5).optional(),
});
export type WorldBeat = z.infer<typeof worldBeat>;
export type WorldSettings = z.infer<typeof worldSettings>;

export function moveDuration(a: z.infer<typeof blocking>) {
  return a.duration ?? (a.action === "fall" ? 2.4 : a.action==="stumble"?1.35:a.to !== undefined ? 1.6 : a.action === "stand" ? .4 : 1);
}

export function handoffTime(beat: WorldBeat) {
  const h=beat.handling;
  if(!h) return 0;
  const carrier=beat.actors?.find(a=>a.actor===h.actor);
  const arrival=carrier?.to!==undefined?(carrier.at??0)+moveDuration(carrier):0;
  return h.passAt ?? Math.max(h.at+.5,arrival)+.6;
}

export function releaseTime(beat:WorldBeat) {
  const cue=beat.physics;
  if(!cue || cue.preset==="clear") return 0;
  const actor=beat.actors?.find(a=>a.contact);
  return cue.at ?? (actor ? (actor.at ?? 0)+moveDuration(actor)/2 : .45);
}

// The sole and palm sit beyond the ankle and wrist. Find a reachable
// point on the surface, then place the actor relative to that point.
export function strikePose(body:PropBody,scale:number,kick:boolean) {
  const radius=(body.width ?? dimensions[body.shape][0])/2;
  const dy=kick ? 0 : Math.max(-radius*.72,Math.min(radius*.72,ground-scale*329-body.y));
  const y=224+(body.y+dy-ground)/scale-(kick?9:0);
  const span=(kick?195:164)**2-(kick?y:y+105)**2;
  const x=(kick?32:76)+Math.sqrt(Math.max(0,span));
  return {x,y,reach:Math.sqrt(radius*radius-dy*dy)+(x+(kick?59:24))*scale,span};
}

export function worldTiming(beat: WorldBeat, hint=0) {
  const end = (beat.actors ?? []).map(a => (a.at ?? 0)+moveDuration(a)+(a.action==="fall" && a.recover!==undefined?a.recover+1.25:0));
  const h=beat.handling;
  if(h) end.push(h.giveTo?handoffTime(beat)+.85:h.at+.7);
  if(h?.releaseAt!==undefined) end.push(h.releaseAt+1.15);
  const cue = beat.physics;
  const release = cue && cue.preset !== "clear" ?
    releaseTime(beat)+(hint ? .5 : Math.min(8,3/(cue.speed ?? 1))) : 0;
  return {lead:beat.lead ?? .2,tail:beat.tail ?? .32,hold:Math.max(1,hint,release,...end)};
}

export function worldCamera(beat: WorldBeat, index: number) {
  if (beat.camera && beat.camera !== "auto") return beat.camera;
  if (beat.physics && beat.physics.preset !== "clear") return "wide";
  if (beat.actors?.some(a=>a.to !== undefined)) return "follow";
  return index%3===0 ? "wide" : "speaker";
}

export function checkActors(settings: WorldSettings, cast: string[], beats: WorldBeat[]) {
  const issues: { path: (string|number)[]; message: string }[] = [];
  function check(ids: string[], path: (string|number)[]) {
    if (new Set(ids).size !== ids.length || ids.some(id=>!cast.includes(id)))
      issues.push({path,message:"Choose distinct actor IDs from the cast."});
  }
  check((settings.characters ?? []).map(a=>a.actor),["world","characters"]);
  beats.forEach((beat,index)=>{
    const path=["scenes",index,"world"];
    const ids=beat.actors?.map(a=>a.actor) ?? cast;
    check(ids,[...path,"actors"]);
    const h=beat.handling;
    if(h){
      const giver=beat.actors?.find(a=>a.actor===h.actor);
      const receiver=beat.actors?.find(a=>a.actor===h.giveTo);
      const carry=giver?.to!==undefined;
      const alreadyHeld=h.pickup==="carry";
      if(h.releaseAt!==undefined && h.releaseAt<(h.giveTo?handoffTime(beat):h.at)+.5)
        issues.push({path:[...path,"handling","releaseAt"],message:"Release at least half a second after pickup or handoff."});
      const validMove=giver && (alreadyHeld?h.at===0:h.at>=.45) && (carry ?
        (giver.action===undefined || giver.action==="walk" || giver.action==="run") &&
          (alreadyHeld || (giver.at??0)>=h.at+.45 && giver.x!==undefined) && giver.to!==giver.x :
        !giver.action || giver.action==="stand");
      if(!validMove || (giver?.react && giver.react!=="none") || (giver?.view==="back"))
        issues.push({path:[...path,"handling","actor"],message:"Use a visible standing carrier or walk/run from an explicit x at least 0.45 seconds after pickup. Leave reactions and back view off."});
      if(h.giveTo && (!receiver || h.giveTo===h.actor || receiver.to!==undefined ||
          receiver.action && receiver.action!=="stand" || receiver.view==="back" || receiver.react && receiver.react!=="none"))
        issues.push({path:[...path,"handling","giveTo"],message:"Choose a different visible standing recipient facing the carrier, without an impact reaction."});
      if(h.passAt!==undefined && (!h.giveTo || h.passAt<h.at+.95 ||
          (carry && h.passAt<(giver.at??0)+moveDuration(giver)+.45)))
        issues.push({path:[...path,"handling","passAt"],message:"Pass to a recipient at least 0.95 seconds after pickup and 0.45 seconds after arrival."});
    }
    const targets=new Set<string>();
    for(const [i,a] of (beat.actors ?? []).entries()){
      if (!a.contact) continue;
      const prop=beat.physics && layout(beat.physics).bodies.find(b=>b.id===a.contact);
      const scale=(settings.characters?.find(c=>c.actor===a.actor)?.scale ?? 1)*(cast.length>4?.84:1);
      if (!prop || prop.fixed || !["wheel","ball"].includes(prop.shape) ||
          !["kick","push"].includes(a.action ?? "") || a.to!==undefined || targets.has(a.contact) ||
          strikePose(prop,scale,a.action==="kick").span<0)
        issues.push({path:[...path,"actors",i,"contact"],message:"Choose a reachable free ball or wheel in this shot, one stationary kick or push per target."});
      targets.add(a.contact);
    }
    if(beat.focus && !ids.includes(beat.focus))
      issues.push({path:[...path,"focus"],message:"Focus on an actor visible in this shot."});
  });
  return issues;
}
