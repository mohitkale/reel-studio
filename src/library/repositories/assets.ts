import { linkCreated, readClientWork } from "@/library/client-work";
import { getAssetUsage } from "@/library/asset-usage";
import { ProviderError } from "@/providers/voice/types";
import type { AssetDTO } from "@/lib/dto";
import { prisma } from "@/library/db";
import { getAssetStore } from "@/library/storage";
import { metaSchema, parseJsonColumn } from "../schemas";

function toAssetDTO(a: {
  id: string;
  type: string;
  name: string | null;
  path: string;
  meta: string | null;
  createdAt: Date;
}): AssetDTO {
  return {
    id: a.id,
    type: a.type as AssetDTO["type"],
    name: a.name,
    url: getAssetStore().url(a.path),
    meta: a.meta
      ? (parseJsonColumn(a.meta, metaSchema, null) as Record<
          string,
          unknown
        > | null)
      : null,
    createdAt: a.createdAt.toISOString(),
  };
}

export async function listAssets(type?: string): Promise<AssetDTO[]> {
  const assets = await prisma.asset.findMany({
    where: type ? { type } : undefined,
    orderBy: { createdAt: "desc" },
  });
  return assets.map(toAssetDTO);
}

export async function getAsset(id: string): Promise<AssetDTO | null> {
  const asset = await prisma.asset.findUnique({ where: { id } });
  return asset ? toAssetDTO(asset) : null;
}

export async function getAssets(ids: string[]): Promise<AssetDTO[]> {
  if (!ids.length) return [];
  const assets = await prisma.asset.findMany({ where: { id: { in: ids } } });
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  return ids.flatMap((id) => {
    const asset = byId.get(id);
    return asset ? [toAssetDTO(asset)] : [];
  });
}

export async function createAsset(
  type: string,
  storeKey: string,
  name?: string,
  meta?: Record<string, unknown>,
): Promise<AssetDTO> {
  const active = readClientWork().active;
  const asset = await prisma.asset.create({
    data: {
      type,
      path: storeKey,
      name: name ?? null,
      meta: meta ? JSON.stringify(meta) : null,
    },
  });
  linkCreated(active, "asset:" + asset.id);
  return toAssetDTO(asset);
}

export async function deleteAsset(id: string): Promise<void> {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) return;
  const usage = await getAssetUsage(id);
  if (
    usage &&
    usage.scenes.length +
      usage.scripts.length +
      usage.podcasts.length +
      usage.frozenCount >
      0
  )
    throw new ProviderError(
      "This asset is referenced by saved content. Review Usage & source before deleting it.",
      409,
    );
  await prisma.asset.delete({ where: { id } });
  await getAssetStore()
    .delete(asset.path)
    .catch(() => {});
}
