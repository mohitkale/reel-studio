import { z } from "zod";
import gazetteer from "./atlas-places.json";

export const regionCode = z.enum(gazetteer.regions as [string, ...string[]]);
export const coordinates = z
  .tuple([
    z
      .number()
      .min(-180, "Use longitude from -180 to 180.")
      .max(180, "Use longitude from -180 to 180."),
    z
      .number()
      .min(-90, "Use latitude from -90 to 90.")
      .max(90, "Use latitude from -90 to 90."),
  ])
  .describe("Longitude then latitude, in degrees.");
const label = z
  .string()
  .trim()
  .min(1)
  .max(45)
  .describe("Name shown beside this stop.");
const places = Object.entries(gazetteer.places).map(([id, row]) => ({
  id,
  name: String(row[0]),
  region: String(row[1]),
  point: [Number(row[2]), Number(row[3])] as [number, number],
}));
const stop = z.union([
  z.strictObject({ point: coordinates, label }),
  z.strictObject({
    place: label.describe("Bundled place name or unique numeric ID as text."),
    label: label.optional().describe("Override the place name."),
  }),
]);
export function resolveStop(s: z.infer<typeof stop>) {
  if ("point" in s) return s;
  const query = s.place.toLowerCase();
  const hits = places.filter(
    (p) => p.id === query || p.name.toLowerCase() === query,
  );
  if (hits.length !== 1)
    throw new Error(
      hits.length
        ? "Ambiguous place " +
            s.place +
            ". Select an ID: " +
            hits.map((p) => p.id + " (" + p.region + ")").join(", ")
        : "Unknown place " +
            s.place +
            ". Supply a point and label or a bundled place ID.",
    );
  return { label: s.label ?? hits[0]!.name, point: hits[0]!.point };
}
export const atlasMapSchema = z
  .strictObject({
    dataset: z
      .literal("natural-earth-5.1.2", {
        error: "Use the bundled natural-earth-5.1.2 dataset.",
      })
      .describe("Pinned offline atlas edition."),
    title: z.string().trim().min(1).max(70).describe("Heading on the map."),
    projection: z
      .enum(["equirectangular", "mercator"])
      .describe("Flat map projection."),
    center: coordinates,
    zoom: z
      .number({ error: "Enter a finite zoom from 1 to 48." })
      .min(1)
      .max(48)
      .describe("World scale from 1 to 48."),
    regions: z
      .array(regionCode)
      .max(16)
      .describe("Bundled region codes to highlight."),
    stops: z.array(stop).max(8).describe("Ordered route stops, up to eight."),
    reducedMotion: z
      .boolean()
      .optional()
      .describe("Show the complete route without motion."),
  })
  .superRefine((map, ctx) => {
    map.stops.forEach((s, i) => {
      try {
        resolveStop(s);
      } catch (err) {
        ctx.addIssue({
          code: "custom",
          path: ["stops", i],
          message: String(err instanceof Error ? err.message : err),
        });
      }
    });
  });
