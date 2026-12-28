import { z } from "zod";

/** The first two cast slots work behind the counter. Slot three is a visitor. */
export const cafeSettings = z.strictObject({
  sign: z.string().trim().min(1).max(13).default("Double"),
  subtitle: z.string().trim().min(1).max(16).default("COFFEE"),
  limit: z.number().int().min(1).max(9999).default(1000),
  reduced: z.boolean().optional(),
});

export const cafeActions = [
  "look", "reach", "press", "wave", "react", "hold", "throw", "catch",
  "drop", "spill", "miss", "duck", "enter", "exit", "reset", "ring", "rewind",
] as const;
export const cafeCameras = ["auto", "wide", "left", "right", "guest", "button", "display", "action", "board"] as const;
export const cafeExpressions = ["smile", "flat", "frown", "gasp"] as const;
export const cafeTargets = ["left", "right", "guest", "display", "button", "cup", "viewer"] as const;
export const cafeAction = z.strictObject({
  action: z.enum(cafeActions),
  actor: z.enum(["left", "right", "guest"]).optional(),
  at: z.number().min(0).max(29).optional().describe("Seconds from the start of this shot."),
  target: z.enum(cafeTargets).optional(),
  prop: z.enum(["cup", "bean", "tea"]).optional(),
  vx: z.number().min(-1600).max(1600).optional(),
  vy: z.number().min(-1600).max(1000).optional(),
  spin: z.number().min(-1080).max(1080).optional(),
});
export const cafeBeat = z.strictObject({
  camera: z.enum(cafeCameras).optional(),
  expression: z.enum(cafeExpressions).optional(),
  look: z.enum(cafeTargets).optional(),
  count: z.number().int().min(0).max(9999).optional(),
  rows: z.number().int().min(0).max(5).optional(),
  stack: z.boolean().optional(),
  card: z.strictObject({
    heading: z.string().trim().min(1).max(30),
    text: z.string().trim().min(1).max(26),
    detail: z.string().trim().min(1).max(40).optional(),
  }).optional(),
  lead: z.number().min(0).max(5).optional(),
  tail: z.number().min(0).max(5).optional(),
  actions: z.array(cafeAction).max(10).optional(),
});
export type CafeBeat = z.infer<typeof cafeBeat>;
export type CafeAction = z.infer<typeof cafeAction>;

// Hold the shot for the contact, even with a one-word line.
export function cafeTiming(beat: CafeBeat, hint = 0) {
  const lead = beat.lead ?? .18;
  let hold = Math.max(1, hint);
  for (const action of beat.actions ?? []) {
    const after = action.action === "press" ? .45 : .15;
    hold = Math.max(hold, (action.at ?? lead) + after);
  }
  return { lead, tail: beat.tail ?? .28, hold };
}

export function cafeCamera(beat: CafeBeat, actor: "left" | "right" | "guest", index: number) {
  if (beat.camera && beat.camera !== "auto") return beat.camera;
  if (beat.card) return "board";
  if (beat.actions?.some(a => a.action === "press")) return "button";
  if (beat.actions?.some(a => ["catch","spill","drop","throw"].includes(a.action))) return "action";
  if (actor === "guest") return "guest";
  if (!index || index % 3 === 0) return "wide";
  return beat.count !== undefined ? "display" : actor;
}
