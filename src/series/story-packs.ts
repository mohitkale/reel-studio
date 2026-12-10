import type { SeriesFormat } from "./catalog";
function pack(
  id: string,
  name: string,
  description: string,
  guide: string,
  uses: string[],
  stories: [string, string, string],
): SeriesFormat {
  return {
    id,
    name,
    description,
    guide,
    uses,
    family: "explainer",
    aspects: ["9:16", "1:1", "16:9"],
    minutes: 2,
    fields: [],
    prompt: "series-" + id,
    optionalAssets: ["image"],
    examples: stories.map((id) => ({ id, thumb: { scene: "s01", at: 1.5 } })),
    compiler: {
      version: 1,
      kind: "facts",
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
];
