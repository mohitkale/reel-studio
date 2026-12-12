// Freeze a creator-supplied table for a chart or Geo Stories.
import { readFileSync, statSync } from "node:fs";
import { readTableCsv } from "../src/series/data-story";
import { geoTableSchema } from "../src/series/geo-data";
import { previewGeoTable } from "../src/series/geo-import";

function local(file?: string) {
  try {
    if (file) {
      const info = statSync(file);
      if (info.isFile() && info.size <= 128000)
        return readFileSync(file, "utf8");
    }
  } catch {
    /* never print input paths */
  }
  throw Error("Supply a readable local file of at most 128000 bytes.");
}
async function run() {
  const args = process.argv.slice(2);
  if (args[0] !== "--geo") {
    console.log(
      JSON.stringify(
        { kind: "table", rows: readTableCsv(local(args[0])) },
        null,
        2,
      ),
    );
    return;
  }
  const file = args[1];
  if (!file || !/[.](csv|json)$/i.test(file))
    throw Error("Use --geo <file.csv|file.json> [previous-table.json].");
  const previous = args[2]
    ? geoTableSchema.parse(JSON.parse(local(args[2])))
    : undefined;
  const result = await previewGeoTable(
    local(file),
    /\.csv$/i.test(file) ? "csv" : "json",
    previous,
  );
  const { table, ...summary } = result;
  console.error(JSON.stringify(summary));
  if (!table) {
    process.exitCode = 1;
    return;
  }
  if (result.changed)
    console.error(
      "Source changed. Review the new snapshot and update the pinned evidence before replacing the old table.",
    );
  console.log(JSON.stringify(table, null, 2));
}
run().catch((e) => {
  console.error(
    process.argv[2] === "--geo" &&
      !(e instanceof Error && e.message.startsWith("Supply a readable"))
      ? "Check the local table and optional previous snapshot."
      : (e as Error).message,
  );
  process.exitCode = 1;
});
