import type { SeriesEpisode } from "@/series/schema";
import { voiceEpisode, readMono16 } from "@/series/voice";
import { seriesPhonemes, seriesSynth } from "./series-voice";
import { readSeriesTake } from "./series-cloud-takes";
import type { SeriesVoice } from "@/series/voice-selection";

/** Rendering is always local, including when a saved take originally came from a vendor. */
export function voiceSeries(
  ep: SeriesEpisode,
  onTake?: () => void,
  signal?: AbortSignal,
) {
  const local = (v: SeriesVoice) => async (text: string) => {
    signal?.throwIfAborted();
    if (
      /\p{Script=Devanagari}/u.test(text) ||
      (/^(hi|hindi|hinglish)(-|$)/i.test(ep.language ?? "") &&
        !/^[\x00-\x7F]*$/.test(text)) ||
      /^h[fm]_/.test(v.voiceId)
    )
      throw new Error(
        "The local Series phonemizer speaks English. Select a Hindi provider for this line.",
      );
    const samples = await (await seriesSynth(v.voiceId, v.speed))(text);
    onTake?.();
    return samples;
  };
  return voiceEpisode(ep, local(ep.voice), {
    ttsFor: local,
    phonemes: seriesPhonemes,
    cloudTake: async (v, text, location) => {
      signal?.throwIfAborted();
      const t = await readSeriesTake(v, text, location);
      onTake?.();
      return { samples: readMono16(t.wav), words: t.words };
    },
  });
}
