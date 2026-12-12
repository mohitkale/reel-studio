import { z } from "zod";
import { SERIES_ASPECTS } from "./aspect";
import { SERIES_FORMATS, type SeriesFormat } from "./catalog";
import { seriesFormsFor } from "./forms";
import { matchedTopicFormat, isGeoTopic } from "./start";

export const discoverySchema = z.strictObject({
  format: z.string().min(1).max(40).optional(),
  topic: z.string().max(500).optional(),
  aspect: z.enum(SERIES_ASPECTS).optional(),
  assets: z
    .array(z.enum(["cast", "image", "video", "table"]))
    .max(4)
    .optional(),
  schema: z.boolean().optional(),
  offset: z.number().int().min(0).max(10000).optional(),
  limit: z.number().int().min(1).max(20).optional(),
  sampleOnly: z.boolean().optional(),
});
export type DiscoveryQuery = z.infer<typeof discoverySchema>;
export function discoverFormats<T extends Omit<SeriesFormat, "examples">>(
  entries: readonly T[],
  query: DiscoveryQuery,
) {
  if (query.format && !entries.some((f) => f.id === query.format))
    throw new Error(
      "Unknown pack. Available: " + entries.map((f) => f.id).join(", "),
    );
  const suggested = query.topic ? matchedTopicFormat(query.topic) : undefined;
  const words =
    query.topic
      ?.toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((s) => s.length > 2) ?? [];
  const matches = entries
    .filter((f) => !query.format || f.id === query.format)
    .map((f) => {
      const reasons: string[] = [];
      const conflicts: string[] = [];
      const text = (
        f.id +
        " " +
        f.name +
        " " +
        f.description +
        " " +
        f.uses.join(" ")
      ).toLowerCase();
      const assets = (query.assets ?? []).filter((a) =>
        f.optionalAssets?.includes(a),
      );
      if (query.aspect && !f.aspects.includes(query.aspect))
        conflicts.push(f.name + " supports " + f.aspects.join(", ") + ".");
      if (f.id === suggested)
        reasons.push(
          query.topic && isGeoTopic(query.topic)
            ? "Geo Stories · start with a place or coordinates and preview an offline map."
            : "Matches the topic rule for " + f.name + ".",
        );
      const terms = [...new Set(words.filter((w) => text.includes(w)))];
      if (terms.length)
        reasons.push("Catalog matches " + terms.join(", ") + ".");
      if (assets.length) reasons.push("Uses your " + assets.join(", ") + ".");
      if (query.aspect && !conflicts.length)
        reasons.push("Supports " + query.aspect + ".");
      if (query.format) reasons.unshift("Explicitly selected.");
      return {
        format: f,
        reasons,
        conflicts,
        score: (suggested === f.id ? 10 : 0) + terms.length + assets.length * 4,
      };
    });
  return matches
    .filter(
      (m) =>
        query.format ||
        (!m.conflicts.length &&
          (!query.assets?.length ||
            m.format.optionalAssets?.some((a) => query.assets!.includes(a)))),
    )
    .sort((a, b) => b.score - a.score);
}
export function packCapabilities(f: SeriesFormat) {
  const forms = seriesFormsFor(f.id);
  return {
    version: f.compiler?.version ?? 1,
    authoring: [
      ...(f.compiler ? ["storyboard"] : []),
      ...(forms.length ? ["form"] : []),
      ...(f.fields.length ? ["outline"] : []),
      "example",
    ],
    requiredFields: f.compiler
      ? [
          "title",
          "pack",
          "scenes",
          ...(f.compiler.kind === "dialogue"
            ? ["scenes[].staging.speaker"]
            : []),
        ]
      : forms.length
        ? forms.map((form) => ({
            form: form.id,
            columns: form.columns.filter((c) => c.required).map((c) => c.key),
          }))
        : f.fields.filter((field) => field.required).map((field) => field.key),
    optionalAssets: f.optionalAssets ?? [],
    features: f.uses,
  };
}
export function availableFormats() {
  return SERIES_FORMATS.map((f) => f.id).join(", ");
}
