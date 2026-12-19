import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it } from "vitest";

// Run the real launcher, supervisor and shutdown code with local child fixtures.
// No browser, package manager installs, voice models or developer data are involved.
let dir: string;
let database: string;
const children = new Set<ChildProcessWithoutNullStreams>();
function file(name: string, body: string) {
  const target = path.join(dir, name);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, body);
}
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "Reel Studio launch "));
  mkdirSync(path.join(dir, "scripts"));
  for (const script of [
    "launcher",
    "supervise",
    "supervised-web",
    "process-tree",
    "database-url",
  ]) {
    const name = `scripts/${script}.mjs`;
    copyFileSync(name, path.join(dir, name));
  }
  file("node_modules/@next/env/index.js", "exports.loadEnvConfig = () => {};");
  file("node_modules/tsx/package.json", '{"main":"index.js"}');
  file("node_modules/tsx/index.js", "");
  file("node_modules/prisma/build/index.js", "");
  file("node_modules/.prisma/client/index.js", "");
  file(
    "node_modules/next/dist/bin/next",
    `
    if (process.env.FAIL_WEB) process.exit(2);
    require("node:http").createServer((req,res) => {
      res.end(JSON.stringify({ engines: [{id:"hyperframes"}] }));
    }).listen(Number(process.env.PORT), "127.0.0.1");
  `,
  );
  file("scripts/doctor.ts", "if (process.env.FAIL_CHECK) process.exit(1);");
  file(
    "scripts/production-worker.ts",
    `
    require("node:fs").appendFileSync("workers.txt", String(process.pid) + "\\n");
    setInterval(() => {}, 500);
  `,
  );
  file("prisma/migrations/initial/migration.sql", "");
  database = path.join(dir, "my videos.db");
  const db = new DatabaseSync(database);
  db.exec(`
    CREATE TABLE _prisma_migrations (migration_name TEXT, finished_at INTEGER, rolled_back_at INTEGER);
    INSERT INTO _prisma_migrations VALUES ('initial',1,NULL);
    CREATE TABLE Project (title TEXT);
    INSERT INTO Project VALUES ('My first video');
  `);
  db.close();
});

function launch(env: Record<string, string> = {}) {
  const child = spawn(
    process.execPath,
    [path.join(dir, "scripts/launcher.mjs"), "--no-open"],
    {
      env: {
        ...process.env,
        REEL_STUDIO_HOME: path.join(dir, ".data"),
        DATABASE_URL: "file:" + database,
        ...env,
      },
      stdio: "pipe",
    },
  );
  children.add(child);
  child.once("close", () => children.delete(child));
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  const done = once(child, "close").then(([code]) => code);
  return {
    output: () => output,
    done,
    async stop() {
      child.stdin.end("q\n");
      expect(await done, output).toBe(0);
    },
  };
}

afterEach(async () => {
  await Promise.all(
    [...children].map(async (child) => {
      const closed = once(child, "close");
      child.stdin.end("q\n");
      await closed;
    }),
  );
  rmSync(dir, { recursive: true, force: true });
});

it("uses another port, shares a single worker, and restarts without changing saved videos", async () => {
  const occupied = createServer();
  occupied.listen(0, "127.0.0.1");
  await once(occupied, "listening");
  try {
    const address = occupied.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test port");
    const env = { PORT: String(address.port) };
    const first = launch(env);
    await expect
      .poll(first.output, { timeout: 12000 })
      .toContain("Reel Studio is ready at");
    const url = first.output().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    expect(url).toBeDefined();
    expect(url).not.toBe("http://127.0.0.1:" + address.port);
    expect(first.output()).toContain("is in use");
    const second = launch(env);
    expect(await second.done, second.output()).toBe(0);
    expect(second.output()).toContain("Reopening the running Studio");
    expect(second.output()).toContain(url!);
    const workers = () =>
      readFileSync(path.join(dir, "workers.txt"), "utf8").trim().split("\n");
    expect(workers()).toHaveLength(1);
    await first.stop();
    expect(existsSync(path.join(dir, ".data/engine.json"))).toBe(false);
    expect(() => process.kill(Number(workers()[0]), 0)).toThrow();
    const restarted = launch(env);
    await expect
      .poll(restarted.output, { timeout: 12000 })
      .toContain("Reel Studio is ready at");
    await expect.poll(workers, { timeout: 5000 }).toHaveLength(2);
    await restarted.stop();
    expect(workers()).toHaveLength(2);
    const db = new DatabaseSync(database, { readOnly: true });
    try {
      expect(db.prepare("SELECT title FROM Project").all()).toEqual([
        { title: "My first video" },
      ]);
    } finally {
      db.close();
    }
  } finally {
    occupied.close();
  }
});

it("explains diagnostic failures and releases the startup lock after a web process failure", async () => {
  const check = launch({ FAIL_CHECK: "1" });
  expect(await check.done).toBe(1);
  expect(check.output()).toContain("npm run doctor -- --fix");
  const failed = launch({ FAIL_WEB: "1" });
  expect(await failed.done).toBe(1);
  expect(failed.output()).toContain("Studio stopped unexpectedly");
  expect(existsSync(path.join(dir, ".data/engine.lock"))).toBe(false);
  expect(existsSync(path.join(dir, ".data/engine.json"))).toBe(false);
});

it("never creates, migrates or installs without consent, even with automatic repair configured", async () => {
  const missing = path.join(dir, "new.db");
  const fresh = launch({
    DATABASE_URL: "file:" + missing,
    REEL_STUDIO_AUTO_INSTALL: "1",
  });
  expect(await fresh.done).toBe(1);
  expect(fresh.output()).toContain("setup -- --no-demos");
  expect(existsSync(missing)).toBe(false);
  file("prisma/migrations/second/migration.sql", "");
  const upgrade = launch();
  expect(await upgrade.done).toBe(1);
  expect(upgrade.output()).toContain("Keep the original database");
  rmSync(path.join(dir, "node_modules/tsx/package.json"));
  const install = launch({ REEL_STUDIO_AUTO_INSTALL: "1" });
  expect(await install.done).toBe(1);
  expect(install.output()).toContain("Run npm ci");
  expect(existsSync(path.join(dir, "workers.txt"))).toBe(false);
});
