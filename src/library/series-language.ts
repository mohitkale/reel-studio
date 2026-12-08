/**
 * Language versions of a series episode (M9.5), shared by the dashboard, REST
 * and MCP. Without a translation: the words to translate, the voice for the
 * language and a prompt for any chat assistant. With one (typed in, pasted
 * back, or from a configured AI provider): a new episode, the translated copy.
 * The source episode is never changed.
 */
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";

import {
  seriesLanguageVersion,
  seriesScreenTexts,
  seriesSpokenLines,
  seriesTranslationPrompt,
  seriesVoiceFor,
  type SeriesScreenText,
  type SeriesSpokenLine,
} from "@/series/language";
import { getAIProvider } from "@/providers/ai/registry";
import { AI_PROVIDER_IDS } from "@/providers/ai/types";
import { ProviderError } from "@/providers/voice/types";
import {
  createSeriesEpisode,
  getSeriesEpisode,
  seriesEpisodeDir,
  type SeriesEpisodeDetail,
} from "@/library/series-episodes";

export const seriesLanguageInputSchema = z.object({
  language: z.string().trim().min(2).max(40),
  /** One per spoken line, in order (from `lines` of the source view). */
  lines: z
    .array(
      z.union([
        z.string().min(1).max(600),
        z.object({
          text: z.string().min(1).max(600),
          say: z.string().min(1).max(600).optional(),
        }),
      ]),
    )
    .max(2000)
    .optional(),
  /** Words on screen by path; paths left out keep their words. */
  screen: z.record(z.string().max(200), z.string().max(600)).optional(),
  voiceId: z.string().min(1).max(40).optional(),
  /** Translate with this AI provider instead (configured in Settings). */
  providerId: z.enum(AI_PROVIDER_IDS).optional(),
  modelId: z.string().max(200).optional(),
  name: z.string().max(120).optional(),
});
export type SeriesLanguageInput = z.input<typeof seriesLanguageInputSchema>;

export interface SeriesLanguageSource {
  language: string;
  voiceId: string | null;
  lines: SeriesSpokenLine[];
  screen: SeriesScreenText[];
  prompt: string;
}

export interface SeriesLanguageResult {
  episode: SeriesEpisodeDetail;
  language: string;
  voiceId: string | null;
  /** Word cues turned into line cues. */
  cues: number;
}

/** What to translate for `language`, and the prompt that asks a chat assistant for it. */
export async function seriesLanguageSource(
  id: string,
  language: string,
): Promise<SeriesLanguageSource> {
  const { json } = await getSeriesEpisode(id);
  return {
    language,
    voiceId: seriesVoiceFor(language) ?? null,
    lines: seriesSpokenLines(json),
    screen: seriesScreenTexts(json),
    prompt: seriesTranslationPrompt(json, language),
  };
}

/** Translate the words with a configured AI provider, 20 at a time. */
async function translateWithProvider(
  json: unknown,
  input: z.infer<typeof seriesLanguageInputSchema>,
): Promise<{
  lines: Array<{ text: string; say?: string }>;
  screen: Record<string, string>;
}> {
  const provider = getAIProvider(input.providerId!);
  if (!provider.isConfigured())
    throw new ProviderError(
      "Configure this AI provider in Settings first",
      400,
    );
  const spoken = seriesSpokenLines(json);
  const screen = seriesScreenTexts(json);
  const items = [
    ...spoken.map((l) => ({
      sceneId: l.path,
      text: l.text,
      spokenText: l.say ?? l.text,
    })),
    ...screen.map((s) => ({
      sceneId: s.path,
      text: s.text,
      spokenText: s.text,
    })),
  ];
  const out: Array<{ text: string; spokenText: string }> = [];
  for (let i = 0; i < items.length; i += 20) {
    const batch = items.slice(i, i + 20);
    const plan = await provider.generatePlan({
      mode: "translate",
      translationLanguage: input.language,
      brief: JSON.stringify(batch),
      sceneCount: batch.length,
      ...(input.modelId ? { modelId: input.modelId } : {}),
      videoEngine: "hyperframes",
      mediaPreference: "none",
    });
    if (plan.scenes.length !== batch.length)
      throw new ProviderError(
        "The translation changed the number of lines. Try again or paste the translation by hand.",
        502,
      );
    out.push(
      ...plan.scenes.map((s) => ({
        text: s.text,
        spokenText: s.spokenText ?? s.text,
      })),
    );
  }
  return {
    lines: out.slice(0, spoken.length).map((l) => ({
      text: l.text,
      ...(l.spokenText !== l.text ? { say: l.spokenText } : {}),
    })),
    screen: Object.fromEntries(
      screen.map((s, i) => [s.path, out[spoken.length + i]!.text]),
    ),
  };
}

/** A translated copy of episode `id` as a new episode. */
export async function createSeriesLanguageVersion(
  id: string,
  raw: SeriesLanguageInput,
): Promise<SeriesLanguageResult> {
  const input = seriesLanguageInputSchema.parse(raw);
  const source = await getSeriesEpisode(id);
  let lines = input.lines;
  let screen = input.screen;
  if (!lines) {
    if (!input.providerId)
      throw new ProviderError(
        "Give the translated lines, or a providerId to translate with",
        400,
      );
    ({ lines, screen } = await translateWithProvider(source.json, input));
  }
  let made;
  try {
    made = seriesLanguageVersion(source.json, {
      language: input.language,
      lines,
      ...(screen ? { screen } : {}),
      ...(input.voiceId ? { voiceId: input.voiceId } : {}),
    });
  } catch (e) {
    throw new ProviderError((e as Error).message, 400);
  }
  const episode = await createSeriesEpisode({
    episode: made.episode,
    name: input.name?.trim() || `${source.name} (${input.language})`,
  });
  // the copy shows the same pictures, clips, logo and stings
  const media = path.join(seriesEpisodeDir(id), "media");
  if (existsSync(media))
    await fs.cp(media, path.join(seriesEpisodeDir(episode.id), "media"), {
      recursive: true,
    });
  return {
    episode,
    language: input.language,
    voiceId: made.voiceId ?? null,
    cues: made.cues,
  };
}
