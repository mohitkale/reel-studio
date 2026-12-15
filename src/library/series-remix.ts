import { entryRef, installedStarter, communityPin } from "./community-catalog";
import { z } from "zod";
import { ProviderError } from "@/providers/voice/types";
import { compileRequestSchema } from "@/series/compile-request";
import { readRecipe } from "./series-recipes";
import { runSeriesCompile } from "./series-compile";
import {
  createSeriesEpisode,
  episodeRevision,
  getSeriesEpisode,
} from "./series-episodes";
export const digest = compileRequestSchema.shape.revision.unwrap();
export const project = compileRequestSchema.shape.id.unwrap();
export const remixRequest = z.strictObject({
  action: z.literal("remix"),
  from: z.union([project, entryRef, z.string().regex(/^[a-z0-9-]{1,100}$/)]),
  revision: digest.optional(),
  storyboard: compileRequestSchema.shape.storyboard.optional(),
  reviewedEvidence: z.boolean().optional(),
  accept: digest.optional(),
  requestKey: compileRequestSchema.shape.requestKey,
});
const editable = z.looseObject({
  title: z.string(),
  seed: z.union([z.number(), z.string()]).optional(),
  pack: z.looseObject({ id: z.string(), version: z.literal(1) }),
  scenes: z.array(
    z.looseObject({
      staging: z
        .looseObject({
          key: z.string().optional(),
          locked: z.boolean().optional(),
        })
        .optional(),
    }),
  ),
});
export function changed(a: unknown, b: unknown, path = ""): string[] {
  if (episodeRevision(a ?? null) === episodeRevision(b ?? null)) return [];
  if (a && b && typeof a === "object" && typeof b === "object") {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) =>
      changed(Reflect.get(a, k), Reflect.get(b, k), path + "/" + k),
    );
  }
  return [path];
}
export async function remix(input: z.infer<typeof remixRequest>) {
  const id = input.from.startsWith("ep_") ? input.from : undefined;
  const saved = id ? await getSeriesEpisode(id) : undefined;
  const original = saved
    ? z
        .object({
          authoring: z.object({
            community: communityPin.optional(),
            source: editable,
            lockedScenes: z.array(z.string()),
          }),
        })
        .parse(saved.json).authoring
    : undefined;
  const starter = input.from.includes("#")
    ? installedStarter(input.from)
    : undefined;
  const community = starter?.pin ?? original?.community;
  const base =
    original?.source ??
    editable.parse(starter?.source ?? readRecipe(input.from).storyboard);
  const revision = episodeRevision(
    saved?.json ?? (starter ? [starter.pin, base] : base),
  );
  if (
    (input.storyboard || input.requestKey || input.revision) &&
    input.revision !== revision
  )
    throw new ProviderError("Source changed. Reload and compare again.", 409);
  const board = editable.parse(input.storyboard ?? base);
  board.seed ??= base.seed ?? base.title.slice(0, 40);
  if (board.pack.id !== base.pack.id)
    throw new ProviderError(
      "Keep pack.id or start from a different recipe.",
      400,
    );
  const preview = await runSeriesCompile({
    id,
    storyboard: board,
    dryRun: true,
  });
  const expanded = z
    .looseObject({
      authoring: z.looseObject({
        source: editable,
        lockedScenes: z.array(z.string()),
      }),
    })
    .parse(preview.episode);
  const storyboard = expanded.authoring.source;
  const diff = changed(base, storyboard);
  const required: string[] = [];
  for (const [index, s] of base.scenes.entries()) {
    const key =
      s.staging?.key ?? s.slug ?? "s" + String(index + 1).padStart(2, "0");
    if (
      typeof key === "string" &&
      (original?.lockedScenes.includes(key) || s.staging?.locked) &&
      (!expanded.authoring.lockedScenes.includes(key) ||
        changed(s, storyboard.scenes[index]).length)
    )
      required.push(
        "Restore locked scene " + key + " at position " + (index + 1),
      );
  }
  if (!board.title.trim() || board.title === base.title)
    required.push("Give the new episode a distinct topic or title.");
  if (
    !input.reviewedEvidence &&
    (base.pack.evidence ||
      base.scenes.some(
        (s) => s.staging?.map || s.staging?.experiment || s.staging?.claim,
      ) ||
      /geo|math|lesson|case|history|data|science/.test(base.pack.id)) &&
    diff.length
  )
    required.push(
      "Review evidence, dates and sources against the new script before carrying them over.",
    );
  const provenance = {
    version: 1,
    from: input.from,
    revision,
    seed: board.seed,
    pack: board.pack.id,
    packVersion: 1,
  };
  const episode = {
    ...expanded,
    authoring: {
      ...expanded.authoring,
      ...(community ? { community } : {}),
      remix: provenance,
    },
  };
  const accept = episodeRevision(episode);
  const report = {
    revision,
    storyboard,
    required,
    diff,
    warnings: preview.warnings,
    provenance,
    community,
    accept,
  };
  if (!input.requestKey) return report;
  if (input.accept !== accept || required.length)
    throw new ProviderError(
      required.join(" ") || "Preview the current changes before saving.",
      409,
    );
  const copy = await createSeriesEpisode({
    episode,
    requestKey: input.requestKey,
    copyMediaFrom: id,
  });
  return { ...report, id: copy.id, savedRevision: episodeRevision(copy.json) };
}
