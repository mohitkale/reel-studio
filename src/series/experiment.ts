import { z } from "zod";
import { hashSeed, rng } from "@/video/variety";
import type { SeriesEpisode } from "./schema";
const count = z.number().int().min(1).max(64);
const chance = z.number().int().min(0).max(100);
const common = {
  version: z.literal(1).describe("Fixed-step experiment version."),
  seed: z
    .number()
    .int()
    .min(0)
    .max(4294967295)
    .describe("Unsigned 32-bit random seed."),
  ticks: z
    .number()
    .int()
    .min(2)
    .max(120)
    .describe("Number of observed fixed steps."),
  population: count.describe("Finite number of agents or trials."),
  unit: z.literal("tick").describe("Unit of the independent model clock."),
};
export const experimentSchema = z
  .strictObject({
    ...common,
    kind: z.literal("checkout").describe("Finite single queue."),
    arrivalChance: chance.describe(
      "Percent chance of the next arrival in each intake slot.",
    ),
    counters: z
      .number()
      .int()
      .min(1)
      .max(8)
      .describe("Starting checkout counters."),
    change: z
      .strictObject({
        tick: z
          .number()
          .int()
          .min(1)
          .max(119)
          .describe("Tick at which the intervention takes effect."),
        counters: z
          .number()
          .int()
          .min(1)
          .max(8)
          .describe("Counters after the intervention."),
      })
      .describe("Scheduled capacity change."),
  })
  .superRefine((e, ctx) => {
    if (e.change.tick >= e.ticks)
      ctx.addIssue({
        code: "custom",
        path: ["change", "tick"],
        message: "Schedule the intervention before the last observation.",
      });
    if (e.counters === e.change.counters)
      ctx.addIssue({
        code: "custom",
        path: ["change", "counters"],
        message: "Choose a different capacity for the intervention.",
      });
  });
export type Experiment = z.infer<typeof experimentSchema>;
export interface ModelEvent {
  tick: number;
  kind: string;
  count: number;
}
export interface Metric {
  tick: number;
  values: [number, number, number];
}
export interface ExperimentResult {
  assumptions: string;
  labels: [string, string, string];
  measure: string;
  intervention: string;
  events: ModelEvent[];
  series: Metric[];
  checkpoints: Metric[];
  eventHash: string;
  metricHash: string;
}
function digest(value: unknown) {
  return hashSeed(JSON.stringify(value)).toString(16).padStart(8, "0");
}
function* generate(e: Experiment): Generator<void, ExperimentResult> {
  const random = rng(e.seed),
    events: ModelEvent[] = [],
    series: Metric[] = [];
  let remaining = e.population,
    waiting = 0,
    done = 0;
  const record = (tick: number, kind: string, count: number) => {
    if (count) events.push({ tick, kind, count });
  };
  for (let tick = 0; tick < e.ticks; tick++) {
    // Intervention precedes arrivals and departures on the same tick.
    if (tick === e.change.tick) record(tick, "set counters", e.change.counters);
    const cap = tick < e.change.tick ? e.counters : e.change.counters;
    let arriving = 0;
    for (let n = 0; n < 3; n++)
      if (random() * 100 < e.arrivalChance && remaining > arriving) arriving++;
    remaining -= arriving;
    waiting += arriving;
    record(tick, "arrive", arriving);
    const served = Math.min(cap, waiting);
    waiting -= served;
    done += served;
    record(tick, "serve", served);
    series.push({ tick, values: [remaining, waiting, done] });
    yield;
  }
  return {
    labels: ["Outside", "In queue", "Served"],
    measure: "people",
    assumptions:
      "Three intake opportunities per tick. Each counter serves one waiting person per tick. Fixed population; no abandonment.",
    intervention: e.counters + " → " + e.change.counters + " counters",
    events,
    series,
    checkpoints: series.filter((_, i) => i % 8 === 0),
    eventHash: digest(events),
    metricHash: digest(series),
  };
}
export function runExperiment(input: unknown): ExperimentResult {
  const steps = generate(experimentSchema.parse(input));
  let next = steps.next();
  while (!next.done) next = steps.next();
  return next.value;
}
export async function runExperimentAsync(
  input: unknown,
  signal?: AbortSignal,
): Promise<ExperimentResult> {
  const steps = generate(experimentSchema.parse(input));
  for (let tick = 0; ; tick++) {
    if (tick % 8 === 0)
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    signal?.throwIfAborted();
    const next = steps.next();
    if (next.done) return next.value;
  }
}
export function experimentAt(report: ExperimentResult, tick: number) {
  if (!Number.isFinite(tick)) throw new Error("Use a finite model tick.");
  return report.series[
    Math.max(0, Math.min(report.series.length - 1, Math.floor(tick)))
  ]!;
}
export function episodeExperiments(episode: SeriesEpisode) {
  return episode.scenes.flatMap((s) =>
    (s.compose?.elements ?? []).flatMap((e) =>
      "experiment" in e ? [{ scene: s.slug, experiment: e.experiment }] : [],
    ),
  );
}
