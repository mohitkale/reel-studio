import { z } from "zod";
import { createHash } from "node:crypto";
import { mkdirSync, lstatSync, writeFileSync } from "node:fs";
import path from "node:path";
import { engineHome } from "@/server/local-engine";
import { promoFile, promoPin } from "@/series/promo-media";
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

export async function footage({ id, task }: z.infer<typeof shelfRequest>) {
  await getSeriesEpisode(id);
  const work = readClientWork();
  if ((work.links["episode:" + id] ?? null) !== work.active)
    conflict("Switch to the episode’s campaign before browsing footage.");
  const key = "footage:" + scopeKey("shelf");
  const shelf = path.join(engineHome(), "reaction-clips");
  const root = seriesEpisodeDir(id);
  const items = localRecord(key, index, []);
  if (task.operation === "search") {
    const words = task.query.trim().toLowerCase().split(/\s+/);
    const matches = items.filter(({ persona, emotion, credit }) =>
      words.every((word) => [persona, emotion, credit].join(" ").toLowerCase().includes(word)),
    );
    const offset = task.offset ?? 0;
    return { items: matches.slice(offset, offset + 20), total: matches.length };
  }
  const { sha256 } = task;
  if (task.operation === "retire") {
    localRecord(key, index, [], (rows) => rows.filter((v) => v.pin.sha256 !== sha256));
    return { retired: sha256 };
  }
  if (task.operation === "save") {
    const pin = inspectPromoFile(root, task.file);
    if (!pin.duration || pin.sha256 !== sha256)
      conflict("Select the reviewed MP4 or WebM clip again.");
    const file = "media/reaction-" + sha256 + path.extname(task.file).toLowerCase();
    const bytes = verify(root, task.file, sha256);
    store(shelf, file, bytes, sha256);
    const entry = item.parse({
      persona: task.persona, emotion: task.emotion, credit: task.credit,
      rights: task.rights, confirmed: new Date().toISOString(), pin: { ...pin, file },
    });
    localRecord(key, index, [], (rows) => [
      entry, ...rows.filter((v) => v.pin.sha256 !== sha256),
    ]);
    return { saved: entry };
  }
  const entry = items.find((v) => v.pin.sha256 === sha256);
  if (!entry) conflict("Refresh the library and choose an active clip.");
  const { file } = entry.pin;
  const bytes = verify(shelf, file, sha256);
  store(root, file, bytes, sha256);
  return { pin: entry.pin, credit: entry.credit };
}
