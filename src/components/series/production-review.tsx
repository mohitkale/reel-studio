"use client";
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
export function ProductionReview({ id }: { id: string }) {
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
      <label className="grid gap-1 py-2">
        Review options (JSON)
        <textarea
          value={options}
          onChange={(e) => {
            setOptions(e.target.value);
            setReport(undefined);
          }}
          aria-describedby={optionsHelp}
        />
      </label>
      <p id={optionsHelp} className="text-sm">
        Use priorEpisodes for season comparisons. Each override needs a scene,
        rule and reason.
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
            <Button disabled={busy} onClick={() => void check(0, true)}>
              Apply timing change and review again
            </Button>
          )}
        </section>
      )}
    </details>
  );
}
