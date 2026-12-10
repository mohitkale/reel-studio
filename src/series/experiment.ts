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
const changeAt = z
  .number()
  .int()
  .min(1)
  .max(119)
  .describe("Tick at which the intervention takes effect.");
const counters = z.number().int().min(1).max(8);
const checkout = z.strictObject({
  ...common,
  kind: z.literal("checkout").describe("Finite single queue."),
  arrivalChance: chance.describe("Percent arrival chance per intake slot."),
  counters: counters.describe("Starting checkout counters."),
  change: z
    .strictObject({
      tick: changeAt,
      counters: counters.describe("New counter count."),
    })
    .describe("Scheduled capacity change."),
});
function probabilityChange(description: string) {
  return z
    .strictObject({ tick: changeAt, chance: chance.describe(description) })
    .describe("One scheduled intervention.");
}
const traffic = z.strictObject({
  ...common,
  kind: z.literal("traffic").describe("One-way cellular road."),
  cells: z
    .number()
    .int()
    .min(3)
    .max(30)
    .describe("Number of one-car road cells."),
  chance: chance.describe(
    "Initial percent chance to advance into a free cell.",
  ),
  change: probabilityChange("New movement chance."),
});
const rumour = z.strictObject({
  ...common,
  kind: z.literal("rumour").describe("Fictional news spread on a ring."),
  chance: chance.describe("Percent chance of informing a neighbour."),
  change: probabilityChange("New neighbour transmission chance."),
});
const probability = z.strictObject({
  ...common,
  kind: z
    .literal("probability")
    .describe("Bounded independent Bernoulli trials."),
  batch: z.number().int().min(1).max(8).describe("Trials drawn per tick."),
  chance: chance.describe("Initial success percentage."),
  change: probabilityChange("New success percentage."),
});
export const experimentSchema = z
  .discriminatedUnion("kind", [checkout, traffic, rumour, probability])
  .superRefine((e, ctx) => {
    if (e.change.tick >= e.ticks)
      ctx.addIssue({
        code: "custom",
        path: ["change", "tick"],
        message: "Schedule the intervention before the last observation.",
      });
    if (
      e.kind === "checkout"
        ? e.counters === e.change.counters
        : e.chance === e.change.chance
    )
      ctx.addIssue({
        code: "custom",
        path: ["change"],
        message: "Choose a different intervention value.",
      });
    if (e.kind === "probability" && e.change.tick * e.batch >= e.population)
      ctx.addIssue({
        code: "custom",
        path: ["change", "tick"],
        message: "Change the chance while trials remain.",
      });
    if (e.kind === "rumour" && e.population < 3)
      ctx.addIssue({
        code: "custom",
        path: ["population"],
        message: "A ring needs at least three participants.",
      });
  });
