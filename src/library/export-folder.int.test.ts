import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GET, POST } from "@/app/api/production-jobs/[id]/export-folder/route";
import { GET as thumbnail } from "@/app/api/production-jobs/[id]/thumbnail/route";
import { serverDefaultTokens } from "@/lib/brand-defaults";
import { buildZip } from "@/lib/zip";
import { writeRenderExportFolder } from "./export-folder";

const { sidecar, job, pngs } = vi.hoisted(() => ({
  sidecar: vi.fn(),
  job: vi.fn(),
  pngs: vi.fn(async ({ text }: { text: string }, sizes: string[]) =>
    sizes.map((size) => Buffer.from(size + " " + text)),
  ),
}));
vi.mock("@/library/db", () => ({
  prisma: { script: { findUnique: sidecar } },
}));
vi.mock("@/library/repositories/production-jobs", () => ({
  getProductionJob: job,
}));
vi.mock("@/library/thumbnail", () => ({ renderThumbnailPngs: pngs }));

let home: string;
beforeEach(async () => {
  home = await fs.mkdtemp(path.join(tmpdir(), "reel-publishing-"));
  vi.spyOn(process, "cwd").mockReturnValue(home);
  vi.stubEnv("REEL_STRICT_AUTH", "0");
  await fs.mkdir(path.join(home, "media", "renders"), { recursive: true });
  job.mockImplementation((id: string) => ({
    kind: "video",
    state: "succeeded",
    productionRevision: { scriptId: "shared" },
    outputs: [{ kind: "video", format: "mp4", path: source(id) }],
    steps: [],
  }));
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  await fs.rm(home, { recursive: true, force: true });
});

function source(id: string) {
  return path.join(home, "media", "renders", "render-" + id + ".mp4");
}

function request(id: string, query = "", route: typeof GET = GET) {
  const endpoint = route === thumbnail ? "thumbnail" : "export-folder";
  return route(
    new Request(
      "http://localhost/api/production-jobs/" + id + "/" + endpoint + query,
      {
        method: route === POST ? "POST" : "GET",
        headers: { host: "localhost" },
      },
    ),
    { params: Promise.resolve({ id }) },
  );
}

function fixture(id: string, seconds: number) {
  const script = {
    id: "shared",
    name: "Episode " + id,
    width: 1080,
    height: 1920,
    musicUrl: null,
    scenes: [0, 1, 2].map((order) => ({
      scriptId: "shared",
      id: String(order),
      order,
      templateId: "hf-statement",
      text: "Point " + order,
      spokenText: "Narration " + id + " line " + order,
      emphasis: [],
      hideText: null,
      selectedVoiceClipId: null,
    })),
  };
  const media = {
    fps: 30,
    coverUrl: "/media/cover.jpg",
    timeline: script.scenes.map((scene) => ({
      sceneId: scene.id,
      startFrame: scene.order * seconds * 30,
      durationFrames: seconds * 30,
    })),
    captions: {
      timingSource: "imported" as const,
      enabled: true,
      cues: [
        {
          id: "cue",
          startFrame: 0,
          endFrame: seconds * 30,
          text: "Caption " + id,
        },
      ],
    },
  };
  return { script, media };
}

async function save(id: string, seconds: number, captions = true) {
  const { script, media } = fixture(id, seconds);
  sidecar.mockResolvedValue({
    brandOverrides: JSON.stringify({
      storyboardSource: {
        version: 1,
        scenes: [],
        root: {
          publish: {
            title: "Posting " + id,
            thumbnailText: "Cover " + id,
            hashtags: ["tag" + id],
          },
          chapters: [0, 1, 2].map((startScene) => ({
            title: "Chapter " + id + startScene,
            startScene,
          })),
        },
      },
    }),
  });
  await fs.writeFile(source(id), "MP4 " + id);
  media.captions.enabled = captions;
  return writeRenderExportFolder(source(id), script, media);
}

async function zip(id: string) {
  const response = await request(id, "?download=kit");
  expect(response.status).toBe(200);
  return new Uint8Array(await response.arrayBuffer());
}

