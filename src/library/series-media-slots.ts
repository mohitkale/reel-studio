import {
  constants,
  openSync,
  closeSync,
  readFileSync,
  readSync,
  fstatSync,
  realpathSync,
  lstatSync,
} from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { withSourceCards } from "@/series/evidence";
import { resolveArtPack } from "./series-art-pack";
import { artManifestSchema } from "@/series/art";
import type { SeriesEpisode, SeriesScene } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
const artRoot = () => path.resolve("public/series-art");
const digest = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const signatures: Record<string, (b: Buffer) => boolean> = {
  ".png": (b) =>
    b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")),
  ".jpg": (b) => b[0] === 255 && b[1] === 216 && b[2] === 255,
  ".jpeg": (b) => signatures[".jpg"]!(b),
  ".gif": (b) => ["GIF87a", "GIF89a"].includes(b.toString("ascii", 0, 6)),
  ".webp": (b) =>
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP",
  ".mp4": (b) => b.toString("ascii", 4, 8) === "ftyp" && b.length >= 16,
  ".webm": (b) => b.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex")),
};
function safeBytes(root: string, file: string, at: string): Buffer | undefined {
  const parts = file.split("/");
  let entry = root;
  try {
    for (const part of parts) {
      entry = path.join(entry, part);
      if (lstatSync(entry).isSymbolicLink())
        throw new ProviderError(at + ": linked media is not portable.", 400);
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return;
    throw e;
  }
  const relative = path.relative(realpathSync(root), realpathSync(entry));
  if (
    relative.startsWith(".." + path.sep) ||
    relative === ".." ||
    path.isAbsolute(relative)
  )
    throw new ProviderError(at + ": media must stay inside the episode.", 400);
  const fd = openSync(
    entry,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    const stat = fstatSync(fd),
      ext = path.extname(file).toLowerCase();
    const max = ([".mp4", ".webm"].includes(ext) ? 100 : 20) * 1024 * 1024;
    if (!stat.isFile() || stat.size <= 0 || stat.size > max)
      throw new ProviderError(at + ": invalid file size or type.", 400);
    const bytes = Buffer.allocUnsafe(stat.size);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset);
      if (!count)
        throw new ProviderError(at + ": file changed during import.", 409);
      offset += count;
    }
    if (fstatSync(fd).size !== bytes.length)
      throw new ProviderError(at + ": file changed during import.", 409);

    if (bytes.length > max || !signatures[ext]?.(bytes))
      throw new ProviderError(at + ": invalid media signature or size.", 400);
    return bytes;
  } finally {
    closeSync(fd);
  }
}
export function resolveSeriesSlots(input: SeriesEpisode, root?: string) {
  const episode = withSourceCards(input);
  const files = new Map<string, Buffer>();
  const credits: Array<{
    scene: string;
    slot: string;
    source: string;
    file: string;
    sha256: string;
    credit: string;
    license: string;
    fallback: boolean;
    fit: string;
    start: number;
    focus: [number, number];
  }> = [];
  if (!episode.artwork && !episode.scenes.some((s) => s.mediaSlot))
    return { episode, files, credits };
  const catalog = artManifestSchema.parse(
    JSON.parse(readFileSync(path.join(artRoot(), "index.json"), "utf8")),
  );
  const contributed = episode.artwork
    ? resolveArtPack(episode.artwork, catalog.assets)
    : undefined;
  const scenes = episode.scenes.map((s, i): SeriesScene => {
    const slot = s.mediaSlot;
    if (!slot) return s;
    const at = "/scenes/" + i + "/mediaSlot",
      local = contributed?.get(slot.fallback),
      asset = local
        ? {
            id: local.id,
            file: local.id + ".png",
            sha256: local.sha256,
            attribution: local.credit,
            license: local.license,
          }
        : catalog.assets.find((a) => a.id === slot.fallback);
    if (!asset)
      throw new ProviderError(
        at + "/fallback: unknown bundled art ID " + slot.fallback,
        400,
      );
    if (!s.compose)
      throw new ProviderError(
        at + ": a media slot requires a compose scene.",
        400,
      );
    if (s.compose.elements.length >= 40)
      throw new ProviderError(at + ": leave room for a media element.", 400);
    const loaded =
      root && slot.file
        ? safeBytes(root, slot.file, at + "/file (" + slot.file + ")")
        : undefined;
    if (slot.strict && !loaded)
      throw new ProviderError(
        at +
          "/file: required slot " +
          slot.id +
          " is missing " +
          (slot.file ?? "a creator file"),
        409,
      );
    const bytes =
      loaded ??
      local?.bytes ??
      safeBytes(artRoot(), asset.file, at + "/fallback");
    if (!bytes)
      throw new ProviderError(at + "/fallback: restore " + asset.file, 409);
    const sha256 = digest(bytes);
    if (!loaded && sha256 !== asset.sha256)
      throw new ProviderError(
        at + "/fallback: bundled art hash mismatch.",
        409,
      );
    const source = loaded ? slot.file! : asset.file;
    const file = "slots/" + sha256 + path.extname(source).toLowerCase();
    files.set(file, bytes);
    const [x, y, w, h] = slot.box ?? [640, 240, 640, 390];
    const focus = slot.focus ?? [0.5, 0.5],
      fit = slot.fit ?? "contain",
      start = slot.start ?? 0;
    credits.push({
      scene: s.slug,
      slot: slot.id,
      source: loaded ? source : asset.id,
      file,
      sha256,
      credit: loaded
        ? (slot.credit ?? "Creator-supplied media")
        : asset.attribution,
      license: loaded ? "Creator-supplied" : asset.license,
      fallback: !loaded,
      fit,
      focus,
      start,
    });
    const { mediaSlot: _slot, ...scene } = s;
    void _slot;
    return {
      ...scene,
      compose: {
        ...s.compose,
        elements: [
          ...s.compose.elements,
          {
            type: "media",
            ...(s.compose.elements.some(
              (e) =>
                e.type === "recipe" &&
                (e.recipe === "paper-collage" || e.recipe === "cutout-study"),
            ) && !slot.box
              ? { editorialInset: true }
              : {}),
            src: file,
            x,
            y,
            w,
            h,
            fit,
            focus,
            start,
            frame: "none",
            move: "none",
          },
        ],
      },
    };
  });
  return { episode: { ...episode, scenes }, files, credits };
}
