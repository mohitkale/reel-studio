import { z } from "zod";
import { comparison, type Comparison } from "./series-comparison";
import { localRecord, readClientWork } from "./client-work";
import { conflict, scopeKey } from "./series-variation-run";
import { digest, project } from "./series-remix";
import { episodeRevision as hash } from "./series-episodes";
import { ProviderError } from "@/providers/voice/types";

const count = z.number().int().nonnegative().max(1e12).optional();
export const metrics = z.strictObject({
  views: count,
  impressions: count,
  clicks: count,
  visits: count,
  downloads: count,
  signups: count,
  attributedStars: count,
  reactions: count,
  shares: count,
  comments: count,
  saves: count,
  completions: count,
  watchSeconds: z.number().nonnegative().max(1e12).optional(),
  exports: count,
  remixes: count,
});
const identifier = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine(
    (s) => [...s].every((c) => c.codePointAt(0)! >= 32),
    "Use printable text.",
  );
const zone = z.iso.datetime({ offset: true });
export const observation = z
  .strictObject({
    version: z.literal(1),
    id: project,
    batch: digest,
    variant: digest,
    exportDigest: digest,
    platform: identifier,
    post: identifier,
    label: identifier.optional(),
    experiment: identifier.optional(),
    published: zone,
    observed: zone,
    hours: z.number().positive().max(87600),
    metrics,
  })
  .superRefine((r, c) => {
    const elapsed = Date.parse(r.observed) - Date.parse(r.published);
    if (!Number.isFinite(elapsed) || elapsed <= 0)
      c.addIssue({
        code: "custom",
        path: ["observed"],
        message: "Observe after publication with a zone.",
      });
    if (elapsed < r.hours * 3600000)
      c.addIssue({
        code: "custom",
        path: ["hours"],
        message: "Window extends past observation.",
      });
  });
export type Observation = z.infer<typeof observation>;
const account = z.strictObject({
  platform: identifier,
  observed: zone,
  stars: z.number().int(),
  forks: z.number().int(),
});
const stored = z.object({
  key: digest,
  record: observation,
  revision: digest,
  title: z.string(),
  changes: z.record(z.string(), z.unknown()),
  creative: z.string().max(500).optional(),
  duration: z.number(),
  source: digest,
});
export const ledger = z.strictObject({
  version: z.literal(1),
  revision: z.number().int(),
  records: z.array(stored).max(5000),
  accountDeltas: z.array(account).max(5000),
  imports: z.array(digest).max(5000),
});
export type Ledger = z.infer<typeof ledger>;
export function resultStore(
  id: string,
  revision?: number,
  change?: (v: Ledger) => Ledger,
) {
  const work = readClientWork();
  const assigned = work.links["episode:" + id];
  if (assigned && assigned !== work.active)
    throw new ProviderError("/id Switch to this project's campaign.", 403);
  return localRecord<Ledger>(
    "observations:" + scopeKey(id),
    ledger,
    { version: 1, revision: 0, records: [], accountDeltas: [], imports: [] },
    change
      ? (v) => {
          if (revision !== v.revision)
            conflict("/revision Reload results before editing.");
          return { ...change(v), revision: v.revision + 1 };
        }
      : undefined,
  );
}
export const resultsRequest = z.strictObject({
  action: z.literal("results"),
  id: project,
  operation: z.enum([
    "read",
    "create",
    "correct",
    "remove",
    "export",
    "account",
  ]),
  revision: z.number().int().nonnegative().optional(),
  key: digest.optional(),
  record: observation.optional(),
  delta: account.optional(),
});
export function postKey(r: Observation) {
  return hash([r.id, r.platform, r.post]);
}
export function resultKey(r: Observation) {
  return hash([postKey(r), Date.parse(r.observed)]);
}
export function validatePost(v: Ledger, r: Observation) {
  const prior = v.records.find((s) => postKey(s.record) === postKey(r))?.record;
  if (
    prior &&
    (prior.variant !== r.variant ||
      prior.exportDigest !== r.exportDigest ||
      Date.parse(prior.published) !== Date.parse(r.published))
  )
    conflict(
      "/post This post already points to a different cut or publication time.",
    );
}
export function linkedResult(id: string, r: Observation, view: Comparison) {
  if (id !== r.id || view.id !== id || view.batch !== r.batch)
    conflict("/id Match the active project and batch.");
  const row = [...view.rows, ...(view.deliveries ?? [view.delivery])].find(
    (s) => s?.variant === r.variant && s.sha256 === r.exportDigest && s.video,
  );
  if (!row || !row.duration)
    conflict(
      "/variant Check the cut and exportDigest against a completed local output.",
    );
  return {
    key: resultKey(r),
    record: r,
    revision: hash(r),
    source: view.revision,
    title: row.name,
    duration: row.duration,
    changes: row.changes,
    creative: view.rows.find((c) => c.variant === r.variant)?.creative,
  };
}
export async function results(x: z.infer<typeof resultsRequest>) {
  const { operation: op, id, record: r } = x;
  if (op === "read" || op === "export") return resultStore(id);
  if (op === "account") {
    const delta = x.delta;
    if (!delta) conflict("/delta Supply a dated account change.");
    return resultStore(id, x.revision, (v) => ({
      ...v,
      accountDeltas: [...v.accountDeltas, delta],
    }));
  }
  if (op === "remove")
    return resultStore(id, x.revision, (v) => {
      if (!v.records.some((s) => s.key === x.key))
        conflict("/key Select an existing snapshot.");
      return { ...v, records: v.records.filter((s) => s.key !== x.key) };
    });
  if (!r || id !== r.id)
    conflict("/record/id Supply a record matching this project.");
  const entry =
    op === "create"
      ? linkedResult(
          id,
          r,
          await comparison({ action: "compare", id, batch: r.batch }),
        )
      : undefined;
  return resultStore(id, x.revision, (v) => {
    validatePost(v, r);
    const prior = v.records.find((s) => s.key === resultKey(r));
    if (op === "correct") {
      if (!prior || prior.key !== x.key || prior.record.batch !== r.batch)
        conflict("/key Correct the exact observation or create a new one.");
      return {
        ...v,
        records: v.records.map((s) =>
          s === prior ? { ...s, record: r, revision: hash(r) } : s,
        ),
      };
    }
    if (prior || !entry) conflict("/observed Duplicate snapshot. Use correct.");
    return { ...v, records: [...v.records, entry] };
  });
}
