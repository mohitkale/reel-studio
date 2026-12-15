"use client";
import * as React from "react";
import type { managePacks } from "@/library/community-catalog";
import { Remix } from "./remix";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import starter from "../../../examples/series/growth/daybreak.json";
import { growth, show } from "./remix";
export function Community() {
  const [text, set] = React.useState(show(starter)),
    [message, tell] = React.useState(""),
    [busy, wait] = React.useState(false);
  async function run(fn: () => Promise<void>) {
    wait(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  const [data, update] =
      React.useState<Awaited<ReturnType<typeof managePacks>>>(),
    [pending, stage] = React.useState<object>(),
    [from, choose] = React.useState("");
  function check(operation: string, target?: unknown) {
    void run(async () => {
      const request = {
        action: "catalog",
        operation,
        target,
        ...(["install", "update"].includes(operation)
          ? { file: JSON.parse(text) }
          : {}),
      };
      const result =
        await growth<Awaited<ReturnType<typeof managePacks>>>(request);
      update(result);
      stage(
        "accept" in result && result.accept
          ? { ...request, accept: result.accept }
          : undefined,
      );
      tell(show(result));
    });
  }
  const [selected, select] = React.useState("garden,tray,dial,moment,puzzled"),
    [approval, approve] = React.useState("");
  function author(save: boolean) {
    void run(async () => {
      const result = await growth<{
        file: unknown;
        digest: string;
        exported: boolean;
        name?: string;
      }>({
        action: "author",
        draft: JSON.parse(text).packs[0],
        selected: selected.split(",").map((s) => s.trim()),
        accept: save ? approval : undefined,
      });
      tell(show(result));
      approve(result.digest);
      if (result.exported && result.name) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([show(result.file)], { type: "application/json" }),
        );
        a.download = result.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    });
  }
  return (
    <details className="min-w-0 rounded-xl border p-4">
      <summary>Community packs</summary>
      <fieldset className="grid min-w-0 gap-3 pt-3 text-sm" disabled={busy}>
        <p>
          Paste a data-only package or try Daybreak. Check its credits and
          requirements first.
        </p>
        <Textarea
          aria-label="Pack JSON"
          rows={9}
          value={text}
          onChange={(e) => {
            stage(undefined);
            set(e.target.value);
            approve("");
          }}
        />
        <Button
          variant="outline"
          onClick={() =>
            void run(async () =>
              tell(
                show(
                  await growth({
                    action: "inspectPack",
                    file: JSON.parse(text),
                  }),
                ),
              ),
            )
          }
        >
          Inspect without installing
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => check("list")}>
            Installed packs
          </Button>
          <Button variant="outline" onClick={() => check("install")}>
            Preview install
          </Button>
          <Button variant="outline" onClick={() => check("update")}>
            Preview update
          </Button>
        </div>
        <details>
          <summary>Author a pack from the first manifest</summary>
          <p>
            Use original work. Mark only licensed entries share true. Include
            dependency credits and review the preview before exporting.
          </p>
          <label>
            Selected entry IDs
            <Textarea
              value={selected}
              onChange={(e) => {
                select(e.target.value);
                approve("");
              }}
            />
          </label>
          <Button variant="outline" onClick={() => author(false)}>
            Review package and credits
          </Button>
          {approval && (
            <Button onClick={() => author(true)}>Export local JSON</Button>
          )}
        </details>
        {pending && (
          <Button
            onClick={() =>
              void run(async () => {
                const result =
                  await growth<Awaited<ReturnType<typeof managePacks>>>(
                    pending,
                  );
                update(result);
                stage(undefined);
                tell(show(result));
                choose("");
              })
            }
          >
            Apply reviewed catalog change
          </Button>
        )}
        {data?.installed.map(
          ({ id, version, sha256, attribution, entries }) => (
            <div
              className="grid min-w-0 gap-2 rounded-md border p-3"
              key={sha256}
            >
              <strong>
                {id} · {version}
              </strong>
              <p>{attribution}</p>
              {entries.map((e) =>
                e.kind === "starter" ? (
                  <Button
                    key={e.id}
                    variant="outline"
                    onClick={() => choose(e.from)}
                  >
                    Remix {e.id}
                  </Button>
                ) : (
                  <details key={e.id}>
                    <summary>
                      {e.kind} · {e.id}
                    </summary>
                    <pre className="break-all whitespace-pre-wrap">
                      {show(e)}
                    </pre>
                  </details>
                ),
              )}
              <Button
                variant="outline"
                onClick={() => check("remove", { id, version, sha256 })}
              >
                Review removal
              </Button>
            </div>
          ),
        )}
        {from && <Remix from={from} key={from} />}
        {message && (
          <pre
            role="status"
            className="max-h-80 overflow-auto break-all whitespace-pre-wrap"
          >
            {message}
          </pre>
        )}
      </fieldset>
    </details>
  );
}
