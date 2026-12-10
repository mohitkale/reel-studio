// Run inside the loopback-only fixture Studio. The artifact report contains measurements, no credentials.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  writeFile,
  copyFile,
  stat,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const json = async (file) => JSON.parse(await readFile(file, "utf8"));
const parent = path.resolve(".artifacts", "series-benchmark");
await mkdir(parent, { recursive: true });
const root = await mkdtemp(path.join(parent, "run-"));
const cases = ["acting-solo", "count-stars", "essay-courtyard", "camera-slot"];
const only = process.argv.find((s) => s.startsWith("--only="))?.slice(7);
if (only && !cases.includes(only))
  throw new Error("Unknown benchmark case " + only);
const sdk = await connectFixtureClient();
const baseline = process.argv
  .find((s) => s.startsWith("--baseline="))
  ?.slice(11);
const report = {
  machine: {
    cpu: os.cpus()[0]?.model,
    logicalCPUs: os.cpus().length,
    memory: os.totalmem(),
    platform: os.platform(),
    arch: os.arch(),
    node: process.version,
    ffmpeg: execFileSync("ffmpeg", ["-version"], { encoding: "utf8" }).split(
      "\n",
    )[0],
  },
  cases: [],
};
const probe = (file) =>
  JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "stream=codec_name,width,height,sample_rate,channels,r_frame_rate,duration:format=duration",
        "-of",
        "json",
        file,
      ],
      { encoding: "utf8" },
    ),
  );
