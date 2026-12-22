/**
 * "What do you want to make?" (M9.1): pick a format from a few words when
 * the person does not pick one. Plain keyword rules, no AI: the first rule
 * whose words appear wins, else the recipe explainer (short, any aspect).
 */
import type { SeriesAspect } from "./aspect";
import { findSeriesFormat } from "./catalog";

const geoTopic =
  /\b(geo[ -]?stor(?:y|ies)|atlas|map(?:s|ped|ping)?|globe|cartograph(?:y|ic)|flight path|trade route)\b/i;
export function isGeoTopic(topic: string) {
  return (
    geoTopic.test(topic) &&
    !/\b(geography fieldbook|travel guide|history archive|chart)\b/i.test(topic)
  );
}

export function shortFormTopic(topic: string) {
  if (/\b(memes?|reaction clips?)\b/i.test(topic)) return "meme";
  if (/\b((?:tech|AI|software|app|chatgpt|coding|browser)[ -](?:demo|walkthrough|tutorial|tips?|shortcuts?)|screen record(?:ing)?s?|keyboard shortcuts?)\b/i.test(topic)) return "tutorial";
  if (/\b(motivation(?:al)?|workout|fitness montage)\b/i.test(topic) && !/\b(meditation|calm)\b/i.test(topic)) return "montage";
  if (/\b(reddit|storytime|aita|horror story)\b/i.test(topic)) return "story";
  if (/\b(whiteboard|stick[ -]?figures?)\b/i.test(topic)) return /\bwhiteboard\b/i.test(topic) ? "board" : "stick";
}

const RULES: Array<{ format: string; words: RegExp }> = [
  {
    format: "cinematic-edits",
    words:
      /\b(cinematic edits?|vinyl to saturn|beat[- ]sync(?:ed)? (?:edits?|montage))\b/i,
  },
  { format: "geography-fieldbook", words: /\bgeography fieldbook\b/i },
  { format: "history-archive", words: /\bhistory archive\b/i },
  { format: "data-race", words: /\bchart\b/i },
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
  if (isGeoTopic(topic))
    return /weather|change over time|growth|historic/i.test(topic)
      ? "geo-change"
      : "geo-stories";
  const short = shortFormTopic(topic);
  if (short) return {
    meme: "pov", tutorial: "whiteboard", story: "story-narration",
    board: "whiteboard", stick: "stickman-skit", montage: "calm",
  }[short];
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
