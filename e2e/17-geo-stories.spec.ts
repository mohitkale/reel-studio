import { expect, test, type Page } from "@playwright/test";

// Playwright's server uses a throwaway home, database and local provider fixtures.
async function start(page: Page, path: "/" | "/series") {
  const setup = await page.request.post("/api/ui-mode", {
    data: { mode: "simple", onboarded: true },
  });
  expect(setup.ok()).toBe(true);
  const origin = new URL(setup.url()).origin;
  const external: string[] = [];
  await page.route(/^https?:\/\//, (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    external.push(url.origin);
    return route.abort();
  });
  await Promise.all([
    page.waitForResponse("**/api/series-episodes", { timeout: 90_000 }),
    page.goto(path, { timeout: 90_000 }),
  ]);
  const trigger = page.getByRole("button", {
    name: "Geo Stories",
    exact: true,
  });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const frame = dialog.frameLocator('iframe[title="Geo Stories preview"]');
  return { dialog, frame, external };
}

test("Simple Create previews offline, keeps both stops on save failure and reopens the saved map", async ({
  page,
}) => {
  const { dialog, frame, external } = await start(page, "/");
  const title = "A short trip from Vancouver";
  const narration = "Our ferry leaves Vancouver for Lantern Quay.";
  const search = dialog.getByRole("combobox", { name: "Search places" });
  await search.fill("Vancouver");
  const options = dialog.getByRole("option", { name: /Vancouver/ });
  await expect(options).toHaveCount(2);
  await expect(
    dialog.getByRole("option", { name: /Vancouver.*CAN/ }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("option", { name: /Vancouver.*USA/ }),
  ).toBeVisible();
  await search.press("Enter");
  await expect(
    dialog.getByRole("button", { name: /Remove Vancouver/ }),
  ).toHaveCount(0);
  await dialog.getByRole("option", { name: /Vancouver.*CAN/ }).click();
  await expect(
    dialog.getByRole("button", { name: /Remove Vancouver/ }),
  ).toBeVisible();
  await search.fill("Notarealport");
  await expect(dialog.getByText(/No places found/)).toBeVisible();
  await dialog.getByRole("button", { name: "Enter coordinates" }).click();
  await dialog.getByLabel("Place label").fill("Lantern Quay");
  await dialog.getByLabel("Latitude").fill("49.35");
  await dialog.getByLabel("Longitude").fill("-181");
  await expect(dialog.getByRole("alert")).toContainText("Longitude");
  await expect(
    dialog.getByRole("button", { name: "Add place" }),
  ).toBeDisabled();
  await dialog.getByLabel("Longitude").fill("-123.65");
  await dialog.getByRole("button", { name: "Add place" }).click();
  await dialog.getByLabel("Episode title").fill(title);
  await dialog.getByLabel("Narration").fill(narration);
  await expect(frame.locator('svg[aria-label="Offline atlas"]')).toBeVisible();
  await expect(frame.locator("[data-key]")).toHaveText([
    /Vancouver/,
    /Lantern Quay/,
  ]);
  await expect(frame.locator("audio")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Play map" }).click();
  await expect(frame.locator("#cap")).toContainText("Vancouver");

  const attempts: string[] = [];
  await page.route("**/api/series-episodes/start", (route) => {
    const request = route.request();
    if (request.postDataJSON().dryRun) return route.fallback();
    attempts.push(request.postData()!);
    if (attempts.length === 1)
      return route.fulfill({
        status: 503,
        json: { error: "Storage temporarily offline" },
      });
    return route.fallback();
  });
  const save = dialog.getByRole("button", { name: "Save and preview" });
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Storage temporarily offline",
  );
  await expect(dialog.getByLabel("Narration")).toHaveValue(narration);
  await expect(dialog.getByLabel("Episode title")).toHaveValue(title);
  await expect(frame.locator("[data-key]")).toHaveText([
    /Vancouver/,
    /Lantern Quay/,
  ]);
  await save.click();
  await page.waitForURL(/\/series\/ep_[a-z0-9]{10}\?preview=1$/, {
    timeout: 90_000,
  });
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toBe(attempts[0]);
  const path = new URL(page.url()).pathname;
  await expect(page.getByTitle("Scene s01 preview")).toBeVisible({
    timeout: 90_000,
  });
  await page.getByRole("link", { name: "Video library" }).click();
  await page.getByLabel("Search videos").fill(title);
  const saved = page.locator('a[href="' + path + '"]');
  await expect(saved).toBeVisible();
  await saved.press("Enter");
  await expect(page.getByLabel("Episode name")).toHaveValue(title);
  await expect(page.getByLabel("Spoken line 1")).toHaveValue(narration);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(
    page
      .frameLocator('iframe[title="Scene s01 preview"]')
      .locator("[data-key]"),
  ).toHaveText([/Vancouver/, /Lantern Quay/]);
  await page.goto("/");
  await expect(page.getByText("Recent videos", { exact: true })).toBeVisible();
  await saved.press("Enter");
  await expect(page.getByLabel("Spoken line 1")).toHaveValue(narration);
  expect(external).toEqual([]);
});

test("Series offers keyboard place selection and an editable example at 375px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { dialog, frame, external } = await start(page, "/series");
  const search = dialog.getByRole("combobox", { name: "Search places" });
  await search.fill("Suzhou");
  const cities = dialog.getByRole("option", { name: /Suzhou.*CHN/ });
  await expect(cities).toHaveCount(2);
  const labels = await cities.allTextContents();
  expect(labels[0]).not.toBe(labels[1]);
  await search.press("ArrowDown");
  await expect(cities.first()).toHaveAttribute("aria-selected", "true");
  await search.press("Enter");
  const remove = dialog.getByRole("button", { name: /Remove Suzhou/ });
  await expect(remove).toBeVisible();
  await remove.press("Enter");
  await expect(remove).toHaveCount(0);
  await dialog.getByRole("button", { name: "Load example" }).press("Enter");
  await expect(dialog.getByLabel("Narration")).not.toHaveValue("");
  await dialog.getByLabel("Map style").selectOption("vintage");
  await dialog.getByLabel("Frame").selectOption("1:1");
  await expect(frame.locator('svg[aria-label="Offline atlas"]')).toBeVisible();
  await expect(
    frame.locator('section[data-style="vintage"] [data-key]'),
  ).toHaveText([/Helsinki/, /Tallinn/]);
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
  expect(external).toEqual([]);
});
