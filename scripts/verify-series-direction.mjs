// Run against a local Studio with the same network policy as the production fixture.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
const browser = await chromium.launch({
  executablePath:
    process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("Studio page error", e.message));
  const origin = new URL(process.env.REEL_STUDIO_URL).origin;
  for (const name of ["six-beat-lantern", "lantern-framing"]) {
    const storyboard = JSON.parse(
      await readFile("examples/series/storyboards/" + name + ".json", "utf8"),
    );
    const cut = await call("create_series_episode", {
      storyboard,
      requestKey: randomUUID(),
    });
    assert.equal(cut.shots.length, storyboard.scenes.length);
    const scene = "setup",
      direction = { action: "compare", scene };
    const options = await call("create_series_episode", {
      id: cut.id,
      direction,
    });
    assert.equal(new Set(options.choices.map((c) => c.shot.shot)).size, 3);
    const save = await call("create_series_episode", {
      id: cut.id,
      revision: options.revision,
      direction: { action: "apply", scene, variant: 2 },
    });
    const other = (s) => s.slug !== scene;
    assert.deepEqual(
      cut.episode.scenes.filter(other),
      save.episode.scenes.filter(other),
    );
    const replay = await call("create_series_episode", {
      storyboard: save.episode.authoring.source,
      dryRun: true,
    });
    assert.deepEqual(replay.episode.scenes, save.episode.scenes);
    const undo = await call("create_series_episode", {
      id: cut.id,
      revision: save.revision,
      direction: { action: "undo", scene },
    });
    assert.deepEqual(undo.episode, cut.episode);
    await page.goto(origin + "/series/" + cut.id);
    await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
    await page.getByLabel("Scene to direct").selectOption(scene);
    await page.getByRole("button", { name: "Compare three shots" }).click();
    const images = page.locator('section[aria-label="Scene direction"] img');
    await images.first().waitFor();
    assert.equal(
      new Set(await images.evaluateAll((ns) => ns.map((n) => n.src))).size,
      3,
    );
    await page
      .getByRole("button", { name: /^Use .+ shot$/ })
      .first()
      .click();
    await page.getByRole("button", { name: "Undo direction change" }).click();
    await page
      .getByRole("button", { name: "Undo direction change" })
      .waitFor({ state: "hidden" });
    assert.deepEqual(
      (await call("get_series_episode", { id: cut.id })).episode,
      cut.episode,
    );
    console.log(
      name,
      "scoped MCP and Studio comparison, three frames, apply, undo and replay passed.",
    );
  }
} finally {
  await browser.close();
  await close();
}
