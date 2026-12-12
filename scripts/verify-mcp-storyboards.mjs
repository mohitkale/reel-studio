// Exercise the public SDK against a loopback Studio. Never submit a render or
// open user media. The temporary fixture uses the normal named-token policy.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { connectFixtureClient } from "./series-fixture-client.mjs";

const sdk = await connectFixtureClient();
const options = (args) => sdk.call("list_options", args);
const checkSeries = (storyboard, brief = true) =>
  sdk.call("create_series_episode", { storyboard, brief, dryRun: true });

try {
  const { tools } = await sdk.client.listTools();
  const { features } = await options({ workflow: "features" });
  assert.deepEqual(
    features.flatMap((f) => f.tools).sort(),
    tools.map((t) => t.name).sort(),
  );
  const { fields } = await options({ field: "index" });
  for (const expected of [
    "staging.shot",
    "pack.cinematic",
    "staging.map",
    "podcast",
    "recipe.quiz",
  ]) {
    assert.ok(fields.includes(expected), expected);
  }
  for (const field of fields) {
    const result = await options({ field });
    assert.ok(result.schema, field);
  }
  const { formats } = await options({ workflow: "series" });
  const { starters } = await sdk.call("list_series_formats", {
    starter: "all",
  });
  assert.ok(starters.length);
  const requiredCuts = new Set(["from-dew-to-orbit", "universe-in-a-drop"]);
  let cuts = 0;
  for (const { id: format } of formats) {
    const scope = { workflow: "series", format };
    const { examples } = await options(scope);
    assert.ok(examples.length, format);
    for (const example of examples) {
      const { storyboard } = await options({ ...scope, example });
      const result = await checkSeries(storyboard);
      assert.ok(result.duration > 0 && !result.id, example);
      requiredCuts.delete(example);
      cuts++;
      if (example === "from-dew-to-orbit") {
        assert.deepEqual(
          result.cinematic.map((s) => s.startSeconds),
          [0, 2, 4],
        );
        storyboard.scenes[0].staging.shot.beats = 6;
        const changed = await checkSeries(storyboard);
        assert.deepEqual(
          changed.cinematic.map((s) => s.startSeconds),
          [0, 3, 5],
        );
        assert.equal(changed.duration, 9);
        storyboard.scenes[1].staging.shot.camera.movement = "bogus";
        const invalid = await sdk.client.callTool({
          name: "create_series_episode",
          arguments: { storyboard, dryRun: true },
        });
        assert.ok(invalid.isError);
        assert.match(invalid.content[0].text, /camera|movement/i);
      }
      if (example === "universe-in-a-drop") {
        const { episode } = await checkSeries(storyboard, false);
        const { authoring, ...expanded } = episode;
        assert.deepEqual(authoring.source, storyboard);
        const cli = execFileSync(
          process.execPath,
          [
            "--import",
            "tsx",
            "scripts/series-compile.ts",
            "examples/series/storyboards/universe-in-a-drop.json",
          ],
          { encoding: "utf8" },
        );
        assert.deepEqual(expanded, JSON.parse(cli));
      }
    }
  }
  assert.equal(requiredCuts.size, 0, "Missing directed storyboards");
  for (const { id } of starters) {
    const { sampleJson } = await sdk.call("list_series_formats", {
      starter: id,
    });
    const checked = await checkSeries(sampleJson);
    assert.ok(!checked.id && checked.scenes > 0, id);
  }
  let standalone = 0;
  for (const workflow of ["video", "podcast"]) {
    const { examples } = await options({ workflow });
    assert.ok(examples.length, workflow);
    for (const example of examples) {
      const { storyboard } = await options({ workflow, example });
      const result = await sdk.call("create_" + workflow, {
        storyboard,
        dryRun: true,
      });
      assert.ok(
        result.dryRun && result.plan.estimatedSeconds > 0 && !result.jobId,
        example,
      );
      standalone++;
    }
  }
  console.log("Storyboard dry runs passed", {
    formats: formats.length,
    cuts,
    starters: starters.length,
    standalone,
    fields: fields.length,
    features: features.length,
  });
} finally {
  await sdk.close();
}
