// Run against a local Studio with a scoped studio:read + studio:write token.
// The output folder receives the reopened episode JSON for draft frame review.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const out = process.argv[2];
if (!out) throw new Error("Supply an output directory.");
const { script, ...plan } = JSON.parse(
  await readFile("examples/series/continuations/second-cup.json", "utf8"),
);
const base = JSON.parse(
  await readFile("examples/series/stickman-two-demo.json", "utf8"),
);
const { call, close } = await connectFixtureClient();
try {
  const catalog = await call("list_series_formats", {});
  assert.ok(catalog.length >= 18);
  const skit = catalog.find((f) => f.id === "stickman-skit");
  assert.ok(skit.examples.some((e) => e.id === plan.from));
  await mkdir(out, { recursive: true });
  for (const aspect of ["9:16", "1:1", "16:9"]) {
    const { id } = await call("plan_series_episode", { ...plan, aspect });
    const applied = await call("plan_series_episode", { id, script });
    assert.ok(applied.ok, JSON.stringify(applied));
    const { episode } = await call("get_series_episode", { id });
    assert.equal(episode.episode.aspect, aspect);
    assert.deepEqual(episode.cast, base.cast);
    assert.deepEqual(episode.voice, base.voice);
    assert.deepEqual(episode.episode.captions, base.episode.captions);
    assert.equal(episode.episode.lipSync, base.episode.lipSync);
    await writeFile(
      path.join(out, aspect.replace(":", "x") + ".json"),
      JSON.stringify(episode, null, 2),
    );
    console.log(aspect, "reopened", id);
  }
} finally {
  await close();
}
