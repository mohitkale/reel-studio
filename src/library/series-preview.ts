/**
 * The editor's series preview, scene by scene. Posting the editor's draft
 * (saved or not) stores it, and every scene can play at once with draft timing.
 * In the background the scenes are voiced and mixed one at a time, the one being
 * watched first, then the ones after it, like a video buffering its chunks; each
 * finished scene switches to its real timing and audio. A scene whose audio key
 * is unchanged (only its visuals were edited) is ready straight away, and the
 * voice cache means an edited line is the only one synthesised again.
 *
 * Files: media/series/<id>/preview/episode.json (the draft) and
 * preview/<sceneAudioKey>/{scene.json, mix.wav}.
 */
import { resolveSeriesSlots } from "./series-media-slots";
import { checkPromoFiles, promoAudio } from "./series-promo-media";
import { resolveSeriesTrack, seriesTrackMix } from "./series-soundtrack";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { mixEpisode, scoreEpisode } from "@/series/score";
import { illustratedPlan } from "@/engines/hyperframes/double-coffee/illustrated";
import {
  cafePreviewTimeline,
  draftSceneTiming,
  previewFrameTimes,
  sceneAudioKey,
  sceneEpisode,
  trackOffset,
  scenePreviewPage,
  type PreviewAnchor,
} from "@/series/preview";
import {
  episodeSchema,
  type SeriesEpisode,
  type SeriesScene,
  type SeriesTimeline,
} from "@/series/schema";
import { monoWav } from "@/series/voice";
import { ProviderError } from "@/providers/voice/types";
import {
  getSeriesEpisode,
  seriesEpisodeDir,
  seriesMediaUrl,
  type SeriesIssue,
} from "@/library/series-episodes";
import { voiceSeries } from "@/library/series-speech";

type SceneTiming = SeriesTimeline["scenes"][number];

export type ScenePreviewState =
  "draft" | "queued" | "voicing" | "ready" | "error";

export interface SeriesPreviewScene {
  /** Scene-local seconds from the same take the preview plays. */
  cues: { start: number; end: number }[];
  lessonSteps?: number[];
  id: string;
  slug: string;
  format: string;
  state: ScenePreviewState;
  /** Seconds: the voiced length when ready, else the draft estimate. */
  dur: number;
  /** The page the scene plays in (changes when its timing does). */
  page: string;
  /** The scene's audio mix, once voiced. */
  audio?: string;
  error?: string;
}

export interface SeriesPreviewView {
  ok: boolean;
  issues: SeriesIssue[];
  scenes: SeriesPreviewScene[];
  /** True while scenes are still being voiced. */
  busy: boolean;
}

interface Run {
  episode: SeriesEpisode;
  queue: string[];
  // A scene can keep its ID while its audio changes during synthesis.
  voicingKey?: string;
  running: boolean;
  errors: Map<string, string>;
}

// Survives hot reloads in development, so a reload does not start a second voicer.
const runs: Map<string, Run> = ((
  globalThis as { __seriesPreviewRuns?: Map<string, Run> }
).__seriesPreviewRuns ??= new Map());
const saves: Map<string, Promise<void>> = ((
  globalThis as { __seriesPreviewSaves?: Map<string, Promise<void>> }
).__seriesPreviewSaves ??= new Map());

const previewDir = (id: string) => path.join(seriesEpisodeDir(id), "preview");
const draftFile = (id: string) => path.join(previewDir(id), "episode.json");
const mediaUrl = (id: string, ...parts: string[]) =>
  `/media/series/${id}/preview/${parts.join("/")}`;

async function readyTiming(
  id: string,
  key: string,
): Promise<SceneTiming | null> {
  const file = path.join(previewDir(id), key, "scene.json");
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as SceneTiming;
  } catch (error) {
    // The previous draft's audio cache may have been pruned during a poll.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function cachedCafeTimings(id: string, episode: SeriesEpisode) {
  const cached = new Map<string, SceneTiming>();
  if (episode.cafe || episode.world) {
    await Promise.all(episode.scenes.map(async s => {
      const previous = await readyTiming(id, sceneAudioKey(episode,s));
      if (previous) cached.set(s.id,previous);
    }));
  }
  return cached;
}

