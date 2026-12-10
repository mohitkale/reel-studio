import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const open = () => connectFixtureClient();
let sdk = await open();
const read = await connectFixtureClient(process.env.REEL_STUDIO_READ_TOKEN);
const submit = await connectFixtureClient(process.env.REEL_STUDIO_SUBMIT_TOKEN);
const file = "examples/series/storyboards/shadows.json";
const board = JSON.parse(await readFile(file, "utf8"));
try {
  const formats = [];
  let offset = 0;
  do {
    const page = await sdk.call("list_series_formats", { limit: 5, offset });
    assert.ok(page.formats.length <= 5);
    formats.push(...page.formats);
    offset = page.nextOffset;
  } while (offset !== null);
  assert.equal(new Set(formats.map((f) => f.id)).size, formats.length);
  for (const pack of formats) {
    const {
      formats: [{ sampleJson }],
    } = await sdk.call("list_series_formats", {
      format: pack.id,
      sampleOnly: true,
    });
    if (pack.authoring.includes("storyboard")) {
      const result = await sdk.call("create_series_episode", {
        storyboard: sampleJson,
        dryRun: true,
        brief: true,
      });
      assert.ok(result.scenes > 0);
    } else {
      const r = await sdk.call("save_series_episode", {
        episode: sampleJson,
        checkOnly: true,
      });
      assert.equal(r.ok, true);
    }
  }
  console.log(formats.length, "installed packs replayed in pages of five.");
  const key = randomUUID();
  const saved = await sdk.call("create_series_episode", {
    storyboard: board,
    requestKey: key,
  });
  const { authoring, ...episode } = saved.episode;
  assert.deepEqual(authoring.source, board);
  const cli = JSON.parse(
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/series-compile.ts", file],
      { encoding: "utf8" },
    ),
  );
  assert.deepEqual(episode, cli);
  const id = saved.id;
  assert.equal(
    (
      await sdk.call("create_series_episode", {
        storyboard: board,
        requestKey: key,
        brief: true,
      })
    ).id,
    id,
  );
  await assert.rejects(
    read.call("render_series_episode", { id, quality: "check" }),
    /does not grant production:submit/i,
  );
  const unsafe = structuredClone(board);
  unsafe.scenes[0].staging.mediaSlot = {
    id: "card",
    fallback: "quiet-room",
    file: "../fixture.png",
  };
  // Validate the portable slot contract directly through the compiler.
  await assert.rejects(
    sdk.call("create_series_episode", { storyboard: unsafe, dryRun: true }),
    /slot|staging|field|invalid|unrecognized/i,
  );
  const scene = board.scenes[0].staging.key;
  const choices = await sdk.call("create_series_episode", {
    id,
    direction: { action: "compare", scene },
  });
  assert.equal(choices.choices.length, 3);
  const revised = await sdk.call("create_series_episode", {
    id,
    revision: choices.revision,
    direction: { action: "apply", scene, variant: 1 },
  });
  await assert.rejects(
    sdk.call("create_series_episode", {
      id,
      revision: "0".repeat(64),
      storyboard: board,
    }),
    /revision/i,
  );
  const preview = await sdk.call("preview_series_episode", {
    id,
    sceneId: "s01",
    at: [{ line: 0 }],
  });
  assert.equal(preview.frames.length, 1);
  await sdk.call("review_series_episode", {
    id,
    production: { frames: false },
  });
  console.log(
    "Revision, camera comparison, preview and production review passed.",
    id,
    revised.revision,
  );
  const pending = await submit.call("render_series_episode", {
    id,
    quality: "check",
    requestKey: randomUUID(),
  });
  assert.equal(pending.state, "awaiting_approval");
  assert.equal(
    (
      await submit.call("render_series_episode", {
        jobId: pending.jobId,
        cancel: true,
      })
    ).state,
    "canceled",
  );
  const requestKey = randomUUID(),
    request = { id, quality: "check", requestKey };
  const job = await sdk.call("render_series_episode", request);
  await sdk.close();
  sdk = await open();
  const retry = await sdk.call("render_series_episode", request);
  assert.equal(retry.jobId, job.jobId);
  const result = await sdk.call("render_series_episode", {
    jobId: job.jobId,
    wait: true,
    waitSeconds: 240,
  });
  assert.equal(result.state, "succeeded", JSON.stringify(result));
  assert.ok(result.video);
  const reviewed = await sdk.client.callTool({
    name: "render_series_episode",
    arguments: { jobId: job.jobId },
  });
  assert.ok(
    reviewed.content.some(
      (item) => item.type === "image" && item.mimeType === "image/jpeg",
    ),
  );
  console.log(
    JSON.stringify({
      packs: formats.length,
      id,
      jobId: result.jobId,
      state: result.state,
      duration: result.durationSeconds,
    }),
  );
} finally {
  await Promise.all([sdk.close(), read.close(), submit.close()]);
}
