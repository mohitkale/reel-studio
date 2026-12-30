"use client";

import * as React from "react";
import { z } from "zod";
import { DirectorList } from "@/components/director-list";
import { MotionFlowControl } from "@/components/motion-flow";
import { motionFlowSchema } from "@/video/motion-flow";
import { Variations } from "./variations";
import { Remix } from "./remix";
import { CharacterImport } from "./character-import";
import { ArtBrowser } from "./art-browser";
import { DirectionPanel } from "./direction-panel";
import { isRoutineExample, stickExamples } from "@/series/stick-examples";
import { StickEditor } from "./stick-editor";
import { PhysicsEditor } from "./physics-editor";
import { WorldEditor } from "./world-editor";
import { CafeEditor } from "./cafe-editor";
import { PromoControls } from "./promo-controls";
import { MarketingEditor } from "./marketing-editor";
import { SitePromoEditor } from "./site-promo-editor";
import marketingStarter from "../../../examples/series/growth/marketing.json";
import { promoExamples } from "@/series/promo-examples";
import { promoSchema } from "@/series/promo";
import { performances } from "@/series/reaction";
import { useRouter } from "next/navigation";
import { SERIES_FORMATS } from "@/series/catalog";
import { NativeSelect } from "@/components/ui/native-select";
import { apiGet, apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { runSeriesCompile } from "@/library/series-compile";
type Report = Awaited<ReturnType<typeof runSeriesCompile>>;

// Parse only the fields this control owns. Keep unfinished authoring JSON intact.
const stageMotion = z.looseObject({ reduced: z.boolean().optional() });
const flowSource = z.looseObject({
  version: z.literal(1),
  motionFlow: motionFlowSchema.optional(),
  reduceMotion: z.boolean().optional(),
  pack: z.looseObject({
    id: z.string(),
    world: stageMotion.optional(),
    cafe: stageMotion.optional(),
  }),
});

export function CompilePanel({
  id,
  source,
  onSaved,
}: {
  id?: string;
  source?: unknown;
  onSaved?: (episode: unknown) => void;
}) {
  const router = useRouter();
  const key = React.useId();
  const [input, setInput] = React.useState(
    source ? JSON.stringify(source, null, 2) : "",
  );
  const [report, setReport] = React.useState<Report>();
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [cutInfo, setCutInfo] = React.useState("");
  const [channelStatus, setChannelStatus] = React.useState("");
  const requestKey = React.useRef<string | undefined>(undefined);
  function editStoryboard(text: string) {
    setInput(text);
    setReport(undefined);
    setError("");
    setCutInfo("");
    requestKey.current = undefined;
  }
  async function loadStarter(format: string) {
    if (!format) return;
    if (format === "marketing") {
      editStoryboard(JSON.stringify(marketingStarter, null, 2));
      return;
    }
    const stick = stickExamples.find((t) => t.id === format);
    if (stick) {
      setInput(JSON.stringify(stick.board, null, 2));
      setReport(undefined);
      requestKey.current = undefined;
      return;
    }
    const promo = Object.entries(promoExamples).find(
      ([key]) => format === "promo-" + key,
    );
    if (promo) {
      setInput(JSON.stringify(promo[1], null, 2));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { formats } = await apiGet<{
        formats: Array<{ sampleJson: unknown }>;
      }>(
        "/api/series-formats?format=" +
          encodeURIComponent(format) +
          "&schema=true",
      );
      const pack = formats[0];
      if (!pack) throw new Error("Pack example unavailable.");
      setInput(JSON.stringify(pack.sampleJson, null, 2));
      setReport(undefined);
      requestKey.current = undefined;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function run(dryRun: boolean) {
    setError("");
    setBusy(true);
    try {
      let storyboard: unknown = JSON.parse(input);
      if (
        storyboard &&
        typeof storyboard === "object" &&
        "master" in storyboard
      ) {
        if (id) throw new Error("Open a new episode to save an editorial cut.");
        const cut = await apiPost<{
          episode: unknown;
          provenance: unknown;
          diff: unknown;
          warnings: string[];
        }>("/api/series-episodes/start", { cut: storyboard });
        setCutInfo(
          JSON.stringify(
            {
              provenance: cut.provenance,
              diff: cut.diff,
              warnings: cut.warnings,
            },
            null,
            2,
          ),
        );
        storyboard = cut.episode;
      }
      requestKey.current ??= crypto.randomUUID();
      const response = await apiPost<Report>("/api/series-episodes/start", {
        storyboard,
        dryRun,
        ...(id
          ? { id, revision: dryRun ? undefined : report?.revision }
          : dryRun
            ? {}
            : { requestKey: requestKey.current }),
      });
      setReport(response);
      if (!dryRun && "id" in response) {
        if (onSaved) onSaved(response.episode);
        else router.push("/series/" + response.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const board = React.useMemo(() => {
    try {
      return flowSource.safeParse(JSON.parse(input)).data;
    } catch {
      return undefined;
    }
  }, [input]);
  const sceneKeys = React.useMemo(() => {
    if (
      !id ||
      !source ||
      typeof source !== "object" ||
      !("scenes" in source) ||
      !Array.isArray(source.scenes)
    )
      return [];
    return source.scenes.map((scene, i) =>
      typeof scene?.staging?.key === "string"
        ? String(scene.staging.key)
        : "s" + String(i + 1).padStart(2, "0"),
    );
  }, [id, source]);
  return (
    <div className="grid gap-2">
      {id && !!source && <Variations key={"v" + id} id={id} />}
      {id && !!source && <Remix key={id} from={id} />}
      {!id && !input.trim() && (
        <NativeSelect
          aria-label="Start from a pack example"
          value=""
          disabled={busy}
          onChange={(e) => void loadStarter(e.target.value)}
        >
          <option value="">Choose a pack example or paste JSON</option>
          <option value="marketing">Marketing Studio · Creator campaign and clips</option>
          <optgroup label="Stickman and illustrated stories">
            {stickExamples.map((t) => (
              <option key={t.id} value={t.id}>
                {isRoutineExample(t.id) ? "Dance & action" :
                  t.id==="extra-foam" || t.id==="special-delivery" || t.id==="they-need-the-box" ? "Storytime" :
                  "world" in t.board.pack ? "Illustrated world" : "cafe" in t.board.pack ? "Illustrated café" : "Stickman · " + t.board.pack.stickLook} · {t.board.title}
              </option>
            ))}
          </optgroup>
          {Object.entries(promoExamples).map(([key, board]) => (
            <option key={key} value={"promo-" + key}>
              Promo · {board.title}
            </option>
          ))}
          {SERIES_FORMATS.filter((f) => f.compiler).map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </NativeSelect>
      )}
      {board && !board.pack.sitePromo && !board.pack.promo && board.pack.id !== "cinematic-edits" && (
        <div className="flex flex-wrap items-center gap-2">
          <MotionFlowControl
            wholeVideo
            value={board.motionFlow}
            disabled={busy}
            reason={board.reduceMotion || board.pack.motion === "reduced" || board.pack.world?.reduced ||
              board.pack.cafe?.reduced ? "Reduced motion" : undefined}
            onChange={(motionFlow) => editStoryboard(JSON.stringify({ ...board, motionFlow }, null, 2))}
          />
          <span className="text-muted-foreground text-xs">
            {board.motionFlow === "auto" ? "Plan framing, camera moves, cuts and sound around the story." :
              board.motionFlow === "smooth" ? "Ease into changes and hold the subject in frame." :
              board.motionFlow === "punchy" ? "Use brisk cuts and short accents." :
                "Use the pack’s original timing."} Locked scenes keep their direction.
          </span>
        </div>
      )}
      <SitePromoEditor input={input} busy={busy} saved={!!id} onEdit={editStoryboard} />
      <MarketingEditor input={input} busy={busy} saved={!!id} onEdit={editStoryboard} />
      <StickEditor input={input} busy={busy} onEdit={editStoryboard} />
      <CafeEditor input={input} busy={busy} onEdit={editStoryboard} />
      <WorldEditor episodeId={id} input={input} busy={busy} onEdit={editStoryboard} />
      <PhysicsEditor input={input} busy={busy} onEdit={editStoryboard} />
      <PromoControls
        id={id}
        input={input}
        report={report}
        busy={busy}
        reset={source ? JSON.stringify(source, null, 2) : ""}
        onEdit={(text) => {
          setInput(text);
          setReport(undefined);
          setError("");
          requestKey.current = undefined;
        }}
      />
      <Label htmlFor={key}>
        {id ? "Storyboard JSON" : "Storyboard or cut JSON"}
      </Label>
      <Textarea
        id={key}
        value={input}
        disabled={busy}
        onChange={(e) => {
          setInput(e.target.value);
          setCutInfo("");
          setReport(undefined);
          setError("");
          requestKey.current = undefined;
        }}
        className="h-52 font-mono text-xs"
        spellCheck={false}
      />
      <div className="flex gap-2">
        <Button
          disabled={busy || !input.trim()}
          variant="outline"
          onClick={() => void run(true)}
        >
          Preview compilation
        </Button>
        <Button disabled={busy || !report} onClick={() => void run(false)}>
          {id ? "Apply compilation" : "Save episode"}
        </Button>
      </div>
      {cutInfo && (
        <details>
          <summary>Source-to-cut changes</summary>
          <pre className="max-h-60 overflow-auto text-xs">{cutInfo}</pre>
        </details>
      )}
      <CharacterImport
        input={input}
        onEdit={(text) => {
          setInput(text);
          setReport(undefined);
          setError("");
          requestKey.current = undefined;
        }}
      />
      <ArtBrowser
        input={input}
        onEdit={(text) => {
          setInput(text);
          setReport(undefined);
          setError("");
          requestKey.current = undefined;
        }}
      />
      {id &&
        onSaved &&
        sceneKeys.length > 0 &&
        input === JSON.stringify(source, null, 2) && (
          <DirectionPanel
            id={id}
            scenes={sceneKeys}
            onSaved={(json) => {
              const result = json as { authoring: { source: unknown } };
              setInput(JSON.stringify(result.authoring.source, null, 2));
              setReport(undefined);
              onSaved(json);
            }}
          />
        )}
      {error && <p role="alert">{error}</p>}
      {report && (
        <div role="status">
          <p>
            {report.diff.length} scene changes · {report.duration.toFixed(1)}{" "}
            seconds estimated
          </p>
          <ul>
            {report.diff.map((d) => (
              <li key={d.scene}>
                {d.scene} · {d.change}
              </li>
            ))}
          </ul>
          {report.director && <DirectorList rows={report.director} />}
          {board?.motionFlow && !report.director && !report.motionFlow?.length && (
            <p className="text-muted-foreground text-sm">
              No automatic movement applied. Check reduced motion, locked scenes and custom shot direction.
            </p>
          )}
          {report.motionFlow && (
            <details className="my-2 text-sm">
              <summary className="cursor-pointer">Motion flow · {report.motionFlow.length} scenes</summary>
              {report.motionFlow.map((row) => (
                <p key={row.scene}>{row.scene} · {row.flow} · {row.move}</p>
              ))}
            </details>
          )}
          {report.promo && (
            <details>
              <summary>Demo timing, required fields and reactions</summary>
              <p>{Object.keys(promoSchema.shape).join(", ")}</p>
              <p>{performances.map((p) => p.id).join(", ")}</p>
              <pre className="whitespace-pre-wrap">
                {JSON.stringify(report.promo, null, 2)}
              </pre>
            </details>
          )}
          {report.opening && (
            <details>
              <summary>
                Opening · {report.opening.style} · {report.opening.id}
              </summary>
              <pre className="max-h-64 overflow-auto text-xs whitespace-pre-wrap">
                {JSON.stringify(
                  { ...report.opening.diff, ...report.openingReview },
                  null,
                  2,
                )}
              </pre>
            </details>
          )}
          {report.routines?.map(r=>(
            <details key={r.scene} className="rounded-md border p-3">
              <summary>{r.scene} · {r.beats} beats at {r.bpm} BPM · {r.seconds.toFixed(2)} s</summary>
              <ol className="grid max-h-60 gap-1 overflow-auto text-sm tabular-nums">
                {r.moves.map(m=><li key={m.at}>{m.seconds.toFixed(2)} s · {m.step} · {m.beats} beats · {m.hold}</li>)}
              </ol>
            </details>
          ))}
          {report.cafeShots && (
            <details>
              <summary>{report.illustratedStage === "world" ? "Illustrated world" : "Illustrated café"} · {report.cafeShots.length} planned shots</summary>
              <ol className="grid max-h-64 gap-2 overflow-auto text-sm">
                {report.cafeShots.map(shot => (
                  <li key={shot.id}>
                    <strong>{shot.start.toFixed(1)}s · {shot.camera}</strong>
                    {" · "}{shot.actor}
                    {shot.actions?.length ? " · " + shot.actions.map(cue => cue.action).join(", ") : ""}
                  </li>
                ))}
              </ol>
            </details>
          )}
          {report.soundCues && (
            <details>
              <summary>Retained and suppressed sound cues</summary>
              <pre className="max-h-64 overflow-auto text-xs whitespace-pre-wrap">
                {JSON.stringify(report.soundCues, null, 2)}
              </pre>
            </details>
          )}
          {report.animationReview && (
            <details className="rounded-md border p-3 text-sm">
              <summary>
                Animation review · {report.animationReview.length} findings
              </summary>
              {!report.animationReview.length && (
                <p>No staging risks found in the draft.</p>
              )}
              {report.animationReview.map((f, i) => (
                <div className="mt-2 grid gap-1" key={i}>
                  <strong>
                    {f.scene} · {f.rule}
                  </strong>
                  <p>
                    {f.observed} {f.unit} · threshold {f.threshold}
                  </p>
                  <code className="break-all">{f.path}</code>
                  <p>{f.suggestion}</p>
                </div>
              ))}
            </details>
          )}
          {report.storyChoices?.length ? (
            <section className="grid gap-1 rounded-md border p-3 text-sm">
              <h3 className="font-semibold">Stickman choreography</h3>
              {report.storyChoices.map((c) => (
                <p key={c.scene}>
                  <strong>
                    {c.scene} · {c.story ?? "Original staging"}
                  </strong>{" "}
                  {c.reason}
                </p>
              ))}
            </section>
          ) : null}
          {report.reactionGuide && (
            <details>
              <summary>Reaction schema and compatible characters</summary>
              <p>{report.reactionGuide.compatibleStyles.join(", ")}</p>
              <pre className="max-h-64 overflow-auto text-xs whitespace-pre-wrap">
                {JSON.stringify(report.reactionGuide.schema, null, 2)}
              </pre>
            </details>
          )}
          {report.reactions?.map((plan) => (
            <details key={plan.scene}>
              <summary>
                Reaction · {plan.scene} · {plan.id} · {plan.duration}s
              </summary>
              <pre className="max-h-72 overflow-auto text-xs whitespace-pre-wrap">
                {JSON.stringify(plan, null, 2)}
              </pre>
            </details>
          ))}
          {report.slotChanges.map((s) => (
            <p key={s.scene}>
              {s.scene} · {s.before?.file ?? s.before?.fallback ?? "Empty slot"}{" "}
              → {s.after?.file ?? s.after?.fallback ?? "Empty slot"}
            </p>
          ))}
          {report.geography?.map((item) => (
            <details
              className="space-y-1 rounded-md border p-2"
              key={item.scene + "-" + item.element}
            >
              <summary className="cursor-pointer font-medium">
                Map plan · {item.scene} · {item.start}s · {item.duration}s long
              </summary>
              <p className="text-muted-foreground text-xs">
                Draft cues are seconds into this scene. Coordinates are
                longitude, latitude.
              </p>
              <pre className="bg-muted max-h-72 overflow-auto rounded p-2 text-xs wrap-anywhere whitespace-pre-wrap">
                {JSON.stringify(item, null, 2)}
              </pre>
            </details>
          ))}
          {report.sources && (
            <details>
              <summary>
                Source bibliography ({report.sources.bibliography.length})
              </summary>
              <ol>
                {report.sources.bibliography.map((s) => (
                  <li key={JSON.stringify([s.sourceId, s.excerptId])}>
                    {s.title} · {s.author} {s.date} <q>{s.excerpt}</q>
                  </li>
                ))}
              </ol>
            </details>
          )}
          {report.dataStories?.map((chart, i) => (
            <details key={i}>
              <summary>Chart data · {chart.scene}</summary>
              <p>
                {chart.origin} · {chart.assumptions}
              </p>
              <table>
                <thead>
                  <tr>
                    {["Period", "Series", "Value", "Source row or tick"].map(
                      (k) => (
                        <th key={k}>{k}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {chart.rows.map((row) => (
                    <tr key={row.period + "-" + row.name}>
                      <th>{row.period}</th>
                      <td>{row.name}</td>
                      <td>
                        {row.value === null
                          ? "No observation"
                          : row.value + " " + chart.unit}
                      </td>
                      <td>{row.ref}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ))}
          {report.experiments?.map((r, i) => (
            <details key={i}>
              <summary>Experiment results · {r.scene}</summary>
              <p>{r.assumptions}</p>
              <p>
                {r.events.length} events · {r.intervention}. Event hash{" "}
                {r.eventHash}, metric hash {r.metricHash}.
              </p>
              <table>
                <thead>
                  <tr>
                    {["Tick", ...r.labels].map((l) => (
                      <th key={l}>{l}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.series.map((row) => (
                    <tr key={row.tick}>
                      <th>{row.tick}</th>
                      {row.values.map((v, j) => (
                        <td key={j}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ))}
          {report.channel && (
            <details>
              <summary>
                Channel · {report.channel.profile.name} · revision{" "}
                {report.channel.profile.revision}
              </summary>
              <pre className="max-h-60 overflow-auto text-xs">
                {JSON.stringify(
                  {
                    effective: report.channel.effective,
                    continuation: report.channel.continuation,
                  },
                  null,
                  2,
                )}
              </pre>
              <Button
                disabled={busy}
                variant="outline"
                onClick={async () => {
                  setBusy(true);
                  setChannelStatus("");
                  try {
                    await apiPost("/api/series-episodes/start", {
                      channel: {
                        action: "save",
                        profile: report.channel!.profile,
                      },
                    });
                    setChannelStatus(
                      "Saved channel revision " +
                        report.channel!.profile.revision,
                    );
                  } catch (e) {
                    setError(e instanceof Error ? e.message : String(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save channel revision
              </Button>
              <p role="status">{channelStatus}</p>
            </details>
          )}
          {report.childReview && (
            <section aria-label="Preschool review">
              <h3>Preschool review</h3>
              <p>
                {report.childReview.ok
                  ? "Automated checks passed."
                  : report.childReview.findings.length + " items to review."}
              </p>
              <ul>
                {report.childReview.findings.map((f, i) => (
                  <li key={i}>
                    {f.scene} · {f.rule} · {f.path} · {f.suggestion}
                  </li>
                ))}
              </ul>
              <ul>
                {report.childReview.manual.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </section>
          )}
          {[...report.defaults, ...report.warnings].map((text, i) => (
            <p key={i}>{text}</p>
          ))}
          <details>
            <summary>Expanded episode JSON</summary>
            <pre className="max-h-60 overflow-auto text-xs">
              {JSON.stringify(report.episode, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}
