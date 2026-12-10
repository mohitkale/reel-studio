// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { SERIES_FORMATS } from "./catalog";
import { RECIPE_NAMES, recipeSchema } from "./compose/schema";
import { SERIES_FORMS, buildFromForm, seriesFormsFor } from "./forms";
import { episodeSchema } from "./schema";

const root = "examples/series";
const read = (file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const formats =
  "explainer recipe-explainer teaser stickman-skit chat-story story-narration quiz top-n data-race iceberg whiteboard documentary calm versus before-after myth-fact pov building-blocks".split(
    " ",
  );
const recipes =
  "title-card big-number versus before-after myth-fact steps ranked-list timeline quote definition how-it-works chapter skit-with-diagram chat story quiz countdown fact race iceberg whiteboard dateline chronicle verse pov".split(
    " ",
  );

it("retains every v2 format and recipe, with a valid example and thumbnail scene", () => {
  expect(SERIES_FORMATS.map((f) => f.id)).toEqual(
    expect.arrayContaining(formats),
  );
  expect(RECIPE_NAMES).toEqual(expect.arrayContaining(recipes));
  for (const f of SERIES_FORMATS) {
    for (const ex of f.examples) {
      const ep = episodeSchema.parse(read(ex.id + ".json"));
      expect(
        ep.scenes.some((s) => s.id === ex.thumb.scene),
        ex.id,
      ).toBe(true);
    }
  }
});
it("loads every bundled Series episode and builds a valid episode from each form's sample columns", () => {
  for (const dir of [".", "voices"]) {
    for (const file of readdirSync(path.join(root, dir)).filter((f) =>
      f.endsWith(".json"),
    )) {
      const json = read(path.join(dir, file));
      expect(episodeSchema.safeParse(json).success, file).toBe(true);
    }
  }
  for (const form of SERIES_FORMS) {
    const row = Object.fromEntries(
      form.columns.map((col) => [col.key, col.example]),
    );
    const built = buildFromForm(form, row, read(form.example + ".json"));
    expect(built.issues, form.id).toEqual([]);
    expect(episodeSchema.safeParse(built.episode).success, form.id).toBe(true);
  }
});
it("locates an unknown recipe at its JSON path", () => {
  const raw = read("recipes-demo.json");
  const scene = raw.scenes.findIndex(
    (s: { compose?: { elements: { type: string }[] } }) =>
      s.compose?.elements[0]?.type === "recipe",
  );
  raw.scenes[scene].compose.elements[0].recipe = "unregistered";
  const result = episodeSchema.safeParse(raw);
  expect(result.error?.issues.map((i) => i.path.join("."))).toContain(
    `scenes.${scene}.compose.elements.0.recipe`,
  );
  expect(
    recipeSchema.safeParse(raw.scenes[scene].compose.elements[0]).success,
  ).toBe(false);
});

it("documents the same frames and authoring options shown by the Studio registry", () => {
  const guide = readFileSync("docs/SERIES.md", "utf8");
  for (const format of SERIES_FORMATS) {
    const row = guide
      .split("\n")
      .find((line) => line.startsWith("| " + format.id + " "));
    const cells = row?.split("|").map((cell) => cell.trim());
    expect(cells?.slice(1, 4)).toEqual([
      format.id,
      format.aspects.join(", "),
      seriesFormsFor(format.id)
        .map((form) => form.id)
        .join(", ") ||
        (format.fields.length ? "Outline planner" : "Edit an example"),
    ]);
  }
});
