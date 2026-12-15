import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import gallery from "../../examples/series/gallery/catalog.json";
import { SERIES_FORMATS } from "@/series/catalog";
import { SERIES_ASPECTS } from "@/series/aspect";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { featuredRecipes, type RecipeQuery } from "@/series/recipe-query";
import { episodeRevision } from "./series-episodes";
import { ProviderError } from "@/providers/voice/types";
import { z } from "zod";

const root = () => path.resolve("examples/series");
const previewIndex = z.array(
  z.object({
    id: z.string(),
    revision: z.string(),
    sha256: z.string(),
    duration: z.number(),
    scenes: z.array(
      z.object({
        start: z.number(),
        dur: z.number(),
        lines: z.array(z.number()),
      }),
    ),
  }),
);
function previewFor(id: string, revision: string) {
  try {
    const file = path.resolve("public/recipe-previews/index.json");
    if (!existsSync(path.join(path.dirname(file), id + ".mp4"))) return;
    const entry = previewIndex
      .parse(JSON.parse(readFileSync(file, "utf8")))
      .find((e) => e.id === id && e.revision === revision);
    if (entry) return { ...entry, url: "/recipe-previews/" + id + ".mp4" };
  } catch {
    return;
  }
}
const purpose = [
  "Reveal a product",
  "Solve a problem",
  "Compare before and after",
  "Tell a comedy skit",
  "Teach a maths lesson",
  "Explain geography",
];
const definitions = [
  ...featuredRecipes.map((id, i) => ({
    id,
    source: (i < 3 ? "growth/" : "storyboards/") + id + ".json",
    purpose: purpose[i]!,
    featured: true,
    format: "",
  })),
  ...gallery.flatMap((f) =>
    f.stories.map((s) => ({
      id: f.id + "-" + path.basename(s.source, ".json"),
      source: s.source,
      purpose: "",
      featured: false,
      format: f.id,
    })),
  ),
];
export function assertRecipeIds(ids: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw Error("Duplicate recipe ID " + id);
    seen.add(id);
  }
}
assertRecipeIds(definitions.map((d) => d.id));
const info = z.looseObject({
  pack: z.looseObject({ id: z.string(), version: z.literal(1) }),
  scenes: z.array(z.looseObject({ headline: z.string().optional() })),
});
function load(d: (typeof definitions)[number]) {
  if (!/^(?:[\w-]+\/)+[\w-]+\.json$/.test(d.source))
    throw Error("Check the relative recipe path.");
  const storyboard = info.parse(
    JSON.parse(readFileSync(path.join(root(), d.source), "utf8")),
  );
  const f = SERIES_FORMATS.find((f) => f.id === storyboard.pack.id);
  if (!f || (d.format && d.format !== f.id))
    throw Error("Restore the matching pack ID.");
  const { episode: ep } = compileSeries(storyboard),
    timing = draftTimeline(ep);
  const promo = ep.promo;
  const revision = episodeRevision(storyboard);
  const preview = d.featured ? previewFor(d.id, revision) : undefined;
  const beats = ep.scenes.map((s, i) => ({
    scene: s.slug,
    label: storyboard.scenes[i]?.headline ?? s.slug,
    role:
      i === 0
        ? "Opening"
        : i === ep.scenes.length - 1
          ? "Ending"
          : i === ep.scenes.length - 2
            ? "Reveal"
            : promo
              ? "Demo"
              : "Setup",
    start: preview?.scenes[i]?.start ?? timing.scenes[i]!.start,
    duration: preview?.scenes[i]?.dur ?? timing.scenes[i]!.dur,
    lines: s.lines.map((l, j) => ({
      speaker: l.who,
      text: l.text,
      at: preview?.scenes[i]?.lines[j],
    })),
  }));
  const sound = ep.scenes.some((s) => s.lines.length)
    ? "speech"
    : promo?.sound === "silent" ||
        (!ep.score.musicVolume && !ep.score.sfxVolume)
      ? "silent"
      : "score";
  const duration = preview?.duration ?? timing.total;
  const summary = {
    id: d.id,
    version: 1 as const,
    revision,
    preview: preview
      ? { url: preview.url, sha256: preview.sha256, duration: preview.duration }
      : null,
    timing: preview ? "rendered" : "estimated",
    prompt:
      "Use list_series_formats with " +
      JSON.stringify({ recipes: { id: d.id } }) +
      ". Pass items[0].storyboard unchanged to create_series_episode with dryRun true and show the beats before saving.",
    format: f.id,
    title: ep.episode.mark,
    purpose: d.purpose || f.description,
    features: f.uses,
    featured: d.featured,
    hook:
      ep.scenes[0]?.opening?.style ??
      ep.scenes[0]?.reaction?.id ??
      storyboard.scenes[0]?.headline ??
      null,
    aspects: d.featured ? [...SERIES_ASPECTS] : f.aspects,
    aspect: ep.episode.aspect ?? "16:9",
    sound,
    cast: ep.cast?.map((c) => ({ id: c.id, name: c.name })) ?? [],
    estimate: { min: Math.floor(duration), max: Math.ceil(duration) },
    beats,
    required: [
      "title",
      "pack",
      "scenes",
      ...(promo ? ["pack.promo", "pack.cast"] : []),
    ],
    optionalMedia: promo ? ["video", "image"] : (f.optionalAssets ?? []),
    fallback: promo ? "Generated demo" : "Bundled example",
    credit:
      promo?.credit ?? ep.artwork?.attribution ?? "Reel Studio bundled example",
    poster: d.featured ? null : "/api/series-formats/thumbs/gallery-" + f.id,
  };
  return { summary, storyboard };
}
export function readRecipe(id: string) {
  const d = definitions.find((d) => d.id === id);
  if (!d) throw new ProviderError("Choose an installed recipe ID.", 404);
  try {
    return load(d);
  } catch {
    throw new ProviderError(
      "Restore the bundled source and matching pack for " + id + ".",
      422,
    );
  }
}
export function recipeCatalog(q: RecipeQuery) {
  const issues: string[] = [];
  const items = definitions.flatMap((d) => {
    if (q.id && d.id !== q.id) return [];
    if (!existsSync(path.join(root(), d.source))) {
      issues.push("Restore " + d.source + " for " + d.id);
      return [];
    }
    try {
      const { summary: s, storyboard } = load(d);
      if (d.featured && !s.preview)
        issues.push("Rebuild the local preview for " + d.id);
      const reasons: string[] = [];
      const words = (q.intent ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const text = [
        s.id,
        s.title,
        s.purpose,
        s.hook,
        ...s.features,
        ...s.beats.map((b) => b.label),
      ]
        .join(" ")
        .toLowerCase();
      if (
        !words.every((w) => text.includes(w)) ||
        (q.aspect && !s.aspects.includes(q.aspect)) ||
        (q.sound && s.sound !== q.sound) ||
        (q.media && !s.optionalMedia.includes(q.media)) ||
        (q.cast && (q.cast === "yes") !== !!s.cast.length) ||
        (q.maxSeconds && s.estimate.max > q.maxSeconds)
      )
        return [];
      reasons.push(
        ...words,
        ...[q.aspect, q.sound, q.media].filter(
          (x): x is NonNullable<typeof x> => !!x,
        ),
      );
      if (q.cast) reasons.push(q.cast === "yes" ? "Has cast" : "No cast");
      if (q.maxSeconds) reasons.push("Within " + q.maxSeconds + " seconds");
      if (
        s.poster &&
        !existsSync(path.join(root(), "gallery", s.format, "frames.jpg"))
      ) {
        issues.push("Rebuild the gallery sheet for " + s.format);
        s.poster = null;
      }
      return [
        {
          ...s,
          reasons: reasons.length ? reasons : [s.purpose],
          ...(q.id ? { storyboard } : {}),
        },
      ];
    } catch {
      issues.push("Check the pack, example and scene references for " + d.id);
      return [];
    }
  });
  const offset = q.offset ?? 0;
  return {
    version: 1,
    total: items.length,
    offset,
    items: items.slice(offset, offset + (q.limit ?? 6)),
    issues,
  };
}
