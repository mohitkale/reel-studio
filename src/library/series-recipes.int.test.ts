import { it, expect, vi } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { recipeQuery } from "@/series/recipe-query";
import { recipeCatalog, readRecipe, assertRecipeIds } from "./series-recipes";
import { SERIES_FORMATS } from "@/series/catalog";
import { featuredRecipes } from "@/series/recipe-query";
it("indexes all three examples for every existing pack and the featured recipes offline", () => {
  const page = recipeCatalog({});
  expect(page.issues).toEqual([]);
  expect(page.total).toBe(3 * SERIES_FORMATS.length + featuredRecipes.length);
  for (let offset = 0; offset < page.total; offset += 20)
    for (const card of recipeCatalog({ offset, limit: 20 }).items)
      expect(recipeQuery.parse({ id: card.id }).id).toBe(card.id);
  expect(page.items.map((s) => s.id)).toEqual(featuredRecipes);
  expect(recipeCatalog({ offset: 1, limit: 2 }).items.map((s) => s.id)).toEqual(
    featuredRecipes.slice(1, 3),
  );
  const match = recipeCatalog({
    aspect: "9:16",
    cast: "yes",
    sound: "silent",
    media: "video",
    intent: "promo",
  });
  expect(match.items.map((s) => s.id)).toEqual(["promo-before-after"]);
  expect(recipeCatalog({ intent: "zzMissingRecipe" }).total).toBe(0);
  expect(readRecipe("promo-reveal").summary.credit).toBeTruthy();
  expect(() => readRecipe("stale")).toThrow(/installed/);
  expect(() => assertRecipeIds(["a", "a"])).toThrow(/Duplicate/);
}, 60000);
it("reports missing previews without hiding valid JSON and identifies stale paths", ({
  onTestFinished,
}) => {
  const dir = mkdtempSync(path.join(tmpdir(), "recipe-test-"));
  const rel = "examples/series/gallery/explainer/lantern-walk.json";
  mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  copyFileSync(rel, path.join(dir, rel));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  onTestFinished(() => {
    cwd.mockRestore();
    rmSync(dir, { recursive: true, force: true });
  });
  const result = recipeCatalog({ id: "explainer-lantern-walk" });
  expect(result.items[0]?.poster).toBeNull();
  expect(result.issues[0]).toContain("Rebuild");
  expect(recipeCatalog({ id: "promo-reveal" }).issues[0]).toContain("Restore");
});

it("pins playable media and line jumps to actual rendered scenes", async () => {
  const { readFileSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  for (const id of featuredRecipes) {
    const { summary: s } = readRecipe(id);
    expect(s.timing).toBe("rendered");
    expect(s.prompt).toContain(id);
    expect(
      createHash("sha256")
        .update(readFileSync("public" + s.preview!.url))
        .digest("hex"),
    ).toBe(s.preview!.sha256);
    for (const beat of s.beats) {
      expect(beat.start + beat.duration).toBeLessThanOrEqual(
        s.preview!.duration + 0.1,
      );
      for (const line of beat.lines) {
        expect(line.at).toBeGreaterThanOrEqual(beat.start);
        expect(line.at).toBeLessThan(beat.start + beat.duration);
      }
    }
  }
});
