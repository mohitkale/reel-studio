import { z } from "zod";
import { ProviderError } from "@/providers/voice/types";
import { compileSeries, SeriesCompileError } from "@/series/compile";
import { hookTemplates, openingSchema, type Opening } from "@/series/opening";
import type { HookRequest } from "@/series/hook-request";
import { episodeSchema } from "@/series/schema";
import { draftTimeline } from "@/series/draft";
import { productionFindings } from "@/series/production-review";
import { cueReport } from "@/series/score";
import {
  checkSeriesEpisode,
  episodeRevision,
  createSeriesEpisode,
  getSeriesEpisode,
  updateSeriesEpisode,
} from "./series-episodes";

const row = z.record(z.string(), z.unknown());
const saved = z.looseObject({
  scenes: z.array(row).min(2),
  episode: z.looseObject({ noCaps: z.array(z.string()) }),
  authoring: z.looseObject({
    lockedScenes: z.array(z.string()),
    source: z.looseObject({
      pack: z.looseObject({ opening: openingSchema.optional() }),
      scenes: z.array(row),
    }),
    hookUndo: z
      .strictObject({
        original: row,
        noCaps: z.array(z.string()),
        opening: openingSchema.optional(),
        base: z.string(),
        variant: z.string(),
        hash: z.string(),
      })
      .optional(),
  }),
});
function conflict(message: string): never {
  throw new ProviderError(message, 409);
}
export function hookPlan(value: unknown, { hook, revision }: HookRequest) {
  const parsed = saved.safeParse(value);
  if (!parsed.success)
    conflict(
      "Use a saved compact skit with an opening and at least one body scene.",
    );
  const raw = parsed.data,
    { authoring } = raw,
    { source, hookUndo: undo } = authoring;
  const base = episodeSchema.parse(raw),
    first = base.scenes[0]!;
  const actual = episodeRevision(value);
  const original = raw.scenes[0]!;
  const fingerprint = () =>
    episodeRevision([raw.scenes[0], raw.episode.noCaps, source.pack.opening]);
  const canRestore = !!undo && undo.hash === fingerprint();
  if (authoring.lockedScenes.includes(first.slug))
    conflict("Unlock the opening scene before replacing it.");
  if (hook.action !== "plan" && revision !== actual)
    conflict(
      "The saved episode changed. Compare fresh openings before applying.",
    );
  if (hook.action === "restore") {
    if (!canRestore || !undo)
      conflict("There is no unchanged opening to restore.");
    raw.scenes[0] = undo.original;
    raw.episode.noCaps = undo.noCaps;
    if (undo.opening) source.pack.opening = undo.opening;
    else delete source.pack.opening;
    delete authoring.hookUndo;
    episodeSchema.parse(raw);
    return { kind: "restore" as const, episode: raw, revision: actual };
  }
  if (
    base.scenes[1]?.direction?.held ||
    base.scenes[1]?.direction?.transition === "match" ||
    base.score.moments.some((m) => m.scene === first.id)
  )
    conflict("Release linked framing or score moments in the opening first.");
  if (
    first.mediaSlot ||
    first.compose?.elements.some((e) => e.type === "skit" && e.actions?.length)
  )
    conflict("Keep manual media and paired actions outside the opening.");
  const before = draftTimeline(base).scenes[0]!.dur;
  const candidate = (opening: Opening) => {
    if (opening.sourceRevision !== actual)
      conflict("Stale sourceRevision. Reload Hook Factory.");
    const plan = compileSeries({
      ...source,
      pack: { ...source.pack, opening },
    });
    const generated = plan.episode.scenes[0]!;
    if (
      !plan.opening ||
      generated.slug !== first.slug ||
      generated.id !== first.id
    )
      conflict("The opening no longer matches its source scene.");
    const trial = structuredClone(raw);
    trial.scenes[0] = {
      ...generated,
      ...(first.evidence ? { evidence: first.evidence } : {}),
    };
    trial.episode.noCaps = raw.episode.noCaps.filter((id) => id !== first.id);
    if (opening.captions === "off") trial.episode.noCaps.push(first.id);
    trial.authoring.source.pack.opening = opening;
    const expanded = episodeSchema.parse(trial);
    const check = checkSeriesEpisode(expanded);
    if (!check.ok) throw new SeriesCompileError(check.issues);
    const timeline = draftTimeline(expanded),
      timing = timeline.scenes[0]!;
    const summary = {
      variant: plan.opening.id,
      opening,
      duration: timing.dur,
      delta: +(timing.dur - before).toFixed(3),
      diff: { ...plan.opening.diff, before: first.lines },
      findings: productionFindings(expanded).filter(
        (f) => f.scene === first.id,
      ),
    };
    return {
      summary,
      episode: trial,
      timing,
      sound: cueReport(expanded, timeline),
    };
  };
  if (hook.action === "plan") {
    const lines =
      hook.lines ??
      first.opening?.lines ??
      first.lines.map((l) => ({
        speaker: l.who ?? "",
        text: l.text,
        ...(l.say ? { say: l.say } : {}),
      }));
    const result = openingSchema.shape.lines.safeParse(lines);
    if (!result.success)
      conflict(
        "Supply one to four short opening lines with onstage speaker IDs.",
      );
    const templates = hookTemplates(actual, result.data);
    const takes = [
      { ...templates[0]!, delivery: { preset: "quick" as const } },
      { ...templates[0]!, delivery: { preset: "deadpan" as const } },
      templates[6]!,
    ];
    return {
      kind: "plan" as const,
      revision: actual,
      canRestore,
      templates,
      takes: takes.map((o) => candidate(openingSchema.parse(o)).summary),
    };
  }
  const take = candidate(hook.opening);
  if (hook.action !== "audition" && take.summary.variant !== hook.variant)
    conflict("The take changed. Audition it again.");
  const choice = take.episode;
  if (hook.action !== "audition") {
    choice.authoring.hookUndo = {
      original: canRestore && undo ? undo.original : original,
      noCaps: canRestore && undo ? undo.noCaps : raw.episode.noCaps,
      opening: canRestore && undo ? undo.opening : source.pack.opening,
      base: actual,
      variant: take.summary.variant,
      hash: episodeRevision([
        choice.scenes[0],
        choice.episode.noCaps,
        hook.opening,
      ]),
    };
  }
  return {
    kind: "take" as const,
    revision: actual,
    ...take,
    aspect: base.episode.aspect ?? "16:9",
    sceneId: first.id,
  };
}
export async function editHook(input: HookRequest) {
  const { id, hook } = input;
  const plan = hookPlan((await getSeriesEpisode(id)).json, input);
  if (plan.kind === "plan" || hook.action === "audition") return plan;
  const saved =
    hook.action === "copy"
      ? await createSeriesEpisode({
          episode: plan.episode,
          copyMediaFrom: id,
          requestKey: hook.key,
        })
      : await updateSeriesEpisode(id, {
          episode: plan.episode,
          revision: plan.revision,
        });
  return { ...plan, id: saved.id, revision: episodeRevision(saved.json) };
}
