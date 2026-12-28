import path from "node:path";
import { createKokoroServerProvider } from "@/providers/voice/kokoro-server";
import { cachedSynth, readMono16, SERIES_VOICE_RATE } from "@/series/voice";
import { envelopeMouth } from "@/series/visemes";
import { videoStoryboardSchema } from "@/storyboard/schema";
import script from "../../../../examples/series/storyboards/double-coffee.json";

export const duration = 20;
export const rate = SERIES_VOICE_RATE;

// Start times are editorial beats. The lip track follows the actual performance.
const cues: Record<string, [number, number]> = {
  double: [0.13, 1.08],
  easy: [2.04, 1.08],
  stop: [3.88, 1.04],
  safe: [5.04, 0.96],
  delay: [5.79, 1.12],
  half: [7.83, 1.05],
  full: [9.48, 1.1],
  catch: [12.14, 1],
  duck: [13.56, 0.9],
  tea: [17.31, 0.96],
};

export async function dialogue(folder: string) {
  const board = videoStoryboardSchema.parse(script);
  const provider = createKokoroServerProvider();
  const lines = [];
  const beats = Object.entries(cues);
  if (board.scenes.length !== beats.length)
    throw new Error("Double Coffee needs one scene per dialogue cue.");
  for (const [index, scene] of board.scenes.entries()) {
    const [key, [at, speed]] = beats[index]!;
    if (scene.staging?.key !== key)
      throw new Error(`Expected scene ${index + 1} to have staging.key "${key}".`);
    const speaker = scene.staging.speaker;
    const voiceId = script.pack.cast.find((actor) => actor.id === speaker)?.voiceId;
    if (!voiceId || !speaker)
      throw new Error(`Missing cast voice for scene "${key}".`);
    const speech = cachedSynth(async (text) => {
      const { wav } = await provider.synth!({
        voiceId, rawText: true, speed, text, sampleRate: rate,
      });
      return readMono16(wav);
    }, voiceId + "-" + speed, path.join(folder, "takes"));
    const text = scene.narration;
    const take = await speech(text);
    const end = at + take.length / rate;
    console.log(key, at, end.toFixed(3));
    lines.push({ at, end, key, text, speaker, take, mouth: envelopeMouth(take) });
  }
  return lines;
}
