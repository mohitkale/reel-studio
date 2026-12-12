import { z } from "zod";
import { compileSeries } from "@/series/compile";
import type { DirectionAction } from "@/series/compile-request";
import { episodeSchema, type SeriesEpisode } from "@/series/schema";
import { videoStoryboardSchema } from "@/storyboard/schema";
import { draftSceneTiming, scenePreviewPage } from "@/series/preview";
import { seriesKitFile, seriesMediaFiles } from "@/series/project";
import { SERIES_FRAMES } from "@/series/aspect";
import { framedScene } from "@/series/formats";
import { resolveSeriesSlots } from "./series-media-slots";
import { getAssetStore } from "./storage";
import { ProviderError } from "@/providers/voice/types";
import {
  getSeriesEpisode,
  seriesEpisodeDir,
  updateSeriesEpisode,
  episodeRevision,
} from "./series-episodes";

const rawScene = z.record(z.string(), z.unknown());
const savedSchema = z.looseObject({
  scenes: z.array(rawScene),
  authoring: z.looseObject({
    source: z.looseObject({ scenes: z.array(rawScene) }),
    lockedScenes: z.array(z.string()),
    directionUndo: z
      .object({
        scene: z.string(),
        appliedHash: z.string(),
        cut: rawScene,
        source: rawScene,
        locked: z.boolean().optional(),
      })
      .optional(),
  }),
});
async function frames(id: string, episodes: SeriesEpisode[], index: number) {
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    const origin = "http://127.0.0.1";
    const resolved = episodes.map((e) =>
      resolveSeriesSlots(e, seriesEpisodeDir(id)),
    );
    const validMedia = new Set(seriesMediaFiles(resolved[0]!.episode));
    const localSlots = resolved[0]!.files;
    let html = "";
    await page.setRequestInterception(true);
    page.on("request", async (r) => {
      try {
        const u = new URL(r.url());
        if (u.origin !== origin) return await r.abort();
        if (u.pathname === "/scene")
          return await r.respond({ contentType: "text/html", body: html });
        if (u.pathname.startsWith("/kit/")) {
          const asset = seriesKitFile(u.pathname.slice(5));
          if (asset)
            return await r.respond({
              contentType: asset.type,
              body: asset.body,
            });
        }
        const file = decodeURIComponent(u.pathname.slice(7));
        if (u.pathname.startsWith("/media/") && localSlots.has(file))
          return await r.respond({ body: localSlots.get(file)! });
        if (u.pathname.startsWith("/media/") && validMedia.has(file))
          return await r.respond({
            body: await getAssetStore().get("series/" + id + "/" + file),
          });
        await r.abort();
      } catch {
        await r.abort().catch(() => undefined);
      }
    });
    const results: string[] = [];
    for (const { episode } of resolved) {
      const scene = episode.scenes[index]!,
        timing = draftSceneTiming(scene);
      const frame = SERIES_FRAMES[episode.episode.aspect ?? "16:9"];
      await page.setViewport({
        width: Math.round(frame.w / 4),
        height: Math.round(frame.h / 4),
      });
      html = scenePreviewPage({
        episode,
        sceneId: scene.id,
        timing,
        kit: "/kit",
        media: "/media/",
      });
      await page.goto(origin + "/scene", { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.evaluate(
        (t) =>
          (
            window as unknown as { PREVIEW: { seek(t: number): void } }
          ).PREVIEW.seek(t),
        timing.lines.at(-1)?.end ?? timing.dur * 0.8,
      );
      results.push(
        await page.screenshot({
          type: "jpeg",
          quality: 73,
          encoding: "base64",
        }),
      );
    }
    return results;
  } finally {
    await browser.close();
  }
}
export async function editDirection(input: DirectionAction) {
  const { id, direction } = input;
  const saved = savedSchema.safeParse((await getSeriesEpisode(id)).json);
  if (!saved.success)
    throw new ProviderError(
      "Save a compact storyboard to edit direction.",
      400,
    );
  const raw = saved.data,
    revision = episodeRevision(raw);
  const stale = () =>
    new ProviderError(
      "The episode changed. Compare its current direction before applying.",
      409,
    );
  if (input.revision !== undefined && revision !== input.revision)
    throw stale();
  if (direction.action !== "compare" && !input.revision) throw stale();
  const episode = episodeSchema.parse(raw),
    i = episode.scenes.findIndex((s) => s.slug === direction.scene);
  if (i < 0) throw new ProviderError("Unknown scene key.", 400);
  const { authoring } = raw;
  const board = videoStoryboardSchema.parse(authoring.source);
  const sourceIndex = board.scenes.findIndex(
    (s, n) =>
      (s.staging?.key ?? "s" + String(n + 1).padStart(2, "0")) ===
      direction.scene,
  );
  if (sourceIndex < 0)
    throw new ProviderError("This scene has no compact source.", 409);
  const original = authoring.source.scenes[sourceIndex]!,
    staging = board.scenes[sourceIndex]!.staging;
  const locked =
    authoring.lockedScenes.includes(direction.scene) || !!staging?.locked;
  const undo = authoring.directionUndo;
  const canUndo =
    undo?.scene === direction.scene &&
    episodeRevision([raw.scenes[i], original]) === undo.appliedHash &&
    (!locked || !!undo.locked);
  if (locked && direction.action === "compare")
    return { revision, locked, canUndo };
  if (locked && direction.action === "apply")
    throw new ProviderError("Unlock this scene to change its direction.", 409);
  const release = () => {
    authoring.lockedScenes = authoring.lockedScenes.filter(
      (key) => key !== direction.scene,
    );
  };
  if (direction.action === "unlock") {
    if (!locked) throw stale();
    release();
    original.staging = { ...staging, locked: false };
    // Keep a valid undo across unlock, without blessing a later manual edit.
    if (canUndo && undo) {
      delete undo.locked;
      undo.appliedHash = episodeRevision([raw.scenes[i], original]);
    }
  } else if (direction.action === "undo") {
    if (undo?.scene !== direction.scene)
      throw new ProviderError(
        "No direction change to undo for this scene.",
        409,
      );
    if (!canUndo) throw stale();
    if (undo.locked) release();
    raw.scenes[i] = undo.cut;
    authoring.source.scenes[sourceIndex] = undo.source;
    delete authoring.directionUndo;
  } else {
    if (
      staging?.direction?.hold ||
      board.scenes[sourceIndex + 1]?.staging?.direction?.hold
    )
      throw new ProviderError(
        "Release the linked hold before changing this framing.",
        400,
      );
    const candidate = (variant: number) => {
      const source = structuredClone(authoring.source);
      const next = {
        ...staging,
        ...(direction.action === "apply" && direction.lock
          ? { locked: true }
          : {}),
        direction: {
          ...staging?.direction,
          beat: staging?.direction?.beat ?? "explanation",
          variant,
        },
      };
      source.scenes[sourceIndex] = { ...original, staging: next };
      const generated = compileSeries(source).episode.scenes[sourceIndex]!,
        current = episode.scenes[i]!;
      if (!current.compose || !generated.compose || !generated.direction)
        throw new ProviderError(
          "This scene requires a composition to change direction.",
          400,
        );
      const cut = {
        ...raw.scenes[i],
        direction: generated.direction,
        compose: {
          ...current.compose,
          camera: generated.compose.camera,
          transition: generated.compose.transition,
        },
      };
      const preview = episodeSchema.parse({
        ...raw,
        scenes: raw.scenes.map((s, n) => (n === i ? cut : s)),
      });
      return { cut, source, preview, variant };
    };
    if (direction.action === "compare") {
      const options = [0, 1, 2].map(candidate);
      const pictures = await frames(
        id,
        options.map((o) => o.preview),
        i,
      );
      return {
        revision,
        locked,
        canUndo,
        choices: options.map((o, n) => ({
          variant: o.variant,
          shot: o.cut.direction,
          zoom:
            framedScene(
              o.preview.scenes[i]!,
              episode.episode.aspect ?? "16:9",
            ).compose!.camera.at(-1)?.zoom ?? 1,
          jpeg: pictures[n]!,
        })),
      };
    }
    const selected = candidate(direction.variant);
    if (direction.lock) authoring.lockedScenes.push(direction.scene);
    authoring.directionUndo = {
      scene: direction.scene,
      ...(direction.lock ? { locked: true } : {}),
      appliedHash: episodeRevision([
        selected.cut,
        selected.source.scenes[sourceIndex],
      ]),
      cut: raw.scenes[i]!,
      source: original,
    };
    raw.scenes[i] = selected.cut;
    authoring.source = selected.source;
  }
  const updated = await updateSeriesEpisode(id, { episode: raw, revision });
  return {
    id,
    revision: episodeRevision(updated.json),
    episode: updated.json,
    locked: direction.action === "apply" && !!direction.lock,
    canUndo:
      direction.action === "apply" ||
      (direction.action === "unlock" && canUndo),
  };
}
