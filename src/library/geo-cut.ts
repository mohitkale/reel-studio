import { z } from "zod";
import { ProviderError } from "@/providers/voice/types";
import { getBrandKit } from "./repositories/brandkits";
import {
  episodeRevision,
  getSeriesRender,
  seriesArtifactBase,
} from "./series-episodes";
import { getAssetStore } from "./storage";

// Only inspect the frozen scene tags. Recompiling a saved episode with today's
// defaults could change its identity or make an older cut impossible to review.
const element = z.object({
  type: z.string(),
  recipe: z.string().optional(),
  history: z.object({ kind: z.string() }).optional(),
});
const scene = z.object({
  compose: z.object({ elements: z.array(element) }).optional(),
});
const snapshot = z.object({
  episode: z.object({ scenes: z.array(scene) }),
});

export async function geoCutIdentity(
  id: string,
  jobId: string,
  relativeVideo: string,
  kitId?: string | null,
): Promise<{ snapshotHash?: string; brandHash?: string }> {
  const { platform } = await getSeriesRender(id, jobId);
  const key = seriesArtifactBase(relativeVideo, platform) + ".remix.json";
  let raw: unknown;
  try {
    raw = JSON.parse((await getAssetStore().get(key)).toString("utf8"));
  } catch (error) {
    // Legacy renders have no sidecar. An existing Geo approval requires its
    // hash, so removing the sidecar cannot carry that approval forward.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new ProviderError("The saved render snapshot is unreadable.", 409);
  }
  const parsed = snapshot.safeParse(raw);
  if (!parsed.success)
    throw new ProviderError("The saved render snapshot is invalid.", 409);
  const geo = parsed.data.episode.scenes.some((s) =>
    s.compose?.elements.some((el) => {
      const tag = el.type === "recipe" ? el.recipe : el.type;
      return (
        tag === "vector-map" ||
        tag === "geo-map" ||
        ((tag === "dated-history" || tag === "historical-panel") &&
          el.history?.kind !== "family")
      );
    }),
  );
  if (!geo) return {};
  const snapshotHash = episodeRevision(raw);
  const kit = kitId ? await getBrandKit(kitId) : null;
  if (!kit) return { snapshotHash };
  // Creation timestamps and the default-kit flag don't affect this campaign.
  const brandHash = episodeRevision({
    name: kit.name,
    handle: kit.handle,
    tokens: kit.tokens,
    logo: kit.logoAssetId,
    intro: kit.introStingAssetId,
    outro: kit.outroStingAssetId,
  });
  return { snapshotHash, brandHash };
}
