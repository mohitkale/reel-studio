import { handoff, schedulerFiles } from "./scheduler";
import path from "node:path";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  mkdir,
  mkdtemp,
  copyFile,
  rename,
  rm,
  lstat,
  readFile,
  writeFile,
} from "node:fs/promises";
import { z } from "zod";
import { ProviderError } from "@/providers/voice/types";
import {
  checkDelivery,
  type DeliveryAction,
  type DeliveryReport,
  type DeliverySource,
  type Notice,
} from "@/lib/delivery";
import { readClientWork } from "./client-work";
import { savedPosts } from "./post-plan";
import { getCutReview, resolveCut } from "./cut-review";
import { getBrandKit } from "./repositories/brandkits";
import { readPublishingKit } from "./export-folder";
import { getCompletedVideoReview } from "./completed-video-review";
import {
  exportSavedCreatorBundle,
  verifyCreatorBundle,
} from "./series-creator-bundle";
import { productionFindings } from "@/series/production-review";

type Materials = {
  files: Map<string, Buffer>;
  source: DeliverySource;
  notes: Notice[];
};
const sha = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
const fail = (message: string): never => {
  throw new ProviderError(message, 409);
};
async function hashFile(file: string) {
  if (!(await lstat(file)).isFile())
    return fail("Expected a regular delivery file.");
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest("hex");
}
async function videoMaterials(job: string): Promise<Materials> {
  const [kit, review] = await Promise.all([
    readPublishingKit(job),
    getCompletedVideoReview(job),
  ]);
  const script = review.snapshot.script;
  const files = new Map<string, Buffer>();
  for (const f of kit.files) {
    if (
      !/^(?:title|description|hashtags)\.txt$|^captions\.(?:srt|vtt)$|^thumbnail-[\dx]+\.png$/.test(
        f,
      )
    )
      continue;
    const data = await kit.read(f);
    if (f.endsWith(".png") ? data.length : data.toString().trim())
      files.set(f, data);
  }
  const notes = kit.notes.map((message) => ({
    blocking: false,
    where: "Publishing kit",
    message,
  }));
  if (
    review.composition.props.captions?.enabled &&
    review.composition.props.captions.cues.length &&
    (!files.has("captions.srt") || !files.has("captions.vtt"))
  )
    notes.push({
      blocking: true,
      where: "Captions",
      message: "Restore both saved caption files for this cut.",
    });
  return {
    files,
    notes,
    source: {
      aspect:
        script.width === script.height
          ? "1:1"
          : script.width > script.height
            ? "16:9"
            : "9:16",
      seconds: review.composition.totalFrames / script.fps,
      accent: script.brandTokens.accent,
      handle: script.brandTokens.handle,
      scenes: script.scenes.map((s, i) => ({
        id: "Scene " + (i + 1),
        layout: s.templateId,
        text: s.text || s.spokenText || "",
      })),
    },
  };
}
async function episodeMaterials(
  id: string,
  job: string,
  fingerprint: string,
): Promise<Materials> {
  const bundle = await exportSavedCreatorBundle(id, job);
  const folder = path.resolve(bundle.folder);
  const verified = await verifyCreatorBundle(folder);
  const videos = Object.entries(verified.manifest.files).filter(([file]) =>
    file.endsWith(".mp4"),
  );
  if (videos.length !== 1 || videos[0][1] !== fingerprint)
    return fail(
      "The Series MP4 differs from the saved creator bundle. Select the original cut or render again.",
    );
  const episode = verified.episode;
  const files = new Map<string, Buffer>();
  for (const f of verified.files) {
    if (
      !/^(?:title|description)\.txt$|^captions\.(?:srt|vtt)$|^credits\.json$|\.jpg$/.test(
        f,
      )
    )
      continue;
    const data = await readFile(path.join(folder, f));
    if (sha(data) !== verified.manifest.files[f])
      return fail("The saved episode package changed.");
    if (data.length) files.set(f.endsWith(".jpg") ? "thumbnail-" + f : f, data);
  }
  const { duration } = z
    .object({ duration: z.number().positive() })
    .parse(
      JSON.parse(await readFile(path.join(folder, "settings.json"), "utf8")),
    );
  const notes: Notice[] = productionFindings(episode)
    .filter((f) => f.severity === "warning")
    .map((f) => ({
      blocking: false,
      where: f.scene,
      message:
        f.rule +
        " · " +
        f.observed +
        " " +
        f.unit +
        " (target " +
        f.threshold +
        "). Review this shot.",
    }));
  if (bundle.replacements.length)
    notes.push({
      where: "credits.json",
      blocking: false,
      message:
        "Check every media credit. Original creator files stay outside the delivery.",
    });
  return {
    files,
    notes,
    source: {
      aspect: episode.episode.aspect ?? "16:9",
      seconds: duration,
      handle: episode.brand?.handle,
      accent: episode.brand?.colors?.accent,
      scenes: episode.scenes.map((s) => ({
        id: s.id,
        text: s.lines.map((l) => l.text).join(" "),
        layout: JSON.stringify([
          s.format,
          s.direction?.shot,
          s.compose?.elements.map((e) =>
            e.type === "recipe" ? e.recipe : e.type,
          ),
        ]),
      })),
    },
  };
}

