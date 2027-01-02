// @vitest-environment node
import { execFile, fork } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import {
  supervise,
  nextServerFlags,
  productionWorkerCommand,
} from "../../scripts/supervise.mjs";

function assertChildrenStopped(events: string) {
  const pids = [...events.matchAll(/(?:web|worker):(\d+):start/g)].map(
    (match) => Number(match[1]),
  );
  expect(pids.length).toBeGreaterThanOrEqual(2);
  for (const pid of pids) expect(() => process.kill(pid, 0)).toThrow();
}

describe("server listener", () => {
  it("defaults to loopback and preserves port flags", () => {
    expect(nextServerFlags(["--port", "3123"], { NODE_ENV: "test" })).toEqual([
      "--hostname",
      "127.0.0.1",
      "--port",
      "3123",
    ]);
  });
  it.each([["-H", "0.0.0.0"], ["--hostname", "::1"], ["--hostname=0.0.0.0"]])(
    "preserves explicit hostname %s",
    (...flags) => {
      expect(nextServerFlags(flags, { NODE_ENV: "test" })).toEqual(flags);
    },
  );
  it("supports an explicit container listener", () => {
    expect(
      nextServerFlags([], { NODE_ENV: "test", REEL_BIND_HOST: "0.0.0.0" }),
    ).toEqual(["--hostname", "0.0.0.0"]);
  });
});

