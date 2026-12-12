import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ATLAS_CREDIT } from "./atlas-credit";

/** Check both generated files and return the exact geometry safe to include. */
export function readVerifiedAtlas(root = path.resolve("src/series")) {
  function check(file: string, expected: string) {
    let text: string;
    try {
      text = readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
    } catch {
      throw new Error(`Restore the bundled Natural Earth file ${file}.`);
    }
    if (createHash("sha256").update(text).digest("hex") !== expected)
      throw new Error(
        `Natural Earth checksum mismatch for ${file}. Restore the pinned atlas before rendering.`,
      );
    return text;
  }
  check("atlas-places.json", ATLAS_CREDIT.placesSha256);
  return check("compose/atlas-geometry.js", ATLAS_CREDIT.sha256);
}
