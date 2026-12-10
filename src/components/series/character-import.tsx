"use client";
import * as React from "react";
import { RigEditor } from "./rig-editor";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiPost } from "@/lib/api-client";
import type { importCharacter } from "@/library/series-character";
import starter from "../../../examples/series/characters/moss.json";

export function CharacterImport({
  input,
  onEdit,
}: {
  input: string;
  onEdit: (s: string) => void;
}) {
  const [source, setSource] = React.useState(JSON.stringify(starter, null, 2)),
    [result, setResult] =
      React.useState<Awaited<ReturnType<typeof importCharacter>>>(),
    [error, setError] = React.useState(""),
    [busy, setBusy] = React.useState(false);
  async function inspect() {
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const value = JSON.parse(source);
      setResult(
        await apiPost("/api/series-episodes/start", {
          character: value.layers
            ? { action: "inspect", bundle: value }
            : { action: "import", source: value },
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function load(file: File) {
    setResult(undefined);
    setError("");
    try {
      if (file.size > 130000)
        throw new Error("Select a PNG under 128 KB or an SVG under 64 KB.");
      const json = JSON.parse(source);
      if (file.name.toLowerCase().endsWith(".svg"))
        json.source = { format: "svg", content: await file.text() };
      else {
        const bytes = new Uint8Array(await file.arrayBuffer());
        json.source = {
          format: "png",
          content: btoa(
            Array.from(bytes, (b) => String.fromCharCode(b)).join(""),
          ),
        };
      }
      setSource(JSON.stringify(json, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  function attach() {
    try {
      const board = JSON.parse(input);
      if (!board.pack || !result)
        throw new Error("Open a compact storyboard with a pack first.");
      const previous = board.pack.characters ?? [];
      if (!previous.some((a: { id: string }) => a.id === result.bundle.id))
        board.pack.characters = [...previous, result.bundle];
      onEdit(JSON.stringify(board, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <details>
      <summary>Original characters</summary>
      <div className="grid gap-2">
        <label>
          Original SVG or PNG
          <input
            disabled={busy}
            type="file"
            accept=".svg,.png"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void load(f);
            }}
          />
        </label>
        <Textarea
          aria-label="Character source or bundle JSON"
          disabled={busy}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setResult(undefined);
          }}
        />
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void inspect()}
        >
          Inspect character
        </Button>
        {result && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.preview}
              width={128}
              height={128}
              alt={result.bundle.name}
            />
            <p>
              {result.bundle.name} · {result.bundle.rights.attribution} ·{" "}
              {result.bundle.rights.license}
            </p>
            <p>{result.actions.join(", ")}</p>
            {result.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
            <Button variant="outline" onClick={attach}>
              Add character to storyboard
            </Button>
            <RigEditor
              key={result.bundle.id}
              bundle={result.bundle}
              input={input}
              onEdit={onEdit}
            />
            <details>
              <summary>Portable character JSON</summary>
              <pre className="max-h-40 overflow-auto">
                {JSON.stringify(result.bundle, null, 2)}
              </pre>
            </details>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
