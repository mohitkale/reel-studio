import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import example from "../examples/series/voices/local-english.json";

for (const [shape, aspect] of [
  ["portrait", "9:16"],
  ["landscape", "16:9"],
]) {
  test(`the entire ${shape} Series render fits a short viewport`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1024, height: 576 });
    const id = "ep_0123456789";
    const videoUrl = "/media/series-player-fixture.mp4";
    await page.route("**" + videoUrl, (route) =>
      route.fulfill({
        path: path.resolve("docs/assets/examples", shape + "-demo.mp4"),
        contentType: "video/mp4",
      }),
    );
    await page.route("**/media/cover.jpg", (route) =>
      route.fulfill({
        path: path.resolve("docs/assets/examples", shape + "-demo.jpg"),
        contentType: "image/jpeg",
      }),
    );
    let deleted = false;
    let opened = false;
    let trailer: string | undefined;
    const fixturePath = path.resolve(
      "docs/assets/examples",
      shape + "-demo.mp4",
    );
    await page.route(
      "**/api/series-episodes/" + id + "/renders/sample**",
      (route) => {
        if (route.request().method() === "DELETE") {
          deleted = true;
          return route.fulfill({ json: { ok: true } });
        }
        if (route.request().method() === "POST") {
          const action = route.request().postDataJSON();
          if (action.action === "open-folder") opened = true;
          else {
            expect(action).toEqual({
              action: "trailer",
              mode: "range",
              start: 1,
              duration: 2,
              aspect: "1:1",
            });
            trailer = "/media/player-fixture.trailer-1s-2s-1x1.mp4";
          }
          return route.fulfill({ json: { ok: true, url: trailer } });
        }
        return route.fulfill({ json: { path: fixturePath } });
      },
    );
    await page.route("**/api/series-episodes/" + id, (route) =>
      route.fulfill({
        json: {
          episode: {
            id,
            name: "Player fixture",
            json: example,
            ok: true,
            warnings: [],
            issues: [],
            stats: null,
            planned: false,
            renders: deleted
              ? []
              : [
                  {
                    jobId: "sample",
                    quality: "high",
                    state: "succeeded",
                    aspect,
                    createdAt: "2026-01-01T12:00:00Z",
                    videoUrl,
                    sizeBytes: 2_500_000,
                    thumbnailUrl: "/media/cover.jpg",
                    trailers: trailer ? [trailer] : [],
                    exports: [],
                  },
                ],
          },
        },
      }),
    );
    await page.goto("/series/" + id);
    const watch = page.getByRole("button", { name: "Watch latest render" });
    await watch.click();
    const dialog = page.getByRole("dialog", { name: "Player fixture" });
    const video = dialog.locator("video");
    await expect
      .poll(() => video.evaluate((v) => (v as HTMLVideoElement).videoHeight))
      .toBeGreaterThan(0);
    await expect(video).toBeInViewport({ ratio: 1 });
    expect(await video.evaluate((v) => (v as HTMLVideoElement).controls)).toBe(
      true,
    );
    expect(
      await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(watch).toBeFocused();
    await page.getByRole("tab", { name: "Render", exact: true }).click();
    await page
      .getByLabel("Render for", { exact: true })
      .selectOption("youtube");
    const help = page.getByRole("button", { name: "YouTube render details" });
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await help.focus();
    await expect(page.getByRole("tooltip")).toContainText("1280×720");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    const inline = page.getByRole("tabpanel").locator("video");
    await expect
      .poll(() => inline.evaluate((v) => (v as HTMLVideoElement).videoHeight))
      .toBeGreaterThan(0);
    await inline.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(inline).toBeInViewport({ ratio: 1 });
    expect(
      await inline.evaluate(
        (v) => v.getBoundingClientRect().height <= innerHeight * 0.61,
      ),
    ).toBe(true);
    const remove = page.getByRole("button", { name: "Delete", exact: true });
    const copy = page.getByRole("button", { name: "Copy path" });
    const download = page.getByRole("link", { name: "Download MP4" });
    const [a, b, c] = await Promise.all([
      remove.boundingBox(),
      copy.boundingBox(),
      download.boundingBox(),
    ]);
    expect(a!.y).toBe(b!.y);
    expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
    expect(a!.y + a!.height).toBeLessThanOrEqual(c!.y);
    const thumbButton = await page
      .getByRole("link", { name: "Thumbnail", exact: true })
      .boundingBox();
    expect(thumbButton!.y).toBe(c!.y);
    expect(thumbButton!.x).toBeGreaterThanOrEqual(c!.x + c!.width);
    await expect(page.getByText("2.50 MB")).toBeVisible();
    await page
      .getByRole("button", { name: "series-player-fixture.mp4" })
      .click();
    await expect.poll(() => opened).toBe(true);
    const sourceDuration = await inline.evaluate(
      (v) => (v as HTMLVideoElement).duration,
    );
    await page.getByRole("button", { name: "Create trailer" }).click();
    const trailerDialog = page.getByRole("dialog", { name: "Create trailer" });
    await expect(trailerDialog.getByLabel("Orientation")).toHaveValue(aspect!);
    await expect(trailerDialog.getByLabel("Selection")).toHaveValue("scenes");
    await expect(trailerDialog.getByLabel("Start (seconds)")).toHaveCount(0);
    expect(
      Number(
        await trailerDialog
          .getByLabel("Target duration (seconds)")
          .inputValue(),
      ),
    ).toBeCloseTo(Math.min(sourceDuration, 50), 2);
    await trailerDialog.getByLabel("Selection").selectOption("range");
    await trailerDialog.getByLabel("Start (seconds)").fill("1");
    await trailerDialog.getByLabel("Duration (seconds)").fill("2");
    await trailerDialog.getByLabel("Orientation").selectOption("1:1");
    await trailerDialog.getByRole("button", { name: "Save trailer" }).click();
    await expect(
      page.getByRole("link", { name: "player-fixture.trailer-1s-2s-1x1.mp4" }),
    ).toBeVisible();
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await copy.click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(fixturePath);
    page.once("dialog", (d) => d.dismiss());
    await remove.click();
    expect(deleted).toBe(false);
    page.once("dialog", (d) => d.accept());
    await remove.click();
    await expect(download).toHaveCount(0);
    await expect(page.getByText("No renders yet.")).toBeVisible();
  });
}

