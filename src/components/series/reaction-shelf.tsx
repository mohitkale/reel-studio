"use client";
import { useClientWork } from "@/hooks/client-work";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PromoClip } from "@/series/promo-media";
import type { footage } from "@/library/reaction-shelf";
import { growth } from "./remix";

type Reply = Awaited<ReturnType<typeof footage>>;
type Item = NonNullable<Extract<Reply, { total: number }>["items"]>[number];

type Credit = { persona: string; emotion: string; credit: string; rights: boolean };
function CreditFields({ save }: { save: (fields: Credit) => void }) {
  const [persona, name] = useState("");
  const [emotion, mood] = useState("");
  const [credit, author] = useState("");
  const [rights, confirm] = useState(false);
  return (
    <div className="grid gap-2">
      <label>Performer or alias<Input value={persona} maxLength={60} onChange={(e) => name(e.target.value)} /></label>
      <label>Emotion<Input value={emotion} maxLength={60} onChange={(e) => mood(e.target.value)} /></label>
      <label>Credit and reuse terms<Input value={credit} maxLength={180} onChange={(e) => author(e.target.value)} /></label>
      <label><input type="checkbox" checked={rights} onChange={(e) => confirm(e.target.checked)} /> I have permission to store and reuse this recording and the performer’s likeness.</label>
      <Button type="button" disabled={!rights || !persona.trim() || !emotion.trim() || !credit.trim()}
        onClick={() => {
          save({ persona, emotion, credit, rights });
          confirm(false);
        }}>Save or update clip</Button>
    </div>
  );
}

export function AssetReaction({ assetId }: { assetId: string }) {
  const work = useClientWork();
  const [pending, wait] = useState(false);
  const [message, tell] = useState("");
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer">Add to reaction library</summary>
      <fieldset disabled={pending} className="mt-2 grid gap-2">
        <p>Keep a private copy of this MP4 or WebM with its original audio in the active workspace.</p>
        <CreditFields key={work.active ?? "solo"} save={async (fields) => {
          wait(true);
          tell("");
          try {
            await growth({ action: "reactionAsset", assetId, workspace: work.active, ...fields });
            tell("Saved. Search recorded reactions in a promo’s opening footage.");
          } catch (e) {
            tell(String(e));
          } finally {
            wait(false);
          }
        }} />
        {message && <p role="status">{message}</p>}
      </fieldset>
    </details>
  );
}

type Trim = { start: number; end: number };
function Audition({ row, useClip }: { row: Item; useClip: (trim: Trim) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [start, from] = useState(0);
  const [end, to] = useState(row.pin.duration);
  const [error, tell] = useState("");
  const valid = start >= 0 && end <= row.pin.duration && end - start >= 0.1;
  return (
    <div className="grid gap-2">
      <video ref={video} muted playsInline preload="metadata" className="max-h-40 w-full rounded bg-black"
        aria-label={row.persona + " · " + row.emotion}
        src={"/api/assets/reactions/" + row.pin.sha256 + "#t=0.01"}
        onError={() => tell("Clip unavailable. Refresh the library or check the original.")}
        onTimeUpdate={(e) => { if (e.currentTarget.currentTime >= end) e.currentTarget.pause(); }} />
      <div className="grid grid-cols-2 gap-2">
        <label>In (seconds)<Input type="number" min="0" max={row.pin.duration} step="any" value={start}
          onChange={(e) => {
            const value = Number(e.target.value);
            from(value);
            if (video.current && value >= 0 && value < row.pin.duration) video.current.currentTime = value;
          }} /></label>
        <label>Out (seconds)<Input type="number" min="0" max={row.pin.duration} step="any" value={end}
          onChange={(e) => to(Number(e.target.value))} /></label>
      </div>
      {!valid && <p>Choose at least 0.1 seconds within this recording.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={!valid} onClick={() => {
          const player = video.current;
          if (!player) return;
          player.muted = true;
          player.currentTime = start;
          void player.play().catch(() => tell("Could not play this clip."));
        }}>Preview muted</Button>
        <Button type="button" variant="outline" onClick={() => video.current?.pause()}>Pause</Button>
        <Button type="button" disabled={!valid || !!error} onClick={() => useClip({ start, end })}>Use in opening</Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function ReactionShelf({ id, scene, clip, replace }: {
  id: string;
  scene: string;
  clip?: PromoClip;
  replace: (clip: PromoClip) => void;
}) {
  const [query, search] = useState("");
  const [includeRetired, include] = useState(false);
  const [rows, show] = useState<Item[]>([]);
  const [total, count] = useState(0);
  const [busy, wait] = useState(false);
  const [message, tell] = useState("");
  async function run(operation: string, sha256?: string, offset = 0, trim?: Trim, fields?: Credit) {
    wait(true);
    tell("");
    try {
      const task = operation === "save"
        ? { operation, file: clip?.file, sha256: clip?.sha256, ...fields }
        : operation === "search" ? { operation, query, offset, includeRetired } : { operation, sha256 };
      const result = await growth<Reply>({ action: "footage", id, task });
      if ("total" in result && result.items) {
        show(offset ? [...rows, ...result.items] : result.items);
        count(result.total);
        tell(result.total + " matching clips");
      } else if ("pin" in result && result.pin) {
        replace({
          ...result.pin, scene, credit: result.credit, start: trim?.start ?? 0, end: trim?.end ?? result.pin.duration,
          fit: "contain", focus: [0.5, 0.5],
        });
        tell("Added to your draft, muted. Check the trim and preview before applying.");
      } else {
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
        <p>Recorded footage stays separate from the animated preset. Import a video above or from Assets. The library keeps a private copy including audio.</p>
        {clip && clip.duration > 0 && <CreditFields save={(fields) => void run("save", undefined, 0, undefined, fields)} />}
        <label><input type="checkbox" checked={includeRetired} onChange={(e) => {
          include(e.target.checked);
          show([]);
          count(0);
        }} /> Include retired clips</label>
        <label>Find by performer, emotion or credit
          <Input value={query} onChange={(e) => { search(e.target.value); show([]); count(0); }} />
        </label>
        <Button type="button" variant="outline" onClick={() => void run("search")}>Search clips</Button>
        {message && <p role="status">{message}</p>}
        {rows.map((row) => <div key={row.pin.sha256} className="space-y-1 rounded border p-2">
          <p>{row.persona} · {row.emotion} · {row.pin.duration.toFixed(1)}s</p>
          <p>{row.credit}</p>
          <p>{row.retired ? "Retired" : "Available"}
            {row.inUse && " · In use in this episode"}
            {clip?.sha256 === row.pin.sha256 && !clip.fallback && " · In this draft"}</p>
          {!row.retired && <>
            <Audition row={row} useClip={(trim) => void run("use", row.pin.sha256, 0, trim)} />
            <Button type="button" variant="ghost" onClick={() => void run("retire", row.pin.sha256)}>Retire from library</Button>
          </>}
        </div>)}
        {total > rows.length && <Button type="button" onClick={() => void run("search", undefined, rows.length)}>More clips</Button>}
      </fieldset>
    </details>
  );
}
