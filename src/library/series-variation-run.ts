import { z } from "zod";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { ProviderError } from "@/providers/voice/types";
import { engineHome } from "@/server/local-engine";
import { localRecord, readClientWork } from "./client-work";
import { digest, project } from "./series-remix";
import { assetsFor, variationPlan, variationSpec } from "./series-variations";
import { requestProductionJobCancellation } from "./repositories/production-jobs";
import {
  createSeriesEpisode,
  episodeRevision as hash,
  getSeriesEpisode,
  getSeriesRender,
  seriesArtifactBase,
  seriesRenderFilePath,
  submitSeriesRender,
  type SeriesRenderAccess,
} from "./series-episodes";

const target = { id: project, batch: digest };
export const batchRequest = z.strictObject({
  action: z.literal("batch"),
  ...target,
  operation: z.enum(["start", "status", "cancel", "resume", "retry"]),
  spec: variationSpec.optional(),
  revision: digest.optional(),
  variants: z.array(digest).min(1).max(12).optional(),
});
const item = z.object({
  variant: digest,
  name: z.string(),
  assets: z.array(z.unknown()),
  diff: z.array(z.unknown()),
  changes: z.record(z.string(), z.unknown()),
  output: z.string(),
  seconds: z.number(),
  attempt: z.number(),
  state: z.string(),
  episode: project.optional(),
  snapshot: digest.optional(),
  job: z.string().optional(),
  error: z.string().optional(),
  video: z.string().optional(),
  sha256: digest.optional(),
  sheet: z.string().optional(),
  thumbnail: z.string().optional(),
  duration: z.number().optional(),
});
const manifest = z.object({
  version: z.literal(1),
  id: project,
  batch: digest,
  revision: digest,
  control: digest,
  spec: variationSpec,
  rows: z.array(item),
  cancelled: z.boolean(),
});
export type Batch = z.infer<typeof manifest>;
export type BatchRow = Batch["rows"][number];
type Request = z.infer<typeof batchRequest>;
export function scopeKey(id: string) {
  return hash([readClientWork().active, id]);
}
export function conflict(message: string): never {
  throw new ProviderError(message, 409);
}
export async function exclusive<T>(key: string, fn: () => Promise<T>) {
  const home = engineHome();
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(
    path.join(home, "growth-" + hash(key) + ".sqlite"),
    { timeout: 0 },
  );
  try {
    try {
      db.exec("BEGIN IMMEDIATE");
    } catch {
      conflict("Another change is in progress. Retry the same request.");
    }
    return await fn();
  } finally {
    db.close();
  }
}
export function loadBatch(id: string, batch: string) {
  const value = localRecord(
    "batch:" + scopeKey(id) + batch,
    manifest.nullable(),
    null,
  );
  if (!value || value.id !== id || value.batch !== batch)
    throw new ProviderError("Unknown batch in this project.", 404);
  return value;
}
function groupKey(key: string, revision: string, spec: Batch["spec"]) {
  return "variation-group:" + key + hash([revision, spec]);
}

export function savedGroup(id: string, revision: string, spec: Batch["spec"]) {
  const pointer = localRecord(groupKey(scopeKey(id), revision, spec), digest.nullable(), null);
  if (!pointer) return;
  const group = loadBatch(id, pointer);
  if (group.revision === revision && hash(group.spec) === hash(spec)) return group;
}

