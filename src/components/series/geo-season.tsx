"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useClientWork } from "@/hooks/client-work";
import { apiPost } from "@/lib/api-client";
import { resolveStop, type AtlasMap } from "@/series/atlas";
import {
  geoChannelBoard,
  geoSeason,
  type GeoContinuation,
} from "@/series/geo-channel";
import { geoBoard } from "@/series/geo-start";
import type { SeasonManifest } from "@/series/season";
import { GeoPlace } from "./geo-place";
import { formatSeconds } from "./format";

type Draft = {
  stop?: AtlasMap["stops"][number];
  title: string;
  narration: string;
};
const empty: Draft = { title: "", narration: "" };
const reportSchema = z.object({
  run: z.string().regex(/^[a-f0-9]{64}$/),
  overBudget: z.boolean().optional(),
  rows: z
    .array(
      z.object({
        key: z.string(),
        status: z.enum(["ready", "invalid", "blocked", "failed", "done"]),
        duration: z.number().optional(),
        error: z.string().optional(),
        reused: z.boolean().optional(),
        id: z
          .string()
          .regex(/^ep_[a-z0-9]{10}$/)
          .optional(),
      }),
    )
    .length(2),
});
type Review = {
  manifest: SeasonManifest;
  report: z.infer<typeof reportSchema>;
};
async function request(season: unknown) {
  return reportSchema.parse(
    await apiPost("/api/series-episodes/batch", { season }),
  );
}

function buildSeason(
  { profile, continuation }: GeoContinuation,
  drafts: Draft[],
) {
  const { geo, id, name, accent, handle } = profile;
  const options = {
    ...geo,
    id,
    name,
    accent,
    handle: handle ?? "",
    voiceId: profile.cast[0]!.voiceId,
    updateDefaults: false,
  };
  const boards = drafts.map(({ title, narration, stop }, i) => {
    const base =
      stop && geoBoard(title, geo.aspect, narration, geo.style, [stop]);
    if (!base)
      throw Error("Choose a place, title and narration for each episode.");
    const board = geoChannelBoard(base, options, {
      profile,
      continuation: {
        channel: id,
        number: continuation.number,
        state: { props: [], relationships: [] },
        questions: [],
      },
    });
    // The season planner supplies the first new episode's actual continuation.
    if (i > 0) delete board.pack.channel.previous;
    return board;
  });
  return geoSeason("geo-" + id + "-" + (continuation.number + 1), boards);
}

