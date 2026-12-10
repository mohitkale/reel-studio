import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const file = "examples/series/review/toast-timing.json";
const episode = JSON.parse(await readFile(file, "utf8"));
const local = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/series-production-review.ts",
      file,
      "--no-frames",
    ],
    { encoding: "utf8" },
  ),
);
const { call, close } = await connectFixtureClient();
try {
  const { id } = await call("save_series_episode", { episode });
  const result = await call("review_series_episode", {
    id,
    production: { frames: false },
  });
  assert.deepEqual(result.findings, local.findings);
  assert.deepEqual(result.patch, local.patch);
  const visual = await call("review_series_episode", { id, production: {} });
  assert.ok(
    visual.findings.every(
      (f) => Buffer.from(f.frame.jpeg, "base64").readUInt16BE() === 0xffd8,
    ),
  );
  const after = await call("review_series_episode", {
    id,
    production: { revision: result.revision, frames: false },
    apply: true,
  });
  assert.equal(after.applied, true);
  assert.ok(!after.findings.some((f) => f.rule === "opening-delay"));
  const { episode: saved } = await call("get_series_episode", { id });
  episode.scenes[0].lead = 2;
  assert.deepEqual(saved, episode);
  console.log(
    id,
    local.total,
    "findings, reviewed frames, one timing change verified.",
  );
} finally {
  await close();
}
