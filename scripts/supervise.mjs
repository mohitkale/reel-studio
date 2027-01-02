import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { watch as watchFiles } from "node:fs";
import { stopProcessTree } from "./process-tree.mjs";
import { pathToFileURL } from "node:url";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

/**
 * A FFmpeg that `doctor --fix` installed into the data directory is put in front
 * of PATH for the studio's processes; a system FFmpeg is used when none is there.
 */
export function withInstalledTools(pathValue, home) {
  const root = path.join(home, "tools", "ffmpeg");
  if (!existsSync(root)) return pathValue;
  const exe = process.platform === "win32" ? ".exe" : "";
  const bins = [root, ...readdirSync(root).map((name) => path.join(root, name))]
    .map((dir) => path.join(dir, "bin"))
    .filter((dir) => existsSync(path.join(dir, `ffmpeg${exe}`)));
  return bins.length
    ? [bins[0], pathValue].filter(Boolean).join(path.delimiter)
    : pathValue;
}

/** CLI overrides remain explicit; bare dev/start never listen on the LAN. */
export function nextServerFlags(flags, env = process.env) {
  const hasHostname = flags.some(
    (flag) =>
      flag === "-H" || flag === "--hostname" || flag.startsWith("--hostname="),
  );
  return hasHostname
    ? flags
    : ["--hostname", env.REEL_BIND_HOST || "127.0.0.1", ...flags];
}

/**
 * The worker process. In development the supervisor reloads it when its source
 * changes (see `watch`), rather than `node --watch`: that restarted the worker in
 * the middle of a render, and on Windows it also fired when another process only
 * compiled the same files.
 */
export function productionWorkerCommand() {
  return [process.execPath, "--import", "tsx", "scripts/production-worker.ts"];
}

/** Source the dev worker loads; a change to any of it reloads the worker. */
export const DEV_WATCH_PATHS = ["src", "scripts", "prisma/schema.prisma"];

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|json|prisma)$/;
const IGNORED =
  /(?:^|[\\/])(?:node_modules|\.next|fixtures)(?:[\\/]|$)|\.test\.[jt]sx?$/;

function fileHash(file) {
  try {
    return createHash("sha1").update(readFileSync(file)).digest("hex");
  } catch {
    return "missing";
  }
}

/**
 * Calls `onChange(file)` when a source file's contents really change. Editors
 * and other processes fire watch events for saves without changes, timestamps
 * and reads; those are ignored by comparing a hash of the contents.
 */
export function watchSource(paths, onChange) {
  const known = new Map();
  const watchers = [];
  const check = (file) => {
    if (!SOURCE_FILE.test(file) || IGNORED.test(file)) return;
    const next = fileHash(file);
    const before = known.get(file);
    known.set(file, next);
    // the first sighting only records a file, unless it is new since we started
    if (before === undefined ? started && next !== "missing" : before !== next)
      onChange(file);
  };
  let started = false;
  const record = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true, recursive: true });
    } catch {
      return;
    }
    for (const e of entries)
      if (e.isFile()) {
        const file = path.join(e.parentPath ?? e.path, e.name);
        if (SOURCE_FILE.test(file) && !IGNORED.test(file))
          known.set(file, fileHash(file));
      }
  };
  for (const target of paths) {
    const full = path.resolve(target);
    if (!existsSync(full)) continue;
    const isDir = !SOURCE_FILE.test(full);
    if (isDir) record(full);
    else known.set(full, fileHash(full));
    try {
      const w = watchFiles(full, { recursive: isDir }, (_event, name) =>
        check(isDir && name ? path.join(full, String(name)) : full),
      );
      w.on("error", () => {});
      watchers.push(w);
    } catch {
      // a platform without recursive watching runs without reloads
    }
  }
  started = true;
  return () => watchers.forEach((w) => w.close());
}

/**
 * A failed web process stops the pair; worker crashes restart with bounded backoff.
 * With `watch`, a change to the worker's source reloads it, but never while it
 * reports a job in progress (it sends `{ busy }` over IPC): the reload waits for
 * the job to finish, so a long render is never cut off by an edit.
 * `onChildren` hears the current child process IDs whenever they change, so a
 * later launch can stop them if this supervisor is killed without cleaning up.
 * @param {{ web: string[], worker: string[], env?: NodeJS.ProcessEnv, restartMs?: number, graceMs?: number, maxRestarts?: number, stableMs?: number, watch?: string[], onChildren?: (pids: number[]) => void }} options
 */
