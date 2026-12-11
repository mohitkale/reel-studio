import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(20000);
});

// Exercise real REST compilation, keeping the episode and speech fixtures isolated.
test("author a two-person show and open its next episode without a writer", async ({
  page,
}) => {
  const id = "ep_0123456789";
  let json: unknown;
  await page.route("**/api/series-episodes", (r) =>
    r.fulfill({ json: { episodes: [], examples: [] } }),
  );
  await page.route("**/api/series-episodes/start", async (r) => {
    const body = r.request().postDataJSON();
    expect(body.requestKey).toBeTruthy();
    const dry = await r.fetch({
      postData: { storyboard: body.storyboard, dryRun: true },
      timeout: 90000,
    });
    expect(dry.ok(), await dry.text()).toBeTruthy();
    json = (await dry.json()).episode;
    await r.fulfill({ json: { id } });
  });
  await page.route("**/api/series-episodes/" + id, (r) =>
    r.fulfill({
      json: {
        episode: {
          id,
          name: "Just checking",
          json,
          ok: true,
          issues: [],
          warnings: [],
          planned: false,
          renders: [],
        },
      },
    }),
  );
  await page.route("**/api/series-episodes/" + id + "/preview", (r) =>
    r.fulfill({ json: { ok: true, scenes: [], busy: false, issues: [] } }),
  );
  await page.goto("/series", { timeout: 90000 });
  await expect(page.getByText("No series episodes yet")).toBeVisible();
  await page
    .getByRole("button", { name: "Stickman skit", exact: true })
    .click();
  await page.getByLabel("Show name", { exact: false }).fill("After work");
  await page.getByRole("button", { name: "Save and preview" }).click();
  await expect(
    page.getByRole("button", { name: "Close the preview" }),
  ).toBeVisible({ timeout: 90000 });
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(page.getByText(/After work · Episode 2/)).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("textbox").last(),
  ).toHaveValue("");
});
test("kids activities can be edited on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.route("**/api/series-episodes", (r) =>
    r.fulfill({ json: { episodes: [], examples: [] } }),
  );
  await page.goto("/series");
  await expect(page.getByText("No series episodes yet")).toBeVisible();
  await page.getByRole("button", { name: "Kids activity" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("How many?").fill("8");
  await dialog.getByRole("button", { name: "Save and preview" }).click();
  await expect(dialog.getByRole("alert")).toContainText("seven");
  expect(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
});
