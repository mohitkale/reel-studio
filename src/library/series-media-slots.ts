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
import { crc32, inflateSync } from "node:zlib";
import { cinematicTrack } from "@/series/cinematic-track";
import { rasterCovers } from "@/series/atlas";
import { withSourceCards } from "@/series/evidence";
import { resolveArtPack } from "./series-art-pack";
import { artManifestSchema } from "@/series/art";
import type { SeriesEpisode, SeriesScene } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
const artRoot = () => path.resolve("public/series-art");
const digest = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const signatures: Record<string, (b: Buffer) => boolean> = {
  ".wav": (b) =>
    b.length >= 44 &&
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WAVE",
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
export function safeBytes(
  root: string,
  file: string,
  at: string,
): Buffer | undefined {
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
    const limit = [".mp4", ".webm"].includes(ext)
      ? 100
      : ext === ".wav"
        ? 32
        : 20;
    const max = limit * 1024 * 1024;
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

/** Share the same file, size, link and containment checks with local music. */
export function readTrackBytes(root: string, file: string) {
  if (!cinematicTrack.shape.file.safeParse(file).success)
    throw new ProviderError("Choose an imported local track.", 400);
  return safeBytes(root, file, "/score/soundtrack/file");
}

// safeBytes checks the file signature and encoded length. Bound the decoded
// size independently and validate scanlines before passing the PNG to Chrome.
function validRaster(bytes: Buffer) {
  if (
    bytes.length < 57 ||
    bytes.readUInt32BE(8) !== 13 ||
    bytes.toString("latin1", 12, 16) !== "IHDR"
  )
    return false;
  const width = bytes.readUInt32BE(16),
    height = bytes.readUInt32BE(20);
  const channels = [1, 0, 3, 1, 2, 0, 4][bytes[25]!];
  if (
    !width ||
    !height ||
    width > 4096 ||
    height > 4096 ||
    !channels ||
    bytes[24] !== 8 ||
    bytes[26] ||
    bytes[27] ||
    bytes[28]
  )
    return false;
  const data: Buffer[] = [];
  let palette = false,
    ended = false,
    chunks = 0;
  for (let pos = 8; pos < bytes.length;) {
    if (++chunks > 8192 || pos + 12 > bytes.length) return false;
    const length = bytes.readUInt32BE(pos);
    const end = pos + 8 + length;
    const type = bytes.toString("latin1", pos + 4, pos + 8);
    if (
      end + 4 > bytes.length ||
      bytes.readUInt32BE(end) !== crc32(bytes.subarray(pos + 4, end))
    )
      return false;
    if (type === "IDAT") data.push(bytes.subarray(pos + 8, end));
    else if (type === "IEND") {
      if (length || end + 4 !== bytes.length) return false;
      ended = true;
    } else if (type === "PLTE") {
      if (palette || data.length || !length || length > 768 || length % 3)
        return false;
      palette = true;
    } else if (
      pos !== 8 &&
      (!/^[a-z][a-zA-Z]{3}$/.test(type) ||
        ["acTL", "fcTL", "fdAT", "iCCP", "zTXt", "iTXt"].includes(type))
    )
      return false;
    pos = end + 4;
  }
  if (!ended || !data.length || (bytes[25] === 3 && !palette)) return false;
  const stride = width * channels + 1;
  const expected = stride * height;
  try {
    const scan = inflateSync(Buffer.concat(data), {
      maxOutputLength: expected,
    });
    if (scan.length !== expected) return false;
    for (let i = 0; i < expected; i += stride) if (scan[i]! > 4) return false;
    return true;
  } catch {
    return false;
  }
}

export function hasSeriesRasters(episode: SeriesEpisode) {
  return episode.scenes.some((s) =>
    s.compose?.elements.some(
      (e) =>
        (e.type === "geo-map" ||
          (e.type === "recipe" && e.recipe === "vector-map")) &&
        e.map.raster,
    ),
  );
}

export function slotBox(scene: SeriesScene): [number, number, number, number] {
  if (scene.mediaSlot?.box) return scene.mediaSlot.box;
  return scene.compose?.elements.some((e) => e.type === "cinematic")
    ? [60, 630, 600, 300]
    : [640, 240, 640, 390];
}

export function resolveSeriesSlots(input: SeriesEpisode, root?: string) {
  let episode = withSourceCards(input);
  const files = new Map<string, Buffer>();
  const vectorFallbacks: string[] = [];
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
  if (hasSeriesRasters(episode)) {
    const verified = new Map<string, string>();
    const scenes = episode.scenes.map((s, i): SeriesScene => {
      if (!s.compose) return s;
      const elements = s.compose.elements.map((e, j) => {
        if (
          e.type !== "geo-map" &&
          !(e.type === "recipe" && e.recipe === "vector-map")
        )
          return e;
        const { raster, ...map } = e.map;
        if (!raster) return e;
        const at = `/scenes/${i}/compose/elements/${j}/map/raster`;
        const unavailable = (problem: string) => {
          if (raster.fallback !== "vector")
            throw new ProviderError(
              at +
                ": " +
                problem +
                " Relink the pinned PNG or choose vector fallback.",
              409,
            );
          vectorFallbacks.push(s.slug + ": " + problem);
          return { ...e, map: { ...map, vectorFallback: true } };
        };
        if (!rasterCovers(e.map))
          return unavailable("Check projection and coverage of the map.");
        const file = "slots/" + raster.sha256 + ".png";
        if (verified.get(raster.file) !== file) {
          let bytes: Buffer | undefined;
          try {
            bytes = root ? safeBytes(root, raster.file, "PNG") : undefined;
          } catch (error) {
            return unavailable(
              error instanceof ProviderError
                ? error.message
                : "Cannot read the local PNG.",
            );
          }
          if (!bytes) return unavailable("Local PNG is missing.");
          if (digest(bytes) !== raster.sha256)
            return unavailable("Local PNG changed (SHA-256 mismatch).");
          if (!validRaster(bytes))
            return unavailable(
              "Invalid PNG. Use a static non-interlaced 8-bit PNG up to 4096 × 4096 without embedded profiles or text.",
            );
          files.set(file, bytes);
          verified.set(raster.file, file);
        }
        credits.push({
          scene: s.slug,
          slot: "geo-raster",
          source: "local-raster",
          file,
          sha256: raster.sha256,
          credit: raster.credit,
          license: raster.rights,
          fallback: false,
          fit: "extent",
          focus: [0.5, 0.5],
          start: 0,
        });
        return { ...e, map: { ...map, raster: { ...raster, file } } };
      });
      return { ...s, compose: { ...s.compose, elements } };
    });
    episode = { ...episode, scenes };
  }
  if (!episode.artwork && !episode.scenes.some((s) => s.mediaSlot))
    return { episode, files, credits, vectorFallbacks };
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
    const [x, y, w, h] = slotBox(s);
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
  return { episode: { ...episode, scenes }, files, credits, vectorFallbacks };
}
