import type { SeriesFormat } from "./catalog";
function pack(
  id: string,
  name: string,
  description: string,
  guide: string,
  uses: string[],
  stories: [string, string, string],
  kind: "dialogue" | "facts" = "facts",
): SeriesFormat {
  return {
    id,
    name,
    description,
    guide,
    uses,
    family: kind === "dialogue" ? "stickman" : "explainer",
    aspects: ["9:16", "1:1", "16:9"],
    minutes: 2,
    fields: [],
    prompt: "series-" + id,
    optionalAssets: ["image"],
    examples: stories.map((id) => ({ id, thumb: { scene: "s01", at: 1.5 } })),
    compiler: {
      version: 1,
      kind,
      sample: stories[0],
      look: { set: "blueprint" },
    },
  };
}
export const storyPacks = [
  pack(
    "case-files",
    "Investigation and puzzle",
    "Follow an ordered trail of clues, pause and reveal the solution.",
    "Choose fiction, logic or sourced evidence. Link the solution to visible clue IDs and supply frozen original claims for an investigation.",
    ["ordered clues", "response hold", "source card"],
    ["case-lost-stamp", "case-shelf-order", "case-water-log"],
  ),
  pack(
    "everyday-comic",
    "Everyday comic",
    "Explore a choice through two speakers, an alternate outcome and a takeaway.",
    "Choose panels or character staging. Classify each scene as an opinion, dramatization or sourced evidence.",
    ["speaker bubbles", "timed reaction", "alternate choice"],
    ["comic-pencil", "comic-seat", "comic-meeting"],
    "dialogue",
  ),
  pack(
    "concept-notebook",
    "Business and concept notebook",
    "Explain a business model or an idea from local notes with a worked example.",
    "Use reviewed excerpts for quotes, label commentary and supply full-month plan counts and prices for a hypothetical ledger.",
    ["source excerpt", "worked example", "unit economics"],
    ["notebook-subscriptions", "notebook-buffer", "notebook-reversal"],
  ),
  pack(
    "scale-lab",
    "Science and scale lab",
    "Compare reference sizes or follow an illustrative particle across spoken model times.",
    "Supply measured lengths and units or a bounded particle seed, reference note and assumptions. Use reduced motion for discrete states.",
    ["unit legend", "scale zoom", "particle model"],
    ["scale-planets", "scale-workshop", "scale-particles"],
  ),
];
