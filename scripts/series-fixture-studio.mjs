// Start a disposable Studio/worker and scoped SDK clients for the offline proofs.
import { stageFixtureApp } from "./series-fixture-root.mjs";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtempSync, openSync, closeSync } from "node:fs";
import os from "node:os";
import path from "node:path";
const proofs = new Set([
  "verify-stickman.mjs",
  "verify-growth.mjs",
  "verify-community.mjs",
  "verify-variations.mjs",
  "verify-recipes.mjs",
  "verify-series-workflow.mjs",
  "verify-series-bundle.mjs",
  "verify-series-benchmark.mjs",
  "verify-series-gallery.mjs",
  "verify-geo-plans.mjs",
  "verify-mcp-storyboards.mjs",
]);
const [script, ...args] = process.argv.slice(2);
if (!proofs.has(script))
  throw Error("Choose a supported Series verification script.");
const root = mkdtempSync(path.join(os.tmpdir(), "reel-sdk-")),
  port = process.env.E2E_PORT ?? "3191";
const growth =
  script === "verify-stickman.mjs" ||
  script === "verify-community.mjs" ||
  script === "verify-variations.mjs" ||
  script === "verify-growth.mjs" ||
  script === "verify-recipes.mjs";
const sandbox =
  growth ||
  script === "verify-geo-plans.mjs" ||
  script === "verify-mcp-storyboards.mjs";
const cwd = sandbox
  ? stageFixtureApp(path.join(root, "studio"), !!process.env.E2E_REUSE_BUILD)
  : process.cwd();
const origin = "http://127.0.0.1:" + port;
const policies = [],
  tokens = {};
for (const [name, scopes] of Object.entries({
  MCP: [
    "studio:read",
    "studio:write",
    "production:submit",
    "production:cancel",
    "production:automatic",
    "artifacts:read",
  ],
  READ: ["studio:read"],
  SUBMIT: ["studio:read", "production:submit", "production:cancel"],
})) {
  const token = randomBytes(32).toString("hex");
  tokens["REEL_STUDIO_" + name + "_TOKEN"] = token;
  policies.push({
    id: name.toLowerCase(),
    name: "Synthetic SDK " + name,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    scopes,
    allowedProviders: [],
    paidProviders: [],
    maxDurationSeconds: 120,
    maxBatchSize: 5,
    paidRequestLimit: 0,
    paidRequestsUsed: 0,
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  });
}
const log = openSync(path.join(root, "server.log"), "w");
const env = {
  ...process.env,
  ...(growth
    ? {
        NODE_OPTIONS:
          '--require="' + path.resolve("scripts/fixture-loopback.cjs") + '"',
      }
    : {}),
  ...(sandbox ? { E2E_FIXTURE_WEBPACK: "1" } : {}),
  E2E_PORT: port,
  E2E_WRITER_PORT: String(Number(port) + 1),
  HF_HUB_OFFLINE: "1",
  TRANSFORMERS_OFFLINE: "1",
};
const server = spawn(process.execPath, ["e2e/start-server.mjs"], {
  cwd,
  env: { ...env, MCP_NAMED_TOKENS: JSON.stringify(policies) },
  stdio: ["ignore", log, log],
});
const exited = once(server, "exit");
try {
  let ready = false;
  for (let i = 0; i < 240; i++) {
    if (server.exitCode !== null) break;
    try {
      if (
        (
          await fetch(origin + "/api/ui-mode", {
            signal: AbortSignal.timeout(2000),
          })
        ).ok
      ) {
        ready = true;
        break;
      }
    } catch {}
    await delay(1000);
  }
  if (!ready) throw Error("Fixture Studio did not start. Inspect " + root);
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "scripts/" + script, ...args],
    {
      cwd,
      env: { ...env, ...tokens, REEL_STUDIO_URL: origin },
      stdio: "inherit",
    },
  );
  const [code] = await once(child, "exit");
  if (code !== 0) throw Error("Fixture failed. Inspect " + root);
} finally {
  server.kill("SIGTERM");
  await exited;
  closeSync(log);
}
