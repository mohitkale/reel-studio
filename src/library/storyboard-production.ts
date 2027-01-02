/**
 * One entry point from a Storyboard v1 to a queued production job.
 *
 * `produceFromStoryboard` lints the storyboard, plans it onto the existing scene
 * model, creates the editable project (scenes, stock media, music, sound cues),
 * and queues a single durable job that synthesizes narration, aligns captions,
 * renders and verifies the MP4. REST, MCP and the CLI share this function.
 * The project stays editable in the existing editor.
 */
import {
  EPISODE_LUFS,
  producePodcastFromStoryboard,
} from "@/library/podcast-storyboard-production";
import { createHash, randomUUID } from "node:crypto";

import type { RequestAuthorization } from "@/server/auth";
import { enrichScenePlan } from "@/library/enrich-scene-plan";
import {
  resolveAutomaticSceneMediaBatch,
  type AutomaticMediaDecision,
} from "@/library/automatic-stock-media";
import { getAssets } from "@/library/repositories/assets";
import { getProductionJobByIdempotencyKey } from "@/library/repositories/production-jobs";
import { chapterPlanFromStarts } from "@/production/chapters";
import { PRODUCTION_LIMITS } from "@/production/limits";
import { resolveBrandStings } from "@/library/brand-stings";
import { getBrandKit } from "@/library/repositories/brandkits";
import { createProjectFromPlan } from "@/library/repositories/projects";
import { getScript, updateScript } from "@/library/repositories/scripts";
import { submitProduction } from "@/library/production-service";
import { autoAttachBundledMusic } from "@/library/soundtrack-service";
import {
  ensureSfxCues,
  ensureStingCues,
  setSfxEnabled,
} from "@/library/sfx-service";
import { missingPictureWarnings } from "@/library/missing-pictures";
import { reportStockMediaSelectionUsage } from "@/library/stock-media-usage";
import { MUSIC_LIBRARY, suggestTrackForText } from "@/lib/music-library";
import { getTheme } from "@/video/themes";
import { readClientWork } from "@/library/client-work";
import { campaignFor } from "@/lib/client-work";
import { buildStoryboardSource } from "@/library/project-storyboard";
import type { SceneBackground } from "@/video/types";
import {
  planFromStoryboard,
  type StoryboardProductionPlan,
} from "@/production/storyboard-plan";
import { shareBackdrops } from "@/production/backdrops";
import { getProductionPreset } from "@/production/presets";
import {
  estimateDurationSeconds,
  lintStoryboard,
  type LintResult,
} from "@/storyboard";
import { ProviderError } from "@/providers/voice/types";
import { generateSceneImages } from "@/library/scene-image-generation";
import { getConfig } from "@/server/app-config";
import { imageProviderConfigStore } from "@/server/image-provider-config";
import { createImageProvider } from "@/providers/image/registry";

/** A bed, not a feature: well under the narration (the studio default is 20). */
const STORYBOARD_MUSIC_VOLUME = 12;

export interface ProduceFromStoryboardOptions {
  quality?: "draft" | "standard" | "high";
  /** Resolve and return the plan without creating anything or rendering. */
  dryRun?: boolean;
  /** Produce again even when the same storyboard and options already ran. */
  force?: boolean;
  /** Create the editable project only: no narration, no render, no job. */
  createOnly?: boolean;
  /** Hold the job for approval so the scenes can be looked at first. */
  review?: boolean;
  /** A brand kit for the new project (from a series). Unknown ids are ignored. */
  brandKitId?: string;
  minSeconds?: number;
  maxSeconds?: number;
  auth: RequestAuthorization;
  serverBaseUrl: string;
}

/** Thrown when the storyboard has errors that cannot be repaired. */
export class StoryboardLintError extends Error {
  constructor(readonly lint: LintResult) {
    super("The storyboard has errors that cannot be repaired");
    this.name = "StoryboardLintError";
  }
}