describe("process supervision", () => {
  it.skipIf(process.platform !== "darwin")(
    "exits cleanly after a local Series take when Next calls process.exit",
    async ({ skip }) => {
      const { getVoiceModelStatus } = await import("./voice-model");
      if (!(await getVoiceModelStatus()).cached)
        return skip("Requires an installed local Kokoro model");
      const dir = await mkdtemp(path.join(tmpdir(), "reel-voice-exit-"));
      try {
        await promisify(execFile)(
          process.execPath,
          [
            "--import",
            "tsx",
            "--eval",
            `const { seriesSynth } = require("./src/library/series-voice.ts");
             seriesSynth("af_heart", 1)
               .then(synth => synth("A short test."))
               .then(samples => process.exit(samples.length ? 0 : 1));`,
          ],
          {
            env: {
              ...process.env,
              REEL_SUPERVISED_WORKER: "1",
              REEL_SERIES_LOCAL_TAKE_DIR: dir,
            },
            timeout: 15_000,
          },
        );
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  );

  it("stops a worker whose supervisor disconnected during startup", async () => {
    const command = productionWorkerCommand();
    const child = fork(command.at(-1)!, [], {
      execArgv: command.slice(1, -1),
      // An unsafe fetch port keeps this probe out of the real job queue.
      env: { ...process.env, REEL_WORKER_BASE_URL: "http://127.0.0.1:1" },
      timeout: process.platform === "win32" ? 50_000 : 15_000,
      killSignal: "SIGKILL",
    });
    const exited = once(child, "exit");
    child.disconnect();
    expect(await exited).toEqual([0, null]);
  });

  it.skipIf(process.platform === "win32")(
    "asks the detached web server to stop when the supervisor disappears",
    async () => {
      const dir = await mkdtemp(path.join(tmpdir(), "reel-web-"));
      const file = path.join(dir, "events");
      const child = fork(
        "scripts/fixtures/supervisor-child.mjs",
        ["web", file],
        {
          execArgv: ["--import", "./scripts/supervised-web.mjs"],
          detached: true,
          timeout: 10_000,
          killSignal: "SIGKILL",
        },
      );
      const exited = once(child, "exit");
      try {
        await expect
          .poll(() => readFile(file, "utf8"), { timeout: 5000 })
          .toContain(":start");
        child.disconnect();
        expect(await exited).toEqual([0, null]);
        expect(await readFile(file, "utf8")).toContain(":stop");
      } finally {
        if (child.exitCode === null && child.signalCode === null)
          child.kill("SIGKILL");
        await exited;
        await rm(dir, { recursive: true, force: true });
      }
    },
  );

  it("reloads imported TypeScript renderer changes in development", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "reel-worker-watch-"));
    const file = path.join(dir, "events");
    const renderer = path.join(dir, "renderer.ts");
    const entry = path.join(dir, "worker.ts");
    await writeFile(renderer, 'export const paint = "before";');
    await writeFile(
      entry,
      `import { appendFileSync } from 'node:fs';
       import { paint } from './renderer.ts';
       appendFileSync(${JSON.stringify(file)}, paint + '\\n');
       setInterval(() => {}, 1000);`,
    );
    const runner = supervise({
      web: [
        process.execPath,
        "scripts/fixtures/supervisor-child.mjs",
        "web",
        file,
      ],
      worker: [...productionWorkerCommand().slice(0, -1), entry],
      watch: [dir],
      graceMs: 1000,
    });
    try {
      await expect
        .poll(() => readFile(file, "utf8"), { timeout: 10000 })
        .toContain("before");
      await writeFile(renderer, 'export const paint = "after";');
      await expect
        .poll(() => readFile(file, "utf8"), { timeout: 10000 })
        .toContain("after");
      expect(productionWorkerCommand()).not.toContain("--watch");
    } finally {
      runner.stop();
      await runner.done;
      await rm(dir, { recursive: true, force: true });
    }
  });
  it.each(["dev", "start", "docker"])(
    "stops both %s children on shutdown",
    async () => {
      const dir = await mkdtemp(path.join(tmpdir(), "reel-supervisor-"));
      const file = path.join(dir, "events");
      const command = (role: string) => [
        process.execPath,
        "scripts/fixtures/supervisor-child.mjs",
        role,
        file,
      ];
      const runner = supervise({
        web: command("web"),
        worker: command("worker"),
        graceMs: 1000,
      });
      try {
        await expect
          .poll(
            async () => (await readFile(file, "utf8")).split(":start").length,
          )
          .toBe(3);
        runner.stop();
        expect(await runner.done).toBe(0);
        const events = await readFile(file, "utf8");
        assertChildrenStopped(events);
        // Windows taskkill /T /F cannot deliver a POSIX SIGTERM callback.
        if (process.platform !== "win32")
          expect(events.match(/:stop/g)).toHaveLength(2);
      } finally {
        runner.stop();
        await runner.done;
        await rm(dir, { recursive: true, force: true });
      }
    },
  );
  it("bounds repeated worker crashes and stops the web process", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "reel-supervisor-"));
    const file = path.join(dir, "events");
    const command = (role: string) => [
      process.execPath,
      "scripts/fixtures/supervisor-child.mjs",
      role,
      file,
    ];
    const runner = supervise({
      web: command("web"),
      worker: [...command("worker"), "crash"],
      restartMs: 10,
      graceMs: 1000,
      maxRestarts: 2,
    });
    try {
      expect(await runner.done).toBe(7);
      const events = await readFile(file, "utf8");
      expect(events.match(/worker:.*:start/g)).toHaveLength(3);
      assertChildrenStopped(events);
      if (process.platform !== "win32") expect(events).toMatch(/web:.*:stop/);
    } finally {
      runner.stop();
      await runner.done;
      await rm(dir, { recursive: true, force: true });
    }
  });
});

it("resets the worker crash budget after stable uptime", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-supervisor-stable-"));
  const file = path.join(dir, "events");
  const command = (role: string) => [
    process.execPath,
    "scripts/fixtures/supervisor-child.mjs",
    role,
    file,
  ];
  const runner = supervise({
    web: command("web"),
    worker: [...command("worker"), "recover-crash"],
    restartMs: 10,
    graceMs: 1000,
    maxRestarts: 1,
    stableMs: 1000,
  });
  try {
    expect(await runner.done).toBe(7);
    expect(
      (await readFile(file, "utf8")).match(/worker:.*:start/g),
    ).toHaveLength(3);
  } finally {
    runner.stop();
    await runner.done;
    await rm(dir, { recursive: true, force: true });
  }
});

