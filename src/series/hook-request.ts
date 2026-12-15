import { z } from "zod";
import { compileRequestSchema } from "./compile-request";
import { openingSchema } from "./opening";

const variant = z.string().regex(/^hook-[0-9a-f]{1,8}$/);
export const hookRequest = z.strictObject({
  id: compileRequestSchema.shape.id.unwrap(),
  revision: compileRequestSchema.shape.revision,
  hook: z.discriminatedUnion("action", [
    z.strictObject({
      action: z.literal("plan"),
      lines: openingSchema.shape.lines.optional(),
    }),
    z.strictObject({ action: z.literal("audition"), opening: openingSchema }),
    z.strictObject({
      action: z.literal("apply"),
      opening: openingSchema,
      variant,
    }),
    z.strictObject({
      action: z.literal("copy"),
      opening: openingSchema,
      variant,
      key: z.string().trim().min(1).max(100),
    }),
    z.strictObject({ action: z.literal("restore") }),
  ]),
});
export type HookRequest = z.infer<typeof hookRequest>;
