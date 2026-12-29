import { z } from "zod";
import { dimensions, ground, layout, worldPhysics, type PropBody } from "@/video/world-physics";

export const locations = ["street", "park", "market", "station", "court", "cafe"] as const;
export const designs = ["curls", "visor", "beret", "courier", "athlete", "inventor", "skater"] as const;
export const moves = ["stand", "walk", "run", "jump", "wave", "point", "duck", "kick", "push", "cheer", "fall", "dance"] as const;
export const angles = ["auto", "wide", "follow", "speaker", "action"] as const;
export const crowdActions = ["watch","cheer","walk","run"] as const;
const castId = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const position = z.number().min(-240).max(2160);
const crowd = z.strictObject({
  count: z.number().int().min(0).max(36),
  action: z.enum(crowdActions).optional(),
  direction: z.enum(["left","right","both"]).optional(),
  react: z.boolean().optional(),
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
  expression: z.enum(["smile","flat","gasp","frown"]).optional(),
  at: z.number().min(0).max(24).optional(),
  duration: z.number().min(.35).max(20).optional(),
  react: z.enum(["flinch","duck","fall","cheer","none"]).optional().describe("Fall or flinch on direct contact while standing, walking or running. Duck and cheer use the first impact."),
});
export const worldBeat = z.strictObject({
  environment: z.enum(locations).optional(),
  camera: z.enum(angles).optional(),
  focus: castId.optional(),
  crowd: crowd.optional(),
  actors: z.array(blocking).min(1).max(6).optional().describe("Only these cast members appear. Omit to show everyone."),
  physics: worldPhysics.optional(),
  lead: z.number().min(0).max(5).optional(),
  tail: z.number().min(0).max(5).optional(),
});
export type WorldBeat = z.infer<typeof worldBeat>;
export type WorldSettings = z.infer<typeof worldSettings>;

export function moveDuration(a: z.infer<typeof blocking>) {
  return a.duration ?? (a.action === "fall" ? 2.4 : a.to !== undefined ? 1.6 : a.action === "stand" ? .4 : 1);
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
  const end = (beat.actors ?? []).map(a => (a.at ?? 0)+moveDuration(a));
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
