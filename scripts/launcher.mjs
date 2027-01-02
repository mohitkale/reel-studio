#!/usr/bin/env node
/** Double-click launcher. Uses the normal data directory and supervised dev server. */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { databaseUrl, loadLocalEnvironment } from "./database-url.mjs";
import {
  startStudio,
  stopLeftoverStudio,
  withInstalledTools,
} from "./supervise.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const host = "127.0.0.1";
const timeout = 240_000;
const address = (port) => `http://${host}:${port}`;

async function consent(question, fallback) {
  if (process.stdin.isTTY) {
    const terminal = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      const reply = await terminal.question(`${question} [y/N] `);
      if (/^y(es)?$/i.test(reply.trim())) return;
    } finally {
      terminal.close();
    }
  }
  throw new Error(`Setup stopped. ${fallback}`);
}

function run(command, args, recovery, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.status !== 0) throw new Error(recovery);
}

async function installIfMissing(env) {
  if (
    [
      "next/dist/bin/next",
      "tsx/package.json",
      "prisma/build/index.js",
      ".prisma/client/index.js",
    ].every((file) => existsSync(path.join("node_modules", file)))
  )
    return;
  // onnxruntime-node downloads a CUDA build on Linux x64 unless told not to; the
  // local voice runs on the CPU, and that download fails without a GPU toolkit.
  const options = {
    env: { ONNXRUNTIME_NODE_INSTALL_CUDA: "skip", ...env },
    shell: process.platform === "win32",
  };
  if (spawnSync("npm", ["--version"], options).status !== 0) {
    throw new Error(
      "npm is missing. Install Node.js 24 LTS with npm, then reopen Studio.",
    );
  }
  await consent(
    "Studio needs its local software. Download and install dependencies with npm ci? This replaces node_modules and may download Chrome. Voice is optional and separate.",
    "Run npm ci in the Reel Studio folder when ready, then reopen Studio.",
  );
  run(
    "npm",
    ["ci"],
    "Installation failed. Check your connection and available disk space, then retry npm ci.",
    options,
  );
}

async function needsMigration(filename) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_master WHERE type='table' AND name='_prisma_migrations'",
        )
        .get()
    )
      return true;
    const installed = new Set(
      db
        .prepare(
          "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL",
        )
        .all()
        .map((m) => m.migration_name),
    );
    const expected = readdirSync("prisma/migrations").filter((dir) =>
      existsSync(path.join("prisma/migrations", dir, "migration.sql")),
    );
    if ([...installed].some((name) => !expected.includes(name))) {
      throw new Error(
        "This database belongs to a different Studio version. Reopen it with the matching version to protect your work.",
      );
    }
    return expected.some((name) => !installed.has(name));
  } finally {
    db.close();
  }
}

async function prepare() {
  const filename = databaseUrl().slice(5);
  const fix =
    "Check the messages above. Run npm run doctor -- --fix in the Reel Studio folder for missing FFmpeg, Chrome or voice files, then reopen Studio.";
  if (!existsSync(filename)) {
    await consent(
      "Set up Studio here? This creates the local database and copies bundled gallery previews. No voice download.",
      "Run npm run setup -- --no-demos when ready, then reopen Studio.",
    );
    run(process.execPath, ["scripts/setup.mjs", "--no-demos"], fix);
    return;
  }
  if (await needsMigration(filename)) {
    await consent(
      "The saved database needs an update. Back it up and apply Studio migrations now?",
      "Keep the original database. Follow the upgrade steps in docs/GETTING_STARTED.md.",
    );
    run(
      process.execPath,
      ["scripts/migrate-database.mjs"],
      "Database update stopped. Keep your backup and follow the recovery steps in docs/GETTING_STARTED.md.",
    );
  }
  run(process.execPath, ["--import", "tsx", "scripts/doctor.ts"], fix);
}

