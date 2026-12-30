import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { chromium, expect, type Page } from "@playwright/test";
import { compileSeries } from "../src/series/compile";

const creative = [
  "special-delivery","they-need-the-box","double-coffee","what-did-i-miss","five-stars",
  "the-new-hire","the-forecast-said-sunny","extra-foam","last-bean","one-more-turn",
  "the-last-white-kurta","the-shortcut","one-small-push","vinyl-to-saturn",
  "universe-in-a-drop","impossible-transitions","they-need-the-box-portrait","coffee-refill","suitcase-holiday",
];
const oldIds = (JSON.parse(readFileSync("examples/niches.json","utf8")) as {
  entries: {file: string}[];
}).entries.map(({file}) => file.replace(/\.json$/, ""));
const entry = (page: string) => pathToFileURL(path.resolve("dist/site/"+page+".html")).href;

async function checkFilmCards(page: Page) {
  await expect(page.locator(".film video[controls][preload=none]")).toHaveCount(19);
  for (const id of creative) {
    const card = page.locator(".film#"+id);
    const film = card.locator("video");
    const world = ["one-small-push","the-shortcut"].includes(id);
    const story = ["special-delivery","they-need-the-box","extra-foam"].includes(id);
    const file = (world ? "worlds-v3-1-" : story ? "storytime-v3-2-" : "films-v1-") + id;
    const poster = id === "extra-foam" ? "extra-foam-cast.webp" : id + (world ? ".jpg" : ".webp");
    await expect(film).toHaveAttribute("poster", "assets/"+poster);
    await expect(film).toHaveAttribute("src", new RegExp("/"+file+"\\.mp4$"));
    assert(readFileSync("dist/site/assets/"+poster).length > 0);
    if (!["vinyl-to-saturn","universe-in-a-drop","impossible-transitions"].includes(id)) {
      await expect(film.locator("track[kind=captions]")).toHaveAttribute("src","assets/"+id+".vtt");
      assert.match(readFileSync("dist/site/assets/"+id+".vtt","utf8"),/^WEBVTT[\s\S]*-->/);
    }
    if (["coffee-refill","suitcase-holiday"].includes(id)) {
      await expect(card.getByText("Watch only")).toHaveCount(1);
      await expect(card.locator("a[download]")).toHaveCount(0);
    } else {
      await expect(card.locator("a[download]")).toHaveAttribute("href","storyboards/"+id+".json");
    }
  }
}

