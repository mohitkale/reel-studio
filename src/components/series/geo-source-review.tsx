"use client";

import { useMemo, useState } from "react";
import { MapPinned, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { atlasMapSchema } from "@/series/atlas";
import { sceneEvidenceSchema, seriesEvidenceSchema } from "@/series/evidence";
import { geoReview } from "@/series/geo-review";
import { historySchema } from "@/series/history";

type Json = Record<string, unknown>;
const object = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const emptyEvidence: Json = { version: 1, sources: [], claims: [] };

function read(root: unknown, keys: string[]) {
  return keys.reduce<unknown>(
    (item, key) =>
      Array.isArray(item)
        ? item[Number(key)]
        : object(item)
          ? item[key]
          : undefined,
    root,
  );
}

// Paths come from geoReview. Copy only the edited branch so undo keeps
// sharing the other scenes, audio and potentially large data tables.
function patch(
  root: unknown,
  [key, ...rest]: string[],
  value: unknown,
): unknown {
  if (key === undefined) return value;
  if (Array.isArray(root))
    return root.map((item, i) =>
      String(i) === key ? patch(item, rest, value) : item,
    );
  if (!object(root))
    throw new Error("Open the parent field to repair its structure first.");
  return { ...root, [key]: patch(root[key], rest, value) };
}

// A saved storyboard can be recompiled later. Match by stable scene key,
// since a creator can reorder or lock expanded scenes independently.
function sourcePath(source: Json, keys: string[], slug: unknown) {
  const board = source.version === 1 && object(source.pack);
  if (keys[0] === "evidence") return board ? ["pack", ...keys] : keys;
  if (!Array.isArray(source.scenes) || !slug) return;
  const index = source.scenes.findIndex(
    (s, i) =>
      (read(s, ["staging", "key"]) ??
        s?.slug ??
        "s" + String(i + 1).padStart(2, "0")) === slug,
  );
  if (index < 0) return;
  const base = ["scenes", String(index)];
  if (!board) return [...base, ...keys.slice(2)];
  base.push("staging");
  const direct =
    keys.slice(2, 6).join("/") === "compose/elements/0/map" &&
    object(read(source, [...base, "map"]));
  return [...base, ...keys.slice(direct ? 5 : 2)];
}

function repair(draft: Json, keys: string[], value: unknown) {
  const next = patch(draft, keys, value) as Json;
  const [schema, length] =
    keys[0] === "evidence"
      ? ([seriesEvidenceSchema, 1] as const)
      : keys[2] === "evidence"
        ? ([sceneEvidenceSchema, 3] as const)
        : ([
            keys[5] === "history" ? historySchema : atlasMapSchema,
            6,
          ] as const);
  const base = keys.slice(0, length);
  const checked = schema.safeParse(read(next, base));
  if (!checked.success) {
    const error = checked.error.issues[0];
    throw new Error(
      "/" + [...base, ...error.path].join("/") + " · " + error.message,
    );
  }
  const source = read(draft, ["authoring", "source"]);
  if (!object(source) || !Array.isArray(source.scenes)) return next;
  const target = sourcePath(
    source,
    keys,
    read(draft, ["scenes", keys[1], "slug"]),
  );
  if (!target) return next;
  const parent = read(source, target.slice(0, -1));
  if (!object(parent) && !Array.isArray(parent)) return next;
  return patch(next, ["authoring", "source", ...target], value);
}

export function GeoSourceReview({
  draft,
  setDraft,
}: {
  draft: Json;
  setDraft: (next: unknown) => void;
}) {
  const rows = useMemo(() => geoReview(draft), [draft]);
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState("");
  if (!rows.length) return null;
  const evidence = object(draft.evidence) ? draft.evidence : emptyEvidence;
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    if (!groups.has(row.scene)) groups.set(row.scene, []);
    groups.get(row.scene)!.push(row);
  }
  function apply(keys: string[], value: unknown) {
    try {
      setDraft(repair(draft, keys, value));
      setEditing(undefined);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review your changes.");
    }
  }
  function field(path: string, id: string) {
    const full = path === "/evidence";
    if (editing !== id)
      return (
        <button
          type="button"
          aria-label={full ? "Edit frozen evidence" : "Edit " + path}
          className="text-primary inline-flex max-w-full min-w-0 items-center gap-1.5 py-1 text-left text-xs underline-offset-4 hover:underline"
          onClick={() => {
            setEditing(id);
            setError("");
          }}
        >
          <Pencil aria-hidden className="size-3 shrink-0" />
          {full ? (
            "Edit frozen evidence"
          ) : (
            <code className="break-all">{path}</code>
          )}
        </button>
      );
    const keys = path.slice(1).split("/");
    const original = full ? evidence : read(draft, keys);
    const plain =
      typeof original === "string" ||
      (original === undefined && !path.endsWith("/evidence"));
    return (
      <form
        className="w-full min-w-0 space-y-2 py-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = String(
            new FormData(event.currentTarget).get("value"),
          ).trim();
          if (!text) return setError("Enter a value.");
          try {
            apply(keys, plain ? text : JSON.parse(text));
          } catch {
            setError("Check the JSON syntax before applying.");
          }
        }}
      >
        <label className="block space-y-2 text-xs font-medium break-all">
          {full ? "Frozen evidence JSON" : path + (plain ? "" : " · JSON")}
          <Textarea
            name="value"
            autoFocus
            spellCheck={false}
            rows={plain ? 2 : 12}
            className="font-mono text-xs"
            defaultValue={
              plain
                ? String(original ?? "")
                : JSON.stringify(original ?? { kind: "illustration" }, null, 2)
            }
          />
        </label>
        {error && (
          <p role="alert" className="text-destructive text-xs">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="sm">
            Apply changes
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setEditing(undefined)}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }
  const blockers = rows.filter((r) => r.level === "blocker").length;
  const warnings = rows.filter((r) => r.level === "warning").length;
  return (
    <details className="bg-card min-w-0 rounded-xl border text-sm">
      <summary className="cursor-pointer rounded-xl px-4 py-3 font-medium">
        <MapPinned aria-hidden className="text-primary mx-2 inline size-4" />
        Geo sources
        <span
          className="text-muted-foreground ml-2 text-xs font-normal"
          aria-live="polite"
        >
          {blockers} blocker{blockers === 1 ? "" : "s"} · {warnings} warning
          {warnings === 1 ? "" : "s"}
        </span>
      </summary>
      <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
        <p className="text-muted-foreground w-full text-xs">
          Check dates, rights and claims against the originals. Reference checks
          cannot verify the facts.
        </p>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={evidence.strict === true}
            disabled={!!editing}
            onChange={(e) =>
              apply(["evidence"], { ...evidence, strict: e.target.checked })
            }
          />
          Strict review
        </label>
        {field("/evidence", "evidence")}
        {error && !editing && (
          <p className="text-destructive w-full text-xs" role="alert">
            {error}
          </p>
        )}
      </div>
      {[...groups].map(([scene, items]) => (
        <section key={scene} className="space-y-2 border-t p-4">
          <h3 className="font-semibold break-all">{scene}</h3>
          <ul className="border-primary/25 space-y-3 border-l-2 pl-3">
            {items.map(({ level, description, path }, i) => (
              <li key={i} className="min-w-0">
                <div className="flex items-start gap-2">
                  {level !== "note" && (
                    <Badge
                      variant={level === "blocker" ? "destructive" : "warning"}
                    >
                      {level === "blocker" ? "Blocker" : "Warning"}
                    </Badge>
                  )}
                  <span className="wrap-anywhere">{description}</span>
                </div>
                {field(path, scene + ":" + i + path)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  );
}
