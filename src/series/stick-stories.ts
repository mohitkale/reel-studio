import { hashSeed } from "@/video/variety";
import type { ComposeSpec } from "./compose/schema";
type Skit = Extract<ComposeSpec["elements"][number], { type: "skit" }>;
type Prop = NonNullable<Skit["props"]>[number];
type Gesture = NonNullable<Skit["do"]>[number];

export const stories = {
  workload: {
    terms: ["workload", "paperwork", "overwhelmed"],
    prop: "desk",
    fx: "shake",
    setup: "type",
    payoff: "panic",
    expression: "worried",
    visual: "papers",
  },
  "chain-reaction": {
    terms: ["domino", "chain reaction", "one small mistake"],
    prop: "sign",
    fx: "alarm",
    setup: "point",
    payoff: "fall",
    expression: "shocked",
    visual: "dominoes",
  },
  fork: {
    terms: ["two choices", "crossroads", "decision"],
    prop: "sign",
    fx: "glow",
    setup: "think",
    payoff: "shrug",
    expression: "confused",
    visual: "fork",
  },
  "works-here": {
    terms: ["works on my machine", "local build"],
    prop: "server",
    fx: "fire",
    setup: "type",
    payoff: "facepalm",
    expression: "worried",
    visual: "debug",
  },
  "recursive-door": {
    terms: ["recursion", "recursive"],
    prop: "door",
    fx: "open",
    setup: "wave",
    payoff: "think",
    expression: "confused",
    visual: "doors",
  },
  outage: {
    terms: ["outage", "server down", "downtime"],
    prop: "server",
    fx: "smoke",
    setup: "type",
    payoff: "panic",
    expression: "shocked",
  },
  "ship-it": {
    terms: ["launch", "deploy", "blast off"],
    prop: "rocket",
    fx: "launch",
    setup: "point",
    payoff: "celebrate",
    expression: "excited",
  },
  "access-denied": {
    terms: ["access denied", "locked out", "password"],
    prop: "padlock",
    fx: "alarm",
    setup: "type",
    payoff: "cross",
    expression: "angry",
  },
  backup: {
    terms: ["backup", "restore"],
    prop: "database",
    fx: "ok",
    setup: "think",
    payoff: "celebrate",
    expression: "happy",
  },
  "data-leak": {
    terms: ["data leak", "breach"],
    prop: "database",
    fx: "alarm",
    setup: "point",
    payoff: "panic",
    expression: "worried",
  },
  "lost-signal": {
    terms: ["offline", "disconnected", "no signal"],
    prop: "phone",
    fx: "off",
    setup: "wave",
    payoff: "shrug",
    expression: "confused",
  },
  "bug-hunt": {
    terms: ["debug", "bug hunt", "find the bug"],
    prop: "bug",
    fx: "shake",
    setup: "think",
    payoff: "point",
    expression: "smug",
  },
  overheating: {
    terms: ["overheat", "fan noise"],
    prop: "laptop",
    fx: "smoke",
    setup: "type",
    payoff: "jump",
    expression: "shocked",
  },
  "all-green": {
    terms: ["tests passed", "all green", "build passed"],
    prop: "laptop",
    fx: "ok",
    setup: "type",
    payoff: "celebrate",
    expression: "excited",
  },
  patch: {
    terms: ["security patch", "secure", "encrypt"],
    prop: "padlock",
    fx: "ok",
    setup: "point",
    payoff: "cross",
    expression: "smug",
  },
  "cloud-bill": {
    terms: ["cloud bill", "cloud costs"],
    prop: "cloud",
    fx: "alarm",
    setup: "think",
    payoff: "facepalm",
    expression: "shocked",
  },
  scaling: {
    terms: ["scale up", "traffic spike"],
    prop: "server",
    fx: "sparks",
    setup: "wave",
    payoff: "panic",
    expression: "worried",
  },
  "wrong-turn": {
    terms: ["wrong way", "wrong turn"],
    prop: "compass",
    fx: "shake",
    setup: "point",
    payoff: "shrug",
    expression: "confused",
  },
  "fresh-start": {
    terms: ["new beginning", "fresh start"],
    prop: "door",
    fx: "open",
    setup: "stand",
    payoff: "wave",
    expression: "happy",
  },
  "late-again": {
    terms: ["running late", "missed the bus"],
    prop: "car",
    fx: "drive",
    setup: "wave",
    payoff: "fall",
    expression: "sad",
  },
  promotion: {
    terms: ["promotion", "promoted"],
    prop: "trophy",
    fx: "glow",
    setup: "hold",
    payoff: "celebrate",
    expression: "excited",
  },
  windfall: {
    terms: ["jackpot", "windfall", "bonus"],
    prop: "money",
    fx: "rain",
    setup: "jump",
    payoff: "celebrate",
    expression: "excited",
  },
  "market-crash": {
    terms: ["crash", "market fell", "stock plunge"],
    prop: "chart",
    fx: "alarm",
    setup: "point",
    payoff: "fall",
    expression: "shocked",
  },
  growth: {
    terms: ["revenue", "growth", "sales"],
    prop: "chart",
    fx: "glow",
    setup: "type",
    payoff: "point",
    expression: "happy",
  },
  exam: {
    terms: ["exam", "quiz", "homework"],
    prop: "books",
    fx: "shake",
    setup: "think",
    payoff: "panic",
    expression: "worried",
  },
  breakthrough: {
    terms: ["breakthrough", "solution", "figured it out"],
    prop: "bulb",
    fx: "glow",
    setup: "think",
    payoff: "jump",
    expression: "excited",
  },
  burnout: {
    terms: ["burnout", "exhausted"],
    prop: "desk",
    fx: "smoke",
    setup: "type",
    payoff: "sit",
    expression: "sleepy",
  },
  caffeine: {
    terms: ["coffee", "caffeine"],
    prop: "coffee",
    fx: "shake",
    setup: "sit",
    payoff: "jump",
    expression: "excited",
  },
  patience: {
    terms: ["patience", "plant", "seedling"],
    prop: "plant",
    fx: "glow",
    setup: "sit",
    payoff: "stand",
    expression: "happy",
  },
  "bad-advice": {
    terms: ["bad advice", "misleading"],
    prop: "sign",
    fx: "alarm",
    setup: "point",
    payoff: "facepalm",
    expression: "angry",
  },
  "phone-call": {
    terms: ["ringing", "call me", "phone"],
    prop: "phone",
    fx: "shake",
    setup: "shrug",
    payoff: "point",
    expression: "shocked",
  },
  battery: {
    terms: ["battery", "low power"],
    prop: "battery",
    fx: "alarm",
    setup: "type",
    payoff: "facepalm",
    expression: "sad",
  },
  deadline: {
    terms: ["deadline", "time is up"],
    prop: "hourglass",
    fx: "alarm",
    setup: "sit",
    payoff: "panic",
    expression: "worried",
  },
  interview: {
    terms: ["interview", "job offer"],
    prop: "envelope",
    fx: "glow",
    setup: "cross",
    payoff: "wave",
    expression: "worried",
  },
  traffic: {
    terms: ["traffic jam", "commute"],
    prop: "car",
    fx: "shake",
    setup: "sit",
    payoff: "cross",
    expression: "angry",
  },
  storm: {
    terms: ["storm", "thunder", "rainstorm"],
    prop: "cloud",
    fx: "sparks",
    setup: "point",
    payoff: "jump",
    expression: "shocked",
  },
  "false-start": {
    terms: ["failed launch", "aborted"],
    prop: "rocket",
    fx: "smoke",
    setup: "celebrate",
    payoff: "shrug",
    expression: "confused",
  },
  payday: {
    terms: ["payday", "salary"],
    prop: "money",
    fx: "glow",
    setup: "type",
    payoff: "wave",
    expression: "smug",
  },
  "runner-up": {
    terms: ["second place", "runner up"],
    prop: "trophy",
    fx: "shake",
    setup: "wave",
    payoff: "cross",
    expression: "sad",
  },
  "unexpected-guest": {
    terms: ["knock", "visitor", "uninvited"],
    prop: "door",
    fx: "open",
    setup: "sit",
    payoff: "jump",
    expression: "shocked",
  },
} as const;
export type StoryId = keyof typeof stories;
export const storyIds = Object.keys(stories) as [StoryId, ...StoryId[]];

