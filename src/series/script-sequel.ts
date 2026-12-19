import { z } from "zod";
import { SERIES_ASPECTS } from "./aspect";
import { outlinePosition } from "./outline-source";
import { seriesVoiceSchema, isCloudVoice } from "./voice-selection";

export const scriptInputSchema = z.enum(["headlines", "narration"]);
export type ScriptInput = z.infer<typeof scriptInputSchema>;
const scriptKey = /^scene-\d+$/;
// Older guided scripts retain their original storyboard even after manual edits.
const scriptBoardSource = z.object({
  pack: z.object({ id: z.literal("recipe-explainer") }),
  scenes: z.array(z.object({
    staging: z.object({ key: z.string().regex(scriptKey) }),
  })).min(2),
});

export function isScriptBoard(board: unknown) {
  return scriptBoardSource.safeParse(board).success;
}

const source = z.object({
  episode: z.object({
    mark: z.string(),
    aspect: z.enum(SERIES_ASPECTS).default("16:9"),
    scriptInput: scriptInputSchema.optional(),
  }),
  voice: seriesVoiceSchema,
  scenes: z.array(z.object({ slug: z.string(), format: z.string() })).min(1),
  channel: z.undefined().optional(),
  cut: z.undefined().optional(),
  authoring: z.object({ variation: z.undefined().optional(), source: z.unknown().optional() }).optional(),
});

/** Script reels are unnumbered until the creator names a show. */
export function scriptSequel(raw: unknown) {
  const parsed = source.safeParse(raw);
  if (!parsed.success) return;
  const { episode, voice, scenes, authoring } = parsed.data;
  // Only unmarked, pre-metadata scripts need the original naming convention.
  if (!episode.scriptInput && !isScriptBoard(authoring?.source)) {
    if (scenes.length < 2 || scenes.some((s) => s.format !== "compose" || !scriptKey.test(s.slug)))
      return;
  }
  const prev = outlinePosition(episode.mark);
  const name = episode.mark.split(/\s+·|\s+S\d+\s*E\d+|\s+—\s+/i)[0]!.trim();
  return {
    scriptInput: episode.scriptInput ?? "headlines",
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
