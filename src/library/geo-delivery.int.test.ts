// @vitest-environment node
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import board from "../../examples/series/storyboards/geo-fold.json";
import { moveWork } from "@/lib/client-work";
import { reviewIdentity } from "@/lib/cut-review";
import type { DeliveryAction } from "@/lib/delivery";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { updateClientWork } from "./client-work";
import { getCutReview, recordReview } from "./cut-review";
import { deliver } from "./delivery";
import { savedPosts } from "./post-plan";
import { verifyCreatorBundle } from "./series-creator-bundle";
import {
  createSeriesEpisode,
  episodeRevision,
  seriesEpisodeDir,
  updateSeriesEpisode,
} from "./series-episodes";

// Keep the disk store local to this test's temporary Studio home.
vi.mock("./storage", async () => {
  const { LocalDiskStore } = await import("./storage/local-disk");
  return {
    getAssetStore: () => new LocalDiskStore(path.join(process.cwd(), "media")),
  };
});
vi.mock("./series-episodes", async (importOriginal) => {
  const real = await importOriginal<typeof import("./series-episodes")>();
  return {
    ...real,
    getSeriesRender: async (id: string, job: string) => ({
      state: "succeeded",
      platform: "shorts",
      quality: "check",
      aspect: "9:16",
      videoUrl: real.seriesMediaUrl(id, "renders/" + job + ".shorts.mp4"),
    }),
    seriesRenderFilePath: async (id: string, job: string) =>
      path.join(real.seriesEpisodeDir(id), "renders", job + ".shorts.mp4"),
  };
});
vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs/promises")>();
  return { ...fs, rename: vi.fn(fs.rename) };
});

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "geo-delivery-"));
  vi.stubEnv("REEL_STUDIO_HOME", path.join(root, ".home"));
  vi.spyOn(process, "cwd").mockReturnValue(root);
  const ids = ["east", "west"];
  updateClientWork((w) => ({
    ...w,
    active: "east",
    clients: ids.map((id) => ({ id: "client-" + id, name: "Harbor" })),
    campaigns: ids.map((id) => ({
      id,
      name: "Winter",
      clientId: "client-" + id,
      brandKitId: null,
      assetIds: [],
      due: null,
    })),
  }));
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

const episode = compileSeries(board).episode;
const snapshot = {
  episode,
  input: board,
  quality: "check",
  platform: "shorts",
  timeline: draftTimeline(episode),
  credits: [],
  cover: false,
};
const snapshotHash = episodeRevision(snapshot);
const check: DeliveryAction = {
  id: randomUUID(),
  revision: 1,
  destination: "shorts",
  action: "check",
  rights: false,
};
async function approve(cut: string) {
  const review = await getCutReview(cut);
  expect(review).toMatchObject({ status: "pending", snapshotHash });
  return recordReview({
    ...reviewIdentity.parse(review),
    revision: review.revision,
    entry: { action: "approved", author: "Studio reviewer", confirmed: true },
  });
}
async function approvedCut() {
  const { id } = await createSeriesEpisode({ episode });
  const key = "episode:" + id;
  const cut = key + ":original";
  const dir = seriesEpisodeDir(id);
  const renders = path.join(dir, "renders");
  await mkdir(renders, { recursive: true });
  const remix = path.join(renders, "original.remix.json");
  await writeFile(remix, JSON.stringify(snapshot));
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=orange:s=90x160:r=10",
    "-t",
    String(snapshot.timeline.total),
    "-c:v",
    "libx264",
    path.join(renders, "original.shorts.mp4"),
  ]);
  const { fingerprint, campaignId } = await approve(cut);
  expect(campaignId).toBe("east");
  savedPosts(() => [
    {
      id: check.id,
      revision: 1,
      key,
      cut,
      fingerprint,
      campaign: campaignId,
      href: "/series/" + id,
      title: board.title,
      sourceRevision: episodeRevision(episode),
      platform: "shorts",
      channel: "Harbor",
      local: "2026-12-16T10:30",
      zone: "UTC",
      at: "2026-12-16T10:30:00.000Z",
      posted: null,
    },
  ]);
  return {
    id,
    key,
    cut,
    fingerprint,
    remix,
    bundle: path.join(dir, "bundles", "original"),
  };
}
async function prepareHandoff() {
  const report = await deliver(check);
  expect(report.notices.filter((n) => n.blocking)).toEqual([]);
  expect(report.approved).toBe(true);
  return {
    ...check,
    action: "handoff" as const,
    evidence: report.evidence,
    rights: true,
  };
}

