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
const preference = z.object({
  variant: digest,
  sha256: digest,
  reason: z.string().optional(),
  job: z.string().optional(),
  attempt: z.number(),
});
type Choice = z.infer<typeof preference>;
function preferenceKey(id: string, batch: string) {
  return "choice:" + scopeKey(id) + batch;
}
async function playback(row: BatchRow) {
  if (!row.video || !row.episode || !row.job)
    return { ...row, beats: [], captions: [] };
  const file = await seriesRenderFilePath(row.episode, row.job);
  const { timeline } = z
    .object({ timeline: timelineSchema })
    .parse(
      JSON.parse(
        await readFile(seriesArtifactBase(file, null) + ".remix.json", "utf8"),
      ),
    );
  return {
    ...row,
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
  const preferred = localRecord(
    preferenceKey(id, batch),
    preference.nullable(),
    null,
  );
  const rows = await Promise.all(m.rows.map(playback));
  const selected = rows.find((r) => r.variant === preferred?.variant);
  const delivery =
    preferred?.job && selected
      ? ({
          ...selected,
          job: preferred.job,
          sha256: undefined,
          video: undefined,
          sheet: undefined,
        } as BatchRow)
      : undefined;
  if (delivery) await refreshRow(delivery);
  return {
    ...m,
    rows,
    preferred,
    preferenceRevision: hash(preferred),
    delivery,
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
    if (x.action === "choose")
      choice = {
        ...(same && view.preferred ? view.preferred : { attempt: 0 }),
        variant,
        sha256,
        reason: x.reason,
      };
    else {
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
