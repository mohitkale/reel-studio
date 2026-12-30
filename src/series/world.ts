import { z } from "zod";
import { routine, routineActors, routineGrid } from "@/video/routine";
import { cinematicTrack } from "./cinematic-track";
import { credit, modelSheet, storyShot, supportingKeys } from "./storytime";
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
  count: z.number().int().min(0).max(36).describe("Number of extras, including those on the action floor. Use zero for an empty set."),
  action: z.enum(crowdActions).optional().describe("How the background extras move during this shot."),
  direction: z.enum(["left","right","both"]).optional().describe("Travel direction for moving extras."),
  react: z.boolean().optional().describe("Let spectators respond to collisions. Set false to keep their usual movement."),
  mood: z.enum(moods).optional().describe("Expression for the spectators as they react."),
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
  soundtrack: cinematicTrack.optional().describe("Local episode track. Trim to its first downbeat, then start at the routine offset."),
  credit: credit.optional().describe("Opt-in watermark throughout the episode and identity for Storytime end cards."),
  portrait: z.enum(["split","fill"]).optional().describe("Fill the phone frame with a routine or Storytime portrait, or retain the two-panel overview."),
  environment: z.enum(locations).describe("Starting location for the cast."),
  crowd: crowd.optional().describe("Default background extras and floor participants."),
  characters: z.array(z.strictObject({
    actor: castId.describe("Cast ID to style."),
    design: z.enum(designs).describe("Character artwork and outfit for this cast member."),
    sheet: modelSheet.optional().describe("Reusable appearance for this cast member in storytime shots."),
    skin: z.enum(["umber","honey","peach","copper","sand"]).optional().describe("Override the skin tone of the design."),
    scale: z.number().min(.65).max(1.16).optional().describe("Size relative to the standard character height."),
  })).max(6).optional().describe("Give each named cast member a recurring design."),
  reduced: z.boolean().optional().describe("Use held poses and limit camera motion."),
});
export const blocking = z.strictObject({
  actor: castId.describe("Visible cast ID to position and direct."),
  acting: supportingKeys.optional().describe("Acting keys for a supporting performer in a full Storytime shot. The lead uses storytime.keys."),
  action: z.enum(moves).optional().describe("Full-body movement for this actor. An explicit destination defaults to walking."),
  contact: castId.optional().describe("Kick or push a moving ball or wheel by ID. The actor lines up at release."),
  x: position.optional().describe("Starting position from the left on the 1920 pixel stage."),
  to: position.optional().describe("Finish walking, running or jumping here."),
  facing: z.enum(["left","right"]).optional().describe("Horizontal direction the actor faces."),
  view: z.enum(views).optional().describe("Show the front, side profile or back of the character."),
  recover,
  expression: z.enum(["smile","flat","gasp","frown"]).optional().describe("Resting expression between actions."),
  at: z.number().min(0).max(24).optional().describe("Seconds from this cut until the action starts."),
  duration: z.number().min(.35).max(20).optional().describe("Action length in seconds."),
  react: z.enum(["flinch","duck","fall","stumble","cheer","none"]).optional().describe("Fall, stumble or flinch on direct contact while standing, walking or running. Duck and cheer use the first impact."),
});
const transfer = z.strictObject({
  actor:castId.describe("Cast ID that first holds the prop."),
  item:z.enum(["ball","parcel","cup","book"]).describe("One prop to pick up, carry or pass in this shot."),
  pickup:z.enum(["grab","catch","carry"]).describe("Grab from the floor, catch an incoming toss or start with the item in hand."),
  at:z.number().min(0).max(20).describe("Pickup time from the cut. Use zero for carry."),
  giveTo:castId.optional().describe("A second standing actor who takes the item after the carry."),
  passAt:z.number().min(1.3).max(24).optional().describe("Time the recipient takes the weight of the item."),
  mass:z.number().min(.2).max(5).optional().describe("Mass in the same solver units as the character's hand (1)."),
  grip:z.enum(["cradle","wrap","pinch"]).optional().describe("Finger placement. Defaults to cradle for a ball or parcel, wrap for a cup and pinch for a book."),
  releaseAt:z.number().min(.6).max(30).optional().describe("Open the current grip this many seconds from the cut and let the item fall."),
});
export const worldBeat = z.strictObject({
  routine: routine.optional().describe("One continuous beat grid for full-body movement, camera cuts and effects."),
  storytime: storyShot.optional().describe("Direct illustrated performances. Use full framing with actors and physics. Focus or the speaker selects the lead."),
  environment: z.enum(locations).optional().describe("Location for this shot. Repeat on the next shot to stay here."),
  camera: z.enum(angles).optional().describe("Choose a shot size or tracking target. Use hands to move in on a pickup or handoff."),
  focus: castId.optional().describe("Visible cast ID for the camera to follow."),
  crowd: crowd.optional().describe("Replace the default crowd for this shot."),
  actors: z.array(blocking).min(1).max(6).optional().describe("Only these cast members appear. Omit to show everyone."),
  physics: worldPhysics.optional().describe("Release a preset or custom set of physical props, or clear the previous setup."),
  handling: transfer.optional().describe("Give a prop to an actor. Add a recipient to stage a handoff."),
  lead: z.number().min(0).max(5).optional().describe("Seconds before the line begins."),
  tail: z.number().min(0).max(5).optional().describe("Seconds to hold after the line ends."),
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
  if(beat.routine) end.push(routineGrid(beat.routine).seconds);
  if(beat.storytime) {
    const {present,pushIn,meowAt}=beat.storytime;
    if(present) end.push(present.until);
    if(pushIn) end.push(pushIn.at+pushIn.duration);
    if(meowAt!==undefined) end.push(meowAt+.86);
    end.push(beat.storytime.keys.at(-1)!.at+.1);
    const release=beat.storytime.dynamics?.releaseAt;
    if(release!==undefined) end.push(release+.85);
    for(const animal of [beat.storytime.guest,...(beat.storytime.animals??[])])
      for(const key of animal?.keys??[]) end.push(key.at+(key.action==="hop"?.65:.25));
    for(const a of beat.actors??[]) if(a.acting) end.push(a.acting.at(-1)!.at+.1);
  }
  const h=beat.handling;
  if(h) end.push(h.giveTo?handoffTime(beat)+.85:h.at+.7);
  if(h?.releaseAt!==undefined) end.push(h.releaseAt+1.15);
  const cue = beat.physics;
  const release = cue && cue.preset !== "clear" ?
    releaseTime(beat)+(hint ? .5 : Math.min(8,3/(cue.speed ?? 1))) : 0;
  return {lead:beat.lead ?? .2,tail:beat.tail ?? .32,hold:Math.max(beat.storytime?.take?.pcm ? .333 : 1,hint,release,...end)};
}

export function worldCamera(beat: WorldBeat, index: number) {
  if (beat.camera && beat.camera !== "auto") return beat.camera;
  if (beat.routine || beat.storytime?.framing==="full" || (beat.physics && beat.physics.preset !== "clear")) return "wide";
  if (beat.actors?.some(a=>a.to !== undefined)) return "follow";
  return index%3===0 ? "wide" : "speaker";
}

export function storyLead(beat:WorldBeat, visible:string[], speaker?:string) {
  return beat.focus ?? beat.routine?.lead ?? visible.find(id=>id===speaker) ?? visible[0]!;
}

export function checkActors(settings: WorldSettings, cast: string[], beats: WorldBeat[], speakers:(string|undefined)[] = []) {
  const issues: { path: (string|number)[]; message: string }[] = [];
  function check(ids: string[], path: (string|number)[]) {
    if (new Set(ids).size !== ids.length || ids.some(id=>!cast.includes(id)))
      issues.push({path,message:"Choose distinct actor IDs from the cast."});
  }
  check((settings.characters ?? []).map(a=>a.actor),["world","characters"]);
  beats.forEach((beat,index)=>{
    const path=["scenes",index,"world"];
    if(beat.storytime?.outro && !settings.credit)
      issues.push({path:[...path,"storytime","outro"],message:"Supply a world credit for the end card."});
    const full=beat.storytime?.framing==="full";
    const ids=beat.actors?.map(a=>a.actor) ?? cast;
    const lead=storyLead(beat,ids,speakers[index]);
    if(beat.routine){
      const r=beat.routine;
      if(r.stagger && (ids.length-1)*r.stagger>=routineGrid(r).total)
        issues.push({path:[...path,"routine","stagger"],message:"Reduce the delay so everyone enters before the end."});
      for(const issue of routineActors(r,ids)) issues.push({...issue,path:[...path,"routine",...issue.path]});
      if(beat.storytime && (!full || beat.storytime.prop!=="none"))
        issues.push({path:[...path,"storytime"],message:"Choose full framing and prop none for a routine."});
      if(beat.handling) issues.push({path:[...path,"handling"],message:"Give handoffs their own shot. Use routine holds during dance steps."});
      for(const [i,a] of (beat.actors??[]).entries()){
        if(a.contact || a.to!==undefined || (a.action && !["stand","dance"].includes(a.action)))
          issues.push({path:[...path,"actors",i],message:"Keep the starting x. Direct travel and steps in routine.moves[].parts or use a separate shot."});
      }
    }
    if(beat.storytime && (((beat.crowd || beat.environment) && !beat.routine) || (!full && (beat.handling || beat.physics || beat.actors)) ||
      (beat.camera && !["auto","wide","speaker"].includes(beat.camera))))
      issues.push({path,message:"Use full framing for actors and physics. Set the Storytime room and framing instead of a world location, crowd or tracking camera."});
    if(full && beat.handling && beat.storytime?.prop!=="none")
      issues.push({path:[...path,"storytime","prop"],message:"Use prop none for a simulated pickup, carry or pass."});
    for(const [i,a] of (beat.actors??[]).entries()){
      if(a.acting && (!full || a.actor===lead))
        issues.push({path:[...path,"actors",i,"acting"],message:"Give acting keys to supporting cast in full Storytime framing. The lead uses storytime.keys."});
      if(full && a.view==="back")
        issues.push({path:[...path,"actors",i,"view"],message:"Choose front or profile, or set the angle on a Storytime drawing."});
    }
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
