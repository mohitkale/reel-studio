import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
try {
  for (const name of ["short", "square", "spanish"]) {
    const file = "examples/series/cuts/shelf-" + name + ".json",
      cut = JSON.parse(await readFile(file, "utf8"));
    const cli = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-cut.ts", file],
        { encoding: "utf8" },
      ),
    );
    const result = await call("create_series_episode", { cut });
    assert.deepEqual(result, cli);
    const saved = await call("create_series_episode", {
      storyboard: result.episode,
      dryRun: true,
    });
    assert.deepEqual(saved.episode.cut, result.provenance);
    console.log(
      name +
        " matched local source, cut diff and editable episode through scoped MCP.",
    );
  }
} finally {
  await close();
}
