import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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
const read = async (file) => JSON.parse(await readFile(file, "utf8"));
const cli = (...args) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/series-art.ts", ...args],
      { encoding: "utf8" },
    ),
  );
try {
  const dir = "examples/series/art/";
  for (const file of ["bank-props.json", "bank-backgrounds.json"]) {
    assert.deepEqual(
      await call("list_series_formats", { graphics: await read(dir + file) }),
      cli(dir + file),
    );
  }
  const pack = await read(dir + "library-pack.json");
  const checked = await call("create_series_episode", {
    validateArtPack: pack,
  });
  assert.deepEqual(checked, cli("--validate", dir + "library-pack.json"));
  const storyboard = await read("examples/series/storyboards/camera-slot.json");
  const cut = await call("create_series_episode", {
    storyboard,
    requestKey: randomUUID(),
  });
  assert.equal(cut.mediaSlots[0].source, "prop-camera");
  const bound = await call("add_series_media", {
    id: cut.id,
    path: "public/series-art/prop-globe.png",
    bind: { scene: "lens", slot: "subject", revision: cut.revision },
  });
  assert.equal(bound.mediaSlots[0].fallback, false);
  const original = await call("create_series_episode", {
    id: cut.id,
    revision: bound.revision,
    storyboard,
  });
  const changed = structuredClone(storyboard);
  changed.pack.artwork = pack;
  changed.scenes[0].staging.mediaSlot.fallback = "reading-card";
  const replace = await call("create_series_episode", {
    id: cut.id,
    revision: original.revision,
    storyboard: changed,
  });
  assert.equal(replace.mediaSlots[0].sha256, checked.assets[0].sha256);
  assert.equal(replace.slotChanges[0].before.fallback, "prop-camera");
  await assert.rejects(
    call("create_series_episode", {
      id: cut.id,
      revision: replace.revision,
      storyboard: {
        ...changed,
        pack: {
          ...changed.pack,
          artwork: {
            ...pack,
            assets: [...pack.assets, { id: "loop", name: "Loop", ref: "loop" }],
          },
        },
      },
    }),
    /yclic/,
  );
  assert.deepEqual(
    (await call("get_series_episode", { id: cut.id })).episode,
    replace.episode,
  );
  await call("create_series_episode", {
    id: cut.id,
    revision: replace.revision,
    storyboard,
  });
  const page = await browser.newPage();
  await page.goto(
    new URL("/series/" + cut.id, process.env.REEL_STUDIO_URL).href,
  );
  await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
  await page.getByRole("button", { name: "Browse local artwork" }).click();
  await page.getByLabel("Search artwork").fill("bank");
  await page.getByLabel("Artwork role").selectOption("prop");
  await page.getByLabel("Artwork license").selectOption("MIT");
  await page.getByLabel("Artwork aspect").selectOption("9:16");
  await page.locator('img[src="/series-art/prop-bank.png"]').waitFor();
  await page.getByText("Community art pack", { exact: true }).click();
  await page.getByRole("button", { name: "Load starter manifest" }).click();
  await page.getByRole("button", { name: "Validate art pack" }).click();
  const previous = await page.getByLabel("Storyboard JSON").inputValue();
  await page
    .getByRole("button", { name: "Use Reading card", exact: true })
    .click();
  assert.equal(
    JSON.parse(await page.getByLabel("Storyboard JSON").inputValue()).scenes[0]
      .staging.mediaSlot.fallback,
    "reading-card",
  );
  await page.getByRole("button", { name: "Undo artwork replacement" }).click();
  assert.equal(await page.getByLabel("Storyboard JSON").inputValue(), previous);
  console.log(
    "CLI and scoped MCP catalog rankings, community graphics, creator binding, atomic rejection, and Studio preview, replacement and undo passed.",
  );
} finally {
  await browser.close();
  await close();
}