export function supervise({
  web,
  worker,
  env = process.env,
  restartMs = 1000,
  graceMs = 10000,
  maxRestarts = 5,
  stableMs = 60_000,
  watch = undefined,
  onChildren = () => {},
}) {
  const children = new Set();
  const announce = () => {
    try {
      onChildren([...children].map((child) => child.pid).filter(Boolean));
    } catch {
      // Recording children is a convenience for crash recovery.
    }
  };
  let stopping = false;
  let workerChild;
  let workerBusy = false;
  let reloadPending = false;
  let reloading = false;
  const reload = () => {
    if (stopping || reloading || !workerChild) return;
    reloadPending = false;
    reloading = true;
    console.log("[supervisor] worker source changed, reloading the worker");
    const child = workerChild;
    void stopProcessTree(child, graceMs).catch((error) =>
      console.error("[supervisor] reload stop failed", error),
    );
  };
  const unwatch = watch
    ? watchSource(watch, (file) => {
        if (workerBusy) {
          if (!reloadPending)
            console.log(
              `[supervisor] ${path.relative(process.cwd(), file)} changed; the worker reloads when its current job finishes`,
            );
          reloadPending = true;
        } else reload();
      })
    : () => {};
  let cleanupPending = 0;
  let restartTimer;
  let restarts = 0;
  let exitCode = 0;
  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });
  const finish = () => {
    if (stopping && children.size === 0 && cleanupPending === 0)
      resolveDone(exitCode);
  };
  const stop = (code = 0) => {
    if (stopping) return;
    stopping = true;
    exitCode = code;
    clearTimeout(restartTimer);
    unwatch();
    for (const child of children) {
      cleanupPending += 1;
      void stopProcessTree(child, graceMs)
        .catch((error) => {
          exitCode ||= 1;
          console.error("[supervisor] Cleanup failed", error);
        })
        .finally(() => {
          cleanupPending -= 1;
          finish();
        });
    }
    finish();
  };
  const launch = (name, command) => {
    if (stopping) return;
    const startedAt = Date.now();
    const child = spawn(command[0], command.slice(1), {
      env,
      stdio: ["inherit", "inherit", "inherit", "ipc"],
      detached: process.platform !== "win32",
    });
    children.add(child);
    announce();
    if (name === "worker") {
      workerChild = child;
      workerBusy = false;
      child.on("message", (m) => {
        if (!m || typeof m !== "object" || !("busy" in m)) return;
        workerBusy = Boolean(m.busy);
        if (!workerBusy && reloadPending) reload();
      });
    }
    console.log(`[supervisor] ${name} started pid=${child.pid}`);
    child.once("error", (error) =>
      console.error(`[supervisor] ${name} spawn failed`, error),
    );
    child.once("close", (code, signal) => {
      children.delete(child);
      announce();
      if (child === workerChild) workerChild = undefined;
      console.log(`[supervisor] ${name} exited code=${code} signal=${signal}`);
      if (stopping) return finish();
      if (name === "worker" && reloading) {
        // a reload, not a crash: start the new worker straight away
        reloading = false;
        return launch("worker", worker);
      }
      if (name === "worker" && Date.now() - startedAt >= stableMs) restarts = 0;
      if (name === "web" || restarts >= maxRestarts) return stop(code || 1);
      restarts += 1;
      console.error(
        `[supervisor] restarting worker (${restarts}/${maxRestarts}); durable leases recover interrupted jobs`,
      );
      restartTimer = setTimeout(
        () => launch("worker", worker),
        restartMs * restarts,
      );
    });
  };
  launch("web", web);
  launch("worker", worker);
  return { stop, done };
}

