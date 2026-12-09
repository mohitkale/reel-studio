/**
 * The format gallery's thumbnails: one small frame per bundled example, taken
 * from its draft preview (no voice, no render), into examples/series/thumbs.
 *
 *   node --import tsx scripts/series-thumbs.ts [exampleId ...]
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { SERIES_FORMATS } from "../src/series/catalog";

const only = process.argv.slice(2);
const work = mkdtempSync(path.join(os.tmpdir(), "series-thumbs-"));
try {
  for (const format of SERIES_FORMATS)
    for (const ex of format.examples) {
      if (only.length && !only.includes(ex.id)) continue;
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "scripts/series-draft.ts",
          `examples/series/${ex.id}.json`,
          "--project",
          path.join(work, ex.id),
          "--thumb",
          `examples/series/thumbs/${ex.id}.jpg`,
          "--scene",
          ex.thumb.scene,
          ...(ex.thumb.at !== undefined ? ["--at", String(ex.thumb.at)] : []),
        ],
        { stdio: "inherit" },
      );
    }
} finally {
  rmSync(work, { recursive: true, force: true });
}
