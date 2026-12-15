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
const write = await connectFixtureClient();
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
  const { items } = await read.call("list_series_formats", {
    reactions: { intent: "awkward", limit: 2 },
  });
  assert.equal(items.length, 2);
  const { id, revision } = await write.call(tool, {
    storyboard,
    requestKey: "lost-phone",
  });
  const scene = "opening";
  for (const { example: reaction } of items) {
    const trial = {
      id,
      revision,
      performance: { action: "audition", scene, reaction },
    };
    assert.deepEqual(await read.call(tool, trial), await studio(trial));
  }
  const apply = {
    id,
    revision,
    performance: { action: "apply", scene, reaction: items[0].example },
  };
  await assert.rejects(read.call(tool, apply));
  const selected = await write.call(tool, apply);
  await assert.rejects(write.call(tool, apply), /changed/i);
  assert.deepEqual(
    selected.episode.scenes.slice(1),
    plan.episode.scenes.slice(1),
  );
  const undo = await write.call(tool, {
    id,
    revision: selected.revision,
    performance: { action: "undo", scene },
  });
  assert.deepEqual(undo.episode, plan.episode);
  console.log("Two auditions, scoped apply, stale refusal and undo passed.");
} finally {
  await write.close();
  await read.close();
}