/** What a scene looks like: the scene, the cast and the series furniture. */
function looksKey(episode: SeriesEpisode, scene: SeriesScene): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        scene,
        cast: episode.cast,
        furniture: episode.episode,
        // A preceding shot can change who holds a prop or where a cup rests.
        ...(episode.cafe || episode.world ? {
          cafe: episode.cafe, world: episode.world,
          shots: episode.scenes.map(s => [s.id,s.world ?? s.cafe,s.lead,s.hold,s.tail,s.lines]),
        } : {}),
        evidence: scene.evidence ? episode.evidence : undefined,
      }),
    )
    .digest("hex")
    .slice(0, 12);
}

async function view(
  id: string,
  episode: SeriesEpisode,
  run: Run | undefined,
): Promise<SeriesPreviewView> {
  // A worker can finish while scene timings are being read. Keep polling when
  // the response may still contain a scene from before that completion.
  const wasBusy = Boolean(run?.running || run?.queue.length);
  const scenes = await Promise.all(
    episode.scenes.map(async (scene): Promise<SeriesPreviewScene> => {
      const key = sceneAudioKey(episode, scene);
      const timing = await readyTiming(id, key);
      const state: ScenePreviewState = timing
        ? "ready"
        : run?.errors.has(key)
          ? "error"
          : run?.voicingKey === key
            ? "voicing"
            : run?.queue.includes(scene.id)
              ? "queued"
              : "draft";
      const clock = timing ?? draftSceneTiming(scene);
      const dur = clock.dur;
      const lesson = scene.compose?.elements.some(
        (e) =>
          e.type === "lesson-board" ||
          (e.type === "recipe" && e.recipe === "worked-board"),
      );
      return {
        id: scene.id,
        slug: scene.slug,
        format: scene.format,
        state,
        dur,
        cues: clock.lines.map(({ start, end }) => ({ start, end })),
        ...(lesson ? { lessonSteps: clock.lines.map((l) => l.start) } : {}),
        // reloads only when what the scene shows (or its timing) changes
        page: `/api/series-episodes/${id}/preview/${scene.id}?v=${timing ? key : "draft"}-${looksKey(episode, scene)}`,
        ...(timing ? { audio: mediaUrl(id, key, "mix.wav") } : {}),
        ...(state === "error" ? { error: run?.errors.get(key) } : {}),
      };
    }),
  );
  return {
    ok: true,
    issues: [],
    scenes,
    busy: wasBusy || Boolean(run?.running || run?.queue.length),
  };
}

/** Voice, score and mix one scene on its own into preview/<key>/. */
async function voiceScene(
  id: string,
  episode: SeriesEpisode,
  scene: SeriesScene,
  key: string,
): Promise<void> {
  const dir = path.join(previewDir(id), key);
  if (existsSync(path.join(dir, "scene.json"))) return;
  const tmp = `${dir}.tmp-${process.pid}-${Date.now()}`;
  await fs.mkdir(tmp, { recursive: true });
  try {
    const one = sceneEpisode(episode, scene);
    const voiced = await voiceSeries(one);
    const voicePath = path.join(tmp, "voice.wav");
    await fs.writeFile(voicePath, monoWav(voiced.voice));
    const track = seriesTrackMix(
      episode,
      seriesEpisodeDir(id),
      voiced.timeline.total,
      trackOffset(episode, scene),
    );
    // Events such as a dropped cup can start before the current shot.
    let effects;
    if (episode.cafe || episode.world) {
      const timing = voiced.timeline.scenes[0]!;
      const full = cafePreviewTimeline(episode,scene.id,timing,await cachedCafeTimings(id,episode));
      const offset = full.scenes.find(s=>s.id===scene.id)!.start;
      const sounds = illustratedPlan(episode,full).sounds
        .filter(c=>c.at>=offset && c.at<offset+timing.dur)
        .map(c=>({...c,at:c.at-offset}));
      effects = { sounds, duration:timing.dur };
    }
    await scoreEpisode(one, voiced.timeline, path.join(tmp, "audio"), track, effects);
    mixEpisode({
      voice: voicePath,
      music: path.join(tmp, "audio", "music.wav"),
      sfx: path.join(tmp, "audio", "sfx.wav"),
      out: path.join(tmp, "mix.wav"),
      sources: promoAudio(one, seriesEpisodeDir(id), voiced.timeline),
      total: voiced.timeline.total,
      musicVolume: episode.score.musicVolume,
      sfxVolume: episode.score.sfxVolume,
    });
    await fs.writeFile(
      path.join(tmp, "scene.json"),
      JSON.stringify(voiced.timeline.scenes[0]),
    );
    // only the finished parts stay: the mix and the timing
    await fs.rm(path.join(tmp, "audio"), { recursive: true, force: true });
    await fs.rm(voicePath, { force: true });
    await fs.rename(tmp, dir).catch(async () => {
      // another voicer finished the same scene first
      await fs.rm(tmp, { recursive: true, force: true });
    });
  } catch (error) {
    await fs.rm(tmp, { recursive: true, force: true });
    throw error;
  }
}

