"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useSeriesEpisodes } from "@/hooks/series-episodes";
import { useId, useState } from "react";
import type { Finding } from "@/series/production-review";
import { Button } from "@/components/ui/button";
type Report = {
  revision: string;
  total: number;
  nextOffset: number | null;
  applied: boolean;
  findings: (Finding & { frame?: { jpeg: string } })[];
  patch: { path: string; from: number; value: number }[];
};
export function ProductionReview({
  id,
  dirty,
  onTimingSaved,
}: {
  id: string;
  dirty?: boolean;
  onTimingSaved?: (lead: number) => void;
}) {
  const cache = useQueryClient();
  const { data } = useSeriesEpisodes();
  const [prior, setPrior] = useState<string[]>([]);
  const optionsHelp = useId();
  const [report, setReport] = useState<Report>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [options, setOptions] = useState("{}");
  async function check(offset = 0, apply = false) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/series-episodes/" + id + "/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          production: {
            priorEpisodes: prior,
            ...JSON.parse(options),
            offset,
            revision: report?.revision,
          },
          apply,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(data.error?.message ?? data.error ?? "Review failed.");
      if (data.applied) {
        const lead = data.appliedPatch?.[0]?.value;
        if (typeof lead === "number") onTimingSaved?.(lead);
        void cache.invalidateQueries({ queryKey: ["series-episode", id] });
      }
      setReport(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Production review of the saved episode</summary>
      <p className="text-muted-foreground">
        Review saved scenes with estimated timing. Save your changes first. Play
        the final video with sound before sharing.
      </p>
      <details>
        <summary>Compare with earlier episodes ({prior.length}/12)</summary>
        <div className="max-h-48 overflow-auto">
          {data?.episodes
            .filter((e) => e.valid && e.id !== id)
            .map((e) => (
              <label key={e.id} className="flex gap-2">
                <input
                  type="checkbox"
                  disabled={
                    busy || (!prior.includes(e.id) && prior.length >= 12)
                  }
                  checked={prior.includes(e.id)}
                  onChange={(event) => {
                    setPrior(
                      event.target.checked
                        ? [...prior, e.id]
                        : prior.filter((i) => i !== e.id),
                    );
                    setReport(undefined);
                  }}
                />
                {e.name}
              </label>
            ))}
        </div>
      </details>
      <label className="grid gap-1 py-2">
        Review options (JSON)
        <textarea
          disabled={busy}
          value={options}
          onChange={(e) => {
            setOptions(e.target.value);
            setReport(undefined);
          }}
          aria-describedby={optionsHelp}
        />
      </label>
      <p id={optionsHelp} className="text-sm">
        An explicit priorEpisodes list overrides the selection. Each override
        needs a scene, rule and reason.
      </p>
      <Button disabled={busy} onClick={() => void check()}>
        Check saved episode
      </Button>
      {error && <p role="alert">{error}</p>}
      {report && (
        <section aria-live="polite">
          <p>
            {report.total} findings
            {report.applied ? " after applying the timing change" : ""}.
          </p>
          {report.findings.map((f, i) => (
            <div key={i}>
              <strong>
                {f.scene} · {f.rule}
              </strong>{" "}
              ({f.start.toFixed(2)}–{f.end.toFixed(2)} s) {f.observed} {f.unit},
              threshold {f.threshold}. {f.reason ?? f.severity}{" "}
              <code>{f.path}</code>
              <p>
                {f.suggestion ??
                  {
                    "prop-face": "Lower the held prop during the gesture.",
                    "foot-contact": "Plant a supporting leg.",
                    "key-time": "Move the key inside the scene.",
                    "reach-limit": "Move the actor closer to the target.",
                    "set-collision": "Move the prop off the path.",
                    "static-hold": "Add a timed gesture.",
                    "caption-conflict":
                      "Move the subject clear of the captions.",
                    "prop-owner": "Check which actor holds the prop.",
                    "stage-order":
                      "Characters exchanged sides. Check the preceding shot or mark a deliberate reverse.",
                    "opening-budget":
                      "Shorten the copy or increase the opening budget.",
                    "music-bed":
                      "Restore a musical mood and raise the bed level, or choose mute.",
                    "reaction-tail": "Increase the reaction pause or tail.",
                    "reaction-effect":
                      "Restore the local effect or move competing sounds.",
                    "opening-delay": "Shorten the pause before the first line.",
                    "episode-framing":
                      "Compare a different shot for this scene.",
                    "season-framing": "Vary the shot order across episodes.",
                    "face-size":
                      "Try a closer shot and check the phone preview.",
                    "reading-speed": "Split the line or slow down the speaker.",
                    "visual-coverage": "Add a visual or a media slot.",
                    "asset-resolution":
                      "Supply a larger image or reduce its displayed size.",
                    continuity:
                      "Check prop ownership and relationships against the previous scene.",
                    "source-gap":
                      "Check the claim and attach its supporting source.",
                  }[f.rule]}
              </p>
              {f.frame && (
                // eslint-disable-next-line @next/next/no-img-element -- frame evidence is an in-memory JPEG
                <img
                  alt={"Representative frame for " + f.scene}
                  src={"data:image/jpeg;base64," + f.frame.jpeg}
                  width={160}
                />
              )}
            </div>
          ))}
          {report.nextOffset !== null && (
            <Button
              disabled={busy}
              onClick={() => void check(report.nextOffset!)}
            >
              Next findings
            </Button>
          )}
          {report.patch.map((p) => (
            <p key={p.path}>
              <code>{p.path}</code> {p.from} → {p.value} seconds
            </p>
          ))}
          {report.patch.length > 0 && (
            <Button
              disabled={busy || dirty}
              onClick={() => void check(0, true)}
            >
              Apply timing change and review again
            </Button>
          )}
        </section>
      )}
    </details>
  );
}