function alive(pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function runningPort(home) {
  try {
    const { pid, port } = JSON.parse(
      readFileSync(path.join(home, "engine.json"), "utf8"),
    );
    if (alive(pid) && Number.isInteger(port) && port > 0 && port <= 65535)
      return port;
  } catch {
    // No supervisor has announced itself yet.
  }
}

// Share the MCP startup lock, including its four-minute timeout for empty locks.
function acquire(home) {
  const file = path.join(home, "engine.lock");
  const owner = String(process.pid);
  try {
    writeFileSync(file, owner, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    try {
      const pid = Number(readFileSync(file, "utf8"));
      if (pid ? !alive(pid) : Date.now() - statSync(file).mtimeMs > timeout)
        unlinkSync(file);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    return null;
  }
  function release() {
    process.removeListener("exit", release);
    if (existsSync(file) && readFileSync(file, "utf8") === owner)
      unlinkSync(file);
  }
  process.once("exit", release);
  return release;
}

function availablePort(preferred) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", (error) => {
      if (error.code === "EADDRINUSE" && preferred) {
        console.log(
          `Port ${preferred} is in use. Choosing another local port.`,
        );
        resolve(availablePort(0));
      } else reject(error);
    });
    server.listen(preferred, host, () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

async function ready(port, signal) {
  try {
    const response = await fetch(address(port) + "/api/production-presets", {
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    });
    if (!response.ok) return false;
    const body = await response.json();
    return body.engines?.some((engine) => engine.id === "hyperframes");
  } catch {
    return false;
  }
}

function openStudio(port) {
  const url = address(port);
  console.log(`Reel Studio is ready at ${url}`);
  if (process.argv.includes("--no-open")) return;
  const [command, ...args] =
    process.platform === "win32"
      ? ["rundll32.exe", "url.dll,FileProtocolHandler", url]
      : [process.platform === "darwin" ? "open" : "xdg-open", url];
  const result = spawnSync(command, args, { timeout: 10000 });
  if (result.status !== 0) console.log(`Open ${url} in your browser.`);
}

async function launch() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major !== 24 || minor < 15)
    throw new Error(
      `Found Node ${process.version}. Install Node.js 24 LTS (24.15 or newer) from https://nodejs.org and reopen Studio.`,
    );
  process.chdir(root);
  const originalEnv = { ...process.env };
  loadLocalEnvironment();
  const home = path.resolve(process.env.REEL_STUDIO_HOME?.trim() || ".data");
  mkdirSync(home, { recursive: true });
  const waitingUntil = Date.now() + timeout;
  const abort = new AbortController();
  let release;
  while (!release) {
    const active = runningPort(home);
    if (active && (await ready(active, abort.signal))) {
      console.log("Reopening the running Studio.");
      return openStudio(active);
    }
    if (Date.now() > waitingUntil)
      throw new Error(
        "Studio is already starting but did not respond. Check the first Studio window before trying again.",
      );
    if (!active) release = acquire(home);
    if (!release) await sleep(500);
  }

  let runner;
  const stop = () => {
    abort.abort();
    runner?.stop();
  };
  try {
    const stopped = await stopLeftoverStudio(home);
    if (stopped) {
      console.log(
        "Stopped a Studio that was left running after an unexpected exit.",
      );
      // Its half-written dev build can make every page reload in a loop.
      rmSync(path.join(process.env.REEL_NEXT_DIST_DIR || ".next", "dev"), {
        recursive: true,
        force: true,
      });
    }
    await installIfMissing(originalEnv);
    process.env.PATH = withInstalledTools(process.env.PATH, home);
    await prepare();
    const preferred = Number(process.env.PORT || 3000);
    if (!Number.isInteger(preferred) || preferred < 1 || preferred > 65535)
      throw new Error(
        "Set PORT to a number from 1 to 65535 or leave it empty.",
      );
    const port = await availablePort(preferred);
    process.env.PORT = String(port);
    // Webpack, like npm run dev: Turbopack reloads the Series editor in a loop.
    // REEL_LAUNCHER hides Next's developer badge from people making videos.
    process.env.REEL_LAUNCHER = "1";
    runner = startStudio(
      "dev",
      ["--webpack", "--hostname", host, "--port", String(port)],
      () => abort.abort(),
    );
    runner.done.then(() => abort.abort());
    console.log(
      "Starting Studio. Keep this window open. Press Ctrl+C or type q and Return here to stop.",
    );
    const terminal = createInterface({ input: process.stdin });
    terminal.on("line", (line) => {
      if (line.trim().toLowerCase() === "q") stop();
    });
    try {
      const deadline = Date.now() + timeout;
      while (!abort.signal.aborted && !(await ready(port, abort.signal))) {
        if (Date.now() > deadline)
          throw new Error(
            "Studio did not respond. Run npm run doctor and try again.",
          );
        await sleep(350);
      }
      if (!abort.signal.aborted) {
        release();
        release = null;
        openStudio(port);
      }
      if (await runner.done)
        throw new Error(
          "Studio stopped unexpectedly. Check the messages above and run npm run doctor before reopening.",
        );
    } finally {
      terminal.close();
    }
  } finally {
    if (runner) {
      stop();
      await runner.done;
    }
    release?.();
  }
}

launch().catch((error) => {
  console.error("\nReel Studio could not start. " + error.message);
  process.exitCode = 1;
});
