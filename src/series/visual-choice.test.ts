import { expect, it } from "vitest";
import { composeSchema } from "./compose/schema";
import { compileSeries } from "./compile";
import { scriptBoard, splitScript } from "./script";
import { productionFindings } from "./production-review";
import { visualChoice, repeatedArt } from "./visual-choice";

it("changes composition, keeps the drawing and identifies repeated subjects and layouts", () => {
  const cards = splitScript("Make coffee.\n\nWatch the train.\n\nOpen a browser.");
  const { episode } = compileSeries(scriptBoard("Tour", "16:9", cards));
  const scenes = episode.scenes;
  expect(repeatedArt(scenes)).toEqual([]);
  expect(productionFindings(episode).filter((f) => f.rule === "episode-framing")).toEqual([]);
  for (const [i, scene] of scenes.entries()) {
    const pick = visualChoice(scene.compose, 0, "Tour", "", i, "")!;
    expect(pick.framing).toBe(["standard", "reverse", "focus"][i]);
    scene.compose = composeSchema.parse(pick.reframe("standard"));
  }
  expect(repeatedArt(scenes)).toMatchObject([{ index: 2 }]);
  expect(productionFindings(episode).some((f) => f.rule === "episode-framing")).toBe(true);
  expect(repeatedArt([scenes[0]!, scenes[1]!, scenes[0]!])[0]?.message).toContain("scene 1");
});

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
