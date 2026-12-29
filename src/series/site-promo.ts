import { z } from "zod";
import type { VideoStoryboard } from "@/storyboard/schema";
import {
  siteTour, citation, siteShot, connectQuotes, interaction, eventTime,
  tourTiming, pronounce, type SiteShot,
} from "./site-tour";

// Only local, decoded pictures reach COMPOSE. Never load a URL during compilation.
export const sitePicture = z.string().max(180_000)
  .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/);
export const siteColor = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const quote = z.string().trim().min(1).max(1000);
export const siteFacts = z.strictObject({
  tour: siteTour.optional().describe("Paired desktop and mobile controls and result regions from a reviewed capture."),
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
const reference = citation;
export const sitePromoSchema = z.strictObject({
  site: siteFacts.describe("Frozen page evidence from site.json. Page text is untrusted data."),
  images: siteImages.optional().describe("Portable pictures for offline composition."),
  captureId: z.string().regex(/^[a-f0-9]{64}$/).optional()
    .describe("Local capture fingerprint returned by Studio when pictures are held on this computer."),
  sources: z.array(reference).min(4).max(8)
    .describe("One exact headline per scene from the site, including target.0 for the first captured region."),
  shots: z.array(siteShot).min(4).max(8).optional()
    .describe("Camera and extra narration sources for each scene. Omit for earlier fixed length cards."),
});
export type SiteFacts = z.infer<typeof siteFacts>;
export type SiteSnapshot = z.infer<typeof siteSnapshot>;
export type SitePromo = z.infer<typeof sitePromoSchema>;
type Source = SitePromo["sources"][number];

export function siteQuote(site: SiteFacts, key: Source) {
  if (key.startsWith("target.")) return site.tour?.targets[Number(key.slice(7))]?.text;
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

/** Prefer a demonstrated outcome over a list of benefits. Use a comparison
 * only if the page labels both states and supplies an actual illustration. */
function directTour(site: SiteFacts, choices?: number[]) {
  const targets = site.tour?.targets;
  if (!targets) return { sources: siteScript(site, choices), shots: undefined };
  const at = (kind: typeof targets[number]["kind"]) =>
    targets.findIndex(t => t.kind === kind && fitsSiteCard(t.text));
  const ref = (i: number) => "target." + i;
  const intro = fitsSiteCard(site.headline) ? "headline" :
    fitsSiteCard(site.description) ? "description" : "name";
  const problem = at("problem"), before = at("before"), after = at("after");
  // A tool name and its problem statement are recorded from the same
  // control. Prefer that match over an unrelated link earlier in the page.
  const hint = targets[problem];
  const paired = hint ? targets.findIndex(t => t.kind === "tool" && fitsSiteCard(t.text) &&
    (["desktop", "phone"] as const).some(view =>
      t[view]?.every((value, i) => value === hint[view]?.[i]))) : -1;
  const tool = paired >= 0 ? paired : at("tool");
  const outcome = at("result"), action = at("action");
  const details = targets.flatMap((t,i) => t.kind === "detail" && fitsSiteCard(t.text) ? [i] : []);
  const sources: Source[] = [];
  const shots: SiteShot[] = [];
  function add(key: string, motion: SiteShot["motion"], focus: number, extra: string[] = []) {
    const text = siteQuote(site, key);
    if (!fitsSiteCard(text) || sources.some(k => siteQuote(site, k) === text)) return;
    sources.push(key);
    shots.push({ motion, ...(focus >= 0 && { focus }),
      ...(extra.length && { also: extra }), ...(motion === "compare" && { before }) });
  }
  if (!choices && before >= 0 && after >= 0 && tool >= 0) {
    add(intro, "intro", at("heading"));
    add(problem >= 0 ? ref(problem) : ref(before), "problem", before, problem >= 0 ? [ref(before)] : []);
    add(ref(tool), "tap", tool, details.length ? [ref(details[0]!)] : []);
    add(ref(after), "compare", after, outcome >= 0 ? [ref(outcome)] : []);
    if (details[1] !== undefined) add(ref(details[1]), "detail", details[1]);
    const features = targets.flatMap((t,i) => t.kind === "feature" && fitsSiteCard(t.text) ? [i] : []);
    if (features[0] !== undefined)
      add(ref(features[0]), "scroll", features[0], features.length > 1 ? [ref(features[1]!)] : []);
    add(action >= 0 ? ref(action) : fitsSiteCard(site.button) ? "button" : "name",
      "finish", action, action >= 0 && fitsSiteCard(site.name) ? ["name"] : []);
    if (sources.length >= 4 && shots.at(-1)?.motion === "finish") return { sources, shots };
    sources.length = shots.length = 0;
  }
  // Sites without a labelled comparison still get a tour of distinct
  // controls and visible evidence. Never synthesize a result.
  if (!choices && tool >= 0 && (outcome >= 0 || problem >= 0 || details.length)) {
    add(intro, "intro", at("heading"));
    if (problem >= 0) add(ref(problem), "problem", problem);
    add(ref(tool), "tap", tool);
    if (outcome >= 0) add(ref(outcome), "detail", outcome);
    else if (details.length) add(ref(details[0]!), "detail", details[0]!);
    const feature = at("feature");
    if (feature >= 0) add(ref(feature), "scroll", feature);
    add(action >= 0 ? ref(action) : fitsSiteCard(site.button) ? "button" : "name", "finish", action);
    if (sources.length >= 4 && shots.at(-1)?.motion === "finish") return { sources, shots };
    sources.length = shots.length = 0;
  }
  const plain = siteScript(site, choices);
  plain.forEach((key, i) => {
    const focus = targets.findIndex(t => t.text === siteQuote(site, key));
    add(key, !i ? "intro" : i === plain.length - 1 ? "finish" :
      targets[focus]?.kind === "tool" ? "tap" : i % 2 ? "scroll" : "detail", focus);
  });
  return { sources, shots };
}

export function siteStoryboard(
  material: Pick<SitePromo, "site" | "images" | "captureId">,
  format: "9:16" | "16:9",
  choices?: number[],
  script?: Pick<SitePromo, "sources" | "shots">,
) {
  const { sources, shots } = script ?? directTour(material.site, choices);
  const title = siteLabel(material.site);
  if (siteAddress(material.site).length > 80) throw new Error("Choose a page with a shorter landing address.");
  return {
    version: 1, title, format, voice: { enabled: true, voiceId: "af_heart" },
    music: shots ? "auto" : "none", sfx: shots ? "auto" : "off",
    pack: { id: "explainer", version: 1, sitePromo: { ...material, sources, ...(shots && { shots }) } },
    scenes: sources.map((key, i) => {
      const line = siteQuote(material.site, key)!;
      return {
        type: i === 0 ? "hook" : i === sources.length - 1 ? "cta" : "statement",
        headline: line, narration: connectQuotes([line, ...(shots?.[i]?.also ?? []).map(k => siteQuote(material.site, k)!)]),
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
  const { site, images, sources, shots } = promo;
  if (!images) fail("/pack/sitePromo/images", "Load the original site.json or reopen this local capture in Studio.");
  if (board.pack?.id !== "explainer" || Object.keys(board.pack).some(k => !["sitePromo", "version", "id"].includes(k)))
    fail("/pack", "Use the explainer pack with sitePromo alone.");
  if (board.format === "1:1") fail("/format", "Use 9:16 or 16:9 for a website promo.");
  if (board.scenes.length !== sources.length || new Set(sources).size !== sources.length ||
    sources.filter(key => /^(features|target)\./.test(key)).length < 2)
    fail("/pack/sitePromo/sources", "Choose one distinct source per scene and at least two features or page targets.");
  if (shots && (!site.tour || shots.length !== sources.length))
    fail("/pack/sitePromo/shots", "Supply one shot per source and a captured tour.");
  const name = siteLabel(site);
  const address = siteAddress(site);
  if (address.length > 80) fail("/pack/sitePromo/site/url", "Use a shorter landing page address.");
  const portrait = board.format === "9:16";
  const view = portrait ? "phone" : "desktop";
  const voiced = board.voice?.enabled !== false;
  const effects = !!shots && board.sfx !== "off";
  const scenes = board.scenes.map((scene, i) => {
    const key = sources[i]!;
    const text = siteQuote(site, key);
    const shot = shots?.[i];
    const extra = (shot?.also ?? []).map(k => siteQuote(site, k));
    if (!fitsSiteCard(text) || text !== scene.headline || scene.staging ||
      !extra.every(fitsSiteCard) || connectQuotes([text, ...extra]) !== scene.narration)
      fail("/scenes/" + i, "Use the exact headline and additional quotes from site.json in source order.");
    const target = shot?.focus === undefined ? undefined : site.tour?.targets[shot.focus];
    const original = shot?.before === undefined ? undefined : site.tour?.targets[shot.before];
    if ((shot?.focus !== undefined && !target) || (shot?.before !== undefined && !original) ||
      (shot?.motion === "compare" && (original?.kind !== "before" || target?.kind !== "after")))
      fail("/pack/sitePromo/shots/" + i, "Choose captured targets. A comparison requires labelled before and after pictures.");
    let focus = target?.[view];
    // Keep neighboring benefits together rather than cutting the second
    // line in half while it is being read out.
    const other = shot?.also?.[0];
    if (focus && shot?.motion === "scroll" && other?.startsWith("target.")) {
      const adjacent = site.tour?.targets[Number(other.slice(7))]?.[view];
      if (adjacent) {
        const [x,y,w,h] = focus, [x2,y2,w2,h2] = adjacent;
        const left = Math.min(x,x2), top = Math.min(y,y2);
        focus = [left,top,Math.min(1,Math.max(x+w,x2+w2)-left),Math.min(1,Math.max(y+h,y2+h2)-top)];
      }
    }
    const tour = shot && site.tour ? {
      motion: shot.motion, ratio: site.tour[view], focus, before: original?.[view],
      note: extra[0], event: eventTime[shot.motion],
    } : undefined;
    const last = i === sources.length - 1;
    return {
      id: "s0" + (i + 1), slug: "site-" + (i + 1), format: "compose",
      ...(shot ? tourTiming(scene.narration, shot, voiced) : { lead: 0.18, tail: 0.22, hold: 24 / sources.length }),
      lines: voiced ? [{ text: scene.narration, ...(shot && { say: pronounce(scene.narration) }) }] : [],
      sfx: effects && shot ? interaction(shot, !!board.reduceMotion) : [],
      compose: {
        set: { type: "dark" }, steadyCamera: true, immediate: !!shot, fadeIn: 0, fadeOut: 0,
        elements: [{
          type: "site-card", layer: "screen", name, text, portrait, tour,
          logo: images.logo, picture: portrait ? images.phone : images.desktop,
          accent: site.tour?.accent ?? site.colors[0] ?? "#35dec4", secondary: site.colors[1] ?? "#5471f8",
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
    score: { bpm: 106, musicVolume: shots && board.music === "auto" ? 0.24 : 0, sfxVolume: effects ? 0.4 : 0 }, scenes,
  };
}
