import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const origin = process.env.REEL_STUDIO_URL;
assert.equal(origin, "http://127.0.0.1:" + process.env.E2E_PORT);
const read = await connectFixtureClient(process.env.REEL_STUDIO_READ_TOKEN);
const browser = await chromium.launch({
  executablePath:
    process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
});
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(120000);
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  page.on("pageerror", (err) => console.log(err.stack?.slice(0, 500)));
  await page.request.get(origin + "/gallery");
  await page.request.get(origin + "/api/series-formats?recipes=true");
  await page.goto(origin + "/gallery", { waitUntil: "domcontentloaded" });
  const section = page.getByRole("region", { name: "Local recipes" });
  const cards = section.locator("button[aria-pressed]");
  const video = section.locator("video");
  await video.waitFor();
  const recipes = (q) => read.call("list_series_formats", { recipes: q });
  const all = await recipes({});
  assert.equal(all.items.length, 6);
  assert.deepEqual(all.issues, []);
  for (const [i, item] of all.items.entries()) {
    const card = cards.nth(i);
    assert.ok((await card.innerText()).includes(item.title));
    await card.press("Enter");
    const player = section.getByLabel(item.title + " preview");
    await player.waitFor();
    const beat = item.beats.at(-1);
    await section
      .getByRole("button", {
        name: beat.start.toFixed(2) + "s · " + beat.role + " · " + beat.label,
        exact: true,
      })
      .press("Enter");
    await page.waitForFunction(
      ({ at, url }) => {
        const el = document.querySelector(
          'section[aria-label="Local recipes"] video',
        );
        return (
          el?.currentSrc.endsWith(url) &&
          el.readyState > 1 &&
          el.currentTime >= at
        );
      },
      { at: beat.start, url: item.preview.url },
    );
    assert.equal(
      createHash("sha256")
        .update(readFileSync("public" + item.preview.url))
        .digest("hex"),
      item.preview.sha256,
    );
    if (item.sound !== "silent")
      await section
        .getByRole("button", { name: "Enable sound" })
        .press("Enter");
    assert.ok(
      await page.evaluate(
        () =>
          [...document.querySelectorAll("video")].filter(
            (v) => !v.paused && !v.muted,
          ).length <= 1,
      ),
    );
    await section.getByRole("button", { name: "Replay" }).press("Enter");
    await section
      .getByRole("button", { name: "Copy MCP prompt" })
      .press("Enter");
    assert.equal(
      await section.getByLabel("Copy prompt manually").inputValue(),
      item.prompt,
    );
    const message = JSON.parse(item.prompt.match(/\{"recipes":.*?\}\}/)[0]);
    const source = (await read.call("list_series_formats", message)).items[0]
      .storyboard;
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      section.getByRole("button", { name: "Download JSON" }).click(),
    ]);
    assert.deepEqual(
      JSON.parse(readFileSync(await file.path(), "utf8")),
      source,
    );
    const dry = await read.call("create_series_episode", {
      storyboard: source,
      dryRun: true,
    });
    assert.equal(dry.episode.scenes.length, item.beats.length);
    console.log("Seek, replay, clipboard fallback, download and SDK", item.id);
  }
  assert.ok(
    !existsSync("media/series") ||
      !(await import("node:fs"))
        .readdirSync("media/series")
        .some((f) => f.startsWith("ep_")),
  );
  assert.ok(
    await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    "Recipe gallery overflow",
  );
} finally {
  await browser.close();
  await read.close();
}
