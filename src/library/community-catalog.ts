import { z } from "zod";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { localRecord } from "./client-work";
import {
  episodeRevision as hash,
  listSeriesEpisodes,
  seriesEpisodeDir,
} from "./series-episodes";
import {
  inspectFile,
  packSchema,
  packPin,
  pin,
  ref,
  invalid,
} from "./community-pack";
import { ProviderError } from "@/providers/voice/types";
function conflict(message: string): never {
  throw new ProviderError(message, 409);
}
const catalog = z.strictObject({
  revision: z.number().int(),
  installed: z.array(packSchema).max(60),
});
type Catalog = z.infer<typeof catalog>;
export function packs(change?: (value: Catalog) => Catalog) {
  return localRecord<Catalog>(
    "community-v1",
    catalog,
    { revision: 0, installed: [] },
    change,
  );
}
export const catalogRequest = z.strictObject({
  action: z.literal("catalog"),
  operation: z.enum(["list", "install", "update", "remove"]),
  file: z.unknown().optional(),
  target: packPin.optional(),
  accept: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
});
export const entryRef = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]{0,39}\/[a-z][a-z0-9-]{0,39}@\d{1,6}\.\d{1,6}\.\d{1,6}#[a-z][a-z0-9-]{0,39}$/,
  );
export const communityPin = packPin.extend({
  entry: z.string(),
  credit: z.string(),
  license: z.string(),
  requires: z.array(packPin),
});
export function installedStarter(from: string) {
  const [name, id] = entryRef.parse(from).split("#");
  const { installed } = packs();
  const p = installed.find((s) => ref(s) === name);
  const e = p?.entries.find((e) => e.id === id);
  if (!p || e?.kind !== "starter")
    invalid("/from", "Install the exact package and select a starter.");
  const report = inspectFile({ version: 1, packs: [p] }, installed);
  return {
    source: e.data,
    pin: {
      ...pin(p),
      entry: e.id,
      credit: p.attribution + " · " + e.credit,
      license: p.license,
      requires: report.order.filter((r) => ref(r) !== name),
    },
  };
}
async function affected(target: string) {
  const result = [];
  for (const { id } of await listSeriesEpisodes()) {
    const json = JSON.parse(
      await readFile(path.join(seriesEpisodeDir(id), "episode.json"), "utf8"),
    );
    const info = communityPin.safeParse(json?.authoring?.community);
    if (
      info.success &&
      [info.data, ...info.data.requires].some((p) => ref(p) === target)
    )
      result.push(id);
  }
  return result.sort();
}
function summary(v: Catalog) {
  return {
    revision: v.revision,
    installed: v.installed.map((p) => ({
      ...pin(p),
      author: p.author,
      license: p.license,
      attribution: p.attribution,
      entries: p.entries.map((e) => ({
        kind: e.kind,
        id: e.id,
        from: ref(p) + "#" + e.id,
        credit: e.credit,
        ...(e.kind === "starter" ? {} : { data: e.data }),
      })),
    })),
  };
}
export async function managePacks(
  x: z.infer<typeof catalogRequest>,
  signal?: AbortSignal,
) {
  const v = packs(),
    { operation: op } = x;
  if (op === "list") return { ...summary(v), accept: null };
  let next = v.installed,
    uses: string[] = [],
    staged;
  const conflicts: string[] = [];
  if (op === "remove") {
    if (!x.target) invalid("/target", "Select a pinned version.");
    const target = ref(x.target);
    const pack = v.installed.find((p) => ref(p) === target);
    if (!pack || hash(pack) !== x.target.sha256)
      conflict("Version changed. Reload installed packs.");
    uses = await affected(target);
    for (const p of v.installed)
      if (p.requires.some((r) => ref(r) === target))
        conflicts.push("Remove dependent " + ref(p) + " first.");
    if (uses.length)
      conflicts.push(
        "Retain this revision for the listed episodes. Make independent copies before removal.",
      );
    next = v.installed.filter((p) => ref(p) !== target);
  } else {
    staged = inspectFile(x.file, v.installed);
    next = [...v.installed];
    for (const p of staged.file.packs) {
      const existing = v.installed.find((c) => ref(c) === ref(p));
      if (existing && hash(existing) !== hash(p))
        conflicts.push(
          "Publish different content under a new version of " + p.id,
        );
      if (!existing) {
        if (op === "install" && v.installed.some((c) => c.id === p.id))
          conflicts.push("Use update to install a second version of " + p.id);
        next.push(p);
      }
    }
  }
  const changed = hash(next) !== hash(v.installed);
  const accept = conflicts.length
    ? null
    : hash([v.revision, op, x.target ?? null, staged?.digest ?? null, uses]);
  const report = {
    ...summary(v),
    contents: staged?.contents,
    bytes: staged?.bytes,
    dependencies: staged?.order,
    affected: uses,
    conflicts,
    accept,
    changed,
    applied: false,
  };
  if (!x.accept) return report;
  if (!changed && !conflicts.length) return { ...report, applied: true };
  if (x.accept !== accept)
    conflict("Review a fresh catalog preview before applying.");
  signal?.throwIfAborted();
  const committed = packs((current) => {
    if (current.revision !== v.revision)
      conflict("Another install completed. Review again.");
    return { installed: next, revision: v.revision + 1 };
  });
  return { ...report, ...summary(committed), applied: true };
}
