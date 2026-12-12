import { z } from "zod";

/** Shared by the authoring controls and the local, silent composition. */
export const cinematicLook = z.strictObject({
  palette: z.enum(["solar", "aurora", "noir"]).default("solar"),
  motion: z.number().min(0).max(1).default(1),
});
