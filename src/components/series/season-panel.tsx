"use client";
import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import { apiPost } from "@/lib/api-client";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";
import {
  seasonSamples,
  textSeason,
  type SeasonKind,
} from "@/series/season-text";
import type { SeasonManifest } from "@/series/season";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { runSeriesSeason } from "@/library/series-season";
import { formatSeconds } from "./format";

type Report = Awaited<ReturnType<typeof runSeriesSeason>>;

export function SeasonDialog() {
  const cache = useQueryClient();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SeasonKind>("script");
  const [aspect, setAspect] = useState<SeriesAspect>("9:16");
  const [texts, setTexts] = useState(seasonSamples);
  const [review, setReview] = useState<{
    manifest: SeasonManifest;
    report: Report;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const report = review?.report;
  const checked = report && "overBudget" in report;
  const ready =
    checked &&
    !report.overBudget &&
    report.progress.ready === report.progress.total;
  const finished = report && report.progress.done === report.progress.total;

  function resetReview() {
    setReview(undefined);
    setError("");
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const manifest =
        review?.manifest ?? textSeason(name, kind, aspect, texts[kind]);
      // Save exactly the reviewed storyboards. Editing any field discards the check.
      const season = ready
        ? { action: "run", manifest }
        : report && !checked
          ? {
              action: "resume",
              run: report.run,
              only: report.rows
                .filter((r) => r.status !== "done")
                .map((r) => r.key),
            }
          : { action: "check", manifest };
      const next = await apiPost<Report>("/api/series-episodes/batch", {
        season,
      });
      setReview({ manifest, report: next });
      if (season.action !== "check")
        void cache.invalidateQueries({ queryKey: ["series-episodes"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Layers />
          Create a season
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create a season</DialogTitle>
          <DialogDescription>
            Check up to 50 episodes and save editable drafts on this computer.
            No AI, voice generation or rendering.
          </DialogDescription>
        </DialogHeader>
        <fieldset
          disabled={busy}
          onChange={resetReview}
          className="grid min-w-0 grid-cols-2 gap-3 text-sm"
        >
          <label className="col-span-2 grid gap-1">
            Season name
            <Input
              value={name}
              maxLength={48}
              placeholder="My first season"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="grid gap-1">
            Format
            <NativeSelect
              value={kind}
              onChange={(e) => setKind(e.target.value as SeasonKind)}
            >
              <option value="script">Explainers</option>
              <option value="skit">Stickman skits</option>
            </NativeSelect>
          </label>
          <label className="grid gap-1">
            Frame
            <NativeSelect
              value={aspect}
              onChange={(e) => setAspect(e.target.value as SeriesAspect)}
            >
              {SERIES_ASPECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </label>
          <div className="col-span-2 grid gap-1.5">
            <label htmlFor="season-scripts">Episode scripts</label>
            <p className="text-muted-foreground text-xs" id="season-help">
              Put <code>---</code> on a line between episodes. Start each with
              an optional <code># Title</code>.{" "}
              {kind === "script"
                ? "Separate at least two scenes with a blank line. In a multiline scene, the first line is a headline and the rest is spoken."
                : "Write Name: dialogue for the same two speakers in every episode. A blank line starts a scene. The first episode sets their voices and positions."}
            </p>
            <Textarea
              id="season-scripts"
              aria-describedby="season-help"
              className="h-48 font-mono text-sm"
              value={texts[kind]}
              onChange={(e) => setTexts({ ...texts, [kind]: e.target.value })}
            />
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        {review && report && (
          <section aria-live="polite" className="grid gap-2 text-sm">
            <p>
              {checked ? report.progress.ready : report.progress.done} of{" "}
              {report.progress.total} {checked ? "ready" : "saved"} · about{" "}
              {formatSeconds(report.duration)}
              {report.cancelled && " · cancelled"}
            </p>
            {checked && report.overBudget && (
              <p role="alert">Shorten this batch to one hour or less.</p>
            )}
            <ol className="max-h-44 divide-y overflow-y-auto rounded-md border px-3 text-xs">
              {report.rows.map((r, i) => (
                <li key={r.key} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words">
                      {i + 1}.{" "}
                      {String(review.manifest.episodes[i].storyboard.title)}
                    </span>
                    <span className="shrink-0">
                      {r.duration !== undefined &&
                        formatSeconds(r.duration) + " · "}
                      {r.reused ? "reused" : r.status}
                      {r.id && (
                        <Link
                          href={"/series/" + r.id}
                          aria-label={"Open episode " + (i + 1)}
                          className="ml-2 underline"
                        >
                          Open episode
                        </Link>
                      )}
                    </span>
                  </div>
                  {r.error && <p className="text-destructive">{r.error}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}
        {!finished && (
          <Button
            disabled={
              busy || !name.trim() || !texts[kind].trim() || (checked && !ready)
            }
            onClick={() => void submit()}
          >
            {busy
              ? report
                ? "Saving…"
                : "Checking…"
              : ready
                ? "Save drafts"
                : report && !checked
                  ? "Retry unfinished drafts"
                  : "Check season"}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function SeasonPanel() {
  const [input, setInput] = useState(""),
    [report, setReport] = useState<Report>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function act(action: "check" | "run" | "cancel" | "resume" | "status") {
    const controls = action === "status" || action === "cancel";
    if (!controls) setBusy(true);
    setError("");
    try {
      const season =
        action === "run" || action === "check"
          ? { action, manifest: JSON.parse(input) }
          : { action, run: report?.run };
      const next = await apiPost<Report>("/api/series-episodes/batch", {
        season,
      });
      setReport(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (!controls) setBusy(false);
    }
  }
  return (
    <details>
      <summary>Compile a season manifest</summary>
      <Textarea
        aria-label="Season manifest JSON"
        value={input}
        disabled={busy}
        onChange={(e) => {
          setInput(e.target.value);
          setReport(undefined);
        }}
      />
      <div className="flex flex-wrap gap-2">
        {(["check", "run", "status", "cancel", "resume"] as const).map((a) => (
          <Button
            key={a}
            variant="outline"
            disabled={
              (a !== "cancel" && a !== "status" && busy) ||
              (!report && a !== "check") ||
              !input.trim()
            }
            onClick={() => void act(a)}
          >
            {a[0]!.toUpperCase() + a.slice(1)}
          </Button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {report && (
        <section aria-live="polite">
          <p>
            {report.progress.done} of {report.progress.total} compiled ·{" "}
            {Math.round(report.duration)} seconds
            {report.cancelled ? " · cancelled" : ""}
          </p>
          <ul>
            {report.rows.map((r) => (
              <li key={r.key}>
                {r.key} · {r.status} {r.error ?? ""}{" "}
                {r.id && <a href={"/series/" + r.id}>Open episode</a>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </details>
  );
}
