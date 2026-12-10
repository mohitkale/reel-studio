"use client";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { runSeriesSeason } from "@/library/series-season";
type Report = Awaited<ReturnType<typeof runSeriesSeason>>;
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
