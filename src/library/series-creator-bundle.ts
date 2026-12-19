import { communityPin } from "@/series/community-pin";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { portraitCover } from "@/series/portrait-cover";
import { renderCover, writeCoverCrop } from "./series-platform-export";
import sharp from "sharp";
import { z } from "zod";
import { buildCaptions } from "@/lib/captions";
import { productionFindings } from "@/series/production-review";
import {
  publicCitations,
  seriesBibliography,
  seriesEvidenceSchema,
} from "@/series/evidence";
import { seriesMediaFiles } from "@/series/project";
import {
  episodeSchema,
  timelineSchema,
  type SeriesEpisode,
} from "@/series/schema";
import { SERIES_PLATFORM_PRESETS, platformThumbArgs } from "@/series/platforms";
import { ProviderError } from "@/providers/voice/types";
import {
  getSeriesRender,
  seriesEpisodeDir,
  seriesArtifactBase,
  seriesRenderFilePath,
  episodeRevision,
  rejectEpisodeCredentials,
  type SeriesRenderView,
} from "./series-episodes";

const variation = z
  .object({
    id: z.string().regex(/^ep_[a-z0-9]{10}$/),
    revision: z.string().regex(/^[a-f0-9]{64}$/),
    variant: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .optional();
const snapshotSchema = z.object({
  community: communityPin.optional(),
  variation,
  episode: episodeSchema,
  input: z.unknown(),
  quality: z.string(),
  platform: z
    .enum(["youtube", "shorts", "reels", "tiktok", "linkedin"])
    .nullable(),
  timeline: timelineSchema,
  credits: z.array(
    z.object({
      scene: z.string(),
      slot: z.string(),
      source: z.string(),
      sha256: z.string(),
      credit: z.string(),
      license: z.string(),
      fallback: z.boolean(),
    }),
  ),
  cover: z.boolean(),
});
const pretty = (x: unknown) => JSON.stringify(x, null, 2) + "\n";
const fileName = z.string().regex(/^[a-z0-9][a-z0-9.-]{0,100}$/);
const manifestSchema = z.strictObject({
  variation,
  version: z.literal(1),
  episodeHash: z.string().regex(/^[a-f0-9]{64}$/),
  originalEpisodeHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  snapshotHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  files: z.record(fileName, z.string().regex(/^[a-f0-9]{64}$/)),
  replacements: z.array(z.string()),
});
async function checksum(file: string) {
  if (!(await lstat(file)).isFile())
    throw Error("Bundle entry must be a regular file.");
  const hash = createHash("sha256");
  for await (const data of createReadStream(file)) hash.update(data);
  return hash.digest("hex");
}
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");

function bundleCitations(episode: SeriesEpisode, geo: boolean) {
  const book = publicCitations(seriesBibliography(episode));
  if (!geo) return book;
  const sources = new Map(episode.evidence?.sources.map((s) => [s.id, s]));
  const datasets = episode.scenes.flatMap((scene) =>
    (scene.compose?.elements ?? []).flatMap((element) => {
      if (
        element.type !== "geo-map" &&
        !(element.type === "recipe" && element.recipe === "vector-map")
      )
        return [];
      const data = element.map.data;
      if (!data) return [];
      return [
        {
          scene: scene.slug,
          sourceId: data.sourceId,
          revision: element.map.sources?.find(
            (s) => s.layer === "data" && s.sourceId === data.sourceId,
          )?.revision,
          sha256: data.sha256,
          unit: data.unit,
          dates: [...new Set(data.rows.map((row) => row.date))].sort(),
        },
      ];
    }),
  );
  return {
    ...book,
    bibliography: book.bibliography.map((item) => {
      const source = sources.get(item.sourceId);
      return {
        ...item,
        revision: source?.revision,
        sha256: source?.sha256,
        rights: source?.rights,
        attribution: source?.attribution,
      };
    }),
    ...(datasets.length ? { datasets } : {}),
  };
}

// Retain the excerpt IDs needed to reopen historical panels, but never
// transfer editorial sign-off to a remix that lacks the original text.
function evidenceCopy(raw: unknown, replacements: Set<string>) {
  const evidence = seriesEvidenceSchema.parse(raw);
  if (
    !evidence.sources.some((s) => s.excerpts.length) &&
    !evidence.claims.length &&
    !evidence.conflicts.length
  )
    return evidence;
  replacements.add(
    "Restore the original source text and review claims before factual use.",
  );
  const receipt = (kind: string, text: string) =>
    /^Original (excerpt|claim|note) withheld · SHA-256 [a-f0-9]{64}$/.test(text)
      ? text
      : `Original ${kind} withheld · SHA-256 ${digest(text)}`;
  return {
    ...evidence,
    reviewedClaims: [],
    strict: false,
    sources: evidence.sources.map((s) => ({
      ...s,
      excerpts: s.excerpts.map((e) => ({
        ...e,
        text: receipt("excerpt", e.text),
      })),
    })),
    claims: evidence.claims.map((c) => ({
      ...c,
      text: receipt("claim", c.text),
    })),
    conflicts: evidence.conflicts.map((c) => ({
      ...c,
      description: receipt("note", c.description),
    })),
  };
}
function portable(
  value: unknown,
  replacements: Set<string>,
  geo = false,
): unknown {
  if (Array.isArray(value))
    return value
      .filter((x) => {
        if (x?.rights?.license !== "Creator-owned" || !Array.isArray(x.layers))
          return true;
        replacements.add(
          "Supply original character " + x.id + " with permission.",
        );
        return false;
      })
      .map((x) => portable(x, replacements, geo));
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (
        /(?:password|private[_-]?key|access[_-]?token|refresh[_-]?token|api[_-]?key|client[_-]?secret|authorization)$/i.test(
          key,
        )
      )
        throw new ProviderError(
          "Remove credential fields before exporting.",
          422,
        );
    }
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => {
        if (
          geo &&
          k === "evidence" &&
          v &&
          typeof v === "object" &&
          "sources" in v
        )
          return [k, portable(evidenceCopy(v, replacements), replacements)];
        if (
          geo &&
          typeof v === "string" &&
          /^(file|src|clip|photo|image|logo|intro|outro)$/.test(k) &&
          /\.(png|jpe?g|webp|gif|mp4|webm|mp3|wav|m4a|ogg|aac|html)$/i.test(v)
        ) {
          const pin =
            k === "file" &&
            "sha256" in value &&
            typeof value.sha256 === "string" &&
            /^[a-f0-9]{64}$/.test(value.sha256)
              ? value.sha256
              : digest(v);
          const name = "media/" + pin + path.extname(v).toLowerCase();
          replacements.add("Supply creator file " + name);
          return [k, name];
        }
        return [k, portable(v, replacements, geo)];
      }),
    );
  }
  if (
    typeof value === "string" &&
    (/(?:file:\/\/|(?:^|\s)(?:\/(?:Users|home|private|tmp|Volumes)\/|[A-Za-z]:[\\/]|\\\\|~\/))/i.test(
      value,
    ) ||
      (geo &&
        /(?:^|[\s(])(?:\.{1,2}|media|slots|\/mnt|\/var|\/storage)[\\/]/i.test(
          value,
        )))
  )
    throw new ProviderError(
      "Remove personal file paths from authored text before exporting.",
      422,
    );
  return value;
}
/** Only a web request for a real render may open its existing delivery folder. */
export async function creatorBundleFolder(id: string, jobId: string) {
  await seriesRenderFilePath(id, jobId);
  const root = path.join(seriesEpisodeDir(id), "bundles");
  const folder = path.join(root, fileName.parse(jobId));
  if (!(await lstat(root)).isDirectory() || !(await lstat(folder)).isDirectory())
    throw new ProviderError("Export a creator bundle first.", 404);
  return folder;
}

