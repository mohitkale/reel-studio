import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const files = process.argv.slice(2);
if (!files.length)
  throw new Error("Supply one or more compact storyboard files.");
const { call, close } = await connectFixtureClient();
try {
  for (const file of files) {
    const storyboard = JSON.parse(await readFile(file, "utf8"));
    const cli = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-compile.ts", file],
        { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
      ),
    );
    const result = await call("create_series_episode", {
      storyboard,
      dryRun: true,
    });
    const { authoring, ...expanded } = result.episode;
    assert.deepEqual(authoring.source, storyboard);
    assert.deepEqual(expanded, cli);
    console.log(file, cli.scenes.length, "scenes matched across CLI and MCP.");
  }
} finally {
  await close();
}
