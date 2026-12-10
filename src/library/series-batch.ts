/**
 * Batch from a sheet (M9.2, M10.5): one row per short, a format form's
 * fields as columns. Each valid row becomes an episode built from its fields
 * (no AI) and, when asked, a queued render; rows with problems are reported by
 * column and skipped. `check` only reports, nothing is saved.
 */
import type { SeriesRenderAccess } from "./series-episodes";
import type { SeriesAspect } from "@/series/aspect";
import {
  buildFromForm,
  findSeriesForm,
  parseSheet,
  type SeriesFormRow,
} from "@/series/forms";
import { ProviderError } from "@/providers/voice/types";
import {
  checkSeriesEpisode,
  createSeriesEpisode,
  readSeriesExample,
  submitSeriesRender,
} from "@/library/series-episodes";

export const SERIES_BATCH_MAX_ROWS = 50;

export interface SeriesBatchInput {
  form: string;
  /** The sheet as CSV or TSV text, header first. */
  sheet?: string;
  /** Or the rows themselves. */
  rows?: SeriesFormRow[];
  aspect?: SeriesAspect;
  /** Queue a render of each episode at this quality. */
  render?: "check" | "preview" | "draft" | "standard" | "high";
  /** Only check the rows; save nothing. */
  check?: boolean;
}

export interface SeriesBatchRow {
  /** 1-based, as in the sheet below its header. */
  row: number;
  title: string;
  ok: boolean;
  issues: Array<{ column: string; message: string }>;
  id?: string;
  jobId?: string;
  /** Why its render did not queue. */
  renderError?: string;
}

export interface SeriesBatchResult {
  form: string;
  checked: boolean;
  rows: SeriesBatchRow[];
  created: number;
  queued: number;
  /** Columns in the sheet that the form does not use (a typo, usually). */
  unknownColumns: string[];
}

export async function batchSeriesEpisodes(
  input: SeriesBatchInput,
  access: SeriesRenderAccess = {},
): Promise<SeriesBatchResult> {
  const form = findSeriesForm(input.form);
  if (!form)
    throw new ProviderError(
      `No form "${input.form}"; the forms are quiz, countdown, fact and chat`,
      400,
    );
  let rows = input.rows;
  let unknownColumns: string[] = [];
  if (input.sheet !== undefined) {
    const parsed = parseSheet(input.sheet);
    rows = parsed.rows;
    const known = new Set(form.columns.map((c) => c.key));
    unknownColumns = parsed.columns.filter((c) => c && !known.has(c));
  }
  if (!rows?.length)
    throw new ProviderError("The sheet has no rows under its header line", 400);
  if (access.maxRows !== undefined && rows.length > access.maxRows)
    throw new ProviderError("This batch exceeds the token row limit.", 403);
  if (rows.length > SERIES_BATCH_MAX_ROWS)
    throw new ProviderError(
      `Up to ${SERIES_BATCH_MAX_ROWS} rows at a time (this sheet has ${rows.length})`,
      400,
    );
  const base = (await readSeriesExample(form.example)) as Record<
    string,
    unknown
  >;
  const out: SeriesBatchRow[] = [];
  for (const [i, row] of rows.entries()) {
    const built = buildFromForm(form, row, base, input.aspect);
    const title = (row.title ?? row.fact ?? "").trim().slice(0, 80);
    let issues = built.issues;
    if (built.episode && !issues.length) {
      // the schema has the last word (an icon name, a theme)
      const check = checkSeriesEpisode(built.episode);
      issues = check.issues.map((x) => ({
        column: x.path,
        message: x.message,
      }));
    }
    const entry: SeriesBatchRow = {
      row: i + 1,
      title,
      ok: !issues.length,
      issues,
    };
    out.push(entry);
    if (!entry.ok || input.check || !built.episode) continue;
    const episode = await createSeriesEpisode({
      episode: built.episode,
      ...(title ? { name: title } : {}),
    });
    entry.id = episode.id;
    if (input.render)
      try {
        entry.jobId = (
          await submitSeriesRender(
            episode.id,
            input.render,
            undefined,
            undefined,
            access,
          )
        ).jobId;
      } catch (error) {
        entry.renderError =
          error instanceof Error ? error.message : String(error);
      }
  }
  return {
    form: form.id,
    checked: Boolean(input.check),
    rows: out,
    created: out.filter((r) => r.id).length,
    queued: out.filter((r) => r.jobId).length,
    unknownColumns,
  };
}
