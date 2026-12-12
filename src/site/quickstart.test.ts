import { expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { quickstart } from "./quickstart";

it("guides a no-key first run through real launchers and visible actions", () => {
  const html = quickstart((s) => s);
  for (const file of [
    "Start Reel Studio.cmd",
    "Start Reel Studio.command",
    "scripts/launcher.mjs",
  ]) {
    expect(existsSync(file)).toBe(true);
    expect(html).toContain(file);
  }
  const ui = readFileSync("src/components/studio/onboarding.tsx", "utf8");
  const guide = readFileSync("docs/GETTING_STARTED.md", "utf8");
  for (const label of [
    "Local example",
    "Opening line",
    "Play preview",
    "Export sample MP4",
  ]) {
    expect(ui).toContain(label);
    expect(html).toContain(label);
    expect(guide).toContain(label);
  }
  expect(html).toContain("Library");
  expect(html).not.toContain("npx reel-studio");
});
