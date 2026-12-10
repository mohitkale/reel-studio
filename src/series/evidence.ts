import type { History } from "./history";
import { z } from "zod";
import {
  evidenceReferenceSchema,
  researchUrlSchema,
} from "@/research/contracts";
import type { SeriesEpisode } from "./schema";

// The sources, excerpts, claims and conflicts also accept the corresponding
// fields of a frozen Research EvidencePack. Provider accounting stays private.
const id = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9_.:-]{0,159}$/i)
  .describe("Stable public evidence identifier.");
const publicText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine(
      (text) =>
        !/(?:file:\/\/|(?:^|\s)(?:\/(?:Users|home|private|tmp|Volumes)\/|[a-z]:[\\/]|\\\\))/i.test(
          text,
        ),
      "Use a public label or excerpt without a local file path.",
    );
export const seriesEvidenceSchema = z
  .object({
    version: z.literal(1).describe("Frozen source format version."),
    strict: z
      .boolean()
      .optional()
      .describe(
        "Require a resolved, creator-reviewed source for each evidence beat.",
      ),
    reviewedClaims: z
      .array(id)
      .max(100)
      .default([])
      .describe("Claim IDs explicitly checked by the creator."),
    sources: z
      .array(
        z.object({
          id,
          title: publicText(500).describe("Public source title."),
          author: publicText(160).optional().describe("Public author credit."),
          publishedAt: z
            .union([z.iso.date(), z.iso.datetime()])
            .nullable()
            .optional()
            .describe("Publication date when available."),
          url: researchUrlSchema
            .nullable()
            .optional()
            .describe("Optional public source URL."),
          excerpts: z
            .array(
              z.object({
                id,
                text: publicText(8000).describe(
                  "Supplied statement in its original wording.",
                ),
                kind: z
                  .enum(["source_text", "provider_segment"])
                  .default("source_text")
                  .describe(
                    "Verbatim source text or generated provider segment.",
                  ),
              }),
            )
            .max(100)
            .describe("Frozen excerpts in this source."),
        }),
      )
      .max(100)
      .describe("Supplied sources."),
    claims: z
      .array(
        z.object({
          id,
          text: publicText(8000).describe(
            "Supplied statement in its original wording.",
          ),
          references: z
            .array(
              evidenceReferenceSchema.extend({ sourceId: id, excerptId: id }),
            )
            .max(100)
            .describe("Source and excerpt IDs supporting the statement."),
        }),
      )
      .max(100)
      .describe("Claims available to scenes."),
    conflicts: z
      .array(
        z.object({
          id,
          description: publicText(8000).describe(
            "Reason these claims disagree.",
          ),
          claimIds: z
            .array(id)
            .min(2)
            .max(100)
            .describe("IDs of conflicting claims."),
        }),
      )
      .max(100)
      .default([])
      .describe("Unresolved conflicts recorded by the creator."),
  })
  .superRefine((e, ctx) => {
    for (const [kind, rows] of [
      ["sources", e.sources],
      ["claims", e.claims],
      ["conflicts", e.conflicts],
    ] as const) {
      const ids = new Set<string>();
      for (const [i, row] of rows.entries()) {
        if (ids.has(row.id))
          ctx.addIssue({
            code: "custom",
            path: [kind, i, "id"],
            message: "Repeated evidence ID.",
          });
        ids.add(row.id);
      }
    }
    for (const [i, s] of e.sources.entries())
      if (new Set(s.excerpts.map((x) => x.id)).size !== s.excerpts.length)
        ctx.addIssue({
          code: "custom",
          path: ["sources", i, "excerpts"],
          message: "Excerpt IDs must be unique within a source.",
        });
  });
