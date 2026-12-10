// Run with external traffic denied by the host (see docs/GETTING_STARTED.md).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import path from "node:path";

const parent = path.resolve(".artifacts", "series-offline");
await mkdir(parent, { recursive: true });
const dir = await mkdtemp(path.join(parent, "run-"));
const video = path.join(dir, "episode.mp4");
const fixture = "examples/series/voices/local-english.json";
const args = ["--import", "tsx", "scripts/series-render.ts", fixture];
const env = {
  ...process.env,
  REEL_SERIES_LOCAL_TAKE_DIR: path.join(dir, "takes"),
};
const check = JSON.parse(
  execFileSync(process.execPath, [...args, "--readiness"], {
    env,
    encoding: "utf8",
  }),
);
assert.equal(check.ready, true);
execFileSync(
  process.execPath,
  [...args, "--quality", "check", "--project", dir, "-o", video],
  { env, stdio: "inherit" },
);
const info = JSON.parse(
  execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_name,height,width,sample_rate:format=duration",
      "-of",
      "json",
      video,
    ],
    { encoding: "utf8" },
  ),
);
assert.ok(
  info.streams.some(
    (s) => s.codec_name === "h264" && s.width === 360 && s.height === 640,
  ),
);
assert.ok(
  info.streams.some((s) => s.codec_name === "aac" && s.sample_rate === "48000"),
);
assert.ok(Number(info.format.duration) > 0);
const timeline = JSON.parse(
  await readFile(path.join(dir, "timeline.voiced.json"), "utf8"),
);
assert.ok(timeline.scenes[0].lines.length);
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-xerror",
  "-i",
  video,
  "-f",
  "null",
  "-",
]);
console.log(JSON.stringify({ video, ...info }, null, 2));

if (process.argv.includes("--mcp")) {
  const { connectFixtureClient } = await import("./series-fixture-client.mjs");
  const { call, close } = await connectFixtureClient();
  try {
    const episode = JSON.parse(await readFile(fixture, "utf8"));
    const { id } = await call("save_series_episode", { episode });
    assert.deepEqual(
      await call("render_series_episode", { id, readiness: true }),
      check,
    );
    const render = await call("render_series_episode", {
      id,
      quality: "check",
      wait: true,
      waitSeconds: 180,
    });
    assert.equal(render.state, "succeeded", render.error);
    const { episode: saved } = await call("get_series_episode", { id });
    assert.deepEqual(saved, episode);
    assert.ok(render.durationSeconds > 0);
    console.log(
      JSON.stringify({
        id,
        jobId: render.jobId,
        duration: render.durationSeconds,
        state: render.state,
      }),
    );
  } finally {
    await close();
  }
}
