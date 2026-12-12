import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { setImmediate as yieldTurn } from "node:timers/promises";
import {
  seasonActionSchema,
  seasonManifestSchema,
  type SeasonManifest,
} from "@/series/season";
import { compileSeries } from "@/series/compile";
import { redactCaseSource } from "@/series/case-files";
import { draftTimeline } from "@/series/draft";
import type { SeriesEpisode } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
import { readClientWork } from "@/library/client-work";
import {
  episodeRequestHash,
  episodeRevision,
  getSeriesEpisode,
  rejectEpisodeCredentials,
} from "./series-episodes";
import { runSeriesCompile } from "./series-compile";

type Row = {
  key: string;
  revision: string;
  depends: string[];
  status: "ready" | "blocked" | "invalid" | "done" | "failed";
  error?: string;
  duration?: number;
  output?: string;
  id?: string;
  reused?: boolean;
};
type Work = {
  row: Row;
  storyboard: Record<string, unknown>;
  requestKey: string;
  continuation?: NonNullable<SeriesEpisode["channel"]>["continuation"];
};
const pathFor = (run: string) =>
  path.join(process.cwd(), "media", "series-seasons", run);
function plan(m: SeasonManifest, active: string | null) {
  const work = new Map<string, Work>();
  for (const entry of m.episodes) {
    const depends = [
      ...new Set([...entry.after, ...(entry.sequelOf ? [entry.sequelOf] : [])]),
    ];
    let storyboard = entry.storyboard;
    const revision = episodeRevision([
      storyboard,
      depends.map((k) => [k, work.get(k)!.row.revision]),
    ]);
    const requestKey = episodeRevision([m.id, entry.key, revision]);
    const id = "ep_" + episodeRequestHash(requestKey, active).slice(0, 10);
    const row: Row = {
      key: entry.key,
      depends,
      revision,
      status: "ready",
      output: "media/series/" + id + "/episode.json",
    };
    const item: Work = { row, storyboard, requestKey };
    work.set(entry.key, item);
    const blocked = depends.filter((k) => work.get(k)!.row.status !== "ready");
    if (blocked.length) {
      row.status = "blocked";
      row.error = "Prerequisites: " + blocked.join(", ");
      continue;
    }
    try {
      if (!storyboard.pack)
        throw Error("Supply a compact versioned Series storyboard.");
      if (entry.sequelOf) {
        const prior = work.get(entry.sequelOf)!.continuation;
        const pack = storyboard.pack as Record<string, unknown>;
        if (!prior || !pack.channel || typeof pack.channel !== "object")
          throw Error("Both sides of a sequel require a channel pin.");
        if (
          "previous" in pack.channel &&
          episodeRevision(pack.channel.previous) !== episodeRevision(prior)
        )
          throw Error("Stale predecessor state.");
        storyboard = {
          ...storyboard,
          pack: { ...pack, channel: { ...pack.channel, previous: prior } },
        };
        item.storyboard = storyboard;
      }
      const { episode } = compileSeries(storyboard);
      item.continuation = episode.channel?.continuation;
      row.duration = draftTimeline(episode).total;
    } catch (e) {
      row.status = "invalid";
      row.error = (e as Error).message;
    }
  }
  return [...work.values()];
}
function openState(run: string, create = false) {
  const dir = pathFor(run),
    file = path.join(dir, "progress.sqlite");
  if (!create && !existsSync(file))
    throw new ProviderError("Unknown season run", 404);
  if (create) mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(file, { timeout: 5000 });
  if (create)
    db.exec(
      "CREATE TABLE IF NOT EXISTS season (id INTEGER PRIMARY KEY, source TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS rows (key TEXT PRIMARY KEY, report TEXT NOT NULL)",
    );
  return db;
}
function savedManifest(db: DatabaseSync) {
  const rec = db.prepare("SELECT source FROM season WHERE id=1").get();
  if (!rec)
    throw new ProviderError(
      "Season initialization is incomplete. Retry with the manifest.",
      409,
    );
  return seasonManifestSchema.parse(JSON.parse(String(rec.source)));
}
function stopped(db: DatabaseSync) {
  return (
    db.prepare("SELECT cancelled FROM season WHERE id=1").get()?.cancelled === 1
  );
}
function load(db: DatabaseSync) {
  return new Map(
    db
      .prepare("SELECT key,report FROM rows")
      .all()
      .map((r) => [String(r.key), JSON.parse(String(r.report)) as Row]),
  );
}
const report = (
  run: string,
  m: SeasonManifest,
  rows: Row[],
  cancelled: boolean,
) => ({
  run,
  season: m.id,
  cancelled,
  progress: {
    total: rows.length,
    done: rows.filter((r) => r.status === "done").length,
    ready: rows.filter((r) => r.status === "ready").length,
  },
  duration: rows.reduce((n, r) => n + (r.duration ?? 0), 0),
  rows,
});
type Limits = { maxBatchSize: number; maxDurationSeconds: number };
export async function runSeriesSeason(
  raw: unknown,
  signal?: AbortSignal,
  limits?: Limits,
) {
  const action = seasonActionSchema.parse(raw);
  const active = readClientWork().active;
  let m: SeasonManifest;
  let run: string;
  if ("manifest" in action) {
    rejectEpisodeCredentials(action.manifest);
    m = {
      ...action.manifest,
      episodes: action.manifest.episodes.map((e) => ({
        ...e,
        storyboard: redactCaseSource(e.storyboard),
      })),
    };
    run = episodeRevision(active ? [active, m] : m);
  } else {
    run = action.run;
    const db = openState(run);
    try {
      m = savedManifest(db);
      if (episodeRevision(active ? [active, m] : m) !== run)
        throw new ProviderError(
          "Switch to the original campaign to reopen this season.",
          409,
        );
    } finally {
      db.close();
    }
  }
  if (limits && m.episodes.length > limits.maxBatchSize)
    throw new ProviderError("Season exceeds token batch allowance.", 403);
  const planned = plan(m, active),
    rows = planned.map((p) => p.row);
  if (limits && rows.some((r) => (r.duration ?? 0) > limits.maxDurationSeconds))
    throw new ProviderError("Episode exceeds token duration allowance.", 403);
  if (action.action === "check")
    return {
      ...report(run, m, rows, false),
      overBudget:
        rows.reduce((n, r) => n + (r.duration ?? 0), 0) > m.maxSeconds,
    };
  if (rows.reduce((n, r) => n + (r.duration ?? 0), 0) > m.maxSeconds)
    throw new ProviderError("Season exceeds its duration budget.", 400);
  const db = openState(run, action.action === "run");
  try {
    if (action.action === "run")
      db.prepare("INSERT OR IGNORE INTO season(id,source) VALUES(1,?)").run(
        JSON.stringify(m),
      );
    if (action.action === "cancel")
      db.exec("UPDATE season SET cancelled=1 WHERE id=1");
    const saved = load(db);
    const current = () => rows.map((r) => saved.get(r.key) ?? r);
    if (action.action === "status" || action.action === "cancel")
      return { ...report(run, m, current(), stopped(db)), manifest: m };
    const only = action.action === "resume" ? action.only : undefined;
    if (only?.some((k) => !rows.some((r) => r.key === k)))
      throw new ProviderError("Unknown retry entry.", 400);
    // A separate SQLite lock releases on process exit. Progress stays readable by other clients.
    const lock = new DatabaseSync(path.join(pathFor(run), "worker.sqlite"), {
      timeout: 0,
    });
    try {
      try {
        lock.exec("BEGIN IMMEDIATE");
      } catch {
        throw new ProviderError(
          "Season already running. Poll its run ID.",
          409,
        );
      }
      db.exec("UPDATE season SET cancelled=0 WHERE id=1");
      const write = (r: Row) => {
        db.prepare("INSERT OR REPLACE INTO rows(key,report) VALUES(?,?)").run(
          r.key,
          JSON.stringify(r),
        );
        saved.set(r.key, r);
      };
      const pending = planned.filter(
        (p) => p.row.status === "ready" && (!only || only.includes(p.row.key)),
      );
      const cancelled = () => !!signal?.aborted || stopped(db);
      while (pending.length && !cancelled()) {
        const eligible = pending
          .filter((p) =>
            p.row.depends.every(
              (k) =>
                saved.get(k)?.status === "done" &&
                !pending.some((a) => a.row.key === k),
            ),
          )
          .slice(0, m.concurrency);
        if (!eligible.length) break;
        await Promise.all(
          eligible.map(async (item) => {
            const { row, requestKey, storyboard } = item;
            pending.splice(pending.indexOf(item), 1);
            try {
              if (readClientWork().active !== active)
                throw new ProviderError(
                  "The active campaign changed. Switch back before resuming.",
                  409,
                );
              const id =
                "ep_" + episodeRequestHash(requestKey, active).slice(0, 10);
              const existing = existsSync(
                path.join(process.cwd(), row.output!),
              );
              if (existing) {
                const preview = await runSeriesCompile(
                  { storyboard, dryRun: true },
                  signal,
                );
                if (
                  episodeRevision(preview.episode) !==
                  episodeRevision((await getSeriesEpisode(id)).json)
                )
                  throw Error(
                    "Saved output was edited. Preserve it and revise the manifest to make a new cut.",
                  );
              } else {
                const result = await runSeriesCompile(
                  { storyboard, requestKey },
                  signal,
                );
                if (!("id" in result) || result.id !== id)
                  throw Error("Unexpected saved episode identity.");
              }
              write({ ...row, status: "done", id, reused: existing });
            } catch (e) {
              if (!cancelled())
                write({
                  ...row,
                  status: "failed",
                  error: (e as Error).message,
                });
            }
          }),
        );
        await yieldTurn();
      }
      for (const { row } of pending) {
        const failed = row.depends.filter(
          (k) => saved.get(k)?.status !== "done",
        );
        if (failed.length && !cancelled())
          write({
            ...row,
            status: "blocked",
            error: "Waiting for " + failed.join(", "),
          });
      }
      if (signal?.aborted) db.exec("UPDATE season SET cancelled=1 WHERE id=1");
      return report(run, m, current(), cancelled());
    } finally {
      lock.close();
    }
  } finally {
    db.close();
  }
}