/** Write into a new directory and never overwrite a delivered cut. Reopen only if
 * the manifest and every asset still match, including after an interrupted retry. */
export async function saveDelivery(
  root: string,
  id: string,
  video: string,
  files: Map<string, Buffer>,
  hashes: Record<string, string>,
) {
  const folder = path.join(root, id);
  await mkdir(root, { recursive: true });
  if (!(await lstat(root)).isDirectory())
    return fail("Choose a local delivery directory.");
  const exists = () =>
    lstat(folder).then(
      (s) => {
        if (!s.isDirectory()) return fail("Delivery path is not a directory.");
        return true;
      },
      (e: NodeJS.ErrnoException) => {
        if (e.code === "ENOENT") return false;
        throw e;
      },
    );
  async function verify(dir: string) {
    for (const [name, expected] of Object.entries(hashes))
      if ((await hashFile(path.join(dir, name))) !== expected)
        return fail("File changed. Check " + name + " before delivery.");
  }
  if (!(await exists())) {
    const staging = await mkdtemp(path.join(root, ".prepare-"));
    try {
      await copyFile(video, path.join(staging, "video.mp4"));
      for (const [name, data] of files)
        await writeFile(path.join(staging, name), data, { flag: "wx" });
      await verify(staging);
      try {
        await rename(staging, folder);
      } catch (e) {
        if (!(await exists())) throw e;
      }
    } finally {
      await rm(staging, { force: true, recursive: true });
    }
  }
  await verify(folder);
  return folder;
}

export async function deliver(action: DeliveryAction): Promise<DeliveryReport> {
  const post = savedPosts().find(
    (p) => p.id === action.id && p.revision === action.revision,
  );
  if (!post?.cut || !post.fingerprint)
    return fail("Refresh and choose a saved render for this post.");
  const cut = await resolveCut(post.cut);
  if (
    cut.key !== post.key ||
    cut.fingerprint !== post.fingerprint ||
    cut.campaignId !== post.campaign
  )
    return fail(
      "The video or client changed. Select and review this version again.",
    );
  const review = await getCutReview(post.cut);
  const approved =
    review.status === "approved" &&
    review.fingerprint === cut.fingerprint &&
    review.campaignId === post.campaign &&
    review.brandKitId === cut.brandKitId;
  const [kind, id, job] = post.cut.split(":");
  const data =
    kind === "episode"
      ? await episodeMaterials(id, job, cut.fingerprint)
      : await videoMaterials(id);
  const { files, source, notes } = data;
  const campaign = readClientWork().campaigns.find(
    (c) => c.id === post.campaign,
  );
  const kit = campaign?.brandKitId
    ? await getBrandKit(campaign.brandKitId)
    : null;
  if (
    post.campaign &&
    (!campaign ||
      campaign.brandKitId !== cut.brandKitId ||
      (campaign.brandKitId && !kit))
  )
    notes.push({
      where: "Campaign",
      blocking: true,
      message:
        "The selected campaign or brand kit changed. Restore the original assignment and recheck the cut.",
    });
  if (post.campaign && !approved)
    notes.push({
      where: "Client review",
      blocking: true,
      message:
        "Record approval for this exact render and campaign before handoff.",
    });
  const names = ["video.mp4", ...files.keys()];
  notes.push(
    ...checkDelivery(
      source,
      action.destination,
      names,
      kit ? { handle: kit.handle, accent: kit.tokens.accent } : undefined,
    ),
  );
  const copy = ["title.txt", "description.txt", "hashtags.txt"]
    .map((n) => files.get(n)?.toString().trim())
    .filter(Boolean)
    .join("\n\n");
  for (const [key, value] of schedulerFiles(post, action.destination, copy))
    files.set(key, value);
  const hashes: Record<string, string> = { "video.mp4": cut.fingerprint };
  for (const [name, data] of files) hashes[name] = sha(data);
  const manifest = {
    version: 1,
    cut: post.cut,
    platform: action.destination,
    campaign: post.campaign,
    brandKit: cut.brandKitId,
    approved,
    assets: hashes,
  };
  const contents = JSON.stringify(manifest, null, 2) + "\n";
  const evidence = sha(contents);
  const ok = !notes.some((n) => n.blocking);
  const result: DeliveryReport = {
    approved: approved && ok,
    evidence,
    files: names,
    notices: notes,
    copy,
  };
  if (action.action === "check") return result;
  if (!action.rights || !ok || action.evidence !== evidence)
    return fail(
      "Check the cut again, resolve blockers and confirm media rights.",
    );
  files.set("manifest.json", Buffer.from(contents));
  const outbox = action.action === "handoff";
  if (outbox && post.posted)
    return fail("Already marked as posted. No scheduler copy was created.");
  if (outbox && post.platform !== action.destination)
    return fail(
      "Reschedule for this destination before preparing a scheduler copy.",
    );
  const relative = outbox ? "media/scheduler-outbox" : "media/deliveries";
  const adapter = {
    save: async (key: string) => {
      await saveDelivery(path.resolve(relative), key, cut.video, files, {
        ...hashes,
        "manifest.json": sha(contents),
      });
      return relative + "/" + key;
    },
  };
  const saved = outbox
    ? await handoff(adapter, evidence)
    : { folder: await adapter.save(evidence) };
  return { ...result, ...saved, files: ["video.mp4", ...files.keys()] };
}
