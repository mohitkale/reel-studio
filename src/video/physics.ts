import { z } from "zod";

export const physicsCueSchema = z.strictObject({
  preset: z.enum(["bounce", "dominoes", "strike", "pendulum"]),
  at: z.number().min(0).max(30).optional().describe("Release time in scene seconds."),
  gravity: z.number().min(0.4).max(2).optional(),
  bounce: z.number().min(0).max(0.9).optional().describe("Ball restitution."),
  reaction: z.enum(["none", "jump", "duck", "fall"]).optional(),
  actor: z.string().min(1).max(80).optional().describe("Stickman actor to react on first impact."),
});

export type PhysicsCue = z.infer<typeof physicsCueSchema>;
