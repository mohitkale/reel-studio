import type { Activity } from "./learning-schema";
import original from "../../examples/series/characters/bundled.json";
import { characterBundleSchema } from "./character";
import { mappedRig } from "./rig";
import type { SeriesFormat } from "./catalog";
const descriptions = [
  [
    "count-and-find",
    "Count and find",
    "Count original shapes with Moss and Pip.",
    ["count-stars", "count-leaves", "count-circles"],
    "count",
  ],
  [
    "shapes-and-colours",
    "Shapes and colours",
    "Find and name a shape and its colour.",
    ["shape-garden", "shape-window", "shape-flag"],
    "shapes",
  ],
  [
    "animal-friendship",
    "Animal friendship",
    "Share an original animal story with an answer hold and a chosen ending.",
    ["friends-bridge", "friends-seed", "friends-rain"],
    "choice",
  ],
] as const;
export const learningPacks: SeriesFormat[] = descriptions.map(
  ([id, name, description, stories, activity]) => ({
    id,
    name,
    description,
    family: "stickman",
    aspects: ["9:16", "1:1", "16:9"],
    minutes: 1,
    fields: [],
    uses: ["preschool learning", activity, "original local characters"],
    optionalAssets: ["cast", "image"],
    examples: stories.map((id) => ({ id, thumb: { scene: "s02", at: 1 } })),
    prompt: "series-stickman",
    compiler: {
      version: 1,
      kind: "dialogue",
      sample: stories[0],
      activity,
      look: { set: "home" },
    },
  }),
);
export const bundledAnimals = original.map((b) =>
  characterBundleSchema.parse(b),
);
export const animalCast = bundledAnimals.map((b, i) => ({
  id: b.name.toLowerCase(),
  name: b.name,
  voiceId: i ? "am_michael" : "af_heart",
  rig: mappedRig(b),
  color: i ? "#C76427" : "#287E63",
  appearance: undefined,
}));
export function learningAnswer(a: Activity): string {
  if (a.kind === "count")
    return (
      "There " +
      (a.count === 1
        ? "is one " + a.object.shape
        : "are " +
          [
            "zero",
            "one",
            "two",
            "three",
            "four",
            "five",
            "six",
            "seven",
            "eight",
          ][a.count] +
          " " +
          (a.object.shape === "leaf" ? "leaves" : a.object.shape + "s")) +
      "."
    );
  if (a.kind === "shapes") {
    const found = a.objects[a.answer];
    if (!found) throw new Error("answer: Choose an object shown.");
    return "The " + found.color + " " + found.shape + ".";
  }
  const picked = a.choices[a.selected];
  if (!picked) throw new Error("selected: Choose an available story path.");
  return picked.ending;
}
