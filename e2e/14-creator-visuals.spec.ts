import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 375, height: 740 } });

const id = "ep_0123456789";

// Compile each actual form submission. Keep the pilot and the audio preview in memory.
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(20000);
  let json: unknown;
  await page.route("**/api/series-episodes", (route) =>
    route.fulfill({ json: { episodes: [], examples: [] } }),
  );
  await page.route("**/api/series-episodes/start", async (route) => {
    const { storyboard, requestKey, scriptInput } = route.request().postDataJSON();
    expect(requestKey).toBeTruthy();
    expect(storyboard).toHaveProperty("scenes");
    const dry = await route.fetch({
      postData: { storyboard, scriptInput, dryRun: true },
      timeout: 90000,
    });
    expect(dry.ok(), await dry.text()).toBeTruthy();
    json = (await dry.json()).episode;
    await route.fulfill({ json: { id } });
  });
  await page.route("**/api/series-episodes/" + id, (route) =>
    route.fulfill({
      json: {
        episode: {
          id,
          name: "Pilot",
          json,
          ok: true,
          issues: [],
          warnings: [],
          renders: [],
          planned: false,
        },
      },
    }),
  );
  await page.route("**/api/series-episodes/" + id + "/preview", (route) =>
    route.fulfill({ json: { ok: true, scenes: [], issues: [], busy: false } }),
  );
  await page.goto("/series", { timeout: 90000 });
  await expect(page.getByText("No series episodes yet")).toBeVisible();
});

async function openPilot(page: Page) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save and preview" })
    .click();
  const close = page.getByRole("button", { name: "Close the preview" });
  await expect(close).toBeVisible({ timeout: 90000 });
  await close.click();
}

test("preview silent headlines or speak every line and keep that choice for sequels", async ({ page }) => {
  await page.getByRole("button", { name: "Paste my script", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const script = dialog.getByLabel("Use a blank line between scenes");
  const text = "Stop scrolling.\nFind a word.\n\nOpen Find.\nType it.";
  await script.fill(text);
  const opening = dialog.getByRole("paragraph").filter({ hasText: "Spoken opening" });
  await expect(opening).toHaveText("Spoken opening · Find a word.");
  await dialog.getByLabel("Script format").selectOption("narration");
  await expect(opening).toHaveText("Spoken opening · Stop scrolling. Find a word.");
  await dialog.getByRole("button", { name: "Edit scenes" }).click();
  await dialog.getByLabel("Scene 1 headline").fill("Search");
  await dialog.getByRole("button", { name: "Back to script" }).click();
  await expect(script).toHaveValue(text);
  await openPilot(page);
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(dialog.getByLabel("Script format")).toHaveValue("narration");
});

test("replace the saved browser drawing, preview and undo on a phone", async ({ page }) => {
  await page.getByRole("button", { name: "Paste my script", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Use a blank line between scenes").fill(
    "Find a word fast\nSearch the browser page.\n\nNext match\nPress Enter to jump between matches.",
  );
  await dialog.getByLabel("Pacing").selectOption("quick");
  await openPilot(page);
  await page.getByRole("tab", { name: "Scenes", exact: true }).click();
  const picker = page.getByRole("group", { name: "Choose a visual" });
  await expect(picker.getByRole("button", { name: "Page search", exact: true })).toHaveAttribute("aria-pressed", "true");
  const plain = picker.getByRole("button", { name: "Headline", exact: true });
  await plain.click();
  await expect(plain).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Close the preview" }).click();
  await expect(page.getByLabel("Spoken line 1", { exact: true })).toHaveValue("Search the browser page.");
  await page.getByRole("button", { name: "Undo edit" }).click();
  await expect(plain).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
});

test("match local B-roll on a phone, copy only assigned files and undo the whole draft change", async ({
  page,
}) => {
  let uploads = 0;
  await page.route("**/api/series-episodes/" + id + "/media", async (route) => {
    expect(route.request().method()).toBe("POST");
    const first = ++uploads === 1;
    const src = first ? "media/ferry.mp4" : "media/mango.jpg";
    await route.fulfill({
      json: { media: { src, url: "/" + src, kind: first ? "video" : "image" } },
    });
  });
  await page
    .getByRole("button", { name: "Paste my script", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Use a blank line between scenes")
    .fill("Buy mango at the market.\n\nTake the ferry back home.");
  await openPilot(page);
  await page.getByRole("button", { name: "Auto B-roll", exact: true }).click();
  const jpg = readFileSync("public/channel-starters/food.jpg");
  await dialog.getByLabel("B-roll files").setInputFiles([
    {
      name: "ferry.mp4",
      mimeType: "video/mp4",
      buffer: readFileSync("docs/assets/examples/portrait-demo.mp4"),
    },
    { name: "mango.jpg", mimeType: "image/jpeg", buffer: jpg },
    { name: "extra.jpg", mimeType: "image/jpeg", buffer: jpg },
  ]);
  await expect(dialog.getByLabel("Scene for ferry.mp4")).toHaveValue("1");
  await expect(dialog.getByLabel("Scene for mango.jpg")).toHaveValue("0");
  await expect(dialog.getByLabel("Scene for extra.jpg")).toHaveValue("");
  await expect(dialog.getByText(/2 matched · 1 skipped/)).toBeVisible();
  expect(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  expect(uploads).toBe(0);
  await dialog.getByRole("button", { name: "Apply to draft" }).click();
  const undo = page.getByRole("button", { name: "Undo B-roll", exact: true });
  await expect(undo).toBeVisible();
  expect(uploads).toBe(2);
  await expect(
    page.getByText("Unsaved changes", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("legend").filter({ hasText: "media/mango.jpg" }),
  ).toBeVisible();
  await expect(
    page.getByRole("slider", { name: "B-roll opacity" }),
  ).toBeVisible();
  await undo.click();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("slider", { name: "B-roll opacity" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();
  expect(uploads).toBe(2);
});

test("a built-in stickman pair carries its speakers into the next episode", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Stickman skit", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Character pair").selectOption("Human and robot");
  await expect(dialog.getByLabel("Show name")).toHaveValue("Human and robot");
  await expect(dialog.getByLabel("Two speakers")).toHaveValue(
    /Byte:[\s\S]*Pip:/,
  );
  await openPilot(page);
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(dialog.getByText(/Human and robot · Episode 2/)).toBeVisible();
  await expect(dialog.getByText(/Byte and Pip/)).toBeVisible();
  await expect(dialog.getByLabel("New dialogue")).toHaveValue("");
});

test("a channel keeps its handle, accent and title style without copying the script", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Channel starters", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Travel guides" }).click();
  await dialog.getByLabel("Channel name").fill("Pier notes");
  const style = dialog.locator("summary").filter({ hasText: "Style & voice" });
  await style.click();
  const handle = dialog.getByLabel("Handle on closing card");
  const accent = dialog.getByLabel("Accent color", { exact: true });
  const titles = dialog.getByRole("combobox", {
    name: "Title style",
    exact: true,
  });
  await handle.fill("@piernotes");
  await accent.fill("#2468ac");
  await titles.selectOption("still");
  await openPilot(page);
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("");
  await style.click();
  await expect(handle).toHaveValue("@piernotes");
  await expect(accent).toHaveValue("#2468ac");
  await expect(titles).toHaveValue("still");
});