/** Locate the speaker of a matched phrase before picking a lead or a cue. */
export function storyLine(id: StoryId, lines: { text: string }[]) {
  return Math.max(
    0,
    lines.findIndex(({ text }) => {
      const normalized = " " + normalize(text) + " ";
      return stories[id].terms.some((term) =>
        normalized.includes(" " + normalize(term) + " "),
      );
    }),
  );
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function playStory(
  skit: Skit,
  id: StoryId,
  actor: string,
  still: boolean,
  accent?: { line: number; word?: string },
) {
  const story = stories[id];
  const lead = skit.cast.find((c) => c.id === actor)!;
  const x = typeof lead.at === "number" ? lead.at : 960;
  const center = x === 960 ? 1120 : 960;
  const props: Prop[] = (skit.props ??= []);
  const at = accent ?? 0.84;
  const prop: Prop = {
    kind: story.prop,
    x: center,
    scale: story.prop === "server" ? 0.65 : 0.82,
    in: still ? 0 : accent ? { ...accent, offset: -0.24 } : 0.22,
  };
  if (!still) prop.fx = [{ type: story.fx, at }];
  if (id === "fork") prop.text = "A  /  B";

  if (id === "bad-advice") prop.text = "TRUST ME";

  if (id === "works-here")
    props.push({
      kind: "laptop",
      x: x - 65,
      scale: 0.62,
      text: "OK",
      fx: still ? [] : [{ type: "ok", at: 0.32 }],
    });
  props.push(prop);
  if ("visual" in story) skit.metaphor = { kind: story.visual, x, still };
  const beats: Gesture[] = (skit.do ??= []);
  beats.push({
    who: actor,
    at: accent ? { line: accent.line, offset: -0.15 } : 0.12,
    pose: still ? "stand" : story.setup,
    look: center > x ? "right" : "left",
  });
  beats.push({
    who: actor,
    at: still ? 0 : accent ? { ...accent, offset: 0.14 } : 0.98,
    pose: still ? "stand" : story.payoff,
    expression: story.expression,
  });
  const other = skit.cast.find((c) => c.id !== actor);
  if (other && !still)
    beats.push({
      who: other.id,
      at: accent ? { ...accent, offset: 0.28 } : 1.32,
      pose: story.expression === "excited" ? "wave" : "think",
      look: actor,
      expression: story.expression === "excited" ? "happy" : "confused",
    });
}

export interface StoryChoice {
  scene: string;
  story?: StoryId;
  reason: string;
}
export function chooseStory(
  scene: string,
  text: string,
  seed: string | number,
): StoryChoice {
  const source = " " + normalize(text) + " ";
  const matches = storyIds
    .flatMap((story) =>
      stories[story].terms.flatMap((term) => {
        const key = normalize(term);
        if (!source.includes(" " + key + " ")) return [];
        // Prefer specific phrases. A stable scene seed breaks equally strong ties.
        return [
          {
            story,
            term,
            score: key.split(" ").length,
            tie: hashSeed([seed, scene, story].join("|")),
          },
        ];
      }),
    )
    .sort((a, b) => b.score - a.score || b.tie - a.tie);
  const best = matches[0];
  return best
    ? {
        scene,
        story: best.story,
        reason: "Matched “" + best.term + "” in the dialogue.",
      }
    : { scene, reason: "No matching phrase. Kept the existing performance." };
}
