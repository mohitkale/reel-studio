// Run through series-fixture-studio.mjs. All requests use its isolated Studio.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connectFixtureClient } from "./series-fixture-client.mjs";

const origin = process.env.REEL_STUDIO_URL;
assert.ok(
  process.env.E2E_PORT && origin === "http://127.0.0.1:" + process.env.E2E_PORT,
  "Use the isolated Series fixture launcher.",
);
const sdk = await connectFixtureClient();
const temp = mkdtempDisposableSync(join(tmpdir(), "geo-check-"));
const tool = "create_series_episode";
const fixture = (name) => "examples/series/storyboards/" + name + ".json";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const edit = (board) => {
  const file = join(temp.path, "edit.json");
  writeFileSync(file, JSON.stringify(board));
  return file;
};
const ids = async () =>
  (await sdk.call("get_series_episode", {})).episodes.map((e) => e.id).sort();

function cli(file, valid = true) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/series-compile.ts", file, "--geo"],
    {
      encoding: "utf8",
      timeout: 30_000,
    },
  );
  assert.equal(result.status, valid ? 0 : 1, "Unexpected CLI exit status");
  return valid ? JSON.parse(result.stdout) : result.stderr.trim();
}

async function studio(request, status) {
  const response = await fetch(origin + "/api/series-episodes/start", {
    method: "POST",
    headers: {
      authorization: "Bearer " + process.env.REEL_STUDIO_MCP_TOKEN,
      "content-type": "application/json",
    },
    body: JSON.stringify(request),
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  assert.equal(response.status, status);
  return response.json();
}

async function compare(file) {
  const storyboard = read(file);
  const request = { storyboard, dryRun: true };
  const http = await studio(request, 200);
  const mcp = await sdk.call(tool, request);
  const plan = cli(file);
  assert.equal(http.id, undefined);
  assert.equal(mcp.id, undefined);
  assert.deepEqual(http.episode, mcp.episode);
  assert.deepEqual(mcp.episode.authoring.source, storyboard);
  if (storyboard.pack.id === "stickman-skit") {
    assert.deepEqual(plan, []);
    assert.ok(!("geography" in http) && !("geography" in mcp));
  } else {
    assert.ok(Array.isArray(plan) && plan.length > 0);
    assert.deepEqual(http.geography, plan);
    assert.deepEqual(mcp.geography, plan);
  }
  return plan;
}

async function invalid(storyboard, path, feedback) {
  const request = { storyboard, dryRun: true };
  const http = await studio(request, 400);
  assert.equal(http.issues[0].path, path);
  assert.match(http.issues[0].message, feedback);
  const mcp = await sdk.client.callTool({ name: tool, arguments: request });
  assert.equal(mcp.isError, true);
  assert.equal(mcp.content[0].text, http.error);
  assert.equal(cli(edit(storyboard), false), http.error);
}

try {
  assert.deepEqual(await ids(), []);
  const route = fixture("geo-fold");
  const plan = await compare(route);
  assert.equal(plan.length, 2);
  assert.deepEqual((await compare(fixture("geo-weather")))[0].dates, [
    "2026-01-01",
    "2026-01-02",
    "2026-01-03",
  ]);
  assert.deepEqual(
    (await compare(fixture("geo-bridge")))[0].frames.map((f) => f.year),
    [1860, 1880, 1900],
  );
  await compare(fixture("second-cup"));

  const weather = read(fixture("geo-weather"));
  weather.pack.evidence.sources = [];
  await invalid(
    weather,
    "/scenes/0/compose/elements/0/map/sources/0/sourceId",
    /Missing map source workshop/,
  );
  const city = read(fixture("geo-story"));
  city.scenes = city.scenes.slice(0, 1);
  const map = city.scenes[0].staging.map;
  map.stops = [{ place: "Vancouver" }, { place: "Seattle", region: "USA" }];
  map.regions = ["CAN", "USA"];
  map.fit = "route";
  await invalid(
    city,
    "/scenes/0/staging/map/stops/0/place",
    /Ambiguous place Vancouver.*USA.*CAN|Ambiguous place Vancouver.*CAN.*USA/,
  );
  map.stops[0].region = "CAN";
  const corrected = await compare(edit(city));
  assert.deepEqual(corrected[0].stops[0].point, [-123.12359, 49.275362]);
  assert.deepEqual(await ids(), [], "Dry runs must not create episodes");

  const saved = await sdk.call(tool, {
    storyboard: read(route),
    requestKey: randomUUID(),
  });
  assert.deepEqual(saved.geography, plan);
  const { episode } = await sdk.call("get_series_episode", { id: saved.id });
  assert.deepEqual(episode.authoring.source, read(route));
  const replay = await sdk.call(tool, {
    id: saved.id,
    storyboard: episode.authoring.source,
    dryRun: true,
  });
  assert.deepEqual(replay.geography, plan);
  assert.deepEqual(replay.diff, []);
  assert.deepEqual(await ids(), [saved.id]);
  console.log(
    "Geo plans matched across Studio, MCP and CLI. Validation, correction, dry runs and saved replay passed.",
  );
} finally {
  temp.remove();
  await sdk.close();
}
