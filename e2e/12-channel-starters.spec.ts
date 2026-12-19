import { expect, test, type Page } from "@playwright/test";
import quiz from "../examples/series/quiz-demo.json";
import { buildFromForm, findSeriesForm } from "../src/series/forms";

test.use({ viewport: { width: 375, height: 740 } });

test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(20000);
  await page.route("**/api/series-episodes", (r) =>
    r.fulfill({ json: { episodes: [], examples: [] } }),
  );
  await page.goto("/series", { timeout: 90000 });
  await expect(page.getByText("No series episodes yet")).toBeVisible();
});

async function fitsPhone(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
}

// Serve the checked episode in memory. The editor can open without writing a file or synthesising speech.
async function previewFixture(page: Page) {
  const episode = {
    id: "ep_0123456789",
    name: "Phone preview",
    json: null as unknown,
    ok: true,
    issues: [],
    warnings: [],
    planned: false,
    renders: [],
  };
  await page.route("**/api/series-episodes/" + episode.id, (r) =>
    r.fulfill({ json: { episode } }),
  );
  await page.route("**/api/series-episodes/" + episode.id + "/preview", (r) =>
    r.fulfill({ json: { ok: true, scenes: [], busy: false, issues: [] } }),
  );
  return episode;
}

async function saveAndPreview(page: Page) {
  await fitsPhone(page);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save and preview" })
    .click();
  await expect(
    page.getByRole("button", { name: "Close the preview" }),
  ).toBeVisible({ timeout: 90000 });
}

test("a quiz keeps its extra question when switching to a chat and back", async ({
  page,
}) => {
  const episode = await previewFixture(page);
  await page.route("**/api/series-episodes/start", async (r) => {
    const { form, fields, aspect } = r.request().postDataJSON();
    expect(form).toBe("quiz");
    expect(fields.messages).toBeUndefined();
    expect(fields).toMatchObject({ q2_type: "tf", q2_answer: "True" });
    // A direct form has no dryRun flag. Check the same row through the read-only batch path.
    const check = await r.fetch({
      url: new URL("batch", r.request().url()).href,
      postData: { check: true, form, rows: [fields], aspect },
      timeout: 90000,
    });
    expect(check.ok(), await check.text()).toBeTruthy();
    expect(await check.json()).toMatchObject({
      checked: true,
      created: 0,
      queued: 0,
      rows: [{ ok: true }],
    });
    episode.json = buildFromForm(
      findSeriesForm("quiz")!,
      fields,
      quiz,
      aspect,
    ).episode;
    await r.fulfill({ json: { mode: "built", episode } });
  });
  await page
    .getByRole("button", { name: "Quiz, countdown, fact or chat" })
    .click();
  const dialog = page.getByRole("dialog");
  const format = dialog.getByRole("combobox", { name: "Format" });
  await dialog.getByRole("button", { name: "Use sample" }).click();
  await dialog.getByRole("button", { name: "Another question" }).click();
  await dialog
    .getByLabel("Question 2 (optional)", { exact: true })
    .fill("Earth has one moon.");
  await dialog.getByLabel("Question 2 type").selectOption("tf");
  await dialog.getByLabel("Question 2 answer").selectOption("True");
  await format.selectOption("chat");
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("");
  await dialog.getByRole("button", { name: "Use sample" }).click();
  await format.selectOption("quiz");
  await expect(dialog.getByLabel("Question 2 answer")).toHaveValue("True");
  await saveAndPreview(page);
});

