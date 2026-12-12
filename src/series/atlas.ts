import { contentHash, layerSource } from "./atlas-credit";
import { z } from "zod";
import gazetteer from "./atlas-places.json";

import { geoTableSchema } from "./geo-data";
import { regionCode, longitude, latitude, coordinates } from "./geo-location";
export { regionCode, coordinates };
// A bounded subset of the compose runtime's T anchors with a single time basis.
export const geoAnchor = z
  .union([
    z.number().min(0).max(3600),
    z
      .strictObject({
        line: z
          .number()
          .int()
          .min(0)
          .max(39)
          .optional()
          .describe("Index of the spoken line, starting at zero."),
        word: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .optional()
          .describe("Word or phrase to follow within that line."),
        at: z
          .enum(["start", "end"])
          .optional()
          .describe("Use the beginning or end of the line."),
        offset: z
          .number()
          .min(-10)
          .max(10)
          .optional()
          .describe("Shift the cue by this many seconds."),
        t: z
          .number()
          .min(0)
          .max(3600)
          .optional()
          .describe("Seconds from scene start."),
        end: z
          .number()
          .min(-3600)
          .max(0)
          .optional()
          .describe("Seconds relative to the scene end."),
      })
      .refine(
        (a) =>
          [a.t, a.end, a.line].filter((x) => x !== undefined).length === 1 &&
          (!a.word || a.at !== "end") &&
          (a.line !== undefined || (!a.at && !a.word)),
        "Choose exactly one time, end offset or spoken line. Use words with line starts.",
      ),
  ])
  .describe("Scene seconds or a narration anchor.");
