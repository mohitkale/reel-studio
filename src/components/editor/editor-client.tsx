"use client";
import { directReel } from "@/video/visual-director";
import { DirectorList } from "@/components/director-list";
import { MotionFlowControl } from "@/components/motion-flow";
import { usePresenterTrack } from "@/hooks/presenter";
import { ProductProofPanel } from "./product-proof-panel";
import { EditorialReviewPanel } from "./editorial-review-panel";
import { EditorialScriptPanel } from "./editorial-script-panel";
import { LanguageVersions } from "@/components/studio/language-versions";
import { EditHistory } from "./edit-history";
import { sequenceConfigFor } from "@/video/sequence-direction";

import { SubjectRegistryDialog } from "./subject-registry-dialog";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Video,
  Loader2,
  Sparkles,
  Undo2,
  Braces,
  ChevronDown,
  Eye,
  EyeOff,
  BarChart2,
  Gauge,
  Zap,
  Gem,
  Clapperboard,
} from "lucide-react";

import {
  ORIENTATIONS,
  ORIENTATION_LABELS,
  orientationFromDims,
  type Orientation,
} from "@/lib/orientation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import {
  useScript,
  useAddScene,
  useUpdateScene,
  useDeleteScene,
  useReorderScenes,
  useUndoScript,
  useSetScriptHideText,
  useSetScriptHideProgressBar,
  useSetScriptVisualStyle,
  useProduceReel,
} from "@/hooks/script";
import type { SceneDTO } from "@/lib/dto";
import { useCreateRender, useRenderProgress } from "@/hooks/renders";
import { useBrandKits, useAssignBrandKit } from "@/hooks/brandkits";
import { useHotkey } from "@/hooks/use-hotkeys";
import { normalizeTemplateIdForEngine } from "@/engines/registry";
import { type ReelScene, coverFrames } from "@/video/types";
import {
  ENERGY_META,
  STYLE_META,
  type EnergyId,
  type StyleId,
} from "@/video/visual-style";
import { estimateTimeline } from "@/lib/preview-timeline";
import { resolveReelTimeline } from "@/lib/reel-timeline";
import { resolveSpokenText } from "@/lib/spoken-text";
import { resolveReelSfxCues } from "@/lib/sfx-cues";
import { getSfxClip } from "@/lib/sfx-library";
import { resolveSpokenWordWindows } from "@/lib/spoken-word-windows";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FilmContactSheet } from "./film-contact-sheet";
import { ChapterTimeline } from "@/components/editor/chapter-timeline";
import { SceneList } from "@/components/editor/scene-list";
import { SceneInspector } from "@/components/editor/scene-inspector";
import { semanticStorySource } from "@/production/semantic-direction";
import { MotionDirectionMenu } from "@/components/editor/motion-direction-menu";
import { VisualReviewDialog } from "@/components/editor/visual-review-dialog";
import {
  EnginePlayer,
  type EnginePlayerHandle,
} from "@/components/editor/engine-player";
import { VoiceoverPanel } from "@/components/editor/voiceover-panel";
import { AIEnhanceDialog } from "@/components/editor/ai-enhance-dialog";
import { ScenesJsonDialog } from "@/components/editor/scenes-json-dialog";
import { StoryboardMenu } from "@/components/editor/storyboard-menu";
import { FilmPlanDialog } from "@/components/editor/film-plan-dialog";
import { CoverControl } from "@/components/editor/cover-control";
import { MusicControl } from "@/components/editor/music-control";
import { FactoryDialog } from "@/components/editor/factory-dialog";
import { ChapterDialog } from "@/components/editor/chapter-dialog";
import { CaptionsMenu } from "@/components/editor/captions-menu";
import { Combobox } from "@/components/ui/combobox";
import { HintTooltip } from "@/components/ui/hint-tooltip";
import { QuickProduceStatus } from "@/components/production/quick-produce-status";

/** Sentinel stored when the user explicitly clears the take (vs. never choosing). */
const TAKE_CLEARED = "__cleared__";
const takeKey = (scriptId: string) => `reel-studio:selected-take:${scriptId}`;

