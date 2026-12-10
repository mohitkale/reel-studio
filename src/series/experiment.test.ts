// @vitest-environment node
import { expect, it } from "vitest";
import fixture from "../../examples/series/storyboards/checkout-experiment.json";
import {
  runExperiment,
  experimentAt,
  runExperimentAsync,
  episodeExperiments,
} from "./experiment";
import { compileSeries } from "./compile";
const input = fixture.scenes[0]!.staging.experiment;
it("replays the frozen queue and admits simultaneous arrivals before service", () => {
  const a = runExperiment(input),
    b = runExperiment(input);
  expect(a).toEqual(b);
  expect([a.eventHash, a.metricHash]).toEqual(["cd52061b", "ad04e8df"]);
  const events = a.events.filter((e) => e.tick === 8);
  expect(events.map((x) => x.kind)).toEqual([
    "set counters",
    "arrive",
    "serve",
  ]);
  for (const r of a.series) expect(experimentAt(a, r.tick)).toEqual(r);
  expect(a.checkpoints.map((c) => c.tick)).toEqual([0, 8, 16]);
  for (const aspect of ["9:16", "1:1", "16:9"]) {
    const experiment = episodeExperiments(
      compileSeries({ ...fixture, format: aspect }).episode,
    )[0]!.experiment;
    expect(runExperiment(experiment)).toEqual(a);
  }
});
it("bounds work and rejects executable inputs, impossible units, seeds and schedules", () => {
  for (const fields of [
    { ticks: 121 },
    { ticks: 0 },
    { seed: -1 },
    { seed: 1.5 },
    { population: 100000 },
    { unit: "fps" },
    { code: "display()" },
    { change: { tick: 40, counters: 2 } },
    { change: { tick: 7, counters: 1 } },
  ])
    expect(() => runExperiment({ ...input, ...fields })).toThrow();
  const scenes = Array.from({ length: 9 }, (_, i) => ({
    ...fixture.scenes[0],
    staging: { key: "run-" + i, experiment: input },
  }));
  expect(() => compileSeries({ ...fixture, scenes })).toThrow(
    /eight experiments/,
  );
});
it("cancels a running experiment without returning a partial result or changing the next replay", async () => {
  const controller = new AbortController(),
    job = runExperimentAsync({ ...input, ticks: 120 }, controller.signal);
  setTimeout(() => controller.abort(), 1);
  await expect(job).rejects.toThrow();
  expect(await runExperimentAsync(input)).toEqual(runExperiment(input));
});

it("reconciles all four experiments with their events, preserves population and repeats fixed seeds", async () => {
  for (const [file, changeKind] of [
    ["checkout-experiment", "set counters"],
    ["traffic-slowdown", "set chance"],
    ["rumour-ring", "set chance"],
    ["probability-draws", "set chance"],
  ]) {
    const { readFileSync } = await import("node:fs");
    const raw = JSON.parse(
      readFileSync("examples/series/storyboards/" + file + ".json", "utf8"),
    ).scenes[0].staging.experiment;
    const r = runExperiment(raw);
    expect(r.eventHash).toEqual(runExperiment(raw).eventHash);
    expect(r.eventHash).not.toEqual(
      runExperiment({ ...raw, seed: raw.seed + 30 }).eventHash,
    );
    expect(
      r.events.filter((e) => e.kind === changeKind).map((e) => e.tick),
    ).toEqual([raw.change.tick]);
    for (const row of r.series) {
      const sum = (kind: string) =>
        r.events
          .filter((e) => e.tick <= row.tick && e.kind === kind)
          .reduce((a, v) => a + v.count, 0);
      const n = raw.population;
      const v =
        raw.kind === "traffic"
          ? [n - sum("enter"), sum("enter") - sum("exit"), sum("exit")]
          : raw.kind === "rumour"
            ? [
                n - 1 - sum("inform"),
                1 + sum("inform") - sum("finish sharing"),
                sum("finish sharing"),
              ]
            : raw.kind === "probability"
              ? [n - sum("success") - sum("miss"), sum("success"), sum("miss")]
              : [n - sum("arrive"), sum("arrive") - sum("serve"), sum("serve")];
      expect(row.values).toEqual(v);
      expect(row.values.reduce((a, b) => a + b)).toBe(n);
      expect(row.values.every((v) => v >= 0 && v <= n)).toBe(true);
    }
  }
});
