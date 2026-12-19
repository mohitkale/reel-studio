"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { campaignBoard } from "@/library/campaign-board";
import type { comparison } from "@/library/series-comparison";
import type { variationPlan } from "@/library/series-variations";
import { useClientWork } from "@/hooks/client-work";
import { Button } from "@/components/ui/button";
import { Variations } from "./variations";
import { growth } from "./remix";

type Board = Awaited<ReturnType<typeof campaignBoard>>;
type Plan = Awaited<ReturnType<typeof variationPlan>>["report"];
type View = Awaited<ReturnType<typeof comparison>>;

export function CampaignBoard({ id, updated }: { id: string; updated: string }) {
  const { active } = useClientWork();
  const [day, select] = useState<number>();
  const calendar = useQuery({
    queryKey: ["campaign-board", active, id, updated],
    queryFn: () => growth<Board>({ action: "campaignBoard", id }),
    refetchOnWindowFocus: false,
  });
  const board = calendar.data;
  const next = board?.days.findIndex((d) => !d.latest?.reviewed) ?? -1;
  const index = day ?? Math.max(0, next);
  const selected = board?.days[index];
  const group = selected && board?.groups[selected.group];
  const review = useQuery({
    queryKey: ["campaign-review", active, id, board?.revision, selected?.group, group?.batch, calendar.dataUpdatedAt],
    enabled: Boolean(group),
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!group || !board) throw Error("Choose a group.");
      if (group.batch) return { view: await growth<View>({ action: "compare", id, batch: group.batch }) };
      return { plan: await growth<Plan>({ action: "plan", id, revision: board.revision, spec: group.spec }) };
    },
  });
  return (
    <section aria-label="Campaign calendar" className="mb-6 grid min-w-0 gap-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{board?.brief.product} · Campaign calendar</h2>
        <Button variant="outline" disabled={calendar.isFetching}
          onClick={() => void calendar.refetch()}>Refresh calendar</Button>
      </div>
      {calendar.error && <p role="alert">{calendar.error.message}</p>}
      {board && selected && group && <>
        <p className="text-sm">{board.brief.test
          ? "Alternate A and B. Collect 3 posts each on the same platform. Measure " +
            board.brief.test.metric.replace("/", " per ") + " after " + board.brief.test.hours + " hours."
          : "Review each group before rendering. Dates are suggestions. Nothing is posted automatically."}</p>
        {next >= 0 && <Button variant="secondary" onClick={() => select(next)}>
          Next unreviewed · {board.days[next]!.date}
        </Button>}
        <ol className="max-h-72 divide-y overflow-auto rounded-lg border">
          {board.days.map((d, i) => (
            <li key={d.date} className={"flex flex-wrap items-center gap-2 p-2 text-sm " + (i === index ? "bg-muted" : "")}>
              {d.latest?.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="" className="h-16 w-12 rounded object-contain" src={d.latest.thumbnail} />
              )}
              <div className="min-w-36 flex-1">
                <strong>{d.date} · {board.brief.test && d.name[0] + " · "}{d.changes.opening}</strong>
                <p className="text-muted-foreground">{d.changes.reaction} · {d.latest?.state ?? "Planned"}</p>
              </div>
              {d.latest?.video && <a className="underline" target="_blank" rel="noreferrer" href={d.latest.video}>Latest cut</a>}
              <Button variant="outline" aria-pressed={i === index} onClick={() => select(i)}>
                {d.latest?.reviewed ? "Open cut" : d.latest ? "Review cut" : "Inspect group " + (d.group + 1)}
              </Button>
            </li>
          ))}
        </ol>
        <h3 className="font-semibold">{selected.date} · Group {selected.group + 1} · {selected.changes.opening}</h3>
        {review.isPending && <p role="status">Opening group…</p>}
        {review.error && <p role="alert">{review.error.message}</p>}
        {review.data && <Variations key={selected.date + "-" + review.dataUpdatedAt} id={id}
          initial={{ ...review.data, index: selected.cut, date: selected.date }} />}
        <p className="text-muted-foreground text-sm">The original episode editors are below. Refresh the calendar after saving changes or reviewing a cut.</p>
      </>}
    </section>
  );
}
