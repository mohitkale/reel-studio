import { z } from "zod";

export const compileRequestSchema = z.strictObject({
  storyboard: z.record(z.string(), z.unknown()),
  dryRun: z.boolean().optional(),
  requestKey: z.string().min(1).max(120).optional(),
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