async function work(id: string): Promise<void> {
  const run = runs.get(id);
  if (!run || run.running) return;
  run.running = true;
  try {
    for (let next = run.queue.shift(); next; next = run.queue.shift()) {
      const scene = run.episode.scenes.find((s) => s.id === next);
      if (!scene) continue;
      const key = sceneAudioKey(run.episode, scene);
      run.voicingKey = key;
      try {
        await voiceScene(id, run.episode, scene, key);
        run.errors.delete(key);
      } catch (error) {
        run.errors.set(
          key,
          error instanceof Error ? error.message : "Voicing failed",
        );
      }
      run.voicingKey = undefined;
    }
  } finally {
    run.running = false;
    run.voicingKey = undefined;
  }
}

/** Keep only the voiced scenes the draft still uses. */
async function prune(id: string, episode: SeriesEpisode): Promise<void> {
  const keep = new Set(episode.scenes.map((s) => sceneAudioKey(episode, s)));
  const dir = previewDir(id);
  for (const name of await fs.readdir(dir).catch(() => [] as string[]))
    if (/^[0-9a-f]{20}$/.test(name) && !keep.has(name))
      await fs.rm(path.join(dir, name), { recursive: true, force: true });
}

/**
 * Preview the editor's draft: store it, and voice its scenes in the background,
 * starting at `focus` (the scene being watched). Returns at once with every
 * scene's state; a draft with issues is not stored.
 */
export async function startSeriesPreview(
  id: string,
  draft: unknown,
  focus?: string,
): Promise<SeriesPreviewView> {
  // Keep the file and voicing queue in request order, including callers from
  // other tabs and MCP. Separate episodes never have to wait for one another.
  const previous = saves.get(id) ?? Promise.resolve();
  const next = previous.then(() => publishPreview(id, draft, focus));
  const done = next.then(
    () => {},
    () => {},
  );
  saves.set(id, done);
  try {
    return await next;
  } finally {
    if (saves.get(id) === done) saves.delete(id);
  }
}