it("keeps the approved map and credits after a draft edit, but invalidates a changed cut or same-name client", async () => {
  const { id, key, cut, remix, bundle } = await approvedCut();
  const edited = structuredClone(board);
  edited.scenes[0]!.staging.map.style = "vintage";
  edited.pack.evidence.sources[0]!.attribution = "Second edition";
  const next = compileSeries(edited).episode;
  await updateSeriesEpisode(id, { episode: next });
  const action = await prepareHandoff();
  const original = await verifyCreatorBundle(bundle);
  expect(original.manifest).toMatchObject({
    snapshotHash,
    originalEpisodeHash: episodeRevision(episode),
  });
  expect(original.manifest.originalEpisodeHash).not.toBe(episodeRevision(next));
  const copy = await deliver({ ...action, action: "package" });
  const book = await readFile(
    path.join(root, copy.folder!, "bibliography.json"),
    "utf8",
  );
  expect(book).toContain("Paper plane");
  expect(book).not.toContain("Second edition");

  // Keep the MP4 bytes identical while swapping the saved source snapshot.
  await writeFile(
    remix,
    JSON.stringify({ ...snapshot, episode: next, input: edited }),
  );
  expect((await getCutReview(cut)).status).toBe("pending");
  await expect(deliver(action)).rejects.toThrow(/episode|snapshot/i);
  await writeFile(remix, JSON.stringify(snapshot));
  expect((await getCutReview(cut)).status).toBe("approved");

  updateClientWork((w) => moveWork(w, [key], "west"));
  await expect(deliver(action)).rejects.toThrow(/client changed/i);
  savedPosts((posts) =>
    posts.map((p) => ({ ...p, campaign: "west", revision: 2 })),
  );
  const west = { ...check, revision: 2 };
  expect((await deliver(west)).notices).toContainEqual(
    expect.objectContaining({ where: "Client review", blocking: true }),
  );
  expect((await approve(cut)).campaignId).toBe("west");
  const ready = await deliver(west);
  expect(ready.approved).toBe(true);
  expect(ready.evidence).not.toBe(action.evidence);
  await expect(deliver({ ...action, revision: 2 })).rejects.toThrow(
    /check the cut again/i,
  );
});

it("blocks missing captions, a changed manifest and rewritten credits even if their new checksum matches", async () => {
  const { bundle } = await approvedCut();
  const action = await prepareHandoff();
  const captions = path.join(bundle, "captions.srt");
  const manifest = path.join(bundle, "manifest.json");
  const { manifest: original } = await verifyCreatorBundle(bundle);
  await rename(captions, path.join(root, "held.srt"));
  await expect(deliver(action)).rejects.toThrow(/file list/i);
  await rename(path.join(root, "held.srt"), captions);
  await writeFile(
    manifest,
    JSON.stringify({ ...original, snapshotHash: "0".repeat(64) }),
  );
  await expect(deliver(action)).rejects.toThrow(/snapshot/i);
  const changed = "{}";
  await writeFile(path.join(bundle, "credits.json"), changed);
  original.files["credits.json"] = createHash("sha256")
    .update(changed)
    .digest("hex");
  await writeFile(manifest, JSON.stringify(original));
  await expect(deliver(action)).rejects.toThrow(/credits.json/);
  await expect(
    readdir(path.join(root, "media", "scheduler-outbox")),
  ).rejects.toMatchObject({ code: "ENOENT" });
});

it("retries an interrupted manual handoff once without publishing or overwriting delivered files", async () => {
  const network = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("Offline"));
  const { cut, fingerprint } = await approvedCut();
  const action = await prepareHandoff();
  await expect(deliver({ ...action, rights: false })).rejects.toThrow(/rights/);
  const outbox = path.join(root, "media", "scheduler-outbox");
  vi.mocked(rename).mockRejectedValueOnce(
    new Error("Interrupted before outbox commit"),
  );
  await expect(deliver(action)).rejects.toThrow(/interrupted/i);
  expect(await readdir(outbox)).toEqual([]);
  const result = await deliver(action);
  expect(result.receipt).toBe(action.evidence);
  expect(await deliver(action)).toEqual(result);
  expect(await readdir(outbox)).toEqual([action.evidence]);
  const dir = path.join(root, result.folder!);
  const files = await readdir(dir);
  expect(files).toEqual(
    expect.arrayContaining([
      "video.mp4",
      "thumbnail-shorts.cover.jpg",
      "credits.json",
      "bibliography.json",
      "captions.srt",
      "captions.vtt",
      "title.txt",
      "description.txt",
      "schedule.csv",
    ]),
  );
  const read = (name: string) => readFile(path.join(dir, name), "utf8");
  expect(JSON.parse(await read("post.v1.json"))).toMatchObject({
    action: "manual",
    cut,
    sha256: fingerprint,
  });
  expect(JSON.parse(await read("manifest.json"))).toMatchObject({
    campaign: "east",
    cut,
    snapshotHash,
    approved: true,
    assets: { "video.mp4": fingerprint },
  });
  const citations = await read("bibliography.json");
  expect(JSON.parse(await read("credits.json")).sources).toEqual(
    JSON.parse(citations),
  );
  expect(citations).toContain("paper-plane");
  expect(citations).toContain("Natural Earth");
  expect(citations).not.toContain(
    board.pack.evidence.sources[0]!.excerpts[0]!.text,
  );
  expect(savedPosts()[0]!.posted).toBeNull();
  expect(network).not.toHaveBeenCalled();
  await writeFile(path.join(dir, "captions.vtt"), "local edit");
  await expect(deliver(action)).rejects.toThrow(/captions.vtt/);
  expect(await read("captions.vtt")).toBe("local edit");
});
