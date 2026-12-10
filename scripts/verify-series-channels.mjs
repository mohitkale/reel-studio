import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
const create = (input) => call("create_series_episode", input);
try {
  for (const name of ["clock-shop", "field-team"]) {
    const file = "examples/series/channels/" + name + "-episode.json";
    const board = JSON.parse(await readFile(file, "utf8")),
      profile = board.pack.channel.profile;
    const cli = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-compile.ts", file],
        { encoding: "utf8" },
      ),
    );
    await create({ channel: { action: "save", profile } });
    const result = await create({ storyboard: board, dryRun: true });
    assert.deepEqual(result.channel, cli.channel);
    const two = { ...profile, revision: 2, captionStyle: "pop" };
    await create({ channel: { action: "save", profile: two } });
    assert.deepEqual(
      (await create({ channel: { action: "get", id: name, revision: 1 } }))
        .profile,
      profile,
    );
    const sequel = structuredClone(board);
    sequel.pack.channel = {
      profile: two,
      previous: result.channel.continuation,
    };
    delete sequel.scenes[0].staging.continuity;
    const second = await create({ storyboard: sequel, dryRun: true });
    assert.equal(second.channel.effective.number, 2);
    assert.equal(second.channel.effective.captionStyle, "pop");
    assert.deepEqual(
      second.channel.continuation.state,
      result.channel.continuation.state,
    );
    console.log(
      name + " revisions 1 and 2 verified, JSON and scoped MCP matched.",
    );
  }
} finally {
  await close();
}
