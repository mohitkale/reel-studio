import { crc32, deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { artPackSchema, type ArtPack } from "@/series/art-pack";
import { artManifestSchema, type ArtItem } from "@/series/art";
import { ProviderError } from "@/providers/voice/types";
type Entry = ArtPack["assets"][number];
type Graphic = {
  id: string;
  name: string;
  sha256: string;
  credit: string;
  license: string;
  bytes: Buffer;
  preview: string;
};
function png(shapes: NonNullable<Entry["shapes"]>) {
  const w = 96,
    stride = 1 + w * 4,
    scan = Buffer.alloc(w * stride);
  for (const s of shapes) {
    if (s.x + s.w > w || s.y + s.h > w)
      throw new ProviderError("A shape must fit its 96 pixel canvas.", 400);
    const rgb = Buffer.from(s.color.slice(1), "hex");
    for (let y = s.y; y < s.y + s.h; y++)
      for (let x = s.x; x < s.x + s.w; x++) {
        if (
          s.shape === "ellipse" &&
          (((x + 0.5 - s.x) / s.w) * 2 - 1) ** 2 +
            (((y + 0.5 - s.y) / s.h) * 2 - 1) ** 2 >
            1
        )
          continue;
        const k = y * stride + 1 + x * 4;
        rgb.copy(scan, k);
        scan[k + 3] = 255;
      }
  }
  function chunk(type: string, data: Buffer) {
    const content = Buffer.concat([Buffer.from(type), data]),
      out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length);
    content.copy(out, 4);
    out.writeUInt32BE(crc32(content), out.length - 4);
    return out;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(w, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(scan)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
export function resolveArtPack(pack: ArtPack, native: ArtItem[]) {
  const entries = new Map<string, Entry>(),
    resolved = new Map<string, Graphic>(),
    visiting = new Set<string>();
  for (const e of pack.assets) {
    if (entries.has(e.id) || native.some((a) => a.id === e.id))
      throw new ProviderError("Duplicate art ID: " + e.id, 400);
    if (Boolean(e.shapes) === Boolean(e.ref))
      throw new ProviderError(
        "Choose one drawing or reference for " + e.id,
        400,
      );
    entries.set(e.id, e);
  }
  function resolve(id: string): Graphic {
    const cached = resolved.get(id);
    if (cached) return cached;
    if (visiting.has(id))
      throw new ProviderError("Cyclic art reference: " + id, 400);
    visiting.add(id);
    const e = entries.get(id)!;
    let bytes: Buffer,
      credit = pack.attribution,
      license: string = pack.license,
      preview: string;
    if (e.shapes) {
      bytes = png(e.shapes);
      preview = "data:image/png;base64," + bytes.toString("base64");
    } else {
      const a = native.find((a) => a.id === e.ref);
      if (a) {
        bytes = readFileSync(path.join("public", "series-art", a.file));
        if (createHash("sha256").update(bytes).digest("hex") !== a.sha256)
          throw new ProviderError("Bundled art hash mismatch: " + a.id, 409);
        credit = a.attribution;
        license = a.license;
        preview = a.preview;
      } else if (e.ref && entries.has(e.ref)) {
        const r = resolve(e.ref);
        ({ bytes, credit, license, preview } = r);
      } else throw new ProviderError("Missing art reference: " + e.ref, 400);
    }
    const graphic = {
      id,
      name: e.name,
      bytes,
      credit,
      license,
      preview,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
    visiting.delete(id);
    resolved.set(id, graphic);
    return graphic;
  }
  for (const id of entries.keys()) resolve(id);
  return resolved;
}
export function validateArtPack(raw: unknown) {
  const parsed = artPackSchema.safeParse(raw);
  if (!parsed.success)
    throw new ProviderError(
      parsed.error.issues
        .map((i) => "/" + i.path.join("/") + " " + i.message)
        .join("\n"),
      400,
    );
  const catalog = artManifestSchema.parse(
    JSON.parse(readFileSync("public/series-art/index.json", "utf8")),
  );
  const items = resolveArtPack(parsed.data, catalog.assets);
  return {
    pack: parsed.data.id,
    version: parsed.data.version,
    assets: [...items.values()].map(({ bytes, ...rest }) => ({
      ...rest,
      byteLength: bytes.length,
    })),
  };
}
