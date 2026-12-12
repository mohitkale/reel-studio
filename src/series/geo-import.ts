import { z } from "zod";
import { parseSheet, SheetError } from "./forms";
import {
  geoRowKey,
  geoRowSchema,
  geoTableSchema,
  type GeoTable,
} from "./geo-data";

type Preview = {
  matched: number[];
  unmatched: number[];
  duplicates: number[];
  errors: { row: number; column: string; message: string }[];
  changed: boolean;
  table?: GeoTable;
};
const fields = [
  "date",
  "unit",
  "sourceId",
  "region",
  "lon",
  "lat",
  "label",
  "value",
];
const cells = z.record(z.string(), z.unknown());
const metadata = z.object({
  unit: geoTableSchema.shape.unit,
  sourceId: geoTableSchema.shape.sourceId,
});

/** Preview all rows before replacing a saved snapshot. The hash covers the
 * supplied text, including its line endings, before any CSV normalization. */
export async function previewGeoTable(
  text: string,
  format: "csv" | "json",
  previous?: GeoTable,
): Promise<Preview> {
  const report: Preview = {
    matched: [],
    unmatched: [],
    duplicates: [],
    errors: [],
    changed: false,
  };
  const error = (row: number, column: string, message: string) => {
    report.errors.push({ row, column, message });
    return report;
  };
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 128000)
    return error(1, "file", "Use at most 128000 UTF-8 bytes.");
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = Array.from(new Uint8Array(hash), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  report.changed = previous !== undefined && previous.sha256 !== sha256;
  const csv = format === "csv";
  let input: unknown;
  try {
    if (csv) {
      const { columns, rows } = parseSheet(text, { strict: true });
      const allowed = fields.map((key) => key.toLowerCase());
      for (const [i, key] of columns.entries()) {
        if (!allowed.includes(key))
          return error(
            1,
            key || String(i + 1),
            "Use only " + fields.join(", ") + ".",
          );
        if (columns.indexOf(key) !== i)
          return error(1, key, "Remove this duplicate column.");
      }
      input = rows;
    } else input = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (cause) {
    if (cause instanceof SheetError)
      return error(cause.row, cause.column, cause.message);
    return error(
      1,
      "file",
      "Check the JSON syntax and use an array of records.",
    );
  }
  if (!Array.isArray(input) || !input.length || input.length > 240)
    return error(1, "rows", "Supply 1 to 240 observation rows.");

  const number = (cell: unknown) =>
    csv &&
    typeof cell === "string" &&
    /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(cell)
      ? Number(cell)
      : cell;
  const empty = (cell: unknown) => cell == null || cell === "";
  const seen = new Map<string, number>();
  const rows: GeoTable["rows"] = [];
  let expected: z.infer<typeof metadata> | undefined;
  for (const [i, raw] of input.entries()) {
    const row = i + 1;
    const record = cells.safeParse(raw);
    if (!record.success) {
      error(row, "row", "Supply an object with named columns.");
      report.unmatched.push(row);
      continue;
    }
    const r = record.data;
    if (!csv)
      for (const key of Object.keys(r))
        if (!fields.includes(key))
          error(row, key, "Use only " + fields.join(", ") + ".");
    const meta = metadata.safeParse({
      unit: r.unit,
      sourceId: csv ? r.sourceid : r.sourceId,
    });
    if (!meta.success) {
      for (const issue of meta.error.issues)
        error(row, String(issue.path[0]), issue.message);
    } else {
      expected ??= meta.data;
      for (const field of ["unit", "sourceId"] as const)
        if (meta.data[field] !== expected[field])
          error(row, field, "Use the same " + field + " in every row.");
    }
    const parsed = geoRowSchema.safeParse({
      date: r.date,
      value: csv && r.value === "NA" ? null : number(r.value),
      ...(!empty(r.region) ? { region: r.region } : {}),
      ...(!empty(r.label) ? { label: r.label } : {}),
      ...(!empty(r.lon) || !empty(r.lat)
        ? { point: [number(r.lon), number(r.lat)] }
        : {}),
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const [field, index] = issue.path;
        const key =
          field === "point" ? (index === 0 ? "lon" : "lat") : String(field);
        const message =
          key === "region"
            ? "Use one Natural Earth region ID or a labeled longitude and latitude."
            : key === "value" && empty(r.value)
              ? "For missing observations use " + (csv ? "NA." : "null.")
              : issue.message;
        error(row, key, message);
      }
    }
    if (!parsed.success || report.errors.at(-1)?.row === row) {
      report.unmatched.push(row);
      continue;
    }
    const key = geoRowKey(parsed.data);
    const first = seen.get(key);
    if (first) {
      report.duplicates.push(row);
      error(
        row,
        "date",
        `Duplicate of row ${first}. Use one reading per date and location.`,
      );
      continue;
    }
    seen.set(key, row);
    report.matched.push(row);
    rows.push(parsed.data);
  }
  if (report.errors.length || !expected) return report;
  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.region || b.region)
      return (a.region ?? "~") < (b.region ?? "~") ? -1 : 1;
    return a.point![0] - b.point![0] || a.point![1] - b.point![1];
  });
  report.table = geoTableSchema.parse({ ...expected, sha256, rows });
  return report;
}
