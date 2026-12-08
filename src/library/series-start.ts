/**
 * One box to start (M9.1), shared by the dashboard, REST and MCP: from a topic
 * (and optionally a format, length, aspect, title and cast) make an episode.
 *
 * - With a form row (a format form's fields), the episode is built from the
 *   fields at once: no AI, ready to render.
 * - Otherwise a format with a planner form is planned: the episode starts as
 *   title cards and the script prompt goes to any chat assistant or MCP agent
 *   (the only step an AI takes).
 * - A showcase without a form starts as its example.
 */
import type { SeriesAspect } from "@/series/aspect";
import { findSeriesFormat, formatOutline } from "@/series/catalog";
import {
  buildFromForm,
  findSeriesForm,
  seriesFormsFor,
  type SeriesFormRow,
} from "@/series/forms";
import { startAspect, suggestSeriesFormat } from "@/series/start";
import { ProviderError } from "@/providers/voice/types";
import {
  createSeriesEpisode,
  readSeriesExample,
  type SeriesEpisodeDetail,
} from "@/library/series-episodes";
import { startSeriesPlan, type SeriesPlanView } from "@/library/series-planner";

export interface SeriesStartInput {
  /** What it is about, in a few words or a paragraph. */
  topic?: string;
  /** A catalog format id; picked from the topic when left out. */
  format?: string;
  /** A form id (quiz, countdown, fact, chat) with its fields: built at once. */
  form?: string;
  fields?: SeriesFormRow;
  minutes?: number;
  aspect?: SeriesAspect;
  title?: string;
  /** "Ana (calm SRE), Bob (new dev)" for a skit or chat story. */
  cast?: string;
}

export interface SeriesStartResult {
  mode: "built" | "planned" | "example";
  format: string;
  /** True when the format was picked from the topic. */
  suggested: boolean;
  aspect: SeriesAspect;
  episode: SeriesEpisodeDetail;
  plan?: SeriesPlanView;
  /** The script prompt, for a planned episode. */
  prompt?: string;
  next: string;
}

export async function startSeriesEpisode(
  input: SeriesStartInput,
): Promise<SeriesStartResult> {
  const formId = input.form?.trim();
  const form = formId ? findSeriesForm(formId) : undefined;
  if (formId && !form)
    throw new ProviderError(
      `No form "${formId}"; the forms are quiz, countdown, fact and chat`,
      400,
    );
  const topic = input.topic?.trim() ?? "";
  const formatId =
    form?.format ??
    input.format?.trim() ??
    (topic ? suggestSeriesFormat(topic) : "");
  if (!formatId)
    throw new ProviderError("Say what it is about, or pick a format", 400);
  const format = findSeriesFormat(formatId);
  if (!format) throw new ProviderError(`No format "${formatId}"`, 400);
  if (form && form.format !== format.id)
    throw new ProviderError(
      `The ${form.id} form belongs to the ${form.format} format`,
      400,
    );
  const suggested = !form && !input.format?.trim();
  const aspect = startAspect(format.id, input.aspect);
  const title = input.title?.trim();

  if (form) {
    const base = (await readSeriesExample(form.example)) as Record<
      string,
      unknown
    >;
    const fields = { ...(input.fields ?? {}) };
    if (title && !fields.title) fields.title = title;
    const built = buildFromForm(form, fields, base, aspect);
    if (!built.episode)
      throw new ProviderError(
        `Fix the form first: ${built.issues
          .map((i) => `${i.column}: ${i.message}`)
          .join("; ")}`,
        400,
      );
    const episode = await createSeriesEpisode({
      episode: built.episode,
      ...(title ? { name: title } : {}),
    });
    return {
      mode: "built",
      format: format.id,
      suggested: false,
      aspect,
      episode,
      next: "Built from the form: preview it, then render.",
    };
  }

  if (!format.fields.length) {
    const example = format.examples[0]!.id;
    const raw = (await readSeriesExample(example)) as Record<string, unknown>;
    const episode = await createSeriesEpisode({
      episode: {
        ...raw,
        episode: { ...(raw.episode as object), aspect },
      },
      ...(title ? { name: title } : {}),
    });
    return {
      mode: "example",
      format: format.id,
      suggested,
      aspect,
      episode,
      next: "Started from the format's example: change it in the editor.",
    };
  }

  if (!topic)
    throw new ProviderError(
      `Say what it is about, or fill in one of its forms (${
        seriesFormsFor(format.id)
          .map((f) => f.id)
          .join(", ") || "none for this format"
      })`,
      400,
    );
  const cast = input.cast?.trim();
  const outline = formatOutline(format, {
    topic,
    ...(title ? { title } : {}),
    ...(input.minutes ? { minutes: String(input.minutes) } : {}),
    ...(cast ? { cast } : {}),
  });
  const started = await startSeriesPlan({
    outline,
    from: format.examples[0]!.id,
    ...(title ? { name: title } : {}),
    aspect,
  });
  return {
    mode: "planned",
    format: format.id,
    suggested,
    aspect,
    episode: started.episode,
    plan: started.plan,
    prompt: started.prompt,
    next: "Planned: send the script prompt to any chat assistant (or an MCP agent), then paste its reply on the Plan tab.",
  };
}
