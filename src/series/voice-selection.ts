import { z } from "zod";

const local = z.strictObject({
  provider: z.literal("kokoro").optional(),
  voiceId: z
    .string()
    .regex(/^[a-z][fm]_[a-z0-9_]+$/)
    .default("af_heart"),
  speed: z.number().min(0.7).max(1.3).default(1.04),
  modelId: z.literal("kokoro-82M").optional(),
  language: z.enum(["en", "es"]).optional(),
});
const base = {
  language: z.enum(["en", "hi"]),
  speed: z.number().min(0.7).max(1.2).default(1),
};
export const seriesVoiceSchema = z.discriminatedUnion("provider", [
  local,
  z.strictObject({
    ...base,
    provider: z.literal("cartesia"),
    voiceId: z.uuid(),
    modelId: z.literal("sonic-3.5").default("sonic-3.5"),
    emotion: z
      .enum(["neutral", "happy", "sad", "angry", "excited", "calm"])
      .optional(),
  }),
  z.strictObject({
    ...base,
    provider: z.literal("elevenlabs"),
    voiceId: z.string().regex(/^[A-Za-z0-9]{20}$/),
    modelId: z
      .enum(["eleven_multilingual_v2", "eleven_flash_v2_5"])
      .default("eleven_multilingual_v2"),
    stability: z.number().min(0).max(1).optional(),
    similarity: z.number().min(0).max(1).optional(),
  }),
]);
export type SeriesVoice = z.infer<typeof seriesVoiceSchema>;
export type CloudVoice = Extract<
  SeriesVoice,
  { provider: "cartesia" | "elevenlabs" }
>;
export function isCloudVoice(voice: SeriesVoice): voice is CloudVoice {
  return voice.provider === "cartesia" || voice.provider === "elevenlabs";
}
export function lineVoice(
  episode: { voice: SeriesVoice; cast?: { id: string; voice?: SeriesVoice }[] },
  who?: string,
) {
  return episode.cast?.find((c) => c.id === who)?.voice ?? episode.voice;
}

export function localHindiSpeech(
  v: SeriesVoice,
  language: string | undefined,
  text: string,
) {
  return (
    !isCloudVoice(v) &&
    (/\p{Script=Devanagari}/u.test(text) ||
      /^h[fm]_/.test(v.voiceId) ||
      (/^(hi|hindi|hinglish)(-|$)/i.test(language ?? "") &&
        v.language !== "en"))
  );
}
