import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const file = "examples/series/seasons/studio-season.json";
const manifest = JSON.parse(await readFile(file, "utf8"));
const cli = JSON.parse(
  execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/series-season.ts", "check", file],
    { encoding: "utf8" },
  ),
);
const { call, close } = await connectFixtureClient();
const batch = (season) => call("batch_series_episodes", { season });
try {
  const dry = await batch({ action: "check", manifest });
  assert.deepEqual(dry, cli);
  const bad = structuredClone(manifest);
  bad.episodes[0].storyboard.pack.id = "missing";
  const invalid = await batch({ action: "check", manifest: bad });
  assert.deepEqual(
    invalid.rows.map((r) => r.status),
    ["invalid", "blocked", "ready", "ready", "ready"],
  );
  const built = await batch({ action: "run", manifest });
  assert.equal(built.progress.done, 5);
  const reused = await batch({ action: "resume", run: built.run });
  assert.ok(reused.rows.every((r) => r.reused));
  const status = await batch({ action: "status", run: built.run });
  assert.equal(status.manifest.id, manifest.id);
  console.log(
    "Five rows matched CLI, invalid prerequisite isolated, five compiled and reused via scoped MCP.",
  );
} finally {
  await close();
}
