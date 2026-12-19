import { z } from "zod";
import { project, digest } from "./series-remix";
import { resultStore, type Ledger } from "./series-results";
import { loadBatch, conflict } from "./series-variation-run";
import { variationPlan, variationSpec } from "./series-variations";
export const summaryRequest = z.strictObject({
  action: z.literal("insights"),
  id: project,
  hours: z.number().min(1).max(87600),
  group: z.enum([
    "format",
    "experiment",
    "source",
    "platform",
    "opening",
    "reaction",
    "voice",
    "duration",
    "variant",
  ]),
  sort: z.enum(["rate", "views", "impressions", "sample"]),
  numerator: z.enum(["clicks", "visits", "downloads", "signups", "attributedStars"]).optional(),
  denominator: z.enum(["views", "impressions", "clicks", "visits", "downloads"]),
  platform: z.string().max(120).optional(),
  pair: z.tuple([digest, digest]).optional(),
});
type Query = z.infer<typeof summaryRequest>;
export function insights(x: Query, v: Ledger = resultStore(x.id)) {
  const numerator = x.numerator ?? "clicks";
  if (numerator === x.denominator) conflict("Choose two different metrics.");
  if (x.pair && (x.group !== "format" || x.pair[0] === x.pair[1]))
    conflict("Compare two different cuts by format.");
  const excluded: { key: string; reason: string }[] = [];
  const eligible = v.records.filter((s) => {
    const r = s.record;
    const reason =
      x.pair && !x.pair.includes(r.variant)
        ? "Outside this test"
        : x.platform && x.platform !== r.platform
        ? "Different platform"
        : r.hours !== x.hours ||
            Date.parse(r.observed) - Date.parse(r.published) !==
              x.hours * 3600000
          ? "Incomplete or different window"
          : r.metrics[numerator] === undefined
            ? "Unknown " + numerator
            : r.metrics[x.denominator] === undefined
              ? "Unknown " + x.denominator
              : r.metrics[x.denominator] === 0
                ? "Zero denominator"
                : "";
    if (reason) excluded.push({ key: s.key, reason });
    return !reason;
  });
  const group = (s: Ledger["records"][number]) =>
    String(
      x.group === "format"
        ? s.record.variant
        : x.group === "duration"
        ? Math.round(s.duration) + "s"
        : x.group === "source"
          ? s.source
          : x.group === "variant" ||
              x.group === "experiment" ||
              x.group === "platform"
            ? (s.record[x.group] ?? "Unassigned")
            : (s.changes[x.group] ?? "Source setting"),
    );
  function stats(name: string, rows: Ledger["records"]) {
    function sum(k: keyof Ledger["records"][number]["record"]["metrics"]) {
      const measured = rows.flatMap((s) => s.record.metrics[k] ?? []);
      return measured.length ? measured.reduce((a, b) => a + b, 0) : null;
    }
    const denominator = sum(x.denominator),
      conversions = sum(numerator);
    return {
      name,
      sample: rows.length,
      clicks: sum("clicks"),
      conversions,
      denominator,
      views: sum("views"),
      impressions: sum("impressions"),
      rate:
        denominator && conversions !== null ? (100 * conversions) / denominator : null,
      flags: [
        ...(rows.length < 3 ? ["Sparse sample"] : []),
        ...(!x.pair && rows.some((s) => Object.keys(s.changes).length > 1)
          ? ["Multiple changed variables"]
          : []),
        ...(new Set(rows.map((r) => r.record.platform)).size > 1
          ? ["Mixed platforms. Filter before ranking."]
          : []),
      ],
    };
  }
  const partitions = new Map<string, Ledger["records"]>();
  for (const entry of eligible) {
    const key = JSON.stringify([entry.record.platform, x.group === "format" ? entry.source : null]);
    const rows = partitions.get(key) ?? [];
    rows.push(entry);
    partitions.set(key, rows);
  }
  const cohorts = [...partitions.keys()].sort().map((key) => {
      const rows = partitions.get(key)!;
      const platform = rows[0]!.record.platform;
      const source = x.group === "format" ? rows[0]!.source : undefined;
      const grouped = new Map<string, Ledger["records"]>();
      for (const entry of rows) {
        const name = group(entry);
        const values = grouped.get(name) ?? [];
        values.push(entry);
        grouped.set(name, values);
      }
      const groups = [...grouped].map(([name, entries]) => {
          const first = entries[0]!;
          const label = first.creative || [
            first.title, first.changes.opening, first.changes.reaction,
          ].filter(Boolean).join(" · ");
          return {
            ...stats(name, entries),
            format: source ? {
              label, variant: name, batch: first.record.batch,
              changes: first.changes,
            } : undefined,
          };
        })
        .sort(
          (a, b) =>
            (b[x.sort] ?? -1) - (a[x.sort] ?? -1) ||
            a.name.localeCompare(b.name),
        );
      const [top, second] = groups;
      const remaining = x.pair?.map((variant, i) => ({
        option: i ? "B" : "A",
        needed: Math.max(0, 3 - (groups.find((g) => g.name === variant)?.sample ?? 0)),
      }));
      const reason = !source ? undefined
        : x.sort !== "rate" ? "Sort by rate to identify a leading format."
        : !second ? "Compare at least two formats."
        : groups.some((g) => g.sample < 3) ? "Collect at least three posts per format."
        : top!.rate === second.rate ? "The highest rates are tied."
        : undefined;
      return { platform, source, groups, reason, remaining,
        leader: source && !reason ? top?.format : undefined };
    });
  return {
    query: x,
    revision: v.revision,
    formula:
      "100 × sum(" + numerator + ") / sum(" +
      x.denominator +
      "). Observations only. No causal inference.",
    total: stats("All eligible", eligible),
    cohorts,
    excluded,
    raw: v.records.map((s) => ({
      key: s.key,
      post: s.record.post,
      metrics: s.record.metrics,
      group: group(s),
    })),
  };
}
export const followRequest = z.strictObject({
  action: z.literal("follow"),
  id: project,
  batch: digest,
  variant: digest,
  axes: variationSpec.shape.axes.unwrap(),
});
export async function followUp(x: z.infer<typeof followRequest>, cap: number) {
  const m = loadBatch(x.id, x.batch);
  const row = m.rows.find((r) => r.variant === x.variant);
  if (!row || Object.keys(x.axes).length !== 1)
    conflict("Choose one pinned baseline and one axis.");
  const spec = variationSpec.parse({
    version: 1,
    limit: Math.min(12, cap),
    mode: "single",
    control: row.changes,
    axes: x.axes,
  });
  const { report } = await variationPlan(x.id, spec, m.revision, cap);
  if (report.control !== x.variant)
    conflict("Restore the original assets and source before continuing.");
  return report;
}

