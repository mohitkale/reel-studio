import { expect, test, type Page } from "@playwright/test";

const id = "ep_abcdef1234";
const endpoint = "**/api/series-episodes/" + id;
function example(aspect: string) {
  return {
    id,
    name: "Balcony garden",
    json: {
      episode: { aspect, hud: [{ scene: "s01", text: "Garden club" }] },
      scenes: ["Sow the seeds", "Add water"].map((title, index) => ({
        id: "s0" + (index + 1),
        slug: "scene-" + (index + 1),
        format: "compose",
        compose: {
          set: { type: "dark" },
          elements: [
            { type: "recipe", recipe: "title-card", title, accent: "#123456" },
            {
              type: "media",
              src: "media/garden.jpg",
              x: 210,
              y: 44,
              fit: "contain",
              in: { line: 0 },
            },
          ],
        },
        lines: [
          { text: "Line " + (index + 1), say: "Narration " + (index + 1) },
        ],
      })),
    },
    ok: true,
    issues: [],
    warnings: [],
    renders: [],
  };
}

async function studio(page: Page, aspect: string) {
  const episode = example(aspect);
  await page.route(endpoint, (r) => {
    if (r.request().method() === "PUT")
      episode.json = r.request().postDataJSON().episode;
    return r.fulfill({ json: { episode } });
  });
  await page.route("**/api/series-episodes/check", (r) =>
    r.fulfill({
      json: { ok: true, issues: [], warnings: [] },
    }),
  );
  await page.route(endpoint + "/preview", (r) => {
    const draft = r.request().postDataJSON().episode as typeof episode.json;
    return r.fulfill({
      json: {
        ok: true,
        busy: false,
        issues: [],
        scenes: draft.scenes.map((scene) => ({
          ...scene,
          dur: 5,
          page: "about:blank",
          state: "draft",
        })),
      },
    });
  });
  await page.goto("/series/" + id + "?preview=1");
  return episode;
}

for (const [aspect, width] of [
  ["9:16", 375],
  ["16:9", 1366],
] as const) {
  test(`scene strip follows keyboard, playback and edits in ${aspect} at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 820 });
    await studio(page, aspect);
    const strip = page.getByRole("group", { name: "Scene strip" });
    const first = strip.getByRole("button", { name: /Sow the seeds/ });
    const second = strip.getByRole("button", { name: /Add water/ });
    await expect(first).toContainText("Ready");
    await expect(first).toContainText("~0:");
    await first.press("ArrowRight");
    await expect(second).toBeFocused();
    await expect(page.getByTitle("Scene s02 preview")).toBeVisible();
    await expect(page.getByLabel("Line 0 caption")).toHaveValue("Line 2");
    await page.getByRole("button", { name: "Back to the start" }).click();
    await expect(first).toHaveAttribute("aria-current", "step");
    await page.getByRole("button", { name: "Duplicate", exact: true }).click();
    const buttons = strip.getByRole("button");
    await expect(buttons).toHaveCount(3);
    await expect(buttons.nth(1)).toBeFocused();
    await page.getByRole("button", { name: "Down", exact: true }).click();
    await expect(buttons.last()).toBeFocused();
    await expect(page.getByTitle("Scene s03 preview")).toBeVisible();
    await page.getByRole("tab", { name: "JSON" }).click();
    await page.getByRole("tab", { name: "Scenes" }).click();
    await expect(buttons.last()).toHaveAttribute("aria-current", "step");
    await expect(page.getByText("Unsaved changes")).toBeVisible();
    const overflow = await page
      .getByRole("main")
      .evaluate((main) =>
        Math.max(
          main.scrollWidth - main.clientWidth,
          main.getBoundingClientRect().right - innerWidth,
        ),
      );
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("quick edits preserve manual settings and recover from a failed preview", async ({
  page,
}) => {
  const episode = await studio(page, "9:16");
  await expect(page.getByText(/Narration incomplete · 0 of/)).toBeVisible();
  await expect(page.getByText("Ready to render")).toHaveCount(0);
  const saved = structuredClone(episode.json);
  const headline = page.getByLabel("On-screen headline");
  const spoken = page.getByLabel("Spoken line 1");
  await expect(page.getByText("Preview current")).toBeVisible();
  await page.route(
    endpoint + "/preview",
    (r) =>
      r.fulfill({
        status: 503,
        json: { error: "Try later" },
      }),
    { times: 1 },
  );
  await headline.fill("Plant in spring");
  await expect(page.getByText("Updating preview…")).toBeVisible();
  await expect(page.getByText("Preview out of date")).toBeVisible();
  await expect(headline).toHaveValue("Plant in spring");
  await expect(spoken).toHaveValue("Narration 1");
  await page.getByRole("button", { name: "Retry preview" }).click();
  await expect(page.getByText("Preview current")).toBeVisible();
  await spoken.fill("Use a deep pot.");
  await expect(page.getByLabel("Line 0 caption")).toHaveValue("Line 1");
  await page.getByRole("button", { name: "Undo edit" }).click();
  await expect(spoken).toHaveValue("Narration 1");
  await page.getByRole("button", { name: "Redo edit" }).click();
  await expect(spoken).toHaveValue("Use a deep pot.");
  const src = "media/new.jpg";
  await page.route(endpoint + "/media", (r) =>
    r.fulfill({
      json: { media: { src, url: "/media/new.jpg", kind: "image" } },
    }),
  );
  await page
    .getByTestId("replace-visual-input")
    .setInputFiles({
      name: "new.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("mock"),
    });
  await expect(page.getByText(src, { exact: true }).first()).toBeVisible();
  await page.getByRole("tab", { name: "JSON" }).click();
  await page.getByRole("tab", { name: "Scenes" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.locator('span[role="status"]').filter({ hasText: /^Saved$/ }),
  ).toBeVisible();
  saved.scenes[0].compose.elements[0].title = "Plant in spring";
  saved.scenes[0].compose.elements[1].src = src;
  saved.scenes[0].lines[0].say = "Use a deep pot.";
  expect(episode.json).toEqual(saved);
  await page.reload();
  await expect(headline).toHaveValue("Plant in spring");
  await expect(spoken).toHaveValue("Use a deep pot.");
});
