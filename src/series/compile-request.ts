import { z } from "zod";
import { scriptInputSchema } from "./script-sequel";
import { starterStyleSchema } from "./channel-starters";

export const compileRequestSchema = z.strictObject({
  storyboard: z.record(z.string(), z.unknown()),
  dryRun: z.boolean().optional(),
  targetSeconds: z.number().int().positive().max(43200).optional(),
  scriptInput: scriptInputSchema.optional(),
  continueScriptFrom: z.string().regex(/^ep_[a-z0-9]{10}$/).optional(),
  requestKey: z.string().min(1).max(120).optional(),
  /** Only for an episode with a temporary starter style override. */
  starterDefaults: starterStyleSchema.optional(),
  id: z
    .string()
    .regex(/^ep_[a-z0-9]{10}$/)
    .optional(),
  revision: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  lockedScenes: z
    .array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/))
    .max(90)
    .optional(),
});
export type CompileRequest = z.infer<typeof compileRequestSchema>;

export const directionActionSchema = z.strictObject({
  id: compileRequestSchema.shape.id.unwrap(),
  revision: compileRequestSchema.shape.revision,
  direction: z.discriminatedUnion("action", [
    z.strictObject({
      action: z.literal("compare"),
      scene: z.string().min(1).max(40),
    }),
    z.strictObject({
      action: z.literal("apply"),
      scene: z.string().min(1).max(40),
      variant: z.number().int().min(0).max(2),
      lock: z.boolean().optional(),
    }),
    z.strictObject({
      action: z.literal("undo"),
      scene: z.string().min(1).max(40),
    }),
    z.strictObject({
      action: z.literal("unlock"),
      scene: z.string().min(1).max(40),
    }),
  ]),
});
export type DirectionAction = z.infer<typeof directionActionSchema>;
