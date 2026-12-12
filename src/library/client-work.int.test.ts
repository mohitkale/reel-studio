// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/client-work/route";
import {
  campaignFor,
  campaignLabel,
  clientWorkSchema,
  emptyClientWork,
  inCampaign,
  moveWork,
} from "@/lib/client-work";
import { linkCreated, readClientWork, updateClientWork } from "./client-work";
import { createProject } from "./repositories/projects";
import { createSeriesEpisode } from "./series-episodes";

const create = vi.hoisted(() => vi.fn());
vi.mock("@/library/db", () => ({ prisma: { project: { create } } }));
vi.mock("./repositories/brandkits", () => ({
  getDefaultBrandKit: async () => ({ id: "solo-default" }),
}));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "client-work-"));
  vi.stubEnv("REEL_STUDIO_HOME", path.join(dir, ".data"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  create.mockImplementation(async () => ({
    id: "project" + create.mock.calls.length,
    scripts: [{ id: "script" }],
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const setup = {
  ...emptyClientWork,
  active: "spring1",
  clients: [
    { name: "Park", id: "park1" },
    { name: "Park", id: "park2" },
  ],
  campaigns: [1, 2].map((n) => ({
    id: "spring" + n,
    name: "Spring",
    clientId: "park" + n,
    brandKitId: "kit" + n,
    due: null,
    assetIds: ["shared", "logo" + n],
  })),
};
it("upgrades without rewriting solo work and keeps same-name client defaults, media and channel entries separate across restarts", async () => {
  const solo = await createProject("News", "portrait");
  expect(readClientWork()).toEqual(emptyClientWork);
  expect(readdirSync(dir)).toEqual([]);
  const work = updateClientWork(() => setup);
  expect(campaignLabel(work, "spring1")).not.toBe(
    campaignLabel(work, "spring2"),
  );
  const first = await createProject("News", "portrait");
  const input = { name: "News", episode: {}, requestKey: "episode-1" };
  const a = await createSeriesEpisode(input);
  linkCreated("spring1", "asset:first");
  updateClientWork((w) => ({ ...w, active: "spring2" }));
  const second = await createProject("News", "portrait");
  const b = await createSeriesEpisode(input);
  expect(b.id).not.toBe(a.id);
  expect(create.mock.calls.map(([arg]) => arg.data.brandKitId)).toEqual([
    "solo-default",
    "kit1",
    "kit2",
  ]);
  vi.resetModules();
  const reopened = (await import("./client-work")).readClientWork();
  expect(inCampaign(reopened, "video:" + solo.projectId)).toBe(false);
  expect(inCampaign(reopened, "video:" + first.projectId)).toBe(false);
  expect(inCampaign(reopened, "video:" + second.projectId)).toBe(true);
  expect(inCampaign(reopened, "episode:" + a.id)).toBe(false);
  expect(inCampaign(reopened, "episode:" + b.id)).toBe(true);
  expect(campaignFor(reopened)?.assetIds).toEqual(["shared", "logo2"]);
  expect(campaignFor(reopened, "episode:" + a.id)?.assetIds).toEqual([
    "shared",
    "logo1",
    "first",
  ]);
  expect(
    inCampaign({ ...reopened, active: null }, "video:" + solo.projectId),
  ).toBe(true);
});
it("previews moves without mutations, rejects stale and broken links, and restores a checked backup", async () => {
  const request = (data?: unknown) =>
    new Request("http://localhost/api/client-work", {
      method: data ? "POST" : "GET",
      headers: {
        host: "localhost",
        origin: "http://localhost",
        "content-type": "application/json",
      },
      body: JSON.stringify(data),
    });
  const before = updateClientWork(() => setup);
  const backup = clientWorkSchema.parse(await (await GET(request())).json());
  const keys = ["episode:one", "episode:two"];
  const proposed = moveWork(before, keys, "spring2");
  expect(readClientWork()).toEqual(before);
  expect((await POST(request(proposed))).status).toBe(200);
  const saved = readClientWork();
  expect(saved.links).toEqual({
    "episode:one": "spring2",
    "episode:two": "spring2",
  });
  expect((await POST(request(before))).status).toBe(409);
  expect(
    (await POST(request({ ...saved, links: { "video:unknown": "missing" } })))
      .status,
  ).toBe(400);
  expect(readClientWork()).toEqual(saved);
  expect(
    (await POST(request({ ...backup, revision: saved.revision }))).status,
  ).toBe(200);
  expect(readClientWork()).toEqual({ ...before, revision: saved.revision + 1 });
});