const motion = z.strictObject({
  kind: z
    .enum(["pan", "zoom", "focus", "hold", "fit-route"])
    .describe(
      "Move the map, change scale, visit a stop, pause or show the whole route.",
    ),
  at: geoAnchor,
  dur: z.number().min(0.05).max(60).describe("Duration in seconds."),
  stop: z
    .number()
    .int()
    .min(0)
    .max(7)
    .optional()
    .describe("Focus stop index, starting at zero."),
  center: coordinates
    .optional()
    .describe("Pan destination as longitude then latitude."),
  zoom: z
    .number()
    .min(1)
    .max(48)
    .optional()
    .describe("Scale at the end of a focus or zoom."),
});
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
function normalized(value: string) {
  return value
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Stable dataset order for keyboard search. Never resolve a partial match. */
export function searchPlaces(query: string, region?: string) {
  const term = normalized(query);
  if (!term) return [];
  const matches = places.filter(
    (p) =>
      (!region || p.region === region.trim().toUpperCase()) &&
      (p.id === term || normalized(p.name).includes(term)),
  );
  return matches
    .sort(
      (a, b) =>
        Number(normalized(b.name) === term) -
        Number(normalized(a.name) === term),
    )
    .map((p) => ({ ...p, point: [...p.point] as [number, number] }));
}

const stop = z.union([
  z.strictObject({ point: coordinates, label }),
  z.strictObject({
    place: label.describe("Bundled place name or unique numeric ID as text."),
    region: z
      .string()
      .trim()
      .regex(/^[a-zA-Z]{3}$/)
      .optional()
      .describe("Three-letter region to distinguish names, such as CAN."),
    label: label.optional().describe("Override the place name."),
  }),
]);
export function resolveStop(s: z.infer<typeof stop>) {
  if ("point" in s) return stop.options[0].parse(s);
  const query = normalized(s.place);
  const matches = searchPlaces(query, s.region).filter(
    (p) => p.id === query || normalized(p.name) === query,
  );
  // Keep saved spellings distinct (Kōchi and Kochi) even though keyboard
  // search also accepts names typed without accents.
  const spelling = s.place.trim().normalize("NFC").toLowerCase();
  const exact = matches.filter(
    (p) =>
      p.id === spelling || p.name.normalize("NFC").toLowerCase() === spelling,
  );
  const hits = exact.length ? exact : matches;
  if (hits.length !== 1)
    throw new Error(
      hits.length
        ? "Ambiguous place " +
            s.place +
            ". Select an ID: " +
            hits
              .slice(0, 6)
              .map((p) => p.id + " (" + p.region + ")")
              .join(", ")
        : "Unknown place. Supply a point and label or a bundled place ID.",
    );
  return { label: s.label ?? hits[0]!.name, point: hits[0]!.point };
}
export const mapStyleSchema = z.enum([
  "political",
  "physical",
  "vintage",
  "dark",
]);
const publicCredit = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine(
    (value) =>
      !/(?:file:|https?:|(?:^|\s)(?:[/\\]|[a-z]:[/\\])|(?:token|secret|api[_-]?key|password)\s*[=:])/i.test(
        value,
      ),
    "Use a public credit without credentials, URLs or paths.",
  );
const rasterSchema = z
  .strictObject({
    file: z
      .string()
      .max(160)
      .regex(
        /^(?:media\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+|slots\/[a-f0-9]{64})\.png$/i,
      )
      .describe("PNG in the episode media folder."),
    sha256: contentHash,
    projection: z
      .enum(["equirectangular", "mercator"])
      .describe("Projection baked into this image."),
    extent: z
      .tuple([longitude, latitude, longitude, latitude])
      .describe(
        "West, south, east, north in degrees. West greater than east crosses the date line.",
      ),
    kind: z
      .enum(["satellite", "relief", "synthetic"])
      .describe("Origin of this raster layer."),
    credit: publicCredit.describe("Public imagery attribution."),
    rights: publicCredit.describe("Rights covering this use."),
    fallback: z
      .literal("vector")
      .optional()
      .describe(
        "Explicitly allow vector recovery when imagery is unavailable.",
      ),
  })
  .superRefine(({ extent: [w, s, e, n], projection, file, sha256 }, ctx) => {
    if (
      file.toLowerCase().startsWith("slots/") &&
      file !== "slots/" + sha256 + ".png"
    )
      ctx.addIssue({
        code: "custom",
        path: ["file"],
        message: "Match the exported image filename to its hash.",
      });
    if (
      w === e ||
      w - e === 360 ||
      s >= n ||
      (projection === "mercator" &&
        Math.max(Math.abs(s), Math.abs(n)) > 85.05113)
    )
      ctx.addIssue({
        code: "custom",
        path: ["extent"],
        message:
          "Use a nonempty west/south/east/north rectangle within the projection limits.",
      });
  });
const trace = z.strictObject({
  at: geoAnchor,
  dur: z.number().min(0.05).max(60).describe("Seconds to draw this segment."),
});
const journey = z.strictObject({
  kind: z
    .enum(["illustrative", "recorded"])
    .describe(
      "Treat the line as schematic unless a measured track is supplied.",
    ),
  arrows: z.boolean().optional().describe("Mark travel direction."),
  legs: z
    .array(
      trace.extend({
        hold: z
          .number()
          .min(0)
          .max(60)
          .optional()
          .describe("Minimum pause in seconds after arriving."),
      }),
    )
    .max(7)
    .describe("One timed leg between each pair of consecutive stops."),
  borders: z
    .array(
      trace.extend({
        region: regionCode.describe("Outline this atlas region."),
      }),
    )
    .max(16)
    .optional()
    .describe("Timed region outlines."),
});
export const atlasMapSchema = z
  .strictObject({
    dataset: z
      .literal("natural-earth-5.1.2", {
        error: "Use the bundled natural-earth-5.1.2 dataset.",
      })
      .describe("Pinned offline atlas edition."),
    measure: z
      .enum(["total", "density", "rate", "anomaly", "value"])
      .optional()
      .describe("Interpret the supplied values without conversion."),
    playback: z
      .strictObject({
        from: z.iso.date().describe("First supplied date, inclusive."),
        to: z.iso.date().describe("Last supplied date, inclusive."),
        at: geoAnchor,
        secondsPerDate: z
          .number()
          .min(0.2)
          .max(60)
          .describe("Seconds to hold each observation."),
      })
      .optional()
      .describe("Step through supplied dates in order, holding the last."),
    flow: trace
      .extend({
        kind: z
          .enum(["trade", "migration", "transport"])
          .describe("Subject of these illustrative routes."),
        unit: geoTableSchema.shape.unit,
        links: z
          .array(
            z.strictObject({
              from: z
                .number()
                .int()
                .min(0)
                .max(7)
                .describe("Origin stop index, starting at zero."),
              to: z
                .number()
                .int()
                .min(0)
                .max(7)
                .describe("Destination stop index, starting at zero."),
              amount: z
                .number()
                .positive()
                .max(1e12)
                .describe("Magnitude in the common unit."),
            }),
          )
          .min(1)
          .max(4)
          .describe("Directed movements between stops."),
      })
      .optional()
      .describe("Illustrative flows with common timing and scale."),
    date: z.iso
      .date()
      .optional()
      .describe("Observation date to display. Defaults to the earliest date."),
    data: geoTableSchema
      .optional()
      .describe("Frozen local observations with one unit and source."),
    journey: journey
      .optional()
      .describe("Trace a path and regional outlines on cue."),
    flight: z
      .strictObject({
        stop: z
          .number()
          .int()
          .min(0)
          .max(7)
          .describe("Zero-based destination stop."),
        at: geoAnchor,
        dur: z
          .number()
          .min(0.25)
          .max(60)
          .describe("Seconds to fly between the globe and the map."),
        returnAt: geoAnchor
          .optional()
          .describe("When to pull back to the globe."),
      })
      .optional()
      .describe("Open on a globe centered on one route stop."),
    camera: z
      .array(motion)
      .max(24)
      .optional()
      .describe("Geographic camera cues on the narration timeline."),
    labels: z
      .enum(["compact", "full"])
      .optional()
      .describe(
        "Use numbered pins and a key or show names beside points when space permits.",
      ),
    style: mapStyleSchema
      .optional()
      .describe("Map palette. Physical relief is illustrative."),
    title: z.string().trim().min(1).max(70).describe("Heading on the map."),
    projection: z
      .enum(["equirectangular", "mercator"])
      .describe("Flat map projection."),
    fit: z
      .enum(["manual", "auto", "route"])
      .optional()
      .describe(
        "Frame stops and highlights automatically, just the route, or keep the saved center and zoom.",
      ),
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
    raster: rasterSchema
      .optional()
      .describe("Rights-cleared georeferenced local image."),
    sources: z
      .array(layerSource)
      .max(5)
      .optional()
      .describe("One frozen evidence reference per supplied layer."),
    reducedMotion: z
      .boolean()
      .optional()
      .describe("Show the complete route without motion."),
  })
  .superRefine((map, ctx) => {
    if (map.playback) {
      const { from, to } = map.playback;
      if (
        map.date ||
        from >= to ||
        ![from, to].every((d) => map.data?.rows.some((r) => r.date === d))
      )
        ctx.addIssue({
          code: "custom",
          path: ["playback"],
          message:
            "Choose two increasing dates in the table and omit the single date.",
        });
    }
    if (map.flow) {
      if (map.journey)
        ctx.addIssue({
          code: "custom",
          path: ["flow"],
          message: "Choose a flow or a journey for this map.",
        });
      const seen = new Set<string>();
      map.flow.links.forEach(({ from, to }, i) => {
        const key = from + "-" + to;
        if (from === to || !map.stops[from] || !map.stops[to] || seen.has(key))
          ctx.addIssue({
            code: "custom",
            path: ["flow", "links", i],
            message: "Use two distinct stops and one amount per direction.",
          });
        seen.add(key);
      });
    }
    if (map.date && !map.data?.rows.some((r) => r.date === map.date))
      ctx.addIssue({
        code: "custom",
        path: ["date"],
        message: "Choose a date in the frozen observations.",
      });
    if (map.measure && !map.data)
      ctx.addIssue({
        code: "custom",
        path: ["measure"],
        message: "Supply a dated data table.",
      });
    if (map.measure === "density")
      map.data?.rows.forEach((row, i) => {
        if (row.value !== null && row.value < 0)
          ctx.addIssue({
            code: "custom",
            path: ["data", "rows", i, "value"],
            message:
              "Use a nonnegative density. For signed changes select anomaly.",
          });
      });
    if (map.journey) {
      const { legs, borders, kind } = map.journey;
      if (
        legs.length !== Math.max(0, map.stops.length - 1) ||
        (!legs.length && !borders?.length)
      )
        ctx.addIssue({
          code: "custom",
          path: ["journey", "legs"],
          message:
            "Give each consecutive pair of stops one leg, or add a border to trace.",
        });
      if (
        kind === "recorded" &&
        (!legs.length ||
          !map.sources?.some(
            (s) => s.kind === "measured" && s.layer === "route",
          ))
      )
        ctx.addIssue({
          code: "custom",
          path: ["journey", "kind"],
          message:
            "Supply a measured route source for recorded tracks or choose illustrative.",
        });
      if (
        borders &&
        new Set(borders.map((b) => b.region)).size !== borders.length
      )
        ctx.addIssue({
          code: "custom",
          path: ["journey", "borders"],
          message: "Trace each region once.",
        });
    }
    if (map.flight) {
      const { stop, at, dur, returnAt } = map.flight;
      if (stop >= map.stops.length)
        ctx.addIssue({
          code: "custom",
          path: ["flight", "stop"],
          message: "Select a stop on this map.",
        });
      if (
        typeof returnAt === "number" &&
        typeof at === "number" &&
        returnAt < at + dur
      )
        ctx.addIssue({
          code: "custom",
          path: ["flight", "returnAt"],
          message: "Start the return after arriving.",
        });
    }
    map.camera?.forEach((cue, i) => {
      const reject = (field: string, message: string) =>
        ctx.addIssue({ code: "custom", path: ["camera", i, field], message });
      if (
        cue.kind === "focus"
          ? cue.stop === undefined || cue.stop >= map.stops.length
          : cue.stop !== undefined
      )
        reject("stop", "Select an existing stop for focus only.");
      if ((cue.kind === "pan") !== (cue.center !== undefined))
        reject("center", "Supply a center for pan only.");
      if (
        cue.kind !== "focus" &&
        (cue.kind === "zoom") !== (cue.zoom !== undefined)
      )
        reject("zoom", "Set a scale for zoom or focus only.");
      if (cue.kind === "fit-route" && !map.stops.length)
        reject("kind", "Add a stop to fit a route.");
    });
    const layers = new Set<string>();
    map.sources?.forEach((s, i) => {
      if (layers.has(s.layer))
        ctx.addIssue({
          code: "custom",
          path: ["sources", i, "layer"],
          message: "Duplicate map layer. Choose one source per layer.",
        });
      layers.add(s.layer);
    });
    map.stops.forEach((s, i) => {
      try {
        resolveStop(s);
      } catch (err) {
        ctx.addIssue({
          code: "custom",
          path: ["stops", i, "place"],
          message: String(err instanceof Error ? err.message : err),
        });
      }
    });
  });

export type AtlasMap = z.infer<typeof atlasMapSchema>;
/** The raster must cover each subject. Beyond the image edge the vector atlas remains visible. */
export function rasterCovers(map: AtlasMap) {
  const image = map.raster;
  if (!image || image.projection !== map.projection) return false;
  const [west, south, east, north] = image.extent;
  const points = map.stops.map((s) => resolveStop(s).point);
  if (!points.length || !map.fit || map.fit === "manual")
    points.push(map.center);
  for (const cue of map.camera ?? []) if (cue.center) points.push(cue.center);
  return points.every(
    ([x, y]) =>
      y >= south &&
      y <= north &&
      (x - west + 360) % 360 <= (east < west ? east - west + 360 : east - west),
  );
}