test("a finished draft keeps its uploaded thumbnail and exports a trailer from the saved MP4", async ({
  request,
}, testInfo) => {
  const response = await request.post("/api/series-episodes", {
    data: {
      name: "Series trailer demo",
      episode: {
        ...example,
        episode: { ...example.episode, aspect: "16:9" },
        scenes: [
          {
            id: "s01",
            slug: "cover",
            format: "thumb",
            data: {},
            lines: [],
            lead: 0,
            tail: 1.5,
          },
        ],
      },
    },
  });
  expect(response.status()).toBe(201);
  const { episode } = await response.json();
  const url = "/api/series-episodes/" + episode.id;
  try {
    const image = readFileSync("docs/assets/examples/landscape-demo.jpg");
    const uploaded = await request.post(url + "/cover", {
      multipart: {
        file: { name: "thumbnail.jpg", mimeType: "image/jpeg", buffer: image },
      },
    });
    expect(uploaded.ok(), await uploaded.text()).toBe(true);
    const queued = await request.post(url + "/renders", {
      data: { quality: "draft", platform: "youtube" },
    });
    expect(queued.ok(), await queued.text()).toBe(true);
    const jobUrl = url + "/renders/" + (await queued.json()).render.jobId;
    await expect(async () => {
      const { render } = await (await request.get(jobUrl)).json();
      expect(render.state, render.error).toBe("succeeded");
    }).toPass({ intervals: [1500, 3000], timeout: 90_000 });
    const { render } = await (await request.get(jobUrl)).json();
    const { path: file } = await (
      await request.get(jobUrl + "?path=true")
    ).json();
    expect(path.basename(file)).toBe(
      "series-trailer-demo-v1-draft.youtube.mp4",
    );
    expect(path.basename(path.dirname(file))).toBe("renders");
    expect(
      readdirSync(path.dirname(file)).filter((name) => name.endsWith(".mp4")),
    ).toEqual([path.basename(file)]);
    expect(render.exports[0].videoUrl).toBe(render.videoUrl);
    expect(readFileSync(file).length).toBe(render.sizeBytes);
    expect(
      readFileSync(
        path.join(path.dirname(file), path.basename(render.thumbnailUrl)),
      ),
    ).toEqual(image);
    const clipped = await request.post(jobUrl, {
      data: { action: "trailer", start: 0.2, duration: 0.8, aspect: "9:16" },
    });
    expect(clipped.ok(), await clipped.text()).toBe(true);
    const { url: clipUrl } = await clipped.json();
    const trailer = path.join(path.dirname(file), path.basename(clipUrl));
    const contactSheet = testInfo.outputPath("source-and-portrait-trailer.png");
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-ss",
      "0.4",
      "-i",
      file,
      "-ss",
      "0.2",
      "-i",
      trailer,
      "-filter_complex",
      "[0:v]scale=-2:320[a];[1:v]scale=-2:320[b];[a][b]hstack",
      "-frames:v",
      "1",
      contactSheet,
    ]);
    await testInfo.attach("Source and portrait trailer", {
      path: contactSheet,
      contentType: "image/png",
    });
    expect((await request.get(clipUrl)).ok()).toBe(true);
  } finally {
    await request.delete(url);
  }
});

