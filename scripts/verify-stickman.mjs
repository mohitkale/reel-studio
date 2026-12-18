// Exercise the Studio compile route and read-scoped MCP over real stdio.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { connectFixtureClient } from "./series-fixture-client.mjs";

const origin = process.env.REEL_STUDIO_URL;
assert.equal(
  origin,
  "http://127.0.0.1:" + process.env.E2E_PORT,
  "Use series-fixture-studio.mjs",
);
const read = await connectFixtureClient(process.env.REEL_STUDIO_READ_TOKEN);
async function compare(request) {
  const result = await read.call("create_series_episode", request);
  const res = await fetch(origin + "/api/series-episodes/start", {
    method: "POST",
    headers: {
      authorization: "Bearer " + process.env.REEL_STUDIO_READ_TOKEN,
      "content-type": "application/json",
    },
    body: JSON.stringify(request),
    redirect: "error",
  });
  assert.equal(res.status, 200);
  assert.deepEqual(result, await res.json());
  return result;
}
try {
  for (const field of [
    "staging.stick",
    "pack.autoStories",
    "pack.stickLook",
    "pack.directShots",
  ])
    assert.ok((await read.call("list_options", { field })).schema);
  const storyboard = JSON.parse(
    readFileSync("examples/series/stickman-2/notebook.json", "utf8"),
  );
  const example = await read.call("list_options", {
    workflow: "series",
    format: "stickman-skit",
    example: "stick-notebook",
  });
  assert.deepEqual(example.storyboard, storyboard);
  storyboard.pack.autoStories = true;
  const last = storyboard.scenes[1];
  last.narration = "And the battery died.";
  const request = { storyboard, dryRun: true };
  const result = await compare(request);
  assert.equal(result.storyChoices[1].story, "battery");
  assert.equal(
    result.episode.scenes[0].compose.elements[0].tracks[0].keys.length,
    4,
  );
  assert.ok(Array.isArray(result.animationReview));
  const brief = await read.call("create_series_episode", {
    ...request,
    brief: true,
  });
  assert.deepEqual(brief.storyChoices, result.storyChoices);
  assert.equal(brief.animationFindingCount, result.animationReview.length);
  const directed = await read.call("list_options", {
    workflow: "series",
    format: "stickman-skit",
    example: "stick-rooftop",
  });
  const directedRequest = { storyboard: directed.storyboard, dryRun: true };
  const cut = await compare(directedRequest);
  assert.equal(
    cut.episode.scenes[4].compose.elements[0].insert.label,
    "$2,000",
  );
  assert.equal(cut.storyChoices.length, 7);
  console.log(
    "Stickman 2.0 Studio and scoped MCP agree on pose keys, choreography and review.",
  );
} finally {
  await read.close();
}