export interface StoryboardPreview {
  director?: import("@/video/visual-director").DirectorRow[];
  dryRun: true;
  hash: string;
  fixes: LintResult["fixes"];
  warnings: LintResult["warnings"];
  plan: Pick<
    StoryboardProductionPlan,
    | "orientation"
    | "music"
    | "voice"
    | "captions"
    | "scenes"
    | "estimatedSeconds"
    | "warnings"
  >;
}

export interface StoryboardProduction {
  dryRun: false;
  /** Set for a podcast episode; `projectId` then holds the podcast id. */
  kind?: "podcast";
  podcastId?: string;
  jobId: string | null;
  projectId: string;
  scriptId: string | null;
  state: string;
  /** True when an earlier identical request was returned instead of a new job. */
  reused: boolean;
  hash: string;
  fixes: LintResult["fixes"];
  warnings: LintResult["warnings"];
  planWarnings: string[];
  estimatedSeconds: number;
}

/** Scene templates that show a picture the storyboard asked for. */
const wantsPicture = (templateId: string) =>
  templateId === "hf-broll" || templateId === "hf-media-split";

/** Stable JSON: object keys sorted, so equal storyboards hash equally. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function storyboardHash(
  storyboard: unknown,
  options: Pick<ProduceFromStoryboardOptions, "quality" | "brandKitId"> & {
    /** The person's end-tag setting changes the video, so it changes the key. */
    endTag?: boolean;
  } = {},
): string {
  return createHash("sha256")
    .update(
      canonical({
        storyboard,
        quality: options.quality ?? "standard",
        ...(options.brandKitId ? { brandKitId: options.brandKitId } : {}),
        ...(options.endTag ? { endTag: true } : {}),
      }),
    )
    .digest("hex");
}

