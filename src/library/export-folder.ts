import { constants, promises as fs } from "node:fs";
import path from "node:path";

import { buildCaptions, type CaptionCue } from "@/lib/captions";
import { buildPublishingKit } from "@/lib/publishing-kit";
import { getProductionJob } from "@/library/repositories/production-jobs";
import {
  projectToStoryboard,
  publishingStoryboard,
  scriptToStoryboard,
} from "@/library/project-storyboard";
import { getCompletedVideoReview } from "@/library/completed-video-review";
import { LocalDiskStore } from "@/library/storage/local-disk";
import { assertPathInsideRoot } from "@/server/url-safety";
import { renderThumbnailPngs } from "@/library/thumbnail";
import { ProviderError } from "@/providers/voice/types";
import type { Storyboard } from "@/storyboard";
import { getTheme } from "@/video/themes";
import { coverFrames, type ReelProps } from "@/video/types";

export interface ExportFolder {
  /** Absolute path of the folder on this computer. */
  folder: string;
  files: string[];
  /** Missing files in packages reconstructed for older jobs. */
  notes: string[];
}

type PublishingMedia = Pick<
  ReelProps,
  "fps" | "timeline" | "captions" | "coverUrl"
>;
type PublishingScript = Parameters<typeof publishingStoryboard>[0] & {
  id: string;
};

export const THUMBNAILS = [
  "thumbnail-1280x720.png",
  "thumbnail-1080x1920.png",
] as const;
const FILES = [
  "title.txt",
  "description.txt",
  "hashtags.txt",
  "storyboard.json",
  "captions.srt",
  "captions.vtt",
  "video.mp4",
  ...THUMBNAILS,
];

function automaticFolder(source: string): string {
  return path.resolve(
    process.cwd(),
    "media",
    "exports",
    path.parse(source).name,
  );
}

async function hasCompletePackage(folder: string): Promise<boolean> {
  const files: string[] = await fs.readdir(folder).catch(() => []);
  return FILES.every((name) => files.includes(name));
}

async function writePackage(input: {
  folder: string;
  storyboard: Storyboard;
  source: string;
  media: PublishingMedia;
  sceneIds: string[];
  themeId?: string;
  legacy?: boolean;
}): Promise<ExportFolder> {
  const { folder, storyboard, source, media } = input;
  const files: string[] = [];
  const notes: string[] = [];
  const write = async (name: string, data: string | Buffer) => {
    await fs.writeFile(path.join(folder, name), data);
    files.push(name);
  };
  const fps = media.fps || 30;
  const cover = coverFrames(fps, Boolean(media.coverUrl));
  const starts = new Map(
    media.timeline.map((beat) => [beat.sceneId, beat.startFrame]),
  );
  const chapters =
    storyboard.kind === "video"
      ? storyboard.chapters?.flatMap((chapter) => {
          const at = starts.get(input.sceneIds[chapter.startScene] || "");
          if (at === undefined) return [];
          return [
            {
              title: chapter.title,
              startSeconds: at === 0 ? 0 : (cover + at) / fps,
            },
          ];
        })
      : undefined;
  const kit = buildPublishingKit({
    title: storyboard.title,
    publish: storyboard.publish,
    scenes:
      storyboard.kind === "video"
        ? storyboard.scenes
        : storyboard.turns.map((turn) => ({ narration: turn.text })),
    sources: storyboard.sources,
    chapters,
  });
  await write("title.txt", `${kit.title}\n`);
  await write("description.txt", `${kit.description}\n`);
  await write("hashtags.txt", `${kit.hashtagLine}\n`);
  await write("storyboard.json", `${JSON.stringify(storyboard, null, 2)}\n`);
  const cues: CaptionCue[] = media.captions?.enabled
    ? media.captions.cues.map((cue) => ({
        startFrame: cover + cue.startFrame,
        endFrame: cover + cue.endFrame,
        text: cue.text,
      }))
    : [];
  await write("captions.srt", buildCaptions(cues, fps, "srt"));
  await write("captions.vtt", buildCaptions(cues, fps, "vtt"));

  await fs.copyFile(
    source,
    path.join(folder, "video.mp4"),
    constants.COPYFILE_FICLONE,
  );
  files.push("video.mp4");

  const theme = getTheme(
    input.themeId ??
      (storyboard.kind === "video" ? storyboard.theme : undefined),
  );
  try {
    const pngs = await renderThumbnailPngs(
      {
        text: kit.thumbnailText,
        palette: theme?.palette,
        fontFamily: theme?.fonts.heading,
        videoPath: source,
      },
      ["landscape", "vertical"],
    );
    for (const [index, png] of pngs.entries())
      await write(THUMBNAILS[index]!, png);
  } catch (error) {
    if (!input.legacy) throw error;
    notes.push("The thumbnails were left out (they need Chrome).");
  }
  return { folder, files, notes };
}

