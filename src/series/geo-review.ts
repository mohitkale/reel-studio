import { z } from "zod";
import { ATLAS_CREDIT, layerSource } from "./atlas-credit";
import {
  sceneEvidenceSchema,
  seriesBibliography,
  seriesEvidenceSchema,
} from "./evidence";
import { historySchema } from "./history";

type Check = {
  scene: string;
  path: string;
  description: string;
  level: "note" | "warning" | "blocker";
};

// Project only the editor fields required for source review. A missing
// reference is precisely what the editor must let the creator repair.
const element = z.object({
  type: z.string(),
  recipe: z.string().optional(),
  history: historySchema.optional(),
  map: z
    .object({
      dataset: z.string(),
      sources: z.array(layerSource).optional(),
      data: z
        .object({
          sourceId: z.string(),
          sha256: z.string(),
          unit: z.string(),
          rows: z.array(
            z.object({ date: z.string(), value: z.number().nullable() }),
          ),
        })
        .optional(),
      flow: z.object({ unit: z.string(), kind: z.string() }).optional(),
      journey: z.object({ kind: z.string() }).optional(),
      raster: z.object({ credit: z.string(), rights: z.string() }).optional(),
    })
    .optional(),
});
const draftFields = z.object({
  evidence: seriesEvidenceSchema.optional(),
  scenes: z.array(
    z.object({
      slug: z.string(),
      evidence: sceneEvidenceSchema.optional(),
      compose: z
        .object({
          elements: z.array(
            z.preprocess((el) => {
              const tag = z
                .object({ type: z.string(), recipe: z.string().optional() })
                .safeParse(el);
              if (
                !tag.success ||
                ![
                  "vector-map",
                  "geo-map",
                  "dated-history",
                  "historical-panel",
                ].includes(tag.data.recipe ?? tag.data.type)
              )
                return { type: "other" };
              return el;
            }, element),
          ),
        })
        .optional(),
    }),
  ),
});
export function geoReview(draft: unknown): Check[] {
  const parsed = draftFields.safeParse(draft);
  if (!parsed.success) {
    if (
      !JSON.stringify(draft ?? {}).match(
        /"(vector-map|geo-map|dated-history|historical-panel)"/,
      )
    )
      return [];
    return parsed.error.issues.map((issue) => ({
      scene: "Evidence",
      path: "/" + issue.path.join("/"),
      description: issue.message,
      level: "blocker",
    }));
  }
  const episode = parsed.data;
  const notes: Check[] = [];
  const scenes = new Set<string>();
  const sources = episode.evidence?.sources ?? [];
  for (const [i, s] of episode.scenes.entries()) {
    const scene = s.slug;
    const add = (
      path: string,
      description: string,
      level: Check["level"] = "note",
    ) => notes.push({ scene, path, description, level });
    const used = new Set<string>();
    for (const [j, el] of (s.compose?.elements ?? []).entries()) {
      const prefix = `/scenes/${i}/compose/elements/${j}`;
      const map = el.map;
      if (map) {
        scenes.add(scene);
        const path = prefix + "/map";
        add(path, ATLAS_CREDIT.attribution + " · " + ATLAS_CREDIT.rights);
        map.sources?.forEach((ref, k) => {
          used.add(ref.sourceId);
          add(
            path + "/sources/" + k,
            [ref.layer, ref.kind, ref.sourceId, ref.revision].join(" · "),
          );
        });
        if (map.flow)
          add(
            path + "/flow",
            "Illustrative " + map.flow.kind + " · " + map.flow.unit,
          );
        if (map.journey) add(path + "/journey", map.journey.kind + " route");
        if (map.raster)
          add(path + "/raster", map.raster.credit + " · " + map.raster.rights);
        if (map.data) {
          const dates = map.data.rows.map((r) => r.date).sort();
          const gaps = map.data.rows.filter((r) => r.value === null).length;
          add(
            path + "/data",
            [
              dates[0] + " → " + dates.at(-1),
              map.data.unit,
              map.data.sourceId,
              gaps + " missing",
            ].join(" · "),
          );
        }
      }
      if (el.history && el.history.kind !== "family") {
        scenes.add(scene);
        el.history.frames.forEach((frame, k) => {
          used.add(frame.sourceId);
          const interval =
            frame.from === undefined
              ? ""
              : " (" + frame.from + "–" + frame.to + ")";
          add(
            prefix + "/history/frames/" + k,
            [
              frame.year + interval,
              frame.status,
              frame.sourceId + " / " + frame.excerptId,
            ].join(" · "),
            frame.status === "documented" ? "note" : "warning",
          );
        });
      }
    }
    for (const id of used) {
      const k = sources.findIndex((source) => source.id === id);
      const source = sources[k];
      if (!source) continue;
      const path = "/evidence/sources/" + k;
      add(
        path,
        [
          source.title,
          source.author,
          source.publishedAt,
          source.attribution,
          source.rights,
        ]
          .filter(Boolean)
          .join(" · "),
      );
      if (!source.rights)
        add(
          path + "/rights",
          "Confirm source rights before sharing.",
          "warning",
        );
    }
  }
  if (scenes.size) {
    for (const issue of seriesBibliography(episode).issues) {
      if (scenes.has(issue.scene))
        notes.push({
          scene: issue.scene,
          path: issue.path,
          description: issue.message,
          level:
            issue.required || episode.evidence?.strict ? "blocker" : "warning",
        });
    }
  }
  return notes;
}
