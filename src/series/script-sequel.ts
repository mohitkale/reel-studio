import { z } from "zod";
import { SERIES_ASPECTS } from "./aspect";
import { outlinePosition } from "./outline-source";
import { seriesVoiceSchema, isCloudVoice } from "./voice-selection";

const source = z.object({
  episode: z.object({ mark: z.string(), aspect: z.enum(SERIES_ASPECTS).default("16:9") }),
  voice: seriesVoiceSchema,
  scenes: z.array(z.object({ slug: z.string().regex(/^scene-\d+$/), format: z.literal("compose") })).min(2),
  channel: z.undefined().optional(),
  cut: z.undefined().optional(),
  authoring: z.object({ variation: z.undefined().optional() }).optional(),
});

/** Script reels are unnumbered until the creator names a show. */
export function scriptSequel(raw: unknown) {
  const parsed = source.safeParse(raw);
  if (!parsed.success) return;
  const { episode, voice } = parsed.data;
  const prev = outlinePosition(episode.mark);
  const name = episode.mark.split(/\s+·|\s+S\d+\s*E\d+|\s+—\s+/i)[0]!.trim();
  return {
    name, format: episode.aspect, season: prev?.season ?? 1,
    number: (prev?.number ?? 1) + 1,
    voice: isCloudVoice(voice) ? "Local Heart (choose cloud speech separately)" : voice.voiceId,
  };
}

export function sequelTitle(name: string, season: number, number: number, title: string) {
  if (!name.trim() || name.includes("·") || name.length > 40)
    throw Error("Use a show name of 1 to 40 characters without a middle dot.");
  if (!Number.isInteger(number) || number < 1 || number > 999)
    throw Error("Choose an episode number from 1 to 999.");
  const mark = `${name.trim()} · S${season} · E${String(number).padStart(2, "0")} · ${title.trim()}`;
  if (mark.length > 80) throw Error("Shorten the show name or title to fit 80 characters together.");
  return mark;
}
