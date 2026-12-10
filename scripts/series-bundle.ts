import path from "node:path";
import { verifyCreatorBundle } from "../src/library/series-creator-bundle";
import { createSeriesEpisode } from "../src/library/series-episodes";
async function main() {
  const [action, folder] = process.argv.slice(2);
  if (!folder || !["check", "import"].includes(action ?? ""))
    throw Error("Use check or import followed by the bundle directory.");
  const result = await verifyCreatorBundle(path.resolve(folder));
  const id =
    action === "import"
      ? (await createSeriesEpisode({ episode: result.episode })).id
      : undefined;
  console.log(
    JSON.stringify(
      {
        id,
        files: result.files,
        episodeHash: result.manifest.episodeHash,
        replacements: result.manifest.replacements,
      },
      null,
      2,
    ),
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