test("editing a checked skit season requires a new check before saving", async ({
  page,
}) => {
  let checked: unknown;
  await page.route("**/api/series-episodes/batch", async (r) => {
    const { season } = r.request().postDataJSON();
    if (season.action === "check") {
      checked = season.manifest;
      expect(season.manifest.episodes[1].sequelOf).toBe("episode-1");
      const response = await r.fetch({
        postData: { season: { action: "check", manifest: checked } },
        timeout: 90000,
      });
      expect(response.ok(), await response.text()).toBeTruthy();
      return r.fulfill({ response });
    }
    expect(season).toEqual({ action: "run", manifest: checked });
    return r.fulfill({
      json: {
        duration: 20,
        progress: { total: 2, done: 2, ready: 0 },
        rows: [1, 2].map((n) => ({
          key: "episode-" + n,
          status: "done",
          id: "ep_012345678" + n,
        })),
      },
    });
  });
  await page.getByRole("button", { name: "Create a season" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Season name").fill("Two friends");
  await dialog.getByLabel("Format").selectOption("skit");
  const check = dialog.getByRole("button", { name: "Check season" });
  const save = dialog.getByRole("button", { name: "Save drafts" });
  await check.click();
  await expect(dialog.getByText(/2 of 2 ready/)).toBeVisible({
    timeout: 90000,
  });
  await expect(save).toBeEnabled();
  await dialog.getByLabel("Season name").fill("Friends after work");
  await expect(save).toHaveCount(0);
  await check.click();
  await expect(save).toBeEnabled();
  await fitsPhone(page);
  await save.click();
  await expect(dialog.getByText(/2 of 2 saved/)).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Open episode 2" }),
  ).toHaveAttribute("href", "/series/ep_0123456782");
});

test("find a food channel, preview it and start its next episode on a phone", async ({
  page,
}) => {
  const episode = await previewFixture(page);
  await page.route("**/api/series-episodes/start", async (r) => {
    const { storyboard, requestKey } = r.request().postDataJSON();
    expect(requestKey).toBeTruthy();
    expect(storyboard).toMatchObject({
      title: "Mango breakfast",
      pack: { channel: { profile: { name: "Tiny kitchen" } } },
    });
    const dry = await r.fetch({
      postData: { storyboard, dryRun: true },
      timeout: 90000,
    });
    expect(dry.ok(), await dry.text()).toBeTruthy();
    episode.json = (await dry.json()).episode;
    await r.fulfill({ json: { id: episode.id } });
  });
  await page
    .getByRole("button", { name: "Channel starters", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Search starters").fill("cooking");
  await expect(
    dialog.getByRole("button", { name: "Travel guides" }),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: "Food & recipes" }).click();
  await dialog.getByLabel("Channel name").fill("Tiny kitchen");
  await dialog.getByText(/Style & voice/).click();
  const voice = dialog.getByRole("button", { name: "Voice", exact: true });
  await voice.click();
  await dialog.getByPlaceholder("Search voices").fill("bella");
  await dialog.getByRole("button", { name: /Bella .*af_bella/ }).click();
  await expect(voice).toContainText("af_bella");
  await dialog.getByLabel("Frame").selectOption("1:1");
  await dialog.getByLabel("Captions").selectOption("karaoke");
  await dialog.getByLabel("Music and sound effects").uncheck();
  await fitsPhone(page);
  await dialog.getByRole("button", { name: "All starters" }).click();
  await dialog.getByRole("button", { name: "Food & recipes" }).click();
  await expect(dialog.getByLabel("Channel name")).toHaveValue("Tiny kitchen");
  await dialog.getByLabel("Title", { exact: true }).fill("Mango breakfast");
  await saveAndPreview(page);
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(dialog.getByText(/Tiny kitchen · Episode 2/)).toBeVisible();
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("");
  await dialog.getByText(/Style & voice/).click();
  await expect(dialog.getByLabel("Frame")).toHaveValue("1:1");
  await expect(voice).toContainText("af_bella");
  await expect(dialog.getByLabel("Captions")).toHaveValue("karaoke");
  await expect(dialog.getByLabel("Music and sound effects")).not.toBeChecked();
  await fitsPhone(page);
  await page.route("**/api/series-episodes", (r) =>
    r.fulfill({
      json: {
        episodes: [
          {
            id: episode.id,
            name: "Mango breakfast",
            updatedAt: "2026-01-01",
            valid: true,
            scenes: 3,
            show: {
              id: "guide-1",
              name: "Tiny kitchen",
              number: 1,
              kind: "Food & recipes",
            },
          },
        ],
        examples: [],
      },
    }),
  );
  await page.goto("/series");
  const shelf = page.getByRole("region", { name: "Continue a channel" });
  await expect(
    shelf.getByRole("link", { name: "Open latest" }),
  ).toHaveAttribute("href", "/series/" + episode.id);
  await shelf.getByRole("link", { name: "Next episode" }).click();
  await expect(dialog.getByText(/Tiny kitchen · Episode 2/)).toBeVisible();
  await fitsPhone(page);
});

test("a local topic suggestion opens the matching template with the creator's title", async ({
  page,
}) => {
  await page
    .getByLabel("What do you want to make?")
    .fill("Three cricket highlights");
  await page.getByRole("button", { name: "Start with Sports recap" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue(
    "Three cricket highlights",
  );
  await expect(dialog.getByLabel("First half", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    dialog.getByLabel("Spoken line for First half", { exact: true }),
  ).toHaveValue("");
  await expect(
    dialog.getByRole("button", { name: "Save and preview" }),
  ).toBeDisabled();
  await fitsPhone(page);
});

test("Create offers real local starter frames and copies only the MCP instructions", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 940 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async writeText(value: string) {
          document.documentElement.dataset.copied = value;
        },
      },
    });
  });
  await page.goto("/");
  const section = page.getByRole("region", { name: "Create without a writer" });
  await section.getByRole("button", { name: "Channel starters" }).click();
  const dialog = page.getByRole("dialog");
  const images = dialog.locator("img");
  await expect(images).toHaveCount(14);
  await expect
    .poll(() =>
      images.evaluateAll((nodes) =>
        nodes.every((n) => (n as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBeTruthy();
  await testInfo.attach("Starter gallery", {
    body: await dialog.screenshot({ animations: "disabled" }),
    contentType: "image/png",
  });
  await dialog.getByRole("button", { name: "Food & recipes" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Private title");
  await dialog.getByLabel("Channel name").fill("Private show");
  await dialog.getByRole("button", { name: "MCP prompt" }).click();
  const text = await page.locator("html").getAttribute("data-copied");
  expect(text).toContain('{"starter":"food"}');
  expect(text).toContain("dryRun true");
  expect(text).not.toContain("Private");
});
