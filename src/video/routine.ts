import { z } from "zod";

export const styles = ["salsa", "bachata", "bollywood", "bhangra", "hip-hop", "freestyle", "action"] as const;
export const steps = [
  "approach", "basic", "side", "open-break", "cross-body", "underarm", "double-turn", "dip",
  "recover", "finish", "rest", "anticipate", "dodge", "spin", "slide", "block", "impact",
  "throw", "umbrella", "offer", "kneel", "laugh", "cheer", "fall",
] as const;
export const holds = ["free", "open", "closed", "change", "support"] as const;
export const formations = ["solo", "pair", "line", "mirror", "circle"] as const;
export const shots = ["wide", "track", "two-shot", "feet", "hands", "reaction", "push-in", "whip"] as const;
export const effects = ["powder", "jet", "balloon", "splash", "trail"] as const;
export const rates = ["pause", "slow", "ramp"] as const;
const actor = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const beat = z.number().min(0).max(512).describe("Beat from the first downbeat, starting at zero.");
const span = z.number().min(.25).max(64).multipleOf(.25);
const direction = z.strictObject({
  actor: actor.describe("Cast member to direct for this move."),
  step: z.enum(steps).optional().describe("Override the shared step for this performer."),
  to: z.number().min(120).max(1800).optional().describe("End mark on the 1920-unit stage."),
  hand: z.enum(["left", "right"]).optional().describe("Performer's own active hand."),
});
const phrase = z.strictObject({
  step: z.enum(steps).describe("Dance step or action for this part of the routine."),
  beats: span.optional().describe("Length including settles. Defaults to eight beats."),
  hold: z.enum(holds).optional().describe("How the pair connects hands. Use free for solo motion."),
  parts: z.array(direction).max(6).optional().describe("Override individual steps, travel or hands, including spectators."),
});
const camera = z.strictObject({
  at: beat,
  shot: z.enum(shots).describe("Framing or camera move starting on this beat."),
  actor: actor.optional().describe("Cast member to follow or frame."),
  beats: span.optional().describe("Travel or time effect length. Defaults to two beats."),
  shake: z.number().min(0).max(1).optional().describe("Camera shake strength from zero to one."),
  time: z.enum(rates).optional().describe("Visual time only. Catch up by the end of this window."),
});
const effect = z.strictObject({
  at: beat.describe("Contact beat. The projectile leaves the hand before this beat."),
  kind: z.enum(effects).describe("Visual effect to emit from the performer."),
  from: actor.describe("Cast member who launches the effect."),
  target: actor.optional().describe("Cast member the effect travels toward."),
  hand: z.enum(["left", "right"]).optional().describe("Launching performer's own hand."),
  hit: z.enum(["shirt", "hand", "umbrella", "miss"]).optional().describe("Contact point on the target or a deliberate miss."),
  flight: z.number().min(0).max(8).optional().describe("Travel in beats. Defaults to one beat or less."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe("Effect colour in #RRGGBB format."),
  layer: z.enum(["front", "back"]).optional().describe("Draw in front of or behind the cast."),
  stain: z.boolean().optional().describe("Leave a clothing mark after contact with a character."),
});

export type Phrase = z.infer<typeof phrase>;
export type Style = typeof styles[number];

const combinations: Record<Style, Phrase["step"][]> = {
  salsa: ["approach", "basic", "side", "open-break", "cross-body", "underarm", "double-turn", "recover", "dip", "finish"],
  bachata: ["side", "basic", "underarm", "side", "dip", "finish"],
  bollywood: ["basic", "side", "spin", "cheer", "finish"],
  bhangra: ["basic", "cheer", "side", "spin", "finish"],
  "hip-hop": ["anticipate", "basic", "slide", "side", "block", "finish"],
  freestyle: ["side", "spin", "basic", "slide", "cheer", "finish"],
  action: ["anticipate", "dodge", "slide", "spin", "block", "impact", "recover", "finish"],
};
export function preset(style: Style): Phrase[] {
  return combinations[style].map(step => ({ step, beats: style === "action" ? 4 : 8 }));
}

const routineFields = z.strictObject({
  style: z.enum(styles).describe("Movement style and default sequence when moves are omitted."),
  lead: actor.describe("Cast member who leads the routine."),
  partner: actor.optional().describe("A different cast member for partner moves and holds."),
  bpm: z.number().min(60).max(180).optional().describe("Beats per minute. Defaults to 120."),
  offset: z.number().min(0).max(30).optional().describe("Scene seconds before beat zero."),
  markers: z.array(z.strictObject({
    at: beat,
    seconds: z.number().positive().max(180).describe("Time of this beat in seconds from the start of the scene."),
  })).max(128).optional()
    .describe("Explicit timing anchors, interpolated between markers. Use offset for beat zero."),
  dialogueBeats: z.array(beat.nullable()).max(13).optional()
    .describe("Earliest start beat per spoken line, narration first. Use null for automatic timing. Earlier speech always finishes."),
  moves: z.array(phrase).min(1).max(64).optional().describe("Ordered phrases to perform in place of the style preset."),
  loops: z.number().int().min(1).max(16).optional().describe("Repeat the move list. Cues stay on the continuous grid."),
  formation: z.enum(formations).optional().describe("Arrangement of performers on stage. A pair requires a partner."),
  stagger: z.number().min(0).max(8).optional().describe("Entrance delay per group member in beats."),
  camera: z.array(camera).max(64).optional().describe("Camera cues in increasing beat order across all loops."),
  effects: z.array(effect).max(96).optional().describe("Effects timed by contact beat across all loops."),
  quality: z.enum(["off", "light", "full"]).optional().describe("Level of visual detail for routine effects."),
  keepStains: z.boolean().optional().describe("Bring the most recent 12 clothing marks per actor from the previous routine scene. Omit to start clean."),
  seed: z.number().int().min(0).max(2147483647).optional().describe("Seed for repeatable effect variations."),
});
export type Routine = z.infer<typeof routineFields>;
export const routine = routineFields.superRefine((r,ctx) => {
  const issue = (path: (string|number)[], message: string) =>
    ctx.addIssue({code:"custom",path,message});
  const grid = routineGrid(r);
  if (grid.total > 512 || grid.seconds > 180)
    issue(["loops"], "Shorten the sequence or use fewer loops. Allow at most 512 beats and 180 seconds.");
  if (grid.moves.filter(m=>m.step==="fall" || m.parts?.some(p=>p.step==="fall")).length>8)
    issue(["moves"],"Keep at most eight fall cues including loops per routine. Use impact for a standing recoil.");
  if (r.partner === r.lead) issue(["partner"], "Choose a different dancer or leave the partner empty.");
  if (r.formation === "pair" && !r.partner) issue(["partner"], "Choose a partner for pair direction.");
  if (r.partner && r.formation === "solo") issue(["formation"], "Use pair or remove the partner for solo direction.");
  if (r.stagger && !["line","mirror","circle"].includes(r.formation ?? ""))
    issue(["stagger"], "Use a group formation for staggered entrances.");
  let last = 0, seconds = r.offset ?? 0;
  for (const [i,m] of (r.markers ?? []).entries()) {
    if (m.at <= last || m.at > grid.total || m.seconds <= seconds)
      issue(["markers",i], "Increase both beat and time after the previous marker. Use offset for beat zero.");
    last = m.at;
    seconds = m.seconds;
  }
  for (const [i,m] of (r.moves ?? []).entries()) {
    if (m.hold && m.hold !== "free" && !r.partner)
      issue(["moves",i,"hold"], "Choose a partner or use free hands.");
    const seen = new Set<string>();
    for (const [j,p] of (m.parts ?? []).entries()) {
      if (seen.has(p.actor)) issue(["moves",i,"parts",j,"actor"], "Use one part per actor per move.");
      seen.add(p.actor);
    }
  }
  let previous = -1;
  for (const [i,at] of (r.dialogueBeats ?? []).entries()) {
    if (at === null) continue;
    if (at <= previous || at >= grid.total)
      issue(["dialogueBeats",i], "Place spoken lines on increasing beats before the routine ends.");
    previous = at;
  }
  for (const [i,c] of (r.camera ?? []).entries()) {
    if (c.at >= grid.total || (i && c.at <= r.camera![i-1]!.at))
      issue(["camera",i,"at"], "Place cuts in increasing beat order before the routine ends.");
    if (c.time && c.at + (c.beats ?? 2) > (r.camera?.[i+1]?.at ?? grid.total))
      issue(["camera",i,"beats"], "Finish retiming by the next cut or shorten the window.");
  }
  for (const [i,e] of (r.effects ?? []).entries()) {
    if (e.at >= grid.total || (e.flight ?? 0) > e.at)
      issue(["effects",i,"at"], "Keep launch and contact inside the routine.");
    if (e.stain && (!e.target || e.hit === "miss" || e.hit === "umbrella"))
      issue(["effects",i,"stain"], "Choose a character contact for a clothing mark.");
  }
});

export function routineGrid(r: Routine) {
  const bpm = r.bpm ?? 120;
  const anchors = [{at:0,seconds:r.offset ?? 0}, ...r.markers ?? []];
  function time(at:number) {
    const i = Math.max(0,anchors.findLastIndex(m=>m.at<=at));
    const a = anchors[i]!, b = anchors[i+1];
    return a.seconds + (at-a.at)*(b ? (b.seconds-a.seconds)/(b.at-a.at) : 60/bpm);
  }
  let total = 0;
  // A failed bounds check can still enter a Zod refinement. Never expand
  // an untrusted loop count or an oversized list during validation.
  const phrases=(r.moves ?? preset(r.style)).slice(0,64);
  const moves = Array.from({length:Math.min(16,r.loops ?? 1)},()=>phrases).flat().map(m=>{
    const at = total, beats = m.beats ?? 8;
    total += beats;
    const hold = m.hold ?? (!r.partner ? "free" : m.step === "dip" ? "support" :
      m.step === "basic" ? "closed" : ["side","underarm","approach","open-break","cross-body"].includes(m.step) ? "open" : "free");
    return {...m,hold,at,beats,seconds:time(at)};
  });
  return {bpm,anchors,moves,total,seconds:time(total),time};
}

// Speech follows the music clock, independent of the camera's speed ramps.
export function routineLineStarts(r?: Routine) {
  if (!r?.dialogueBeats?.length) return [];
  const grid = routineGrid(r);
  return r.dialogueBeats.map(at => at === null ? undefined : grid.time(at));
}

export function routineActors(r:Routine, ids:string[]) {
  const issues: {path:(string|number)[];message:string}[]=[];
  function check(id:string|undefined,...path:(string|number)[]) {
    if (id && !ids.includes(id))
      issues.push({path,message:"Choose a visible actor from "+ids.join(", ")+" or add them to world.actors."});
  }
  check(r.lead,"lead");
  check(r.partner,"partner");
  r.moves?.forEach((m,i)=>m.parts?.forEach((p,j)=>check(p.actor,"moves",i,"parts",j,"actor")));
  r.camera?.forEach((c,i)=>check(c.actor,"camera",i,"actor"));
  r.effects?.forEach((e,i)=>{
    check(e.from,"effects",i,"from");
    check(e.target,"effects",i,"target");
  });
  return issues;
}
