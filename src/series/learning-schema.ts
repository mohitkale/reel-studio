import { z } from "zod";
const shape = z.enum(["star", "circle", "square", "triangle", "leaf"]);
const color = z.enum(["red", "blue", "green", "gold", "purple"]);
const target = z.strictObject({
  shape: shape.describe("Object shape."),
  color: color.describe("Object color."),
});
const label = z.string().trim().min(1).max(55);
export const learningSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("count").describe("Count and find."),
    object: target.describe("Repeated object."),
    count: z
      .number()
      .int()
      .min(1)
      .max(8)
      .describe("Number of objects displayed and spoken at reveal."),
  }),
  z.strictObject({
    kind: z.literal("shapes").describe("Shapes and colors."),
    objects: z.array(target).min(2).max(5).describe("Shapes to inspect."),
    answer: z.number().int().min(0).max(4).describe("Index of the answer."),
  }),
  z.strictObject({
    kind: z.literal("choice").describe("Gentle story choice."),
    choices: z
      .array(
        z.strictObject({
          label: label.describe("Choice to read aloud."),
          ending: z.string().min(1).max(160).describe("Original ending."),
        }),
      )
      .min(2)
      .max(3)
      .describe("Possible paths."),
    selected: z
      .number()
      .int()
      .min(0)
      .max(2)
      .describe("Choice saved in the local storyboard."),
  }),
]);
export type Activity = z.infer<typeof learningSchema>;
