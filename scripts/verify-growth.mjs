import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { connectFixtureClient } from "./series-fixture-client.mjs";

const origin = process.env.REEL_STUDIO_URL;
assert.equal(
  origin,
  "http://127.0.0.1:" + process.env.E2E_PORT,
  "Run with series-fixture-studio.mjs",
);
const storyboard = JSON.parse(
  readFileSync("examples/series/lost-phone.json", "utf8"),
);
const read = await connectFixtureClient(process.env.REEL_STUDIO_READ_TOKEN);
const tool = "create_series_episode";
async function studio(request) {
  const response = await fetch(origin + "/api/series-episodes/start", {
    method: "POST",
    headers: {
      authorization: "Bearer " + process.env.REEL_STUDIO_READ_TOKEN,
      "content-type": "application/json",
    },
    body: JSON.stringify(request),
    redirect: "error",
  });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result.error));
  return result;
}
try {
  assert.ok(
    (await read.call("list_options", { field: "staging.reaction" })).schema,
  );
  const request = { storyboard, dryRun: true };
  const plan = await read.call(tool, request);
  assert.deepEqual(plan, await studio(request));
  assert.equal(plan.reactions[0].actor, "kit");
  assert.ok(!plan.id);
  console.log(
    "Lost phone: identical Studio and scoped stdio dry run",
    plan.duration,
    "seconds",
  );
} finally {
  await read.close();
}
