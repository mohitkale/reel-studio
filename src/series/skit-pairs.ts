import { z } from "zod";
import type { ChannelProfile } from "./channel";
import type { CastMember } from "./schema";
import { isCloudVoice } from "./voice-selection";

type Actor = ChannelProfile["cast"][number];
export type SkitPair = {
  name: string;
  cast: [Actor, Actor];
  replacedCloudVoices?: string[];
};

export const starterPairs: SkitPair[] = [
  {
    name: "Office hours",
    cast: [
      {
        id: "mira",
        name: "Mira",
        style: "round",
        color: "#22d3ee",
        voiceId: "bf_emma",
        appearance: {
          hair: "curl",
          glasses: true,
          clothing: "coat",
          fabric: "#276899",
        },
      },
      {
        id: "theo",
        name: "Theo",
        style: "thick",
        color: "#ffb34d",
        voiceId: "bm_george",
        appearance: { hair: "crop", clothing: "shirt", fabric: "#92391c" },
      },
    ],
  },
  {
    name: "Human and robot",
    cast: [
      // The opening speaker holds the sample phone. Byte's longer arm keeps it clear of the face.
      {
        id: "byte",
        name: "Byte",
        style: "robot",
        color: "#86efac",
        voiceId: "am_michael",
        speed: 0.92,
      },
      {
        id: "pip",
        name: "Pip",
        style: "chibi",
        color: "#7dd3fc",
        voiceId: "af_heart",
        appearance: { hair: "crop", proportions: "compact" },
      },
    ],
  },
];

// Store references only. A new episode reads the library's latest looks and voices.
export const pairRefs = z.array(
  z.object({
    name: z.string().trim().min(1).max(48),
    left: z.string(),
    right: z.string(),
  }),
);
export type PairRef = z.infer<typeof pairRefs>[number];

export function libraryPair(ref: PairRef, library: CastMember[]): SkitPair {
  const replacedCloudVoices: string[] = [];
  const actor = (id: string, left: boolean): Actor => {
    const member = library.find((c) => c.id === id);
    if (!member)
      throw Error("Choose two characters still in your cast library.");
    const { name, voice, style, appearance, color, rig } = member;
    if (rig)
      throw Error(
        "Use the full Series editor for characters with custom artwork.",
      );
    if (!name.trim() || /[:/\\\n\r]/.test(name))
      throw Error(
        "Use character names without colons, slashes or line breaks.",
      );
    if (voice && isCloudVoice(voice)) replacedCloudVoices.push(name);
    return {
      id,
      name: name.trim(),
      style,
      color: color ?? (left ? "#22d3ee" : "#ffb34d"),
      ...(appearance ? { appearance } : {}),
      ...(voice && !isCloudVoice(voice)
        ? { voiceId: voice.voiceId, speed: voice.speed }
        : { voiceId: left ? "af_heart" : "am_michael" }),
    };
  };
  const left = actor(ref.left, true),
    right = actor(ref.right, false);
  if (
    left.id === right.id ||
    left.name.toLowerCase() === right.name.toLowerCase()
  )
    throw Error("Choose two characters with different names.");
  return { name: ref.name, cast: [left, right], replacedCloudVoices };
}
