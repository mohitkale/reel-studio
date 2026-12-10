// Run with an installed, clean checkout of the v2.0.0 tag as the sole argument.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cp,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { inspectAndBackup } from "./migrate-database.mjs";

const file = fileURLToPath(import.meta.url);
const fixtures = ["stickman-two-demo", "quiz-demo"];
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function checkProjects(phase, data, index) {
  const code = process.cwd();
  const {
    createSeriesEpisode,
    getSeriesEpisode,
    updateSeriesEpisode,
    addSeriesMedia,
  } = createRequire(path.join(code, "package.json"))(
    "./src/library/series-episodes.ts",
  );
  process.chdir(data);
  const entries =
    phase === "seed" ? [] : JSON.parse(await readFile(index, "utf8"));
  const db = new DatabaseSync(path.join(data, "studio.db"));
  try {
    if (phase === "seed")
      db.prepare(
        "INSERT INTO Project (id,name,updatedAt) VALUES (?,?,CURRENT_TIMESTAMP)",
      ).run("upgrade", "V2 saved project");
    assert.equal(
      db.prepare("SELECT name FROM Project WHERE id='upgrade'").get().name,
      "V2 saved project",
    );
    assert.equal(
      db.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    for (const name of fixtures) {
      const episode = JSON.parse(
        await readFile(
          path.join(code, "examples/series", name + ".json"),
          "utf8",
        ),
      );
      if (phase === "seed") {
        const saved = await createSeriesEpisode({ episode, name });
        assert.ok(saved.ok, JSON.stringify(saved.issues));
        const bytes = await readFile(
          path.join(code, "examples/series/media/logo.png"),
        );
        const asset = await addSeriesMedia(saved.id, {
          name: "original.png",
          bytes,
        });
        entries.push({
          name,
          id: saved.id,
          media: asset.src,
          sha256: digest(bytes),
          episode,
        });
      } else {
        const entry = entries.find((e) => e.name === name);
        const saved = await getSeriesEpisode(entry.id);
        assert.ok(saved.ok, JSON.stringify(saved.issues));
        assert.equal(saved.name, name);
        assert.deepEqual(saved.json, entry.episode);
        const original = path.join(data, "media/series", saved.id, entry.media);
        assert.equal(digest(await readFile(original)), entry.sha256);
        if (phase === "upgrade") {
          assert.equal(
            (await updateSeriesEpisode(saved.id, { name: name + " edited" }))
              .name,
            name + " edited",
          );
        }
      }
    }
    if (phase === "seed") await writeFile(index, JSON.stringify(entries));
    if (phase === "upgrade")
      db.prepare("UPDATE Project SET name=? WHERE id='upgrade'").run("V3 edit");
  } finally {
    db.close();
  }
}

async function rehearse(v2) {
  const current = path.dirname(path.dirname(file));
  const git = (...args) =>
    execFileSync("git", args, { cwd: v2, encoding: "utf8" }).trim();
  assert.equal(git("rev-parse", "HEAD"), git("rev-parse", "v2.0.0^{commit}"));
  assert.equal(git("status", "--porcelain", "--untracked-files=no"), "");
  const temp = await mkdtemp(path.join(os.tmpdir(), "reel-v2-recovery-"));
  const active = path.join(temp, "active"),
    restored = path.join(temp, "restored"),
    backup = path.join(temp, "backup");
  const run = (cwd, data, args) =>
    execFileSync(process.execPath, args, {
      cwd,
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: "file:" + path.join(data, "studio.db"),
        REEL_STUDIO_HOME: path.join(data, "home"),
        TSX_TSCONFIG_PATH: path.join(cwd, "tsconfig.json"),
      },
    });
  const projects = (cwd, data, phase) =>
    run(cwd, data, [
      "--import",
      "tsx",
      file,
      "--fixture",
      phase,
      data,
      path.join(temp, "source.json"),
    ]);
  try {
    for (const dir of [active, restored, backup]) await mkdir(dir);
    run(v2, active, ["scripts/migrate-database.mjs"]);
    projects(v2, active, "seed");
    const snapshot = inspectAndBackup(path.join(active, "studio.db")).backup;
    assert.ok(snapshot);
    await copyFile(snapshot, path.join(backup, "studio.db"));
    await cp(path.join(active, "media"), path.join(backup, "media"), {
      recursive: true,
    });
    run(current, active, ["scripts/migrate-database.mjs"]);
    projects(current, active, "upgrade");
    await cp(backup, restored, { recursive: true });
    projects(v2, restored, "restore");
    const totals = await readdir(path.join(restored, "media/series"));
    assert.equal(totals.length, fixtures.length);
    console.log(
      "Restored v2 database and both Series projects with identical JSON and media checksums:",
      fixtures.join(", "),
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (process.argv[2] === "--fixture") {
  await checkProjects(...process.argv.slice(3));
} else {
  if (!process.argv[2])
    throw Error("Supply the path to an installed v2.0.0 checkout.");
  await rehearse(path.resolve(process.argv[2]));
}
