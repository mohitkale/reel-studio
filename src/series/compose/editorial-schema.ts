import { z } from "zod";
export const editorialTreatments = [
  "paper-collage",
  "document-markup",
  "quote-highlight",
  "chart-annotation",
  "split-comparison",
  "cutout-study",
] as const;
export type EditorialTreatment = (typeof editorialTreatments)[number];
const text = z.string().trim().min(1);
export const editorialContent = z.object({
  headline: text.max(70),
  paperStyle: z.enum(["vintage", "editorial"]).optional(),
  caption: text.max(120).optional(),
  source: text.max(90),
  excerpt: text.max(240).optional(),
  highlight: text.max(100).optional(),
  items: z
    .array(
      z.object({
        label: text.max(40),
        text: text.max(100).optional(),
        value: z.number().min(0).max(1e9).optional(),
        unit: text.max(16).optional(),
      }),
    )
    .max(3)
    .optional(),
});
type Content = z.infer<typeof editorialContent>;
export function checkEditorial(
  kind: EditorialTreatment,
  c: Content,
  ctx: z.RefinementCtx,
) {
  const error = (path: string, message: string) =>
    ctx.addIssue({ code: "custom", path: [path], message });
  if (["document-markup", "quote-highlight"].includes(kind) && !c.excerpt)
    error("excerpt", "Supply the verbatim source excerpt.");
  if (c.highlight && (!c.excerpt || !c.excerpt.includes(c.highlight)))
    error(
      "highlight",
      "Use an exact, case-sensitive substring of the supplied excerpt.",
    );
  if (kind === "quote-highlight" && !c.highlight)
    error("highlight", "Choose the exact words to highlight.");
  if (kind === "split-comparison" && c.items?.length !== 2)
    error("items", "Supply the two sides of the comparison.");
  if (
    kind === "chart-annotation" &&
    (!c.items?.length ||
      c.items.some((i) => i.value === undefined || !i.unit) ||
      new Set(c.items.map((i) => i.unit)).size !== 1)
  )
    error("items", "Supply numeric values in the same stated unit.");
}
