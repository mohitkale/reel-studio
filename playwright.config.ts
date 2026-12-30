import { defineConfig } from "@playwright/test";

import { browserGroup, browserGroups } from "./scripts/e2e-groups";

const group = browserGroup(process.env.E2E_GROUP);
const port = process.env.E2E_PORT ?? "3187";
const baseURL = `http://127.0.0.1:${port}`;

/**
 * Browser tests for the three journeys that define the product (roadmap U8).
 * They run against a throwaway install and a fake writer, with no network. Real
 * draft exports happen, so they need FFmpeg and Chrome like the studio does.
 * `npm run test:e2e`; E2E_SERVER=start uses a production build.
 */
export default defineConfig({
  testDir: "e2e",
  // Leave local runs and the independent CI inventory unfiltered.
  ...(group && {
    testMatch: browserGroups[group].map((file) => `**/${file}`),
  }),
  forbidOnly: Boolean(process.env.CI),
  // Dependent journeys share one install within each runner.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 12 * 60_000,
  expect: { timeout: 30_000 },
  reporter: group
    ? [
        ["list"],
        [
          "blob",
          { outputDir: "test-results/reports/blobs", fileName: `${group}.zip` },
        ],
        ["json", { outputFile: `test-results/reports/${group}.json` }],
      ]
    : process.env.CI
      ? [["list"], ["html", { open: "never" }]]
      : "list",
  outputDir: group ? `test-results/${group}` : "test-results",
  use: {
    baseURL,
    // The installed Chrome that exports already need; no browser download.
    channel: process.env.E2E_BROWSER ?? "chrome",
    trace: "retain-on-failure",
    acceptDownloads: true,
  },
  webServer: {
    command: "node e2e/start-server.mjs",
    url: `${baseURL}/api/ui-mode`,
    // A local production build also compiles and prerenders inside the launcher.
    // Prebuilt CI and dev servers only need the regular startup window.
    timeout:
      process.env.E2E_SERVER === "start" && !process.env.E2E_REUSE_BUILD
        ? 10 * 60_000
        : 5 * 60_000,
    reuseExistingServer: false,
    // Let the launcher stop the studio and its worker; a hard kill leaves them running.
    gracefulShutdown: { signal: "SIGTERM", timeout: 30_000 },
    stdout: "pipe",
    stderr: "pipe",
  },
});
