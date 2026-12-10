// @vitest-environment node
import { it, expect } from "vitest";
import pencil from "../../examples/series/storyboards/comic-pencil.json";
import { compileSeries } from "./compile";
import { expandRecipe } from "./compose/recipes";
import { draftSceneTiming } from "./preview";

it("keeps dialogue, attribution, reaction and silence on the same lines across styles", () => {
  const board = structuredClone(pencil);
  const panel = compileSeries(board).episode;
  board.pack.comicStyle = "character";
  const character = compileSeries(board).episode;
  for (const [i, scene] of panel.scenes.entries()) {
    const other = character.scenes[i]!;
    expect(scene.lines).toEqual(other.lines);
    expect(draftSceneTiming(scene)).toEqual(draftSceneTiming(other));
    const recipe = scene.compose!.elements[0]!;
    if (recipe.type !== "recipe") throw Error("missing panels");
    const parts = expandRecipe(
      recipe,
      { id: scene.id, lines: scene.lines.length },
      0,
      "9:16",
    );
    const bubbles = parts.filter((e) => e.type === "quote");
    expect(bubbles.map((b) => b.text)).toEqual(scene.lines.map((l) => l.text));
    expect(bubbles.map((b) => b.in)).toEqual([{ line: 0 }, { line: 1 }]);
    expect(bubbles.map((b) => b.by)).toEqual(["Ana", "Bob"]);
    const reaction = parts.at(-1)!;
    expect(reaction.in).toEqual({ line: 1, at: "end" });
    expect(
      other.compose!.elements.find((e) => e.type === "skit")?.do?.at(-1)?.at,
    ).toEqual(reaction.in);
  }
});
it("requires the factual source and retains opinion or dramatization labels", () => {
  const scene = structuredClone(pencil.scenes[0]!);
  scene.staging.evidence.kind = "evidence";
  expect(() => compileSeries({ ...pencil, scenes: [scene] })).toThrow(
    /reviewed sources/,
  );
  expect(() =>
    compileSeries({
      ...pencil,
      pack: {
        ...pencil.pack,
        evidence: { version: 1, strict: true, sources: [], claims: [] },
      },
      scenes: [scene],
    }),
  ).toThrow();
  expect(
    compileSeries(pencil).episode.scenes[0]!.compose!.elements[0],
  ).toMatchObject({ label: "DRAMATIZATION" });
});