export async function verifyCreatorBundle(folder: string) {
  if (!(await lstat(folder)).isDirectory())
    throw Error("Choose a local creator bundle directory.");
  const manifestFile = path.join(folder, "manifest.json");
  await checksum(manifestFile);
  const manifest = manifestSchema.parse(
    JSON.parse(await readFile(manifestFile, "utf8")),
  );
  const names = Object.keys(manifest.files).sort();
  const entries = (await readdir(folder)).sort();
  if (
    JSON.stringify(entries) !==
    JSON.stringify([...names, "manifest.json"].sort())
  )
    throw Error("Bundle file list differs from its manifest.");
  for (const name of names)
    if ((await checksum(path.join(folder, name))) !== manifest.files[name])
      throw Error("Checksum mismatch for " + name);
  const episode = episodeSchema.parse(
    JSON.parse(await readFile(path.join(folder, "episode.json"), "utf8")),
  );
  if (episodeRevision(episode) !== manifest.episodeHash)
    throw Error("Normalized episode hash mismatch.");
  return { manifest, episode, files: entries };
}
export async function writeCreatorBundle(
  root: string,
  name: string,
  video: string,
  raw: unknown,
  signal?: AbortSignal,
  render?: Pick<SeriesRenderView, "quality" | "platform" | "aspect">,
) {
  const data = snapshotSchema.parse(raw),
    target = path.join(root, fileName.parse(name));
  signal?.throwIfAborted();
  const replacements = new Set<string>();
  rejectEpisodeCredentials([data.input, data.episode, data.credits]);
  const geo = data.episode.scenes.some((scene) =>
    scene.compose?.elements.some(
      (el) =>
        el.type === "geo-map" ||
        (el.type === "recipe" && el.recipe === "vector-map") ||
        ((el.type === "historical-panel" ||
          (el.type === "recipe" && el.recipe === "dated-history")) &&
          el.history.kind !== "family"),
    ),
  );
  if (
    geo &&
    render &&
    (render.platform !== data.platform ||
      render.quality !== data.quality ||
      render.aspect !== (data.episode.episode.aspect ?? "16:9"))
  )
    throw new ProviderError(
      "The platform, frame or quality differs from the saved render.",
      409,
    );
  const citations = bundleCitations(data.episode, geo);
  const protectSources = Boolean(
    citations.mapCredits?.length || citations.historyCredits?.length,
  );
  const episode = episodeSchema.parse(
    portable(data.episode, replacements, protectSources),
  );
  const source = portable(data.input, replacements, protectSources);
  const hash = episodeRevision(episode);
  const originalEpisodeHash = protectSources
    ? episodeRevision(data.episode)
    : undefined;
  const snapshotHash = geo ? episodeRevision(raw) : undefined;
  // Derive all shared text from the saved cut, even on retry. A self-consistent
  // manifest alone cannot detect a rewritten credit, caption or platform.
  const { files, basename, options } = materials();
  async function result() {
    const checked = await verifyCreatorBundle(target);
    if (
      episodeRevision(checked.manifest.variation ?? null) !==
        episodeRevision(data.variation ?? null) ||
      checked.manifest.episodeHash !== hash ||
      (geo && !checked.manifest.originalEpisodeHash) ||
      (checked.manifest.originalEpisodeHash ?? hash) !==
        (originalEpisodeHash ?? hash)
    )
      throw new ProviderError("This folder belongs to another episode.", 409);
    if (geo) {
      const { manifest } = checked;
      if (manifest.snapshotHash !== snapshotHash)
        throw new ProviderError(
          "This folder belongs to another render snapshot.",
          409,
        );
      const images = options.map((t) => basename + "." + t.name + ".jpg");
      const expected = [
        ...Object.keys(files),
        basename + ".mp4",
        ...images,
      ].sort();
      if (
        JSON.stringify(expected) !==
          JSON.stringify(Object.keys(manifest.files).sort()) ||
        JSON.stringify(manifest.replacements) !==
          JSON.stringify([...replacements].sort())
      )
        throw new ProviderError(
          "The saved Geo bundle has missing or unexpected materials.",
          409,
        );
      for (const [key, text] of Object.entries(files))
        if (manifest.files[key] !== digest(text))
          throw new ProviderError(
            "The saved Geo bundle differs from the render snapshot in " + key,
            409,
          );
      if (manifest.files[basename + ".mp4"] !== (await checksum(video)))
        throw new ProviderError(
          "The saved Geo bundle MP4 differs from the original cut.",
          409,
        );
      for (const [i, thumbnail] of options.entries()) {
        const image = await sharp(path.join(target, images[i]!)).metadata();
        if (
          image.format !== "jpeg" ||
          image.width !== thumbnail.w ||
          image.height !== thumbnail.h
        )
          throw new ProviderError("Restore the original Geo thumbnails.", 409);
      }
    }
    return {
      folder: name,
      files: checked.files,
      episodeHash: hash,
      ...(geo
        ? {
            snapshotHash,
            originalEpisodeHash,
            manifestHash: episodeRevision(checked.manifest),
          }
        : {}),
      replacements: checked.manifest.replacements,
    };
  }
  await mkdir(root, { recursive: true });
  if (
    await lstat(target).then(
      () => true,
      (e) => {
        if (e.code === "ENOENT") return false;
        throw e;
      },
    )
  )
    return result();
  function materials() {
    if (data.cover) replacements.add("Supply the original Studio cover.");
    for (const f of [
      ...seriesMediaFiles(episode),
      episode.score.soundtrack?.file,
      episode.brand?.intro,
      episode.brand?.outro,
    ])
      if (f) replacements.add("Supply creator file " + f);
    for (const c of data.credits)
      if (!c.fallback)
        replacements.add(
          "Supply creator slot " + c.slot + " (" + c.sha256 + ")",
        );
    const lines = data.timeline.scenes.flatMap((s) => s.lines);
    portable([data.quality, lines], replacements);
    const cues = lines.map((l) => ({
      text: l.text,
      startFrame: Math.round(l.start * 1000),
      endFrame: Math.round(l.end * 1000),
    }));
    const title = episode.episode.mark;
    const platform = data.platform
      ? SERIES_PLATFORM_PRESETS[data.platform]
      : undefined;
    if (
      geo &&
      platform &&
      platform.aspect !== (episode.episode.aspect ?? "16:9")
    )
      throw new ProviderError(
        "The selected platform differs from the rendered aspect.",
        409,
      );
    const basename = data.platform ?? "episode";
    const settings = {
      quality: data.quality,
      aspect: episode.episode.aspect ?? "16:9",
      platform: data.platform,
      channel: episode.channel ?? null,
      voice: episode.voice,
      brand: episode.brand ?? null,
      score: episode.score,
      captions: episode.episode.captions ?? null,
      duration: data.timeline.total,
    };
    const files: Record<string, string> = {
      "episode.json": pretty(episode),
      "input.json": pretty(source),
      ...(episode.promo
        ? {
            "promo-inputs.json": pretty({
              version: 1,
              illustrative: episode.promo.illustrative,
              credit: episode.promo.credit,
              required: (episode.promo.clips ?? []).filter((c) => !c.fallback),
              generatedFallbacks: (episode.promo.clips ?? [])
                .filter((c) => c.fallback)
                .map((c) => c.scene),
            }),
          }
        : {}),
      "settings.json": pretty(settings),
      "title.txt": title + "\n",
      "description.txt":
        lines
          .slice(0, 2)
          .map((l) => l.text)
          .join(" ") + "\n",
      "transcript.txt":
        lines.map((l) => (l.who ? l.who + ": " : "") + l.text).join("\n") +
        "\n",
      "captions.srt": buildCaptions(cues, 1000, "srt"),
      "captions.vtt": buildCaptions(cues, 1000, "vtt"),
      ...(geo ? { "bibliography.json": pretty(citations) } : {}),
      "credits.json": pretty(
        portable(
          {
            community: data.community,
            media: data.credits.map((c) =>
              (protectSources && !c.fallback) ||
              (geo && !/^[a-z0-9_-]+$/i.test(c.source))
                ? {
                    ...c,
                    source: c.fallback
                      ? "bundled-media"
                      : c.slot === "geo-raster"
                        ? "local-raster"
                        : "local-media",
                  }
                : c,
            ),
            sources: citations,
            ...(episode.promo
              ? {
                  promo: {
                    credit: episode.promo.credit,
                    illustrative: episode.promo.illustrative,
                    inputs: episode.promo.clips
                      ?.filter((c) => !c.fallback)
                      .map(({ scene, credit, sha256 }) => ({
                        scene,
                        credit,
                        sha256,
                      })),
                  },
                }
              : {}),
            characters: data.episode.characters?.map((c) => ({
              id: c.id,
              name: c.name,
              ...c.rights,
            })),
            art: episode.artwork?.attribution,
          },
          replacements,
          geo,
        ),
      ),
      "review.json": pretty({
        timing: "draft",
        findings: productionFindings(data.episode),
      }),
    };
    const thumbs = platform?.thumbs ?? [
      { name: "wide", w: 1280, h: 720, label: "Wide" },
      { name: "portrait", w: 720, h: 1280, label: "Portrait" },
    ];
    const options = [
      ...thumbs,
      {
        name: "alternative",
        w: thumbs[0]!.w,
        h: thumbs[0]!.h,
        label: "Alternative",
      },
    ];
    return { files, basename, options };
  }
  const temp = await mkdtemp(path.join(root, ".creator-"));
  try {
    for (const [f, v] of Object.entries(files))
      await writeFile(path.join(temp, f), v, { signal });
    await copyFile(video, path.join(temp, basename + ".mp4"));
    signal?.throwIfAborted();
    const cover = renderCover(seriesArtifactBase(video, data.platform));
    const aspect = render?.aspect ?? (data.platform
      ? SERIES_PLATFORM_PRESETS[data.platform].aspect
      : episode.episode.aspect ?? "16:9");
    for (const t of options) {
      signal?.throwIfAborted();
      const alt = t.name === "alternative";
      const targetFile = path.join(temp, basename + "." + t.name + ".jpg");
      // A platform thumbnail is pinned to this render, including legacy renders
      // that sampled a scene without creating a separate title image.
      const published = data.platform === "youtube" && !alt
        ? seriesArtifactBase(video, data.platform) + ".youtube.thumb.jpg" : undefined;
      if (published && (await lstat(published).catch(() => null))?.isFile()) {
        await copyFile(published, targetFile);
      } else if (cover && !alt) {
        // The generic bundle includes both orientations. Preserve the complete
        // cover on a different canvas, but use the platform's true grid crop.
        const fit = !data.platform && (t.w > t.h ? "16:9" : "9:16") !== aspect
          ? "contain" : "cover";
        await writeCoverCrop(cover, t, targetFile, fit);
      } else if (aspect === "9:16") {
        await sharp(Buffer.from(portraitCover(episode.episode.mark, alt, episode.episode.coverHeadline)))
          .resize(t.w, t.h, {
            fit: t.h >= t.w ? "cover" : "contain",
            background: alt ? "#371c31" : "#0a2047",
          })
          .jpeg({ quality: 92 }).toFile(targetFile);
      } else {
        // Preserve frame-based alternatives for landscape and square videos.
        const at = Math.min(data.timeline.total - 0.05, data.timeline.total * (alt ? 0.72 : 0.32));
        await promisify(execFile)(
          "ffmpeg", platformThumbArgs(t, video, targetFile, Math.max(0, at)),
          { signal, timeout: 30000 },
        );
      }
    }
    const sums: Record<string, string> = {};
    for (const f of (await readdir(temp)).sort())
      sums[f] = await checksum(path.join(temp, f));
    await writeFile(
      path.join(temp, "manifest.json"),
      pretty({
        version: 1,
        episodeHash: hash,
        variation: data.variation,
        originalEpisodeHash,
        snapshotHash,
        files: sums,
        replacements: [...replacements].sort(),
      }),
    );
    signal?.throwIfAborted();
    try {
      await rename(temp, target);
    } catch (e) {
      if (
        !["EEXIST", "ENOTEMPTY", "EPERM"].includes(
          (e as NodeJS.ErrnoException).code ?? "",
        )
      )
        throw e;
    }
    return await result();
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
export async function exportSavedCreatorBundle(
  id: string,
  jobId: string,
  signal?: AbortSignal,
) {
  const render = await getSeriesRender(id, jobId);
  if (render.state !== "succeeded" || !render.videoUrl)
    throw new ProviderError("Choose a finished local render.", 409);
  const dir = seriesEpisodeDir(id);
  const video = await seriesRenderFilePath(id, jobId);
  const namedSnapshot =
    seriesArtifactBase(video, render.platform) + ".remix.json";
  const raw = await readFile(namedSnapshot, "utf8").catch((e) => {
    if (e.code === "ENOENT")
      throw new ProviderError(
        "Render this episode again to pin its voiced timings for a bundle.",
        409,
      );
    throw e;
  });
  const result = await writeCreatorBundle(
    path.join(dir, "bundles"),
    jobId,
    video,
    JSON.parse(raw),
    signal,
    render,
  );
  return {
    ...result,
    folder: "media/series/" + id + "/bundles/" + result.folder,
  };
}
