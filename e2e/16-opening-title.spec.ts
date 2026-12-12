import { expect, test } from "@playwright/test";
import { buildTextFitScript } from "../src/engines/hyperframes/text-fit";

test("a wrapped opening line and its icon stay inside the padded title panel", async ({
  page,
}) => {
  const parts = ["How do", "headphones", "quiet a", "noisy train?"];
  await page.setContent(
    [
      "<style>.fx-stage{width:960px;height:540px;padding:50px}.fx-dialogue{width:680px;height:260px}.fx-lt-plate{box-sizing:border-box;height:100%;padding:20px;display:flex;flex-direction:column;justify-content:center}.badge{height:30px;margin-bottom:12px;flex:none}.fx-stack{font-size:52px;line-height:1.25}</style>",
      '<div class="fx-stage"><div class="fx-panelled"><div class="fx-dialogue"><div class="fx-lt-plate"><div class="badge"></div><div class="fx-stack">',
      ...parts.map(
        (text) => '<div><span class="fx-line-inner">' + text + "</span></div>",
      ),
      "</div></div></div></div></div>",
      buildTextFitScript(),
    ].join(""),
  );
  const stack = page.locator(".fx-stack");
  await expect(stack).toHaveAttribute("data-text-fit-scale", /.+/);
  const bounds = await page.locator(".fx-lt-plate").evaluate((plate) => {
    const box = plate.getBoundingClientRect();
    const badge = plate.querySelector(".badge")!.getBoundingClientRect();
    const lines = plate.querySelectorAll(".fx-line-inner");
    return [
      badge.top - box.top,
      box.bottom - lines[lines.length - 1].getBoundingClientRect().bottom,
    ];
  });
  expect(Math.min(...bounds)).toBeGreaterThanOrEqual(19);
  await expect(page.locator(".fx-line-inner")).toHaveText(parts);
});
