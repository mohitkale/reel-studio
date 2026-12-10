import { z } from "zod";
import { coordinates } from "./atlas";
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
export const historySchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      ...common,
      kind: z.literal("territory"),
      frames: z
        .array(
          frame.extend({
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
      frames: z
        .array(frame.extend({ point: coordinates }))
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
        if (f.outline && new Set(f.outline.map((p) => p.join(","))).size < 3)
          error(
            ["frames", i, "outline"],
            "Supply at least three distinct vertices.",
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
