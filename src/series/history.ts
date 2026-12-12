import { z } from "zod";
import { coordinates, longitude, latitude } from "./geo-location";
const year = z.number().int().min(-10000).max(9999);
const id = z.string().regex(/^[a-zA-Z0-9_.:-]{1,100}$/);
const name = z.string().trim().min(1).max(50);
const frame = z.strictObject({
  year,
  at: z.number().min(0).max(0.98),
  label: name,
  status: z.enum([
    "documented",
    "approximate",
    "disputed",
    "reconstruction",
    "unavailable",
  ]),
  sourceId: id,
  excerptId: id,
});
const geographicFrame = frame.extend({
  annotation: z.string().trim().min(1).max(36).optional(),
});
const comparison = z
  .strictObject({
    mode: z.enum(["split", "expansion", "highlight"]),
    extent: z.tuple([longitude, latitude, longitude, latitude]),
    reducedMotion: z.boolean().optional(),
  })
  .optional();
const common = {
  title: name,
  style: z.enum(["vintage", "editorial"]).optional(),
};
const person = z.strictObject({
  id,
  name,
  born: year,
  died: year.optional(),
  parents: z.array(id).max(2),
});
type Point = z.infer<typeof coordinates>;

// Validate on the same unwrapped plane used for drawing. A closing copy of
// the first vertex is optional. No other vertex may be repeated.
function simpleRing(outline: Point[]) {
  // Zod also runs this refinement after a failed array length check.
  if (outline.length < 3 || outline.length > 128) return false;
  const origin = outline[0]![0];
  const points = outline.map(([x, y]): Point => [
    x + 360 * Math.round((origin - x) / 360),
    y,
  ]);
  if (points[0]!.join() === points.at(-1)!.join()) points.pop();
  const n = points.length;
  if (n < 3 || new Set(points.map((p) => p.join())).size !== n) return false;
  const turn = ([a, b]: Point, [c, d]: Point, [x, y]: Point) =>
    (c - a) * (y - b) - (d - b) * (x - a);
  for (let i = 0; i < n; i++) {
    const a = points[i]!,
      b = points[(i + 1) % n]!;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = points[j]!,
        d = points[(j + 1) % n]!;
      if (
        [0, 1].some(
          (k) =>
            Math.max(a[k]!, b[k]!) < Math.min(c[k]!, d[k]!) ||
            Math.max(c[k]!, d[k]!) < Math.min(a[k]!, b[k]!),
        )
      )
        continue;
      if (
        turn(a, b, c) * turn(a, b, d) <= 0 &&
        turn(c, d, a) * turn(c, d, b) <= 0
      )
        return false;
    }
  }
  return points.some((p) => turn(points[0]!, points[1]!, p) !== 0);
}
export const historySchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      ...common,
      kind: z.literal("territory"),
      comparison,
      frames: z
        .array(
          geographicFrame.extend({
            from: year,
            to: year,
            outline: z.array(coordinates).min(3).max(128).optional(),
          }),
        )
        .min(1)
        .max(12),
    }),
    z.strictObject({
      ...common,
      kind: z.literal("journey"),
      comparison,
      frames: z
        .array(
          geographicFrame.extend({
            point: coordinates.optional(),
            from: year.optional(),
            to: year.optional(),
          }),
        )
        .min(2)
        .max(12),
    }),
    z.strictObject({
      ...common,
      kind: z.literal("family"),
      frames: z.array(frame).min(1).max(12),
      people: z.array(person).min(1).max(10),
    }),
  ])
  .superRefine((h, ctx) => {
    function error(path: (string | number)[], message: string) {
      ctx.addIssue({ code: "custom", path, message });
    }
    for (const [i, f] of h.frames.entries()) {
      if (
        i === 0
          ? f.at !== 0
          : f.at <= h.frames[i - 1]!.at || f.year < h.frames[i - 1]!.year
      )
        error(
          ["frames", i],
          "Begin at zero and keep cues and years in chronological order.",
        );
    }
    if (h.kind !== "family" && h.comparison) {
      const {
        mode,
        extent: [west, south, east, north],
      } = h.comparison;
      const width = east >= west ? east - west : east + 360 - west;
      if (width <= 0 || north <= south)
        error(
          ["comparison", "extent"],
          "Provide a nonempty west, south, east and north extent.",
        );
      if (h.frames.length < 2 || h.frames[0]!.year === h.frames.at(-1)!.year)
        error(["comparison"], "Choose two or more distinct years.");
      if (
        mode === "highlight" &&
        !h.frames.some(
          (f, i) => i > 0 && f.status !== "unavailable" && f.annotation,
        )
      )
        error(
          ["frames"],
          "Annotate the change on a later supplied observation.",
        );
      for (const [i, f] of h.frames.entries()) {
        const points =
          "outline" in f ? f.outline : "point" in f && f.point ? [f.point] : [];
        if (
          points?.some(
            ([lon, lat]) =>
              lat < south ||
              lat > north ||
              (west <= east
                ? lon < west || lon > east
                : lon < west && lon > east),
          )
        )
          error(
            ["frames", i, h.kind === "journey" ? "point" : "outline"],
            "Location outside shared coverage. Enlarge the comparison extent for every date.",
          );
      }
    }
    if (h.kind === "journey") {
      for (const [i, f] of h.frames.entries()) {
        if (f.status === "unavailable" ? !!f.point : !f.point)
          error(
            ["frames", i, "point"],
            "Supply a route point or mark this observation unavailable and omit the point.",
          );
        if (
          (f.from !== undefined || f.to !== undefined) &&
          (f.from === undefined ||
            f.to === undefined ||
            f.from > f.year ||
            f.to < f.year)
        )
          error(
            ["frames", i, "from"],
            "Give both validity years and include the displayed year.",
          );
      }
    }
    if (h.kind === "territory")
      for (const [i, f] of h.frames.entries()) {
        if (f.from > f.to || f.year < f.from || f.year > f.to)
          error(
            ["frames", i],
            "The displayed year must fall within the layer validity interval.",
          );
        if (f.status === "unavailable" ? !!f.outline : !f.outline)
          error(
            ["frames", i, "outline"],
            "Supply a dated outline or mark this layer unavailable and omit geometry.",
          );
        if (f.outline && !simpleRing(f.outline))
          error(
            ["frames", i, "outline"],
            "Draw a simple outline with at least three distinct vertices, no crossings and nonzero area.",
          );
      }
    if (h.kind === "family") {
      const people = new Map(h.people.map((p) => [p.id, p]));
      if (people.size !== h.people.length)
        error(["people"], "Use unique person IDs.");
      for (const [i, p] of h.people.entries()) {
        if (p.died !== undefined && p.died < p.born)
          error(["people", i], "Death precedes birth.");
        if (new Set(p.parents).size !== p.parents.length)
          error(["people", i, "parents"], "Repeated parent.");
        for (const key of p.parents) {
          const parent = people.get(key);
          if (!parent || parent.born >= p.born)
            error(
              ["people", i, "parents"],
              "Every parent must exist and be born before their child.",
            );
        }
      }
      const done = new Set<string>(),
        visiting = new Set<string>();
      function visit(key: string): boolean {
        if (visiting.has(key)) return true;
        if (done.has(key)) return false;
        visiting.add(key);
        const cycle = people.get(key)?.parents.some(visit) ?? false;
        visiting.delete(key);
        done.add(key);
        return cycle;
      }
      if (h.people.some((p) => visit(p.id)))
        error(["people"], "Relationship cycle in the family tree.");
    }
  });
export type History = z.infer<typeof historySchema>;
