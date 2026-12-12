import type { SeriesFormat } from "./catalog";

function collection(
  id: string,
  name: string,
  description: string,
  stories: string[],
): SeriesFormat {
  return {
    id,
    name,
    description,
    guide:
      "Ask a question, show what the viewer can learn from the map and end with the answer. Use staging.map for the offline atlas. Supply original citations or label the observations fictional. Never invent a missing observation.",
    family: "explainer",
    aspects: ["9:16", "1:1", "16:9"],
    minutes: 0.25,
    fields: [],
    optionalAssets: ["table", "image"],
    prompt: "series-recipes",
    examples: stories.map((id) => ({ id, thumb: { scene: "s01", at: 3 } })),
    uses: ["vector-map", "geo-map", "dated-history"],
    compiler: {
      kind: "facts",
      version: 1,
      sample: stories[0]!,
      look: { set: "blueprint", accent: "#53deca" },
    },
  };
}
export const geoPacks = [
  collection(
    "geo-stories",
    "Geo Stories",
    "Trace a flight on a globe, follow a route or compare regions on an offline map.",
    ["geo-fold", "geo-night-mail", "geo-crowd"],
  ),
  collection(
    "geo-change",
    "Geo Stories · Change over time",
    "Show how weather, a border or a city changed on a shared scale. The examples include fictional local observations.",
    ["geo-weather", "geo-dispute", "geo-bridge"],
  ),
];
