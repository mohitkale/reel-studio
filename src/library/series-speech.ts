import { execFileSync } from "node:child_process";
import type { SeriesEpisode } from "@/series/schema";
import { voiceEpisode, readMono16, SERIES_VOICE_RATE } from "@/series/voice";
import {
  breathSeconds,
  narrationPhrases,
  paceFactor,
} from "@/series/narration";
import { seriesPhonemes, seriesSynth } from "./series-voice";
import { readSeriesTake } from "./series-cloud-takes";
import { localHindiSpeech, type SeriesVoice } from "@/series/voice-selection";

/** Pitch-preserving local correction for saved audio or an unusually fast retry. */
function easePace(samples: Float32Array, text: string, speed: number) {
  const factor = paceFactor(text, samples.length / SERIES_VOICE_RATE, speed);
  if (factor === 1) return samples;
  const bytes = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-f",
      "f32le",
      "-ar",
      String(SERIES_VOICE_RATE),
      "-ac",
      "1",
      "-i",
      "pipe:0",
      "-af",
      `atempo=${factor}`,
      "-f",
      "f32le",
      "pipe:1",
    ],
    {
      input: samples,
      maxBuffer: samples.byteLength * 2 + 65536,
      timeout: 30000,
    },
  );
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
}

/** Rendering is always local, including when a saved take originally came from a vendor. */
export function voiceSeries(
  ep: SeriesEpisode,
  onTake?: () => void,
  signal?: AbortSignal,
) {
  const local = (v: SeriesVoice) => async (text: string) => {
    signal?.throwIfAborted();
    if (localHindiSpeech(v, ep.language, text))
      throw new Error(
        "The local Series phonemizer speaks English. Select a Hindi provider for this line.",
      );
    const parts: Float32Array[] = [];
    const phrases = narrationPhrases(text);
    for (const [i, phrase] of phrases.entries()) {
      const speak = async (speed: number) => {
        signal?.throwIfAborted();
        const synth = await seriesSynth(v.voiceId, speed, v.language === "es");
        return synth(phrase);
      };
      let samples = await speak(v.speed);
      const factor = paceFactor(
        phrase,
        samples.length / SERIES_VOICE_RATE,
        v.speed,
      );
      if (factor < 1) {
        const slower = Math.max(0.7, Math.round(v.speed * factor * 100) / 100);
        if (slower < v.speed) {
          const retry = await speak(slower);
          if (retry.length > samples.length) samples = retry;
        }
        samples = easePace(samples, phrase, v.speed);
      }
      parts.push(samples);
      if (i < phrases.length - 1)
        parts.push(
          new Float32Array(
            Math.round(SERIES_VOICE_RATE * breathSeconds(phrase)),
          ),
        );
    }
    if (parts.length === 1) return parts[0]!;
    const audio = new Float32Array(parts.reduce((sum, p) => sum + p.length, 0));
    let offset = 0;
    for (const part of parts) {
      audio.set(part, offset);
      offset += part.length;
    }
    return audio;
  };
  return voiceEpisode(ep, local(ep.voice), {
    ttsFor: local,
    onLine: onTake,
    phonemes: seriesPhonemes,
    cloudTake: async (v, text, location) => {
      signal?.throwIfAborted();
      const t = await readSeriesTake(v, text, location);
      const original = readMono16(t.wav);
      const samples = easePace(original, text, v.speed);
      const ratio = samples.length / original.length;
      const words =
        ratio === 1
          ? t.words
          : t.words?.map((w) => ({
              ...w,
              startSeconds: w.startSeconds * ratio,
              endSeconds: w.endSeconds * ratio,
            }));
      return { samples, words };
    },
  });
}
