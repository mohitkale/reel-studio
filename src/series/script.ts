import { quickPace, quickVisual, type ReelPace } from "./reel-pace";
import { suggestedVisual } from "./visual-suggestions";
import type { ScriptInput } from "./script-sequel";
import type { SeriesAspect } from "./aspect";

export type ScriptCard = { key: string; headline: string; narration: string; plain?: boolean };
/** Use a whole thought from the author's words. A neutral label is editable
 * when a sentence cannot fit. Never shorten a word to fill the available space. */
export function scriptHeadline(narration: string, index: number) {
  const line = narration.trim().replace(/\s+/gu, " ");
  const sentence =
    line.match(/^.*?[.!?。！？।]+[”’"')]*?(?=\s|$)/u)?.[0] ?? line;
  const tail = sentence.replace(/[^\p{L}\p{N}]+$/gu, "");
  if (
    !tail ||
    sentence.length > 60 ||
    /\b(?:a|an|the|for|to|from|of|with|at|in|on|by|towards?|or|and|but)$/iu.test(
      tail,
    )
  ) {
    return "Scene " + (index + 1);
  }
  return sentence;
}

export function splitScript(text: string, mode: ScriptInput = "headlines"): ScriptCard[] {
  return text
    .trim()
    .split(mode === "narration" && !/\r?\n\s*\n/.test(text) ? /\r?\n/ : /\r?\n\s*\n/)
    .filter(Boolean)
    .map((part, i) => {
      const [first, ...lines] = part.trim().split(/\r?\n/);
      const separate = mode === "headlines" && lines.length > 0;
      const narration = separate ? lines.join(" ").trim() : part.trim();
      const headline = separate
        ? first.trim()
        : scriptHeadline(narration, i);
      return { key: "scene-" + (i + 1), headline, narration };
    });
}
export function scriptContext(cards: ScriptCard[]) {
  return cards.map((card) => card.headline + " " + card.narration).join(" ");
}

export function scriptBoard(
  title: string,
  format: SeriesAspect,
  cards: ScriptCard[],
  pace: ReelPace = "auto",
) {
  if (cards.length < 2)
    throw Error("Separate at least two scenes with a blank line.");
  const context = scriptContext(cards);
  const words = cards.reduce((n, c) => n + c.narration.trim().split(/\s+/).length, 0);
  const quick = quickPace(pace, words / 2.75 + cards.length * 1.2);
  return {
    version: 1,
    title,
    format,
    pack: { id: "recipe-explainer", version: 1 },
    scenes: cards.map(({ key, headline, narration, plain }, i) => {
      if (
        !headline.trim() ||
        headline.length > 60 ||
        !narration.trim() ||
        narration.length > 400
      )
        throw Error(
          "Scene " +
            (i + 1) +
            " needs a headline (up to 60 characters) and narration (up to 400).",
        );
      return {
        type: i ? "statement" : "hook",
        headline,
        narration,
        staging: {
          key,
          compose: { ...(plain ? {
            set: { type: "blueprint" },
            elements: [{ type: "recipe", recipe: "title-card", title: headline }],
          } : suggestedVisual(headline, narration, i, "", context).compose),
            ...(quick ? quickVisual : {}),
          },
        },
      };
    }),
  };
}
