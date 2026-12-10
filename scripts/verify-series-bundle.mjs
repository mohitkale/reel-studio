import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
try {
  const storyboard = JSON.parse(
    await readFile("examples/series/storyboards/shadows.json", "utf8"),
  );
  const { id } = await call("create_series_episode", {
    storyboard,
    requestKey: randomUUID(),
    brief: true,
  });
  await call("set_series_cover", {
    id,
    path: path.resolve("public/series-art/prop-globe.png"),
  });
  const render = await call("render_series_episode", {
    id,
    quality: "check",
    platform: "reels",
    requestKey: randomUUID(),
    wait: true,
    waitSeconds: 240,
  });
  assert.equal(render.state, "succeeded", JSON.stringify(render));
  const bundle = await call("render_series_episode", {
    jobId: render.jobId,
    bundle: true,
  });
  assert.ok(bundle.replacements.includes("Supply the original Studio cover."));
  const url = new URL(
    "/api/series-episodes/" + id + "/renders/" + render.jobId + "/export",
    process.env.REEL_STUDIO_URL,
  );
  const response = await fetch(url, {
    method: "POST",
    headers: { origin: url.origin, "content-type": "application/json" },
    body: JSON.stringify({ bundle: true }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), bundle);
  const run = (action) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-bundle.ts", action, bundle.folder],
        { encoding: "utf8" },
      ),
    );
  const restored = run("import");
  const { episode } = await call("get_series_episode", { id: restored.id });
  assert.deepEqual(
    episode,
    JSON.parse(
      await readFile(path.join(bundle.folder, "episode.json"), "utf8"),
    ),
  );
  assert.deepEqual(
    JSON.parse(await readFile(path.join(bundle.folder, "input.json"), "utf8")),
    storyboard,
  );
  for (const name of [
    "reels.mp4",
    "reels.cover.jpg",
    "reels.grid.jpg",
    "reels.alternative.jpg",
    "captions.srt",
    "captions.vtt",
    "transcript.txt",
    "credits.json",
    "review.json",
  ])
    assert.ok(bundle.files.includes(name), name);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-xerror",
    "-i",
    path.join(bundle.folder, "reels.mp4"),
    "-f",
    "null",
    "-",
  ]);
  console.log(
    JSON.stringify({ id, job: render.jobId, ...bundle, imported: restored.id }),
  );
} finally {
  await close();
}
