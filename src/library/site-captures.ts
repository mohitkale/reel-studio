import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { siteSnapshot, sitePromoSchema, type SiteSnapshot } from "@/series/site-promo";
import { ProviderError } from "@/providers/voice/types";

const directory = () => path.join(process.cwd(), ".data", "site-captures");
const fingerprint = (snapshot: SiteSnapshot) =>
  createHash("sha256").update(JSON.stringify(siteSnapshot.parse(snapshot))).digest("hex");

// Keep image bytes out of the editor's text field and MCP token context.
// Saved episodes include their source pictures and work without this cache.
export async function rememberSite(snapshot: SiteSnapshot) {
  const captureId = fingerprint(snapshot);
  await mkdir(directory(), { recursive: true, mode: 0o700 });
  try {
    await writeFile(path.join(directory(), captureId + ".json"), JSON.stringify(snapshot),
      { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return captureId;
}

export async function resolveSiteCapture(storyboard: Record<string, unknown>) {
  const pack = storyboard.pack;
  if (!pack || typeof pack !== "object" || !("sitePromo" in pack)) return storyboard;
  const parsed = sitePromoSchema.safeParse(pack.sitePromo);
  if (!parsed.success || !parsed.data.captureId) return storyboard;
  const { captureId, site, images } = parsed.data;
  let original: SiteSnapshot;
  try {
    original = images ? { site, images } : siteSnapshot.parse(
      JSON.parse(await readFile(path.join(directory(), captureId + ".json"), "utf8")),
    );
  } catch {
    throw new ProviderError("Reopen site.json or capture the page on this computer.", 400);
  }
  if (fingerprint(original) !== captureId || JSON.stringify(site) !== JSON.stringify(original.site))
    throw new ProviderError("The website evidence changed. Restore the original site.json.", 400);
  return { ...storyboard, pack: { ...pack, sitePromo: { ...parsed.data, images: original.images } } };
}
