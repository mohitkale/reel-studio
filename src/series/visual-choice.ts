import { z } from "zod";
import { suggestedVisual } from "./visual-suggestions";

const editable = z.looseObject({
  type: z.literal("recipe"),
  recipe: z.enum(["title-card", "definition", "versus", "steps"]),
  illustration: z.object({ subject: z.string() }).optional(),
  sub: z.string().optional(),
  title: z.string().optional(),
});
const composition = z.looseObject({ elements: z.array(z.unknown()) });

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
    choose(choice: string) {
      const replacement = choice === "suggested" ? suggested.compose.elements[0] :
        choice === "plain" ? base : { ...base, illustration: { subject: choice } };
      const layer = { ...replacement, in: start, out, layout, ...(accent ? { accent } : {}) };
      return { ...compose, elements: compose.elements.map((el, i) => i === index ? layer : el) };
    },
  };
}
