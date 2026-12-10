import { readFile, writeFile } from "node:fs/promises";
import { importCharacter } from "../src/library/series-character";
import { animalCast } from "../src/series/learning";
import { mappedRig } from "../src/series/rig";
async function main() {
  const board = JSON.parse(
    await readFile("examples/series/storyboards/count-stars.json", "utf8"),
  );
  const source = await readFile("examples/series/characters/finch.svg", "utf8");
  const { bundle } = await importCharacter({
    name: "Finch",
    rights: { license: "MIT", attribution: "Reel Studio original art" },
    source: { format: "svg", content: source },
  });
  board.pack.characters = [bundle];
  board.pack.cast = animalCast.map((c, i) =>
    i === 0 ? { ...c, name: "Finch", rig: mappedRig(bundle) } : c,
  );
  await writeFile(
    "examples/series/storyboards/count-local-rig.json",
    JSON.stringify(board, null, 2) + "\n",
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
