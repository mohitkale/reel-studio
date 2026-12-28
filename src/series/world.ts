import { z } from "zod";
import { worldPhysics } from "@/video/world-physics";

export const locations = ["street", "park", "market", "station", "court", "cafe"] as const;
export const designs = ["curls", "visor", "beret", "courier", "athlete", "inventor", "skater"] as const;
export const moves = ["stand", "walk", "run", "jump", "wave", "point", "duck", "kick", "cheer", "fall", "dance"] as const;
export const angles = ["auto", "wide", "follow", "speaker", "action"] as const;
export const crowdActions = ["watch","cheer","walk","run"] as const;
const castId = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const position = z.number().min(-240).max(2160);
const crowd = z.strictObject({
  count: z.number().int().min(0).max(36),
  action: z.enum(crowdActions).optional(),
  direction: z.enum(["left","right","both"]).optional(),
  react: z.boolean().optional(),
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
  x: position.optional().describe("Starting position from the left on the 1920 pixel stage."),
  to: position.optional().describe("Finish walking, running or jumping here."),
  facing: z.enum(["left","right"]).optional(),
  expression: z.enum(["smile","flat","gasp","frown"]).optional(),
  at: z.number().min(0).max(24).optional(),
  duration: z.number().min(.35).max(20).optional(),
  react: z.enum(["flinch","duck","fall","cheer","none"]).optional().describe("Action at the first substantial impact."),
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
  return a.duration ?? (a.to !== undefined ? 1.6 : a.action === "stand" ? .4 : 1);
}

export function worldTiming(beat: WorldBeat, hint=0) {
  const end = (beat.actors ?? []).map(a => (a.at ?? 0)+moveDuration(a));
  const cue = beat.physics;
  const release = cue && cue.preset !== "clear" ?
    (cue.at ?? .45)+(hint ? .5 : Math.min(8,3/(cue.speed ?? 1))) : 0;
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
    if(beat.focus && !ids.includes(beat.focus))
      issues.push({path:[...path,"focus"],message:"Focus on an actor visible in this shot."});
  });
  return issues;
}
