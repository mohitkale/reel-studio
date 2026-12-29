import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { chromium, expect } from "@playwright/test";
import { compileSeries } from "../src/series/compile";

async function check() {
  const home = readFileSync("dist/site/index.html", "utf8");
  assert.match(home, /gallery\.html#try/);
  assert.match(home, /\/releases\/latest/);
  assert.match(home, /\/blob\/main\/CONTRIBUTING\.md/);
  assert.doesNotMatch(home, /Good first issues|plan to v1\.0/);
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 920 },
        reducedMotion: width === 390 ? "reduce" : "no-preference",
      });
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      // The sample must work without an app server or remote media.
      await page.route(/^https?:/, route => route.abort());
      await page.goto(pathToFileURL(path.resolve("dist/site/index.html")).href);
      const tutorial = page.locator("#tutorial");
      await expect(page.locator("iframe")).toHaveCount(0);
      await expect(tutorial.locator(".playlist")).toHaveAttribute("href",
        "https://www.youtube.com/playlist?list=PLT835YydSNYk");
      await expect(page.locator("#storytime video[preload=none]")).toHaveCount(2);
      for (const id of ["extra-foam","special-delivery"]) {
        await expect(page.locator(`#${id} a[download]`)).toHaveAttribute("href",`storyboards/${id}.json`);
        assert.equal(readFileSync(`dist/site/storyboards/${id}.json`,"utf8"),readFileSync(`examples/series/storyboards/${id}.json`,"utf8"));
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      // Scroll the local, lazy-loaded posters into view before recording the full page.
      for (const poster of await page.locator(".tile img").all()) {
        await poster.scrollIntoViewIfNeeded();
        await poster.evaluate(el => (el as HTMLImageElement).decode());
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: "dist/gallery-check/home-" + width + ".jpg", fullPage: true });
      await tutorial.locator('[data-start="94"]').click();
      await expect(tutorial.locator("iframe")).toHaveAttribute("src",
        /youtube-nocookie\.com\/embed\/ryZNl-6sq8k\?list=PLT835YydSNYk&start=94&/);
      await tutorial.locator(".playlist").click();
      await expect(tutorial.locator("iframe")).toHaveAttribute("src",/videoseries\?list=PLT835YydSNYk&autoplay=1/);
      await page.goto(pathToFileURL(path.resolve("dist/site/gallery.html")).href + "#try");
      const films = page.locator("#illustrated-worlds");
      await expect(films.locator("video[controls][preload=none]")).toHaveCount(2);
      for (const id of ["the-shortcut", "one-small-push"]) {
        const video = films.locator(`video[poster="assets/${id}.jpg"]`);
        await expect(video).toHaveAttribute("src", new RegExp(`/worlds-v3-1-${id}\\.mp4$`));
        const saved = page.waitForEvent("download");
        await films.locator(`a[download="${id}.json"]`).click();
        const source = readFileSync(await (await saved).path(), "utf8");
        assert.equal(source, readFileSync(`examples/series/storyboards/${id}.json`, "utf8"));
        compileSeries(JSON.parse(source));
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const section = page.locator("#try");
      const line = section.locator("#opening");
      const motion = section.locator("#motion");
      const play = section.locator("button[type=submit]");
      const save = section.getByRole("button", { name: "Save storyboard" });
      await line.fill("   ");
      await expect(play).toBeDisabled();
      await expect(save).toBeDisabled();
      const literal = "<img src=x> & 5 > 4";
      await line.fill(literal);
      await expect(section.locator("strong")).toHaveText(literal);
      await expect(section.locator("img")).toHaveCount(0);
      const title = "One small push. What happens next?";
      await line.fill(title);
      const preset = width === 390 ? "pendulum" : "dominoes";
      await motion.selectOption(preset);
      const ball = section.locator("[data-body]").first();
      const initial = await ball.getAttribute("transform");
      await line.press("Enter");
      await expect(play).toHaveText("Pause preview");
      await expect(ball).not.toHaveAttribute("transform", initial!);
      await play.click();
      await expect(play).toHaveText("Play preview");
      const seek = section.locator("input[type=range]");
      await seek.fill("0");
      await expect(ball).toHaveAttribute("transform", initial!);
      await seek.fill("1.6");
      await expect(ball).not.toHaveAttribute("transform", initial!);
      assert(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await section.screenshot({ path: "dist/gallery-check/preview-" + width + ".jpg" });
      await seek.fill("5");
      await expect(play).toHaveText("Replay preview");
      const download = page.waitForEvent("download");
      await save.click();
      const board = JSON.parse(readFileSync(await (await download).path(), "utf8"));
      const { episode } = compileSeries(board);
      assert.equal(board.scenes[0].headline, title);
      assert.equal(episode.scenes[0].compose?.physics?.preset, preset);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
void check();
