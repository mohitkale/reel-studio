// Browser and SDK use the same fixture against one isolated local Studio.
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
import { connectFixtureClient } from "./series-fixture-client.mjs";

const root = path.resolve(".artifacts", "v3-authoring");
await mkdir(root, { recursive: true });
const { call, close } = await connectFixtureClient();
const browser = await chromium.launch({
  executablePath:
    process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
});
try {
  const page = await browser.newPage();
  const { origin } = new URL(process.env.REEL_STUDIO_URL);
  for (const filename of ["second-cup", "fraction"]) {
    const storyboard = JSON.parse(
      await readFile(
        "examples/series/storyboards/" + filename + ".json",
        "utf8",
      ),
    );
    const [pack] = await call("list_series_formats", {
      format: storyboard.pack.id,
      schema: true,
      aspect: storyboard.format,
    });
    assert.equal(pack.version, 1);
    assert.deepEqual(pack.sampleJson, storyboard);
    const request = { storyboard, requestKey: randomUUID() };
    const preview = await call("create_series_episode", {
      storyboard,
      dryRun: true,
    });
    const first = await call("create_series_episode", request);
    assert.deepEqual(first.episode, preview.episode);
    assert.equal((await call("create_series_episode", request)).id, first.id);
    await page.goto(origin + "/series");
    await page
      .getByRole("button", { name: "New episode", exact: true })
      .click();
    await page.locator("#series-source").selectOption("compact");
    await page
      .getByLabel("Start from a pack example")
      .selectOption(storyboard.pack.id);
    await page.waitForFunction(() =>
      document.querySelector("textarea")?.value.includes('"pack"'),
    );
    assert.deepEqual(
      JSON.parse(await page.getByLabel("Storyboard JSON").inputValue()),
      storyboard,
    );
    await page.getByRole("button", { name: "Preview compilation" }).click();
    await page.getByText("Expanded episode JSON", { exact: true }).click();
    assert.deepEqual(
      JSON.parse(await page.locator("details pre").innerText()),
      preview.episode,
    );
    await page
      .getByRole("button", { name: "Save episode", exact: true })
      .click();
    await page.waitForURL(/\/series\/ep_/);
    const id = new URL(page.url()).pathname.split("/").pop();
    assert.deepEqual(
      (await call("get_series_episode", { id })).episode,
      first.episode,
    );
    const shot = await call("preview_series_episode", {
      id,
      sceneId: "s01",
      at: [{ line: 0 }],
    });
    assert.ok(shot.ok);
    await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
    storyboard.scenes[1].narration = "One more look before we finish.";
    await page.getByLabel("Storyboard JSON").fill(JSON.stringify(storyboard));
    await page.getByRole("button", { name: "Preview compilation" }).click();
    await page
      .getByText(storyboard.scenes[1].staging.key + " · changed", {
        exact: true,
      })
      .waitFor();
    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/series-episodes/start") &&
        r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Apply compilation" }).click();
    assert.ok((await saved).ok());
    await page.getByRole("tab", { name: "JSON", exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const file = path.join(root, filename + ".json");
    await (await download).saveAs(file);
    const exported = JSON.parse(await readFile(file, "utf8"));
    assert.equal(
      exported.scenes[1].lines[0].text,
      storyboard.scenes[1].narration,
    );
    assert.deepEqual(
      exported,
      (await call("get_series_episode", { id })).episode,
    );
    console.log(
      filename,
      "Studio and stdio match; preview, line edit and JSON download passed.",
    );
  }
} finally {
  await browser.close();
  await close();
}