/** Publish atomically, including when two requests recover the same legacy export. */
async function publishFolder(
  folder: string,
  input: Omit<Parameters<typeof writePackage>[0], "folder">,
) {
  const root = path.dirname(folder);
  await fs.mkdir(root, { recursive: true });
  const staging = await fs.mkdtemp(path.join(root, ".publishing-"));
  try {
    const output = await writePackage({ ...input, folder: staging });
    try {
      await fs.rename(staging, folder);
    } catch (error) {
      if (!(await hasCompletePackage(folder))) throw error;
    }
    return { ...output, folder };
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}

/** Publish a complete package alongside each newly rendered video. */
export async function writeRenderExportFolder(
  source: string,
  script: PublishingScript,
  media: PublishingMedia,
  themeId?: string,
): Promise<ExportFolder> {
  const folder = automaticFolder(source);
  if (await hasCompletePackage(folder))
    return { folder, files: FILES, notes: [] };
  const result = await projectToStoryboard(script.id, script);
  return publishFolder(folder, {
    storyboard: publishingStoryboard(script, result),
    source,
    media,
    sceneIds: script.scenes.map((scene) => scene.id),
    themeId,
  });
}

const recoveredNote =
  "Rebuilt from the saved render. Original posting copy, chapter marks and thumbnail text could not be recovered. Check these files before sharing.";

async function savedFolder(
  folder: string,
  recovered = false,
): Promise<ExportFolder | null> {
  const directory = await fs
    .lstat(folder)
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
  if (!directory) return null;
  if (!directory.isDirectory())
    throw new ProviderError("The saved publishing folder is unavailable.", 409);
  const entries = await fs.readdir(folder, { withFileTypes: true });
  const files = FILES.filter((name) =>
    entries.some((entry) => entry.name === name && entry.isFile()),
  );
  const missing = FILES.filter((name) => !files.includes(name));
  const notes = recovered ? [recoveredNote] : [];
  if (missing.length)
    notes.push("Missing from this render: " + missing.join(", ") + ".");
  return { folder, files, notes };
}

/** Resolve the kit by the finished MP4, never by a mutable project or its latest take. */
async function exportForJob(
  jobId: string,
  recover: boolean,
): Promise<ExportFolder> {
  const job = await getProductionJob(jobId);
  if (!job) throw new ProviderError("Production job not found", 404);
  if (job.state !== "succeeded")
    throw new ProviderError("The video is not finished yet.", 409);

  const mediaRoot = path.resolve(process.cwd(), "media");
  const mp4 = job.outputs.find(
    (output) => output.kind === "video" && output.format === "mp4",
  );
  if (!mp4) throw new ProviderError("This job has no finished MP4.", 404);
  const source = path.resolve(mediaRoot, mp4.path);
  const relative = path.relative(mediaRoot, source);
  if (
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !/^render-[\w-]+\.mp4$/.test(path.basename(source))
  )
    throw new ProviderError("This job has no matching render folder.", 409);
  const folder = automaticFolder(source);
  const root = path.dirname(folder);
  if ((await fs.lstat(root).catch(() => null))?.isSymbolicLink())
    throw new ProviderError("The saved publishing folder is unavailable.", 409);
  const original = await savedFolder(folder);
  if (original) return original;
  const recovery = path.join(root, "recovered-" + path.basename(folder));
  const previous = await savedFolder(recovery, true);
  if (previous) return previous;
  if (!recover)
    throw new ProviderError(
      "This render has no saved publishing kit. Original copy, captions, chapters and thumbnails are unavailable.",
      409,
    );

  // Only an explicit POST may reconstruct legacy files. A submitted script alone
  // cannot supply the actual render timing or captions.
  const review = await getCompletedVideoReview(jobId).catch(() => null);
  if (!review)
    throw new ProviderError(
      "No saved composition for this render. Its storyboard, copy, chapters, captions and thumbnails cannot be recovered.",
      409,
    );
  const media = review.composition.props;
  const script = {
    ...review.snapshot.script,
    width: media.width,
    height: media.height,
  };
  const video = await fs.realpath(source).catch(() => null);
  if (!video)
    throw new ProviderError(
      "The original MP4 is unavailable. The publishing kit cannot be rebuilt.",
      409,
    );
  const output = await publishFolder(recovery, {
    storyboard: publishingStoryboard(script, scriptToStoryboard(script)),
    source: assertPathInsideRoot(await fs.realpath(mediaRoot), video),
    legacy: true,
    sceneIds: script.scenes.map((scene) => scene.id),
    media,
    themeId: media.tokens.themeId,
  });
  output.notes.unshift(recoveredNote);
  return output;
}

export async function writeExportFolder(jobId: string) {
  return exportForJob(jobId, true);
}

/** Only the named sidecars may be read into memory. The MP4 streams separately. */
export async function readPublishingKit(jobId: string) {
  const { folder, files, notes } = await exportForJob(jobId, false);
  const store = new LocalDiskStore(folder);
  const sidecars = files.filter((name) => name !== "video.mp4");
  const read = (name: string) => {
    if (!sidecars.includes(name))
      throw new ProviderError("Missing from this render: " + name + ".", 404);
    return store.get(name);
  };
  return { files: sidecars, notes, read };
}
