#!/usr/bin/env node
/**
 * Idempotent first-run setup for Reel Studio.
 * Does not overwrite an existing .env.local or wipe the database.
 */

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envExample = join(root, ".env.example");
const envLocal = join(root, ".env.local");

function run(cmd, args, label) {
  console.log(`\n→ ${label}`);
  const result = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    console.error(`\nSetup failed during: ${label}`);
    process.exit(result.status ?? 1);
  }
}

const major = Number(process.versions.node.split(".")[0]);
if (!Number.isFinite(major) || major !== 24) {
  console.error(
    `Node.js 24 LTS is required (found ${process.version}). Use \`nvm use\` or upgrade Node.`,
  );
  process.exit(1);
}
console.log(`✓ Node ${process.version}`);

if (!existsSync(envLocal)) {
  if (!existsSync(envExample)) {
    console.error("Missing .env.example — cannot create .env.local");
    process.exit(1);
  }
  copyFileSync(envExample, envLocal);
  console.log("✓ Created .env.local from .env.example (empty optional keys)");
} else {
  console.log("✓ .env.local already present (left unchanged)");
}

run("npx", ["prisma", "generate"], "Generate Prisma client");
run("node", ["scripts/migrate-database.mjs"], "Migrate SQLite database safely");
if (!process.argv.includes("--no-demos")) {
  run(
    "npx",
    ["tsx", "scripts/seed-demo-brandkit.ts"],
    "Seed Coral Harbor brand kit",
  );
  run(
    "npx",
    ["tsx", "scripts/seed-demo-project.ts"],
    "Seed demo video project",
  );
  run("npx", ["tsx", "scripts/seed-demo-podcast.ts"], "Seed demo podcast");
}
run(
  "node",
  ["scripts/seed-gallery-assets.mjs"],
  "Install local gallery previews",
);

const withAssets = process.argv.includes("--assets");
const withVoice = process.argv.includes("--voice");
if (withAssets) {
  run("npx", ["tsx", "scripts/seed-assets.ts"], "Seed sample assets");
}

if (withVoice) {
  run(
    "npx",
    ["tsx", "scripts/download-voice-model.ts"],
    "Download the local voice model",
  );
}

run("npx", ["tsx", "scripts/doctor.ts"], "Verify local production runtime");

console.log(`
Setup complete.

Next:
  npm run dev
  Open http://localhost:3000
  npm run sample:export     # create a credential-free local MP4

Optional:
  npm run setup -- --assets   # also seed sample SVG/Lottie assets
  npm run setup -- --voice    # also download the local voice model (about 90 MB)
  npm run demo                # setup + start the app

No cloud API keys are required for the HyperFrames demo project or Kokoro voices.
`);
