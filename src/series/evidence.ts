import {
  ATLAS_CREDIT,
  contentHash,
  sourceKey as id,
  type LayerSource,
  type MapCredit,
} from "./atlas-credit";
import type { History } from "./history";
import { z } from "zod";
import {
  evidenceReferenceSchema,
  researchUrlSchema,
} from "@/research/contracts";
import type { SeriesEpisode } from "./schema";

// The sources, excerpts, claims and conflicts also accept the corresponding
// fields of a frozen Research EvidencePack. Provider accounting stays private.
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
          revision: id.optional().describe("Dataset revision or edition."),
          attribution: publicText(160)
            .optional()
            .describe("Credit for display with the layer."),
          rights: publicText(240)
            .optional()
            .describe("License or rights statement covering this use."),
          sha256: contentHash.optional().describe("Digest of the source file."),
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
        map?:
          | {
              sources?: LayerSource[];
              data?: { sourceId: string; sha256: string };
            }
          | { lon: number };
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
  const mapCredits: MapCredit[] = [];
  const historyCredits: Array<{
    scene: string;
    sourceId: string;
    excerptId: string;
    title: string;
    excerpt: string;
    author?: string;
    attribution?: string;
    rights?: string;
    url?: string;
    date?: string;
    sha256?: string;
    revision?: string;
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
    for (const [j, element] of (s.compose?.elements ?? []).entries()) {
      if (
        element.map &&
        (element.recipe === "vector-map" || element.type === "geo-map")
      ) {
        mapCredits.push({ ...ATLAS_CREDIT, scene: s.slug });
        const refs =
          "sources" in element.map ? (element.map.sources ?? []) : [];
        if ("data" in element.map && element.map.data) {
          const pin = refs.find((r) => r.layer === "data");
          const { sourceId, sha256 } = element.map.data;
          if (!pin || pin.sourceId !== sourceId || pin.sha256 !== sha256)
            issues.push({
              scene: s.slug,
              path: `/scenes/${i}/compose/elements/${j}/map/data/sourceId`,
              message:
                "Link the data layer to its original source ID and file SHA-256.",
            });
        }
        for (const [k, link] of refs.entries()) {
          const source = sources.get(link.sourceId);
          const problem = (field: string, message: string) =>
            issues.push({
              scene: s.slug,
              path: `/scenes/${i}/compose/elements/${j}/map/sources/${k}/${field}`,
              message,
            });
          if (!source) {
            problem(
              "sourceId",
              "Missing map source " +
                link.sourceId +
                ". Restore the frozen source or replace its reference.",
            );
            continue;
          }
          if (
            (source.revision ?? source.publishedAt?.slice(0, 10)) !==
            link.revision
          )
            problem(
              "revision",
              "Map source revision changed. Restore or review the edition.",
            );
          if (source.sha256 !== link.sha256)
            problem(
              "sha256",
              "Map source hash changed. Restore or review the file.",
            );
          if (!source.author || !source.attribution || !source.rights)
            problem(
              "sourceId",
              "Incomplete map attribution. Supply author, attribution and rights.",
            );
          if (link.kind === "unknown")
            problem(
              "kind",
              "Unknown map coverage. Classify the layer before factual use.",
            );
          if (
            link.kind === "illustrative" &&
            ref?.kind === "evidence" &&
            ref.claims.some((key) =>
              claims
                .get(key)
                ?.references.some((r) => r.sourceId === link.sourceId),
            )
          )
            problem(
              "kind",
              "An illustrative layer cannot substantiate a factual claim.",
            );
          if (link.kind === "measured" || link.kind === "reconstructed") {
            if (
              ref?.kind !== "evidence" ||
              !ref.claims.some((key) =>
                claims
                  .get(key)
                  ?.references.some((r) => r.sourceId === link.sourceId),
              )
            )
              problem(
                "sourceId",
                "Link this factual layer to a reviewed scene claim and original excerpt.",
              );
          }
          mapCredits.push({
            ...link,
            scene: s.slug,
            title: source.title,
            author: source.author,
            rights: source.rights,
            attribution: source.attribution,
            date: source.publishedAt ?? undefined,
            url: source.url ?? undefined,
          });
        }
      }
      if (!element.history) continue;
      for (const [k, f] of element.history.frames.entries()) {
        const source = sources.get(f.sourceId),
          excerpt = source?.excerpts.find(
            (x) => x.id === f.excerptId && x.kind === "source_text",
          );
        if (!source || !excerpt) {
          issues.push({
            scene: s.slug,
            path: `/scenes/${i}/compose/elements/${j}/history/frames/${k}/${source ? "excerptId" : "sourceId"}`,
            required: true,
            message:
              "Historical frame requires an original source/excerpt: " +
              f.sourceId +
              "/" +
              f.excerptId,
          });
          continue;
        }
        historyCredits.push({
          scene: s.slug,
          sourceId: source.id,
          excerptId: excerpt.id,
          title: source.title,
          excerpt: excerpt.text,
          year: f.year,
          author: source.author,
          attribution: source.attribution,
          rights: source.rights,
          revision: source.revision,
          url: source.url ?? undefined,
          date: source.publishedAt ?? undefined,
          sha256: source.sha256,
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
    ...(mapCredits.length ? { mapCredits } : {}),
    ...(historyCredits.length ? { historyCredits } : {}),
  };
}
/** Render projects retain citations. Verbatim research stays in the local editor. */
export function publicCitations(book: ReturnType<typeof seriesBibliography>) {
  if (!book.historyCredits?.length && !book.mapCredits?.length) return book;
  function citation<T extends { excerpt: string }>({
    excerpt: _text,
    ...rest
  }: T) {
    void _text;
    return rest;
  }
  return {
    ...book,
    issues: book.issues.map((issue) =>
      issue.message.startsWith("Conflicting claim ")
        ? { ...issue, message: "Resolve the conflicting claim in the editor." }
        : issue,
    ),
    bibliography: book.bibliography.map(citation),
    ...(book.historyCredits
      ? { historyCredits: book.historyCredits.map(citation) }
      : {}),
  };
}
function shortCredit(value: string) {
  return value.length > 64 ? value.slice(0, 61) + "…" : value;
}
export function withSourceCards(episode: SeriesEpisode): SeriesEpisode {
  if (
    !episode.scenes.some(
      (s) =>
        s.evidence?.card ||
        s.compose?.elements.some(
          (el) => "map" in el && el.map && "sources" in el.map,
        ),
    )
  )
    return episode;
  return {
    ...episode,
    scenes: episode.scenes.map((s) => {
      if (!s.compose) return s;
      if (s.compose.elements.some((el) => "history" in el)) return s;
      if (
        s.compose.elements.some(
          (el) =>
            el.type === "geo-map" ||
            (el.type === "recipe" && el.recipe === "vector-map"),
        )
      ) {
        const notes = seriesBibliography({
          evidence: episode.evidence,
          scenes: [s],
        });
        const credits =
          notes.mapCredits
            ?.filter((c) => c.layer !== "basemap")
            .map((c) => c.kind + " · " + (c.attribution ?? c.title)) ?? [];
        if (!credits.length && s.evidence?.card)
          credits.push(notes.bibliography[0]?.title ?? "Source unavailable");
        if (notes.issues.length) credits.unshift("Needs review");
        if (!credits.length) return s;
        return {
          ...s,
          compose: {
            ...s.compose,
            elements: s.compose.elements.map((el) =>
              el.type === "geo-map" ||
              (el.type === "recipe" && el.recipe === "vector-map")
                ? {
                    ...el,
                    map: {
                      ...el.map,
                      citation: shortCredit(credits.join(" · ")),
                    },
                  }
                : el,
            ),
          },
        };
      }
      if (!s.evidence?.card) return s;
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
