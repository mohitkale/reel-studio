import { z } from "zod";
import type { Notice } from "@/lib/delivery";
import type { SeriesEpisode } from "@/series/schema";
import { contentHash } from "@/series/atlas-credit";

const text = z.string().trim().min(1);
const source = z.object({
  scene: text,
  sourceId: text,
  rights: text.optional(),
  attribution: text.optional(),
  author: text.optional(),
  revision: text.optional(),
  date: text.optional(),
  kind: text.optional(),
  layer: text.optional(),
  sha256: contentHash.optional(),
});
const bibliography = z.object({
  issues: z.array(z.unknown()),
  mapCredits: z.array(source).default([]),
  historyCredits: z.array(source).default([]),
});
const credits = z.object({
  media: z.array(
    z.object({
      scene: text,
      slot: text,
      credit: z.string(),
      license: z.string(),
      sha256: contentHash,
      fallback: z.boolean(),
    }),
  ),
  sources: z.unknown(),
});
function parse(file: Buffer | undefined): unknown {
  if (!file) return;
  try {
    return JSON.parse(file.toString("utf8"));
  } catch {
    return;
  }
}

// A human confirms the intended use. Explicit limits and missing receipts
// need a replacement or a corrected render before that decision is offered.
function restriction(rights: string | undefined, client: boolean) {
  if (
    !rights?.trim() ||
    /\b(?:unlicensed|unknown|unverified|expired|pending|tbd|no (?:reuse|permission|rights)|not licensed|do not distribute)\b/i.test(
      rights,
    )
  )
    return true;
  return (
    client &&
    /\b(?:nc|non[- ]?commercial|personal use only|no commercial use|not for commercial use)\b/i.test(
      rights,
    )
  );
}
export function geoDeliveryNotices(
  episode: SeriesEpisode,
  files: Map<string, Buffer>,
  client: boolean,
) {
  const notes: Notice[] = [];
  function block(where: string, message: string) {
    notes.push({ where, message, blocking: true });
  }
  const raw = parse(files.get("bibliography.json"));
  const book = bibliography.safeParse(raw);
  const receipt = credits.safeParse(parse(files.get("credits.json")));
  if (
    !book.success ||
    !receipt.success ||
    JSON.stringify(raw) !== JSON.stringify(receipt.data.sources)
  ) {
    block(
      "Geo sources",
      "Restore the matching bibliography and media credits from this cut.",
    );
    return notes;
  }
  const { mapCredits, historyCredits, issues } = book.data;
  if (issues.length || (!mapCredits.length && !historyCredits.length))
    block(
      "Geo sources",
      "Resolve missing or disputed source references and review a new export.",
    );
  for (const c of [...mapCredits, ...historyCredits]) {
    if (
      !c.author ||
      !c.attribution ||
      !(c.revision || c.date) ||
      c.kind === "unknown" ||
      (["basemap", "data"].includes(c.layer ?? "") && !c.sha256)
    )
      block(
        c.scene,
        "Check the source, author, attribution and edition before exporting this layer.",
      );
    if (restriction(c.rights, client))
      block(
        c.scene,
        "Confirm reuse rights for this source and intended audience, then render a new cut.",
      );
  }
  for (const c of receipt.data.media) {
    if (!c.credit.trim() || restriction(c.license, client))
      block(
        c.scene,
        "Restore the media credit and permission for this use before exporting.",
      );
  }
  for (const scene of episode.scenes) {
    for (const el of scene.compose?.elements ?? []) {
      if (
        el.type !== "geo-map" &&
        !(el.type === "recipe" && el.recipe === "vector-map")
      )
        continue;
      const { raster, data } = el.map;
      if (
        data &&
        !mapCredits.some(
          (c) =>
            c.scene === scene.slug &&
            c.layer === "data" &&
            c.sourceId === data.sourceId &&
            c.sha256 === data.sha256,
        )
      )
        block(scene.slug, "Restore the dataset and its matching file digest.");
      if (
        raster &&
        !receipt.data.media.some(
          (c) =>
            c.scene === scene.slug &&
            c.slot === "geo-raster" &&
            c.sha256 === raster.sha256 &&
            !c.fallback,
        )
      ) {
        if (raster.fallback === "vector")
          notes.push({
            where: scene.slug,
            message:
              "The exported map uses vector fallback. Check the visible basemap.",
            blocking: false,
          });
        else
          block(
            scene.slug,
            "The map image has no matching credit. Restore its verified original and render again.",
          );
      }
    }
  }
  if (episode.scenes.some((s) => s.lines.some((l) => l.text.trim()))) {
    for (const extension of ["srt", "vtt"])
      if (!files.get("captions." + extension)?.length)
        block(
          "Captions",
          "Restore this cut’s " + extension.toUpperCase() + " captions.",
        );
  }
  return notes;
}
