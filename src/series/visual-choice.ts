import { z } from "zod";
import { searchWord, suggestedVisual } from "./visual-suggestions";

const editable = z.looseObject({
  type: z.literal("recipe"),
  recipe: z.enum(["title-card", "definition", "versus", "steps"]),
  illustration: z.looseObject({
    subject: z.string(), framing: z.enum(["reverse", "focus"]).optional(),
  }).optional(),
  sub: z.string().optional(),
  title: z.string().optional(),
});
const composition = z.looseObject({ elements: z.array(z.unknown()) });

export function repeatedArt(scenes: { compose?: unknown }[]) {
  const seen = new Map<string, number>();
  const warnings: { index: number; message: string }[] = [];
  let previous: string | undefined;
  let run = 0;
  scenes.forEach((scene, index) => {
    const layers = composition.safeParse(scene.compose).data?.elements;
    const art = layers?.map((item) => editable.safeParse(item).data?.illustration).find(Boolean);
    const frame = art?.framing ?? "standard";
    run = !art ? 0 : frame === previous ? run + 1 : 1;
    previous = frame;
    if (!art) return;
    const other = seen.get(art.subject);
    if (other !== undefined && index - other <= 2)
      warnings.push({ index, message: "Same illustration as scene " + (other + 1) });
    else if (run > 2)
      warnings.push({ index, message: run + " similar layouts in a row" });
    seen.set(art.subject, index);
  });
  return warnings;
}

/** Replace just the selected layout. Other layers, cues and the set stay put. */
export function visualChoice(raw: unknown, index: number, title: string, spoken: string, position: number, context: string) {
  const compose = composition.safeParse(raw).data;
  const original = editable.safeParse(compose?.elements[index]).data;
  if (!compose || !original || !title.trim() || title.length > 60) return;
  const suggested = suggestedVisual(title, spoken, position, "", context);
  const { accent, in: start, out, layout, kicker } = original;
  const base = { type: "recipe", title, recipe: "title-card", kicker };
  return {
    current: original.illustration?.subject ?? (original.recipe === "title-card" ? (original.sub ? original.title : "Headline") : original.recipe),
    label: suggested.label,
    framing: original.illustration && (original.illustration.framing ?? "standard"),
    reframe(framing: string) {
      const layer = { ...original, illustration: {
        ...original.illustration, framing: framing === "standard" ? undefined : framing,
      } };
      return { ...compose, elements: compose.elements.map((el, i) => i === index ? layer : el) };
    },
    choose(choice: string) {
      const query = choice === "page-highlight" ? searchWord(spoken) : undefined;
      const replacement = choice === "suggested" ? suggested.compose.elements[0] :
        choice === "plain" ? base : { ...base, illustration: { subject: choice, ...(query ? { query } : {}) } };
      const layer = { ...replacement, in: start, out, layout, ...(accent ? { accent } : {}) };
      return { ...compose, elements: compose.elements.map((el, i) => i === index ? layer : el) };
    },
  };
}
