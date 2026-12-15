"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { apiPost } from "@/lib/api-client";
import {
  findReactions,
  type PerformanceRequest,
} from "@/series/performance-request";
import type { Reaction } from "@/series/reaction";
import type { planPerformance } from "@/library/series-performance";
import { SeriesPreviewPlayer } from "./preview-player";

type Plan = ReturnType<typeof planPerformance>;
function Poster({ face }: { face: string }) {
  const happy = ["happy", "smug", "excited"].includes(face);
  return (
    <svg
      role="img"
      aria-label={face + " expression"}
      viewBox="0 0 96 68"
      className="w-24 rounded-lg bg-slate-950"
    >
      <circle
        cx="48"
        cy="34"
        r="25"
        fill="none"
        stroke="#67e8f9"
        strokeWidth="3"
      />
      {[-9, 9].map((n) => (
        <circle
          key={n}
          cx={48 + n}
          cy="28"
          r={face === "shocked" ? 5 : 3}
          fill="#fef3c7"
        />
      ))}
      <path
        d={
          happy
            ? "M37 40q11 14 22 0"
            : face === "shocked"
              ? "M43 44a5 6 0 1 0 10 0a5 6 0 1 0 -10 0"
              : "M37 46q11 -10 22 0"
        }
        fill="none"
        stroke="#fef3c7"
        strokeWidth="3"
      />
    </svg>
  );
}
export function ReactionBrowser({
  id,
  scene,
  onSaved,
}: {
  id: string;
  scene: string;
  onSaved: (episode: unknown) => void;
}) {
  const [playingScene, selectScene] = React.useState("");
  const [base, setBase] = React.useState<Plan>(),
    [take, setTake] = React.useState<{
      plan: Plan;
      reaction: Reaction | null;
    }>();
  const [intent, search] = React.useState(""),
    [offset, page] = React.useState(0),
    [line, selectLine] = React.useState(0),
    [actor, selectActor] = React.useState("");
  const [query, filter] = React.useState<Parameters<typeof findReactions>[0]>(
    {},
  );
  const [error, fail] = React.useState(""),
    [busy, wait] = React.useState(false);
  async function run(performance: PerformanceRequest["performance"]) {
    wait(true);
    fail("");
    try {
      const plan = await apiPost<Plan>("/api/series-episodes/start", {
        id,
        performance,
        revision: performance.action === "inspect" ? undefined : base?.revision,
      });
      selectScene(plan.sceneId);
      if (performance.action === "audition")
        setTake({ plan, reaction: performance.reaction });
      else {
        setBase(plan);
        setTake(undefined);
        if (performance.action !== "inspect") onSaved(plan.episode);
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    } finally {
      wait(false);
    }
  }
  const selected = base?.actors.find((a) => a.id === actor) ?? base?.actors[0];
  const results = findReactions({
    ...query,
    style: selected?.style,
    intent,
    offset,
    limit: 4,
  });
  return (
    <section
      aria-label="Reaction library"
      className="grid min-w-0 gap-3 border-t pt-3"
    >
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run({ action: "inspect", scene })}
        >
          {base ? "Reload saved reactions" : "Browse reactions"}
        </Button>
        {base?.canUndo && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run({ action: "undo", scene })}
          >
            Undo reaction
          </Button>
        )}
      </div>
      {base &&
        (!selected ? (
          <p>
            Use an onstage bundled actor. Remove optional rig and artwork in the
            storyboard to use the classic figure.
          </p>
        ) : (
          <>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              <NativeSelect
                aria-label="Reaction actor"
                value={selected.id}
                onChange={(e) => {
                  selectActor(e.target.value);
                  setTake(undefined);
                }}
              >
                {base.actors.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name} · {a.style}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Reaction line"
                value={line}
                onChange={(e) => {
                  selectLine(+e.target.value);
                  setTake(undefined);
                }}
              >
                {base.lines.length ? (
                  base.lines.map((l, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {l.text}
                    </option>
                  ))
                ) : (
                  <option value="0">Scene start</option>
                )}
              </NativeSelect>
              <input
                className="min-w-0 rounded-md border px-3 text-sm"
                aria-label="Reaction intent"
                placeholder="Search reactions, e.g. awkward"
                maxLength={64}
                value={intent}
                onChange={(e) => {
                  search(e.target.value);
                  page(0);
                }}
              />
              <NativeSelect
                aria-label="Maximum duration"
                onChange={(e) => {
                  filter({ ...query, maxSeconds: Number(e.target.value) });
                  page(0);
                }}
              >
                <option value="5">Any duration</option>
                <option value="1.5">Up to 1.5s</option>
                <option value="2">Up to 2s</option>
              </NativeSelect>
              {(["intensity", "audio", "motion"] as const).map((key) => (
                <NativeSelect
                  aria-label={"Reaction " + key}
                  key={key}
                  onChange={(e) => {
                    filter({ ...query, [key]: e.target.value || undefined });
                    page(0);
                  }}
                >
                  <option value="">Any {key}</option>
                  {{
                    intensity: ["soft", "normal", "bold"],
                    audio: ["sound", "quiet"],
                    motion: ["reduced", "full"],
                  }[key].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </NativeSelect>
              ))}
            </div>
            {!results.total && (
              <p role="status">No matching reactions. Try fewer filters.</p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {results.items.map((p) => (
                <div
                  key={p.id}
                  className="grid content-start gap-2 rounded-lg border p-3 text-sm"
                >
                  <Poster face={p.phases[1].expression} />
                  <strong>
                    {p.id} · {p.duration}s
                  </strong>
                  <span>
                    {p.intent} · {p.audio === "off" ? "quiet" : p.audio}
                  </span>
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() =>
                      void run({
                        action: "audition",
                        scene,
                        reaction: {
                          ...p.example,
                          actor: selected.id,
                          anchor: base.lines.length ? { line } : 0,
                        },
                      })
                    }
                  >
                    Audition {p.id}
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {offset > 0 && (
                <Button variant="outline" onClick={() => page(offset - 4)}>
                  Previous reactions
                </Button>
              )}
              {offset + 4 < results.total && (
                <Button variant="outline" onClick={() => page(offset + 4)}>
                  More reactions
                </Button>
              )}
              <Button
                disabled={busy}
                variant="outline"
                onClick={() =>
                  void run({ action: "audition", scene, reaction: null })
                }
              >
                Preview removal
              </Button>
            </div>
            {take && (
              <>
                <strong>
                  {take.reaction?.id ?? "No preset"} ·{" "}
                  {take.plan.timing.dur.toFixed(1)}s scene
                </strong>
                <SeriesPreviewPlayer
                  key={JSON.stringify(take.reaction)}
                  episodeId={id}
                  draft={take.plan.episode}
                  selectedId={playingScene || take.plan.sceneId}
                  onSelect={selectScene}
                  aspect={take.plan.aspect}
                  onClose={() => setTake(undefined)}
                  startMuted
                />
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run({
                      action: "apply",
                      scene,
                      reaction: take.reaction,
                    })
                  }
                >
                  {take.reaction ? "Save reaction" : "Remove reaction"}
                </Button>
              </>
            )}
          </>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
