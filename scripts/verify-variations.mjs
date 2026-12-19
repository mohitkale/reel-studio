import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
async function watch(id, batch) {
  const browser = await chromium.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    page.setDefaultTimeout(120000);
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    const url = origin + "/series/" + id;
    await page.request.get(url);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const button = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("tab", { name: "Storyboard", exact: true }).click();
    await page
      .getByText("Variations · plan and compare", { exact: true })
      .click();
    await page.getByText("Advanced · open by batch digest").click();
    await page.getByLabel("Batch digest").fill(batch);
    await button("Open or refresh batch");
    await button("Compare or refresh cuts");
    await button("Listen to baseline");
    await button("Play together");
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('video[aria-label$="preview"]')].filter(
          (v) => v.currentTime > 0.1 && !v.paused,
        ).length === 2,
    );
    await button("Listen to candidate");
    await page.waitForFunction(
      () =>
        !document.querySelector('video[aria-label="Candidate preview"]')
          .muted &&
        document.querySelector('video[aria-label="Baseline preview"]').muted,
    );
    await button("Beat 2");
    await button("Pause all");
    await page.getByText(/Creator preference ·/).waitFor();
    console.log(
      "Mobile comparison, captions, audio handoff and preference reopened",
    );
  } finally {
    await browser.close();
  }
}
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { connectFixtureClient } from "./series-fixture-client.mjs";
const origin = process.env.REEL_STUDIO_URL;
assert.equal(origin, "http://127.0.0.1:" + process.env.E2E_PORT);
const read = await connectFixtureClient(process.env.REEL_STUDIO_READ_TOKEN);
const write = await connectFixtureClient();
const tool = "create_series_episode";
const call = async (growth, client = read, attempt = 0) => {
  try {
    return await client.call(tool, { growth });
  } catch (e) {
    if (
      attempt >= 3 ||
      (!/DOCTYPE|Unexpected end of JSON|Unexpected token '<'/.test(e.message) &&
        !(
          /HTTP 500/.test(e.message) &&
          readFileSync("../server.log", "utf8")
            .slice(-2000)
            .match(/Unexpected end of JSON input|Manifest file is empty/)
        ))
    )
      throw e;
    await delay(1000);
    return call(growth, client, attempt + 1);
  }
};
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
async function parity(growth, attempt = 0) {
  const response = await fetch(origin + "/api/series-episodes/start", {
    method: "POST",
    headers: {
      authorization: "Bearer " + process.env.REEL_STUDIO_READ_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ growth }),
  });
  if (
    attempt < 2 &&
    response.status === 500 &&
    response.headers.get("content-type")?.includes("text/html")
  ) {
    console.log("Retrying read-only preview after dev server recompile");
    await delay(1000);
    return parity(growth, attempt + 1);
  }
  const report = await call(growth);
  assert.deepEqual(await response.json(), report);
  return report;
}
try {
  assert.ok((await call({ action: "schema" })).oneOf);
  const source = await parity({ action: "remix", from: "promo-solution" });
  const storyboard = source.storyboard;
  storyboard.title = "Find my note";
  storyboard.scenes[0].narration = storyboard.scenes[0].headline =
    "Where did my note go?";
  const copy = {
    action: "remix",
    from: "promo-solution",
    revision: source.revision,
    storyboard,
  };
  const dry = await parity(copy);
  const save = { ...copy, accept: dry.accept, requestKey: "new-notes" };
  await assert.rejects(call(save));
  const { id, savedRevision } = await call(save, write);
  assert.equal((await call(save, write)).id, id);
  console.log("Remix", id);
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=640x360:rate=30",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=560",
    "-t",
    "3",
    "-c:v",
    "libx264",
    "-c:a",
    "aac",
    "test.mp4",
  ]);
  const { src } = await write.call("add_series_media", {
    id,
    path: "test.mp4",
    keepAudio: true,
  });
  const pin = await read.call(tool, { id, promoFile: src });
  storyboard.pack.promo.clips = [
    {
      ...pin,
      scene: "demo-1",
      start: 0.4,
      end: 2.5,
      fit: "contain",
      focus: [0.5, 0.5],
      volume: 0.22,
      credit: "Original synthetic test pattern",
    },
  ];
  const { revision } = await write.call(tool, {
    id,
    revision: savedRevision,
    storyboard,
  });
  const sequel = await parity({ action: "remix", from: id });
  assert.deepEqual(sequel.storyboard.pack, storyboard.pack);
  console.log("Clip substitution", src, pin.sha256);
  const spec = json("examples/series/growth/variations.json");
  const plan = await parity({ action: "plan", id, revision, spec });
  assert.ok(plan.accept, JSON.stringify(plan.issues));
  const batch = plan.accept;
  const start = {
    action: "batch",
    operation: "start",
    id,
    batch,
    spec,
    revision,
  };
  await assert.rejects(call(start));
  const running = await call(start, write);
  console.log(
    "Queue",
    running.rows.map((r) => [r.state, r.error]),
  );
  const compare = { action: "compare", id, batch };
  const manage = (operation) =>
    call({ action: "batch", operation, id, batch }, write);
  const poll = async (delivery = false) => {
    for (let i = 0; i < 300; i++) {
      const view = await call(compare);
      const rows = delivery ? [view.delivery] : view.rows;
      if (i % 6 === 0) console.log(rows.map((r) => [r.state, r.error]));
      if (
        rows.some((r) =>
          ["failed", "missing", "cancelled", "canceled"].includes(r.state),
        )
      )
        throw Error(JSON.stringify(rows.map((r) => r.error)));
      if (rows.every((r) => r.video)) return view;
      await delay(4000);
    }
    throw Error("Worker timeout");
  };
  await manage("cancel");
  for (let attempt = 0; attempt < 90; attempt++) {
    const cancelled = await call(compare);
    if (
      cancelled.rows.every((r) =>
        ["cancelled", "canceled", "failed", "succeeded"].includes(r.state),
      )
    )
      break;
    await delay(1000);
  }
  const path = "media/series/" + id + "/" + src;
  renameSync(path, path + ".away");
  try {
    await assert.rejects(manage("resume"));
  } finally {
    renameSync(path + ".away", path);
  }
  const resumed = await manage("resume");
  console.log(
    "Resumed",
    resumed.rows.map((r) => [r.attempt, r.state]),
  );
  const view = await poll();
  assert.deepEqual(
    (await call(start, write)).rows.map((r) => r.job),
    view.rows.map((r) => r.job),
  );
  const row = view.rows[1];
  const choose = {
    action: "choose",
    id,
    batch,
    variant: row.variant,
    sha256: row.sha256,
    revision,
    preferenceRevision: view.preferenceRevision,
    reason: "Faster question",
  };
  await assert.rejects(call(choose));
  const selected = await call(choose, write);
  await assert.rejects(call(choose, write));
  assert.deepEqual((await parity(compare)).preferred, selected.preferred);
  const deliver = {
    action: "deliver",
    id,
    batch,
    variant: row.variant,
    sha256: row.sha256,
    revision,
    preferenceRevision: selected.preferenceRevision,
    operation: "render",
  };
  await assert.rejects(call(deliver));
  await call(deliver, write);
  console.log("Full HD delivery", row.variant);
  const final = await poll(true);
  const result = await call(
    {
      ...deliver,
      preferenceRevision: final.preferenceRevision,
      operation: "bundle",
    },
    write,
  );
  const folder = result.bundle.folder;
  const manifest = json(folder + "/manifest.json");
  assert.equal(manifest.variation.variant, row.variant);
  const mp4 = Object.keys(manifest.files).find((f) => f.endsWith(".mp4"));
  assert.equal(manifest.files[mp4], final.delivery.sha256);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-xerror",
    "-i",
    folder + "/" + mp4,
    "-f",
    "null",
    "-",
  ]);
  const input = json(folder + "/input.json");
  assert.equal(input.scenes[0].narration, spec.axes.opening[0]);
  const replay = await read.call(tool, {
    id: row.episode,
    storyboard: input,
    dryRun: true,
  });
  assert.equal(replay.diff.length, 0);
  writeFileSync("proof.json", JSON.stringify(result));
  console.log("Bundle decoded and replayed", folder);
  await watch(id, batch);
} finally {
  await read.close();
  await write.close();
}