async function checkPublicPages(page: Page) {
  await page.goto(entry("showcase"));
  await checkFilmCards(page);
  await expect(page.locator("video")).toHaveCount(19);
  await expect(page.locator(".spotlight .film-play")).toBeInViewport();
  await expect(page.locator('.billboard a[href="gallery.html#try"]')).toBeVisible();
  if (requirePreviews && page.viewportSize()?.width === 390) {
    for (const id of creative) {
      const card = page.locator(".film#"+id);
      const video = card.locator("video");
      await video.evaluate((v: HTMLVideoElement) => {
        v.muted = true;
        if (v.textTracks[0]) v.textTracks[0].mode = "showing";
      });
      await card.locator(".film-play").press("Enter");
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) =>
        v.error?.message ?? v.currentTime), { timeout: 8000 }).toBeGreaterThan(.1);
      if (await video.locator("track").count()) {
        await expect.poll(() => video.evaluate((v: HTMLVideoElement) =>
          v.textTracks[0]?.cues?.length ?? 0)).toBeGreaterThan(0);
      }
      const dimensions = await video.evaluate((v: HTMLVideoElement) => {
        v.pause();
        return [v.videoWidth, v.videoHeight];
      });
      assert(dimensions.every(n => n > 0 && n <= 960));
      const [w,h] = (await card.locator(".film-title span").innerText()).split(":").map(Number);
      assert(Math.abs(dimensions[0]! / dimensions[1]! - w! / h!) < .01);
    }
  }
  await page.locator('[data-filter="cinematic"]').click();
  await expect(page.locator("[data-kind]:visible video")).toHaveCount(3);
  await page.locator('.ideas a[href="#five-stars"]').click();
  await expect(page.locator("#five-stars")).toBeVisible();
  await page.locator('[data-filter="all"]').click();
  await expect(page.locator(".film:visible")).toHaveCount(19);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.equal(oldIds.length,30);
  for (const id of oldIds)
    await expect(page.locator(".old-film#"+id)).toHaveAttribute("href","explainers.html#"+id);
  await page.goto(entry("showcase")+"#"+oldIds[0]);
  await expect(page).toHaveURL(entry("explainers")+"#"+oldIds[0]);
  await expect(page.locator("video[controls][preload=none]")).toHaveCount(30);
  for (const id of oldIds) {
    const card = page.locator("article#"+id);
    const poster = await card.locator("video").getAttribute("poster");
    assert(poster?.endsWith("/niche-"+id+".jpg"));
    await expect(card.locator("video")).toHaveAttribute("src",new RegExp("/niche-"+id+"\\.mp4$"));
    await expect(card.locator("a[download]")).toHaveAttribute("href","storyboards/"+id+".json");
    assert.equal(readFileSync("dist/site/storyboards/"+id+".json","utf8"),readFileSync("examples/niches/"+id+".json","utf8"));
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.goto(entry("mcp"));
  await expect(page.locator("#special-delivery video")).toHaveCount(1);
  await expect(page.locator("#setup details[open]")).toHaveCount(0);
  await page.locator("#setup summary").first().press("Enter");
  await expect(page.locator("#setup details[open] code")).toBeVisible();
  await page.goto(entry("docs/index"));
  await expect(page.locator(".doc-paths a > img")).toHaveCount(4);
}

const requirePreviews = process.argv.includes("--require-previews");

function checkMediaFiles() {
  const checked = new Set<string>();
  for (const name of ["index", "gallery", "showcase", "explainers", "mcp"]) {
    const html = readFileSync(`dist/site/${name}.html`, "utf8");
    const players = [...html.matchAll(/<(?:video|audio)\b[^>]*>/g)];
    assert(players.length > 0, `No players found on ${name}`);
    for (const [tag] of players) {
      assert.match(tag, /preload="none"/);
      const src = /\bsrc="(previews\/[\w-]+\.mp[34])"/.exec(tag)?.[1];
      assert(src, `Expected a bundled preview in ${tag}`);
      if (checked.has(src)) continue;
      checked.add(src);
      const data = readFileSync(`dist/site/${src}`);
      assert(data.length > 0 && data.length <= 3_000_000, `Size outside budget for ${src}`);
      if (src.endsWith(".mp4")) {
        const index = data.indexOf("moov");
        assert(index > 0 && index < data.indexOf("mdat"), `Missing fast start for ${src}`);
      }
    }
  }
}

async function checkHomepagePlayback(page: Page) {
  const videos = page.locator("video");
  await expect(videos).toHaveCount(5);
  assert(await videos.evaluateAll((elements: HTMLVideoElement[]) =>
    elements.every(el => el.readyState === 0)));
  for (const player of await videos.all()) {
    await player.scrollIntoViewIfNeeded();
    const hero = await player.evaluate((video: HTMLVideoElement) => {
      video.muted = true;
      return video.classList.contains("hero-video");
    });
    if (hero) {
      await page.locator(".premiere").click();
    } else {
      await player.evaluate((el: HTMLVideoElement) => { void el.play(); });
    }
    await expect.poll(() => player.evaluate((el: HTMLVideoElement) => el.error?.message ?? el.currentTime),
      { timeout: 8000 }).toBeGreaterThan(0.1);
    const width = await player.evaluate((el: HTMLVideoElement) => { el.pause(); return el.videoWidth; });
    assert(width > 0 && width <= 960);
  }
  // A bad response must offer a recovery path, even on the custom hero player.
  const hero = page.locator("video.hero-video");
  const source = await hero.evaluate((el: HTMLVideoElement) => el.src);
  await hero.evaluate((el: HTMLVideoElement) => { el.src = "data:video/mp4,invalid"; el.load(); });
  const retry = page.locator(".screen .media-status button");
  await expect(retry).toBeVisible();
  await hero.evaluate((el: HTMLVideoElement, url) => { el.src = url; }, source);
  await retry.click();
  await expect.poll(() => hero.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0.1);
  await expect(retry).toHaveCount(0);
  await hero.evaluate((el: HTMLVideoElement) => el.pause());
}

