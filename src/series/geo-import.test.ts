// @vitest-environment node
import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import geo from "../../examples/series/storyboards/geo-story.json";
import { compileSeries } from "./compile";
import { formatComposition } from "./formats";
import { previewGeoTable } from "./geo-import";

const header = "date,unit,sourceId,region,value";
const csv = [
  header,
  "2026-01-03,mm,notebook,FJI,NA",
  "2026-01-01,mm,notebook,FJI,-1.5",
  "2026-01-02,mm,notebook,FJI,0",
].join("\r\n");
const row = {
  date: "2026-01-01",
  unit: "mm",
  sourceId: "notebook",
  region: "FJI",
  value: -1.5,
};
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

it("normalizes unsorted CSV and JSON without merging zero, negative and missing values", async () => {
  const json = JSON.stringify([
    row,
    { ...row, date: "2026-01-02", value: 0 },
    { ...row, date: "2026-01-03", value: null },
  ]);
  const a = await previewGeoTable(csv, "csv");
  const b = await previewGeoTable(json, "json");
  for (const [preview, text] of [
    [a, csv],
    [b, json],
  ] as const) {
    expect(preview).toMatchObject({
      matched: [1, 2, 3],
      unmatched: [],
      duplicates: [],
      errors: [],
      changed: false,
      table: {
        sourceId: "notebook",
        unit: "mm",
        sha256: hash(text),
        rows: [
          { date: "2026-01-01", region: "FJI", value: -1.5 },
          { date: "2026-01-02", region: "FJI", value: 0 },
          { date: "2026-01-03", region: "FJI", value: null },
        ],
      },
    });
  }
});

it("preserves quoted Unicode labels and longitude-first coordinates", async () => {
  const text =
    'date,unit,sourceId,lon,lat,label,value\n2026-01-01,°C,station,178.44,-18.14,"सुवा, ""पश्चिम""",0';
  const label = 'सुवा, "पश्चिम"';
  const a = await previewGeoTable(text, "csv");
  const b = await previewGeoTable(
    JSON.stringify([
      {
        date: row.date,
        unit: "°C",
        sourceId: "station",
        lon: 178.44,
        lat: -18.14,
        label,
        value: 0,
      },
    ]),
    "json",
  );
  expect(a.table).toMatchObject({
    unit: "°C",
    sha256: hash(text),
    rows: [{ date: row.date, point: [178.44, -18.14], label, value: 0 }],
  });
  expect(b.table?.rows).toEqual(a.table?.rows);
});

it("accounts for all input rows and never replaces a saved table on failure", async () => {
  const { table } = await previewGeoTable(csv, "csv");
  const previous = structuredClone(table);
  const invalid = [
    header,
    "2026-01-01,mm,notebook,FJI,2",
    "2026-01-01,mm,notebook,FJI,3",
    "2026-01-02,mm,notebook,XXX,4",
    "2026-01-03,mm,notebook,WSM,",
  ].join("\n");
  const preview = await previewGeoTable(invalid, "csv", table);
  expect(preview.matched).toEqual([1]);
  expect(preview.duplicates).toEqual([2]);
  expect(preview.unmatched).toEqual([3, 4]);
  expect(preview.table).toBeUndefined();
  expect(preview.errors).toContainEqual(
    expect.objectContaining({ row: 4, column: "value" }),
  );
  expect(table).toEqual(previous);
  expect((await previewGeoTable(csv, "csv", table)).changed).toBe(false);
  const changed = await previewGeoTable(
    csv.replace("-1.5", "-2"),
    "csv",
    table,
  );
  expect(changed.changed).toBe(true);
  expect(changed.table?.sha256).not.toBe(table?.sha256);
  expect(table).toEqual(previous);
});

it("identifies two names for the same date-line coordinate as duplicates", async () => {
  const records = [180, -180].map((lon, i) => ({
    ...row,
    region: undefined,
    lon,
    lat: -16,
    label: i ? "West" : "East",
  }));
  const preview = await previewGeoTable(JSON.stringify(records), "json");
  expect(preview.duplicates).toEqual([2]);
  expect(preview.table).toBeUndefined();
});

it("accepts 240 observations and rejects the 241st without truncation", async () => {
  const rows = Array.from({ length: 241 }, (_, i) => ({
    ...row,
    date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
  }));
  const full = await previewGeoTable(
    JSON.stringify(rows.slice(0, 240)),
    "json",
  );
  expect(full.table?.rows).toHaveLength(240);
  const overflow = await previewGeoTable(JSON.stringify(rows), "json");
  expect(overflow.table).toBeUndefined();
  expect(overflow.errors[0]?.message).toContain("240");
});

it.each([
  ["date", { date: "2026-02-29" }],
  ["unit", { unit: "kg" }],
  ["sourceId", { sourceId: "different" }],
  ["value", { value: "" }],
  ["value", { value: "0" }],
  ["value", { value: 1e30 }],
  ["region", { region: "Vancouver" }],
  ["lon", { region: undefined, lon: 181, lat: 36, label: "Station" }],
  ["lat", { region: undefined, lon: 14, lat: -91, label: "Station" }],
] as const)("reports row and column for invalid %s", async (column, edit) => {
  const data = [row, { ...row, date: "2026-01-02", ...edit }];
  const preview = await previewGeoTable(JSON.stringify(data), "json");
  expect(preview.table).toBeUndefined();
  expect(preview.errors).toContainEqual(
    expect.objectContaining({
      row: 2,
      column,
      message: expect.stringMatching(/\S/),
    }),
  );
});

it("rejects ambiguous location keys, duplicate headers, truncated rows and excessive data", async () => {
  for (const text of [
    header + ",region\n2026-01-01,mm,notebook,FJI,3,WSM",
    header + '\n2026-01-01,mm,notebook,"FJI,3',
    header + "\n2026-01-01,mm,notebook,FJI",
    header + "\n" + "x".repeat(1_000_000),
  ]) {
    const preview = await previewGeoTable(text, "csv");
    expect(preview.table).toBeUndefined();
    expect(preview.errors.length).toBeGreaterThan(0);
  }
  const mixed = await previewGeoTable(
    JSON.stringify([{ ...row, lon: 10, lat: 15, label: "Station" }]),
    "json",
  );
  expect(mixed.table).toBeUndefined();
  expect(mixed.errors[0]?.row).toBe(1);
});

it("replays saved data offline and flags a missing citation on a draft", async ({
  onTestFinished,
}) => {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    throw new Error("Offline");
  });
  onTestFinished(() => {
    fetch.mockRestore();
  });
  const { table } = await previewGeoTable(csv, "csv");
  const scene = geo.scenes[0]!;
  const { episode, warnings } = compileSeries({
    ...geo,
    scenes: [
      { ...scene, staging: { map: { ...scene.staging.map, data: table } } },
    ],
  });
  expect(warnings.join(" ")).toMatch(/source|citation|evidence/i);
  const saved = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
  const before = formatComposition(episode.scenes[0]!, "9:16");
  expect(before).toContain(hash(csv));
  expect(formatComposition(saved.scenes[0]!, "9:16")).toEqual(before);
  expect(fetch).not.toHaveBeenCalled();
});
