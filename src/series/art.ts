import { z } from "zod";
import { SERIES_ASPECTS } from "./aspect";
export const artRole = z.enum(["background", "prop", "treatment"]);
export const artQuerySchema = z.strictObject({
  term: z.string().trim().max(100).optional(),
  role: artRole.optional(),
  style: z.string().max(50).optional(),
  license: z.string().max(50).optional(),
  aspect: z.enum(SERIES_ASPECTS).optional(),
});
export type ArtQuery = z.infer<typeof artQuerySchema>;
const id = z.string().regex(/^[a-z][a-z0-9-]{0,79}$/);
export const artItemSchema = z.strictObject({
  id,
  name: z.string().trim().min(1).max(100),
  role: artRole,
  style: z.string().trim().min(1).max(50),
  tags: z.array(z.string().min(1).max(60)).max(30),
  aspects: z.array(z.enum(SERIES_ASPECTS)).min(1),
  file: z.string().regex(/^[a-z][a-z0-9-]*\.png$/),
  preview: z.string().regex(/^\/series-art\/[a-z][a-z0-9-]*\.png$/),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  source: z.string().min(1).max(300),
  license: z.string().trim().min(1).max(50),
  attribution: z.string().trim().min(1).max(240),
  version: z.literal(1),
});
export const artManifestSchema = z
  .strictObject({
    version: z.literal(1),
    assets: z.array(artItemSchema).min(1).max(3000),
  })
  .superRefine((m, ctx) => {
    const ids = new Set();
    for (const [i, a] of m.assets.entries()) {
      if (ids.has(a.id))
        ctx.addIssue({
          code: "custom",
          path: ["assets", i, "id"],
          message: "Duplicate asset id.",
        });
      ids.add(a.id);
      if (a.preview !== "/series-art/" + a.file)
        ctx.addIssue({
          code: "custom",
          path: ["assets", i, "preview"],
          message: "Preview must reference the packaged art.",
        });
    }
  });
export type ArtItem = z.infer<typeof artItemSchema>;
export function searchArt(items: ArtItem[], q: ArtQuery) {
  const terms = (q.term ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return items
    .filter(
      (a) =>
        (!q.role || a.role === q.role) &&
        (!q.style || a.style === q.style) &&
        (!q.license || a.license === q.license) &&
        (!q.aspect || a.aspects.includes(q.aspect)),
    )
    .map((a) => {
      const name = a.name.toLowerCase(),
        words = [name, a.id, ...a.tags, a.style].join(" ").toLowerCase();
      const score = terms.reduce(
        (s, t) =>
          s +
          (t === name ? 5 : a.tags.includes(t) ? 3 : words.includes(t) ? 1 : 0),
        0,
      );
      return { a, score };
    })
    .filter((r) => !terms.length || r.score > 0)
    .sort((a, b) => b.score - a.score || (a.a.id < b.a.id ? -1 : 1))
    .map((r) => r.a);
}
export function artCoverage(items: ArtItem[]) {
  const count = (role: z.infer<typeof artRole>) =>
    new Set(items.filter((i) => i.role === role).map((a) => a.sha256)).size;
  const counts = Object.fromEntries(artRole.options.map((r) => [r, count(r)]));
  return {
    unique: new Set(items.map((i) => i.sha256)).size,
    counts,
    styles: [...new Set(items.map((i) => i.style))].sort(),
    missing: artRole.options.filter((r) => !counts[r]),
  };
}
