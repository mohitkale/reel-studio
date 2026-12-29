"use client";

import { useState } from "react";
import Link from "next/link";
import { apiGet } from "@/lib/api-client";
import type { ClipSuggestion } from "@/lib/recording-clips";
import type { ClipJob, RecordingRecord } from "@/library/recording-repurpose";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { growth } from "./remix";

type Ready = Pick<RecordingRecord, "name" | "status" | "id">;
type Review = { suggestions: ClipSuggestion[]; accept: string };

export function MarketingHighlights({ input }: { input: string }) {
  const [files, setFiles] = useState<Ready[]>();
  const [id, setId] = useState("");
  const [review, setReview] = useState<Review>();
  const [job, setJob] = useState<ClipJob>();
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  function select(value: string) {
    setReview(undefined);
    setJob(undefined);
    setId(value);
    tell("");
  }
  async function act(mode: "load" | "preview" | "export" | "status") {
    wait(true);
    tell("");
    try {
      if (mode === "load") {
        const { recordings } = await apiGet<{recordings: Ready[]}>("/api/recordings");
        const ready = recordings.filter(r => r.status === "ready");
        setFiles(ready);
        select(ready[0]?.id ?? "");
      } else {
        const request = { action:"highlights", recordingId:id, storyboard:JSON.parse(input) };
        if (mode === "preview") setReview(await growth<Review>(request));
        else {
          const { job } = await growth<{ job: ClipJob | null }>(mode === "export"
            ? { ...request, accept: review?.accept }
            : { action:"highlightStatus", recordingId:id });
          if (!job) throw new Error("No clip job found. Check Assets for completed clips.");
          setJob(job);
        }
      }
    } catch (e) { tell(e instanceof Error ? e.message : "Could not open the recording."); }
    finally { wait(false); }
  }
  return <details className="rounded-lg border p-3">
    <summary className="cursor-pointer font-medium">Smart Clipper · Review local recordings</summary>
    <p className="my-2">Import a talk or demo in <Link href="/recordings" className="underline">Recordings</Link> first.
      Apply your clip settings above. Clips use the speaker’s audio and timed captions.</p>
    <fieldset className="grid gap-2" disabled={busy}>
      <Button variant="outline" type="button" onClick={() => void act("load")}>Find local transcripts</Button>
      {files && !files.length && <p>No completed transcripts yet.</p>}
      {id && <>
        <NativeSelect aria-label="Local transcript" value={id} onChange={e => select(e.target.value)}>
          {files?.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </NativeSelect>
        {!job && <Button type="button" variant="outline" onClick={() => void act("preview")}>Suggest highlights</Button>}
      </>}
      {review && !review.suggestions.length && <p>No complete passages fit. Widen the duration range.</p>}
      {review?.suggestions.map(s => <article key={s.startWord} className="border-l-2 pl-3">
        <strong>{s.start.toFixed(1)}–{s.end.toFixed(1)}s · {s.title}</strong>
        <p className="text-muted-foreground">{s.reasons.join(" · ")}</p><p>{s.text}</p>
      </article>)}
      {!!review?.suggestions.length && !job &&
        <Button type="button" onClick={() => void act("export")}>Export {review.suggestions.length} reviewed clips · 9:16</Button>}
      {job && <p role="status">{job.error ?? job.step} · {job.finished}/{job.total}</p>}
      {job?.state === "running" && <Button type="button" onClick={() => void act("status")}>Refresh progress</Button>}
      {job?.results.map(r => <a key={r.assetId} className="underline" href={r.url}>{r.title} · {r.seconds.toFixed(1)}s</a>)}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </details>;
}
