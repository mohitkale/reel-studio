import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const { call, close } = await connectFixtureClient();
const browser = await chromium.launch({
  executablePath:
    process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
});
try {
  for (const name of ["moss", "pip", "builtin", "flat-badge"]) {
    const file = "examples/series/characters/" + name + ".json";
    const source = JSON.parse(await readFile(file, "utf8"));
    const imported = await call("create_series_episode", {
      character: { action: "import", source },
    });
    const cli = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-character.ts", file],
        { encoding: "utf8" },
      ),
    );
    assert.deepEqual(imported, cli);
    assert.deepEqual(
      await call("create_series_episode", {
        character: { action: "inspect", bundle: cli.bundle },
      }),
      cli,
    );
  }
  const board = JSON.parse(
    await readFile("examples/series/storyboards/acting-solo.json", "utf8"),
  );
  const cut = await call("create_series_episode", { storyboard: board });
  const page = await browser.newPage();
  await page.goto(
    new URL("/series/" + cut.id, process.env.REEL_STUDIO_URL).href,
  );
  await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
  await page.getByText("Original characters", { exact: true }).click();
  await page.getByRole("button", { name: "Inspect character" }).click();
  await page
    .getByRole("button", { name: "Add character to storyboard" })
    .click();
  const next = JSON.parse(
    await page.getByLabel("Storyboard JSON").inputValue(),
  );
  assert.equal(next.pack.characters[0].name, "Moss");
  await page
    .getByText("Map joints and stage an action", { exact: true })
    .click();
  await page.getByLabel("Cast member", { exact: true }).selectOption("ana");
  await page.getByLabel("Action", { exact: true }).selectOption("wave");
  await page.getByRole("button", { name: "Stage mapped character" }).click();
  const mapped = JSON.parse(
    await page.getByLabel("Storyboard JSON").inputValue(),
  );
  assert.equal(mapped.pack.cast[0].rig.character, next.pack.characters[0].id);
  assert.equal(mapped.scenes[0].staging.rigActions[0].action, "wave");
  await page.getByRole("button", { name: "Preview compilation" }).click();
  await page.getByRole("button", { name: "Apply compilation" }).click();
  console.log(
    "Four CLI / MCP character imports and portable replays matched; Studio inspected and attached Moss.",
  );
} finally {
  await browser.close();
  await close();
}
