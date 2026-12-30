import { assertLessonHtmlBudget } from "@/production/long-form";
import { NATIVE_ONLY_BLOCKS } from "@/engines/hyperframes/catalog/build-scene";
import { sequenceConfigFor } from "@/video/sequence-direction";
import { copyHyperframesRuntime } from "@/library/hyperframes-runtime";
import { downloadPublicMediaToFile } from "@/server/public-media-download";
import { productionSignal } from "@/library/production-cancellation";
import { randomUUID } from "node:crypto";
import { availableParallelism } from "node:os";
import { createProgressWriter } from "@/library/progress-writer";
import {
  supportsHyperframesVisualSections,
  writeHyperframesVisualSections,
} from "@/library/hyperframes-visual-sections";
import {
  DEFAULT_RENDER_SECTION_SECONDS,
  MAX_RENDER_SECTION_COUNT,
  SHORT_RENDER_SECTION_SECONDS,
} from "@/production/render-sections";
import { writeRenderExportFolder } from "@/library/export-folder";
import { ensureRenderPoster, renderPosterKey } from "@/library/render-poster";
import type { VideoSnapshot } from "@/production/video-snapshot";
import {
  masterVideoAudio,
  audioMasteringReportPath,
} from "@/library/video-audio-mastering";
import {
  assertProductionActive,
  cancelChild,
} from "@/library/production-cancellation";
/**
 * Server-side HyperFrames render path. Builds HTML, then runs
 * @hyperframes/producer in an isolated child process so Puppeteer / producer
 * deps cannot contaminate the Next.js server process.
 *
 * Local and eligible remote media are copied into the project as relative files.
 * Public network downloads happen through the server DNS/byte/deadline guards.
 */

import path from "node:path";
import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";

import { buildReelPresenterTrack } from "@/library/presenter-track";
import { coverFrames, type ReelProps, type ReelScene } from "@/video/types";
import { extendHyperframesMusic } from "@/library/hyperframes-music-loop";
import { type Orientation, dimsFor } from "@/lib/orientation";
import { getAssetStore } from "@/library/storage";
import { sanitizeKey } from "@/library/storage/local-disk";
import { getScript } from "@/library/repositories/scripts";
import { listTakes } from "@/library/repositories/takes";
import { normalizeHfTemplateId } from "@/engines/hyperframes/templates";
import {
  buildHyperframesCompositionHtml,
  compositionTotalFrames,
} from "@/engines/hyperframes/build-composition";
import { getCatalogBlockByTemplateId } from "@/engines/hyperframes/catalog/manifest";
import { catalogCompositionFileName } from "@/engines/hyperframes/catalog/build-scene";
import { personalizeCatalogBlock } from "@/engines/hyperframes/catalog/personalize";
import { defaultBrandTokens } from "@/video/tokens";
import {
  updateRenderProgress,
  completeRender,
  failRender,
} from "@/library/repositories/renders";
import { upsertJob } from "@/lib/render-queue";
import { assertPathInsideRoot } from "@/server/url-safety";
import { localizeHyperframesRenderFonts } from "@/engines/hyperframes/render-fonts";

type RenderQuality = "draft" | "standard" | "high";

import { LOCALIZABLE_GSAP_URLS } from "@/engines/hyperframes/runtime";
const GSAP_RENDER_URL = "/_runtime/gsap.min.js";

function localizeGsapRuntime(html: string): string {
  return LOCALIZABLE_GSAP_URLS.reduce(
    (localized, url) => localized.replaceAll(url, GSAP_RENDER_URL),
    html,
  );
}

export interface HyperframesRenderOptions {
  snapshot?: VideoSnapshot;
  prepared?: { props: ReelProps; totalFrames: number };
  renderId: string;
  scriptId: string;
  voiceTakeId?: string;
  orientation?: Orientation;
  quality?: RenderQuality;
  serverBaseUrl?: string;
  onProgress?: (
    p: number,
    status: "queued" | "bundling" | "rendering" | "done" | "error",
  ) => void;
}

