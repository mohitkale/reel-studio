import { z } from "zod";
import { ProviderError } from "@/providers/voice/types";
import { reactionSchema } from "@/series/reaction";
import { openingSchema } from "@/series/opening";
import { artPackSchema } from "@/series/art-pack";
import { compileSeries } from "@/series/compile";
import { seriesMediaFiles } from "@/series/project";
import { validateArtPack } from "./series-art-pack";
import {
  episodeRevision as hash,
  rejectEpisodeCredentials,
} from "./series-episodes";

const slug = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
export const packageId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,39}\/[a-z][a-z0-9-]{0,39}$/);
const version = z
  .string()
  .regex(/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/);
const sha = z.string().regex(/^[a-f0-9]{64}$/);
const text = z.string().trim().min(1).max(160);
export const packPin = z.strictObject({ id: packageId, version, sha256: sha });
const entry = {
  id: slug,
  sha256: sha,
  credit: text,
  share: z.boolean(),
  preview: slug.optional(),
};
export const packEntry = z.discriminatedUnion("kind", [
  z.strictObject({
    ...entry,
    kind: z.literal("reaction"),
    data: reactionSchema,
  }),
  z.strictObject({
    ...entry,
    kind: z.literal("opening"),
    data: openingSchema.omit({ sourceRevision: true }),
  }),
  z.strictObject({
    ...entry,
    kind: z.literal("starter"),
    data: z.record(z.string(), z.unknown()),
  }),
  z.strictObject({ ...entry, kind: z.literal("art"), data: artPackSchema }),
]);
export const packSchema = z.strictObject({
  schema: z.literal(1),
  engine: z.literal("series-v1"),
  id: packageId,
  version,
  author: text,
  license: artPackSchema.shape.license,
  attribution: text,
  limits: z.strictObject({
    entries: z.number().int().min(1).max(24),
    bytes: z.number().int().min(1).max(512000),
  }),
  requires: z.array(packPin).max(12),
  entries: z.array(packEntry).min(1).max(24),
});
export type Pack = z.infer<typeof packSchema>;
export type Pin = z.infer<typeof packPin>;
export const packFile = z.strictObject({
  version: z.literal(1),
  packs: z.array(packSchema).min(1).max(12),
});
export type PackFile = z.infer<typeof packFile>;
export const pin = (p: Pack) => ({
  id: p.id,
  version: p.version,
  sha256: hash(p),
});
export const ref = (p: { id: string; version: string }) =>
  p.id + "@" + p.version;
export function invalid(path: string, message: string): never {
  throw new ProviderError(path + " " + message, 400);
}
function clean(data: unknown, at: string, depth = 0) {
  if (depth > 38) invalid(at, "Too many nested fields.");
  if (
    typeof data === "string" &&
    /(?:[a-z]+:\/\/|(?:javascript|file|data|blob):|<\/?[a-z!]|\\|(?:^|\s)\/|\.\.\/|\.(?:html?|js|exe|sh|svg|bat|cmd|zip|mp4|wav|webm|mp3|jpe?g|png)\b|\b(?:sk-|ghp_)[\w-]{12,})/i.test(
      data,
    )
  )
    invalid(at, "Only plain local content and bundled references are allowed.");
  if (data && typeof data === "object")
    for (const [k, v] of Object.entries(data)) {
      if (
        /^(?:__proto__|constructor|prototype|analytics|results|metrics|accountDeltas|private.*|client.*|notes?|password|secret|token|apiKey|credentials|src|file|path|url|script|html|layers|mediaSlot|recording|symlink|command|executable)$/i.test(
          k,
        )
      )
        invalid(at + "/" + k, "Remove private or active content.");
      clean(v, at + "/" + k, depth + 1);
    }
}
export function inspectFile(raw: unknown, installed: Pack[] = []) {
  clean(raw, "");
  rejectEpisodeCredentials(raw);
  const parsed = packFile.safeParse(raw);
  if (!parsed.success)
    invalid(
      "/" + parsed.error.issues[0]!.path.join("/"),
      parsed.error.issues[0]!.message,
    );
  const file = parsed.data;
  const bytes = Buffer.byteLength(JSON.stringify(file));
  if (bytes > 1500000) invalid("/packs", "Package exceeds 1.5 MB.");
  const lookup = new Map(installed.map((p) => [ref(p), p])),
    ids = new Set<string>();
  const requiredFiles: string[] = [];
  for (const [i, p] of file.packs.entries()) {
    const at = "/packs/" + i;
    if (ids.has(ref(p))) invalid(at + "/id", "Duplicate package version.");
    ids.add(ref(p));
    lookup.set(ref(p), p);
    if (
      Buffer.byteLength(JSON.stringify(p)) > p.limits.bytes ||
      p.entries.length > p.limits.entries
    )
      invalid(at + "/limits", "Declared limits exceeded.");
    const names = new Set(p.entries.map((e) => e.id));
    if (names.size !== p.entries.length)
      invalid(at + "/entries", "Duplicate entry ID.");
    if (new Set(p.requires.map((r) => r.id)).size !== p.requires.length)
      invalid(at + "/requires", "Duplicate dependency.");
    for (const [j, e] of p.entries.entries()) {
      const ptr = at + "/entries/" + j;
      if (
        e.preview &&
        !p.entries.some((v) => v.id === e.preview && v.kind === "starter")
      )
        invalid(ptr + "/preview", "Select a starter in this manifest.");
      if (hash(e.data) !== e.sha256)
        invalid(ptr + "/sha256", "Entry digest mismatch.");
      if (e.kind === "starter") {
        const { episode } = compileSeries(e.data);
        if (
          seriesMediaFiles(episode).length ||
          episode.score.soundtrack ||
          episode.promo?.clips?.length
        )
          invalid(ptr + "/data", "Replace private media with built-in assets.");
        requiredFiles.push(...seriesMediaFiles(episode));
      }
      if (e.kind === "art") validateArtPack(e.data);
    }
  }
  const order: Pin[] = [],
    seen = new Set<string>(),
    visiting = new Set<string>();
  function resolve(p: Pack) {
    if (seen.has(ref(p))) return;
    if (visiting.has(ref(p)))
      invalid("/requires", "Dependency cycle at " + ref(p));
    visiting.add(ref(p));
    for (const r of [...p.requires].sort((a, b) =>
      ref(a).localeCompare(ref(b)),
    )) {
      const child = lookup.get(ref(r));
      if (!child) invalid("/requires", "Supply " + ref(r));
      resolve(child);
      if (hash(child) !== r.sha256)
        invalid("/requires/" + ref(r), "Dependency digest mismatch.");
    }
    visiting.delete(ref(p));
    seen.add(ref(p));
    order.push(pin(p));
  }
  for (const p of [...file.packs].sort((a, b) => ref(a).localeCompare(ref(b))))
    resolve(p);
  return {
    file,
    digest: hash(file),
    bytes,
    order,
    requiredFiles,
    contents: file.packs.map((p) => ({
      ...pin(p),
      author: p.author,
      license: p.license,
      attribution: p.attribution,
      entries: p.entries.map(({ kind, id, credit, preview, share }) => ({
        kind,
        id,
        credit,
        preview,
        share,
      })),
    })),
  };
}
export const inspectRequest = z.strictObject({
  action: z.literal("inspectPack"),
  file: z.unknown(),
});
export function inspectPack(raw: unknown) {
  if (artPackSchema.safeParse(raw).success) return validateArtPack(raw);
  return inspectFile(raw);
}
