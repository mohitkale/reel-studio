import { z } from "zod";
import { SERIES_ASPECTS } from "./aspect";
export const recipeQuery = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z0-9-]{1,100}$/)
    .optional(),
  intent: z.string().trim().max(90).optional(),
  aspect: z.enum(SERIES_ASPECTS).optional(),
  sound: z.enum(["speech", "silent", "score"]).optional(),
  cast: z.enum(["yes", "no"]).optional(),
  media: z.enum(["video", "image", "cast", "table"]).optional(),
  maxSeconds: z.number().positive().max(3600).optional(),
  offset: z.number().int().min(0).max(10000).optional(),
  limit: z.number().int().min(1).max(20).optional(),
});
export type RecipeQuery = z.infer<typeof recipeQuery>;
export const featuredRecipes = [
  "promo-reveal",
  "promo-solution",
  "promo-before-after",
  "sitcom-toast",
  "math-area",
  "geo-story",
] as const;
