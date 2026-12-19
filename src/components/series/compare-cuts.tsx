"use client";
import * as React from "react";
import type { Comparison } from "@/library/series-comparison";
import { Results } from "./results";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { growth } from "./remix";
import Link from "next/link";
import { Slot } from "@/components/projects/post-planner";
import { apiGet, apiPost } from "@/lib/api-client";
import type { PlanView } from "@/lib/post-plan";
type View = Comparison & { bundle?: { folder: string } };
export function CompareCuts({
  id,
  batch,
  onDraft,
  initial,
  startIndex,
  date,
}: {
  initial?: View;
  startIndex?: number;
  date?: string;
  id: string;
  batch: string;
  onDraft: (value: string, revision: string) => void;
}) {
  const [view, update] = React.useState<View | undefined>(initial),
    [index, choose] = React.useState(startIndex ?? 1),
    [reason, note] = React.useState(""),
    [message, tell] = React.useState(""),
    [audio, focus] = React.useState(-1),
    [busy, wait] = React.useState(false);
  const players = React.useRef<Array<HTMLVideoElement | null>>([]);
  async function request(action: string, operation?: string) {
    wait(true);
    tell("");
    try {
      const row =
        action === "choose"
          ? view?.rows[index]
          : view?.rows.find((r) => r.variant === view.preferred?.variant);
      const next = await growth<View>({
        action,
        id,
        batch,
        ...(action === "compare"
          ? {}
          : {
              variant: row?.variant,
              sha256: row?.sha256,
              revision: view?.revision,
              preferenceRevision: view?.preferenceRevision,
              ...(action === "choose" ? { reason } : { operation }),
            }),
      });
      update(next);
      if (index >= next.rows.length) choose(0);
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  const rows = view?.rows.filter((_, i) => i === 0 || i === index) ?? [];
  function start(beat: number) {
    players.current.forEach((v, i) => {
      if (v && rows[i]) {
        v.currentTime = rows[i].beats[beat] ?? 0;
        v.muted = audio !== i;
        void v
          .play()
          .catch(() => tell("Start playback from the video controls."));
      }
    });
  }
  return (
    <fieldset disabled={busy} className="grid min-w-0 gap-2">
      <Button variant="outline" onClick={() => void request("compare")}>
        Compare or refresh cuts
      </Button>
      {view && (
        <>
          <NativeSelect
            aria-label="Candidate"
            value={index}
            onChange={(e) => {
              players.current.forEach((v) => v?.pause());
              focus(-1);
              choose(Number(e.target.value));
            }}
          >
            {view.rows.map((r, i) => (
              <option key={r.variant} value={i}>
                {r.name} · {r.state}
              </option>
            ))}
          </NativeSelect>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {rows.map((row, i) => (
              <div
                key={row.variant}
                className="grid min-w-0 content-start gap-2"
              >
                <strong>
                  {i ? "Candidate" : "Baseline"} · {row.name}
                </strong>
                <p>
                  {Object.entries(row.changes)
                    .map(([k, v]) => k + " " + v)
                    .join(", ") || "Original settings"}
                </p>
                {row.video ? (
                  <>
                    <video
                      className="max-h-96 w-full bg-black"
                      poster={row.thumbnail}
                      aria-label={i ? "Candidate preview" : "Baseline preview"}
                      ref={(v) => {
                        players.current[i] = v;
                      }}
                      controls
                      muted={audio !== i}
                      playsInline
                      src={row.video}
                      onVolumeChange={(e) => {
                        if (!e.currentTarget.muted) focus(i);
                      }}
                      onError={() =>
                        tell(
                          "Preview missing. Refresh the batch and retry this cut.",
                        )
                      }
                    />
                    <Button
                      aria-pressed={audio === i}
                      variant="outline"
                      onClick={() => focus(audio === i ? -1 : i)}
                    >
                      {audio === i
                        ? "Mute"
                        : "Listen to " + (i ? "candidate" : "baseline")}
                    </Button>
                    <p>
                      {row.duration?.toFixed(2)} seconds ·{" "}
                      {row.sheet && (
                        <a
                          className="underline"
                          href={row.sheet}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Sampled frames
                        </a>
                      )}
                    </p>
                    <details>
                      <summary>Captions</summary>
                      {row.captions.map((c, j) => (
                        <p key={j}>
                          {c.start.toFixed(2)}s · {c.text}
                        </p>
                      ))}
                    </details>
                  </>
                ) : (
                  <p>{row.error || row.state}</p>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {rows[0]?.beats.map((_, i) => (
              <Button
                key={i}
                variant="outline"
                disabled={rows.some(
                  (r) => !r.beats.length || r.beats[i] === undefined,
                )}
                onClick={() => start(i)}
              >
                {i ? "Beat " + (i + 1) : "Play together"}
              </Button>
            ))}
            <Button
              variant="outline"
              onClick={() => players.current.forEach((v) => v?.pause())}
            >
              Pause all
            </Button>
          </div>
          <Input
            aria-label="Preference reason"
            value={reason}
            maxLength={300}
            placeholder="Why this cut? (optional)"
            onChange={(e) => note(e.target.value)}
          />
          <Button
            disabled={!view.rows[index]?.video}
            onClick={() => void request("choose")}
          >
            Prefer selected cut
          </Button>
          {view.preferred && (
            <>
              <p>
                Creator preference ·{" "}
                {
                  view.rows.find((r) => r.variant === view.preferred?.variant)
                    ?.name
                }{" "}
                · {view.preferred.reason}
              </p>
              <Button onClick={() => void request("deliver", "render")}>
                Render preferred cut in Full HD
              </Button>
              {view.delivery && (
                <p>
                  Delivery · {view.delivery.state} {view.delivery.error}
                </p>
              )}
              {view.delivery?.video && (
                <>
                  <a className="underline" href={view.delivery.video} download>
                    Download MP4
                  </a>
                  {view.delivery.episode && view.delivery.job && view.delivery.sha256 && (
                    <PlanDelivery
                      key={view.delivery.sha256 + view.delivery.job}
                      episode={view.delivery.episode}
                      job={view.delivery.job}
                      fingerprint={view.delivery.sha256}
                      name={view.delivery.name}
                      plannedDate={view.rows[startIndex ?? -1]?.variant === view.delivery.variant ? date : undefined}
                    />
                  )}
                  <Button onClick={() => void request("deliver", "bundle")}>
                    Export creator bundle
                  </Button>
                </>
              )}
              {view.bundle && (
                <p className="break-all">Saved in {view.bundle.folder}</p>
              )}
            </>
          )}
        </>
      )}
      {view && (
        <Results
          key={view.revision}
          test={view.test && { ...view.test, pair: view.rows.map((row) => row.variant) }}
          onDraft={onDraft}
          id={id}
          batch={batch}
          fullHD={view.deliveries}
          clips={[
            ...view.rows,
            ...view.deliveries,
          ].filter((r) => r.video)}
        />
      )}
      {message && <p role="alert">{message}</p>}
    </fieldset>
  );
}

export function PlanDelivery({ episode, job, fingerprint, name, plannedDate }: {
  plannedDate?: string;
  episode: string; job: string; fingerprint: string; name: string;
}) {
  const [view, set] = React.useState<PlanView>();
  const [busy, wait] = React.useState(false);
  const [saved, done] = React.useState(false);
  const [error, tell] = React.useState("");
  const key = "episode:" + episode;
  const cut = key + ":" + job;
  const source = view?.works.find((w) => w.key === key);
  const match = view?.cuts.find((v) => v.cut === cut && v.fingerprint === fingerprint);
  const date = plannedDate ?? name.match(/^(\d{4}-\d{2}-\d{2}) · /)?.[1];
  async function run(input?: unknown) {
    tell("");
    wait(true);
    try {
      if (input) {
        await apiPost("/api/post-plan", input);
        done(true);
      } else {
        set(await apiGet<PlanView>("/api/post-plan?key=" + encodeURIComponent(key)));
      }
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  if (saved) return (
    <p role="status">Planned locally. Review delivery in <Link className="underline" href="/library">Library → Post planner</Link>.</p>
  );
  return (
    <div className="grid gap-2">
      {source && match ? (
        <>
          <p>{name} · Full HD · Check the local time. Planning does not publish.</p>
          <Slot
            source={source}
            cuts={[match]}
            pinned={{ cut, date }}
            busy={busy}
            submit={(input) => void run(input)}
            cancel={() => set(undefined)}
          />
        </>
      ) : (
        <>
          {view && <p role="alert">This exact render is unavailable. Refresh the comparison before planning.</p>}
          <Button type="button" disabled={busy} variant="outline" onClick={() => void run()}>
            Plan this Full HD cut
          </Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
