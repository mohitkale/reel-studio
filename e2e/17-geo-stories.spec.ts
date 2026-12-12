import { expect, test, type Page } from "@playwright/test";
import { geoBoard } from "../src/series/geo-start";

// Playwright's server uses a throwaway home, database and local provider fixtures.
async function localSession(page: Page) {
  page.setDefaultTimeout(30_000);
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
  return external;
}

async function start(page: Page, path: "/" | "/series") {
  const external = await localSession(page);
  const dialog = await openGeoDialog(page, path);
  const frame = dialog.frameLocator('iframe[title="Geo Stories preview"]');
  return { dialog, frame, external };
}

async function openGeoDialog(page: Page, path: "/" | "/series") {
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
  return dialog;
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

test("Geo channel defaults stay separate for two shows with the same name at 375px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const external = await localSession(page);
  const name = "Harbor notebooks " + Date.now();
  const profiles = [
    {
      handle: "@foldedcharts",
      accent: "#2468ac",
      style: "vintage",
      aspect: "1:1",
      voice: "am_michael",
      labels: "compact",
      reduced: true,
    },
    {
      handle: "@nightboats",
      accent: "#b83872",
      style: "dark",
      aspect: "9:16",
      voice: "af_heart",
      labels: "full",
      reduced: false,
    },
  ];
  const dialog = page.getByRole("dialog");
  const channels = page.getByRole("region", { name: "Continue a channel" });
  const pilots: string[] = [];
  async function save() {
    await dialog.getByRole("button", { name: "Save and preview" }).click();
    await page.waitForURL(/\/series\/ep_[a-z0-9]{10}\?preview=1$/, {
      timeout: 90_000,
    });
    await expect(
      page.getByRole("button", { name: "Next episode", exact: true }),
    ).toBeVisible();
    return new URL(page.url()).pathname;
  }
  for (const profile of profiles) {
    await openGeoDialog(page, "/series");
    await dialog.getByRole("button", { name: "Load example" }).click();
    await dialog.getByLabel("Start a channel").check();
    await dialog.getByLabel("Channel name").fill(name);
    await dialog.getByLabel("Handle").fill(profile.handle);
    await dialog.getByLabel("Accent").fill(profile.accent);
    await dialog.getByLabel("Voice").selectOption(profile.voice);
    await dialog.getByLabel("Map style").selectOption(profile.style);
    await dialog.getByLabel("Frame").selectOption(profile.aspect);
    await dialog.getByLabel("Map labels").selectOption(profile.labels);
    await dialog.getByLabel("Reduced motion").setChecked(profile.reduced);
    pilots.push(await save());
  }
  expect(pilots[0]).not.toBe(pilots[1]);
  for (const i of [1, 0]) {
    await page.goto("/series");
    await expect(
      channels.getByRole("heading", { name, exact: true }),
    ).toHaveCount(2);
    const link = channels.locator('a[href="' + pilots[i] + '?next=1"]');
    await expect(link).toHaveText("Next episode");
    await link.press("Enter");
    const profile = profiles[i]!;
    await expect(
      dialog.getByRole("heading", { name: name + " · Episode 2" }),
    ).toBeVisible();
    await expect(dialog.getByLabel("Channel name")).toHaveValue(name);
    await expect(dialog.getByLabel("Handle")).toHaveValue(profile.handle);
    await expect(dialog.getByLabel("Accent")).toHaveValue(profile.accent);
    await expect(dialog.getByLabel("Voice")).toHaveValue(profile.voice);
    await expect(dialog.getByLabel("Map style")).toHaveValue(profile.style);
    await expect(dialog.getByLabel("Frame")).toHaveValue(profile.aspect);
    await expect(dialog.getByLabel("Map labels")).toHaveValue(profile.labels);
    await expect(dialog.getByLabel("Reduced motion")).toBeChecked({
      checked: profile.reduced,
    });
    await expect(
      dialog.getByLabel("Update channel defaults"),
    ).not.toBeChecked();
    await expect(dialog.getByLabel("Episode title")).toHaveValue("");
    await expect(dialog.getByLabel("Narration")).toHaveValue("");
    await expect(dialog.getByRole("button", { name: /^Remove / })).toHaveCount(
      0,
    );
    await expect(
      dialog.getByRole("button", { name: "Save and preview" }),
    ).toBeDisabled();
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  const search = dialog.getByRole("combobox", { name: "Search places" });
  await search.fill("Apia");
  await dialog.getByRole("option", { name: /Apia.*WSM/ }).click();
  const episodeTitle = "A morning in Apia";
  await dialog.getByLabel("Episode title").fill(episodeTitle);
  const second = await save();
  expect(pilots).not.toContain(second);
  await page.goto("/");
  await expect(channels.locator('a[href="' + pilots[1] + '"]')).toBeVisible();
  await expect(channels.locator('a[href="' + pilots[0] + '"]')).toHaveCount(0);
  await channels.locator('a[href="' + second + '"]').click();
  await expect(page.getByLabel("On-screen headline")).toHaveValue(episodeTitle);
  await expect(page.getByLabel("Stop 1 label")).toHaveValue("Apia");
  await expect(page.getByLabel("Stop 2 label")).toHaveCount(0);
  await expect(
    page.getByRole("combobox", { name: "Map style", exact: true }),
  ).toHaveValue("vintage");
  await expect(
    page.getByLabel("Reduced motion", { exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: name + " · Episode 3" }),
  ).toBeVisible();
  await expect(dialog.getByLabel("Narration")).toHaveValue("");
  expect(external).toEqual([]);
});

for (const width of [1366, 375]) {
  test(
    "Geo editor recovers its live preview, then saves and reopens at " +
      width +
      "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 820 });
      const external = await localSession(page);
      const narration = "A ferry crosses the Baltic between two cities.";
      const storyboard = geoBoard(
        "The Baltic crossing",
        "9:16",
        narration,
        "dark",
        [
          { place: "Helsinki", region: "FIN" },
          { place: "Tallinn", region: "EST" },
        ],
      );
      const result = await page.request.post("/api/series-episodes/start", {
        data: { storyboard },
      });
      expect(result.ok(), await result.text()).toBe(true);
      const { id } = (await result.json()) as { id: string };
      await page.goto("/series/" + id, { timeout: 90_000 });
      const frame = page.frameLocator('iframe[title="Geo Stories preview"]');
      const title = page.getByLabel("On-screen headline");
      const first = page.getByLabel("Stop 1 label");
      const reduced = page.getByLabel("Reduced motion", { exact: true });
      const target = page.getByLabel("Cue 1 stop");
      await expect(title).toHaveValue("The Baltic crossing");
      await expect(frame.locator("[data-key]")).toHaveText([
        /Helsinki/,
        /Tallinn/,
      ]);
      await page.route(
        "**/api/series-preview/geo",
        (r) =>
          r.fulfill({
            status: 503,
            json: { error: "Preview temporarily unavailable" },
          }),
        { times: 1 },
      );
      await title.fill("North to Helsinki");
      await page.getByRole("button", { name: "Retry preview" }).click();
      await expect(
        frame.getByRole("heading", { name: "North to Helsinki", exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Move stop 1 down" }).click();
      await expect(first).toHaveValue("Tallinn");
      await page.getByRole("button", { name: "Undo edit" }).click();
      await expect(first).toHaveValue("Helsinki");
      await page.getByRole("button", { name: "Redo edit" }).click();
      await expect(first).toHaveValue("Tallinn");
      await page.getByRole("button", { name: "Add camera cue" }).click();
      await target.selectOption("1");
      await reduced.check();
      await expect(frame.locator("[data-key]")).toHaveText([
        /Tallinn/,
        /Helsinki/,
      ]);
      await expect(frame.locator("[data-active-name]")).toHaveCount(0);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(
        page.locator('span[role="status"]').filter({ hasText: /^Saved$/ }),
      ).toBeVisible();
      await page.reload();
      await expect(title).toHaveValue("North to Helsinki");
      await expect(first).toHaveValue("Tallinn");
      await expect(target).toHaveValue("1");
      await expect(reduced).toBeChecked();
      await expect(page.getByLabel("Spoken line 1")).toHaveValue(narration);
      await expect(frame.locator("[data-key]")).toHaveText([
        /Tallinn/,
        /Helsinki/,
      ]);
      expect(
        await page
          .getByRole("main")
          .evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      expect(external).toEqual([]);
    },
  );
}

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
