"use client";
import * as React from "react";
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
          onChange={(e) => set(e.target.value)}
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
