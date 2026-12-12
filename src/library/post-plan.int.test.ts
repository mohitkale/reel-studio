import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import type { PlannedPost } from "@/lib/post-plan";
import { savedPosts, changePost } from "./post-plan";

vi.mock("./cut-review", () => ({ getCutReview: vi.fn() }));
vi.mock("./repositories/projects", () => ({
  listProjects: async () => [
    { id: "test", name: "Solo", firstScriptId: "first", createdAt: "a" },
  ],
}));
vi.mock("./series-episodes", () => ({ listSeriesEpisodes: async () => [] }));
vi.mock("./db", () => ({
  prisma: {
    script: { findMany: async () => [] },
    productionJob: { findMany: async () => [] },
  },
}));

it("persists solo schedules, reschedules once, and records only explicit manual posting", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "post-plan-"));
  vi.stubEnv("REEL_STUDIO_HOME", home);
  try {
    expect(savedPosts()).toEqual([]);
    const slot = {
      local: "2026-11-21T19:30",
      zone: "Asia/Kolkata",
      channel: "Daily",
      platform: "shorts" as const,
    };
    const p: PlannedPost = await changePost({
      ...slot,
      action: "plan",
      key: "video:test",
      campaign: null,
      cut: null,
      revision: "a",
      fingerprint: null,
    });
    expect(savedPosts()[0].at).toBe("2026-11-21T14:00:00.000Z");
    await changePost({
      ...slot,
      zone: "UTC",
      action: "reschedule",
      id: p.id,
      revision: 1,
    });
    await expect(
      changePost({ action: "posted", id: p.id, revision: 1, value: true }),
    ).rejects.toThrow(/changed/);
    expect(savedPosts()[0]).toMatchObject({
      at: "2026-11-21T19:30:00.000Z",
      posted: null,
    });
    await changePost({ action: "posted", id: p.id, revision: 2, value: true });
    expect(savedPosts()[0].posted).toBeTruthy();
    await changePost({ action: "posted", id: p.id, revision: 3, value: false });
    expect(savedPosts()[0].posted).toBeNull();
  } finally {
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});
