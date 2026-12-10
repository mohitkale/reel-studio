import type { SeriesFormat } from "./catalog";
import type { SeriesScene } from "./schema";

function preset(
  id: string,
  name: string,
  description: string,
  guide: string,
  stories: string[],
): SeriesFormat {
  return {
    id,
    name,
    description,
    guide,
    family: "explainer",
    aspects: ["9:16", "1:1", "16:9"],
    minutes: 2,
    fields: [],
    prompt: "series-" + id,
    uses: ["dated-history", "cutout-study", "split-comparison"],
    optionalAssets: ["image"],
    examples: stories.map((id) => ({ id, thumb: { scene: "s01", at: 2 } })),
    compiler: {
      version: 1,
      kind: "facts",
      sample: stories[0]!,
      look: { set: "blueprint" },
    },
  };
}
export const documentaryPacks = [
  preset(
    "history-archive",
    "History archive",
    "Reconstruct a change from dated records, an object and its consequences.",
    "Begin with a sourced sequence. Identify reconstructions and close with a before and after comparison.",
    ["archive-paper-trade", "archive-lamp-post", "archive-tide-bell"],
  ),
  preset(
    "biography-portrait",
    "Biography portrait",
    "Follow a maker through milestones, a dated object and the change it brought.",
    "Place the subject in a route or family. Use an object record to show their contribution.",
    ["portrait-ink-wheel", "portrait-star-index", "portrait-seed-bank"],
  ),
  preset(
    "geography-fieldbook",
    "Geography fieldbook",
    "Read a changing place through mapped evidence and a field object.",
    "Use ordered geographic stops or dated outlines and state the consequence of the change.",
    ["fieldbook-growing-city", "fieldbook-marsh", "fieldbook-orchard"],
  ),
];
export function documentaryLook(
  compose: NonNullable<SeriesScene["compose"]>,
  style: "vintage" | "editorial",
) {
  for (const el of compose.elements) {
    if ("history" in el) el.history.style = style;
    if (
      el.type === "editorial" ||
      (el.type === "recipe" && "source" in el && "headline" in el)
    )
      el.paperStyle = style;
  }
}
