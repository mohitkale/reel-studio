"use client";
import { CutReview } from "@/components/production/cut-review";
import { DeliveryPanel } from "./delivery-panel";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { useClientWork } from "@/hooks/client-work";
import { campaignLabel } from "@/lib/client-work";
import { apiGet, apiPost } from "@/lib/api-client";
import {
  type PlanView,
  type PlannedPost,
  type PlanWork,
} from "@/lib/post-plan";
import {
  SERIES_PLATFORMS,
  SERIES_PLATFORM_PRESETS as presets,
} from "@/series/platforms";

export function PostPlanner() {
  const work = useClientWork();
  const [open, setOpen] = useState(false);
  return (
    <details
      className="mb-4 rounded-xl border p-4"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">Post planner</summary>
      {open && <Planner key={work.active ?? "solo"} />}
    </details>
  );
}

function Planner() {
  const work = useClientWork();
  const cache = useQueryClient();
  const [key, select] = useState("");
  const [editing, edit] = useState<PlannedPost>();
  const [filter, setFilter] = useState(work.active ?? "solo");
  const [status, setStatus] = useState("all");
  const [month, monthChange] = useState("");
  const [calendar, toggle] = useState(false);
  const query = useQuery({
    queryKey: ["post-plan", key, work.revision],
    queryFn: () =>
      apiGet<PlanView>("/api/post-plan?key=" + encodeURIComponent(key)),
    placeholderData: (prev) => prev,
  });
  const save = useMutation({
    mutationFn: (data: unknown) => apiPost("/api/post-plan", data),
    onSuccess: async () => {
      edit(undefined);
      select("");
      await cache.invalidateQueries({ queryKey: ["post-plan"] });
    },
  });
  const { data } = query;
  if (query.isError)
    return (
      <p role="alert">
        {query.error.message}{" "}
        <Button onClick={() => void query.refetch()}>Try again</Button>
      </p>
    );
  if (!data) return <p role="status">Checking saved work…</p>;
  const list = data.posts.filter(
    (p) =>
      (filter === "all" || (p.campaign ?? "solo") === filter) &&
      (status === "all" || (status === "posted" ? p.posted : !p.posted)),
  );
  const chosen = data.works.find((w) => w.key === key);
  const current =
    month || list[0]?.local.slice(0, 7) || new Date().toISOString().slice(0, 7);
  function card(p: PlanView["posts"][number]) {
    return (
      <article
        key={p.id}
        className="min-w-0 space-y-1 rounded-lg border p-3 text-sm break-words"
      >
        <Link href={p.href} className="font-semibold underline">
          {p.title}
        </Link>
        <p>
          {campaignLabel(work, p.campaign)} · {p.channel} ·{" "}
          {presets[p.platform].name}
        </p>
        <time dateTime={p.at}>
          {p.local.replace("T", " ")} · {p.zone}
        </time>
        <p className="text-muted-foreground">
          {p.posted ? "Posted manually" : "Planned"} ·{" "}
          {p.cut ? "Cut " + p.cut.split(":").at(-1)?.slice(-8) : "Draft"}
        </p>
        {p.warnings.map((w) => (
          <p key={w} className="font-medium">
            {w}
          </p>
        ))}
        <div className="flex flex-wrap gap-1">
          {!p.posted && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                edit(p);
                select(p.key);
              }}
            >
              Reschedule
            </Button>
          )}
          <Button
            variant="outline"
            disabled={save.isPending}
            size="sm"
            onClick={() =>
              save.mutate({
                action: "posted",
                id: p.id,
                revision: p.revision,
                value: !p.posted,
              })
            }
          >
            {p.posted ? "Undo posted mark" : "Mark as posted"}
          </Button>
        </div>
        {p.cut && <CutReview key={p.cut} cut={p.cut} />}
        {p.cut && <DeliveryPanel post={p} key={p.id + "-" + p.revision} />}
      </article>
    );
  }
  const start = new Date(current + "-01T00:00:00Z");
  const offset = (start.getUTCDay() + 6) % 7;
  const days = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <div className="mt-3 grid min-w-0 gap-4 text-sm">
      <p>
        Plan locally. Nothing is uploaded or posted. Dates use each post’s
        selected timezone.
      </p>
      {editing ? (
        <h3 className="font-medium">Reschedule {editing.title}</h3>
      ) : (
        <label>
          Video or episode
          <NativeSelect value={key} onChange={(e) => select(e.target.value)}>
            <option value="">Choose saved work</option>
            {data.works
              .filter(
                (w) => filter === "all" || (w.campaign ?? "solo") === filter,
              )
              .map((w) => (
                <option key={w.key} value={w.key}>
                  {campaignLabel(work, w.campaign)} · {w.title} ·{" "}
                  {w.key.slice(-6)}
                </option>
              ))}
          </NativeSelect>
        </label>
      )}
      {(editing || chosen) && (
        <Slot
          key={editing?.id ?? key}
          post={editing}
          source={chosen}
          cuts={query.isPlaceholderData ? [] : data.cuts}
          busy={save.isPending || query.isPlaceholderData}
          cancel={() => {
            edit(undefined);
            select("");
          }}
          submit={save.mutate}
        />
      )}
      {save.error && <p role="alert">{save.error.message}</p>}
      <div className="flex flex-wrap items-end gap-2">
        <label>
          Campaign
          <NativeSelect
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              select("");
              edit(undefined);
            }}
          >
            <option value="all">All campaigns</option>
            <option value="solo">Solo</option>
            {work.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {campaignLabel(work, c.id)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Show posts
          <NativeSelect
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All posts</option>
            <option value="planned">Planned</option>
            <option value="posted">Posted</option>
          </NativeSelect>
        </label>
        <Button variant="outline" onClick={() => toggle(!calendar)}>
          {calendar ? "List view" : "Calendar view"}
        </Button>
        {calendar && (
          <label>
            Month
            <Input
              type="month"
              value={current}
              onChange={(e) => {
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value))
                  monthChange(e.target.value);
              }}
            />
          </label>
        )}
      </div>
      {calendar ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[70rem] grid-cols-7 gap-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((s) => (
              <strong key={s}>{s}</strong>
            ))}
            {Array.from({ length: days }, (_, i) => (
              <div
                key={i}
                style={i ? undefined : { gridColumnStart: offset + 1 }}
                className="min-h-16 rounded border p-1"
              >
                {i + 1}
                {list
                  .filter((p) =>
                    p.local.startsWith(
                      current + "-" + String(i + 1).padStart(2, "0"),
                    ),
                  )
                  .map(card)}
              </div>
            ))}
          </div>
        </div>
      ) : list.length ? (
        <div className="grid gap-2 md:grid-cols-2">{list.map(card)}</div>
      ) : (
        <p>No posts in this view.</p>
      )}
    </div>
  );
}
export function Slot({
  post,
  pinned,
  source,
  cuts,
  busy,
  submit,
  cancel,
}: {
  post?: PlannedPost;
  pinned?: { cut: string; date?: string };
  source?: PlanWork;
  cuts: PlanView["cuts"];
  busy: boolean;
  submit: (input: unknown) => void;
  cancel: () => void;
}) {
  const work = useClientWork();
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = Object.fromEntries(new FormData(e.currentTarget));
        const cut = cuts.find((c) => c.cut === form.cut);
        if (pinned && cut?.cut !== pinned.cut) return;
        submit(
          post
            ? {
                ...form,
                action: "reschedule",
                ...(cut
                  ? { replace: { cut: cut.cut, fingerprint: cut.fingerprint } }
                  : {}),
                revision: post.revision,
                id: post.id,
              }
            : {
                ...form,
                action: "plan",
                key: source?.key,
                revision: source?.revision,
                campaign: source?.campaign,
                cut: cut?.cut ?? null,
                fingerprint: cut?.fingerprint ?? null,
              },
        );
      }}
    >
      <p className="sm:col-span-2">
        {campaignLabel(work, post?.campaign ?? source?.campaign ?? null)}
      </p>
      {(post || source) && (
        <label>
          Version
          <NativeSelect name="cut" defaultValue={pinned?.cut}>
            {!pinned && <option value="">
              {post ? "Keep scheduled version" : "Current draft"}
            </option>}
            {cuts.map((c) => (
              <option key={c.cut} value={c.cut}>
                {c.approved ? "Approved" : "Rendered"} · {c.label}
                {!pinned && " · " + c.cut.slice(-6)}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      <label>
        Channel
        <Input
          name="channel"
          required
          maxLength={100}
          defaultValue={post?.channel ?? source?.channel}
        />
      </label>
      <label>
        Platform
        <NativeSelect name="platform" defaultValue={post?.platform ?? "shorts"}>
          {SERIES_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {presets[p].name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label>
        Local date and time
        <Input
          name="local"
          type="datetime-local"
          min="2000-01-01T00:00"
          required
          defaultValue={post?.local ?? (pinned?.date ? pinned.date + "T12:00" : undefined)}
        />
      </label>
      <label>
        Timezone
        <Input
          name="zone"
          required
          defaultValue={
            post?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
          }
        />
      </label>
      <div className="flex flex-wrap gap-2 self-end">
        <Button type="submit" disabled={busy}>
          {post ? "Save schedule" : "Plan post"}
        </Button>
        <Button type="button" variant="outline" onClick={cancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