export type Experiment = z.infer<typeof experimentSchema>;
export interface ModelEvent {
  tick: number;
  kind: string;
  count: number;
}
export interface Metric {
  sites?: string;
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
type Model = Pick<
  ExperimentResult,
  "labels" | "measure" | "assumptions" | "intervention"
> & {
  sites?(): string;
  step(
    tick: number,
    record: (kind: string, count: number) => void,
  ): Metric["values"];
};
function createModel(e: Experiment): Model {
  const random = rng(e.seed);
  let remaining = e.population,
    waiting = 0,
    done = 0;
  if (e.kind === "checkout")
    return {
      labels: ["Outside", "In queue", "Served"],
      measure: "people",
      assumptions:
        "Three intake opportunities per tick. Each counter serves one waiting person per tick. Fixed population; no abandonment.",
      intervention: e.counters + " → " + e.change.counters + " counters",
      step(tick, record) {
        if (tick === e.change.tick) record("set counters", e.change.counters);
        const cap = tick < e.change.tick ? e.counters : e.change.counters;
        let arriving = 0;
        for (let n = 0; n < 3; n++)
          if (random() * 100 < e.arrivalChance && remaining > arriving)
            arriving++;
        remaining -= arriving;
        waiting += arriving;
        if (arriving) record("arrive", arriving);
        const served = Math.min(cap, waiting);
        waiting -= served;
        done += served;
        if (served) record("serve", served);
        return [remaining, waiting, done];
      },
    };
  const intervention = e.chance + "% → " + e.change.chance + "%";
  const { change, chance: initialChance } = e;
  function threshold(
    tick: number,
    record: (kind: string, count: number) => void,
  ) {
    if (tick === change.tick) record("set chance", change.chance);
    return tick < change.tick ? initialChance : change.chance;
  }
  if (e.kind === "traffic") {
    let road = Array<boolean>(e.cells).fill(false);
    return {
      labels: ["At entrance", "On road", "Arrived"],
      measure: "cars",
      sites: () => road.map((v) => (v ? "1" : "0")).join(""),
      assumptions:
        "One car per cell. Drivers see the previous tick. One entrance, one exit, no overtaking.",
      intervention: intervention + " movement",
      step(tick, record) {
        const chance = threshold(tick, record),
          next = [...road];
        let moves = 0,
          exits = 0;
        for (let i = 0; i < road.length; i++) {
          if (!road[i] || road[i + 1] || random() * 100 >= chance) continue;
          next[i] = false;
          if (i === road.length - 1) {
            done++;
            exits++;
          } else {
            next[i + 1] = true;
            moves++;
          }
        }
        if (!road[0] && remaining) {
          next[0] = true;
          remaining--;
          record("enter", 1);
        }
        if (moves) record("advance", moves);
        if (exits) record("exit", exits);
        road = next;
        return [remaining, road.filter(Boolean).length, done];
      },
    };
  }
  if (e.kind === "rumour") {
    const heard = new Set([Math.floor(random() * e.population)]);
    let active = [...heard];
    const size = e.population;
    return {
      labels: ["Unaware", "Sharing", "Finished"],
      sites: () =>
        Array.from({ length: size }, (_, i) =>
          active.includes(i) ? "1" : heard.has(i) ? "2" : "0",
        ).join(""),
      measure: "people",
      assumptions:
        "A fictional ring. Each sharer contacts two neighbours once. New sharers act next tick; no repeat recipients.",
      intervention: intervention + " contact",
      step(tick, record) {
        const chance = threshold(tick, record),
          next = new Set<number>();
        if (tick === 0) record("initial sharer", 1);
        for (const id of active)
          for (const n of [(id + size - 1) % size, (id + 1) % size]) {
            if (!heard.has(n) && random() * 100 < chance) next.add(n);
          }
        done += active.length;
        if (active.length) record("finish sharing", active.length);
        active = [...next];
        active.forEach((n) => heard.add(n));
        if (active.length) record("inform", active.length);
        return [size - heard.size, active.length, done];
      },
    };
  }
  return {
    labels: ["Undrawn", "Success", "Miss"],
    measure: "trials",
    assumptions:
      "Independent draws with replacement. The success chance changes once. A small sample can differ from the expected rate.",
    intervention: intervention + " success",
    step(tick, record) {
      const chance = threshold(tick, record),
        draws = Math.min(remaining, e.batch);
      let successes = 0;
      for (let j = 0; j < draws; j++) if (random() * 100 < chance) successes++;
      remaining -= draws;
      waiting += successes;
      done += draws - successes;
      if (successes) record("success", successes);
      if (draws > successes) record("miss", draws - successes);
      return [remaining, waiting, done];
    },
  };
}
function* generate(e: Experiment): Generator<void, ExperimentResult> {
  const { step, sites, ...meta } = createModel(e),
    events: ModelEvent[] = [],
    series: Metric[] = [];
  for (let tick = 0; tick < e.ticks; tick++) {
    const values = step(tick, (kind, count) =>
      events.push({ tick, kind, count }),
    );
    series.push({ tick, values, ...(sites ? { sites: sites() } : {}) });
    yield;
  }
  return {
    ...meta,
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