export const replicateRequest = z.strictObject({
  action: z.literal("replicate"),
  query: summaryRequest,
  revision: z.number().int().nonnegative(),
  platform: z.string().min(1).max(120),
  source: digest,
  variant: digest,
  factor: z.enum(["reaction", "camera", "voice"]),
});
type Replicate = z.infer<typeof replicateRequest>;

export function verifiedLeader(x: Replicate, ledger: Ledger) {
  const report = insights(x.query, ledger);
  const cohort = report.cohorts.find((c) =>
    c.platform === x.platform && c.source === x.source,
  );
  if (report.revision !== x.revision || cohort?.leader?.variant !== x.variant)
    conflict("Results changed or there is no clear leader. Compare formats again.");
  return cohort.leader;
}

export async function replicate(x: Replicate, cap: number) {
  const { id } = x.query;
  const leader = verifiedLeader(x, resultStore(id));
  if (cap < 2) conflict("Allow a batch of at least two to compare a new take.");
  const options = {
    reaction: ["double-take", "aha", "closer-look", "side-eye"],
    camera: ["medium", "detail", "wide"],
    voice: [0.9, 1, 1.15],
  }[x.factor];
  const choices = options.filter((v) => v !== leader.changes[x.factor]);
  const draft = (values: (string | number)[]) =>
    followUp(followRequest.parse({
      action: "follow", id, batch: leader.batch, variant: leader.variant,
      axes: { [x.factor]: values },
    }), cap);
  // The original may have inherited a setting from the source. Omit any
  // candidate that compiles to the same cut, including inherited defaults.
  const unique: (string | number)[] = [];
  const seen = new Set([leader.variant]);
  for (const choice of choices) {
    const result = await draft([choice]);
    const candidate = result.rows[1];
    if (!candidate && result.issues.length) conflict(result.issues.join(" "));
    if (candidate && !seen.has(candidate.variant)) {
      unique.push(choice);
      seen.add(candidate.variant);
    }
    if (unique.length === Math.min(cap - 1, 3)) break;
  }
  if (!unique.length) conflict("Choose a different factor to make a distinct edit.");
  const plan = await draft(unique);
  if (plan.issues.length || plan.revision !== x.source)
    conflict(plan.issues.join(" ") || "Restore the original source and try again.");
  verifiedLeader(x, resultStore(id));
  return plan;
}
