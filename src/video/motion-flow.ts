import { z } from "zod";

export const sceneFlowSchema = z.enum(["smooth", "punchy"]);
export const motionFlowSchema = z.enum(["auto", ...sceneFlowSchema.options]).describe(
  "Auto director plans the story arc, layout, camera, cuts and sound accents together. Smooth and punchy set a fixed movement style. Omit for the original edit. Reduced motion takes priority.",
);
export type MotionFlow = z.infer<typeof motionFlowSchema>;

export type FlowCut = {
  kind: "cut" | "dissolve" | "wipe" | "zoom";
  seconds: number;
};

/** Limit a transition against BOTH shots. A cut must leave the subject
 * readable on fast sequences, especially a short insert between two holds. */
export function flowCut(flow: z.infer<typeof sceneFlowSchema>, index: number, before: number, after: number,
  reveal = false): FlowCut {
  const room = Math.min(before, after);
  const clean: FlowCut = { kind: "cut", seconds: 0 };
  if (!index || !(room >= .8)) return clean;
  const smooth = flow === "smooth";
  const accent = room >= 1.45 && (reveal || index % 3 === 0);
  if (!smooth && !accent) return clean;
  const kind = accent ? (smooth ? "wipe" : "zoom") : "dissolve";
  return { kind, seconds: +Math.min(room * .19, smooth ? (accent ? .38 : .32) : .2).toFixed(3) };
}
