// Opt-in native regression check. Uses the already installed model, Chrome and FFmpeg.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
const parent = path.resolve(".artifacts", "series-cli-check");
await mkdir(parent, { recursive: true });
const root = await mkdtemp(path.join(parent, "run-"));
const ep = JSON.parse(
  await readFile("examples/series/voices/local-english.json", "utf8"),
);
const file = path.join(root, "episode.json");
await writeFile(file, JSON.stringify(ep));
for (const mode of ["build", "preview"]) {
  for (const cache of ["cold", "warm"]) {
    const dir = path.join(root, mode + "-" + cache),
      out = dir + ".mp4";
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "scripts/series-render.ts",
        file,
        "--project",
        dir,
        ...(mode === "build"
          ? ["--build-only"]
          : ["--quality", "preview", "-o", out]),
      ],
      {
        env: {
          ...process.env,
          REEL_SERIES_LOCAL_TAKE_DIR: path.join(root, mode + "-takes"),
          HF_HUB_OFFLINE: "1",
          TRANSFORMERS_OFFLINE: "1",
        },
        encoding: "utf8",
      },
    );
    assert.equal(
      result.status,
      0,
      JSON.stringify({ signal: result.signal, output: result.stderr }),
    );
    assert.ok(
      JSON.parse(await readFile(path.join(dir, "timeline.voiced.json"), "utf8"))
        .total > 0,
    );
    if (mode === "preview") {
      const info = spawnSync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "stream=codec_name",
          "-of",
          "csv=p=0",
          out,
        ],
        { encoding: "utf8" },
      );
      assert.match(info.stdout, /h264/);
      assert.match(info.stdout, /aac/);
    }
    console.log(mode, cache, "exit 0");
  }
}
const invalid = spawnSync(
  process.execPath,
  ["--import", "tsx", "scripts/series-render.ts", file, "--quality", "invalid"],
  { encoding: "utf8" },
);
assert.notEqual(invalid.status, 0);
console.log("Invalid quality returned a failure.");
