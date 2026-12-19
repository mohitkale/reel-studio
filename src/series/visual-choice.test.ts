import { expect, it } from "vitest";
import { composeSchema } from "./compose/schema";
import { visualChoice } from "./visual-choice";

it("swaps a saved illustration without rewriting cues, other layers or the undo source", () => {
  const before = composeSchema.parse({
    set: { type: "night" },
    elements: [
      { type: "kicker", label: "Demo" },
      { type: "recipe", recipe: "title-card", title: "Search", in: 0.2, illustration: { subject: "sports" } },
    ],
  });
  const picker = visualChoice(before, 1, "Search", "Open the browser.", 0, "")!;
  expect(picker.current).toBe("sports");
  for (const choice of ["plain", "suggested", "food"]) {
    const next = composeSchema.parse(picker.choose(choice));
    expect(next.elements[0]).toEqual(before.elements[0]);
    expect(next.elements[1]).toMatchObject({ title: "Search", in: 0.2 });
    if (choice === "plain") expect(next.elements[1]).not.toHaveProperty("illustration");
    else expect(next.elements[1]).toMatchObject({ illustration: { subject: choice === "food" ? "food" : "page-search" } });
  }
  expect(before.elements[1]).toMatchObject({ illustration: { subject: "sports" } });
  expect(visualChoice(before, 0, "Search", "", 0, "")).toBeUndefined();
});
