import { readFileSync } from "node:fs";
import path from "node:path";
import * as prettier from "prettier";
import { describe, expect, it } from "vitest";

import {
  ELEMENTS_DIR,
  composeElementsSource,
  elementParts,
} from "./elements-source";

describe("compose element parts (M8.3)", () => {
  it("assembles into one script whose layout prettier keeps as it is", async () => {
    const source = composeElementsSource();
    expect(source.startsWith("/* COMPOSE element library")).toBe(true);
    expect(source.endsWith("})();\n")).toBe(true);
    // the parts are slices of one formatted file: formatting the whole changes nothing
    expect(
      await prettier.check(source, {
        parser: "babel",
        filepath: "elements.js",
      }),
    ).toBe(true);
  });

  it("keeps every part a script that parses on its own, in a numbered order", () => {
    const parts = elementParts();
    expect(parts.length).toBeGreaterThan(8);
    expect(parts[0]).toBe("00-intro.js");
    for (const f of parts.slice(1)) {
      const src = readFileSync(path.join(ELEMENTS_DIR, f), "utf8");
      // the parts share the library's closure: free names are fine, syntax errors are not
      expect(() => new Function(src), f).not.toThrow();
      expect(src.endsWith("\n"), f).toBe(true);
    }
  });

  it("registers each element type in exactly one part", () => {
    const seen = new Map<string, string>();
    for (const f of elementParts().slice(1)) {
      const src = readFileSync(path.join(ELEMENTS_DIR, f), "utf8");
      for (const m of src.matchAll(
        /^ {2}(?: {2})?X(?:\.([\w$]+)|\["([^"]+)"\]) = \{/gm,
      )) {
        const type = m[1] ?? m[2]!;
        expect(seen.get(type), `${type} in ${f}`).toBeUndefined();
        seen.set(type, f);
      }
    }
    expect(seen.size).toBeGreaterThan(75);
  });
});
