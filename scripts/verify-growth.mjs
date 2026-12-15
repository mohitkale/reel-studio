import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { connectFixtureClient } from "./series-fixture-client.mjs";

const origin = process.env.REEL_STUDIO_URL;
assert.equal(
  origin,
  "http://127.0.0.1:" + process.env.E2E_PORT,
  "Run with series-fixture-studio.mjs",
);
const storyboard = JSON.parse(
  readFileSync("examples/series/growth/lost-phone.json", "utf8"),
);
const read = await connectFixtureClient(process.env.REEL_STUDIO_READ_TOKEN);
const write = await connectFixtureClient();
const tool = "create_series_episode";
async function studio(request) {
  const response = await fetch(origin + "/api/series-episodes/start", {
    method: "POST",
    headers: {
      authorization: "Bearer " + process.env.REEL_STUDIO_READ_TOKEN,
      "content-type": "application/json",
    },
    body: JSON.stringify(request),
    redirect: "error",
  });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result.error));
  return result;
}
try {
  assert.ok(
    (await read.call("list_options", { field: "staging.reaction" })).schema,
  );
  const request = { storyboard, dryRun: true };
  const plan = await read.call(tool, request);
  assert.deepEqual(plan, await studio(request));
  assert.equal(plan.reactions[0].actor, "kit");
  assert.ok(!plan.id);
  console.log(
    "Lost phone: identical Studio and scoped stdio dry run",
    plan.duration,
    "seconds",
  );
  const { items } = await read.call("list_series_formats", {
    reactions: { intent: "awkward", limit: 2 },
  });
  assert.equal(items.length, 2);
  const { id, revision } = await write.call(tool, {
    storyboard,
    requestKey: "lost-phone",
  });
  const scene = "opening";
  for (const { example: reaction } of items) {
    const trial = {
      id,
      revision,
      performance: { action: "audition", scene, reaction },
    };
    assert.deepEqual(await read.call(tool, trial), await studio(trial));
  }
  const apply = {
    id,
    revision,
    performance: { action: "apply", scene, reaction: items[0].example },
  };
  await assert.rejects(read.call(tool, apply));
  const selected = await write.call(tool, apply);
  await assert.rejects(write.call(tool, apply), /changed/i);
  assert.deepEqual(
    selected.episode.scenes.slice(1),
    plan.episode.scenes.slice(1),
  );
  const undo = await write.call(tool, {
    id,
    revision: selected.revision,
    performance: { action: "undo", scene },
  });
  assert.deepEqual(undo.episode, plan.episode);
  console.log("Two auditions, scoped apply, stale refusal and undo passed.");
  const options = await read.call(tool, { id, hook: { action: "plan" } });
  assert.deepEqual(options, await studio({ id, hook: { action: "plan" } }));
  assert.equal(options.takes.length, 3);
  for (const { opening } of options.takes) {
    const body = { id, revision, hook: { action: "audition", opening } };
    const a = await read.call(tool, body);
    assert.deepEqual(a, await studio(body));
    assert.deepEqual(a.episode.scenes.slice(1), plan.episode.scenes.slice(1));
  }
  const { opening, variant } = options.takes[1];
  const choice = {
    id,
    revision,
    hook: { action: "copy", opening, variant, key: "deadpan-test" },
  };
  await assert.rejects(read.call(tool, choice));
  const chosen = await write.call(tool, choice);
  assert.equal((await write.call(tool, choice)).id, chosen.id);
  const loaded = (await read.call("get_series_episode", { id: chosen.id }))
    .episode;
  assert.deepEqual(loaded, chosen.episode);
  const replay = await read.call(tool, {
    storyboard: loaded.authoring.source,
    dryRun: true,
  });
  assert.deepEqual(replay.episode.scenes, loaded.scenes);
  console.log(
    "Three takes and repeat-safe copy passed. Saved JSON replays with identical scenes.",
  );
  const browser = await chromium.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    page.setDefaultTimeout(120000);
    page.on("pageerror", (error) => console.error(error.message));
    page.on("response", (res) => {
      if (res.status() >= 400)
        console.log("HTTP", res.status(), new URL(res.url()).pathname);
    });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await page.goto(origin + "/series/" + id, {
      waitUntil: "domcontentloaded",
    });
    const press = async (name) => {
      const button = page.getByRole("button", { name, exact: true });
      await button.and(page.locator(":enabled")).waitFor();
      console.log("Keyboard", name);
      await button.focus();
      await button.press("Enter");
    };
    await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
    await press("Browse reactions");
    await page.getByLabel("Reaction actor").selectOption("kit");
    await page.getByLabel("Reaction intent").fill("awkward");
    await press("Audition wrong-room");
    await page.getByText(/wrong-room · .*s scene/).waitFor();
    await press("Audition awkward-wave");
    await page.getByText(/awkward-wave · .*s scene/).waitFor();
    await page.getByText("Preview current", { exact: true }).waitFor();
    const preview = () =>
      JSON.parse(
        readFileSync("media/series/" + id + "/preview/episode.json", "utf8"),
      ).scenes[0];
    assert.equal(preview().reaction.id, "awkward-wave");
    await page
      .getByRole("button", { name: "Save reaction", exact: true })
      .click();
    await page.getByRole("button", { name: "Undo reaction" }).waitFor();
    assert.deepEqual(
      (await read.call("get_series_episode", { id })).episode,
      selected.episode,
    );
    await press("Undo reaction");
    await page
      .getByRole("button", { name: "Undo reaction" })
      .waitFor({ state: "hidden" });
    await press("Compare openings");
    await page.route("**/preview", (route) => route.abort());
    await press("Preview Quick");
    await page.getByRole("button", { name: "Retry preview" }).waitFor();
    await page.unroute("**/preview");
    await press("Retry preview");
    await page.getByText("Preview current", { exact: true }).waitFor();
    await press("Preview Silent");
    await page
      .locator("strong")
      .filter({ hasText: /^Silent · [0-9.]+s estimated$/ })
      .waitFor();
    await page.getByText("Preview current", { exact: true }).waitFor();
    assert.equal(preview().opening.style, "silent");
    await press("Preview Deadpan");
    await page
      .locator("strong")
      .filter({ hasText: /^Deadpan · [0-9.]+s estimated$/ })
      .waitFor();
    await page.getByText("Preview current", { exact: true }).waitFor();
    assert.equal(preview().opening.delivery.preset, "deadpan");
    await page.locator('button[title*="opening · audio ready"]').waitFor();
    await press("Enable sound");
    await press("Play");
    await page.waitForFunction(() =>
      [...document.querySelectorAll("audio")].some(
        (a) => !a.muted && !a.paused && a.currentTime > 0.1,
      ),
    );
    await press("Back to the start");
    await press("Pause");
    assert.ok(
      await page
        .locator('section[aria-label="Hook Factory"]')
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "Opening controls overflow the phone",
    );
    await press("Update saved opening");
    await page.getByText(/Opening saved/).waitFor();
    const ui = (await read.call("get_series_episode", { id })).episode;
    assert.deepEqual(ui, chosen.episode);
    await press("Restore original opening");
    await page.getByText(/Original opening restored/).waitFor();
    assert.deepEqual(
      (await read.call("get_series_episode", { id })).episode,
      plan.episode,
    );
    console.log(
      "Mobile keyboard auditions, failed preview, retry, rewind, apply and restore agree with stdio.",
    );
  } finally {
    await browser.close();
  }
  const requestRender = {
    id: chosen.id,
    quality: "draft",
    requestKey: "selected-deadpan",
  };
  const job = await write.call("render_series_episode", requestRender);
  assert.equal(
    (await write.call("render_series_episode", requestRender)).jobId,
    job.jobId,
  );
  let rendered = job;
  for (
    let poll = 0;
    poll < 10 && !["succeeded", "failed", "cancelled"].includes(rendered.state);
    poll++
  ) {
    rendered = await write.call("render_series_episode", {
      id: chosen.id,
      jobId: job.jobId,
      wait: true,
      waitSeconds: 90,
    });
    console.log("Draft worker", rendered.state);
  }
  assert.equal(rendered.state, "succeeded", JSON.stringify(rendered));
  assert.ok(rendered.video);
  console.log("Selected draft exported by the local worker.");
} finally {
  await write.close();
  await read.close();
}
