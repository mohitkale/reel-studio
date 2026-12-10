import { readFileSync } from "node:fs";
import {
  importCharacter,
  inspectCharacter,
} from "../src/library/series-character";
async function main() {
  const file = process.argv[2];
  if (!file)
    throw new Error("Supply a character source JSON or a portable bundle.");
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const result = raw.layers
    ? await inspectCharacter(raw)
    : await importCharacter(raw);
  console.log(JSON.stringify(result, null, 2));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
