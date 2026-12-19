"use client";
import * as React from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { BatchRow } from "@/library/series-variation-run";
import type { importResults } from "@/library/series-import";
import type { insights } from "@/library/series-insights";
import type { Ledger } from "@/library/series-results";
import { growth, show } from "./remix";
export function download(name: string, value: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([value], { type: "text/plain" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
type Test = import("@/library/series-campaign").CampaignTest & { pair: string[] };
type Draft = (value: string, revision: string) => void;
export function Results({
  id,
  batch,
  clips,
  test,
  onDraft,
}: {
  test?: Test;
  onDraft: Draft;
  id: string;
  batch: string;
  clips: BatchRow[];
}) {
  const [data, load] = React.useState<Ledger>(),
    [text, set] = React.useState(""),
    [error, tell] = React.useState(""),
    [platform, platformFor] = React.useState("X"),
    [key, edit] = React.useState(""),
    [index, select] = React.useState(0);
  const clip = clips[index];
  async function send(operation: string, remove?: string, record?: unknown) {
    try {
      tell("");
      const next = await growth<Ledger>({
        id,
        action: "results",
        operation,
        key: remove || (key === "account" ? undefined : key) || undefined,
        revision: data?.revision,
        ...(["create", "correct", "account"].includes(operation)
          ? { [operation === "account" ? "delta" : "record"]: record ?? JSON.parse(text) }
          : {}),
      });
      load(next);
      if (operation === "export") download("private-results.json", show(next));
      set("");
      edit("");
    } catch (e) {
      tell(String(e));
    }
  }
  return (
    <details className="grid min-w-0 gap-2 rounded border p-3">
      <summary>Private post results</summary>
      <p>
        Keep unknown metrics absent. Use zero only when measured. Times need a
        zone.
      </p>
      <Button variant="outline" onClick={() => void send("read")}>
        Load results
      </Button>
      {data && (
        <>
          <Button variant="outline" onClick={() => void send("export")}>
            Export results JSON
          </Button>
          <Analysis
            test={test}
            key={clip?.variant + "-" + data.revision}
            onDraft={onDraft}
            id={id}
            batch={batch}
            variant={clip?.variant}
          />
          <ImportRows id={id} batch={batch} reload={() => void send("read")} />
          <label>
            Posted cut
            <NativeSelect
              value={index}
              onChange={(e) => {
                select(Number(e.target.value));
                set("");
                edit("");
              }}
            >
              {clips.map((c, i) => (
                <option key={i} value={i}>
                  {c.name} · {c.sha256?.slice(0, 8)}
                </option>
              ))}
            </NativeSelect>
          </label>
          {clip && (
            <>
              <video
                controls
                muted
                preload="metadata"
                className="max-h-52"
                src={clip.video}
                aria-label="Posted cut"
              />
              <label>
                Platform
                <Input
                  value={platform}
                  onChange={(e) => platformFor(e.target.value)}
                />
              </label>
              <details key={clip.sha256 + "-" + data.revision}>
                <summary>Record conversions</summary>
                <form className="grid gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const hours = Number(fields.get("hours"));
                  const published = new Date(String(fields.get("published")) + "Z");
                  if (!Number.isFinite(published.getTime())) {
                    tell("Enter the UTC publication time.");
                    return;
                  }
                  const counts = Object.fromEntries(
                    Array.from(fields).filter(([name, value]) => name.startsWith("metric-") && value !== "")
                      .map(([name, value]) => [name.slice(7), Number(value)]),
                  );
                  const end = published.getTime() + hours * 3600000;
                  if (!Object.keys(counts).length || end > Date.now()) {
                    tell("Enter a measured count for a completed window.");
                    return;
                  }
                  void send("create", undefined, {
                    version: 1, id, batch, platform, variant: clip.variant, exportDigest: clip.sha256,
                    post: fields.get("post"), hours, published: published.toISOString(),
                    observed: new Date(end).toISOString(), metrics: counts,
                  });
                }}>
                  <p>Enter cumulative counts at the end of the window. Only include stars directly attributed to this post.</p>
                  <label>Post ID<Input name="post" required maxLength={120} /></label>
                  <label>Published in UTC<Input type="datetime-local" name="published" required /></label>
                  <label>Hours after publication<Input type="number" name="hours" min="1" max="87600" defaultValue={test?.hours ?? 48} required /></label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Object.entries({
                      impressions: "Impressions", views: "Views", clicks: "Clicks",
                      visits: "Visits", downloads: "Downloads", signups: "Signups",
                      attributedStars: "Attributed GitHub stars",
                    }).map(([name, label]) => (
                      <label key={name}>{label}<Input name={"metric-" + name} type="number" min="0" step="1" placeholder="Unknown" /></label>
                    ))}
                  </div>
                  <Button type="submit">Save measured counts</Button>
                </form>
              </details>
              <Button
                variant="outline"
                onClick={() => {
                  edit("");
                  set(
                    show({
                      version: 1,
                      id,
                      batch,
                      variant: clip.variant,
                      exportDigest: clip.sha256,
                      platform,
                      post: "",
                      published: "",
                      observed: "",
                      hours: 48,
                      metrics: {},
                    }),
                  );
                }}
              >
                New observation
              </Button>
            </>
          )}
          <Button
            variant="outline"
            onClick={() => {
              edit("account");
              set(show({ platform, observed: "", stars: 0, forks: 0 }));
            }}
          >
            Account change
          </Button>
          {text && (
            <>
              <Textarea
                aria-label="Observation JSON"
                rows={12}
                value={text}
                onChange={(e) => set(e.target.value)}
              />
              <Button
                onClick={() =>
                  void send(
                    key === "account" ? "account" : key ? "correct" : "create",
                  )
                }
              >
                {key ? "Save change" : "Record snapshot"}
              </Button>
            </>
          )}
          {data.records.map((s) => (
            <div key={s.key} className="border-t py-2 break-words">
              <strong>
                {s.record.platform} · {s.record.post}
              </strong>
              <p>
                {s.title} · {s.record.observed} · {s.duration}s
              </p>
              <p>{JSON.stringify(s.record.metrics)}</p>
              <Button
                variant="outline"
                onClick={() => {
                  set(show(s.record));
                  edit(s.key);
                }}
              >
                Correct
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (window.confirm("Remove this private observation?"))
                    void send("remove", s.key);
                }}
              >
                Remove
              </Button>
            </div>
          ))}
          <p>Account changes · {JSON.stringify(data.accountDeltas)}</p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
function ImportRows({
  id,
  batch,
  reload,
}: {
  id: string;
  batch: string;
  reload: () => void;
}) {
  const [text, set] = React.useState(""),
    [mapping, map] = React.useState("[]"),
    [correct, allow] = React.useState(false),
    [preview, report] =
      React.useState<Awaited<ReturnType<typeof importResults>>>(),
    [error, tell] = React.useState("");
  async function run(apply: boolean) {
    try {
      tell("");
      const result = await growth<Awaited<ReturnType<typeof importResults>>>({
        action: "import",
        id,
        batch,
        text,
        format: /^\s*[[{]/.test(text) ? "json" : "csv",
        mapping: JSON.parse(mapping),
        policy: correct ? "correct" : "reject",
        ...(apply
          ? { accept: preview?.accept, revision: preview?.revision }
          : {}),
      });
      report(result);
      if (result.applied) reload();
    } catch (e) {
      tell(String(e));
    }
  }
  return (
    <details onChange={() => report(undefined)}>
      <summary>Import CSV or JSON</summary>
      <Textarea
        aria-label="Result rows"
        placeholder="Paste CSV or JSON here"
        value={text}
        onChange={(e) => {
          set(e.target.value);
          report(undefined);
        }}
      />
      <label>
        Map rows to cuts or existing posts · row, variant, exportDigest or post
        <Textarea
          value={mapping}
          onChange={(e) => {
            map(e.target.value);
            report(undefined);
          }}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={correct}
          onChange={(e) => allow(e.target.checked)}
        />{" "}
        Replace conflicting snapshots
      </label>
      <Button variant="outline" onClick={() => void run(false)}>
        Preview import
      </Button>
      {preview && (
        <>
          <pre className="break-all whitespace-pre-wrap">{show(preview)}</pre>
          {preview.accept && !preview.applied && (
            <Button onClick={() => void run(true)}>Apply reviewed rows</Button>
          )}
        </>
      )}
      <Button
        variant="outline"
        onClick={async () => {
          try {
            download(
              "private-results.csv",
              (
                await growth<{ csv: string }>({
                  action: "results",
                  id,
                  operation: "export",
                })
              ).csv,
            );
          } catch (e) {
            tell(String(e));
          }
        }}
      >
        Export CSV
      </Button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
function Analysis({
  id,
  batch,
  variant,
  test,
  onDraft,
}: {
  test?: Test;
  onDraft: Draft;
  id: string;
  batch: string;
  variant?: string;
}) {
  const [data, display] = React.useState<ReturnType<typeof insights>>(),
    [spec, plan] = React.useState<{
      revision: string;
      spec: unknown;
      issues: string[];
    }>(),
    [error, tell] = React.useState(""),
    [paired, limitToTest] = React.useState(Boolean(test)),
    [factor, chooseFactor] = React.useState("reaction"),
    [drafting, wait] = React.useState(false),
    [axis, change] = React.useState('{"opening":["Where did my note go?"]}');
  return (
    <details className="space-y-2">
      <summary>Compare windows and plan a follow-up</summary>
      <form
        className="grid gap-2"
        onChange={() => { display(undefined); plan(undefined); }}
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          try {
            tell("");
            display(
              await growth<ReturnType<typeof insights>>({
                action: "insights",
                id,
                ...fields,
                ...(paired && test ? { pair: test.pair, group: "format" } : {}),
                hours: Number(fields.hours),
              }),
            );
          } catch (e) {
            tell(String(e));
          }
        }}
      >
        {test && <label>
          <input type="checkbox" checked={paired} onChange={(e) => limitToTest(e.target.checked)} /> Compare only A and B in this {test.factor} test
        </label>}
        <label>
          First hours
          <Input type="number" name="hours" min="1" defaultValue={test?.hours ?? 48} />
        </label>
        {Object.entries({
          group: [
            "format",
            "experiment",
            "source",
            "platform",
            "opening",
            "reaction",
            "voice",
            "duration",
            "variant",
          ],
          numerator: ["clicks", "visits", "downloads", "signups", "attributedStars"],
          denominator: ["impressions", "views", "clicks", "visits", "downloads"],
          sort: ["rate", "views", "impressions", "sample"],
        }).map(([k, options]) => (
          <label key={k}>
            {k}
            <NativeSelect name={k} disabled={paired && k === "group"}
              defaultValue={k === "numerator" ? test?.metric.split("/")[0] :
                k === "denominator" ? test?.metric.split("/")[1] : undefined}>
              {options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </NativeSelect>
          </label>
        ))}
        <Button type="submit">Compare results</Button>
      </form>
      {data && (
        <>
          <p>{data.formula}</p>
          {data.cohorts.some((c) => c.leader) && (
            <label>Keep the leading cut and change only
              <NativeSelect disabled={drafting} value={factor} onChange={(e) => chooseFactor(e.target.value)}>
                <option value="reaction">Reaction</option>
                <option value="camera">Camera</option>
                <option value="voice">Voice speed</option>
              </NativeSelect>
            </label>
          )}
          {data.cohorts.map((c) => (
            <div key={c.platform + c.source}>
              <strong>{c.platform}</strong>
              {c.source && <p>Source {c.source.slice(0, 8)} · {c.reason ?? "Leading observed rate shown first"}</p>}
              {c.remaining && <p>Posts still needed · {c.remaining.map((r) => r.option + " " + r.needed).join(" · ")}</p>}
              {c.groups.map((s) => (
                <p key={s.name} className="break-all">
                  {s.format ? s.format.label + " · " + s.name.slice(0, 8) : s.name} · {s.conversions} / {s.denominator} · {s.rate?.toFixed(2)}
                  % · {s.sample} posts · {s.flags.join(", ")}
                </p>
              ))}
              {c.leader && (
                <Button disabled={drafting} type="button" onClick={async () => {
                  tell("");
                  wait(true);
                  try {
                    const next = await growth<NonNullable<typeof spec>>({
                      action: "replicate", query: data.query, revision: data.revision,
                      platform: c.platform, source: c.source, variant: c.leader?.variant, factor,
                    });
                    onDraft(show(next.spec), next.revision);
                  } catch (e) {
                    tell(String(e));
                  } finally {
                    wait(false);
                  }
                }}>
                  {drafting ? "Preparing draft…" : "Draft variations from leader"}
                </Button>
              )}
            </div>
          ))}
          {!data.cohorts.length && <p>No matching measurements. {paired && "Collect 3 posts for A and 3 for B on the same platform."} Check the measurement window and missing counts.</p>}
          <details>
            <summary>
              Raw counts and exclusions ({data.excluded.length})
            </summary>
            <pre className="break-all whitespace-pre-wrap">{show(data)}</pre>
          </details>
          <Button onClick={() => download("insights.json", show(data))}>
            Save comparison JSON
          </Button>
        </>
      )}
      {variant && (
        <>
          <label>
            One factor against the posted cut
            <Textarea
              value={axis}
              onChange={(e) => {
                change(e.target.value);
                plan(undefined);
              }}
            />
          </label>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                tell("");
                plan(
                  await growth<NonNullable<typeof spec>>({
                    action: "follow",
                    id,
                    batch,
                    variant,
                    axes: JSON.parse(axis),
                  }),
                );
              } catch (e) {
                tell(String(e));
              }
            }}
          >
            Plan follow-up
          </Button>
          {spec && (
            <>
              <pre className="break-all whitespace-pre-wrap">{show(spec)}</pre>
              <Button onClick={() => onDraft(show(spec.spec), spec.revision)}>
                Edit in Variations
              </Button>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