function Season({ next }: { next: GeoContinuation }) {
  const cache = useQueryClient();
  const [drafts, setDrafts] = useState([empty, empty]);
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = next.continuation.number + 1;
  const { profile } = next;
  const checked = review?.report.overBudget !== undefined;
  const ready =
    checked &&
    !review.report.overBudget &&
    review.report.rows.every((row) => row.status === "ready");
  const saved =
    review?.report.rows.filter((row) => row.status === "done").length ?? 0;
  const valid = drafts.every(
    (d) => d.stop && d.title.trim() && d.narration.trim(),
  );
  function edit(index: number, patch: Partial<Draft>) {
    setDrafts(drafts.map((d, i) => (i === index ? { ...d, ...patch } : d)));
    setReview(undefined);
    setError("");
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const manifest = review?.manifest ?? buildSeason(next, drafts);
      let report;
      if (ready) {
        // A campaign can be switched in another tab between review and save.
        const latest = await request({ action: "check", manifest });
        if (latest.run !== review.report.run) {
          setReview(undefined);
          throw Error(
            "Campaign changed. Check the active campaign and review the season again.",
          );
        }
        report = await request({ action: "run", manifest });
      } else if (review && !checked) {
        report = await request({
          action: "resume",
          run: review.report.run,
          only: review.report.rows
            .filter((r) => r.status !== "done")
            .map((r) => r.key),
        });
      } else report = await request({ action: "check", manifest });
      setReview({ manifest, report });
      if (report.overBudget === undefined)
        void cache.invalidateQueries({ queryKey: ["series-episodes"] });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to check the season. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" type="button">
          <Layers aria-hidden />
          Draft a season
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-w-2xl p-4 sm:p-6"
        onEscapeKeyDown={(e) => {
          if (document.activeElement?.getAttribute("aria-expanded") === "true")
            e.preventDefault();
        }}
      >
        <DialogHeader className="pr-6">
          <DialogTitle>Draft a season</DialogTitle>
          <DialogDescription>
            {profile.name} · {profile.geo.style} · {profile.geo.aspect} ·{" "}
            {profile.cast[0]!.voiceId}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm">
          Choose two new places. Each draft starts with the channel style and a
          fresh illustration. Add this episode’s own evidence before making
          factual claims.
        </p>
        {first > 9998 ? (
          <p role="alert">
            Only one episode number remains. Use Next episode instead.
          </p>
        ) : (
          <>
            <div className="grid min-w-0 items-start gap-3 sm:grid-cols-2">
              {drafts.map((d, i) => (
                <fieldset
                  key={i}
                  disabled={busy || saved === 2}
                  className="grid min-w-0 gap-2 rounded-lg border p-3 text-sm"
                >
                  <legend className="px-1 font-medium">
                    Episode {first + i}
                  </legend>
                  {d.stop ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="wrap-anywhere">
                          {resolveStop(d.stop).label}
                        </span>
                        <Button
                          size="sm"
                          type="button"
                          variant="link"
                          onClick={() => edit(i, { ...empty, stop: undefined })}
                        >
                          Change place
                        </Button>
                      </div>
                      <label>
                        Episode title
                        <Input
                          maxLength={60}
                          value={d.title}
                          onChange={(e) => edit(i, { title: e.target.value })}
                        />
                      </label>
                      <label>
                        Narration
                        <Textarea
                          rows={4}
                          maxLength={400}
                          value={d.narration}
                          onChange={(e) =>
                            edit(i, { narration: e.target.value })
                          }
                        />
                      </label>
                    </>
                  ) : (
                    <GeoPlace
                      disabled={busy}
                      onAdd={(stop) => {
                        const title = resolveStop(stop).label;
                        edit(i, {
                          stop,
                          title,
                          narration:
                            i === 0
                              ? "Where would you start exploring " +
                                title +
                                "? Find the pin on the map."
                              : "Our next stop is " +
                                title +
                                ". How would you draw a route here?",
                        });
                      }}
                    />
                  )}
                </fieldset>
              ))}
            </div>
            {review && (
              <section
                aria-live="polite"
                className="grid min-w-0 gap-1 text-sm"
              >
                <p className="font-medium">
                  {checked
                    ? review.report.rows.filter((row) => row.status === "ready")
                        .length
                    : saved}{" "}
                  of 2 {checked ? "ready" : "saved"}
                </p>
                {review.report.overBudget && (
                  <p role="alert">Shorten the scripts before saving.</p>
                )}
                {review.report.rows.map((row, i) => (
                  <div key={row.key} className="flex flex-wrap gap-2">
                    <span className="wrap-anywhere">
                      {first + i}. {drafts[i]!.title}
                    </span>
                    {row.duration !== undefined && (
                      <span>{formatSeconds(row.duration)}</span>
                    )}
                    {row.reused && <span>Reused</span>}
                    {row.id && (
                      <Link
                        href={"/series/" + row.id}
                        className="text-primary underline"
                      >
                        Open episode {first + i}
                      </Link>
                    )}
                    {row.error && (
                      <span className="text-destructive wrap-anywhere">
                        {row.error}
                      </span>
                    )}
                  </div>
                ))}
              </section>
            )}
            {error && (
              <p
                role="alert"
                className="text-destructive text-sm wrap-anywhere"
              >
                {error}
              </p>
            )}
            {saved !== 2 && (
              <Button
                type="button"
                disabled={!valid || busy || (checked && !ready)}
                onClick={() => void submit()}
              >
                {busy
                  ? review
                    ? "Saving…"
                    : "Checking…"
                  : ready
                    ? "Save drafts"
                    : review && !checked
                      ? "Retry unfinished drafts"
                      : "Check season"}
              </Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function GeoSeasonDialog({ next }: { next: GeoContinuation }) {
  const { active } = useClientWork();
  return (
    <Season
      key={[
        active,
        next.profile.id,
        next.profile.revision,
        next.continuation.number,
      ].join("/")}
      next={next}
    />
  );
}
