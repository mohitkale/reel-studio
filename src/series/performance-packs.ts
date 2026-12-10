import type { SeriesFormat } from "./catalog";

export const performancePacks: SeriesFormat[] = [
  {
    id: "home-sitcom",
    name: "Home sitcom",
    mode: "dialogue",
    set: "home",
    description:
      "Two neighbours turn small household misunderstandings into a setup and a payoff.",
    stories: ["sitcom-toast", "sitcom-clock", "sitcom-note"],
  },
  {
    id: "shop-gag",
    name: "Silent shop gag",
    mode: "silent",
    set: "coffee-shop",
    description:
      "A shop-floor visual joke played in gestures, held objects and intertitles. Switch on narration for a voiced cut.",
    stories: ["gag-cup", "gag-phone", "gag-sign"],
  },
  {
    id: "classroom-ensemble",
    name: "Classroom ensemble",
    mode: "ensemble",
    set: "classroom",
    description:
      "A classroom exchange staged around its active speakers with reactions and room for the next turn.",
    stories: ["ensemble-fold", "ensemble-ruler", "ensemble-shadow"],
  },
].map((p) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  family: "stickman",
  aspects: ["9:16", "1:1", "16:9"],
  minutes: 1,
  examples: p.stories.map((id) => ({ id, thumb: { scene: "s02", at: 1 } })),
  fields: [],
  prompt: "series-stickman",
  optionalAssets: ["cast", "image"],
  uses: ["skit", p.mode, "local dialogue direction", "prop continuity"],
  compiler: {
    version: 1,
    kind: "dialogue",
    sample: p.stories[0]!,
    performance: p.mode as "dialogue" | "silent" | "ensemble",
    look: { set: p.set as "home" | "coffee-shop" | "classroom" },
  },
}));