async function check() {
  const home = readFileSync("dist/site/index.html", "utf8");
  assert.match(home, /gallery\.html#try/);
  assert.match(home, /\/releases\/latest/);
  assert.match(home, /\/blob\/main\/CONTRIBUTING\.md/);
  assert.doesNotMatch(home, /Good first issues|plan to v1\.0/);
  if (requirePreviews) checkMediaFiles();
  for (const id of creative.slice(0, -2)) {
    compileSeries(JSON.parse(readFileSync("dist/site/storyboards/"+id+".json","utf8")));
  }
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const plain = await browser.newPage({javaScriptEnabled:false, viewport:{width:360,height:844}});
    await plain.route(/^https?:/, route => route.abort());
    await plain.goto(entry("showcase"));
    await expect(plain.locator(".film:visible video[controls]")).toHaveCount(19);
    await expect(plain.locator(".filters")).toBeHidden();
    await plain.close();
    for (const width of [390, 1280, 1440]) {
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
      const featured = page.locator("#they-need-the-box video.hero-video");
      await expect(featured).toHaveAttribute("poster","assets/they-need-the-box.webp");
      await expect(featured).toHaveAttribute("src",/\/storytime-v3-2-they-need-the-box\.mp4$/);
      for (const id of ["they-need-the-box","extra-foam","special-delivery"]) {
        await expect(page.locator(`#${id} track[kind=captions]`)).toHaveAttribute("src",`assets/${id}.vtt`);
        await expect(page.locator(`#${id} a[href$="storytime-v3-2-${id}.mp4"]`)).toHaveCount(1);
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
      if (requirePreviews && width === 390) await checkHomepagePlayback(page);
      await tutorial.locator('[data-start="94"]').click();
      await expect(tutorial.locator("iframe")).toHaveAttribute("src",
        /youtube-nocookie\.com\/embed\/ryZNl-6sq8k\?list=PLT835YydSNYk&start=94&/);
      await tutorial.locator(".playlist").click();
      await expect(tutorial.locator("iframe")).toHaveAttribute("src",/videoseries\?list=PLT835YydSNYk&autoplay=1/);
      await page.goto(pathToFileURL(path.resolve("dist/site/gallery.html")).href + "#try");
      await checkFilmCards(page);
      await expect(page.locator("#storytime video[controls][preload=none]")).toHaveCount(9);
      await expect(page.locator("#video-examples .template")).toHaveCount(12);
      await expect(page.locator("#video-examples video")).toHaveCount(11);
      await expect(page.locator("#video-examples audio")).toHaveCount(1);
      await expect(page.locator("#video-examples details[open]")).toHaveCount(0);
      await expect(page.locator("video")).toHaveCount(30);
      for (const id of ["listicle", "product-launch", "how-to", "explainer", "data-story",
        "developer-demo", "comparison", "motivation", "myth-vs-fact", "news-recap", "story", "podcast"]) {
        const card = page.locator("#video-examples .template#" + id);
        const player = card.locator("[controls][preload=none]");
        const file = "/gallery-" + id;
        if (id !== "podcast") {
          assert((await player.getAttribute("poster"))?.endsWith(file + ".jpg"));
        }
        assert((await player.getAttribute("src"))?.endsWith(file + (id === "podcast" ? ".mp3" : ".mp4")));
        await expect(card.locator("a[download]")).toHaveAttribute("href", "storyboards/" + id + ".json");
        await expect(card.locator("[data-board]")).toHaveCount(1);
      }
      await expect(page.locator("#storytime #they-need-the-box a[download]")).toHaveAttribute("href","storyboards/they-need-the-box.json");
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
      await checkPublicPages(page);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
void check();
