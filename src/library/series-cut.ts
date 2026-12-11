import { existsSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { compileSeries } from "@/series/compile";
import { cutRequestSchema } from "@/series/cut-request";
import { episodeSchema } from "@/series/schema";
import { seriesLanguageVersion, seriesScreenTexts } from "@/series/language";
import { SERIES_PLATFORM_PRESETS } from "@/series/platforms";
import { draftTimeline } from "@/series/draft";
import { ProviderError } from "@/providers/voice/types";
import { z } from "zod";
import {
  getSeriesEpisode,
  createSeriesEpisode,
  episodeRevision,
} from "./series-episodes";
import { isCloudVoice } from "@/series/voice-selection";
const localRequire = createRequire(path.join(process.cwd(), "package.json"));
export function makeSeriesCut(raw: unknown, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const spec = cutRequestSchema.parse(raw);
  const master = compileSeries(spec.master).episode,
    sourceRevision = episodeRevision(master);
  if (spec.sourceRevision && spec.sourceRevision !== sourceRevision)
    throw new ProviderError(
      "Master revision changed. Review the cut again.",
      409,
    );
  const kept = master.scenes.filter((s) => spec.scenes.includes(s.slug));
  if (JSON.stringify(kept.map((s) => s.slug)) !== JSON.stringify(spec.scenes))
    throw new ProviderError(
      "Choose distinct existing scene keys in master order.",
      400,
    );
  if (
    kept[0]!.id !== master.scenes[0]!.id ||
    kept.at(-1)!.id !== master.scenes.at(-1)!.id
  )
    throw new ProviderError(
      "Keep the opening hook and the concluding scene.",
      400,
    );
  const ids = new Set(kept.map((s) => s.id));
  let episode = structuredClone({ ...master, scenes: kept });
  episode.episode.aspect = spec.aspect;
  const meta = episode.episode;
  if (meta.markFrom && !ids.has(meta.markFrom)) meta.markFrom = kept[0]!.id;
  if (meta.markTo && !ids.has(meta.markTo)) meta.markTo = kept.at(-1)!.id;
  meta.noCaps = meta.noCaps.filter((k) => ids.has(k));
  meta.hud = meta.hud
    .map((h) => ({ ...h, keys: h.keys.filter((k) => ids.has(k[0])) }))
    .filter((h) => h.keys.length);
  if (meta.glows)
    meta.glows = Object.fromEntries(
      Object.entries(meta.glows).filter(([key]) => ids.has(key)),
    );
  episode.score.moments = episode.score.moments.filter((m) => ids.has(m.scene));
  const warnings: string[] = [];
  let remapped = 0;
  const t = spec.translation;
  if (t) {
    if (
      [
        episode.voice,
        ...(episode.cast ?? []).flatMap((c) => (c.voice ? [c.voice] : [])),
      ].some(isCloudVoice)
    )
      throw new ProviderError(
        "Prepare a master with local cast voices for translation.",
        400,
      );
    const originalLines = episode.scenes.flatMap((s) => s.lines);
    const measurements = (s: string) =>
      s
        .match(
          /(?<![\p{L}\d])[-+]?\d+(?:[.,]\d+)?(?:\s*(?:kg|km|cm|mm|m|g|s|USD|EUR|GBP|%))?(?![\p{L}\d])/gu,
        )
        ?.map((v) => v.replace(",", ".").replace(/\s/g, ""))
        .sort() ?? [];
    const verifyNumbers = (a: string, b: string) => {
      if (JSON.stringify(measurements(a)) !== JSON.stringify(measurements(b)))
        throw new ProviderError(
          "Keep the master's numbers and units in translated text.",
          400,
        );
    };
    for (const [index, line] of t.lines.entries()) {
      if (originalLines[index])
        verifyNumbers(originalLines[index]!.text, line.text);
    }
    const sourceWords = new Map(
      seriesScreenTexts(episode).map((s) => [s.path, s.text]),
    );
    for (const [key, value] of Object.entries(t.screen ?? {})) {
      if (/\.(source|by)$/.test(key))
        throw new ProviderError("Preserve credit and source labels.", 400);
      if (sourceWords.has(key)) verifyNumbers(sourceWords.get(key)!, value);
    }
    const v = seriesLanguageVersion(episode, t);
    episode = v.episode;
    remapped = v.cues;
    episode.voice = {
      voiceId: t.voiceId,
      speed: episode.voice.speed,
      language: "es",
    };
    for (const k of Object.keys(t.castVoices ?? {}))
      if (!episode.cast?.some((c) => c.id === k))
        throw new ProviderError("Unknown cast voice override: " + k, 400);
    for (const c of episode.cast ?? [])
      c.voice = {
        voiceId: t.castVoices?.[c.id] ?? t.voiceId,
        speed: c.voice?.speed ?? episode.voice.speed,
        language: "es",
      };
    let i = 0;
    for (const s of episode.scenes)
      for (const line of s.lines) {
        line.ipa = t.lines[i++]!.ipa;
        if ([...line.text].length > 84)
          warnings.push(
            s.slug +
              ": long translated caption (" +
              [...line.text].length +
              " characters).",
          );
      }
    const voices = new Set([t.voiceId, ...Object.values(t.castVoices ?? {})]);
    const root = path.resolve(
      path.dirname(localRequire.resolve("kokoro-js")),
      "../voices",
    );
    for (const id of voices)
      if (!existsSync(path.join(root, id + ".bin")))
        warnings.push("Missing local voice: " + id);
  }
  const duration = draftTimeline(episode).total;
  if (
    spec.platform &&
    duration > SERIES_PLATFORM_PRESETS[spec.platform].maxSeconds
  )
    warnings.push(
      "Estimated duration exceeds the " + spec.platform + " preset.",
    );
  const provenance = {
    name: spec.name,
    sourceRevision,
    kept: spec.scenes,
    removed: master.scenes.filter((s) => !ids.has(s.id)).map((s) => s.slug),
    remapped,
    aspect: spec.aspect,
    language: episode.language,
  };
  signal?.throwIfAborted();
  const changes = episode.scenes.flatMap((s) => {
    const original = master.scenes.find((scene) => scene.id === s.id)!;
    return s.lines.flatMap((line, i) =>
      line.text === original.lines[i]!.text
        ? []
        : [
            {
              scene: s.slug,
              line: i,
              before: original.lines[i]!.text,
              after: line.text,
            },
          ],
    );
  });
  return {
    diff: {
      aspect: { before: master.episode.aspect ?? "16:9", after: spec.aspect },
      lines: changes,
      screen: spec.translation?.screen ?? {},
    },
    episode: episodeSchema.parse({ ...episode, cut: provenance }),
    provenance,
    duration,
    warnings,
  };
}

export const savedCutSchema = cutRequestSchema
  .pick({ aspect: true, name: true, scenes: true, sourceRevision: true })
  .extend({
    id: z.string().regex(/^ep_[a-z0-9]{10}$/),
    requestKey: z.string().min(1).max(120).optional(),
  });
export async function savedCut(
  input: z.infer<typeof savedCutSchema>,
  signal?: AbortSignal,
) {
  const { id, requestKey, ...spec } = input;
  const master = episodeSchema.parse((await getSeriesEpisode(id)).json);
  if (
    master.scenes.some(
      (s) => s.evidence?.kind === "evidence" && !spec.scenes.includes(s.slug),
    )
  )
    throw new ProviderError("Keep all sourced scenes.", 400);
  const cut = makeSeriesCut({ ...spec, master }, signal);
  if (requestKey && !spec.sourceRevision)
    throw new ProviderError("Check the cut before saving.", 400);
  const saved = requestKey
    ? await createSeriesEpisode({
        episode: cut.episode,
        name: spec.name,
        copyMediaFrom: id,
        requestKey,
      })
    : undefined;
  return {
    id: saved?.id,
    duration: cut.duration,
    warnings: cut.warnings,
    revision: cut.provenance.sourceRevision,
  };
}
