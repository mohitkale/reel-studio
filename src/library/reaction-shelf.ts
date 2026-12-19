import { z } from "zod";
import { createHash } from "node:crypto";
import { mkdirSync, lstatSync, writeFileSync } from "node:fs";
import path from "node:path";
import { engineHome } from "@/server/local-engine";
import { promoFile, promoPin, promoClip } from "@/series/promo-media";
import { campaignFor } from "@/lib/client-work";
import { readClientWork, localRecord } from "./client-work";
import { project, digest } from "./series-remix";
import { safeBytes } from "./series-media-slots";
import { inspectPromoFile } from "./series-promo-media";
import { getSeriesEpisode, seriesEpisodeDir } from "./series-episodes";
import { conflict, scopeKey } from "./series-variation-run";

const label = z.string().trim().min(1).max(60);
const details = {
  persona: label, emotion: label, credit: label.max(180),
  rights: z.literal(true),
};
const item = z.strictObject({
  retired: z.iso.datetime().optional(),
  ...details, pin: promoPin, confirmed: z.iso.datetime(),
});
const index = z.array(item).max(5000);
export const shelfRequest = z.strictObject({
  action: z.literal("footage"), id: project,
  task: z.discriminatedUnion("operation", [
    z.strictObject({
      operation: z.literal("save"), ...details, file: promoFile, sha256: digest,
    }),
    z.strictObject({
      operation: z.literal("search"), query: z.string().max(120),
      includeRetired: z.boolean().optional(),
      offset: z.number().int().min(0).max(5000).optional(),
    }),
    z.strictObject({ operation: z.literal("use"), sha256: digest }),
    z.strictObject({ operation: z.literal("retire"), sha256: digest }),
  ]),
});

function verify(root: string, file: string, hash: string) {
  const bytes = safeBytes(root, file, "/footage");
  if (!bytes || createHash("sha256").update(bytes).digest("hex") !== hash)
    conflict("Clip missing or changed. Check the source and register it again.");
  return bytes;
}

function store(root: string, file: string, bytes: Buffer, hash: string) {
  const dir = path.join(root, "media");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (lstatSync(dir).isSymbolicLink()) conflict("Choose a local media folder.");
  try {
    writeFileSync(path.join(root, file), bytes, { flag: "wx", mode: 0o600 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  verify(root, file, hash);
}

const shelfRoot = () => path.join(engineHome(), "reaction-clips");
const shelfKey = () => "footage:" + scopeKey("shelf");

export function reactionPreview(hash: string) {
  const entry = localRecord(shelfKey(), index, []).find((r) => !r.retired && r.pin.sha256 === hash);
  if (!entry) conflict("Choose an active clip in this workspace.");
  const { file } = entry.pin;
  return { bytes: verify(shelfRoot(), file, hash), type: file.endsWith(".webm") ? "video/webm" : "video/mp4" };
}

export const assetReactionRequest = z.strictObject({
  action: z.literal("reactionAsset"),
  assetId: z.string().min(1).max(64),
  workspace: z.string().nullable(),
  ...details,
});

export async function importReactionAsset(task: z.infer<typeof assetReactionRequest>) {
  const work = readClientWork();
  const key = shelfKey();
  if (task.workspace !== work.active || (work.active && !campaignFor(work)?.assetIds.includes(task.assetId)))
    conflict("Choose a video from the active workspace.");
  const { prisma } = await import("./db");
  const { getAssetStore } = await import("./storage");
  const asset = await prisma.asset.findUnique({ where: { id: task.assetId } });
  if (!asset || asset.type !== "video" || !/\.(mp4|webm)$/i.test(asset.path))
    conflict("Choose a local MP4 or WebM video.");
  const bytes = await getAssetStore().get(asset.path);
  if (key !== shelfKey()) conflict("Workspace changed. Reopen the asset.");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const file = "media/reaction-" + sha256 + path.extname(asset.path).toLowerCase();
  store(shelfRoot(), file, bytes, sha256);
  const pin = inspectPromoFile(shelfRoot(), file);
  if (!pin.duration || pin.sha256 !== sha256) conflict("Review the source video again.");
  return register(key, task, pin);
}

function register(
  key: string,
  task: Pick<z.infer<typeof assetReactionRequest>, keyof typeof details>,
  pin: z.infer<typeof promoPin>,
) {
  if (key !== shelfKey()) conflict("Workspace changed. Choose your clip again.");
  const entry = item.parse({
    persona: task.persona, emotion: task.emotion, credit: task.credit,
    rights: task.rights, confirmed: new Date().toISOString(), pin,
  });
  localRecord(key, index, [], (rows) => [entry, ...rows.filter((v) => v.pin.sha256 !== pin.sha256)]);
  return { saved: entry };
}

export async function footage({ id, task }: z.infer<typeof shelfRequest>) {
  const episode = await getSeriesEpisode(id);
  const work = readClientWork();
  if ((work.links["episode:" + id] ?? null) !== work.active)
    conflict("Switch to the episode’s campaign before browsing footage.");
  const key = shelfKey();
  const shelf = shelfRoot();
  const root = seriesEpisodeDir(id);
  const items = localRecord(key, index, []);
  if (task.operation === "search") {
    const saved = z.object({
      promo: z.object({ clips: z.array(promoClip) }),
    }).safeParse(episode.json).data;
    const words = task.query.trim().toLowerCase().split(/\s+/);
    const matches = items.filter(({ persona, emotion, credit, retired }) =>
      (task.includeRetired || !retired) && words.every((word) => [persona, emotion, credit].join(" ").toLowerCase().includes(word)),
    );
    const offset = task.offset ?? 0;
    return {
      items: matches.slice(offset, offset + 20).map((row) => ({
        ...row, inUse: Boolean(saved?.promo.clips.some((c) => !c.fallback && c.sha256 === row.pin.sha256)),
      })),
      total: matches.length,
    };
  }
  const { sha256 } = task;
  if (task.operation === "retire") {
    localRecord(key, index, [], (rows) => rows.map((v) =>
      v.pin.sha256 === sha256 ? { ...v, retired: new Date().toISOString() } : v));
    return { retired: sha256 };
  }
  if (task.operation === "save") {
    const pin = inspectPromoFile(root, task.file);
    if (!pin.duration || pin.sha256 !== sha256)
      conflict("Select the reviewed MP4 or WebM clip again.");
    const file = "media/reaction-" + sha256 + path.extname(task.file).toLowerCase();
    const bytes = verify(root, task.file, sha256);
    store(shelf, file, bytes, sha256);
    return register(key, task, { ...pin, file });
  }
  const entry = items.find((v) => !v.retired && v.pin.sha256 === sha256);
  if (!entry) conflict("Refresh the library and choose an active clip.");
  const { file } = entry.pin;
  const bytes = verify(shelf, file, sha256);
  store(root, file, bytes, sha256);
  return { pin: entry.pin, credit: entry.credit };
}
