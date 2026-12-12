// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { it, expect, vi, afterEach, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/cut-review/route";
import { reviewIdentity, type ReviewState } from "@/lib/cut-review";
import { getCutReview, resolveCut } from "./cut-review";
import { updateClientWork } from "./client-work";

const job = vi.hoisted(() => vi.fn());
vi.mock("./repositories/production-jobs", () => ({ getProductionJob: job }));
vi.mock("./storage", async () => {
  const { LocalDiskStore } = await import("./storage/local-disk");
  return {
    getAssetStore: () => new LocalDiskStore(path.join(process.cwd(), "media")),
  };
});

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "rs-review-"));
  vi.stubEnv("REEL_STUDIO_HOME", path.join(dir, ".data"));
  vi.stubEnv("REEL_STRICT_AUTH", "0");
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  await mkdir(path.join(dir, "media", "renders"), { recursive: true });
  for (const id of ["a", "b", "copy"])
    await writeFile(
      path.join(dir, "media", "renders", id + ".mp4"),
      id === "copy" ? "b" : id,
    );
  job.mockImplementation((id: string) => ({
    kind: "video",
    state: "succeeded",
    productionRevision: { projectId: "project", id: "revision-" + id },
    outputs: [{ kind: "video", format: "mp4", path: "renders/" + id + ".mp4" }],
  }));
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
const headers = {
  host: "localhost",
  origin: "http://localhost",
  "content-type": "application/json",
};
const base = "http://localhost/api/cut-review";
const get = (cut: string, download = "") =>
  GET(
    new Request(
      base +
        "?cut=" +
        encodeURIComponent(cut) +
        (download ? "&download=" + download : ""),
      { headers },
    ),
  );
const save = (state: ReviewState, entry: unknown) =>
  POST(
    new Request(base, {
      headers,
      method: "POST",
      body: JSON.stringify({
        ...reviewIdentity.parse(state),
        revision: state.revision,
        entry,
      }),
    }),
  );
const change = {
  action: "changes",
  at: 1.25,
  text: "Keep the opening shot longer",
  author: "Sam",
};
const approve = { action: "approved", author: "Pia", confirmed: true };

it("reviews jobs without an editor revision only from matching saved script and MP4 evidence", async () => {
  const digest = createHash("sha256").update("a").digest("hex");
  const submitted = {
    scriptId: "script",
    snapshot: {
      script: {
        id: "script",
        projectId: "saved",
        name: "Demo",
        width: 1080,
        height: 1920,
      },
    },
  };
  const row = {
    kind: "video",
    state: "succeeded",
    productionRevision: null,
    inputSnapshot: JSON.stringify(submitted),
    outputs: [
      {
        kind: "video",
        format: "mp4",
        path: "renders/a.mp4",
        checksum: "sha256:" + digest,
      },
    ],
  };
  job.mockResolvedValue(row);
  const cut = "video:a";
  expect(await resolveCut(cut)).toMatchObject({
    key: "video:saved",
    fingerprint: digest,
  });
  const state = await getCutReview(cut);
  expect((await save(state, approve)).status).toBe(200);
  for (const inputSnapshot of [
    "{",
    "{}",
    JSON.stringify({ ...submitted, scriptId: "other" }),
  ]) {
    job.mockResolvedValueOnce({ ...row, inputSnapshot });
    expect((await get(cut)).status).toBe(409);
  }
  await writeFile(path.join(dir, "media", "renders", "a.mp4"), "swapped");
  const swapped = createHash("sha256").update("swapped").digest("hex");
  expect((await get(cut)).status).toBe(409);
  expect((await get(cut, swapped)).status).toBe(409);
  expect(
    (await save({ ...state, fingerprint: swapped, revision: 1 }, approve))
      .status,
  ).toBe(409);
  await writeFile(path.join(dir, "media", "renders", "a.mp4"), "a");
  expect((await getCutReview(cut)).status).toBe("approved");
});

