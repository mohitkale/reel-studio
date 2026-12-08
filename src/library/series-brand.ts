/**
 * Brand kits in series episodes (M9.3), shared by the dashboard, REST and MCP:
 * put a brand kit on an episode. Its colours, font, name and handle go into
 * the episode's `brand`; its logo and start and end stings are copied into the
 * episode folder (media/brand-*) and named there; end cards sign with the
 * handle. With no kit, the brand comes off.
 */
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

import { brandFromKit, withSeriesBrand } from "@/series/brand";
import type { SeriesBrand } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
import { prisma } from "@/library/db";
import { getAssetStore } from "@/library/storage";
import { getBrandKit } from "@/library/repositories/brandkits";
import {
  getSeriesEpisode,
  seriesEpisodeDir,
  updateSeriesEpisode,
  type SeriesEpisodeDetail,
} from "@/library/series-episodes";

const IMAGE = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
const AUDIO = [".mp3", ".wav", ".m4a", ".ogg", ".aac"];

/** Copy a library asset into the episode's media folder; its path there, or undefined when it is not the right kind. */
async function copyAsset(
  dir: string,
  assetId: string | null,
  stem: string,
  kinds: string[],
): Promise<string | undefined> {
  if (!assetId) return undefined;
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) return undefined;
  const ext = path.extname(asset.path).toLowerCase();
  if (!kinds.includes(ext)) return undefined;
  const bytes = await getAssetStore().get(asset.path);
  await fs.mkdir(path.join(dir, "media"), { recursive: true });
  const file = `${stem}${ext}`;
  await fs.writeFile(path.join(dir, "media", file), bytes);
  return `media/${file}`;
}

export interface SeriesBrandApplied extends SeriesEpisodeDetail {
  brand: SeriesBrand | null;
}

/**
 * Put brand kit `kitId` on episode `id` (null takes the brand off), on its
 * saved JSON or on `episode` (an editor's unsaved draft); the result is saved.
 */
export async function applySeriesBrandKit(
  id: string,
  kitId: string | null,
  episode?: unknown,
): Promise<SeriesBrandApplied> {
  const json = episode ?? (await getSeriesEpisode(id)).json;
  if (!json || typeof json !== "object" || Array.isArray(json))
    throw new ProviderError("The episode JSON is not an object", 400);
  if (kitId === null) {
    const detail = await updateSeriesEpisode(id, {
      episode: withSeriesBrand(json, null),
    });
    return { ...detail, brand: null };
  }
  const kit = await getBrandKit(kitId);
  if (!kit) throw new ProviderError("No such brand kit", 404);
  const raw = await prisma.brandKit.findUnique({ where: { id: kitId } });
  const dir = seriesEpisodeDir(id);
  if (!existsSync(dir))
    throw new ProviderError("Series episode not found", 404);
  const [logo, intro, outro] = await Promise.all([
    copyAsset(dir, raw?.logoAssetId ?? null, "brand-logo", IMAGE),
    copyAsset(dir, raw?.introStingAssetId ?? null, "brand-intro", AUDIO),
    copyAsset(dir, raw?.outroStingAssetId ?? null, "brand-outro", AUDIO),
  ]);
  const brand: SeriesBrand = {
    ...brandFromKit({
      id: kit.id,
      name: kit.name,
      handle: kit.handle,
      fontFamily: kit.tokens.fontFamily,
      palette: {
        background: kit.tokens.background,
        foreground: kit.tokens.foreground,
        accent: kit.tokens.accent,
        accentSecondary: kit.tokens.accentSecondary,
      },
    }),
    ...(logo ? { logo } : {}),
    ...(intro ? { intro } : {}),
    ...(outro ? { outro } : {}),
  };
  const detail = await updateSeriesEpisode(id, {
    episode: withSeriesBrand(json, brand),
  });
  return { ...detail, brand };
}
