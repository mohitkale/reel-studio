import { z } from "zod";

/** The first two cast slots work behind the counter. Slot three is a visitor. */
export const cafeSettings = z.strictObject({
  sign: z.string().trim().min(1).max(13).default("Double").describe("First line of the café sign."),
  subtitle: z.string().trim().min(1).max(16).default("COFFEE").describe("Second line of the café sign."),
  limit: z.number().int().min(1).max(9999).default(1000).describe("Cup limit displayed by the coffee machine."),
  reduced: z.boolean().optional().describe("Use simplified motion for the café."),
});

export const cafeActions = [
  "look", "reach", "press", "wave", "react", "hold", "throw", "catch",
  "drop", "spill", "miss", "duck", "enter", "exit", "reset", "ring", "rewind",
] as const;
export const cafeCameras = ["auto", "wide", "left", "right", "guest", "button", "display", "action", "board"] as const;
export const cafeExpressions = ["smile", "flat", "frown", "gasp"] as const;
export const cafeTargets = ["left", "right", "guest", "display", "button", "cup", "viewer"] as const;
export const cafeAction = z.strictObject({
  action: z.enum(cafeActions).describe("Gesture, movement or prop cue for this shot."),
  actor: z.enum(["left", "right", "guest"]).optional().describe("Which barista or guest performs the cue. Defaults to the speaker."),
  at: z.number().min(0).max(29).optional().describe("Seconds from the start of this shot."),
  target: z.enum(cafeTargets).optional().describe("Person or object to look at or aim for."),
  prop: z.enum(["cup", "bean", "tea"]).optional().describe("Item used by this cue."),
  vx: z.number().min(-1600).max(1600).optional().describe("Initial horizontal velocity in pixels per second. Positive moves right."),
  vy: z.number().min(-1600).max(1000).optional().describe("Initial vertical velocity in pixels per second. Negative moves up."),
  spin: z.number().min(-1080).max(1080).optional().describe("Initial rotation in degrees per second."),
});
export const cafeBeat = z.strictObject({
  camera: z.enum(cafeCameras).optional().describe("Choose a framing or let the action choose automatically."),
  expression: z.enum(cafeExpressions).optional().describe("Expression for the speaker."),
  look: z.enum(cafeTargets).optional().describe("Where the speaker looks."),
  count: z.number().int().min(0).max(9999).optional().describe("Number of cups on the machine display."),
  rows: z.number().int().min(0).max(5).optional().describe("Number of rows of cups to show."),
  stack: z.boolean().optional().describe("Animate cups stacking."),
  card: z.strictObject({
    heading: z.string().trim().min(1).max(30).describe("Short title on the board."),
    text: z.string().trim().min(1).max(26).describe("Main line on the board."),
    detail: z.string().trim().min(1).max(40).optional().describe("Optional supporting line on the board."),
  }).optional().describe("Show an explanation on the chalkboard."),
  lead: z.number().min(0).max(5).optional().describe("Seconds before the line begins."),
  tail: z.number().min(0).max(5).optional().describe("Seconds to hold after the line ends."),
  actions: z.array(cafeAction).max(10).optional().describe("Timed directions for the cast and props in this shot."),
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