it("isolates A feedback from B approval, validates imports and reopens the same A after a restart", async () => {
  const a = await getCutReview("video:a");
  expect(a.status).toBe("pending");
  const file = { version: 1, ...reviewIdentity.parse(a), notes: [change] };
  const response = await save(a, { action: "import", file });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    status: "changes",
    notes: [{ ...change, imported: true }],
  });
  expect((await save(a, approve)).status).toBe(409);
  const b = await getCutReview("video:b");
  expect(b).toMatchObject({ notes: [], status: "pending" });
  expect((await save(b, { action: "import", file })).status).toBe(409);
  expect((await save(b, { action: "approved", author: "Pia" })).status).toBe(
    400,
  );
  expect(
    (
      await save(b, {
        action: "import",
        file: { ...file, ...reviewIdentity.parse(b), notes: [approve] },
      })
    ).status,
  ).toBe(400);
  const approved = await save(b, approve);
  expect(approved.status).toBe(200);
  expect(await approved.json()).toMatchObject({
    status: "approved",
    notes: [
      {
        author: "Pia",
        at: null,
        action: "approved",
        recordedAt: expect.any(String),
      },
    ],
  });
  vi.resetModules();
  const reopened = await import("./cut-review");
  expect(await reopened.getCutReview(a.cut)).toMatchObject({
    status: "changes",
    notes: [{ ...change, imported: true }],
  });
  expect((await reopened.getCutReview(b.cut)).status).toBe("approved");
  expect(await reopened.getCutReview("video:copy")).toMatchObject({
    fingerprint: b.fingerprint,
    status: "pending",
    notes: [],
  });
  for (let i = 0; i < 2; i++) {
    const video = await get(a.cut, a.fingerprint);
    expect(video.headers.get("content-disposition")).toContain(
      "review-video-a-" + a.fingerprint.slice(0, 12) + ".mp4",
    );
    expect(await video.text()).toBe("a");
  }
});
it("invalidates approval for replaced bytes and a different client or brand while retaining history", async () => {
  const before = await getCutReview("video:b");
  expect((await save(before, approve)).status).toBe(200);
  updateClientWork((work) => ({
    ...work,
    clients: [{ id: "client", name: "A" }],
    campaigns: [
      {
        id: "project1",
        name: "Spring",
        clientId: "client",
        due: null,
        assetIds: [],
        brandKitId: "blue",
      },
    ],
    links: { "video:project": "project1" },
  }));
  const next = await getCutReview(before.cut);
  expect(next).toMatchObject({
    campaignId: "project1",
    brandKitId: "blue",
    status: "pending",
    notes: [],
    history: [{ action: "approved" }],
  });
  expect((await save(next, approve)).status).toBe(200);
  updateClientWork((work) => ({
    ...work,
    campaigns: work.campaigns.map((c) => ({ ...c, brandKitId: "red" })),
  }));
  const rebranded = await getCutReview(before.cut);
  expect(rebranded.status).toBe("pending");
  expect((await save(rebranded, approve)).status).toBe(200);
  await writeFile(path.join(dir, "media", "renders", "b.mp4"), "changed");
  expect((await get(before.cut, before.fingerprint)).status).toBe(409);
  expect((await getCutReview(before.cut)).status).toBe("pending");
  expect((await save(rebranded, approve)).status).toBe(409);
  expect((await get("video:../bad")).status).toBe(400);
});
it("opens Series feedback against the saved version and serves only its own local MP4", async () => {
  const id = "ep_1234567890",
    stem = "spring-v1-draft",
    createdAt = new Date().toISOString();
  const folder = path.join(dir, "media", "series", id);
  await mkdir(path.join(folder, "renders"), { recursive: true });
  const video = path.join(folder, "renders", stem + ".mp4");
  await writeFile(video, "Series");
  await writeFile(
    path.join(folder, "meta.json"),
    JSON.stringify({
      id,
      name: "Renamed",
      createdAt,
      updatedAt: createdAt,
      renders: [
        { version: 1, stem, jobId: "episode-cut", quality: "draft", createdAt },
      ],
    }),
  );
  job.mockResolvedValue({
    state: "succeeded",
    steps: [
      {
        key: "render_export",
        detailJson: JSON.stringify({ video: "renders/" + stem + ".mp4" }),
      },
    ],
  });
  const cut = "episode:" + id + ":episode-cut";
  expect(await resolveCut(cut)).toMatchObject({
    key: "episode:" + id,
    video,
    fingerprint: createHash("sha256").update("Series").digest("hex"),
  });
  const state = await getCutReview(cut);
  expect((await save(state, change)).status).toBe(200);
  expect(await (await get(cut)).json()).toMatchObject({
    status: "changes",
    notes: [change],
  });
  expect((await get("episode:" + id + ":other")).status).toBe(404);
});
