import { chromium } from "@playwright/test";
import puppeteer from "puppeteer";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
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
  const { packs } = json("examples/series/growth/daybreak.json");
  const draft = packs[0],
    selected = draft.entries.map((e) => e.id);
  const author = { action: "author", draft, selected };
  const preview = await parity(author);
  const exported = await call({ ...author, accept: preview.digest }, write);
  assert.equal(exported.exported, true);
  const file = exported.file;
  assert.deepEqual(file.packs, packs);
  assert.doesNotMatch(
    JSON.stringify(file),
    /privateNote|analytics|token|clientNotes|\/Users\//,
  );
  await assert.rejects(
    call({ ...author, draft: { ...draft, attribution: "" } }),
  );
  await assert.rejects(
    call({ ...author, draft: { ...draft, privateNote: "do not share" } }),
  );
  const list = { action: "catalog", operation: "list" };
  assert.deepEqual((await parity(list)).installed, []);
  const inspected = await parity({ action: "inspectPack", file });
  assert.equal(inspected.digest, preview.digest);
  const request = { action: "catalog", file, operation: "install" };
  const stage = await parity(request);
  const install = { ...request, accept: stage.accept };
  await assert.rejects(call(install));
  await call(install, write);
  const catalog = await parity(list);
  assert.equal(catalog.installed[0].sha256, inspected.order[0].sha256);
  const from = catalog.installed[0].entries.find((e) => e.id === "garden").from;
  const original = await parity({ action: "remix", from });
  const storyboard = { ...original.storyboard, title: "Sprout by sunrise" };
  const edit = {
    action: "remix",
    from,
    revision: original.revision,
    storyboard,
  };
  const dry = await parity(edit);
  const { id, savedRevision: revision } = await call(
    { ...edit, accept: dry.accept, requestKey: "sprout" },
    write,
  );
  assert.equal(
    (await parity({ action: "remix", from: id })).community.sha256,
    inspected.order[0].sha256,
  );
  console.log(
    "Clean catalog, credits, normalized package, pin and saved remix passed",
    id,
  );
  if (!process.argv.includes("--catalog-only")) {
    const spec = {
      version: 1,
      mode: "single",
      limit: 2,
      axes: { opening: ["Will the garden grow?"] },
    };
    const plan = await parity({ action: "plan", id, revision, spec });
    assert.ok(plan.accept, JSON.stringify(plan.issues));
    const batch = plan.accept;
    await call(
      { action: "batch", operation: "start", id, batch, spec, revision },
      write,
    );
    const compare = { action: "compare", id, batch };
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

    const view = await poll();
    const mapping = view.rows.map((r, i) => ({
      row: i + 1,
      variant: r.variant,
      exportDigest: r.sha256,
    }));
    const input = {
      action: "import",
      id,
      batch,
      text: readFileSync("examples/series/growth/results.csv", "utf8"),
      format: "csv",
      mapping,
      policy: "reject",
    };
    const proposed = await parity(input);
    assert.ok(proposed.accept, JSON.stringify(proposed.report));
    const commit = {
      ...input,
      accept: proposed.accept,
      revision: proposed.revision,
    };
    await assert.rejects(call(commit));
    await call(commit, write);
    assert.equal((await call(commit, write)).revision, 1);
    const analysis = await parity({
      id,
      action: "insights",
      hours: 48,
      group: "opening",
      sort: "rate",
      denominator: "impressions",
    });
    assert.equal(analysis.total.clicks, 22);
    assert.equal(analysis.total.impressions, 600);
    const follow = await parity({
      id,
      batch,
      action: "follow",
      variant: view.control,
      axes: { opening: ["How fast can a seed sprout?"] },
    });
    assert.equal(follow.control, view.control);
    assert.equal(follow.rows[1].diff.length, 1);
    console.log(
      "Imported two posts once. Observed rates",
      analysis.cohorts.map((c) => c.groups[0].rate),
      "Follow-up",
      follow.accept,
    );
    const first = view.rows[0];
    writeFileSync("proof.json", JSON.stringify(view));
    writeFileSync("replay.json", JSON.stringify(storyboard));
    writeFileSync(
      "local.json",
      execFileSync(process.execPath, [
        "--import",
        "tsx",
        "scripts/series-compile.ts",
        "replay.json",
      ]),
    );
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "scripts/series-render.ts",
        "local.json",
        "--quality",
        "check",
        "--project",
        "rebuild",
        "-o",
        "local.mp4",
      ],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    const timeline = json("rebuild/timeline.voiced.json");
    assert.deepEqual(
      timeline.scenes.map((s) => s.start),
      first.beats,
    );
    const frame = (video, t) =>
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-ss",
        String(t),
        "-i",
        video,
        "-frames:v",
        "1",
        "-vf",
        "scale=90:160",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "pipe:1",
      ]);
    for (const t of first.beats.map((b) => b + 0.35)) {
      const left = frame("." + first.video, t),
        right = frame("local.mp4", t);
      assert.equal(left.length, 43200);
      assert.equal(right.length, left.length);
      const delta =
        left.reduce((total, n, i) => total + Math.abs(n - right[i]), 0) /
        left.length;
      assert.ok(delta < 4, "Frame drift " + delta);
      console.log("Rebuilt frame", t, delta);
    }
  }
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
    await page.request.get(origin + "/gallery");
    await page.goto(origin + "/gallery", { waitUntil: "domcontentloaded" });
    await page
      .getByRole("region", { name: "Local recipes" })
      .locator("video")
      .waitFor();
    await page.getByText("Community packs", { exact: true }).click();
    await page.getByRole("button", { name: "Installed packs" }).click();
    await page.getByRole("button", { name: "Remix garden" }).click();
    await page.getByRole("button", { name: "Load saved script" }).click();
    assert.equal(
      await page.getByLabel("New topic or title").inputValue(),
      original.storyboard.title,
    );
    console.log("Installed pack visible and editable on mobile");
  } finally {
    await browser.close();
  }
} finally {
  await read.close();
  await write.close();
}
