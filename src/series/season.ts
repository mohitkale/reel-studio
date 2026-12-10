import { z } from "zod";
const key = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
export const seasonManifestSchema = z
  .strictObject({
    version: z.literal(1),
    id: key,
    concurrency: z.number().int().min(1).max(3).default(1),
    maxSeconds: z.number().int().min(1).max(36000).default(3600),
    episodes: z
      .array(
        z.strictObject({
          key,
          after: z.array(key).max(20).default([]),
          sequelOf: key.optional(),
          storyboard: z.record(z.string(), z.unknown()),
        }),
      )
      .min(1)
      .max(50),
  })
  .superRefine((s, ctx) => {
    const seen = new Set<string>();
    for (const [i, e] of s.episodes.entries()) {
      if (seen.has(e.key))
        ctx.addIssue({
          code: "custom",
          path: ["episodes", i, "key"],
          message: "Duplicate season entry.",
        });
      for (const k of [...e.after, ...(e.sequelOf ? [e.sequelOf] : [])])
        if (!seen.has(k))
          ctx.addIssue({
            code: "custom",
            path: ["episodes", i],
            message: "Prerequisite must precede this entry: " + k,
          });
      seen.add(e.key);
    }
  });
export type SeasonManifest = z.infer<typeof seasonManifestSchema>;
export const seasonActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("check"),
    manifest: seasonManifestSchema,
  }),
  z.strictObject({ action: z.literal("run"), manifest: seasonManifestSchema }),
  z.strictObject({
    action: z.literal("resume"),
    run: digest,
    only: z.array(key).min(1).max(50).optional(),
  }),
  z.strictObject({ action: z.literal("status"), run: digest }),
  z.strictObject({ action: z.literal("cancel"), run: digest }),
]);