for (const [aspect, platform, title, size, duration] of [
  ["9:16", "shorts", "YouTube Shorts", "1080×1920", 40],
  ["16:9", "youtube", "YouTube", "1920×1080", 450],
] as const) {
  test(`guided export to ${title} survives interruption and retry`, async ({
    page,
  }) => {
    const id = "ep_0123456789";
    const endpoint = "**/api/series-episodes/" + id;
    const stats = {
      scenes: 1,
      elements: 1,
      lines: 1,
      words: 2,
      estimatedSeconds: duration,
    };
    const renders: Array<Record<string, unknown>> = [];
    const requests: unknown[] = [];
    let ready = false;
    await page.route(endpoint, (route) =>
      route.fulfill({
        json: {
          episode: {
            id,
            name: "Morning",
            json: { ...example, episode: { ...example.episode, aspect } },
            ok: true,
            warnings: [],
            issues: [],
            stats,
            renders,
          },
        },
      }),
    );
    await page.route("**/api/series-episodes/check", (route) =>
      route.fulfill({
        json: {
          ok: true,
          warnings: [],
          issues: [],
          stats,
        },
      }),
    );
    await page.route(endpoint + "/renders?readiness=true", (route) =>
      route.fulfill({
        json: {
          ready,
          checks: [
            { component: "voice", ready, remedy: "Choose a local voice." },
          ],
        },
      }),
    );
    await page.route(endpoint + "/renders", (route) => {
      requests.push(route.request().postDataJSON());
      const version = requests.length;
      const render = {
        version,
        aspect,
        quality: "standard",
        platform,
        jobId: "mock" + version,
        createdAt: new Date().toISOString(),
        state: "running",
        stage: "render",
        percent: 43,
        etaSeconds: null,
        exports: [],
      };
      renders.unshift(render);
      return route.fulfill({ json: { render } });
    });
    await page.route("**/api/production-jobs/mock1/cancel", (route) => {
      renders[0].state = "canceled";
      return route.fulfill({ json: { ok: true } });
    });
    await page.goto("/series/" + id);
    const tab = page.getByRole("tab", { name: "Render", exact: true });
    await tab.click();
    const submit = page.getByRole("button", { name: "Render video" });
    if (aspect === "16:9") {
      await page
        .getByLabel("Render for", { exact: true })
        .selectOption("shorts");
      await expect(page.getByText(/reframes your 16:9/)).toBeVisible();
      await expect(page.getByText(/Shorten this episode/)).toBeVisible();
      await expect(submit).toBeDisabled();
    }
    await page.getByRole("button", { name: title + " · Standard" }).click();
    const summary = page.getByRole("status").filter({ hasText: size });
    await expect(summary).toContainText(aspect);
    await expect(summary).toContainText(duration === 40 ? "0:40" : "7:30");
    const check = page.getByRole("button", { name: "Check offline readiness" });
    await check.click();
    await expect(page.getByText(/Choose a local voice\./)).toBeVisible();
    await expect(submit).toBeDisabled();
    ready = true;
    await check.click();
    await expect(page.getByText("Ready for local export.")).toBeVisible();
    await submit.click();
    const progress = page.getByRole("progressbar", { name: "Render progress" });
    await expect(progress).toHaveAttribute("aria-valuenow", "43");
    await page.reload();
    await expect(progress).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Retry version 1" }).click();
    await expect(progress).toBeVisible();
    renders[0].state = "missing";
    await expect(page.getByText("Interrupted", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Retry version 2" }).click();
    await expect(progress).toBeVisible();
    Object.assign(renders[0], {
      state: "failed",
      error: "Free up disk space.",
    });
    await expect(page.getByText("Free up disk space.")).toBeVisible();
    await page.getByRole("button", { name: "Retry version 3" }).click();
    await expect(progress).toBeVisible();
    expect(requests).toEqual(Array(4).fill({ platform, quality: "standard" }));
    Object.assign(renders[0], {
      state: "succeeded",
      videoUrl: "/media/finished.mp4",
    });
    await expect(
      page.getByRole("link", { name: "Download MP4" }),
    ).toHaveAttribute("href", "/media/finished.mp4");
    await expect(
      page.getByRole("link", { name: "Find in Library" }),
    ).toHaveAttribute("href", "/library#episode-" + id);
    await expect(
      page.getByRole("button", { name: /Open folder · finished/ }),
    ).toBeVisible();
  });
}
