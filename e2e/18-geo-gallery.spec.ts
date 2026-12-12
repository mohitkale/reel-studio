import { expect, test, type Page } from "@playwright/test";

const fold = "Eastbound to the West";
const bridge = "A bridge the width of a pen";

test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(30_000);
  const response = await page.request.post("/api/ui-mode", {
    data: { mode: "simple", onboarded: true },
  });
  expect(response.ok()).toBe(true);
  const origin = new URL(response.url()).origin;
  await page.route(/^https?:\/\//, (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
});

async function gallery(
  page: Page,
  path: "/series" | "/examples" | "/templates",
) {
  await Promise.all([
    page.waitForResponse("**/api/ui-mode", { timeout: 90_000 }),
    page.goto(path + "#geo-stories", { timeout: 90_000 }),
  ]);
  const section = page.getByRole("region", {
    name: "Geo Stories",
    exact: true,
  });
  const watch = section.getByRole("button", { name: /^Watch / });
  await expect(watch).toHaveCount(6);
  return section;
}

async function watch(page: Page, title: string) {
  const button = page.getByRole("button", {
    name: "Watch " + title,
    exact: true,
  });
  await button.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  const frame = dialog.frameLocator('iframe[title="Geo Stories preview"]');
  const play = dialog.getByRole("button", { name: "Play story" });
  await expect(play).toBeEnabled();
  return {
    button,
    dialog,
    frame,
    play,
    seek: dialog.getByLabel("Story playhead"),
  };
}

test("Series plays a complete map story by keyboard before making separate editable copies", async ({
  page,
}) => {
  const creations: string[] = [];
  page.on("request", (request) => {
    if (
      new URL(request.url()).pathname === "/api/series-episodes/start" &&
      request.method() === "POST" &&
      !request.postDataJSON().dryRun
    )
      creations.push(request.url());
  });
  await gallery(page, "/series");
  const { dialog, frame, play, seek } = await watch(page, fold);
  for (const label of ["Requirements", "Sources", "Remix"])
    await expect(dialog.getByText(label, { exact: true })).toBeVisible();
  await expect(frame.locator("[data-key]")).toHaveText([/Suva/, /Pago Pago/]);
  await play.press("Enter");
  await expect(frame.locator("#cap")).toContainText("paper plane");
  await dialog.getByRole("button", { name: "Pause story" }).press("Enter");
  await seek.press("End");
  await expect(
    frame.getByRole("heading", { name: "The arrow keeps going" }),
  ).toBeVisible();
  await expect(frame.locator("[data-key]")).toHaveText([
    /178° E/,
    /180°/,
    /171° W/,
  ]);
  await seek.press("Home");
  await expect(frame.locator("[data-key]")).toHaveText([/Suva/, /Pago Pago/]);
  expect(creations).toEqual([]);

  const headline = page.getByLabel("On-screen headline");
  async function copy() {
    await dialog
      .getByRole("button", { name: "Create editable copy" })
      .press("Enter");
    await page.waitForURL(/\/series\/ep_[a-z0-9]{10}\?preview=1$/, {
      timeout: 90_000,
    });
    await expect(headline).toHaveValue("Eastbound to the West?");
    return new URL(page.url()).pathname;
  }
  const first = await copy();
  await headline.fill("A paper plane crosses the Pacific");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.locator('span[role="status"]').filter({ hasText: /^Saved$/ }),
  ).toBeVisible();
  await gallery(page, "/series");
  await watch(page, fold);
  const second = await copy();
  expect(second).not.toBe(first);
  expect(creations).toHaveLength(2);
  await page.goto(first);
  await expect(headline).toHaveValue("A paper plane crosses the Pacific");
});

test("Examples keeps a missing poster playable on a phone with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/series-formats/thumbs/geo-fold", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  const section = await gallery(page, "/examples");
  await section
    .getByRole("button", { name: "Watch " + fold })
    .scrollIntoViewIfNeeded();
  await expect(section.getByText("Poster unavailable")).toBeVisible();
  const { button, dialog, frame, play } = await watch(page, fold);
  await expect(frame.locator('svg[aria-label="Offline atlas"]')).toBeVisible();
  await expect(frame.locator("[data-active-name]")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Pause story" })).toHaveCount(
    0,
  );
  await play.press("Enter");
  await expect(frame.locator("#cap")).toContainText("paper plane");
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(button).toBeFocused();
  expect(
    await section.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
});

test("Templates opens a historical comparison with dated sources and the bridge highlighted", async ({
  page,
}) => {
  const section = await gallery(page, "/templates");
  const poster = section.locator('img[src$="/geo-bridge"]');
  await poster.scrollIntoViewIfNeeded();
  await expect
    .poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const { frame, seek } = await watch(page, bridge);
  await seek.press("End");
  const current = frame.locator("[data-history-frame]:not([hidden])");
  await expect(current.locator("[data-origin]")).toContainText("1860");
  await expect(current.locator("[data-source]")).toContainText("1900");
  await expect(current.locator("[data-change]")).toBeVisible();
});
