import { z } from "zod";
import { readFile } from "node:fs/promises";
import { timelineSchema } from "@/series/schema";
import {
  episodeRevision as hash,
  getSeriesEpisode,
  seriesRenderFilePath,
  seriesArtifactBase,
  submitSeriesRender,
  type SeriesRenderAccess,
} from "./series-episodes";
import { localRecord } from "./client-work";
import { campaignPlan, savedBrief } from "./series-campaign";
import { digest, project } from "./series-remix";
import {
  conflict,
  exclusive,
  loadBatch,
  refreshRow,
  scopeKey,
  status,
  type BatchRow,
} from "./series-variation-run";
import { exportSavedCreatorBundle } from "./series-creator-bundle";

const target = { id: project, batch: digest };
export const compareRequest = z.strictObject({
  action: z.literal("compare"),
  ...target,
});
const exact = {
  ...target,
  revision: digest,
  variant: digest,
  sha256: digest,
  preferenceRevision: digest,
};
export const chooseRequest = z.strictObject({
  action: z.literal("choose"),
  ...exact,
  reason: z.string().trim().max(300).optional(),
});
export const deliverRequest = z.strictObject({
  action: z.literal("deliver"),
  ...exact,
  operation: z.enum(["render", "bundle"]),
});
const selection = z.object({
  variant: digest,
  sha256: digest,
  reason: z.string().optional(),
  job: z.string().optional(),
  attempt: z.number(),
});
const preference = selection.extend({ previous: z.array(selection).max(12).optional() });
type Choice = z.infer<typeof preference>;
function preferenceKey(id: string, batch: string) {
  return "choice:" + scopeKey(id) + batch;
}
// Only retain a short description of the rendered input in the private ledger.
function creativeLabel(input: unknown) {
  const parsed = z.object({
    title: z.string(),
    scenes: z.array(z.object({
      narration: z.string().optional(),
      staging: z.object({ reaction: z.object({ id: z.string() }).optional() }).optional(),
    })),
    pack: z.object({
      promo: z.object({
        demo: z.array(z.object({ label: z.string() })),
      }).optional(),
    }).optional(),
  }).safeParse(input);
  if (!parsed.success) return;
  const { title, scenes, pack } = parsed.data;
  return [title, scenes[0]?.narration, scenes[0]?.staging?.reaction?.id,
    pack?.promo?.demo.map((s) => s.label).join(" → ")].filter(Boolean).join(" · ").slice(0, 500);
}
export function reviewedCuts(id: string, batch: string): Choice[] {
  const selected = localRecord(preferenceKey(id, batch), preference.nullable(), null);
  return selected ? [selected, ...(selected.previous ?? [])] : [];
}
async function playback(row: BatchRow) {
  if (!row.video || !row.episode || !row.job)
    return { ...row, creative: undefined, beats: [], captions: [] };
  const file = await seriesRenderFilePath(row.episode, row.job);
  const { timeline, input } = z
    .object({ timeline: timelineSchema, input: z.unknown().optional() })
    .parse(
      JSON.parse(
        await readFile(seriesArtifactBase(file, null) + ".remix.json", "utf8"),
      ),
    );
  return {
    ...row,
    creative: creativeLabel(input),
    duration: timeline.total,
    beats: timeline.scenes.map((s) => s.start),
    captions: timeline.scenes.flatMap((s) =>
      s.lines.map((l) => ({ text: l.text, start: l.start, end: l.end })),
    ),
  };
}
export async function comparison({
  id,
  batch,
}: z.infer<typeof compareRequest>) {
  const m = await status(loadBatch(id, batch));
  const [preferred = null, ...previous] = reviewedCuts(id, batch);
  const rows = await Promise.all(m.rows.map(playback));
  const deliveries: BatchRow[] = [];
  for (const choice of preferred ? [preferred, ...previous] : []) {
    const selected = rows.find((r) => r.variant === choice.variant && r.sha256 === choice.sha256);
    if (!selected || !choice.job) continue;
    const copy: BatchRow = {
      ...selected, job: choice.job, sha256: undefined, video: undefined,
      sheet: undefined, thumbnail: undefined,
    };
    await refreshRow(copy);
    deliveries.push(copy);
  }
  const delivery = deliveries.find((r) => r.variant === preferred?.variant);
  const brief = savedBrief(id);
  const test = brief?.test && hash(campaignPlan(brief, 2).batches[0]) === hash(m.spec)
    ? brief.test : undefined;
  return {
    ...m,
    test,
    rows,
    preferred,
    preferenceRevision: hash(preferred),
    delivery,
    deliveries,
  };
}
export type Comparison = Awaited<ReturnType<typeof comparison>>;
export async function selectCut(
  x: z.infer<typeof chooseRequest> | z.infer<typeof deliverRequest>,
  access: SeriesRenderAccess = {},
) {
  const { id, batch, variant, revision, sha256 } = x;
  return exclusive(scopeKey(id), async () => {
    const view = await comparison({ action: "compare", id, batch });
    const row = view.rows.find((r) => r.variant === variant);
    if (
      !row?.episode ||
      !row.video ||
      row.sha256 !== sha256 ||
      revision !== view.revision ||
      view.preferenceRevision !== x.preferenceRevision ||
      hash((await getSeriesEpisode(id)).json) !== revision
    )
      conflict("Source, cut or preference changed. Reopen comparison.");
    const same =
      view.preferred?.variant === variant && view.preferred.sha256 === sha256;
    let choice: Choice;
    let bundle;
    if (x.action === "choose") {
      const reviewed = view.preferred ? [view.preferred, ...(view.preferred.previous ?? [])] : [];
      const restored = reviewed.find((c) => c.variant === variant && c.sha256 === sha256);
      choice = {
        ...(restored ?? { attempt: 0 }),
        variant, sha256, reason: x.reason,
        previous: reviewed.filter((c) => c.variant !== variant).map((c) => selection.parse(c)),
      };
    } else {
      if (!same || !view.preferred)
        conflict("Select this exact preview before delivery.");
      choice = view.preferred;
      if (x.operation === "bundle") {
        if (!choice.job || !view.delivery?.video)
          conflict("Wait for Full HD delivery.");
        bundle = await exportSavedCreatorBundle(row.episode, choice.job);
      } else if (
        !choice.job ||
        ["failed", "cancelled", "canceled", "missing"].includes(
          view.delivery?.state ?? "",
        )
      ) {
        const attempt = choice.attempt + 1;
        const job = await submitSeriesRender(
          row.episode,
          "draft",
          undefined,
          undefined,
          {
            ...access,
            expectedRevision: row.snapshot,
            requestKey: "delivery-" + variant + "-" + attempt,
          },
        );
        choice = { ...choice, attempt, job: job.jobId };
      }
    }
    localRecord(
      preferenceKey(id, batch),
      preference.nullable(),
      null,
      () => choice,
    );
    return { ...(await comparison({ action: "compare", id, batch })), bundle };
  });
}
