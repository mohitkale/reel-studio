// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { episodeSchema } from "../schema";
import { formatComposition } from "../formats";
import { RECIPE_NAMES, elementSchema, type RecipeElement } from "./schema";
import {
  explodeRecipes,
  expandRecipe,
  expandSceneRecipes,
  hasRecipes,
  recipeLayout,
} from "./recipes";

const demo = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/recipes-demo.json", "utf8")),
);
const recipes = demo.scenes.flatMap((s) =>
  (s.compose?.elements ?? [])
    .filter((e): e is RecipeElement => e.type === "recipe")
    .map((r) => ({ scene: s, r })),
);

describe("scene recipes", () => {
  it("the demo uses every recipe", () => {
    expect(new Set(recipes.map(({ r }) => r.recipe))).toEqual(
      new Set(RECIPE_NAMES),
    );
  });

  it("expands every recipe, in both layouts, to valid placed elements", () => {
    for (const { scene, r } of recipes)
      for (const layout of [1, 2] as const) {
        const els = expandRecipe(
          { ...r, layout },
          { id: scene.id, lines: scene.lines.length },
        );
        expect(els.length, `${r.recipe} ${layout}`).toBeGreaterThan(0);
        for (const e of els) {
          const parsed = elementSchema.safeParse(e);
          expect(
            parsed.success,
            `${r.recipe} layout ${layout}: ${JSON.stringify(parsed.error?.issues[0])}`,
          ).toBe(true);
          expect(e.type).not.toBe("recipe");
        }
      }
  });

  it("alternates the layout by scene, unless the recipe picks one", () => {
    expect(recipeLayout({}, "s04")).not.toBe(recipeLayout({}, "s05"));
    expect(recipeLayout({ layout: 1 }, "s04")).toBe(1);
  });

  it("spreads the parts over the lines and counts down from the last place", () => {
    const steps = expandRecipe(
      {
        type: "recipe",
        recipe: "ranked-list",
        layout: 1,
        countdown: true,
        items: [{ title: "One" }, { title: "Two" }, { title: "Three" }],
      },
      { id: "s01", lines: 3 },
    );
    const list = steps.find((e) => e.type === "list") as {
      items: Array<{ at: unknown }>;
    };
    expect(list.items.map((i) => i.at)).toEqual([
      { line: 2 },
      { line: 1 },
      { line: 0 },
    ]);
  });

  it("leaves scenes without recipes exactly as they are", () => {
    const ep = episodeSchema.parse(
      JSON.parse(readFileSync("examples/series/glimpse-s1e02.json", "utf8")),
    );
    for (const s of ep.scenes) {
      expect(hasRecipes(s)).toBe(false);
      expect(expandSceneRecipes(s)).toBe(s.compose);
    }
  });

  it("builds the expanded elements into the scene, never the recipe", () => {
    const scene = demo.scenes.find((s) => s.id === "s05")!; // versus, cards layout
    const html = formatComposition(scene)!;
    expect(html).not.toContain('"type":"recipe"');
    expect(html).toContain('"type":"cards"');
  });

  it("explodes in the editor to exactly what the build renders", () => {
    for (const scene of demo.scenes.filter((s) => s.compose)) {
      const r = explodeRecipes(scene);
      expect(r.problems).toEqual([]);
      expect(r.compose).toEqual(expandSceneRecipes(scene));
    }
    const bad = explodeRecipes({
      id: "s01",
      lines: [],
      compose: { elements: [{ type: "recipe", recipe: "quote" }] },
    });
    expect(bad.exploded).toBe(0);
    expect(bad.problems[0]).toMatch(/^elements\.0\.text/);
  });
});
