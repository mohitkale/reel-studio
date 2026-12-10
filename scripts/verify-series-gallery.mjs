import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
const root = "examples/series/";
const read = async (f) => JSON.parse(await readFile(root + f, "utf8"));
try {
  for (const pack of await read("gallery/catalog.json")) {
    for (const [gallery, story] of pack.stories.entries()) {
      const sample = await call("list_series_formats", {
        format: pack.id,
        gallery,
      });
      assert.deepEqual(sample.storyboard, await read(story.source));
      const dry = await call("create_series_episode", {
        storyboard: sample.storyboard,
        dryRun: true,
      });
      const { authoring, ...episode } = dry.episode;
      assert.deepEqual(authoring.source, sample.storyboard);
      assert.deepEqual(episode, sample.episode);
      assert.deepEqual(episode, await read(story.episode));
    }
    console.log(pack.id, "three complete MCP replays");
  }
} finally {
  await close();
}
