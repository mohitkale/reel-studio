import { expect, it } from "vitest";
import { prScope } from "../../scripts/ci-scope";

it("keeps ordinary PRs fast and honors ci:full independently of paths", () => {
  expect(prScope(["README.md"], false)).toEqual({
    quality: false,
    website: false,
    visual: false,
    phonemizer: false,
  });
  expect(prScope(["README.md"], true).quality).toBe(true);
  expect(prScope(["docs/setup.md"], false)).toMatchObject({
    quality: false,
    website: true,
  });
});

it.each([
  "package-lock.json",
  "package.json",
  "prisma/schema.prisma",
  "scripts/example.ts",
  "src/library/example.ts",
  "src/server/example.ts",
  "vendor/example",
  "vitest.config.mts",
  "next.config.ts",
  "playwright.config.ts",
  "e2e/helpers.ts",
  "Dockerfile",
  "docker-compose.yml",
  ".github/workflows/quality-checks.yml",
])("requires both platforms for %s", (file) => {
  expect(prScope([file], false).quality).toBe(true);
});

it.each([
  ".github/actions/setup-cached-node/action.yml",
  "scripts/ci-cache-key.mjs",
  ".nvmrc",
])("checks every cached Node consumer for %s", (file) => {
  expect(prScope([file], false)).toEqual({
    quality: true,
    website: true,
    visual: true,
    phonemizer: false,
  });
});

it("includes overlapping checks and the phonemizer fixture", () => {
  expect(
    prScope(
      ["src/series/compose/physics.js", "scripts/verify-phonemizer.mjs"],
      false,
    ),
  ).toEqual({ quality: true, website: true, visual: true, phonemizer: true });
  expect(
    prScope(["tests/fixtures/release-v030/phonemizer-1.2.1.json"], false)
      .phonemizer,
  ).toBe(true);
  expect(
    prScope(["examples/series/storyboards/one.json"], false),
  ).toMatchObject({ website: true, visual: true });
});
