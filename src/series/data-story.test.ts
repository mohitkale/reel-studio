// @vitest-environment node
import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { dataReadings, dataStorySchema, readTableCsv } from "./data-story";
import { runExperiment } from "./experiment";
const read = (id: string) =>
  JSON.parse(
    readFileSync("examples/series/storyboards/" + id + ".json", "utf8"),
  ).scenes[0].staging.compose.elements[0].chart;
it("converts units, keeps signed values, ties and missing observations across views", () => {
  const doc = read("field-table"),
    reports = ["line", "ranked", "map", "comparison"].map((view) =>
      dataReadings(dataStorySchema.parse({ ...doc, view })),
    );
  expect(
    reports.every((r) => JSON.stringify(r) === JSON.stringify(reports[0])),
  ).toBe(true);
  expect(reports[0]!.periods).toEqual([1, 2, 4]);
  expect(reports[0]!.rows.map((r) => r.value)).toEqual([
    -0.25,
    0.3,
    0.5,
    0.5,
    null,
    0.6,
  ]);
  expect(reports[0]!.rows[0]?.ref).toBe("row 1");
  const rows = doc.source.rows;
  for (const invalid of [
    [...rows, rows[0]],
    [{ ...rows[0], unit: "minutes" }],
    [{ ...rows[0], value: "missing" }],
  ])
    expect(() =>
      dataStorySchema.parse({
        ...doc,
        source: { kind: "table", rows: invalid },
      }),
    ).toThrow();
});
it("reads local quoted CSV without converting blank cells into zero", () => {
  expect(
    readTableCsv(
      'period,name,value,unit\n1,"South, depot",,g\n2,"South, depot",-4,g',
    )[0],
  ).toMatchObject({ period: 1, name: "South, depot", value: null });
  expect(() => readTableCsv("period,name,value\n,Station,3")).toThrow();
  expect(() => readTableCsv("period,name,name\n1,2,3")).toThrow();
});
it("maps every model reading to the exact event run, metric and tick", () => {
  for (const id of ["club-growth", "queue-comparison"]) {
    const chart = dataStorySchema.parse(read(id)),
      result = dataReadings(chart);
    if (chart.source.kind !== "experiments")
      throw Error("Expected simulation source.");
    for (const story of chart.source.scenarios) {
      const ref = runExperiment(story.model);
      for (const r of result.rows.filter((r) => r.name === story.name)) {
        expect(r.value).toBe(ref.series[r.period]?.values[story.column]);
        expect(r.ref).toBe(
          ref.eventHash + "/tick " + r.period + "/" + ref.labels[story.column],
        );
      }
    }
  }
});
