import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { SERIES_FORMATS } from "./catalog";
import { elementSchema } from "./compose/schema";
import { seriesHelpCatalog, seriesHelpShapes, sheetTile } from "./help";

const dir = path.join("examples", "series");
const examples = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({
    id: f.replace(/\.json$/, ""),
    json: JSON.parse(readFileSync(path.join(dir, f), "utf8")) as unknown,
  }));
const formats = SERIES_FORMATS.map((f) => ({
  id: f.id,
  name: f.name,
  examples: f.examples.map((e) => e.id),
}));

describe("inline help (M9.6)", () => {
  it("lists every element type and recipe the schema knows", () => {
    const { elements, recipes } = seriesHelpShapes();
    expect(elements.map((e) => e.name)).toContain("text");
    expect(elements.map((e) => e.name)).not.toContain("recipe");
    expect(recipes.map((r) => r.name)).toContain("versus");
    expect(recipes.find((r) => r.name === "versus")!.fields).toEqual(
      expect.arrayContaining(["left", "right"]),
    );
    expect(elements.find((e) => e.name === "text")!.fields).not.toContain("in");
  });

  it("gives each a snippet that the schema accepts, from an example", () => {
    const entries = seriesHelpCatalog(examples, formats);
    const els = entries.filter((e) => e.kind !== "format" && e.from);
    expect(els.length).toBeGreaterThan(100);
    for (const e of els) {
      const parsed = elementSchema.safeParse(JSON.parse(e.snippet!));
      expect(parsed.success, `${e.kind} ${e.name}`).toBe(true);
    }
    const fmt = entries.filter((e) => e.kind === "format");
    expect(fmt.length).toBe(SERIES_FORMATS.length);
    expect(fmt.every((e) => e.snippet && e.from)).toBe(true);
  });

  it("finds a scene's tile on a frames sheet", () => {
    const m = {
      tile: { w: 135, h: 240 },
      cols: 3,
      moments: [
        { scene: "s01", t: 1 },
        { scene: "s01", t: 2 },
        { scene: "s02", t: 1 },
        { scene: "s03", t: 1 },
      ],
    };
    expect(sheetTile(m, "s03")).toEqual({
      x: 0,
      y: 240,
      w: 135,
      h: 240,
      sheetW: 405,
      sheetH: 480,
    });
    expect(sheetTile(m, "s09")).toBeNull();
  });
});