export function EditorClient({
  scriptId,
  productionJobId = null,
}: {
  scriptId: string;
  productionJobId?: string | null;
}) {
  const router = useRouter();
  const { data: script, isLoading, isError, error } = useScript(scriptId);
  // A video with a presenter shows it in the live preview, moved by the narration.
  const presenter = usePresenterTrack(
    scriptId,
    Boolean(script?.brandTokens.presenter),
    `${script?.takes[0]?.id ?? ""}:${script?.captionTracks?.[0]?.updatedAt ?? ""}`,
  );

  const addScene = useAddScene(scriptId);
  const updateScene = useUpdateScene(scriptId);
  const [historyRevision, setHistoryRevision] = React.useState(0);
  const deleteScene = useDeleteScene(scriptId);
  const reorder = useReorderScenes(scriptId);
  const createRender = useCreateRender();
  const undoScript = useUndoScript(scriptId);
  const setHideText = useSetScriptHideText(scriptId);
  const setHideProgressBar = useSetScriptHideProgressBar(scriptId);
  const setVisualStyle = useSetScriptVisualStyle(scriptId);
  const produceReel = useProduceReel(scriptId);
  const { data: brandKits = [] } = useBrandKits();
  const assignBrandKit = useAssignBrandKit();
  const [produceLabel, setProduceLabel] = React.useState<string | null>(null);

  const [selectedSceneId, setSelectedSceneId] = React.useState<string | null>(
    null,
  );
  // Take selection persists per-script across refreshes (lazy init from
  // localStorage; avoids re-deriving in an effect).
  const [selectedTakeId, setSelectedTakeId] = React.useState<string | null>(
    () => {
      if (typeof window === "undefined") return null;
      const v = window.localStorage.getItem(takeKey(scriptId));
      return v && v !== TAKE_CLEARED ? v : null;
    },
  );
  // When true, user explicitly cleared the take — don't auto-select the first one
  const [takeCleared, setTakeCleared] = React.useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(takeKey(scriptId)) === TAKE_CLEARED;
  });
  const [previewMode, setPreviewMode] = React.useState<"scene" | "reel">(
    "reel",
  );
  // Editor-only preview fidelity: "draft" omits grain and text blur for smoother
  // scrubbing on lower-end machines. Never affects the final render.
  const [previewQuality, setPreviewQuality] = React.useState<
    "standard" | "draft"
  >("standard");
  const [workspaceTab, setWorkspaceTab] = React.useState("scenes");
  const [safeZones, setSafeZones] = React.useState(false);
  const [aiOpen, setAiOpen] = React.useState(false);
  const [jsonOpen, setJsonOpen] = React.useState(false);
  // Snapshot of scenes taken before an AI enhance — cleared after render or undo
  const [undoSnapshot, setUndoSnapshot] = React.useState<SceneDTO[] | null>(
    null,
  );
  const playerRef = React.useRef<EnginePlayerHandle>(null);
  const pendingShot = React.useRef<number | undefined>(undefined);
  const pendingAnimatic = React.useRef(false);
  const previewCardRef = React.useRef<HTMLDivElement>(null);

  // Inline render progress: track the most recently queued render from this
  // editor session so the toolbar can show live % instead of only a toast +
  // link to /renders. Keep completion/failure visible alongside Export MP4.
  const [activeRender, setActiveRender] = React.useState<{
    id: string;
    label: string;
    progress: number;
    status: string;
  } | null>(null);
  const handleActiveRenderUpdate = React.useCallback(
    (data: { progress: number; status: string }) => {
      setActiveRender((prev) =>
        prev ? { ...prev, progress: data.progress, status: data.status } : prev,
      );
    },
    [],
  );
  const activeRenderIsLive =
    activeRender?.status === "queued" ||
    activeRender?.status === "bundling" ||
    activeRender?.status === "rendering";
  useRenderProgress(
    activeRender && activeRenderIsLive ? activeRender.id : null,
    handleActiveRenderUpdate,
  );

  // Derive early so hotkey handlers can close over up-to-date values via useHotkey's ref pattern.
  // Memoized so `?? []` doesn't hand useMemo hooks below a new array identity every render.
  const scenes = React.useMemo(() => script?.scenes ?? [], [script?.scenes]);
  const effectiveSceneId =
    selectedSceneId && scenes.some((s) => s.id === selectedSceneId)
      ? selectedSceneId
      : (scenes[0]?.id ?? null);
  const selectedScene = scenes.find((s) => s.id === effectiveSceneId) ?? null;

  // Reel input: scene templates + timeline. Memoized (and computed before any
  // early return, per rules of hooks) so the Player only sees a new array
  // reference when a scene actually changes, not on every unrelated re-render.
  const videoEngine = script?.videoEngine ?? "hyperframes";
  const reelScenes: ReelScene[] = React.useMemo(
    () =>
      scenes.map((s) => ({
        id: s.id,
        templateId: normalizeTemplateIdForEngine(videoEngine, s.templateId),
        text: s.text,
        spokenText: s.spokenText ?? undefined,
        emphasis: s.emphasis,
        visual: s.visual,
        background: s.background,
        items: s.items,
        chart: s.chart,
        carouselImages: s.carouselImages,
        role: s.role,
        motion: s.motion,
        direction: s.direction,
        locks: s.locks,
        // Per-scene override wins; otherwise the script-wide default.
        hideText: s.hideText ?? script?.hideText,
        mood: s.mood as ReelScene["mood"],
        order: s.order,
      })),
    [scenes, script?.hideText, videoEngine],
  );
  // Single-scene loop preview so template/text edits animate instantly.
  const selectedReelScene: ReelScene | null = React.useMemo(
    () =>
      selectedScene
        ? {
            id: selectedScene.id,
            templateId: normalizeTemplateIdForEngine(
              videoEngine,
              selectedScene.templateId,
            ),
            text: selectedScene.text,
            spokenText: selectedScene.spokenText ?? undefined,
            emphasis: selectedScene.emphasis,
            visual: selectedScene.visual,
            background: selectedScene.background,
            items: selectedScene.items,
            chart: selectedScene.chart,
            carouselImages: selectedScene.carouselImages,
            role: selectedScene.role,
            motion: selectedScene.motion,
            direction: selectedScene.direction,
            locks: selectedScene.locks,
            hideText: selectedScene.hideText ?? script?.hideText,
            mood: selectedScene.mood as ReelScene["mood"],
            order: selectedScene.order,
          }
        : null,
    [selectedScene, script?.hideText, videoEngine],
  );
  // A take stays valid as long as its spoken text still matches the script
  // (resolveReelTimeline matches by text, so background/template/effect edits
  // never invalidate it). Auto-pick the most recent *usable* take; a take whose
  // script changed falls back to estimated, silent timing instead of producing a
  // broken, desynced timeline.
  const sceneTexts = React.useMemo(() => scenes.map((s) => ({
    id: s.id,
    text: resolveSpokenText(s),
  })), [scenes]);
  const allTakes = React.useMemo(() => script?.takes ?? [], [script?.takes]);
  const usableTakes = React.useMemo(() => allTakes.filter(
    (t) => resolveReelTimeline(sceneTexts, t, t.fps).takeUsable,
  ), [allTakes, sceneTexts]);
  const effectiveTakeId = takeCleared
    ? null
    : selectedTakeId && usableTakes.some((t) => t.id === selectedTakeId)
      ? selectedTakeId
      : (usableTakes[0]?.id ?? null);

  const selectedTake = allTakes.find((t) => t.id === effectiveTakeId) ?? null;
  const fps = selectedTake?.fps ?? script?.fps ?? 30;
  const resolved = React.useMemo(() => resolveReelTimeline(sceneTexts, selectedTake, fps),
    [sceneTexts, selectedTake, fps]);
  const takeUsable = resolved.takeUsable;
  const timeline = resolved.timeline;
  const autoDirector = script?.brandTokens.motionFlow === "auto" && !script.brandTokens.reduceMotion;
  const director = React.useMemo(() => autoDirector ? directReel(reelScenes, timeline, fps) : undefined,
    [autoDirector, reelScenes, timeline, fps]);
  const totalFrames = resolved.totalFrames;
  const audioUrl =
    takeUsable && selectedTake ? selectedTake.audioUrl : undefined;
  const coverFr = coverFrames(fps, !!script?.coverUrl);
  const sfxCues = React.useMemo(
    () =>
      resolveReelSfxCues({
        autoDirector,
        sfxEnabled: script?.sfxEnabled ?? true,
        sfxJson: script?.sfxJson ?? null,
        scenes: script?.scenes,
        videoEngine: script?.videoEngine,
        hideText: script?.hideText,
        spokenWords: resolveSpokenWordWindows(
          script?.captionTracks,
          takeUsable ? selectedTake?.id : null,
          fps,
          script?.scenes.some((scene) =>
            Boolean(scene.direction?.graphic?.presentation),
          ) ?? false,
        ),
        timeline,
        fps,
      }),
    [
      script?.sfxEnabled,
      autoDirector,
      script?.sfxJson,
      script?.scenes,
      script?.videoEngine,
      script?.hideText,
      script?.captionTracks,
      takeUsable,
      selectedTake?.id,
      timeline,
      fps,
    ],
  );

  // Show only accents that made it through cue priority and spacing checks.
  const directorRows = React.useMemo(() => {
    if (!director) return undefined;
    const labels = new Map(reelScenes.map(s => [s.id, s.text]));
    const audible = new Set(sfxCues.filter(c => c.volume > 0).map(c => c.startFrame + "|" + c.url));
    return director.map((shot, i) => {
      const { sceneId: id, startFrame } = timeline[i]!;
      const label = labels.get(id) || id;
      const clip = shot.sound && getSfxClip(shot.sound);
      if (clip) {
        const frame = startFrame + Math.round(shot.land * fps) - Math.round(clip.peakOffsetSeconds * fps);
        if (!audible.has(frame + "|" + clip.url)) return { id, label, shot: { ...shot, sound: undefined } };
      }
      return { id, label, shot };
    });
  }, [director, reelScenes, timeline, sfxCues, fps]);

  function selectTake(id: string) {
    setSelectedTakeId(id);
    setTakeCleared(false);
    if (typeof window !== "undefined")
      window.localStorage.setItem(takeKey(scriptId), id);
  }

  function clearTake() {
    setSelectedTakeId(null);
    setTakeCleared(true);
    if (typeof window !== "undefined")
      window.localStorage.setItem(takeKey(scriptId), TAKE_CLEARED);
  }

  // Editor keyboard shortcuts — hooks must be called unconditionally.
  useHotkey("n", () => addScene.mutate(""), { enabled: !!script });
  useHotkey(
    "j",
    () => {
      const idx = scenes.findIndex((s) => s.id === effectiveSceneId);
      const next = scenes[idx + 1];
      if (next) setSelectedSceneId(next.id);
    },
    { enabled: !!script },
  );
  useHotkey(
    "k",
    () => {
      const idx = scenes.findIndex((s) => s.id === effectiveSceneId);
      const prev = scenes[idx - 1];
      if (prev) setSelectedSceneId(prev.id);
    },
    { enabled: !!script },
  );
  useHotkey(
    "R",
    () => {
      if (!scenes.length || createRender.isPending) return;
      createRender.mutate({
        scriptId,
        voiceTakeId: effectiveTakeId ?? undefined,
      });
    },
    { ctrl: true, shift: true, enabled: !!script },
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        {/* Mirror the real editor: a toolbar row, then 3 equal columns, then the
            full-width voiceover panel. */}
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-8 w-72" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isError || !script) {
    return (
      <Card>
        <CardContent className="text-destructive p-6 text-sm">
          Could not load this script. {(error as Error)?.message}
        </CardContent>
      </Card>
    );
  }

  const sceneBeat = selectedScene
    ? timeline.find((b) => b.sceneId === selectedScene.id)
    : undefined;
  const sceneDuration =
    sceneBeat?.durationFrames ??
    (selectedScene
      ? estimateTimeline(
          [{ id: selectedScene.id, text: resolveSpokenText(selectedScene) }],
          fps,
        ).totalFrames
      : 1);

  function selectScene(id: string) {
    setSelectedSceneId(id);
    const beat = timeline.find((b) => b.sceneId === id);
    if (beat) playerRef.current?.seekTo(beat.startFrame + coverFr);
    else setPreviewMode("scene");
  }

  function handleMove(id: string, direction: -1 | 1) {
    const ids = scenes.map((s) => s.id);
    const idx = ids.indexOf(id);
    const j = idx + direction;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    reorder.mutate(ids);
  }

  const sceneBusy =
    reorder.isPending || addScene.isPending || deleteScene.isPending;

  // Queue a render at the script's native orientation, or repurpose into another
  // format. Multiple formats simply queue several jobs (the server runs them
  // within its concurrency cap). `quality` trades resolution for speed: draft
  // is a near-instant low-fidelity export, high is a crisper final delivery.
  function queueRender(
    orientation?: Orientation,
    quality?: "draft" | "standard" | "high",
  ) {
    createRender.mutate(
      {
        scriptId,
        voiceTakeId: effectiveTakeId ?? undefined,
        ...(orientation ? { orientation } : {}),
        ...(quality && quality !== "standard" ? { quality } : {}),
      },
      {
        onSuccess: (render) => {
          setUndoSnapshot(null); // can't undo after a render
          const labelParts = [
            orientation ? ORIENTATION_LABELS[orientation] : null,
            quality === "draft"
              ? "draft"
              : quality === "high"
                ? "high quality"
                : null,
          ].filter(Boolean);
          const label = labelParts.length ? labelParts.join(" · ") : "Render";
          setActiveRender({
            id: render.id,
            label,
            progress: 0,
            status: render.status,
          });
          toast.success(
            labelParts.length
              ? `Queued ${labelParts.join(" · ")}`
              : "Render queued",
            {
              description: "Track progress on the Renders page.",
              action: {
                label: "View",
                onClick: () => router.push("/renders"),
              },
            },
          );
        },
        onError: (error) =>
          toast.error("Failed to queue render", {
            description: error.message,
          }),
      },
    );
  }

  return (
    <div className="space-y-6">
      {script.editorialWorkflow && (
        <EditorialScriptPanel
          scriptId={scriptId}
          initial={script.editorialWorkflow}
          evidence={script.researchEvidence}
          storyboard={script.editorialStoryboard}
        />
      )}
      <EditorialReviewPanel script={script} onSelect={selectScene} />
      <ProductProofPanel script={script} />
      <FilmContactSheet
        director={director}
        script={script}
        scenes={reelScenes}
        timeline={timeline}
        fps={fps}
        measured={takeUsable}
        onSelect={selectScene}
        onAnimatic={() => {
          pendingAnimatic.current = true;
          setPreviewMode("reel");
          setPreviewQuality("draft");
          if (previewMode === "reel" && previewQuality === "draft") {
            pendingAnimatic.current = false;
            playerRef.current?.seekTo(0);
            playerRef.current?.play();
          }
          previewCardRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }}
      />
      <QuickProduceStatus
        jobId={productionJobId}
        scriptId={scriptId}
        showPreview={false}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground"
            aria-label="Back to projects"
          >
            <HintTooltip label="Back to projects" side="bottom">
              <span className="inline-flex">
                <ArrowLeft className="size-4" />
              </span>
            </HintTooltip>
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg leading-tight font-semibold">
                {script.name}
              </h2>
            </div>
            <p className="text-muted-foreground text-xs">
              {scenes.length} scenes · {script.fps} fps
              {takeUsable ? " · previewing take audio" : " · estimated timing"}
            </p>
          </div>
        </div>
        <Button
          disabled={createRender.isPending || !scenes.length}
          onClick={() => queueRender()}
        >
          <Video className="size-4" /> Export MP4
        </Button>
        {activeRender ? (
          <HintTooltip
            label={`${activeRender.label}: ${activeRender.status} — open Renders page`}
            side="bottom"
          >
            <Link
              href="/renders"
              className="text-muted-foreground hover:text-foreground flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs"
            >
              {activeRenderIsLive && (
                <Loader2 className="size-3.5 shrink-0 animate-spin" />
              )}
              <span className="min-w-0">
                {activeRender.status === "done"
                  ? "MP4 ready — view and download"
                  : activeRender.status === "error"
                    ? "Export failed — view details and retry"
                    : `${activeRender.label}: ${activeRender.status} · ${Math.round(activeRender.progress * 100)}%`}
              </span>
              <span className="bg-muted h-1.5 w-14 overflow-hidden rounded-full">
                <span
                  className="bg-primary block h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(activeRender.progress * 100)}%`,
                  }}
                />
              </span>
            </Link>
          </HintTooltip>
        ) : null}
        {script.visualTheme ? (
          <span className="text-muted-foreground text-xs">
            Theme · {script.visualTheme.name}
          </span>
        ) : null}
        {script.productionPreset ? (
          <MotionDirectionMenu
            selectedId={effectiveSceneId ?? undefined}
            chapters={script.chapterPlan}
            scriptId={scriptId}
            ambition={script.motionPlan?.ambition ?? "expressive"}
            system={script.motionPlan?.system}
            chapterMotifs={script.motionPlan?.chapterMotifs}
            adaptiveRecipes={script.motionPlan?.adaptiveRecipes}
            sequenceDirection={script.motionPlan?.sequenceDirection}
            hasChapters={Boolean(script.chapterPlan)}
            scenes={scenes.map((scene) => ({
              ...scene,
              hideText: scene.hideText ?? script.hideText,
              hasVisualContent: Boolean(scene.visual),
            }))}
            onSelectScene={selectScene}
          />
        ) : null}
        {script.productionPreset && (
          <SubjectRegistryDialog
            scriptId={scriptId}
            subjects={script.motionPlan?.subjectRegistry}
          />
        )}
        <VisualReviewDialog
          scriptId={scriptId}
          scenes={scenes}
          selectedSceneId={effectiveSceneId}
          voiceTakeId={effectiveTakeId ?? undefined}
          sourceKey={JSON.stringify([script, effectiveTakeId])}
          onSelectScene={selectScene}
        />
        {directorRows && (
          <DirectorList
            rows={directorRows}
            onSelect={(id) => {
              if (previewMode !== "reel") {
                pendingShot.current = (timeline.find(b => b.sceneId === id)?.startFrame ?? 0) + coverFr;
                setPreviewMode("reel");
              }
              playerRef.current?.pause();
              selectScene(id);
            }}
          />
        )}
        <details className="w-full rounded-lg border p-3">
          <summary className="cursor-pointer text-sm font-medium">
            Customize video
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <FilmPlanDialog
              scriptId={scriptId}
              voiceTakeId={effectiveTakeId ?? undefined}
            />
            <HintTooltip
              label="Brand kit: colors and @handle on every scene. Star a kit on Brand Kits to make it the default for new projects."
              side="bottom"
            >
              <div className="w-44">
                <Combobox
                  value={script.brandKitId ?? ""}
                  onChange={(v) =>
                    assignBrandKit.mutate({
                      projectId: script.projectId,
                      brandKitId: v || null,
                    })
                  }
                  options={[
                    {
                      value: "",
                      label: brandKits.find((k) => k.isDefault)
                        ? `Default (${brandKits.find((k) => k.isDefault)!.name})`
                        : "Default kit",
                    },
                    ...brandKits.map((k) => ({ value: k.id, label: k.name })),
                  ]}
                  placeholder="Default kit"
                  searchPlaceholder="Search kits…"
                />
              </div>
            </HintTooltip>
            <HintTooltip
              label="Style: the overall look of this video (Bold Hook, Clean Story, Teach Me, Soft Brand)."
              side="bottom"
            >
              <div className="w-36">
                <Combobox
                  value={script.styleId}
                  onChange={(v) =>
                    setVisualStyle.mutate({ styleId: v as StyleId })
                  }
                  options={STYLE_META.map((s) => ({
                    value: s.id,
                    label: s.label,
                  }))}
                  placeholder="Style"
                  searchPlaceholder="Search styles…"
                />
              </div>
            </HintTooltip>
            <HintTooltip
              label="Energy: how fast and punchy cuts and text feel (Calm, Normal, High)."
              side="bottom"
            >
              <div className="w-28">
                <Combobox
                  value={script.energy}
                  onChange={(v) =>
                    setVisualStyle.mutate({ energy: v as EnergyId })
                  }
                  options={ENERGY_META.map((e) => ({
                    value: e.id,
                    label: e.label,
                  }))}
                  placeholder="Energy"
                  searchPlaceholder="Search…"
                />
              </div>
            </HintTooltip>
            <MotionFlowControl
              wholeVideo
              value={script.brandTokens.motionFlow}
              disabled={setVisualStyle.isPending}
              reason={script.lookLocked ? "Look locked" : script.brandTokens.reduceMotion ? "Reduced motion" : undefined}
              onChange={(motionFlow) => setVisualStyle.mutate({ motionFlow: motionFlow ?? null })}
            />
            <FactoryDialog
              scriptId={script.id}
              voiceTakeId={effectiveTakeId ?? undefined}
            />
            <ChapterDialog
              script={script}
              timeline={timeline}
              fps={fps}
              takeId={effectiveTakeId}
              selectedSceneId={effectiveSceneId ?? undefined}
              onSelectScene={selectScene}
            />
            {undoSnapshot && (
              <HintTooltip
                label="Restore scenes to how they were before the last AI change"
                side="bottom"
              >
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={undoScript.isPending}
                  onClick={() =>
                    undoScript.mutate(
                      undoSnapshot.map((s) => ({
                        id: s.id,
                        templateId: s.templateId,
                        text: s.text,
                        spokenText: s.spokenText,
                        emphasis: s.emphasis,
                        visual: s.visual ?? null,
                        background: s.background ?? null,
                        items: s.items,
                        mood: s.mood,
                        musicMood: s.musicMood,
                        chart: s.chart,
                        role: s.role,
                        motion: s.motion,
                        direction: s.direction,
                        assetRefs: s.assetRefs,
                        locks: s.locks,
                        hideText: s.hideText,
                        selectedVoiceClipId: s.selectedVoiceClipId,
                      })),
                      {
                        onSuccess: () => {
                          setUndoSnapshot(null);
                          toast.success("Scenes restored", {
                            description:
                              "Rolled back to the version before AI changes.",
                          });
                        },
                        onError: () => toast.error("Undo failed"),
                      },
                    )
                  }
                >
                  {undoScript.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Undo2 className="size-3.5" />
                  )}
                  Undo AI
                </Button>
              </HintTooltip>
            )}
            <CoverControl scriptId={scriptId} coverUrl={script.coverUrl} />
            <HintTooltip
              label="One-click: attach bundled BGM + SFX, then generate voiceover if missing"
              side="bottom"
            >
              <Button
                size="sm"
                variant="default"
                disabled={produceReel.isPending || scenes.length === 0}
                onClick={() => {
                  setProduceLabel("Soundtrack…");
                  produceReel.mutate(
                    {
                      onProgress: (p) => {
                        if (p.status === "queued")
                          setProduceLabel("Voice queued…");
                        else if (p.status === "synthesizing") {
                          setProduceLabel(
                            `Voice ${p.scene}/${p.sceneCount || "…"}`,
                          );
                        } else if (p.status === "stitching") {
                          setProduceLabel("Stitching…");
                        }
                      },
                    },
                    {
                      onSuccess: (data) => {
                        setProduceLabel(null);
                        const bits = [];
                        if (data.result.musicAttached) bits.push("BGM");
                        if (data.result.sfxAttached) bits.push("SFX");
                        if (
                          data.result.voiceJobId ||
                          data.result.hadVoiceAlready
                        ) {
                          bits.push("VO");
                        }
                        toast.success("Reel produced", {
                          description:
                            bits.length > 0
                              ? `Ready: ${bits.join(" · ")}`
                              : "Soundtrack already in place.",
                        });
                        setPreviewMode("reel");
                      },
                      onError: (e) => {
                        setProduceLabel(null);
                        toast.error(
                          e instanceof Error ? e.message : "Produce failed",
                        );
                      },
                    },
                  );
                }}
              >
                {produceReel.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Clapperboard className="size-3.5" />
                )}
                {produceReel.isPending
                  ? produceLabel || "Producing…"
                  : "Produce reel"}
              </Button>
            </HintTooltip>
            <MusicControl
              scriptId={scriptId}
              musicUrl={script.musicUrl}
              musicVolume={script.musicVolume}
              sfxEnabled={script.sfxEnabled}
              sfxCueCount={sfxCues.length}
              scenes={scenes}
            />
            <HintTooltip
              label={
                script.hideText
                  ? "On-screen text is hidden on all scenes (per-scene overrides still apply)"
                  : "Hide on-screen text on all scenes — show background only"
              }
              side="bottom"
            >
              <Button
                size="sm"
                variant={script.hideText ? "default" : "outline"}
                onClick={() => setHideText.mutate(!script.hideText)}
              >
                {script.hideText ? (
                  <EyeOff className="size-3.5" />
                ) : (
                  <Eye className="size-3.5" />
                )}
                {script.hideText ? "Text hidden" : "Show text"}
              </Button>
            </HintTooltip>
            <HintTooltip
              label={
                script.hideProgressBar
                  ? "Progress bar is hidden on all scenes"
                  : "Show or hide the thin progress bar at the top of each scene"
              }
              side="bottom"
            >
              <Button
                size="sm"
                variant={script.hideProgressBar ? "default" : "outline"}
                onClick={() =>
                  setHideProgressBar.mutate(!script.hideProgressBar)
                }
              >
                <BarChart2 className="size-3.5" />
                {script.hideProgressBar ? "Progress hidden" : "Show progress"}
              </Button>
            </HintTooltip>
            <HintTooltip
              label={
                previewQuality === "draft"
                  ? "Draft preview: lighter effects for smoother scrubbing. Final render is unaffected."
                  : "Switch to a lighter draft preview for smoother scrubbing on slower machines"
              }
              side="bottom"
            >
              <Button
                size="sm"
                variant={previewQuality === "draft" ? "default" : "outline"}
                onClick={() =>
                  setPreviewQuality((q) =>
                    q === "draft" ? "standard" : "draft",
                  )
                }
              >
                <Gauge className="size-3.5" />
                {previewQuality === "draft" ? "Draft preview" : "Full preview"}
              </Button>
            </HintTooltip>
            <HintTooltip
              label="Edit scenes as JSON, load a sample, or copy a prompt for ChatGPT/Claude. Style and Energy stay in the editor toolbar."
              side="bottom"
            >
              <Button
                size="sm"
                variant="outline"
                onClick={() => setJsonOpen(true)}
              >
                <Braces className="size-3.5" />
                JSON
              </Button>
            </HintTooltip>
            <HintTooltip
              label="Export this project as a Storyboard v1 JSON file, or import one as a new project"
              side="bottom"
            >
              <span>
                <StoryboardMenu scriptId={scriptId} />
              </span>
            </HintTooltip>
            <CaptionsMenu
              scriptId={scriptId}
              takeId={effectiveTakeId}
              tracks={script.captionTracks ?? []}
              fps={script.fps}
              disabled={scenes.length === 0}
            />
            <HintTooltip
              label="Rewrite or append scenes with AI storyboarding"
              side="bottom"
            >
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAiOpen(true)}
              >
                <Sparkles className="size-3.5" />
                AI
              </Button>
            </HintTooltip>
            <div className="flex items-center">
              <HintTooltip
                label="Export the reel as MP4 at standard quality"
                side="bottom"
              >
                <Button
                  size="sm"
                  className="rounded-r-none"
                  disabled={createRender.isPending || scenes.length === 0}
                  onClick={() => queueRender()}
                >
                  {createRender.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Video className="size-3.5" />
                  )}
                  Render
                </Button>
              </HintTooltip>
              <DropdownMenu>
                <HintTooltip
                  label="Render options — draft, high quality, or other formats"
                  side="bottom"
                >
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      className="border-l-primary-foreground/20 rounded-l-none border-l px-1.5"
                      disabled={createRender.isPending || scenes.length === 0}
                      aria-label="Render in another format"
                    >
                      <ChevronDown className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                </HintTooltip>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Speed / quality</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => queueRender(undefined, "draft")}
                  >
                    <Zap className="size-3.5" />
                    Quick draft (fastest, lower res)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => queueRender(undefined, "high")}
                  >
                    <Gem className="size-3.5" />
                    High quality (slower, sharper)
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Repurpose to format</DropdownMenuLabel>
                  {ORIENTATIONS.map((o) => (
                    <DropdownMenuItem key={o} onClick={() => queueRender(o)}>
                      {ORIENTATION_LABELS[o]}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => ORIENTATIONS.forEach((o) => queueRender(o))}
                  >
                    All formats
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </details>
      </div>
      {/* The center column (player) defines the row height; the side panels are
          stretched to match it and scroll internally. Their content is absolutely
          positioned so it never contributes to the grid row height. */}
      <div className="grid min-w-0 items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="order-2 lg:hidden">
          <Tabs value={workspaceTab} onValueChange={setWorkspaceTab}>
            <TabsList className="w-full">
              <TabsTrigger value="scenes">Scenes</TabsTrigger>
              <TabsTrigger value="design">Script & design</TabsTrigger>
              <TabsTrigger value="audio">Audio</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <Card
          className={`relative order-3 min-h-[24rem] min-w-0 overflow-hidden lg:order-none lg:block ${workspaceTab === "scenes" ? "" : "hidden"}`}
        >
          <div className="absolute inset-0 overflow-hidden p-3">
            <SceneList
              scenes={scenes}
              selectedId={effectiveSceneId}
              onSelect={selectScene}
              onAdd={() => addScene.mutate("")}
              onMove={handleMove}
              onDelete={(id) => deleteScene.mutate(id)}
              busy={sceneBusy}
            />
          </div>
        </Card>

        <Card
          ref={previewCardRef}
          className="order-first min-w-0 lg:order-none"
        >
          <CardContent className="p-4">
            <Tabs
              value={previewMode}
              onValueChange={(v) => setPreviewMode(v as "scene" | "reel")}
            >
              <TabsList className="mb-3 w-full">
                <TabsTrigger value="scene" className="flex-1">
                  This scene
                </TabsTrigger>
                <TabsTrigger value="reel" className="flex-1">
                  Full reel
                </TabsTrigger>
              </TabsList>

              <label className="mb-2 flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={safeZones}
                  onChange={(event) => setSafeZones(event.target.checked)}
                />
                Show safe zones (preview only)
              </label>
              <div className="relative">
                <TabsContent value="scene">
                  {selectedReelScene ? (
                    <EnginePlayer
                      key={selectedReelScene.id}
                      safeZones={safeZones}
                      onSelectScene={(id) => {
                        selectScene(id);
                        setWorkspaceTab("design");
                      }}
                      videoEngine={videoEngine}
                      scenes={[selectedReelScene]}
                      previewShot={sceneBeat && director?.[timeline.indexOf(sceneBeat)]}
                      storySource={semanticStorySource(scenes)}
                      timeline={[
                        {
                          sceneId: selectedReelScene.id,
                          startFrame: 0,
                          durationFrames: sceneDuration,
                        },
                      ]}
                      totalFrames={sceneDuration}
                      fps={fps}
                      width={script.width}
                      height={script.height}
                      loop
                      tokens={script.brandTokens}
                      hideProgressBar={script.hideProgressBar}
                      previewQuality={previewQuality}
                      styleId={script.styleId}
                      energy={script.energy}
                      preset={script.productionPreset}
                      sequenceDirection={sequenceConfigFor(script.motionPlan)}
                    />
                  ) : (
                    <EnginePlayer
                      safeZones={safeZones}
                      onSelectScene={(id) => {
                        selectScene(id);
                        setWorkspaceTab("design");
                      }}
                      videoEngine={videoEngine}
                      scenes={[]}
                      timeline={[]}
                      totalFrames={1}
                      fps={fps}
                      width={script.width}
                      height={script.height}
                      tokens={script.brandTokens}
                      styleId={script.styleId}
                      energy={script.energy}
                      preset={script.productionPreset}
                      sequenceDirection={sequenceConfigFor(script.motionPlan)}
                    />
                  )}
                  <p className="text-muted-foreground mt-3 text-center text-xs">
                    Looping the selected scene. Template and text edits update
                    live.
                  </p>
                </TabsContent>

                <TabsContent value="reel">
                  <EnginePlayer
                    ref={playerRef}
                    onReady={() => {
                      if (pendingShot.current !== undefined) {
                        playerRef.current?.seekTo(pendingShot.current);
                        pendingShot.current = undefined;
                      }
                      if (!pendingAnimatic.current) return;
                      pendingAnimatic.current = false;
                      playerRef.current?.seekTo(0);
                      playerRef.current?.play();
                    }}
                    safeZones={safeZones}
                    onSelectScene={(id) => {
                      selectScene(id);
                      setWorkspaceTab("design");
                    }}
                    videoEngine={videoEngine}
                    scenes={reelScenes}
                    timeline={timeline}
                    totalFrames={totalFrames + coverFr}
                    fps={fps}
                    width={script.width}
                    height={script.height}
                    presenterTrack={presenter.data}
                    audioUrl={audioUrl}
                    musicUrl={script.musicUrl ?? undefined}
                    musicVolume={script.musicVolume}
                    sfxCues={sfxCues}
                    spokenWords={resolveSpokenWordWindows(
                      script.captionTracks,
                      takeUsable ? selectedTake?.id : null,
                      fps,
                      scenes.some((scene) =>
                        Boolean(scene.direction?.graphic?.presentation),
                      ),
                    )}
                    captions={script.captionTracks?.find(
                      (track) => track.enabled,
                    )}
                    loop={false}
                    tokens={script.brandTokens}
                    coverUrl={script.coverUrl ?? undefined}
                    hideProgressBar={script.hideProgressBar}
                    previewQuality={previewQuality}
                    styleId={script.styleId}
                    energy={script.energy}
                    preset={script.productionPreset}
                    sequenceDirection={sequenceConfigFor(script.motionPlan)}
                  />
                  <p className="text-muted-foreground mt-3 text-center text-xs">
                    {takeUsable
                      ? "Playing the selected take with synced captions."
                      : "Estimated preview. Generate a take below for exact, audio-synced timing."}
                  </p>
                </TabsContent>
              </div>
            </Tabs>
          </CardContent>
        </Card>

        <Card
          className={`relative order-4 min-h-[24rem] min-w-0 overflow-hidden lg:order-none lg:block ${workspaceTab === "design" ? "" : "hidden"}`}
        >
          <div className="absolute inset-0 overflow-y-auto p-4">
            {selectedScene ? (
              <SceneInspector
                tokens={script.brandTokens}
                key={`${selectedScene.id}:${historyRevision}`}
                scene={selectedScene}
                storySource={semanticStorySource(scenes)}
                hideTextDefault={script.hideText}
                sceneIndex={scenes.findIndex((s) => s.id === effectiveSceneId)}
                totalScenes={scenes.length}
                onNavigate={(dir) => {
                  const idx = scenes.findIndex(
                    (s) => s.id === effectiveSceneId,
                  );
                  const next = scenes[idx + dir];
                  if (next) selectScene(next.id);
                }}
                onUpdate={(vars) =>
                  updateScene.mutate(vars, {
                    onError: (error) =>
                      toast.error("Could not save scene", {
                        description: error.message,
                      }),
                  })
                }
                onDelete={(id) => deleteScene.mutate(id)}
                saving={updateScene.isPending}
                videoEngine={videoEngine}
                orientation={orientationFromDims(script.width, script.height)}
              />
            ) : (
              <p className="text-muted-foreground text-sm">
                Add a scene to start editing.
              </p>
            )}
          </div>
        </Card>
      </div>

      <EditHistory
        scriptId={scriptId}
        onRestored={() => setHistoryRevision((value) => value + 1)}
      />
      <LanguageVersions scriptId={scriptId} />
      <ChapterTimeline
        plan={script.chapterPlan}
        scenes={scenes}
        timeline={timeline}
        fps={fps}
        selectedId={effectiveSceneId}
        onSelect={selectScene}
        onMove={handleMove}
        busy={sceneBusy}
        measured={takeUsable}
      />

      <Card className={workspaceTab === "audio" ? "" : "hidden lg:block"}>
        <CardContent className="p-4">
          <VoiceoverPanel
            scriptId={scriptId}
            scenes={scenes}
            takes={script.takes}
            voiceClips={script.voiceClips ?? []}
            voiceMode={script.voiceMode ?? "oneshot"}
            selectedTakeId={effectiveTakeId}
            selectedSceneId={selectedSceneId}
            onSelectTake={selectTake}
            onClearTake={clearTake}
            onSelectScene={setSelectedSceneId}
            hasScenes={scenes.length > 0}
          />
        </CardContent>
      </Card>

      <AIEnhanceDialog
        scriptId={scriptId}
        scriptName={script.name}
        scenes={scenes}
        chapterPlan={script.chapterPlan}
        open={aiOpen}
        onOpenChange={setAiOpen}
        onBeforeEnhance={() => setUndoSnapshot([...scenes])}
        onEnhanceSuccess={clearTake}
      />

      <ScenesJsonDialog
        scriptId={scriptId}
        scenes={scenes}
        open={jsonOpen}
        onOpenChange={setJsonOpen}
        videoEngine={videoEngine}
      />
    </div>
  );
}
