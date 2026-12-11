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
import { z } from "zod";
import { buildCaptions } from "@/lib/captions";
import { productionFindings } from "@/series/production-review";
import { seriesBibliography } from "@/series/evidence";
import { seriesMediaFiles } from "@/series/project";
import { episodeSchema, timelineSchema } from "@/series/schema";
import { SERIES_PLATFORM_PRESETS, platformThumbArgs } from "@/series/platforms";
import { ProviderError } from "@/providers/voice/types";
import {
  getSeriesRender,
  seriesEpisodeDir,
  seriesArtifactBase,
  seriesRenderFilePath,
  episodeRevision,
  rejectEpisodeCredentials,
} from "./series-episodes";

const snapshotSchema = z.object({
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
  version: z.literal(1),
  episodeHash: z.string().regex(/^[a-f0-9]{64}$/),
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
function portable(value: unknown, replacements: Set<string>): unknown {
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
      .map((x) => portable(x, replacements));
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
      Object.entries(value).map(([k, v]) => [k, portable(v, replacements)]),
    );
  }
  if (
    typeof value === "string" &&
    /(?:file:\/\/|(?:^|\s)(?:\/(?:Users|home|private|tmp|Volumes)\/|[A-Za-z]:[\\/]|\\\\))/.test(
      value,
    )
  )
    throw new ProviderError(
      "Remove personal file paths from authored text before exporting.",
      422,
    );
  return value;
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
) {
  const data = snapshotSchema.parse(raw),
    target = path.join(root, fileName.parse(name));
  signal?.throwIfAborted();
  const replacements = new Set<string>();
  rejectEpisodeCredentials([data.input, data.episode, data.credits]);
  const episode = episodeSchema.parse(portable(data.episode, replacements));
  const source = portable(data.input, replacements);
  const hash = episodeRevision(episode);
  async function result() {
    const checked = await verifyCreatorBundle(target);
    if (checked.manifest.episodeHash !== hash)
      throw new ProviderError("This folder belongs to another episode.", 409);
    return {
      folder: name,
      files: checked.files,
      episodeHash: hash,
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
  const temp = await mkdtemp(path.join(root, ".creator-"));
  try {
    if (data.cover) replacements.add("Supply the original Studio cover.");
    for (const f of [
      ...seriesMediaFiles(episode),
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
    const cues = lines.map((l) => ({
      text: l.text,
      startFrame: Math.round(l.start * 1000),
      endFrame: Math.round(l.end * 1000),
    }));
    const title = episode.episode.mark;
    const platform = data.platform
      ? SERIES_PLATFORM_PRESETS[data.platform]
      : undefined;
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
      "credits.json": pretty(
        portable(
          {
            media: data.credits,
            sources: seriesBibliography(episode),
            characters: data.episode.characters?.map((c) => ({
              id: c.id,
              name: c.name,
              ...c.rights,
            })),
            art: episode.artwork?.attribution,
          },
          replacements,
        ),
      ),
      "review.json": pretty({
        timing: "draft",
        findings: productionFindings(episode),
      }),
    };
    for (const [f, v] of Object.entries(files))
      await writeFile(path.join(temp, f), v, { signal });
    await copyFile(video, path.join(temp, basename + ".mp4"));
    signal?.throwIfAborted();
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
    for (const [i, t] of options.entries()) {
      const at = Math.min(
        data.timeline.total - 0.05,
        data.timeline.total * (i === options.length - 1 ? 0.72 : 0.32),
      );
      await promisify(execFile)(
        "ffmpeg",
        platformThumbArgs(
          t,
          video,
          path.join(temp, basename + "." + t.name + ".jpg"),
          Math.max(0, at),
        ),
        { signal, timeout: 30000 },
      );
    }
    const sums: Record<string, string> = {};
    for (const f of (await readdir(temp)).sort())
      sums[f] = await checksum(path.join(temp, f));
    await writeFile(
      path.join(temp, "manifest.json"),
      pretty({
        version: 1,
        episodeHash: hash,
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
  );
  return {
    ...result,
    folder: "media/series/" + id + "/bundles/" + result.folder,
  };
}
