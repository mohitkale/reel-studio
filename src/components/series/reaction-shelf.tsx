"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PromoClip } from "@/series/promo-media";
import type { footage } from "@/library/reaction-shelf";
import { growth } from "./remix";

type Reply = Awaited<ReturnType<typeof footage>>;
type Item = NonNullable<Extract<Reply, { total: number }>["items"]>[number];

export function ReactionShelf({ id, scene, clip, replace }: {
  id: string;
  scene: string;
  clip?: PromoClip;
  replace: (clip: PromoClip) => void;
}) {
  const [query, search] = useState("");
  const [persona, name] = useState("");
  const [emotion, mood] = useState("");
  const [credit, author] = useState("");
  const [rights, confirm] = useState(false);
  const [rows, show] = useState<Item[]>([]);
  const [total, count] = useState(0);
  const [busy, wait] = useState(false);
  const [message, tell] = useState("");
  async function run(operation: string, sha256?: string, offset = 0) {
    wait(true);
    tell("");
    try {
      const task = operation === "save"
        ? { operation, file: clip?.file, sha256: clip?.sha256, persona, emotion, credit, rights }
        : operation === "search" ? { operation, query, offset } : { operation, sha256 };
      const result = await growth<Reply>({ action: "footage", id, task });
      if ("total" in result && result.items) {
        show(offset ? [...rows, ...result.items] : result.items);
        count(result.total);
        tell(result.total + " matching clips");
      } else if ("pin" in result && result.pin) {
        replace({
          ...result.pin, scene, credit: result.credit, start: 0, end: result.pin.duration,
          fit: "contain", focus: [0.5, 0.5],
        });
        tell("Added to your draft, muted. Check the trim and preview before applying.");
      } else {
        confirm(false);
        show([]);
        count(0);
        tell(operation === "save" ? "Saved to this workspace. Search to reuse it." :
          "Removed from selection. Existing copies stay in their episodes.");
      }
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-semibold">UGC reaction library</summary>
      <fieldset disabled={busy} className="grid gap-2 pt-2">
        <p>Import an opening video above to add your first clip. The library keeps a private copy of the full recording, including its audio.</p>
        {clip && clip.duration > 0 && <>
          <label>Performer or alias<Input value={persona} maxLength={60} onChange={(e) => name(e.target.value)} /></label>
          <label>Emotion<Input value={emotion} maxLength={60} onChange={(e) => mood(e.target.value)} /></label>
          <label>Credit and reuse terms<Input value={credit} maxLength={180} onChange={(e) => author(e.target.value)} /></label>
          <label><input type="checkbox" checked={rights} onChange={(e) => confirm(e.target.checked)} /> I have permission to store and reuse this recording and the performer’s likeness.</label>
          <Button type="button" disabled={!rights || !persona.trim() || !emotion.trim() || !credit.trim()} onClick={() => void run("save")}>
            Save or update clip
          </Button>
        </>}
        <label>Find by performer, emotion or credit
          <Input value={query} onChange={(e) => { search(e.target.value); show([]); count(0); }} />
        </label>
        <Button type="button" variant="outline" onClick={() => void run("search")}>Search clips</Button>
        {message && <p role="status">{message}</p>}
        {rows.map((row) => <div key={row.pin.sha256} className="space-y-1 rounded border p-2">
          <p>{row.persona} · {row.emotion} · {row.pin.duration.toFixed(1)}s</p>
          <p>{row.credit}</p>
          <Button type="button" onClick={() => void run("use", row.pin.sha256)}>Use in opening</Button>
          <Button type="button" variant="ghost" onClick={() => void run("retire", row.pin.sha256)}>Retire from library</Button>
        </div>)}
        {total > rows.length && <Button type="button" onClick={() => void run("search", undefined, rows.length)}>More clips</Button>}
      </fieldset>
    </details>
  );
}
