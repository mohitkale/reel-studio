import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { z } from "zod";
import { engineHome } from "@/server/local-engine";
import { ProviderError } from "@/providers/voice/types";
import {
  clientWorkSchema,
  emptyClientWork,
  type ClientWork,
} from "@/lib/client-work";

/**
 * Optional local index for SQLite projects and filesystem episodes. An older
 * installation with no index is a solo library. Opening it changes no files.
 */
export function localRecord<T>(
  key: string,
  schema: z.ZodType<T>,
  initial: T,
  change?: (current: T) => T,
): T {
  const home = engineHome();
  const file = path.join(home, "client-work.sqlite");
  if (!change && !existsSync(file)) return initial;
  if (change) mkdirSync(home, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file, { timeout: 5000, readOnly: !change });
  try {
    if (change)
      db.exec(
        "BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, value TEXT NOT NULL)",
      );
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'records'",
        )
        .get()
    )
      return initial;
    const row = db.prepare("SELECT value FROM records WHERE id = ?").get(key);
    const current = row ? schema.parse(JSON.parse(String(row.value))) : initial;
    if (!change) return current;
    const next = schema.parse(change(current));
    db.prepare("INSERT OR REPLACE INTO records (id, value) VALUES (?, ?)").run(
      key,
      JSON.stringify(next),
    );
    db.exec("COMMIT");
    return next;
  } finally {
    db.close();
  }
}

export function readClientWork() {
  return localRecord("campaigns", clientWorkSchema, emptyClientWork);
}

export function updateClientWork(change: (work: ClientWork) => ClientWork) {
  return localRecord(
    "campaigns",
    clientWorkSchema,
    emptyClientWork,
    (current) => {
      const next = change(current);
      if (next.revision !== current.revision)
        throw new ProviderError(
          "Client assignments changed. Refresh before saving.",
          409,
        );
      return { ...next, revision: current.revision + 1 };
    },
  );
}

export function linkCreated(campaign: string | null, key: string) {
  if (!campaign) return;
  updateClientWork((work) => {
    if (!work.campaigns.some((c) => c.id === campaign)) return work;
    if (key.startsWith("asset:")) {
      const id = key.slice(6);
      return {
        ...work,
        campaigns: work.campaigns.map((c) =>
          c.id === campaign
            ? { ...c, assetIds: [...new Set([...c.assetIds, id])] }
            : c,
        ),
      };
    }
    return { ...work, links: { ...work.links, [key]: campaign } };
  });
}