function persist(value: Batch, key: string) {
  if (scopeKey(value.id) !== key)
    conflict("Switch back to the original campaign.");
  localRecord(
    "batch:" + key + value.batch,
    manifest.nullable(),
    null,
    () => value,
  );
}
export async function refreshRow(row: BatchRow) {
  if (!row.episode || !row.job) return;
  try {
    const r = await getSeriesRender(row.episode, row.job);
    row.state = r.state;
    row.error = r.error ?? undefined;
    if (r.state === "succeeded") {
      const file = await seriesRenderFilePath(row.episode, row.job);
      const actual = createHash("sha256")
        .update(await readFile(file))
        .digest("hex");
      const pin = z
        .object({ variant: digest, outputDigest: digest })
        .parse(
          JSON.parse(
            await readFile(
              seriesArtifactBase(file, null) + ".remix.json",
              "utf8",
            ),
          ),
        );
      if (
        pin.variant !== row.variant ||
        pin.outputDigest !== actual ||
        (row.sha256 && row.sha256 !== actual)
      )
        conflict("Output changed. Retry this variant.");
      row.sha256 = actual;
      row.video = r.videoUrl ?? undefined;
      row.sheet = r.contactSheetUrl ?? undefined;
      row.thumbnail = r.thumbnailUrl ?? undefined;
      row.duration = r.durationSeconds ?? r.seconds ?? undefined;
    }
  } catch {
    row.state = "missing";
    row.error = "Output missing or changed. Restore or retry this variant.";
    delete row.video;
    delete row.sheet;
    delete row.thumbnail;
  }
}
export async function status(batch: Batch) {
  for (const row of batch.rows) await refreshRow(row);
  return batch;
}
const retryable = ["failed", "canceled", "cancelled", "missing"];
export async function runBatch(x: Request, access: SeriesRenderAccess = {}) {
  const { id, batch, operation } = x;
  await getSeriesEpisode(id);
  const key = scopeKey(id);
  if (operation === "status") return status(loadBatch(id, batch));
  return exclusive(key, async () => {
    let m: Batch | undefined;
    try {
      m = await status(loadBatch(id, batch));
    } catch (e) {
      if (
        operation !== "start" ||
        !(e instanceof ProviderError && e.status === 404)
      )
        throw e;
    }
    if (m && operation === "cancel") {
      m.cancelled = true;
      persist(m, key);
      for (const row of m.rows) {
        if (
          row.job &&
          !retryable.includes(row.state) &&
          row.state !== "succeeded"
        )
          await requestProductionJobCancellation(row.job);
        if (!row.job) row.state = "cancelled";
      }
      await status(m);
      persist(m, key);
      return m;
    }
    const spec = m?.spec ?? x.spec,
      revision = m?.revision ?? x.revision;
    if (
      !spec ||
      !revision ||
      (x.spec && hash(x.spec) !== hash(spec)) ||
      (x.revision && x.revision !== revision)
    )
      conflict("Supply the accepted spec and revision.");
    if (
      (operation === "retry" && !x.variants) ||
      (operation !== "retry" && x.variants)
    )
      conflict("Select failed variants only when retrying.");
    const { report: p, episodes } = await variationPlan(
      id,
      spec,
      revision,
      access.maxRows,
    );
    if (p.accept !== batch || !p.control)
      conflict(
        p.issues.join(" ") || "Review the changed plan or restore its inputs.",
      );
    m ??= {
      version: 1,
      id,
      batch,
      revision,
      control: p.control,
      spec,
      cancelled: false,
      rows: p.rows.map((r) => ({ ...r, state: "pending", attempt: 0 })),
    };
    if (
      x.variants?.some(
        (v) =>
          !m.rows.some((r) => r.variant === v && retryable.includes(r.state)),
      )
    )
      conflict("Retry only failed, missing or cancelled rows.");
    if (operation === "start" && m.cancelled) return m;
    m.cancelled = false;
    persist(m, key);
    localRecord(groupKey(key, revision, spec), digest, batch, () => batch);
    for (const row of m.rows) {
      if (
        row.state !== "pending" &&
        !(
          retryable.includes(row.state) &&
          operation !== "start" &&
          (!x.variants || x.variants.includes(row.variant))
        )
      )
        continue;
      if (
        scopeKey(id) !== key ||
        hash((await getSeriesEpisode(id)).json) !== revision
      )
        conflict("Project or source changed. Review before resuming.");
      if (row.state !== "pending") {
        row.attempt++;
        delete row.job;
        delete row.video;
        delete row.sha256;
        delete row.sheet;
        delete row.error;
        row.state = "pending";
        persist(m, key);
      }
      try {
        const episode = episodes.get(row.variant);
        const saved = await createSeriesEpisode({
          episode,
          copyMediaFrom: id,
          requestKey: "cut-" + row.variant + "-" + row.attempt,
        });
        if (
          hash(saved.json) !== hash(episode) ||
          hash(assetsFor(saved.id, episode)) !== hash(assetsFor(id, episode))
        )
          conflict("Copy changed. Retry to build a fresh copy.");
        row.episode = saved.id;
        row.snapshot = hash(saved.json);
        const job = await submitSeriesRender(
          saved.id,
          "check",
          undefined,
          undefined,
          {
            ...access,
            expectedRevision: row.snapshot,
            requestKey: "check-" + row.variant + "-" + row.attempt,
          },
        );
        row.job = job.jobId;
        row.state = job.state;
        await refreshRow(row);
      } catch (e) {
        row.state = "failed";
        row.error =
          e instanceof ProviderError
            ? e.message
            : "Check the local assets, voice takes and worker, then retry.";
      }
      persist(m, key);
    }
    return m;
  });
}
