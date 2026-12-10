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
  const page = await browser.newPage();
  for (const [n, file] of [
    "examples/series/storyboards/count-stars.json",
    "examples/series/review/preschool-needs-edits.json",
  ].entries()) {
    const storyboard = JSON.parse(await readFile(file, "utf8"));
    const local = JSON.parse(
      execFileSync(
        process.execPath,
        ["--import", "tsx", "scripts/series-child-review.ts", file],
        { encoding: "utf8" },
      ),
    );
    const cut = await call("create_series_episode", { storyboard });
    assert.equal(local.ok, n === 0);
    assert.deepEqual(cut.childReview, local);
    assert.deepEqual(
      await call("review_series_episode", { id: cut.id, childReview: true }),
      local,
    );
    await page.goto(
      new URL("/series/" + cut.id, process.env.REEL_STUDIO_URL).href,
    );
    await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
    await page.getByRole("button", { name: "Preview compilation" }).click();
    const report = page.getByRole("region", { name: "Preschool review" });
    await report.waitFor();
    for (const f of local.findings)
      assert.ok((await report.innerText()).includes(f.suggestion));
    console.log(
      file,
      local.findings.length,
      "matched findings across CLI, scoped MCP and Studio.",
    );
  }
} finally {
  await browser.close();
  await close();
}
