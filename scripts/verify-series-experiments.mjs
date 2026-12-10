// Compare the local model result, including its ordered event log, through scoped stdio.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
try {
  for (const file of process.argv.slice(2)) {
    const storyboard = JSON.parse(await readFile(file, "utf8"));
    const expected = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-compile.ts", file, "--experiments"],
        { encoding: "utf8" },
      ),
    );
    assert.ok(expected.length);
    const result = await call("create_series_episode", {
      storyboard,
      dryRun: true,
    });
    assert.deepEqual(result.experiments, expected);
    console.log(
      file,
      expected.map((r) => r.eventHash + "/" + r.metricHash).join(", "),
    );
  }
} finally {
  await close();
}
