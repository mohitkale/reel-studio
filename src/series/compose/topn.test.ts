// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import demo from "../../../examples/series/topn-demo.json";
import { SERIES_FRAMES } from "../aspect";
import { portraitCaptionBand } from "../platforms";
import { expandRecipe } from "./recipes";
import { recipeSchema } from "./schema";

interface Renderer {
  markup(element: unknown, prefix: string, helpers: unknown): string;
}
const ctx: { window: { COMPOSE_ELEMENTS?: { rank: Renderer } } } = { window: {} };
runInNewContext(readFileSync("src/series/compose/topn.js", "utf8"), ctx);

function countdown(scene: (typeof demo.scenes)[number], noCaps: boolean) {
  const recipe = recipeSchema.parse(scene.compose.elements[0]);
  const [rank] = expandRecipe(
    recipe,
    { id: scene.id, lines: scene.lines.length, noCaps },
    0,
    "9:16",
  );
  if (rank?.type !== "rank") throw Error("Expected a countdown");
  const root = document.createElement("div");
  root.innerHTML = ctx.window.COMPOSE_ELEMENTS!.rank.markup(rank, "demo", {
    esc: String,
    icon: String,
    color: () => "#fff",
  });
  const icon = root.querySelector<HTMLElement>("[data-ri]")!;
  expect(icon.textContent).toBe(rank.icon);
  expect(root.querySelector("[data-rx]")?.textContent).toBe(rank.text);
  return { rank, row: icon.parentElement! };
}

it("keeps all three countdown icons in the rank row above portrait captions", () => {
  for (const scene of demo.scenes.slice(0, 3)) {
    const { rank, row } = countdown(scene, false);
    const bottom = (rank.y! + rank.h!) * SERIES_FRAMES["9:16"].canvas.k;
    expect(bottom).toBeLessThanOrEqual(portraitCaptionBand().t);
    expect(row.style.display).toBe("flex");
    expect(row.querySelector("[data-rb]")).not.toBeNull();
    expect(row.querySelector("[data-rx]")).toBeNull();
  }
});

it("keeps the stacked icon when a portrait countdown has the full frame", () => {
  const { row } = countdown(demo.scenes[0]!, true);
  expect(row.querySelector("[data-rb]")).toBeNull();
  expect(row.previousElementSibling?.hasAttribute("data-rx")).toBe(true);
});
