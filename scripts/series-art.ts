import { readFileSync } from "node:fs";
import { artQuerySchema } from "../src/series/art";
import { findSeriesArt, checkBundledArt } from "../src/library/series-art";
import { validateArtPack } from "../src/library/series-art-pack";
async function main() {
  const arg = process.argv[2];
  const result =
    arg === "--check"
      ? await checkBundledArt()
      : arg === "--validate"
        ? validateArtPack(JSON.parse(readFileSync(process.argv[3]!, "utf8")))
        : await findSeriesArt(
            artQuerySchema.parse(
              arg ? JSON.parse(readFileSync(arg, "utf8")) : {},
            ),
          );
  console.log(JSON.stringify(result, null, 2));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
