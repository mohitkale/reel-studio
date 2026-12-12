import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";
import { SERIES_FRAMES } from "@/series/aspect";
import { draftTimeline } from "@/series/draft";
import { draftSceneTiming, scenePreviewPage } from "@/series/preview";
import {
  productionFindings,
  reviewOptions,
  reviewPatch,
  type Finding,
} from "@/series/production-review";
import { writeSeriesProject } from "@/series/project";
import { episodeSchema, type SeriesEpisode } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
import {
  checkSeriesEpisode,
  episodeRevision,
  getSeriesEpisode,
  seriesEpisodeDir,
  updateSeriesEpisode,
} from "./series-episodes";
import { resolveSeriesSlots } from "./series-media-slots";

async function reviewFrames(
  episode: SeriesEpisode,
  root: string,
  work: string,
  rows: Finding[],
) {
  if (!rows.length) return [];
  const timeline = draftTimeline(episode),
    aspect = episode.episode.aspect ?? "16:9";
  writeSeriesProject({
    episode,
    episodeDir: root,
    dir: work,
    timeline,
    aspect,
  });
  const resolved = resolveSeriesSlots(episode, root).episode;
  const { default: p } = await import("puppeteer");
  const browser = await p.launch({
    executablePath: process.env.REEL_VERIFY_CHROME,
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  try {
    const page = await browser.newPage();
    const frame = SERIES_FRAMES[aspect];
    await page.setViewport({ width: frame.w / 4, height: frame.h / 4 });
    const frames = [];
    for (const row of rows) {
      const s = resolved.scenes.find((s) => s.id === row.scene)!;
      const t = timeline.scenes.find((t) => t.id === row.scene)!;
      const at = Math.min(t.dur - 0.01, (row.start + row.end) / 2 - t.start);
      const html = path.join(work, s.id + ".html");
      await writeFile(
        html,
        scenePreviewPage({
          episode: resolved,
          sceneId: s.id,
          timing: draftSceneTiming(s),
          kit: "_kit",
          aspect,
        }),
      );
      await page.goto(pathToFileURL(html).href);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.evaluate(
        (v) =>
          (
            window as unknown as { PREVIEW: { seek(t: number): void } }
          ).PREVIEW.seek(v),
        at,
      );
      frames.push({
        scene: s.id,
        seconds: at + t.start,
        jpeg: await page.screenshot({
          type: "jpeg",
          quality: 65,
          encoding: "base64",
        }),
      });
    }
    return frames;
  } finally {
    await browser.close();
  }
}

export async function inspectProduction(
  input: SeriesEpisode,
  root: string,
  request: z.infer<typeof reviewOptions>,
  previous: SeriesEpisode[] = [],
  lockedScenes: string[] = [],
) {
  const work = await mkdtemp(path.join(os.tmpdir(), "series-review-"));
  try {
    const slots = resolveSeriesSlots(input, root);
    const resolution: Record<string, number> = {};
    for (const credit of slots.credits) {
      // Map coverage is checked by the atlas. Its imagery has no media slot box.
      if (credit.source === "local-raster") continue;
      const s = input.scenes.find((s) => s.slug === credit.scene)!;
      const bytes = slots.files.get(credit.file)!;
      const file = path.join(work, path.basename(credit.file));
      await writeFile(file, bytes);
      const { stdout } = await promisify(execFile)(
        "ffprobe",
        [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=width,height",
          "-of",
          "json",
          file,
        ],
        { timeout: 10000, maxBuffer: 20000 },
      );
      const {
        streams: [dimensions],
      } = z
        .object({
          streams: z
            .array(
              z.object({
                width: z.number().positive(),
                height: z.number().positive(),
              }),
            )
            .min(1),
        })
        .parse(JSON.parse(stdout));
      const [, , w, h] = s.mediaSlot!.box ?? [640, 240, 640, 390];
      resolution[s.id] = Math.min(
        dimensions!.width / w,
        dimensions!.height / h,
      );
    }
    const findings = productionFindings(input, {
      overrides: request.overrides,
      previous,
      lockedScenes,
      resolution,
    });
    const rows = findings.slice(request.offset, request.offset + 4);
    const frames = request.frames
      ? await reviewFrames(input, root, work, rows)
      : [];
    return {
      timing: "draft" as const,
      total: findings.length,
      findings: rows.map((row, i) => ({
        ...row,
        ...(frames[i] ? { frame: frames[i] } : {}),
      })),
      nextOffset:
        request.offset + rows.length < findings.length
          ? request.offset + rows.length
          : null,
      patch: reviewPatch(findings),
    };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
export async function savedProductionReview(
  id: string,
  opts: z.infer<typeof reviewOptions>,
  apply: boolean,
) {
  const saved = await getSeriesEpisode(id),
    raw = saved.json;
  const revision = episodeRevision(raw);
  if (apply && opts.revision !== revision)
    throw new ProviderError(
      "Review the latest saved revision before applying changes.",
      409,
    );
  const checked = checkSeriesEpisode(raw);
  if (!checked.ok || !checked.episode)
    throw new ProviderError("Fix the saved episode first.", 422);
  const previous = await Promise.all(
    [...new Set(opts.priorEpisodes)]
      .filter((p) => p !== id)
      .map(async (p) => episodeSchema.parse((await getSeriesEpisode(p)).json)),
  );
  const root = seriesEpisodeDir(id);
  const lockedScenes = z
    .object({ authoring: z.object({ lockedScenes: z.array(z.string()) }) })
    .safeParse(raw).data?.authoring.lockedScenes;
  const before = await inspectProduction(
    checked.episode,
    root,
    opts,
    previous,
    lockedScenes,
  );
  if (!apply || !before.patch.length)
    return { ...before, revision, applied: false };
  const json = z
    .object({ scenes: z.array(z.looseObject({ lead: z.number().optional() })) })
    .passthrough()
    .parse(raw);
  json.scenes[0]!.lead = before.patch[0]!.value;
  const after = await inspectProduction(
    episodeSchema.parse(json),
    root,
    opts,
    previous,
    lockedScenes,
  );
  await updateSeriesEpisode(id, { episode: json, revision });
  return {
    ...after,
    revision: episodeRevision(json),
    applied: true,
    appliedPatch: before.patch,
  };
}
