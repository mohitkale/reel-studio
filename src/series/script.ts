import type { SeriesAspect } from "./aspect";

export type ScriptCard = { key: string; headline: string; narration: string };
export function splitScript(text: string): ScriptCard[] {
  return text
    .trim()
    .split(/\r?\n\s*\n/)
    .filter(Boolean)
    .map((part, i) => {
      const [first, ...lines] = part.trim().split(/\r?\n/);
      const narration = lines.length ? lines.join(" ").trim() : first.trim();
      const headline = lines.length
        ? first.trim()
        : narration.split(/\s+/).slice(0, 6).join(" ").slice(0, 60);
      return { key: "scene-" + (i + 1), headline, narration };
    });
}
export function scriptBoard(
  title: string,
  format: SeriesAspect,
  cards: ScriptCard[],
) {
  if (cards.length < 2)
    throw Error("Separate at least two scenes with a blank line.");
  return {
    version: 1,
    title,
    format,
    pack: { id: "recipe-explainer", version: 1 },
    scenes: cards.map(({ key, headline, narration }, i) => {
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
        staging: { key },
      };
    }),
  };
}