async function size(dir) {
  let bytes = 0,
    files = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      const sub = await size(path.join(dir, e.name));
      bytes += sub.bytes;
      files += sub.files;
    } else if (e.isFile()) {
      bytes += (await stat(path.join(dir, e.name))).size;
      files++;
    }
  }
  return { bytes, files };
}
async function timedRender(cwd, episode, dir, cache) {
  await mkdir(dir, { recursive: true });
  const output = path.join(dir, "video.mp4");
  const args = [
    process.execPath,
    "--import",
    "tsx",
    "scripts/series-render.ts",
    episode,
    "--quality",
    "check",
    "--project",
    dir,
    "-o",
    output,
  ];
  const isMac = process.platform === "darwin",
    isLinux = process.platform === "linux";
  const start = performance.now();
  const result = spawnSync(
    isMac || isLinux ? "/usr/bin/time" : args.shift(),
    isMac ? ["-l", ...args] : isLinux ? ["-v", ...args] : args,
    {
      cwd,
      encoding: "utf8",
      env: { ...process.env, REEL_SERIES_LOCAL_TAKE_DIR: cache },
      timeout: 480000,
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  await writeFile(
    path.join(dir, "execution.log"),
    result.stdout + "\n" + result.stderr,
  );
  assert.equal(
    result.status,
    0,
    String(result.error ?? result.stderr).slice(-1800),
  );
  const rss = isMac
    ? result.stderr.match(/(\d+)\s+maximum resident set size/)
    : result.stderr.match(/Maximum resident set size \(kbytes\):\s*(\d+)/);
  return {
    seconds: Number(((performance.now() - start) / 1000).toFixed(2)),
    peakResidentBytes: rss ? Number(rss[1]) * (isLinux ? 1024 : 1) : null,
    cache: await size(cache),
    disk: await size(dir),
    output,
  };
}
function difference(a, b, at) {
  const pixels = (f) =>
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-ss",
      String(at),
      "-i",
      f,
      "-frames:v",
      "1",
      "-vf",
      "scale=160:160",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "pipe:1",
    ]);
  const left = pixels(a),
    right = pixels(b);
  assert.equal(left.length, 160 * 160 * 3);
  assert.equal(left.length, right.length);
  let changed = 0;
  for (let i = 0; i < left.length; i++)
    if (Math.abs(left[i] - right[i]) > 24) changed++;
  return changed / left.length;
}
try {
  for (const name of cases.filter((n) => !only || only === n)) {
    const dir = path.join(root, name);
    await mkdir(dir);
    let board = await json("examples/series/storyboards/" + name + ".json");
    const saved = await sdk.call("create_series_episode", {
      storyboard: board,
      requestKey: randomUUID(),
    });
    if (name === "camera-slot") {
      const fixture = "public/series-art/prop-globe.png";
      const bound = await sdk.call("add_series_media", {
        id: saved.id,
        path: path.resolve(fixture),
        bind: { scene: "lens", slot: "subject", revision: saved.revision },
      });
      assert.equal(bound.mediaSlots[0].fallback, false);
      board = structuredClone(board);
      board.scenes[0].staging.mediaSlot.file = bound.src;
      const media = path.join(dir, bound.src);
      await mkdir(path.dirname(media), { recursive: true });
      await copyFile(fixture, media);
    }
    const source = path.join(dir, "story.json");
    await writeFile(source, JSON.stringify(board));
    const episode = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-compile.ts", source],
        { encoding: "utf8" },
      ),
    );
    const {
      episode: { authoring, ...expanded },
    } = await sdk.call("get_series_episode", { id: saved.id });
    assert.deepEqual(authoring.source, board);
    assert.deepEqual(expanded, episode);
    const file = path.join(dir, "episode.json");
    await writeFile(file, JSON.stringify(episode));
    const cache = path.join(dir, "takes");
    const cold = await timedRender(
      process.cwd(),
      file,
      path.join(dir, "cold"),
      cache,
    );
    const warm = await timedRender(
      process.cwd(),
      file,
      path.join(dir, "warm"),
      cache,
    );
    assert.deepEqual(cold.cache, warm.cache);
    const base = baseline
      ? await timedRender(
          path.resolve(baseline),
          file,
          path.join(dir, "baseline"),
          cache,
        )
      : null;
    const start = performance.now(),
      job = await sdk.call("render_series_episode", {
        id: saved.id,
        quality: "check",
        requestKey: randomUUID(),
        wait: true,
        waitSeconds: 240,
      });
    assert.equal(job.state, "succeeded", JSON.stringify(job));
    const sdkSeconds = (performance.now() - start) / 1000;
    const mediaRoot = path.join("media", "series", saved.id, "renders"),
      video = path.join(mediaRoot, job.jobId + ".mp4");
    const snapshot = await json(
        path.join(mediaRoot, job.jobId + ".remix.json"),
      ),
      timing = await json(path.join(dir, "cold", "timeline.voiced.json"));
    assert.deepEqual(
      timing,
      await json(path.join(dir, "warm", "timeline.voiced.json")),
    );
    assert.deepEqual(timing, snapshot.timeline);
    if (base)
      assert.deepEqual(
        timing,
        await json(path.join(dir, "baseline", "timeline.voiced.json")),
      );
    const streams = probe(cold.output);
    assert.deepEqual(streams, probe(video));
    assert.deepEqual(streams, probe(warm.output));
    if (base) assert.deepEqual(streams, probe(base.output));
    const at = [0.2, 0.5, 0.8].map((x) => timing.total * x);
    const deltas = at.map((t) =>
      Math.max(
        difference(cold.output, video, t),
        difference(cold.output, warm.output, t),
        base ? difference(cold.output, base.output, t) : 0,
      ),
    );
    const measurements = ({ seconds, peakResidentBytes, cache, disk }) => ({
      seconds,
      peakResidentBytes,
      cache,
      disk,
    });
    const row = {
      name,
      duration: timing.total,
      scenes: episode.scenes.length,
      lines: timing.scenes.reduce((n, s) => n + s.lines.length, 0),
      cold: measurements(cold),
      warm: measurements(warm),
      baseline: base ? measurements(base) : null,
      sdkSeconds: Number(sdkSeconds.toFixed(2)),
      sampleChangedFractions: deltas,
      streams,
    };
    report.cases.push(row);
    await writeFile(
      path.join(root, "report.json"),
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(row));
    assert.ok(
      deltas.every((d) => d < 0.01),
      "Investigate sampled frame differences in " + dir,
    );
  }
  console.log("Benchmark report", path.join(root, "report.json"));
} finally {
  await sdk.close();
}
