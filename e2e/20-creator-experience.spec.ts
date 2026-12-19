import { test, expect } from "@playwright/test";

test("Create saves and reopens three dates without rendering or editing JSON", async ({ page }) => {
  await page.request.post("/api/ui-mode", { data: { mode: "simple", onboarded: true } });
  await Promise.all([page.waitForResponse("**/api/ui-mode"), page.goto("/")]);
  await page.getByRole("button", { name: /Promote a product/ }).click();
  const form = page.locator("form").filter({ hasText: "Preview calendar" });
  for (const [key, value] of Object.entries({
    product: "One Tray", problem: "Lost a note?", first: "Open your inbox.",
    next: "Drag a note.", benefit: "See your list.", call: "Try one today.",
    days: "3", start: "2028-02-28",
  })) await form.locator('input[name="' + key + '"]').fill(value);
  await page.getByRole("button", { name: "Preview calendar" }).click();
  await page.getByRole("button", { name: "Save editable campaign" }).click();
  const board = page.getByRole("region", { name: "Campaign calendar" });
  await expect(board.getByRole("listitem")).toHaveCount(3);
  await expect(board.getByRole("button", { name: "Render approved previews" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "One Tray · 2028-02-28" }).first().click();
  await expect(board.getByRole("button", { name: /Next unreviewed/ })).toContainText("2028-02-28");
  await expect(board.getByRole("listitem").nth(1)).toContainText("2028-02-29");
});
