import { z } from "zod";
import { compileRequestSchema } from "./compile-request";
import { compatibleStyles, performances, reactionSchema } from "./reaction";
export const reactionQuery = z.strictObject({
  intent: z.string().trim().max(64).optional(),
  style: z.enum(compatibleStyles).optional(),
  maxSeconds: z.number().min(0.6).max(5).optional(),
  intensity: reactionSchema.shape.intensity,
  audio: z.enum(["sound", "quiet"]).optional(),
  motion: z.enum(["full", "reduced"]).optional(),
  limit: z.number().int().min(1).max(16).optional(),
  offset: z.number().int().min(0).max(1000).optional(),
});
export function findReactions(query: z.infer<typeof reactionQuery>) {
  const { intent = "", maxSeconds = 5, limit = 6, offset = 0 } = query;
  const items = performances.filter(
    (p) =>
      (p.id + " " + p.family + " " + p.intent)
        .toLowerCase()
        .includes(intent.toLowerCase()) &&
      p.duration <= maxSeconds &&
      (!query.audio || (p.audio === "off") === (query.audio === "quiet")),
  );
  return {
    total: items.length,
    offset,
    items: items
      .slice(offset, offset + limit)
      .map((p) => ({
        ...p,
        styles: query.style ? [query.style] : compatibleStyles,
        example: {
          id: p.id,
          version: 1 as const,
          actor: "kit",
          anchor: { line: 0 },
          seed: 17,
          intensity: query.intensity ?? "normal",
          ...(query.motion === "reduced"
            ? { camera: "fixed" as const, intensity: "soft" as const }
            : {}),
        },
      })),
  };
}
const scene = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
export const performanceRequest = z.strictObject({
  id: compileRequestSchema.shape.id.unwrap(),
  revision: compileRequestSchema.shape.revision,
  performance: z.discriminatedUnion("action", [
    z.strictObject({ action: z.literal("inspect"), scene }),
    z.strictObject({
      action: z.literal("audition"),
      scene,
      reaction: reactionSchema.nullable(),
    }),
    z.strictObject({
      action: z.literal("apply"),
      scene,
      reaction: reactionSchema.nullable(),
    }),
    z.strictObject({ action: z.literal("undo"), scene }),
  ]),
});
export type PerformanceRequest = z.infer<typeof performanceRequest>;
