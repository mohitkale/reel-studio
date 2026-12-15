import { z } from "zod";
import { createHash } from "node:crypto";
import { parseSheet, SheetError } from "@/series/forms";
import { ProviderError } from "@/providers/voice/types";
import { comparison } from "./series-comparison";
import { conflict } from "./series-variation-run";
import { digest, project } from "./series-remix";
import { episodeRevision as hash } from "./series-episodes";
import {
  observation,
  metrics,
  resultStore,
  resultKey,
  validatePost,
  linkedResult,
  type Ledger,
  type Observation,
} from "./series-results";
const map = z.strictObject({
  row: z.number().int().positive().max(200),
  post: z.string().max(120).optional(),
  variant: digest.optional(),
  exportDigest: digest.optional(),
});
export const importRequest = z.strictObject({
  action: z.literal("import"),
  id: project,
  batch: digest,
  format: z.enum(["csv", "json"]),
  text: z.string().max(512000),
  mapping: z.array(map).max(200),
  policy: z.enum(["reject", "correct"]),
  accept: digest.optional(),
  revision: z.number().int().nonnegative().optional(),
});
const names = Object.keys(metrics.shape);
const fields = [
  ...Object.keys(observation.shape).filter((k) => k !== "metrics"),
  ...names,
];
const fail = (m: string): never => {
  throw new ProviderError(m, 400);
};
function rows(format: string, text: string): unknown[] {
  if (Buffer.byteLength(text) > 512000) fail("Import up to 512000 bytes.");
  if (format === "json") {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      fail("Check JSON syntax.");
    }
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.records))
      return parsed.records.map(
        (s: unknown) => z.object({ record: z.unknown() }).parse(s).record,
      );
    return fail("Use an array of observations or a results export.");
  }
  let sheet;
  try {
    sheet = parseSheet(text, { strict: true });
  } catch (e) {
    if (e instanceof SheetError)
      return fail("Row " + e.row + " column " + e.column + " · " + e.message);
    throw e;
  }
  const { columns, rows } = sheet;
  if (new Set(columns).size !== columns.length) fail("Duplicate CSV column.");
  const keys = columns.map(
    (c) =>
      fields.find((k) => k.toLowerCase() === c) ??
      fail("Unknown CSV column " + c),
  );
  return rows.map((r) => {
    const entry: Record<string, unknown> = {},
      counts: Record<string, number> = {};
    for (const k of keys) {
      const value = r[k.toLowerCase()];
      if (!value) continue;
      if (names.includes(k) || k === "hours" || k === "version") {
        const number = /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN;
        if (names.includes(k)) counts[k] = number;
        else entry[k] = number;
      } else entry[k] = value.replace(/^'(?=[=+@-])/, "");
    }
    return { ...entry, metrics: counts };
  });
}
export function csv(v: Ledger) {
  const quote = (value: unknown) =>
    '"' +
    String(value ?? "")
      .replace(/^(?=[=+@-])/, "'")
      .replaceAll('"', '""') +
    '"';
  return [
    fields.join(","),
    ...v.records.map(({ record: r }) => {
      const flat: Record<string, unknown> = { ...r, ...r.metrics };
      return fields.map((k) => quote(flat[k])).join(",");
    }),
  ].join("\r\n");
}
export async function importResults(
  x: z.infer<typeof importRequest>,
  signal?: AbortSignal,
) {
  const { id, batch, mapping, policy } = x;
  const source = createHash("sha256").update(x.text).digest("hex");
  const input = rows(x.format, x.text);
  if (!input.length || input.length > 200) fail("Choose 1–200 observations.");
  if (
    new Set(mapping.map((m) => m.row)).size !== mapping.length ||
    mapping.some((m) => m.row > input.length)
  )
    fail("Map each existing row at most once.");
  const v = resultStore(id);
  const receipt = hash([id, batch, x.format, source, mapping, policy]);
  const done = v.imports.includes(receipt);
  const view = await comparison({ action: "compare", id, batch });
  const records = [...v.records];
  const seen = new Set<string>();
  const report = input.map((raw, i) => {
    const row = i + 1;
    const diagnostic = (state: string, column: string, message: string) => ({
      row,
      state,
      column,
      message,
    });
    const m = mapping.find((k) => k.row === row);
    const obj = z.record(z.string(), z.unknown()).safeParse(raw);
    if (!obj.success)
      return diagnostic("invalid", "record", "Expected an object.");
    const r = { ...obj.data };
    if (m?.post) r.post = m.post;
    const prior = v.records.find(
      (s) => s.record.platform === r.platform && s.record.post === r.post,
    )?.record;
    const variant = m?.variant ?? r.variant ?? prior?.variant;
    const exportDigest =
      m?.exportDigest ?? r.exportDigest ?? prior?.exportDigest;
    if (!variant || !exportDigest)
      return diagnostic(
        "unmatched",
        "variant",
        "Map to a local cut and digest or exact platform and post.",
      );
    const parsed = observation.safeParse({
      version: 1,
      id,
      batch,
      ...r,
      variant,
      exportDigest,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      return diagnostic("invalid", issue.path.join("."), issue.message);
    }
    const value: Observation = parsed.data;
    if (value.id !== id || value.batch !== batch)
      return diagnostic("unmatched", "id", "Match project and batch.");
    const key = resultKey(value),
      index = records.findIndex((s) => s.key === key);
    const old = records[index];
    if (old?.revision === hash(value))
      return diagnostic("duplicate", "observed", "Identical snapshot.");
    if (seen.has(key))
      return diagnostic(
        "invalid",
        "observed",
        "Conflicting rows within this import.",
      );
    seen.add(key);
    try {
      validatePost({ ...v, records }, value);
      const next = linkedResult(id, value, view);
      if (old) {
        if (policy === "correct") records[index] = next;
        return diagnostic(
          "conflicting",
          "observed",
          policy === "correct"
            ? "Explicit correction."
            : "Select correct to replace.",
        );
      }
      records.push(next);
      return diagnostic(
        "accepted",
        "post",
        value.platform + " · " + value.post,
      );
    } catch (e) {
      return diagnostic(
        "unmatched",
        "variant",
        e instanceof ProviderError ? e.message : "Check the cut.",
      );
    }
  });
  const ready = report.every(
    (r) =>
      ["accepted", "duplicate"].includes(r.state) ||
      (r.state === "conflicting" && policy === "correct"),
  );
  const accept = ready ? hash([receipt, v.revision, report, records]) : null;
  const result = {
    source,
    revision: v.revision,
    report,
    accept,
    applied: done,
  };
  if (!x.accept || done) return result;
  if (x.accept !== accept || x.revision !== v.revision)
    conflict("Import changed. Preview again.");
  signal?.throwIfAborted();
  const saved = resultStore(id, v.revision, (current) => ({
    ...current,
    records,
    imports: [...current.imports, receipt],
  }));
  return { ...result, revision: saved.revision, applied: true };
}
