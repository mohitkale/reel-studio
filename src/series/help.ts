/**
 * Inline help (M9.6): every compose element, scene recipe and format with its
 * fields, a JSON snippet from its first use in the bundled examples, and where
 * a frame of that scene is (a tile of the visual-regression sheet).
 */
import { z } from "zod";

import { elementSchema, recipeSchema } from "./compose/schema";

export interface SeriesHelpSource {
  example: string;
  scene: string;
}

export interface SeriesHelpEntry {
  kind: "element" | "recipe" | "format";
  name: string;
  /** Its own fields (the ones every element shares are left out). */
  fields: string[];
  /** JSON to paste: the element, the recipe element, or a scene of the format. */
  snippet: string | null;
  from: SeriesHelpSource | null;
}

type Json = {
  const?: unknown;
  properties?: Record<string, Json>;
};
type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const propsOf = (o: z.ZodType): Record<string, Json> =>
  (z.toJSONSchema(o, { io: "input", unrepresentable: "any" }) as Json)
    .properties ?? {};

/** Every element type and recipe, with their own fields, from the schema. */
export function seriesHelpShapes(): {
  elements: Array<{ name: string; fields: string[] }>;
  recipes: Array<{ name: string; fields: string[] }>;
} {
  const options = (
    elementSchema as unknown as {
      options: Array<z.ZodType & { shape?: unknown }>;
    }
  ).options.filter((o) => o.shape !== undefined);
  const shapes = options.map(propsOf);
  const common = new Set(
    Object.keys(shapes[0] ?? {}).filter((k) => shapes.every((s) => k in s)),
  );
  const elements = shapes.map((s) => ({
    name: String(s.type?.const ?? "?"),
    fields: Object.keys(s).filter((k) => k !== "type" && !common.has(k)),
  }));
  const shared = new Set(["type", "recipe", "in", "out", "layout", "accent"]);
  const recipes = recipeSchema.options.map((o) => {
    const p = propsOf(o);
    return {
      name: String(p.recipe?.const ?? "?"),
      fields: Object.keys(p).filter((k) => !shared.has(k)),
    };
  });
  // the recipe element itself is listed with the recipes
  return { elements: elements.filter((e) => e.name !== "recipe"), recipes };
}

/** A scene as a snippet: what makes it, not its timing or sound. */
function sceneSnippet(scene: Loose): Loose {
  const keep = ["id", "slug", "format", "lines", "data", "compose"];
  return Object.fromEntries(
    Object.entries(scene).filter(([k]) => keep.includes(k)),
  );
}

/**
 * The catalog: each element, recipe and format with the first use found in
 * `examples` (in the order given), as pretty JSON.
 */
export function seriesHelpCatalog(
  examples: Array<{ id: string; json: unknown }>,
  formats: Array<{ id: string; name: string; examples: string[] }>,
): SeriesHelpEntry[] {
  const { elements, recipes } = seriesHelpShapes();
  const firstElement = new Map<string, { el: Loose; from: SeriesHelpSource }>();
  const firstRecipe = new Map<string, { el: Loose; from: SeriesHelpSource }>();
  const scenes = new Map<string, Loose>();
  for (const ex of examples) {
    const list =
      isObj(ex.json) && Array.isArray(ex.json.scenes) ? ex.json.scenes : [];
    for (const scene of list) {
      if (!isObj(scene)) continue;
      const from = { example: ex.id, scene: String(scene.id) };
      scenes.set(`${ex.id}/${from.scene}`, scene);
      const els =
        isObj(scene.compose) && Array.isArray(scene.compose.elements)
          ? scene.compose.elements
          : [];
      for (const el of els) {
        if (!isObj(el) || typeof el.type !== "string") continue;
        if (el.type === "recipe" && typeof el.recipe === "string") {
          if (!firstRecipe.has(el.recipe))
            firstRecipe.set(el.recipe, { el, from });
        } else if (!firstElement.has(el.type))
          firstElement.set(el.type, { el, from });
      }
    }
  }
  const pretty = (v: unknown) => JSON.stringify(v, null, 2);
  const out: SeriesHelpEntry[] = [];
  for (const e of elements) {
    const hit = firstElement.get(e.name);
    out.push({
      kind: "element",
      name: e.name,
      fields: e.fields,
      snippet: hit ? pretty(hit.el) : pretty({ type: e.name }),
      from: hit?.from ?? null,
    });
  }
  for (const r of recipes) {
    const hit = firstRecipe.get(r.name);
    out.push({
      kind: "recipe",
      name: r.name,
      fields: r.fields,
      snippet: hit
        ? pretty(hit.el)
        : pretty({ type: "recipe", recipe: r.name }),
      from: hit?.from ?? null,
    });
  }
  for (const f of formats) {
    const ex = f.examples
      .map((id) => examples.find((e) => e.id === id))
      .find(Boolean);
    const list =
      ex && isObj(ex.json) && Array.isArray(ex.json.scenes)
        ? (ex.json.scenes as unknown[]).filter(isObj)
        : [];
    // the first scene with something on screen (not the thumbnail or sting card)
    const scene = list.find((s) => s.format === "compose") ?? list[0] ?? null;
    out.push({
      kind: "format",
      name: f.id,
      fields: [],
      snippet: scene ? pretty(sceneSnippet(scene)) : null,
      from: scene && ex ? { example: ex.id, scene: String(scene.id) } : null,
    });
  }
  return out;
}

/** A visual-regression sheet's layout (tests/visual/series/<demo>.json). */
export interface SeriesSheetManifest {
  tile: { w: number; h: number };
  cols: number;
  moments: Array<{ scene: string; t: number }>;
}

/** Where a scene's first tile is on its demo's sheet, in pixels. */
export function sheetTile(
  manifest: SeriesSheetManifest,
  scene: string,
): {
  x: number;
  y: number;
  w: number;
  h: number;
  sheetW: number;
  sheetH: number;
} | null {
  const i = manifest.moments.findIndex((m) => m.scene === scene);
  if (i < 0) return null;
  const rows = Math.ceil(manifest.moments.length / manifest.cols);
  return {
    x: (i % manifest.cols) * manifest.tile.w,
    y: Math.floor(i / manifest.cols) * manifest.tile.h,
    w: manifest.tile.w,
    h: manifest.tile.h,
    sheetW: Math.min(manifest.cols, manifest.moments.length) * manifest.tile.w,
    sheetH: rows * manifest.tile.h,
  };
}
