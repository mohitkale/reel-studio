import { z } from "zod";

const pinnedWav = z.string().regex(/^media\/beat-[a-f0-9]{64}\.wav$/);

export const cinematicTrack = z.strictObject({
  file: pinnedWav.describe(
    "The pinned WAV src returned by add_series_media on this episode.",
  ),
  downbeat: z
    .number()
    .min(0)
    .lt(180)
    .default(0)
    .describe(
      "Seconds into the local recording to begin beat one. Review the suggestion before applying it.",
    ),
});

export type CinematicTrack = z.infer<typeof cinematicTrack>;

export const cinematicUpload = z.object({
  kind: z.literal("audio"),
  src: pinnedWav,
  durationSeconds: z.number().positive().max(180),
  proposal: z
    .object({
      bpm: z.number().min(60).max(180),
      offsetSeconds: z.number().nonnegative().max(1),
      confidence: z.number().min(0).max(1),
    })
    .optional(),
});
