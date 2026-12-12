import { z } from "zod";

/** Shared by the authoring controls and the local, silent composition. */
export const cinematicLook = z.strictObject({
  palette: z
    .enum(["solar", "aurora", "noir"])
    .default("solar")
    .describe(
      "Choose gold and teal, green and violet, or monochrome with red accents.",
    ),
  motion: z
    .number()
    .min(0)
    .max(1)
    .default(1)
    .describe("Camera travel from 0 for fixed framing to 1 for the full dive."),
});

export const cinematicSettings = cinematicLook.extend({
  bpm: z
    .number()
    .min(60)
    .max(180)
    .default(98)
    .describe(
      "Local score tempo in beats per minute. The cut lasts sixteen beats.",
    ),
});
export type CinematicSettings = z.infer<typeof cinematicSettings>;
