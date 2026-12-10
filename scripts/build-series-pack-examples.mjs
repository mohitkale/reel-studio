// Expand checked-in compact examples and render their gallery thumbnails on this machine.
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
import { SERIES_FORMATS } from "../src/series/catalog.ts";
const ids = process.argv.slice(2);
if (!ids.length) throw new Error("Supply the pack IDs to regenerate.");
const parent = ".artifacts/pack-examples";
await mkdir(parent, { recursive: true });
const root = await mkdtemp(path.join(parent, "run-"));
for (const id of ids) {
  const pack = SERIES_FORMATS.find((f) => f.id === id);
  if (!pack?.compiler) throw new Error("Unknown compact pack " + id);
  for (const { id: name, thumb } of pack.examples) {
    const file = "examples/series/" + name + ".json";
    const run = (script, ...args) =>
      execFileSync(process.execPath, ["--import", "tsx", script, ...args], {
        encoding: "utf8",
      });
    const compiled = run(
      "scripts/series-compile.ts",
      "examples/series/storyboards/" + name + ".json",
    );
    await writeFile(file, compiled);
    run(
      "scripts/series-draft.ts",
      file,
      "--project",
      path.join(root, name),
      "--thumb",
      "examples/series/thumbs/" + name + ".jpg",
      "--scene",
      thumb.scene,
      "--at",
      String(thumb.at ?? 1),
    );
    console.log(name);
  }
}
