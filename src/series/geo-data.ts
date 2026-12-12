import { z } from "zod";
import { coordinates, regionCode } from "./geo-location";
import { contentHash, sourceKey } from "./atlas-credit";

export const geoRowSchema = z
  .strictObject({
    date: z.iso.date().describe("Calendar date of this observation."),
    region: regionCode
      .optional()
      .describe("Natural Earth region code for a region value."),
    point: coordinates
      .optional()
      .describe("Longitude then latitude for a local value."),
    label: z
      .string()
      .trim()
      .min(1)
      .max(45)
      .optional()
      .describe("Public name for a point."),
    value: z
      .number()
      .min(-1e12)
      .max(1e12)
      .nullable()
      .describe("Finite observation or null for an explicit gap."),
  })
  .superRefine((r, ctx) => {
    if (r.region ? r.point || r.label : !r.point)
      ctx.addIssue({
        code: "custom",
        path: ["region"],
        message: "Use one region ID or a labeled longitude and latitude.",
      });
    if (r.point && !r.label)
      ctx.addIssue({
        code: "custom",
        path: ["label"],
        message: "Name this point.",
      });
  });
type Row = z.infer<typeof geoRowSchema>;
export function geoLocationKey(row: Row) {
  return (
    row.region ??
    JSON.stringify([
      row.point![0] === 180 ? -180 : row.point![0],
      row.point![1],
    ])
  );
}
export function geoRowKey(row: Row) {
  return row.date + "|" + geoLocationKey(row);
}
export const geoTableSchema = z
  .strictObject({
    sourceId: sourceKey,
    sha256: contentHash,
    unit: z
      .string()
      .trim()
      .min(1)
      .max(24)
      .describe("Unit shared by every observation."),
    rows: z
      .array(geoRowSchema)
      .min(1)
      .max(240)
      .describe("At most one reading per date and location."),
  })
  .superRefine(({ rows }, ctx) => {
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      if (!row.region && !row.point) return;
      const key = geoRowKey(row);
      if (seen.has(key))
        ctx.addIssue({
          code: "custom",
          path: ["rows", i, "date"],
          message:
            "Duplicate location and date. Combine the readings before import.",
        });
      seen.add(key);
    });
  });
export type GeoTable = z.infer<typeof geoTableSchema>;