/**
 * Map a media URL to a path on disk under this app (media/ or public/).
 * Returns null for remote URLs that require the DNS-pinned downloader.
 */
export function localFsPathForUrl(
  url: string,
  serverBaseUrl: string,
): string | null {
  const stripLeadingSlash = (p: string) => p.replace(/^\/+/, "");

  const fromPathname = (pathname: string): string | null => {
    try {
      if (pathname.startsWith("/media/")) {
        const key = sanitizeKey(
          stripLeadingSlash(pathname.slice("/media".length)),
        );
        const mediaRoot = path.join(process.cwd(), "media");
        return assertPathInsideRoot(mediaRoot, path.join(mediaRoot, key));
      }
      if (pathname.startsWith("/music/")) {
        const key = sanitizeKey(
          stripLeadingSlash(pathname.slice("/music".length)),
        );
        const musicRoot = path.join(process.cwd(), "public", "music");
        return assertPathInsideRoot(musicRoot, path.join(musicRoot, key));
      }
    } catch {
      return null;
    }
    return null;
  };

  if (url.startsWith("/") && !url.startsWith("//")) {
    try {
      return fromPathname(decodeURIComponent(url));
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(url);
    const base = new URL(serverBaseUrl);
    const localHost =
      ["http:", "https:"].includes(parsed.protocol) &&
      !parsed.username &&
      !parsed.password &&
      parsed.origin === base.origin;
    if (localHost) return fromPathname(decodeURIComponent(parsed.pathname));
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Copy local assets into the HyperFrames project and rewrite URLs to relative
 * paths. Remote assets use bounded DNS-pinned downloads before Chromium starts.
 */
export async function materializeUrl(
  url: string | undefined | null,
  projectDir: string,
  assetName: string,
  serverBaseUrl: string,
): Promise<string | undefined> {
  if (!url) return undefined;

  const fsPath = localFsPathForUrl(url, serverBaseUrl);
  if (fsPath) {
    try {
      await fs.access(fsPath);
    } catch {
      throw new Error(`Local media missing for HyperFrames render: ${fsPath}`);
    }
    const parsed = new URL(url, serverBaseUrl);
    const root = path.join(
      process.cwd(),
      parsed.pathname.startsWith("/media/") ? "media" : "public/music",
    );
    const real = assertPathInsideRoot(
      await fs.realpath(root),
      await fs.realpath(fsPath),
    );
    const ext = path.extname(real) || "";
    const destName = `${assetName}${ext}`;
    const assetsDir = path.join(projectDir, "_assets");
    await fs.mkdir(assetsDir, { recursive: true });
    const dest = path.join(assetsDir, destName);
    assertProductionActive();
    await fs.copyFile(real, dest);
    return `_assets/${destName}`;
  }

  const assetsDir = path.join(projectDir, "_assets");
  await fs.mkdir(assetsDir, { recursive: true });
  const temporary = path.join(assetsDir, `${randomUUID()}.tmp`);
  try {
    const media = await downloadPublicMediaToFile(url, temporary, {
      signal: productionSignal(),
    });
    const destName = `${assetName}.${media.extension}`;
    assertProductionActive();
    await fs.rename(temporary, path.join(assetsDir, destName));
    return `_assets/${destName}`;
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

async function runWorker(args: {
  projectDir: string;
  outputPath: string;
  fps: number;
  quality: RenderQuality;
  sections?: { width: number; height: number; sectionSeconds: number };
  onProgress: (pct: number) => void;
  /** Every non-empty line the worker writes to stderr. */
  onLog?: (line: string) => void;
  /** Extra producer settings for this render (PRODUCER_*). */
  env?: Record<string, string>;
}): Promise<void> {
  assertProductionActive();
  const scratch = `${args.projectDir}-sections`;
  if (args.sections) await fs.mkdir(scratch, { recursive: true });
  return new Promise((resolve, reject) => {
    const worker = path.join(
      process.cwd(),
      "scripts/hyperframes-render-worker.mjs",
    );
    const child = spawn(
      process.execPath,
      [
        ...(args.sections ? ["--import", "tsx"] : []),
        worker,
        args.projectDir,
        args.outputPath,
        String(args.fps),
        args.quality,
        ...(args.sections
          ? [
              "sections",
              String(args.sections.width),
              String(args.sections.height),
              String(args.sections.sectionSeconds),
            ]
          : []),
      ],
      {
        detached: process.platform !== "win32",
        cwd: process.cwd(),
        env: args.sections
          ? {
              ...process.env,
              TMPDIR: scratch,
              TMP: scratch,
              TEMP: scratch,
              ...(args.sections.sectionSeconds === SHORT_RENDER_SECTION_SECONDS
                ? {
                    PRODUCER_FORCE_SCREENSHOT: "true",
                    // Each Chrome process has its own compositor. A shared
                    // compositor serializes captures across the worker pages.
                    PRODUCER_ENABLE_BROWSER_POOL: "false",
                    PRODUCER_MAX_WORKERS: String(
                      Math.max(
                        1,
                        Math.min(4, Math.floor(availableParallelism() / 2)),
                      ),
                    ),
                  }
                : {}),
              ...args.env,
            }
          : { ...process.env, ...args.env },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    const waitForCleanup = cancelChild(child);
    let stderr = "";
    let hfError = "";
    child.stdout.on("data", (buf: Buffer) => {
      const text = buf.toString("utf8");
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith("HF_PROGRESS ")) {
          const pct = Number(line.slice("HF_PROGRESS ".length));
          if (Number.isFinite(pct)) args.onProgress(pct);
        } else if (line.trim()) {
          console.log("[render:hf:worker]", line.trim());
        }
      }
    });
    child.stderr.on("data", (buf: Buffer) => {
      const text = buf.toString("utf8");
      stderr = (stderr + text).slice(-65_536);
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        args.onLog?.(trimmed);
        if (trimmed.startsWith("HF_ERROR ")) {
          hfError = trimmed.slice("HF_ERROR ".length);
        }
        console.error("[render:hf:worker]", trimmed);
      }
    });
    child.on("error", reject);
    child.on("close", async (code) => {
      try {
        await waitForCleanup();
      } catch (error) {
        reject(error);
        return;
      }
      if (code === 0) resolve();
      else {
        const detail =
          hfError ||
          stderr
            .split(/\r?\n/)
            .map((l) => l.trim())
            .find((l) =>
              /audio_processing_failed|RenderQualityError|Error:/i.test(l),
            ) ||
          stderr.slice(0, 400);
        reject(
          new Error(
            `HyperFrames worker exited with code ${code}${
              detail ? `: ${detail}` : ""
            }`,
          ),
        );
      }
    });
  });
}

/**
 * Render a HyperFrames project folder that is already written (a series
 * episode) to an MP4, through the same worker as every other export.
 */
export async function renderHyperframesProjectDir(args: {
  projectDir: string;
  outputPath: string;
  quality: RenderQuality;
  fps?: number;
  onProgress: (pct: number) => void;
  onLog?: (line: string) => void;
  env?: Record<string, string>;
}): Promise<void> {
  return runWorker({ ...args, fps: args.fps ?? 30 });
}

/**
 * A presenter's mouth, blinks and nods worked out from the words, before a page
 * is built. The same for the whole page and for every scoped section, so a
 * presenter looks identical wherever the video is cut.
 */
async function presenterTrackFor(inputProps: ReelProps, projectDir: string) {
  if (!inputProps.tokens?.presenter) return undefined;
  const fps = inputProps.fps || 30;
  // The narration, once copied into the project, lets the mouth rest in pauses.
  let wav: Buffer | undefined;
  if (inputProps.audioUrl?.startsWith("_assets/")) {
    try {
      wav = await fs.readFile(path.join(projectDir, inputProps.audioUrl));
    } catch {
      wav = undefined;
    }
  }
  return buildReelPresenterTrack({
    cues: inputProps.captions?.cues ?? [],
    fps,
    coverSeconds: coverFrames(fps, Boolean(inputProps.coverUrl)) / fps,
    totalSeconds: compositionTotalFrames(inputProps) / fps,
    seed: inputProps.tokens.lookSeed ?? "presenter",
    wav,
  });
}

/** Write the same runtime, fonts, catalog and HTML used by export. */
export async function writeHyperframesProject(
  projectDir: string,
  inputProps: ReelProps,
  lessonBudget = false,
  packDigest?: string,
  /** Capture a smaller canvas (draft previews); the layout is scaled as a whole. */
  draftScale?: number,
) {
  const scenes = inputProps.scenes;
  const runtimeDir = path.join(projectDir, "_runtime");
  await fs.mkdir(runtimeDir, { recursive: true });
  if (packDigest) {
    const { copyFactoryRuntime } = await import("./factory-packs");
    await copyFactoryRuntime(packDigest, runtimeDir);
  } else await copyHyperframesRuntime(runtimeDir);

  // Materialize curated catalog blocks as compositions/*.html so the producer
  // can resolve data-composition-src on the host index.html.
  const tokens = inputProps.tokens ?? defaultBrandTokens;
  const catalogScenes = scenes.filter((s) =>
    getCatalogBlockByTemplateId(s.templateId, inputProps.catalogRevision),
  );
  if (catalogScenes.length) {
    const compositionsDir = path.join(projectDir, "compositions");
    await fs.mkdir(compositionsDir, { recursive: true });
    for (const scene of catalogScenes) {
      const meta = getCatalogBlockByTemplateId(
        scene.templateId,
        inputProps.catalogRevision,
      );
      if (!meta) continue;
      if (NATIVE_ONLY_BLOCKS.has(meta.id)) continue;
      const personalized = personalizeCatalogBlock(meta, {
        scene,
        tokens,
      });
      await fs.writeFile(
        path.join(
          compositionsDir,
          catalogCompositionFileName(meta.id, scene.id),
        ),
        localizeHyperframesRenderFonts(localizeGsapRuntime(personalized)),
        "utf8",
      );
    }
  }

  const fps = inputProps.fps || 30;
  const durationFrames =
    (Math.max(
      0,
      ...inputProps.timeline.map(
        (beat) => beat.startFrame + beat.durationFrames,
      ),
    ) || fps) + coverFrames(fps, Boolean(inputProps.coverUrl));
  const musicUrl = await extendHyperframesMusic(
    projectDir,
    inputProps.musicUrl,
    durationFrames / fps,
  );
  const presenterTrack = await presenterTrackFor(inputProps, projectDir);
  const html = buildHyperframesCompositionHtml(
    { ...inputProps, musicUrl },
    {
      producerMode: true,
      runtimeUrl: GSAP_RENDER_URL,
      draftScale,
      presenterTrack,
    },
  );
  if (lessonBudget) assertLessonHtmlBudget(Buffer.byteLength(html));
  await fs.writeFile(path.join(projectDir, "index.html"), html, "utf8");
}

/** Localize media without dropping narration or frozen visual source context. */
export async function materializeHyperframesScene(
  scene: ReelScene,
  projectDir: string,
  index: number,
  serverBaseUrl: string,
): Promise<ReelScene> {
  const localize = (url: string, name: string) =>
    materializeUrl(
      url.startsWith("http") ? url : `${serverBaseUrl}${url}`,
      projectDir,
      name,
      serverBaseUrl,
    );
  const backgroundUrl = scene.background?.url
    ? await localize(scene.background.url, `bg-${index}`)
    : undefined;
  const carouselImages = await Promise.all(
    (scene.carouselImages ?? []).map((url, imageIndex) =>
      localize(url, `carousel-${index}-${imageIndex}`),
    ),
  );
  return {
    ...scene,
    templateId: normalizeHfTemplateId(scene.templateId),
    background: scene.background
      ? { ...scene.background, url: backgroundUrl ?? scene.background.url }
      : undefined,
    carouselImages: carouselImages.filter((url): url is string => Boolean(url)),
  };
}

/** Review uses silent export props, with project-owned media localized identically. */
export async function writeHyperframesReviewProject(
  projectDir: string,
  props: ReelProps,
  serverBaseUrl: string,
  draftScale?: number,
) {
  await fs.mkdir(projectDir, { recursive: true });
  const scenes = await Promise.all(
    props.scenes.map(async (scene, index) => ({
      ...scene,
      background: scene.background
        ? {
            ...scene.background,
            url: (await materializeUrl(
              scene.background.url,
              projectDir,
              `bg-${index}`,
              serverBaseUrl,
            ))!,
          }
        : undefined,
      carouselImages: await Promise.all(
        (scene.carouselImages ?? []).map(
          async (url, imageIndex) =>
            (await materializeUrl(
              url,
              projectDir,
              `carousel-${index}-${imageIndex}`,
              serverBaseUrl,
            ))!,
        ),
      ),
    })),
  );
  const coverUrl = await materializeUrl(
    props.coverUrl,
    projectDir,
    "cover",
    serverBaseUrl,
  );
  await writeHyperframesProject(
    projectDir,
    {
      ...props,
      scenes,
      coverUrl,
      audioUrl: undefined,
      musicUrl: undefined,
      sfxCues: [],
    },
    false,
    undefined,
    draftScale,
  );
}

/** Linear scale of a draft capture: 0.5 is a quarter of the pixels. */
export const DRAFT_SCALE = 0.5;

/** Half the frame rate for a draft preview, when that stays a whole number of 12 fps or more. */
export function draftFps(fps: number, quality: RenderQuality): number {
  return quality === "draft" && fps % 2 === 0 && fps / 2 >= 12 ? fps / 2 : fps;
}

export async function runHyperframesRender(
  opts: HyperframesRenderOptions,
): Promise<void> {
  const {
    snapshot,
    prepared,
    renderId,
    scriptId,
    voiceTakeId,
    orientation,
    quality = "standard",
    serverBaseUrl = "http://localhost:3000",
    onProgress,
  } = opts;

  const outputKey = `renders/render-${renderId}.mp4`;
  const outputPath = path.join(process.cwd(), "media", outputKey);
  const writer = createProgressWriter<{
    progress: number;
    status: Parameters<typeof updateRenderProgress>[2];
  }>((value) => updateRenderProgress(renderId, value.progress, value.status));
  let previousStatus: string | undefined;
  const progress = (
    p: number,
    status: "queued" | "bundling" | "rendering" | "done" | "error",
  ) => {
    upsertJob({ id: renderId, progress: p, status });
    onProgress?.(p, status);
    writer.push({ progress: p, status }, previousStatus !== status);
    previousStatus = status;
  };

  try {
    progress(0, "bundling");
    const script = snapshot?.script ?? (await getScript(scriptId));
    if (!script) throw new Error(`Script ${scriptId} not found`);

    const takes = voiceTakeId
      ? await listTakes(scriptId).then((ts) =>
          ts.filter((t) => t.id === voiceTakeId),
        )
      : [];
    const take = snapshot ? snapshot.take : (takes[0] ?? null);

    const { resolveReelTimeline } = await import("@/lib/reel-timeline");
    const { resolveSpokenText } = await import("@/lib/spoken-text");
    const resolved = resolveReelTimeline(
      script.scenes.map((s) => ({ id: s.id, text: resolveSpokenText(s) })),
      take,
      script.fps,
    );

    const nativeDims = orientation
      ? dimsFor(orientation)
      : { width: script.width, height: script.height };

    const projectDir = path.join(process.cwd(), "media", "hf-work", renderId);
    await fs.mkdir(projectDir, { recursive: true });

    const scenes = await Promise.all(
      (prepared?.props.scenes ?? script.scenes).map((scene, index) =>
        materializeHyperframesScene(
          {
            ...scene,
            spokenText: scene.spokenText ?? undefined,
            mood: scene.mood as ReelScene["mood"],
            hideText: scene.hideText ?? script.hideText,
          },
          projectDir,
          index,
          serverBaseUrl,
        ),
      ),
    );

    const audioUrl = resolved.takeUsable
      ? await materializeUrl(
          take?.audioUrl
            ? take.audioUrl.startsWith("http")
              ? take.audioUrl
              : `${serverBaseUrl}${take.audioUrl}`
            : undefined,
          projectDir,
          "vo",
          serverBaseUrl,
        )
      : undefined;

    const musicUrl = await materializeUrl(
      script.musicUrl
        ? script.musicUrl.startsWith("http")
          ? script.musicUrl
          : `${serverBaseUrl}${script.musicUrl}`
        : undefined,
      projectDir,
      "music",
      serverBaseUrl,
    );

    const { resolveReelSfxCues } = await import("@/lib/sfx-cues");
    const { resolveSpokenWordWindows } =
      await import("@/lib/spoken-word-windows");
    const rawSfx =
      prepared?.props.sfxCues ??
      resolveReelSfxCues({
        autoDirector: script.brandTokens.motionFlow === "auto" && !script.brandTokens.reduceMotion,
        sfxEnabled: script.sfxEnabled,
        sfxJson: script.sfxJson,
        scenes: script.scenes,
        videoEngine: script.videoEngine,
        hideText: script.hideText,
        spokenWords: resolveSpokenWordWindows(
          script.captionTracks,
          resolved.takeUsable ? take?.id : null,
          script.fps,
          script.scenes.some((scene) =>
            Boolean(scene.direction?.graphic?.presentation),
          ),
        ),
        timeline: resolved.timeline,
        fps: script.fps,
      });
    const sfxCues = await Promise.all(
      rawSfx.map(async (cue, i) => ({
        ...cue,
        url:
          (await materializeUrl(
            cue.url.startsWith("http") ? cue.url : `${serverBaseUrl}${cue.url}`,
            projectDir,
            `sfx-${i}`,
            serverBaseUrl,
          )) ?? cue.url,
      })),
    );

    const coverUrl = await materializeUrl(
      script.coverUrl
        ? script.coverUrl.startsWith("http")
          ? script.coverUrl
          : `${serverBaseUrl}${script.coverUrl}`
        : undefined,
      projectDir,
      "cover",
      serverBaseUrl,
    );

    const legacyInputProps: ReelProps = {
      sequenceDirection: sequenceConfigFor(script.motionPlan),
      scenes,
      timeline: prepared?.props.timeline ?? resolved.timeline,
      spokenWords: resolveSpokenWordWindows(
        script.captionTracks,
        resolved.takeUsable ? take?.id : null,
        script.fps,
        script.scenes.some((scene) =>
          Boolean(scene.direction?.graphic?.presentation),
        ),
      ),
      width: nativeDims.width,
      height: nativeDims.height,
      fps: script.fps,
      audioUrl,
      musicUrl,
      musicVolume: script.musicVolume,
      sfxCues,
      coverUrl,
      tokens: script.brandTokens,
      hideProgressBar: script.hideProgressBar,
      styleId: script.styleId,
      energy: script.energy,
      preset: script.productionPreset,
      captions: script.captionTracks?.find((track) => track.enabled),
    };

    const inputProps: ReelProps = prepared
      ? { ...prepared.props, scenes, audioUrl, musicUrl, sfxCues, coverUrl }
      : legacyInputProps;

    const sectionFps = [24, 30, 60].includes(script.fps);
    const totalFrames = compositionTotalFrames(inputProps);
    const longSections = Boolean(
      script.chapterPlan ||
      (inputProps.sequenceDirection &&
        totalFrames > script.fps * DEFAULT_RENDER_SECTION_SECONDS),
    );
    const shortSectionFrames = script.fps * SHORT_RENDER_SECTION_SECONDS;
    const shortSections =
      sectionFps &&
      !longSections &&
      quality !== "draft" &&
      inputProps.scenes.length > 1 &&
      totalFrames > shortSectionFrames &&
      totalFrames <= shortSectionFrames * MAX_RENDER_SECTION_COUNT &&
      supportsHyperframesVisualSections(inputProps);
    const useSections = (sectionFps && longSections) || shortSections;
    const sectionSeconds = longSections
      ? DEFAULT_RENDER_SECTION_SECONDS
      : SHORT_RENDER_SECTION_SECONDS;
    const draftScale = quality === "draft" ? DRAFT_SCALE : undefined;
    // Sectioned drafts keep their frame rate for exact section boundaries.
    await writeHyperframesProject(
      projectDir,
      inputProps,
      Boolean(script.chapterPlan?.longForm),
      snapshot?.factory?.packDigest,
      draftScale,
    );
    if (useSections)
      await writeHyperframesVisualSections(
        projectDir,
        inputProps,
        await presenterTrackFor(inputProps, projectDir),
        { sectionSeconds, draftScale },
      );

    const store = getAssetStore();
    await fs.mkdir(path.dirname(outputPath), { recursive: true });

    progress(0.02, "rendering");
    console.log("[render:hf] Starting HyperFrames worker", renderId);

    const worker = {
      projectDir,
      outputPath,
      // A draft is a preview: half the frames per second renders in about half
      // the time. The full-quality export keeps the project's own rate.
      fps: useSections ? script.fps : draftFps(script.fps, quality),
      quality,
      onProgress: (pct: number) => {
        // Keep a little headroom so "100%" only lands after completeRender.
        const capped = Math.min(
          script.audioMastering !== "original" ? 0.96 : 0.99,
          Math.max(0.02, pct),
        );
        progress(capped, "rendering");
        if (Math.round(capped * 100) % 5 === 0) {
          console.log(
            `[render:hf] Job ${renderId}: ${Math.round(capped * 100)}%`,
          );
        }
      },
    };
    try {
      await runWorker({
        ...worker,
        sections: useSections
          ? {
              width: Math.round(
                (inputProps.width ?? nativeDims.width) * (draftScale ?? 1),
              ),
              height: Math.round(
                (inputProps.height ?? nativeDims.height) * (draftScale ?? 1),
              ),
              sectionSeconds,
            }
          : undefined,
      });
    } catch (error) {
      if (!shortSections) throw error;
      assertProductionActive();
      console.warn("[render:hf] Retrying with the full render worker", error);
      await fs.rm(outputPath, { force: true });
      await runWorker(worker);
    }

    await masterVideoAudio(outputPath, script.audioMastering);
    assertProductionActive();
    await writeRenderExportFolder(
      outputPath,
      {
        ...script,
        width: inputProps.width ?? nativeDims.width,
        height: inputProps.height ?? nativeDims.height,
      },
      inputProps,
      inputProps.tokens?.themeId,
    );
    await ensureRenderPoster(outputKey);
    assertProductionActive();
    await writer.flush();
    await writer.stop();
    await completeRender(renderId, outputKey);
    upsertJob({
      id: renderId,
      progress: 1,
      status: "done",
      outputUrl: store.url(outputKey),
    });
    console.log("[render:hf] Job", renderId, "complete:", outputPath);

    await fs.rm(projectDir, { recursive: true, force: true }).catch(() => {});
  } catch (err) {
    await writer.stop();
    await fs
      .rm(path.join(process.cwd(), "media", "exports", `render-${renderId}`), {
        recursive: true,
        force: true,
      })
      .catch(() => {});
    await Promise.allSettled([
      fs.rm(audioMasteringReportPath(outputPath), { force: true }),
      fs.rm(outputPath, { force: true }),
      fs.rm(renderPosterKey(outputPath), { force: true }),
    ]);
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[render:hf] Job", renderId, "failed:", msg);
    await failRender(renderId, msg).catch(() => {});
    upsertJob({ id: renderId, progress: 0, status: "error", error: msg });
  } finally {
    await writer.stop();
    await fs.rm(path.join(process.cwd(), "media", "hf-work", renderId), {
      recursive: true,
      force: true,
    });
    await fs.rm(
      path.join(process.cwd(), "media", "hf-work", `${renderId}-sections`),
      { recursive: true, force: true },
    );
  }
}
