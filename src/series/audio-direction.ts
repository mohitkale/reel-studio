import { z } from "zod";
export const mixes = {
  "Dialogue first": { musicVolume: 0.2, sfxVolume: 0.35 },
  Balanced: { musicVolume: 0.42, sfxVolume: 0.62 },
  "Narration only": { musicVolume: 0, sfxVolume: 0 },
};
export const dictionarySchema = z
  .array(
    z.object({
      word: z.string().trim().min(1).max(80),
      spoken: z.string().trim().min(1).max(160),
    }),
  )
  .max(50);
export function readDictionary(text: string) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const parsed = dictionarySchema.safeParse(
    lines.map((l) => {
      const [word, ...rest] = l.split("=");
      return { word, spoken: rest.join("=") };
    }),
  );
  if (!parsed.success)
    throw Error(
      "Use up to 50 lines like SQL = sequel, with both sides filled in.",
    );
  if (new Set(parsed.data.map((d) => d.word)).size !== parsed.data.length)
    throw Error("Keep one pronunciation per word.");
  return parsed.data;
}
export function directSpeech<
  T extends { lines?: { text: string; say?: string; ipa?: string }[] },
>(scenes: T[], text: string) {
  const map = new Map(readDictionary(text).map((d) => [d.word, d.spoken]));
  const escaped = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(
    "(?<![\\p{L}\\p{N}_])(?:" + escaped.join("|") + ")(?![\\p{L}\\p{N}_])",
    "gu",
  );
  let skipped = 0;
  const changed: string[] = [];
  const next = scenes.map((s) =>
    !s.lines
      ? s
      : {
          ...s,
          lines: s.lines.map((l) => {
            if (!map.size || typeof l.text !== "string") return l;
            const say = l.text.replace(pattern, (word) => map.get(word)!);
            if (say === l.text) return l;
            if (l.say || l.ipa) {
              skipped++;
              return l;
            }
            if (say.length > 600)
              throw Error(
                "A spoken line exceeds 600 characters. Shorten the pronunciation.",
              );
            changed.push(say);
            return { ...l, say };
          }),
        },
  );
  return { next, skipped, changed };
}
