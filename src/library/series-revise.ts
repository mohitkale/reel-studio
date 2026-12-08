/**
 * Revise a series episode in place (M10.3), shared by the dashboard, REST and
 * MCP. With instructions (and optionally the scenes they are about) and no
 * patch: a prompt for any chat assistant or MCP agent, which answers with a
 * JSON Patch. With a patch: it is applied to the saved episode (or the
 * editor's draft), checked the way a render reads it and saved; nothing is
 * saved when it does not check out. Scenes the patch leaves heard the same keep
 * their voice and preview: when the episode was previewed, the preview is
 * refreshed and only the changed scenes are voiced again.
 */
import { z } from "zod";

import {
  applySeriesPatch,
  SERIES_PATCH_OPS,
  SeriesPatchError,
  seriesRevisePrompt,
  seriesRevision,
  type SeriesPatchOp,
  type SeriesRevision,
} from "@/series/revise";
import { ProviderError } from "@/providers/voice/types";
import {
  checkSeriesEpisode,
  getSeriesEpisode,
  updateSeriesEpisode,
  type SeriesEpisodeDetail,
} from "@/library/series-episodes";
import { hasSeriesPreview, startSeriesPreview } from "@/library/series-preview";

export const seriesPatchOpSchema = z.object({
  op: z.enum(SERIES_PATCH_OPS),
  path: z.string().max(400),
  from: z.string().max(400).optional(),
  value: z.unknown().optional(),
});

export const seriesReviseInputSchema = z
  .object({
    /** JSON Patch operations; `/scenes/@<id>/…` names a scene by its id. */
    patch: z.array(seriesPatchOpSchema).min(1).max(200).optional(),
    /** What to change, in words: returns a prompt that answers with a patch. */
    instructions: z.string().trim().min(1).max(4000).optional(),
    /** Scene ids the revision is about; a patch must stay inside them. */
    scenes: z.array(z.string().min(1).max(80)).max(100).optional(),
    /** Check and report the changes without saving. */
    checkOnly: z.boolean().optional(),
    /** The editor's unsaved draft to revise instead of the saved episode. */
    episode: z.unknown().optional(),
  })
  .refine((v) => v.patch || v.instructions, {
    message: "Give a patch, or instructions to get a prompt for one",
  });
export type SeriesReviseInput = z.input<typeof seriesReviseInputSchema>;

export type SeriesReviseResult =
  | {
      mode: "prompt";
      prompt: string;
      scenes: string[];
    }
  | {
      mode: "invalid";
      saved: false;
      issues: Array<{ path: string; message: string }>;
    }
  | {
      mode: "checked" | "revised";
      saved: boolean;
      changes: SeriesRevision;
      warnings: Array<{ path: string; message: string }>;
      /** The preview was refreshed: only `revoiced` and `added` scenes are voiced again. */
      preview: boolean;
      /** The revised JSON (for an editor to load). */
      json: unknown;
      episode?: SeriesEpisodeDetail;
    };

export async function reviseSeriesEpisode(
  id: string,
  raw: SeriesReviseInput,
): Promise<SeriesReviseResult> {
  const input = seriesReviseInputSchema.parse(raw);
  const base =
    input.episode !== undefined
      ? input.episode
      : (await getSeriesEpisode(id)).json;
  const ids = (
    base &&
    typeof base === "object" &&
    Array.isArray((base as { scenes?: unknown }).scenes)
      ? ((base as { scenes: Array<{ id?: unknown }> }).scenes ?? [])
      : []
  ).map((s) => String(s?.id));
  const unknown = (input.scenes ?? []).filter((s) => !ids.includes(s));
  if (unknown.length)
    throw new ProviderError(
      `No scene ${unknown.map((s) => `"${s}"`).join(", ")} (scenes: ${ids.join(", ")})`,
      400,
    );
  if (!input.patch)
    return {
      mode: "prompt",
      prompt: seriesRevisePrompt(base, input.instructions!, input.scenes),
      scenes: input.scenes?.length ? input.scenes : ids,
    };
  let after: unknown;
  try {
    after = applySeriesPatch(
      base,
      input.patch as SeriesPatchOp[],
      input.scenes,
    );
  } catch (e) {
    if (e instanceof SeriesPatchError) throw new ProviderError(e.message, 400);
    throw e;
  }
  const check = checkSeriesEpisode(after);
  if (!check.ok) return { mode: "invalid", saved: false, issues: check.issues };
  const changes = seriesRevision(base, after);
  if (input.checkOnly)
    return {
      mode: "checked",
      saved: false,
      changes,
      warnings: check.warnings,
      preview: false,
      json: after,
    };
  const episode = await updateSeriesEpisode(id, { episode: after });
  // refresh a preview that exists: unchanged scenes are ready at once
  const preview = hasSeriesPreview(id);
  if (preview)
    await startSeriesPreview(
      id,
      after,
      [...changes.revoiced, ...changes.added][0],
    );
  return {
    mode: "revised",
    saved: true,
    changes,
    warnings: check.warnings,
    preview,
    json: after,
    episode,
  };
}
