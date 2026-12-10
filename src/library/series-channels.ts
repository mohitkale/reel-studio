import {
  mkdir,
  readFile,
  readdir,
  writeFile,
  link,
  unlink,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { channelActionSchema, channelProfileSchema } from "@/series/channel";
import { findSeriesFormat } from "@/series/catalog";
import { episodeRevision } from "./series-episodes";
import { ProviderError } from "@/providers/voice/types";
const missing = (err: unknown) =>
  (err as NodeJS.ErrnoException).code === "ENOENT";
async function entries(dir: string) {
  try {
    return await readdir(dir);
  } catch (e) {
    if (missing(e)) return [];
    throw e;
  }
}
export async function manageSeriesChannel(raw: unknown) {
  const input = channelActionSchema.parse(raw);
  const root = path.join(process.cwd(), "media", "series-channels");
  const versions = async (id: string) =>
    (await entries(path.join(root, id)))
      .filter((f) => /^\d+\.json$/.test(f))
      .map((f) => Number(f.split(".")[0]))
      .sort((a, b) => b - a);
  if (input.action === "list") {
    const channels = await Promise.all(
      (await entries(root))
        .sort()
        .filter((s) => /^[a-z][a-z0-9-]{0,23}$/.test(s))
        .map(async (id) => ({ id, revisions: await versions(id) })),
    );
    return { channels: channels.filter((c) => c.revisions.length) };
  }
  const id = input.action === "save" ? input.profile.id : input.id;
  const dir = path.join(root, id),
    vs = await versions(id);
  const read = async (n: number) =>
    channelProfileSchema.parse(
      JSON.parse(await readFile(path.join(dir, n + ".json"), "utf8")),
    );
  if (input.action === "get") {
    const n = input.revision ?? vs[0];
    if (!n || !vs.includes(n))
      throw new ProviderError("Unknown channel revision", 404);
    return { profile: await read(n) };
  }
  const p = input.profile;
  if (!findSeriesFormat(p.preferredPack)?.compiler)
    throw new ProviderError("Unknown compact pack", 400);
  const same = async () => {
    const stored = await read(p.revision);
    if (episodeRevision(stored) !== episodeRevision(p))
      throw new ProviderError(
        "Channel revision already has different content",
        409,
      );
    return { profile: stored };
  };
  if (vs.includes(p.revision)) return same();
  if (p.revision !== (vs[0] ?? 0) + 1)
    throw new ProviderError("Save the next consecutive profile revision", 409);
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, randomUUID() + ".tmp");
  try {
    await writeFile(tmp, JSON.stringify(p, null, 2) + "\n", { flag: "wx" });
    try {
      await link(tmp, path.join(dir, p.revision + ".json"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "EEXIST") return await same();
      throw e;
    }
    return { profile: p };
  } finally {
    await unlink(tmp).catch((e) => {
      if (!missing(e)) throw e;
    });
  }
}
