import { expect, test, type Page } from "@playwright/test";

const id = "ep_abcdef1234";
const endpoint = "**/api/series-episodes/" + id;
function example(aspect: string) {
  return {
    id,
    name: "Balcony garden",
    json: {
      episode: { aspect },
      scenes: ["Sow the seeds", "Add water"].map((title, index) => ({
        id: "s0" + (index + 1),
        slug: "scene-" + (index + 1),
        format: "compose",
        compose: {
          set: { type: "dark" },
          elements: [
            { type: "recipe", recipe: "title-card", title, accent: "#123456" },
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
  await page.route(endpoint, (r) => r.fulfill({ json: { episode } }));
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