export const sceneEvidenceSchema = z.strictObject({
  kind: z
    .enum(["evidence", "illustration", "opinion", "dramatization"])
    .describe("How viewers should interpret this scene."),
  claims: z
    .array(id)
    .max(12)
    .default([])
    .describe("Stable IDs in the episode's frozen evidence."),
  card: z
    .boolean()
    .optional()
    .describe(
      "Show the first referenced source excerpt as this scene's visual.",
    ),
});
type Input = {
  evidence?: z.infer<typeof seriesEvidenceSchema>;
  scenes: Array<{
    slug: string;
    compose?: {
      elements: Array<{
        type: string;
        recipe?: string;
        treatment?: string;
        history?: History;
        excerpt?: string;
      }>;
    };
    evidence?: z.infer<typeof sceneEvidenceSchema>;
  }>;
};
export function seriesBibliography(episode: Input) {
  const e = episode.evidence;
  const bibliography: Array<{
    sourceId: string;
    excerptId: string;
    title: string;
    author: string | null;
    date: string | null;
    url: string | null;
    excerpt: string;
    kind: "source_text" | "provider_segment";
    scenes: string[];
  }> = [];
  const historyCredits: Array<{
    scene: string;
    sourceId: string;
    excerptId: string;
    title: string;
    excerpt: string;
    year: number;
    status: string;
    from?: number;
    to?: number;
  }> = [];
  const issues: Array<{
    scene: string;
    path: string;
    message: string;
    required?: boolean;
  }> = [];
  const entries = new Map<string, (typeof bibliography)[number]>();
  const sources = new Map(e?.sources.map((s) => [s.id, s])),
    claims = new Map(e?.claims.map((c) => [c.id, c]));
  for (const [i, s] of episode.scenes.entries()) {
    const ref = s.evidence;
    const issue = (message: string, required = false) =>
      issues.push({
        scene: s.slug,
        path: "/scenes/" + i + "/evidence",
        message,
        ...(required ? { required: true } : {}),
      });
    for (const element of s.compose?.elements ?? []) {
      if (!element.history) continue;
      for (const f of element.history.frames) {
        const source = sources.get(f.sourceId),
          excerpt = source?.excerpts.find(
            (x) => x.id === f.excerptId && x.kind === "source_text",
          );
        if (!source || !excerpt) {
          issue(
            "Historical frame requires an original source/excerpt: " +
              f.sourceId +
              "/" +
              f.excerptId,
            true,
          );
          continue;
        }
        historyCredits.push({
          scene: s.slug,
          sourceId: source.id,
          excerptId: excerpt.id,
          title: source.title,
          excerpt: excerpt.text,
          year: f.year,
          status: f.status,
          ...("from" in f && "to" in f
            ? { from: Number(f.from), to: Number(f.to) }
            : {}),
        });
      }
    }
    if (!ref) {
      if (e?.strict)
        issue(
          "Classify this scene as evidence or illustration, opinion or dramatization.",
        );
      continue;
    }
    if (ref.kind !== "evidence") {
      if (ref.claims.length || ref.card)
        issue("Only evidence scenes can present claims as sources.");
      continue;
    }
    if (!ref.claims.length) issue("Supply at least one claim ID.");
    const originals = new Set<string>();
    for (const key of ref.claims) {
      const c = claims.get(key);
      if (!c) {
        issue("Missing claim " + key + ".");
        continue;
      }
      if (!e?.reviewedClaims.includes(key))
        issue(
          "Unverified claim " +
            key +
            ". Review its source and record the decision.",
        );
      for (const conflict of e?.conflicts ?? [])
        if (conflict.claimIds.includes(key))
          issue("Conflicting claim " + key + ": " + conflict.description);
      if (!c.references.length)
        issue("Missing source reference for " + key + ".");
      for (const r of c.references) {
        const source = sources.get(r.sourceId),
          excerpt = source?.excerpts.find((x) => x.id === r.excerptId);
        if (!source || !excerpt) {
          issue("Missing source/excerpt for " + key + ".");
          continue;
        }
        if (excerpt.kind !== "source_text")
          issue(
            "Unverified provider segment for " +
              key +
              ". Supply an original source excerpt.",
          );
        if (excerpt.kind === "source_text") originals.add(excerpt.text);
        const refKey = JSON.stringify([source.id, excerpt.id]);
        const hit = entries.get(refKey);
        if (hit) {
          if (!hit.scenes.includes(s.slug)) hit.scenes.push(s.slug);
        } else {
          const entry = {
            sourceId: source.id,
            excerptId: excerpt.id,
            title: source.title,
            author: source.author ?? null,
            date: source.publishedAt ?? null,
            url: source.url ?? null,
            excerpt: excerpt.text,
            kind: excerpt.kind,
            scenes: [s.slug],
          };
          entries.set(refKey, entry);
          bibliography.push(entry);
        }
      }
    }
    for (const el of s.compose?.elements ?? []) {
      if (
        el.excerpt &&
        ["quote-highlight", "document-markup"].includes(
          el.recipe ?? el.treatment ?? "",
        ) &&
        ![...originals].some((original) => original.includes(el.excerpt!))
      )
        issue(
          "The displayed passage must occur verbatim in a referenced original source.",
        );
    }
  }
  return {
    bibliography,
    issues,
    ...(historyCredits.length ? { historyCredits } : {}),
  };
}
export function withSourceCards(episode: SeriesEpisode): SeriesEpisode {
  if (!episode.scenes.some((s) => s.evidence?.card)) return episode;
  return {
    ...episode,
    scenes: episode.scenes.map((s) => {
      if (!s.evidence?.card || !s.compose) return s;
      const { bibliography, issues } = seriesBibliography({
        evidence: episode.evidence,
        scenes: [s],
      });
      const source = bibliography[0];
      const visual =
        source?.kind === "source_text"
          ? {
              type: "recipe" as const,
              recipe: "source-card" as const,
              text: source.excerpt.slice(0, 140),
              by: [source.author, source.date?.slice(0, 10)]
                .filter(Boolean)
                .join(" · ")
                .slice(0, 100),
              title: (issues.length ? "Needs review · " : "") + source.title,
            }
          : undefined;
      return {
        ...s,
        compose: {
          ...s.compose,
          elements: visual
            ? [{ ...visual, title: visual.title.slice(0, 140) }]
            : [
                {
                  type: "recipe",
                  recipe: "title-card",
                  title: "Source unavailable",
                },
              ],
        },
      };
    }),
  };
}