it("keeps both revisions' files and timings when reopening the first after edits", async () => {
  const first = await save("A", 12);
  const original = await zip("A");
  await save("B", 20);
  for (const [id, time] of [
    ["A", "0:13"],
    ["B", "0:21"],
  ]) {
    const summary = await (await request(id)).json();
    expect(summary).toMatchObject({
      title: "Posting " + id,
      hashtagLine: "#tag" + id,
      notes: [],
    });
    expect(summary.description).toContain(time + " Chapter " + id + "1");
    expect(summary.description).toContain("Narration " + id);
    const storyboard = await (await request(id, "?download=storyboard")).json();
    expect(storyboard.title).toBe("Episode " + id);
    expect(storyboard.scenes[0].narration).toBe("Narration " + id + " line 0");
    for (const size of ["landscape", "vertical"]) {
      expect(await (await request(id, "?size=" + size, thumbnail)).text()).toBe(
        size + " Cover " + id,
      );
    }
  }
  const folder = await (await request("A", "", POST)).json();
  expect(folder.folder).toBe(first.folder);
  const read = (name: string) => fs.readFile(path.join(first.folder, name));
  expect((await read("video.mp4")).toString()).toBe("MP4 A");
  expect((await read("captions.srt")).toString()).toContain(
    "00:00:13,500\nCaption A",
  );
  expect((await read("captions.vtt")).toString()).toContain(
    "00:00:13.500\nCaption A",
  );
  const files = await Promise.all(
    first.files
      .filter((name) => name !== "video.mp4")
      .map(async (name) => ({ name, data: await read(name) })),
  );
  expect(original).toEqual(buildZip(files));
  expect(await zip("A")).toEqual(original);
  expect(await zip("B")).not.toEqual(original);
  expect(sidecar).toHaveBeenCalledTimes(2);
  expect(pngs).toHaveBeenCalledTimes(2);
});

it("reports missing files and never borrows captions or thumbnails from the current project", async () => {
  const { folder } = await save("A", 12, false);
  expect((await (await request("A")).json()).notes).toEqual([]);
  expect(await fs.readFile(path.join(folder, "captions.srt"), "utf8")).toBe("");
  await fs.unlink(path.join(folder, "captions.srt"));
  await fs.unlink(path.join(folder, "thumbnail-1280x720.png"));
  await save("B", 20);
  const summary = await (await request("A")).json();
  expect(summary.notes.join(" ")).toMatch(
    /captions.srt.*thumbnail-1280x720.png/,
  );
  expect((await request("A", "?size=landscape", thumbnail)).status).toBe(404);
  const archive = Buffer.from(await zip("A")).toString();
  expect(archive).not.toMatch(/captions.srt|Caption B|Cover B/);
  expect(archive).toContain("vertical Cover A");
  expect((await (await request("A", "", POST)).json()).notes).toEqual(
    summary.notes,
  );
});

it("keeps legacy jobs without a saved composition separate from today's draft", async () => {
  await save("B", 20);
  expect((await request("old")).status).toBe(409);
  const response = await request("old", "", POST);
  expect(response.status).toBe(409);
  expect((await response.json()).error).toMatch(
    /storyboard.*chapters.*captions.*thumbnails/,
  );
  expect(sidecar).toHaveBeenCalledTimes(1);
  expect((await request("B", "?download=video.mp4")).status).toBe(400);
});

it("recovers legacy data only on request from that render's composition", async () => {
  await save("B", 20);
  const { script, media } = fixture("old", 12);
  await fs.writeFile(source("old"), "MP4 old");
  const snapshot = {
    version: 1,
    take: null,
    script: {
      ...script,
      projectId: "p",
      fps: 30,
      videoEngine: "hyperframes",
      brandTokens: serverDefaultTokens,
      coverUrl: media.coverUrl,
      musicVolume: 0,
      sfxEnabled: false,
      sfxJson: null,
      hideText: false,
      hideProgressBar: false,
      styleId: "bold-hook",
      energy: "normal",
    },
  };
  const composition = {
    totalFrames: 1125,
    props: {
      ...media,
      scenes: script.scenes.map((scene) => ({ ...scene, hideText: false })),
      tokens: serverDefaultTokens,
      width: 1080,
      height: 1920,
      captions: undefined,
    },
  };
  job.mockReturnValue({
    kind: "video",
    state: "succeeded",
    inputSnapshot: JSON.stringify({ renderId: "old", scriptId: "shared" }),
    outputs: [{ kind: "video", format: "mp4", path: source("old") }],
    steps: [
      {
        key: "prepare_composition",
        detailJson: JSON.stringify({ snapshot, composition }),
      },
    ],
  });
  expect((await request("old")).status).toBe(409);
  const recovered = await request("old", "", POST);
  expect(recovered.status).toBe(200);
  const summary = await (await request("old")).json();
  expect(summary.title).toBe("Episode old");
  expect(summary.notes.join(" ")).toContain("Rebuilt from the saved render");
  expect(Buffer.from(await zip("old")).toString()).not.toMatch(
    /Posting B|Cover B|Narration B/,
  );
  expect(sidecar).toHaveBeenCalledTimes(1);
});
