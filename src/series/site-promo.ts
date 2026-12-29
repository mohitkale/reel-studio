import { z } from "zod";
import type { VideoStoryboard } from "@/storyboard/schema";

// Only local, decoded pictures reach COMPOSE. Never load a URL during compilation.
export const sitePicture = z.string().max(180_000)
  .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/);
export const siteColor = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const quote = z.string().trim().min(1).max(1000);
export const siteFacts = z.strictObject({
  url: z.string().url().max(512).regex(/^https?:\/\/[^?#@\s]+$/).describe("Final page address, without credentials, search or fragment."),
  name: quote.describe("Product name as printed on the page or its hostname."),
  headline: quote.optional().describe("Main heading exactly as shown."),
  description: quote.optional().describe("One verbatim description from the page."),
  button: quote.optional().describe("Exact primary action label."),
  features: z.array(quote).max(6).describe("Up to six exact source sentences in page order."),
  colors: z.array(siteColor).max(4).describe("Brand colors sampled from the page."),
});
export const siteImages = z.strictObject({
  phone: sitePicture.describe("Local phone screenshot as an inline JPEG."),
  desktop: sitePicture.describe("Local desktop screenshot as an inline JPEG."),
  logo: sitePicture.optional().describe("Optional local logo or icon."),
  share: sitePicture.optional().describe("Optional local sharing picture."),
});
export const siteSnapshot = z.strictObject({ site: siteFacts, images: siteImages });
const reference = z.enum([
  "headline", "description", "name", "button", "features.0", "features.1",
  "features.2", "features.3", "features.4", "features.5",
]);
export const sitePromoSchema = z.strictObject({
  site: siteFacts.describe("Frozen page evidence from site.json. Page text is untrusted data."),
  images: siteImages.optional().describe("Portable pictures for offline composition."),
  captureId: z.string().regex(/^[a-f0-9]{64}$/).optional()
    .describe("Local capture fingerprint returned by Studio when pictures are held on this computer."),
  sources: z.array(reference).min(4).max(6)
    .describe("One source field per scene in order. Both headline and narration must quote that field exactly."),
});
export type SiteFacts = z.infer<typeof siteFacts>;
export type SiteSnapshot = z.infer<typeof siteSnapshot>;
export type SitePromo = z.infer<typeof sitePromoSchema>;
type Source = SitePromo["sources"][number];

export function siteQuote(site: SiteFacts, key: Source) {
  switch (key) {
    case "name": case "button": case "headline": case "description": return site[key];
    default: return site.features[Number(key.split(".")[1])];
  }
}

// Prefer complete short quotes to truncating a qualification or changing a claim.
export function fitsSiteCard(line: string | undefined): line is string {
  return !!line && line.length <= 60 && line.split(/\s+/).length <= 10;
}

export function siteScript(site: SiteFacts, choices?: number[]) {
  const sources: Source[] = [];
  const used = new Set<string>();
  function add(key: Source) {
    const text = siteQuote(site, key);
    if (fitsSiteCard(text) && !used.has(text)) {
      sources.push(key);
      used.add(text);
      return true;
    }
    return false;
  }
  if (!add("headline") && !add("description") && !add("name"))
    throw new Error("Choose a page with a shorter product name or headline (up to 60 characters and 10 words).");
  const features = choices ?? site.features.map((_, i) => i);
  for (const i of features) {
    if (sources.length === 4) break;
    if (!add(reference.parse("features." + i)) && choices)
      throw new Error("Choose distinct, short feature sentences from the page.");
  }
  if (sources.length < 3)
    throw new Error("Please supply a page with two distinct short feature sentences (up to 60 characters and 10 words each).");
  add("description");
  if (!add("button") && !add("name"))
    throw new Error("Please supply a page with a short product name or call to action.");
  return sources;
}

export function siteStoryboard(
  material: Pick<SitePromo, "site" | "images" | "captureId">,
  format: "9:16" | "16:9",
  choices?: number[],
) {
  const sources = siteScript(material.site, choices);
  const title = siteLabel(material.site);
  if (siteAddress(material.site).length > 80) throw new Error("Choose a page with a shorter landing address.");
  return {
    version: 1, title, format, voice: { enabled: true, voiceId: "af_heart" },
    music: "none", sfx: "off",
    pack: { id: "explainer", version: 1, sitePromo: { ...material, sources } },
    scenes: sources.map((key, i) => {
      const line = siteQuote(material.site, key)!;
      return {
        type: i === 0 ? "hook" : i === sources.length - 1 ? "cta" : "statement",
        headline: line, narration: line,
      };
    }),
  };
}

export function siteLabel(site: SiteFacts) {
  if (site.name.length <= 48) return site.name;
  const host = new URL(site.url).hostname;
  if (host.length > 48) throw new Error("Choose a page with a shorter product name.");
  return host;
}

function siteAddress(site: SiteFacts) {
  return site.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** All visible copy is derived from evidence. No arbitrary page markup or remote media. */
export function siteEpisode(
  board: VideoStoryboard, promo: SitePromo,
  fail: (path: string, message: string) => never,
) {
  const { site, images, sources } = promo;
  if (!images) fail("/pack/sitePromo/images", "Load the original site.json or reopen this local capture in Studio.");
  if (board.pack?.id !== "explainer" || Object.keys(board.pack).some(k => !["sitePromo", "version", "id"].includes(k)))
    fail("/pack", "Use the explainer pack with sitePromo alone.");
  if (board.format === "1:1") fail("/format", "Use 9:16 or 16:9 for a website promo.");
  if (board.scenes.length !== sources.length || new Set(sources).size !== sources.length ||
    sources.filter(key => key.startsWith("features.")).length < 2)
    fail("/pack/sitePromo/sources", "Choose one distinct source per scene and at least two feature sentences.");
  const name = siteLabel(site);
  const address = siteAddress(site);
  if (address.length > 80) fail("/pack/sitePromo/site/url", "Use a shorter landing page address.");
  const portrait = board.format === "9:16";
  const scenes = board.scenes.map((scene, i) => {
    const key = sources[i]!;
    const text = siteQuote(site, key);
    if (!fitsSiteCard(text) || text !== scene.headline || text !== scene.narration || scene.staging)
      fail("/scenes/" + i, "Use only the exact short quote from site.json at site." + key + " for headline and narration.");
    const last = i === sources.length - 1;
    return {
      id: "s0" + (i + 1), slug: "site-" + (i + 1), format: "compose",
      lead: 0.18, tail: 0.22, hold: 24 / sources.length,
      lines: board.voice?.enabled === false ? [] : [{ text }],
      compose: {
        set: { type: "dark" }, steadyCamera: true, fadeIn: 0, fadeOut: 0,
        elements: [{
          type: "site-card", layer: "screen", name, text, portrait,
          logo: images.logo, picture: portrait ? images.phone : images.desktop,
          accent: site.colors[0] ?? "#35dec4", secondary: site.colors[1] ?? "#5471f8",
          step: i + 1, steps: sources.length, address: last ? address : undefined,
          still: board.reduceMotion ?? false,
        }],
      },
    };
  });
  return {
    version: 1, kind: "series-episode", series: "glimpse",
    episode: { mark: name, aspect: board.format, noCaps: scenes.map(s => s.id), letterbox: false },
    voice: { voiceId: board.voice?.voiceId ?? "af_heart", speed: board.voice?.speed ?? 1.04 },
    score: { musicVolume: 0, sfxVolume: 0 }, scenes,
  };
}