async function publishPreview(id: string, draft: unknown, focus?: string) {
  await getSeriesEpisode(id);
  const parsed = episodeSchema.safeParse(draft);
  if (!parsed.success)
    return {
      ok: false,
      issues: parsed.error.issues.slice(0, 20).map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
      scenes: [],
      busy: false,
    };
  const episode = parsed.data;
  // A cached mix cannot stand in for a missing or modified local file.
  resolveSeriesTrack(episode, seriesEpisodeDir(id));
  checkPromoFiles(episode, seriesEpisodeDir(id));
  await fs.mkdir(previewDir(id), { recursive: true });
  // Auditions may overlap while React switches players. Readers must always see
  // one complete draft, even when a shorter take replaces a longer one.
  const file = draftFile(id);
  const pendingFile = file + "." + randomUUID() + ".tmp";
  try {
    await fs.writeFile(pendingFile, JSON.stringify(episode), { flag: "wx" });
    // Windows can briefly deny a replace while a reader has the file open.
    // Never unlink the last good draft, even on a persistent permission error.
    for (let attempt = 0; ; attempt++) {
      try {
        await fs.rename(pendingFile, file);
        break;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (
          attempt >= 5 ||
          (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES")
        )
          throw error;
        await delay(20 * 2 ** attempt);
      }
    }
  } finally {
    await fs.rm(pendingFile, { force: true });
  }
  await prune(id, episode);
  const at = Math.max(
    0,
    episode.scenes.findIndex((s) => s.id === focus),
  );
  // the watched scene first, then what follows it, then what came before
  const order = [...episode.scenes.slice(at), ...episode.scenes.slice(0, at)];
  const pending: Array<{ id: string; key: string }> = [];
  for (const scene of order) {
    const key = sceneAudioKey(episode, scene);
    if (!(await readyTiming(id, key))) pending.push({ id: scene.id, key });
  }
  const run: Run = runs.get(id) ?? {
    episode,
    queue: [],
    running: false,
    errors: new Map(),
  };
  run.episode = episode;
  run.queue = pending
    .filter(({ key }) => key !== run.voicingKey)
    .map(({ id }) => id);
  // a new preview tries failed scenes again
  run.errors.clear();
  runs.set(id, run);
  void work(id);
  return view(id, episode, run);
}

/** Whether the episode has been previewed (a draft is stored). */
export function hasSeriesPreview(id: string): boolean {
  return existsSync(draftFile(id));
}

/** Every scene's preview state for the last draft previewed. */
export async function getSeriesPreview(id: string): Promise<SeriesPreviewView> {
  await getSeriesEpisode(id);
  const episode = await readDraft(id);
  return view(id, episode, runs.get(id));
}

async function readDraft(id: string): Promise<SeriesEpisode> {
  const file = draftFile(id);
  if (!existsSync(file))
    throw new ProviderError("Nothing previewed yet: press Preview", 404);
  return episodeSchema.parse(JSON.parse(await fs.readFile(file, "utf8")));
}

/** The page one scene plays in: its voiced timing when ready, else the draft. */
export async function seriesPreviewPage(
  id: string,
  sceneId: string,
): Promise<string> {
  const slots = resolveSeriesSlots(await readDraft(id), seriesEpisodeDir(id)),
    episode = slots.episode;
  const scene = episode.scenes.find((s) => s.id === sceneId);
  if (!scene) throw new ProviderError(`No scene ${sceneId}`, 404);
  const mediaUrls = Object.fromEntries(
    slots.credits
      .filter((c) => c.source !== "local-raster")
      .map((c) => [
        c.file,
        c.fallback
          ? episode.artwork?.assets.some((a) => a.id === c.source)
            ? "data:image/png;base64," +
              slots.files.get(c.file)!.toString("base64")
            : "/series-art/" + c.source + ".png"
          : seriesMediaUrl(id, c.source),
      ]),
  );
  for (const c of slots.credits) {
    if (c.source === "local-raster" && c.scene === scene.slug)
      mediaUrls[c.file] =
        "data:image/png;base64," + slots.files.get(c.file)!.toString("base64");
  }
  const timing =
    (await readyTiming(id, sceneAudioKey(episode, scene))) ??
    draftSceneTiming(scene);
  return scenePreviewPage({
    episode,
    sceneId,
    timing,
    cached: await cachedCafeTimings(id,episode),
    kit: "/api/series-preview/kit",
    media: seriesMediaUrl(id, ""),
    mediaUrls,
  });
}

export interface SeriesPreviewFrames {
  scene: string;
  /** "voiced": the scene's real timing; "draft": timing estimated from its words. */
  timing: "voiced" | "draft";
  dur: number;
  frames: Array<{ t: number; label: string; jpeg: string }>;
}

/**
 * Frames of one previewed scene at the given moments (default: the middle of
 * each line), taken from the scene's preview page in a headless Chrome. For an
 * agent that cannot watch the player: the same frames the render will capture.
 */
export async function seriesPreviewFrames(input: {
  id: string;
  sceneId: string;
  at?: PreviewAnchor[];
  /** This studio's origin, which the headless page loads the scene from. */
  origin: string;
}): Promise<SeriesPreviewFrames> {
  const { id, sceneId } = input;
  const episode = await readDraft(id);
  const scene = episode.scenes.find((s) => s.id === sceneId);
  if (!scene) throw new ProviderError(`No scene ${sceneId}`, 404);
  const voiced = await readyTiming(id, sceneAudioKey(episode, scene));
  const timing = voiced ?? draftSceneTiming(scene);
  const moments = previewFrameTimes(timing, input.at);
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 960, height: 540 });
    await page.goto(
      `${input.origin}/api/series-episodes/${id}/preview/${sceneId}`,
      { waitUntil: "load" },
    );
    await page.waitForFunction(
      () => Boolean((window as { PREVIEW?: unknown }).PREVIEW),
      { timeout: 15_000 },
    );
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const frames: SeriesPreviewFrames["frames"] = [];
    for (const m of moments) {
      await page.evaluate((t) => {
        (window as { PREVIEW?: { seek(t: number): void } }).PREVIEW!.seek(t);
      }, m.t);
      await new Promise((r) => setTimeout(r, 60));
      const shot = await page.screenshot({ type: "jpeg", quality: 72 });
      frames.push({ ...m, jpeg: Buffer.from(shot).toString("base64") });
    }
    return {
      scene: sceneId,
      timing: voiced ? "voiced" : "draft",
      dur: timing.dur,
      frames,
    };
  } finally {
    await browser.close();
  }
}