export async function produceFromStoryboard(
  input: unknown,
  options: ProduceFromStoryboardOptions,
): Promise<StoryboardPreview | StoryboardProduction> {
  const linted = lintStoryboard(input, {
    minSeconds: options.minSeconds,
    maxSeconds: options.maxSeconds,
  });
  if (!linted.storyboard) throw new StoryboardLintError(linted);
  const storyboard = linted.storyboard;
  if (storyboard.kind !== "video") {
    // A podcast storyboard makes an audio episode, not a video.
    const hash = storyboardHash(storyboard, {});
    const estimatedSeconds = estimateDurationSeconds(storyboard);
    if (options.dryRun) {
      return {
        dryRun: true,
        hash,
        fixes: linted.fixes,
        warnings: linted.warnings,
        plan: {
          orientation: "portrait",
          music: { mode: "auto" },
          voice: { enabled: true },
          captions: "off",
          scenes: [],
          estimatedSeconds,
          warnings: [
            `Podcast episode: ${storyboard.speakers.length} speaker(s), ${storyboard.turns.length} turns; mastered to ${EPISODE_LUFS} LUFS`,
          ],
        } as unknown as StoryboardPreview["plan"],
      };
    }
    const made = await producePodcastFromStoryboard(storyboard);
    return {
      dryRun: false,
      kind: "podcast",
      podcastId: made.podcastId,
      jobId: made.jobId,
      projectId: made.podcastId,
      scriptId: null,
      state: "queued",
      reused: false,
      hash,
      fixes: linted.fixes,
      warnings: linted.warnings,
      planWarnings: [],
      estimatedSeconds,
    };
  }

  const plan = planFromStoryboard(storyboard, {
    knownTrackIds: MUSIC_LIBRARY.map((track) => track.id),
  });
  const quality = options.quality ?? "standard";
  // The person's own setting, off unless they chose it (Settings, or first-run setup).
  const endTag = Boolean((await getConfig()).endTag);
  if (endTag) plan.look = { ...plan.look, endTag: true };
  // A series can name a brand kit; one that no longer exists is ignored.
  const campaign = campaignFor(readClientWork());
  const selectedKit = campaign ? campaign.brandKitId : options.brandKitId;
  const brandKitId =
    selectedKit && (await getBrandKit(selectedKit)) ? selectedKit : undefined;
  const hash = storyboardHash(storyboard, { quality, brandKitId, endTag });
  const fixes = linted.fixes;
  const warnings = linted.warnings;

  if (options.dryRun) {
    const { scenes, orientation, music, voice, captions, estimatedSeconds } =
      plan;
    let director: StoryboardPreview["director"];
    if (storyboard.motionFlow === "auto" && !storyboard.reduceMotion) {
      const { directReel } = await import("@/video/visual-director");
      const { estimateTimeline } = await import("@/lib/preview-timeline");
      const inputs = plan.scenePlan.scenes.map((s, index) => ({
        id: String(index + 1),
        templateId: s.templateId,
        text: s.text,
        spokenText: s.spokenText,
        role: plan.roles[index],
        items: s.items,
        chart: s.chart,
        direction: s.direction,
      }));
      const { timeline } = estimateTimeline(
        inputs.map((s) => ({ id: s.id, text: s.spokenText || s.text })),
        30,
      );
      director = directReel(inputs, timeline, 30).map((shot, index) => ({
        id: inputs[index]!.id,
        label: scenes[index]!.headline,
        shot: plan.sfx === "off" ? { ...shot, sound: undefined } : shot,
      }));
    }
    return {
      dryRun: true,
      ...(director ? { director } : {}),
      hash,
      fixes,
      warnings,
      plan: {
        scenes,
        orientation,
        music,
        voice,
        captions,
        estimatedSeconds,
        warnings: plan.warnings,
      },
    };
  }

  const key = campaign
    ? `storyboard:${campaign.id}:${hash}`
    : `storyboard:${hash}`;
  // A failed or canceled job is never handed back: running the same command
  // again after fixing the cause (a missing Chrome, say) must try again.
  let retry = false;
  if (!options.force && !options.createOnly) {
    const existing = await getProductionJobByIdempotencyKey(key);
    retry = existing?.state === "failed" || existing?.state === "canceled";
    if (existing?.productionRevision && !retry) {
      return {
        dryRun: false,
        jobId: existing.id,
        projectId: existing.productionRevision.projectId,
        scriptId: existing.productionRevision.scriptId,
        state: existing.state,
        reused: true,
        hash,
        fixes,
        warnings,
        planWarnings: plan.warnings,
        estimatedSeconds: plan.estimatedSeconds,
      };
    }
  }

  // Pictures the storyboard asked a local image model for. With none set up
  // (the default) the scenes keep their stock search and a note says so.
  const imageConfig = await imageProviderConfigStore.read();
  const images = await generateSceneImages({
    prompts: plan.generatePrompts,
    orientation: plan.orientation,
    themeId: plan.themeId,
    videoSeed: plan.look.seed,
    provider: imageConfig ? createImageProvider(imageConfig) : null,
  });
  plan.assetIds = plan.assetIds.map(
    (id, index) => id ?? images.assetIds[index],
  );
  plan.warnings.push(...images.notes);

  // Uploaded library assets named by the storyboard become scene backgrounds.
  const namedAssetIds = plan.assetIds.filter((id): id is string => Boolean(id));
  const assets = namedAssetIds.length ? await getAssets(namedAssetIds) : [];
  const missing = namedAssetIds.filter(
    (id) => !assets.some((a) => a.id === id),
  );
  if (missing.length > 0) {
    throw new ProviderError(
      `Asset not found in the library: ${missing.join(", ")}`,
      404,
    );
  }
  const uploaded: Array<SceneBackground | undefined> = plan.assetIds.map(
    (id) => {
      const asset = id ? assets.find((a) => a.id === id) : undefined;
      if (!asset) return undefined;
      return asset.type === "image"
        ? { type: "image", url: asset.url, effect: "ken-burns" }
        : asset.type === "video"
          ? { type: "video", url: asset.url, muted: true }
          : undefined;
    },
  );

  const enriched = {
    ...plan.scenePlan,
    scenes: enrichScenePlan(plan.scenePlan.scenes, "hyperframes"),
  };
  const wantsMedia = enriched.scenes.some((scene) =>
    wantsPicture(scene.templateId),
  );
  const mediaPreference = wantsMedia ? ("auto" as const) : ("none" as const);
  const decisions: AutomaticMediaDecision[] = wantsMedia
    ? await resolveAutomaticSceneMediaBatch(
        enriched.scenes,
        plan.orientation,
        enriched.scenes.map(() => mediaPreference),
        uploaded,
      )
    : uploaded.map((background) => ({
        state: background ? "explicit" : "disabled",
        attemptedProviders: [],
        message: "No stock media requested",
        background,
      }));
  const backgrounds = decisions.map((decision) => decision.background);
  // Say which scenes asked for a picture and did not get one, and why, so the
  // person or agent can fix it instead of being told everything is fine (#245).
  warnings.push(
    ...missingPictureWarnings(
      storyboard,
      decisions,
      backgrounds.map((background) => Boolean(background)),
    ),
  );
  // Without a background a media scene falls back to an animated statement
  // (a media-split scene too, rather than an empty box beside the headline).
  const finalPlan = {
    ...enriched,
    scenes: enriched.scenes.map((scene, index) =>
      wantsPicture(scene.templateId) && !backgrounds[index]
        ? {
            ...scene,
            templateId: "hf-statement" as const,
            backgroundQuery: undefined,
            mediaKind: undefined,
          }
        : scene,
    ),
  };

  // Chapter marks become a chapter plan, so a long video is rendered in sections
  // that a retry can reuse. Marks that do not fit the scenes are left out.
  const chapterStarts = (() => {
    if (storyboard.kind !== "video" || !storyboard.chapters?.length)
      return undefined;
    const starts = storyboard.chapters.map((chapter) => ({
      title: chapter.title,
      firstSceneIndex: chapter.startScene,
    }));
    try {
      chapterPlanFromStarts(
        starts,
        finalPlan.scenes.map((_, index) => `scene-${index}`),
      );
      return starts;
    } catch {
      return undefined;
    }
  })();
  const chapterTargetSeconds =
    chapterStarts &&
    plan.estimatedSeconds > PRODUCTION_LIMITS.chapterVideoSeconds
      ? Math.min(
          PRODUCTION_LIMITS.lessonVideoSeconds,
          Math.round(plan.estimatedSeconds),
        )
      : undefined;

  // Text scenes between a person's own pictures borrow one as a backdrop.
  const sharedBackgrounds = shareBackdrops(
    finalPlan.scenes.map((scene) => scene.templateId),
    backgrounds,
  );
  const preset = getProductionPreset(plan.presetId);
  if (!preset) throw new ProviderError(`Unknown look "${plan.presetId}"`, 500);
  const created = await createProjectFromPlan(
    finalPlan,
    plan.orientation,
    sharedBackgrounds,
    "hyperframes",
    {
      styleId: finalPlan.styleId ?? preset.defaults.styleId,
      energy: finalPlan.energy ?? preset.defaults.energy,
    },
    {
      series: storyboard.series,
      ...(storyboard.motionFlow === "auto" ? { roles: plan.roles } : {}),
      ...(brandKitId ? { brandKitId } : {}),
      ...(chapterStarts ? { chapterStarts, chapterTargetSeconds } : {}),
      // No preset: the preset scene renderers show one hero line and drop list
      // items, stat labels and chart data, which a storyboard supplies.
      savedOverrides: {
        themeId: plan.themeId,
        look: plan.look,
        ...(storyboard.motionFlow ? { motionFlow: storyboard.motionFlow } : {}),
        // -16 LUFS, the level the studio has always mastered to. The louder
        // "social" target (-14) made music and effects fatiguing on headphones.
        audioMastering: "balanced",
        storyboardSource: buildStoryboardSource(storyboard, finalPlan.scenes),
      },
      mediaPreferences: finalPlan.scenes.map(() => mediaPreference),
      stockSelections: decisions.map((decision) => decision.snapshot),
      outputType: "video",
      creationSource: { kind: "text" },
    },
  );
  const persisted = await getScript(created.scriptId);
  for (const scene of persisted?.scenes ?? []) {
    await reportStockMediaSelectionUsage(scene.id).catch(() => undefined);
  }

  if (plan.music.mode === "auto") {
    // A fitting track from the theme's music mood; scene moods decide when the
    // theme gives no clear answer.
    const themed = suggestTrackForText(getTheme(plan.themeId)?.musicMood);
    if (themed)
      await updateScript(created.scriptId, {
        musicUrl: themed.url,
        musicVolume: STORYBOARD_MUSIC_VOLUME,
      });
    else {
      await autoAttachBundledMusic(created.scriptId);
      await updateScript(created.scriptId, {
        musicVolume: STORYBOARD_MUSIC_VOLUME,
      });
    }
  } else if (plan.music.mode === "track") {
    const track = MUSIC_LIBRARY.find((t) => t.id === plan.music.trackId);
    if (track) await updateScript(created.scriptId, { musicUrl: track.url });
  }
  if (plan.sfx === "off") await setSfxEnabled(created.scriptId, false);
  else await ensureSfxCues(created.scriptId);
  // Stings: the storyboard (or its series) asks for them, or the brand kit names its own.
  if (plan.sfx !== "off" && plan.stings !== "off") {
    const brand = await resolveBrandStings(created.scriptId);
    const kitHasStings = Boolean(brand.intro || brand.outro);
    if (plan.stings === "auto" || kitHasStings)
      await ensureStingCues(created.scriptId, brand);
  }

  if (options.createOnly) {
    return {
      dryRun: false,
      jobId: null,
      projectId: created.projectId,
      scriptId: created.scriptId,
      state: "draft",
      reused: false,
      hash,
      fixes,
      warnings,
      planWarnings: plan.warnings,
      estimatedSeconds: plan.estimatedSeconds,
    };
  }

  const job = await submitProduction({
    request: {
      kind: "video",
      scriptId: created.scriptId,
      orientation: plan.orientation,
      quality,
      idempotencyKey: options.force || retry ? `${key}:${randomUUID()}` : key,
      runMode: options.review ? "approval" : "automatic",
      priority: 0,
      quickProduce: {
        enabled: true,
        planner: "deterministic",
        mediaPreference,
        voice: {
          enabled: plan.voice.enabled,
          providerId: "kokoro-server",
          voiceId: plan.voice.voiceId ?? "af_heart",
          ...(plan.voice.speed !== undefined
            ? { speed: plan.voice.speed }
            : {}),
          ...(plan.voice.style ? { style: plan.voice.style } : {}),
          ...(plan.scenePaces.some((p) => p !== 1)
            ? { paces: plan.scenePaces }
            : {}),
          ...(plan.beatSync ? { beatSync: true } : {}),
        },
      },
      captions: plan.captions,
      storyboard: {
        hash,
        title: storyboard.title,
        fixes: fixes
          .map((f) => `${f.path || "root"}: ${f.message}`)
          .slice(0, 200),
        warnings: [
          ...warnings.map((w) => `${w.path || "root"}: ${w.message}`),
          ...plan.warnings,
        ].slice(0, 200),
      },
    },
    auth: options.auth,
    serverBaseUrl: options.serverBaseUrl,
  });
  if (!job) throw new ProviderError("The production job was not created", 500);

  return {
    dryRun: false,
    jobId: job.id,
    projectId: created.projectId,
    scriptId: created.scriptId,
    state: job.state,
    reused: false,
    hash,
    fixes,
    warnings,
    planWarnings: plan.warnings,
    estimatedSeconds: plan.estimatedSeconds,
  };
}
