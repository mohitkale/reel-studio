import type { SeriesEpisode } from "./schema";
import { z } from "zod";
import { regionCode } from "./atlas";
import { parseSheet } from "./forms";
import { experimentSchema, runExperiment } from "./experiment";
const text = (n: number) => z.string().trim().min(1).max(n);
const rowSchema = z.strictObject({
  period: z.number().int().min(-10000).max(1e7),
  name: text(36),
  value: z.number().min(-1e9).max(1e9).nullable(),
  unit: text(18).optional(),
  region: regionCode.optional(),
});
const sourceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("table"),
    rows: z.array(rowSchema).min(1).max(240),
  }),
  z.strictObject({ kind: z.literal("csv"), text: text(32000) }),
  z.strictObject({
    kind: z.literal("experiments"),
    scenarios: z
      .array(
        z.strictObject({
          name: text(36),
          model: experimentSchema,
          column: z.number().int().min(0).max(2),
          region: regionCode.optional(),
        }),
      )
      .min(1)
      .max(2),
  }),
]);
const schema = z.strictObject({
  view: z.enum(["line", "ranked", "map", "comparison"]),
  title: text(70),
  unit: text(18),
  origin: text(90),
  assumptions: text(160),
  sampleSize: z.number().int().positive().max(1e8).optional(),
  source: sourceSchema,
});
type Story = z.infer<typeof schema>;
type Row = z.infer<typeof rowSchema>;
const unitGroups: Record<string, [string, number]> = {
  g: ["mass", 1],
  kg: ["mass", 1000],
  m: ["length", 1],
  km: ["length", 1000],
  Wh: ["energy", 1],
  kWh: ["energy", 1000],
  s: ["time", 1],
  min: ["time", 60],
};
function normalized(v: number, from: string, to: string) {
  if (from === to) return v;
  const a = Object.hasOwn(unitGroups, from) ? unitGroups[from] : undefined,
    b = Object.hasOwn(unitGroups, to) ? unitGroups[to] : undefined;
  if (!a || !b || a[0] !== b[0])
    throw new Error("Incompatible units " + from + " and " + to + ".");
  return Number(((v * a[1]) / b[1]).toPrecision(12));
}
export function readTableCsv(csv: string): Row[] {
  if (csv.length > 32000)
    throw new Error("Supply at most 32000 CSV characters.");
  const { columns, rows } = parseSheet(csv);
  if (
    new Set(columns).size !== columns.length ||
    !["period", "name", "value"].every((c) => columns.includes(c)) ||
    columns.some(
      (c) => !["period", "name", "value", "unit", "region"].includes(c),
    )
  )
    throw new Error(
      "Use unique period, name, value and optional unit and region columns.",
    );
  return z
    .array(rowSchema)
    .min(1)
    .max(240)
    .parse(
      rows.map((r) => ({
        period: r.period ? Number(r.period) : NaN,
        name: r.name,
        value: r.value ? Number(r.value) : null,
        ...(r.unit ? { unit: r.unit } : {}),
        ...(r.region ? { region: r.region } : {}),
      })),
    );
}
export interface Reading {
  period: number;
  name: string;
  value: number | null;
  ref: string;
  region?: string;
}
export function dataReadings(story: Story) {
  const rows: Reading[] = [],
    add = (r: Row, ref: string) => {
      const value = normalized(r.value ?? 0, r.unit ?? story.unit, story.unit);
      rows.push({
        period: r.period,
        name: r.name,
        value: r.value === null ? null : value,
        ref,
        ...(r.region ? { region: r.region } : {}),
      });
    };
  const src = story.source;
  if (src.kind !== "experiments") {
    const table = src.kind === "csv" ? readTableCsv(src.text) : src.rows;
    table.forEach((r, i) => add(r, "row " + (i + 1)));
  } else
    for (const scenario of src.scenarios) {
      const result = runExperiment(scenario.model);
      result.series.forEach((r) =>
        add(
          {
            name: scenario.name,
            period: r.tick,
            value: r.values[scenario.column]!,
            unit: result.measure,
            region: scenario.region,
          },
          result.eventHash +
            "/tick " +
            r.tick +
            "/" +
            result.labels[scenario.column],
        ),
      );
    }
  const seen = new Set<string>(),
    names = new Set<string>(),
    regionOf = new Map<string, string>();
  for (const r of rows) {
    const id = JSON.stringify([r.period, r.name]);
    if (seen.has(id))
      throw new Error(
        "Duplicate timestamp for " + r.name + " at " + r.period + ".",
      );
    if (story.view === "map" && !r.region)
      throw new Error("Supply a region for every mapped row.");
    if (r.region && regionOf.has(r.name) && regionOf.get(r.name) !== r.region)
      throw new Error("Conflicting regions for " + r.name + ".");
    if (r.region) regionOf.set(r.name, r.region);
    seen.add(id);
    names.add(r.name);
  }
  if (names.size > 6) throw new Error("Show at most six series.");
  if (story.view === "comparison" && names.size !== 2)
    throw new Error("A comparison needs exactly two named series.");
  if (story.view === "map" && new Set(regionOf.values()).size !== names.size)
    throw new Error("Choose one region per named series.");
  rows.sort(
    (a, b) =>
      a.period - b.period || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  return {
    rows,
    names: [...names].sort(),
    periods: [...new Set(rows.map((r) => r.period))],
    unit: story.unit,
    origin: story.origin,
    assumptions: story.assumptions,
    sampleSize: story.sampleSize,
  };
}
export const dataStorySchema = schema.superRefine((s, ctx) => {
  try {
    dataReadings(s);
  } catch (e) {
    ctx.addIssue({
      code: "custom",
      path: ["source"],
      message: (e as Error).message,
    });
  }
});

export function episodeDataStories(episode: SeriesEpisode) {
  return episode.scenes.flatMap((s) =>
    (s.compose?.elements ?? []).flatMap((e) =>
      e.type === "data-board" ||
      (e.type === "recipe" && e.recipe === "data-story")
        ? [{ scene: s.slug, ...dataReadings(e.chart) }]
        : [],
    ),
  );
}
