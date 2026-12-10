import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import {
  artManifestSchema,
  artCoverage,
  searchArt,
  type ArtQuery,
} from "@/series/art";
export async function readArtManifest() {
  return artManifestSchema.parse(
    JSON.parse(
      await readFile(path.resolve("public/series-art/index.json"), "utf8"),
    ),
  );
}
export async function findSeriesArt(query: ArtQuery) {
  const { assets } = await readArtManifest();
  return { assets: searchArt(assets, query), coverage: artCoverage(assets) };
}
export async function checkBundledArt() {
  const { assets } = await readArtManifest();
  for (const asset of assets) {
    const file = await readFile(path.resolve("public/series-art", asset.file));
    if (createHash("sha256").update(file).digest("hex") !== asset.sha256)
      throw Error("Hash mismatch for " + asset.id);
    if (!(await stat(path.resolve(asset.source))).isFile())
      throw Error("Missing art source for " + asset.id);
  }
  return artCoverage(assets);
}
