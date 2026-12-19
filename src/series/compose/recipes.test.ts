// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { episodeSchema } from "../schema";
import { formatComposition } from "../formats";
import {
  PACK_RECIPES,
  RECIPE_NAMES,
  elementSchema,
  type RecipeElement,
} from "./schema";
import { SERIES_FRAMES, skitPlacement } from "../aspect";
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
  it("only reserves portrait caption space when a scene has visible narration", () => {
    const scene = {
      id: "s01",
      lines: [{ text: "Close the tab." }],
      compose: {
        elements: [{ type: "recipe", recipe: "title-card", title: "Tabs", illustration: { subject: "tech" } }],
      },
    };
    const visible = expandSceneRecipes(scene, "9:16");
    const hidden = expandSceneRecipes(scene, "9:16", [scene.id]);
    expect(hidden).not.toEqual(visible);
    expect(hidden).toEqual(expandSceneRecipes({ ...scene, lines: [] }, "9:16"));
    expect(explodeRecipes(scene, "9:16", true).compose).toEqual(hidden);
    for (const aspect of ["16:9", "1:1"] as const) {
      expect(expandSceneRecipes(scene, aspect)).toEqual(expandSceneRecipes(scene, aspect, [scene.id]));
    }
  });

  it("the demo uses every recipe (but the skit, which needs a cast, and the packs', which have their own examples)", () => {
    expect(new Set(recipes.map(({ r }) => r.recipe))).toEqual(
      new Set(
        RECIPE_NAMES.filter(
          (n) =>
            n !== "skit-with-diagram" &&
            !(PACK_RECIPES as readonly string[]).includes(n),
        ),
      ),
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

describe("skit-with-diagram", () => {
  const pilot = episodeSchema.parse(
    JSON.parse(readFileSync("examples/series/stickman-pilot.json", "utf8")),
  );
  const hand = pilot.scenes.find((s) => s.id === "s02")!;
  const recipe: RecipeElement = {
    type: "recipe",
    recipe: "skit-with-diagram",
    title: "How a page loads",
    boxes: [
      { text: "Browser", sub: "asks for the page" },
      { text: "Server", sub: "builds it" },
      { text: "Database", shape: "cylinder", sub: "holds the data" },
    ],
    cast: [{ id: "ana" }, { id: "bob", expression: "confused" }],
  };
  const scene = { ...hand, compose: { ...hand.compose!, elements: [recipe] } };

  it("expands to a heading, a diagram and a skit whose explainer points at each box", () => {
    for (const layout of [1, 2] as const) {
      const els = expandRecipe(
        { ...recipe, layout },
        { id: "s02", lines: hand.lines.length },
      );
      for (const e of els)
        expect(elementSchema.safeParse(e).success).toBe(true);
      const diagram = els.find((e) => e.type === "diagram") as {
        nodes: Array<{ x: number; y: number; w: number; h: number }>;
      };
      const skit = els.find((e) => e.type === "skit") as {
        cast: Array<{ id: string; at: number }>;
        do: Array<{ who: string; pose: string; target?: [number, number] }>;
      };
      expect(skit.cast.map((c) => c.id)).toEqual(["ana", "bob"]);
      const points = skit.do.filter((d) => d.pose === "point");
      expect(points.map((d) => d.target)).toEqual(
        diagram.nodes.map((n) => [n.x + n.w / 2, n.y + n.h / 2]),
      );
      expect(skit.do.at(-1)!.pose).toBe("stand");
    }
  });

  it("aims at where the boxes end up in a tall frame", () => {
    const els = expandRecipe(recipe, { id: "s02", lines: 4 }, 0, "9:16");
    const diagram = els.find((e) => e.type === "diagram") as {
      nodes: Array<{ x: number; y: number; w: number; h: number }>;
    };
    const skit = els.find((e) => e.type === "skit") as {
      do: Array<{ target?: [number, number] }>;
    };
    const p = skitPlacement("9:16", 820);
    const n = diagram.nodes[0]!;
    const [tx, ty] = skit.do[0]!.target!;
    // the box's centre on the frame, and the target on the frame, agree
    expect(p.x + tx * p.k).toBeCloseTo(
      p.screen!.x + (n.x + n.w / 2) * p.screen!.k,
      -1,
    );
    expect(p.y + ty * p.k).toBeCloseTo(
      p.screen!.y + (n.y + n.h / 2) * p.screen!.k,
      -1,
    );
    expect(SERIES_FRAMES["9:16"].w).toBe(1080);
  });

  it("is under a third of the size of the same scene by hand", () => {
    const visuals = (s: { compose?: unknown }) =>
      JSON.stringify(s.compose).length;
    expect(visuals(scene) / visuals(hand)).toBeLessThan(1 / 3);
    expect(formatComposition(scene)).toContain('"type":"skit"');
  });
});

it.each(["9:16", "1:1"] as const)(
  "keeps full timeline labels on %s cards",
  (aspect) => {
    const cards = expandRecipe(
      {
        type: "recipe",
        recipe: "timeline",
        layout: 2,
        events: [
          { when: "Morning", title: "Walk the pier" },
          { when: "Afternoon", title: "Visit the market" },
          { when: "2035", title: "A later trip" },
        ],
      },
      { id: "s02", lines: 3 },
      0,
      aspect,
    );
    expect(cards).toMatchObject([
      {
        type: "cards",
        items: [
          { title: "Morning · Walk the pier" },
          { title: "Afternoon · Visit the market" },
          { title: "2035 · A later trip" },
        ],
      },
    ]);
  },
);