it("reloads the dev worker only for a real change, and never mid-job", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-supervisor-busy-"));
  const file = path.join(dir, "events");
  const source = path.join(dir, "renderer.ts");
  const release = path.join(dir, "release");
  const entry = path.join(dir, "worker.mjs");
  await writeFile(source, 'export const paint = "before";');
  // a worker that says it is busy until the release file appears
  await writeFile(
    entry,
    `import { appendFileSync, existsSync } from 'node:fs';
     appendFileSync(${JSON.stringify(file)}, 'worker:' + process.pid + ':start\\n');
     process.send({ busy: true });
     const t = setInterval(() => {
       if (existsSync(${JSON.stringify(release)})) { process.send({ busy: false }); clearInterval(t); }
     }, 50);
     setInterval(() => {}, 1000);`,
  );
  const runner = supervise({
    web: [
      process.execPath,
      "scripts/fixtures/supervisor-child.mjs",
      "web",
      file,
    ],
    worker: [process.execPath, entry],
    watch: [dir],
    graceMs: 1000,
  });
  const starts = async () =>
    ((await readFile(file, "utf8")).match(/worker:.*:start/g) ?? []).length;
  try {
    await expect.poll(starts, { timeout: 10000 }).toBe(1);
    // saving the same contents is not a change
    await writeFile(source, 'export const paint = "before";');
    // a real change while the worker is busy waits for the job
    await writeFile(source, 'export const paint = "after";');
    await new Promise((r) => setTimeout(r, 1500));
    expect(await starts()).toBe(1);
    await writeFile(release, "");
    await expect.poll(starts, { timeout: 10000 }).toBe(2);
  } finally {
    runner.stop();
    await runner.done;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("leftover Studio after an unclean exit", () => {
  it.skipIf(process.platform === "win32")(
    "stops recorded children whose supervisor is gone, and nothing else",
    async () => {
      const { spawn } = await import("node:child_process");
      const { stopLeftoverStudio } =
        await import("../../scripts/supervise.mjs");
      const dir = await mkdtemp(path.join(tmpdir(), "reel-leftover-"));
      const script = path.join(dir, "production-worker.ts");
      const other = path.join(dir, "unrelated.mjs");
      await writeFile(script, "setInterval(() => {}, 1000);\n");
      await writeFile(other, "setInterval(() => {}, 1000);\n");
      const leftover = spawn(process.execPath, [script], {
        detached: true,
        stdio: "ignore",
      });
      const bystander = spawn(process.execPath, [other], {
        detached: true,
        stdio: "ignore",
      });
      try {
        const gone = spawn(process.execPath, ["-e", ""]);
        await once(gone, "exit");
        await writeFile(
          path.join(dir, "engine.json"),
          JSON.stringify({
            port: 3000,
            pid: gone.pid,
            children: [leftover.pid, bystander.pid],
          }),
        );
        expect(await stopLeftoverStudio(dir, 2000)).toBe(1);
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(() => process.kill(leftover.pid!, 0)).toThrow();
        expect(() => process.kill(bystander.pid!, 0)).not.toThrow();
        await expect(
          readFile(path.join(dir, "engine.json"), "utf8"),
        ).rejects.toThrow();
      } finally {
        for (const child of [leftover, bystander])
          try {
            process.kill(-child.pid!, "SIGKILL");
          } catch {
            // stopped
          }
        await rm(dir, { recursive: true, force: true });
      }
    },
  );

  it("leaves a running supervisor alone", async () => {
    const { stopLeftoverStudio } = await import("../../scripts/supervise.mjs");
    const dir = await mkdtemp(path.join(tmpdir(), "reel-leftover-"));
    try {
      await writeFile(
        path.join(dir, "engine.json"),
        JSON.stringify({ port: 3000, pid: process.pid, children: [] }),
      );
      expect(await stopLeftoverStudio(dir)).toBe(0);
      expect(await readFile(path.join(dir, "engine.json"), "utf8")).toContain(
        String(process.pid),
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
