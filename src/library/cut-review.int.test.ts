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
import { episodeRevision } from "./series-episodes";

const job = vi.hoisted(() => vi.fn());
const kit = vi.hoisted(() => vi.fn());
vi.mock("./repositories/production-jobs", () => ({ getProductionJob: job }));
vi.mock("./repositories/brandkits", () => ({ getBrandKit: kit }));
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
async function episodeCut(platform?: "shorts") {
  const id = "ep_1234567890",
    stem = "spring-v1-draft",
    createdAt = new Date().toISOString();
  const folder = path.join(dir, "media", "series", id);
  await mkdir(path.join(folder, "renders"), { recursive: true });
  const name = stem + (platform ? "." + platform : "") + ".mp4";
  const video = path.join(folder, "renders", name);
  await writeFile(video, "Series");
  await writeFile(
    path.join(folder, "meta.json"),
    JSON.stringify({
      id,
      name: "Renamed",
      createdAt,
      updatedAt: createdAt,
      renders: [
        {
          version: 1,
          stem,
          jobId: "episode-cut",
          quality: "draft",
          createdAt,
          platform,
        },
      ],
    }),
  );
  job.mockResolvedValue({
    state: "succeeded",
    steps: [
      {
        key: "render_export",
        detailJson: JSON.stringify({ video: "renders/" + name }),
      },
    ],
  });
  const cut = "episode:" + id + ":episode-cut";
  const snapshot = path.join(folder, "renders", stem + ".remix.json");
  return { id, video, cut, snapshot, folder };
}
it("opens Series feedback against the saved version and serves only its own local MP4", async () => {
  const { id, video, cut } = await episodeCut();
  expect(await resolveCut(cut)).toMatchObject({
    key: "episode:" + id,
    video,
    fingerprint: createHash("sha256").update("Series").digest("hex"),
  });
  const state = await getCutReview(cut);
  expect(state).not.toHaveProperty("snapshotHash");
  expect(state).not.toHaveProperty("brandHash");
  expect((await save(state, change)).status).toBe(200);
  expect(await (await get(cut)).json()).toMatchObject({
    status: "changes",
    notes: [change],
  });
  expect((await get("episode:" + id + ":other")).status).toBe(404);
});

const frozen = (element: unknown) => ({
  episode: {
    scenes: [{ compose: { elements: [element] } }],
    evidence: { sources: [{ id: "local", revision: "r1" }] },
  },
  timeline: { duration: 5 },
});

it("pins approval to the chosen platform render, source, layer, attribution and campaign kit", async () => {
  const { id, cut, snapshot, folder } = await episodeCut("shorts");
  const map = { style: "night", raster: { credit: "Studio" } };
  const raw = frozen({ type: "recipe", recipe: "vector-map", map });
  await writeFile(snapshot, JSON.stringify(raw));
  const brand = { name: "Atlas", tokens: { accent: "#123456" } };
  kit.mockResolvedValue(brand);
  const campaign = {
    id: "spring",
    name: "Spring",
    clientId: "client",
    due: null,
    assetIds: [],
    brandKitId: "kit",
  };
  updateClientWork((work) => ({
    ...work,
    clients: [{ id: "client", name: "A" }],
    campaigns: [campaign, { ...campaign, id: "other" }],
    links: { ["episode:" + id]: campaign.id },
  }));
  const pending = await getCutReview(cut);
  expect(pending.snapshotHash).toBe(episodeRevision(raw));
  expect(pending.brandHash).toMatch(/^[a-f0-9]{64}$/);
  expect(kit).toHaveBeenCalledWith("kit");
  expect((await save(pending, approve)).status).toBe(200);
  const approved = await getCutReview(cut);
  expect(approved.status).toBe("approved");
  const file = {
    version: 1,
    ...reviewIdentity.parse(approved),
    notes: [change],
  };

  // A newer edit and a reserialized sidecar are still the same cut.
  await writeFile(path.join(folder, "episode.json"), "{}");
  await writeFile(
    snapshot,
    JSON.stringify({ timeline: raw.timeline, episode: raw.episode }, null, 2),
  );
  kit.mockResolvedValue({
    ...brand,
    updatedAt: new Date().toISOString(),
    isDefault: true,
  });
  expect((await getCutReview(cut)).status).toBe("approved");
  for (const next of [
    {
      ...raw,
      episode: {
        ...raw.episode,
        evidence: { sources: [{ id: "local", revision: "r2" }] },
      },
    },
    ...[
      { ...map, style: "day" },
      { ...map, raster: { credit: "New credit" } },
    ].map((layer) =>
      frozen({ type: "recipe", recipe: "vector-map", map: layer }),
    ),
  ]) {
    await writeFile(snapshot, JSON.stringify(next));
    const changed = await getCutReview(cut);
    expect(changed).toMatchObject({
      fingerprint: approved.fingerprint,
      status: "pending",
      notes: [],
      history: [{ action: "approved" }],
      snapshotHash: episodeRevision(next),
    });
    expect((await save(approved, approve)).status).toBe(409);
    expect((await save(changed, { action: "import", file })).status).toBe(409);
  }
  await writeFile(snapshot, JSON.stringify(raw));
  kit.mockResolvedValue({ ...brand, tokens: { accent: "#abcdef" } });
  const changed = await getCutReview(cut);
  expect(changed).toMatchObject({
    status: "pending",
    brandKitId: "kit",
    fingerprint: approved.fingerprint,
    snapshotHash: approved.snapshotHash,
  });
  expect(changed.brandHash).not.toBe(approved.brandHash);
  expect((await save(approved, approve)).status).toBe(409);
  kit.mockResolvedValue(brand);
  updateClientWork((work) => ({
    ...work,
    links: { ["episode:" + id]: "other" },
  }));
  expect((await getCutReview(cut)).status).toBe("pending");
});

it("ignores non-geographic scenes and fails closed for damaged or missing Geo evidence", async () => {
  const { cut, snapshot } = await episodeCut();
  for (const element of [
    { type: "text" },
    { type: "historical-panel", history: { kind: "family" } },
  ]) {
    await writeFile(snapshot, JSON.stringify(frozen(element)));
    expect(await getCutReview(cut)).not.toHaveProperty("snapshotHash");
  }
  for (const element of [
    { type: "geo-map" },
    { type: "recipe", recipe: "dated-history", history: { kind: "journey" } },
    { type: "historical-panel", history: { kind: "territory" } },
  ]) {
    const raw = frozen(element);
    await writeFile(snapshot, JSON.stringify(raw));
    expect((await getCutReview(cut)).snapshotHash).toBe(episodeRevision(raw));
  }
  const state = await getCutReview(cut);
  expect((await save(state, approve)).status).toBe(200);
  for (const malformed of ["{", "{}"]) {
    await writeFile(snapshot, malformed);
    expect((await get(cut)).status).toBe(409);
  }
  await rm(snapshot);
  expect(await getCutReview(cut)).toMatchObject({
    status: "pending",
    notes: [],
    history: [{ action: "approved" }],
  });
});