function processAlive(pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

/** Only a Studio web server or worker is stopped, never a reused process ID. */
const STUDIO_CHILD =
  /next[\\/]dist[\\/]bin[\\/]next|next-server|supervised-web\.mjs|production-worker\.ts/;

/**
 * Process IDs of a leftover child to stop. On macOS and Linux each child leads
 * its own process group, and Next's server can outlive a killed leader, so the
 * whole group is checked. Windows has no groups; the recorded process is used.
 * @param {number} pid
 * @returns {number[]}
 */
function leftoverMembers(pid) {
  try {
    if (process.platform === "win32") {
      if (!processAlive(pid)) return [];
      const command = execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`,
        ],
        { encoding: "utf8", timeout: 5000, windowsHide: true },
      );
      return STUDIO_CHILD.test(command) ? [pid] : [];
    }
    const members = execFileSync("ps", ["-axo", "pid=,pgid=,command="], {
      encoding: "utf8",
      timeout: 2000,
      maxBuffer: 4 * 1024 * 1024,
    })
      .split("\n")
      .map((row) => row.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
      .filter((m) => m && Number(m[2]) === pid);
    return members.some((m) => STUDIO_CHILD.test(m[3]))
      ? members.map((m) => Number(m[1]))
      : [];
  } catch {
    return [];
  }
}

/**
 * When a previous supervisor was killed without cleaning up (a crash, kill -9,
 * a force-quit terminal), its web server can keep running, hold the port and
 * the .next folder, and make the next launch fail. Stop the recorded children
 * if their supervisor is gone. Returns how many processes were stopped.
 * @param {string} home
 * @param {number} graceMs
 */
export async function stopLeftoverStudio(home, graceMs = 5000) {
  const infoPath = path.join(home, "engine.json");
  let info;
  try {
    info = JSON.parse(readFileSync(infoPath, "utf8"));
  } catch {
    return 0;
  }
  if (processAlive(info.pid) || !Array.isArray(info.children)) return 0;
  const groups = info.children.filter((pid) => Number.isSafeInteger(pid));
  const members = groups.flatMap(leftoverMembers);
  if (process.platform === "win32")
    for (const pid of members)
      try {
        execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
          timeout: 10000,
          windowsHide: true,
        });
      } catch {
        // already gone
      }
  else {
    const signal = (name) => {
      for (const pid of groups)
        if (leftoverMembers(pid).length)
          try {
            process.kill(-pid, name);
          } catch {
            // already gone
          }
    };
    signal("SIGTERM");
    const deadline = Date.now() + graceMs;
    while (members.some(processAlive) && Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 100));
    signal("SIGKILL");
  }
  rmSync(infoPath, { force: true });
  return members.length;
}

/** Share the same web process, worker, discovery and teardown with the desktop launcher. */
export function startStudio(mode, flags = [], onStop = () => {}) {
  if (!["dev", "start"].includes(mode))
    throw new Error("Expected dev or start");
  process.env.NODE_ENV ??= mode === "dev" ? "development" : "production";
  const require = createRequire(import.meta.url);
  require("@next/env").loadEnvConfig(process.cwd(), mode === "dev");
  const portIndex = flags.findIndex(
    (flag) => flag === "-p" || flag === "--port",
  );
  const port =
    portIndex >= 0 ? flags[portIndex + 1] : process.env.PORT || "3000";
  // Record where this engine listens so a local MCP client finds it instead of
  // starting a second one (roadmap M2).
  const home = process.env.REEL_STUDIO_HOME?.trim()
    ? path.resolve(process.env.REEL_STUDIO_HOME)
    : path.join(process.cwd(), ".data");
  const infoPath = path.join(home, "engine.json");
  const info = {
    port: Number(port),
    pid: process.pid,
    startedBy: process.env.REEL_ENGINE_STARTED_BY === "mcp" ? "mcp" : "user",
    startedAt: new Date().toISOString(),
    children: [],
  };
  const writeInfo = () => {
    try {
      mkdirSync(home, { recursive: true });
      writeFileSync(infoPath, `${JSON.stringify(info)}\n`);
    } catch {
      // Discovery is a convenience; the engine runs without it.
    }
  };
  writeInfo();
  const forgetInfo = () => {
    try {
      const recorded = JSON.parse(readFileSync(infoPath, "utf8"));
      if (recorded.pid === process.pid) rmSync(infoPath, { force: true });
    } catch {
      // already gone
    }
  };
  process.once("exit", forgetInfo);
  const runner = supervise({
    web: [
      process.execPath,
      "--import",
      "./scripts/supervised-web.mjs",
      require.resolve("next/dist/bin/next"),
      mode,
      ...nextServerFlags(flags),
    ],
    worker: productionWorkerCommand(),
    watch: mode === "dev" ? DEV_WATCH_PATHS : undefined,
    onChildren: (pids) => {
      info.children = pids;
      writeInfo();
    },
    env: {
      ...process.env,
      PATH: withInstalledTools(process.env.PATH, home),
      REEL_SUPERVISED_WORKER: "1",
      REEL_WORKER_BASE_URL: `http://127.0.0.1:${port}`,
    },
  });
  // npm may forward a terminal interrupt that the shell already delivered.
  // Keep the handlers installed until both detached trees have really stopped.
  const stop = () => {
    onStop();
    runner.stop();
  };
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const signal of signals) process.on(signal, stop);
  runner.done.then(() => {
    for (const signal of signals) process.off(signal, stop);
    process.removeListener("exit", forgetInfo);
    forgetInfo();
  });
  return runner;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const runner = startStudio(process.argv[2], process.argv.slice(3));
  process.exitCode = await runner.done;
}
