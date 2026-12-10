import type { ComposeSpec } from "./compose/schema";

type Element = ComposeSpec["elements"][number];

export function comicElements(
  style: "panels" | "character",
  headline: string,
  classification: string,
  lines: { text: string; who?: string }[],
  cast: { id: string; name: string }[],
  skit: Extract<Element, { type: "skit" }>,
): Element[] {
  const speaker = (id?: string) => cast.find((c) => c.id === id)?.name ?? "";
  const heading: Element = {
    type: "title",
    text: headline,
    kicker: classification.toUpperCase(),
    x: 960,
    y: 96,
    w: 1550,
    size: 60,
    anchor: "center",
  };
  if (style === "character") return [skit, heading];

  const listener = skit.do?.at(-1);
  return [
    {
      type: "recipe",
      recipe: "comic-panels",
      headline,
      label: classification.toUpperCase(),
      turns: lines.map((l) => ({ by: speaker(l.who), text: l.text })),
      reaction:
        speaker(listener?.who) +
        (listener?.pose === "celebrate" ? " smiles." : " pauses."),
    },
  ];
}
