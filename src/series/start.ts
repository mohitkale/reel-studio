/**
 * "What do you want to make?" (M9.1): pick a format from a few words when
 * the person does not pick one. Plain keyword rules, no AI: the first rule
 * whose words appear wins, else the recipe explainer (short, any aspect).
 */
import type { SeriesAspect } from "./aspect";
import { findSeriesFormat } from "./catalog";

const RULES: Array<{ format: string; words: RegExp }> = [
  { format: "stickman-skit", words: /\bstick[ -]?m[ae]n\b/i },
  {
    format: "count-and-find",
    words:
      /\bcount and find\b|^(?=.*\b(?:preschool|kids?|children|toddlers?)\b)(?=.*\bcount(?:ing)?\b)/i,
  },
  { format: "shapes-and-colours", words: /\bshapes? (?:and|&) colou?rs?\b/i },
  { format: "animal-friendship", words: /\banimal friendship\b/i },
  {
    format: "quiz",
    words:
      /\b(quiz|trivia|question|guess|would you rather|true or false|challenge)\b/i,
  },
  { format: "myth-fact", words: /\b(myths?|misconceptions?|true or not)\b/i },
  {
    format: "before-after",
    words: /\b(before and after|before\/after|transformation)\b/i,
  },
  { format: "pov", words: /\bpov\b/i },
  { format: "iceberg", words: /\biceberg\b/i },
  {
    format: "top-n",
    words:
      /\b(top \d+|top ten|top five|countdown|ranking|ranked|best \d+|did you know|fun fact|facts?)\b/i,
  },
  {
    format: "chat-story",
    words: /\b(chat|text(s|ing)?|messages?|conversation|dm|group chat)\b/i,
  },
  {
    format: "stickman-skit",
    words: /\b(skit|stick ?m[ae]n|sketch|comedy|scene between|characters?)\b/i,
  },
  {
    format: "story-narration",
    words: /\b(story|reddit|confession|aita|storytime)\b/i,
  },
  {
    format: "documentary",
    words: /\b(history|historical|documentary|century|war|ancient|\d{4}s?)\b/i,
  },
  {
    format: "data-race",
    words: /\b(race|over the years|by year|gdp|population|statistics|data)\b/i,
  },
  {
    format: "whiteboard",
    words: /\b(whiteboard|process|how .* works|step by step|steps|workflow)\b/i,
  },
  { format: "versus", words: /\b(vs\.?|versus|compared?|comparison)\b/i },
  {
    format: "calm",
    words:
      /\b(calm|motivation(al)?|quote|meditation|relax(ing)?|breath(e|ing)|affirmations?)\b/i,
  },
  {
    format: "explainer",
    words: /\b(explain(er)?|deep dive|episode|series)\b/i,
  },
];

export function suggestSeriesFormat(topic: string): string {
  return matchedTopicFormat(topic) ?? "recipe-explainer";
}

export function matchedTopicFormat(topic: string) {
  const words = topic.replace(/\s+/g, " ");
  return RULES.find((r) => r.words.test(words))?.format;
}

/** The aspect to use: the one asked for when the format supports it, else the format's first. */
export function startAspect(
  format: string,
  asked?: SeriesAspect,
): SeriesAspect {
  const f = findSeriesFormat(format);
  if (!f) return asked ?? "16:9";
  return asked && f.aspects.includes(asked) ? asked : f.aspects[0]!;
}
