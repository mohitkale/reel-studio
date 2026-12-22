import { z } from "zod";
import { closeSeriesVoice, seriesSynth } from "../src/library/series-voice";

const request = z.object({
  text: z.string(),
  voiceId: z.string(),
  speed: z.number().positive(),
  frozenIpa: z.boolean(),
});

process.once("disconnect", () => {
  void closeSeriesVoice();
});
process.on("message", async (value: unknown) => {
  let result: Float32Array | string;
  try {
    const { text, voiceId, speed, frozenIpa } = request.parse(value);
    const synth = await seriesSynth(voiceId, speed, frozenIpa);
    result = await synth(text);
  } catch (error) {
    result = error instanceof Error ? error.message : "Could not voice this line.";
  }
  if (process.connected) process.send?.(result);
});
