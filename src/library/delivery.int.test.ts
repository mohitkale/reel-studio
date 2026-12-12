import { createHash } from "node:crypto";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { it, expect, vi } from "vitest";
import { deliver } from "./delivery";
import type { DeliveryAction } from "@/lib/delivery";

const fixture = vi.hoisted(() => ({
  campaign: null as string | null,
  approved: false,
  video: "",
  digest: "",
  original: "",
  handle: "@daily",
}));
vi.mock("./post-plan", () => ({
  savedPosts: () => [
    {
      id: "post",
      revision: 1,
      key: "video:one",
      campaign: fixture.campaign,
      cut: "video:job",
      fingerprint: fixture.original,
      platform: "shorts",
      channel: "Daily",
      at: "2026-12-16T10:30:00.000Z",
      zone: "UTC",
      local: "2026-12-16T10:30",
      posted: null,
    },
  ],
}));
vi.mock("./client-work", () => ({
  readClientWork: () => ({ campaigns: [{ id: "client", brandKitId: "kit" }] }),
}));
vi.mock("./repositories/brandkits", () => ({
  getBrandKit: async () => ({
    handle: "@daily",
    tokens: { accent: "#123456" },
  }),
}));
vi.mock("./cut-review", () => ({
  resolveCut: async () => ({
    key: "video:one",
    video: fixture.video,
    fingerprint: fixture.digest,
    campaignId: fixture.campaign,
    brandKitId: "kit",
  }),
  getCutReview: async () => ({
    fingerprint: fixture.original,
    campaignId: fixture.campaign,
    brandKitId: "kit",
    status: fixture.approved ? "approved" : "pending",
  }),
}));
vi.mock("./series-creator-bundle", () => ({}));
vi.mock("./export-folder", () => ({
  readPublishingKit: async () => ({
    files: [
      "title.txt",
      "description.txt",
      "thumbnail-1280x720.png",
      "captions.srt",
    ],
    notes: [],
    read: async (f: string) => Buffer.from("A " + f),
  }),
}));
vi.mock("./completed-video-review", () => ({
  getCompletedVideoReview: async () => ({
    snapshot: {
      script: {
        fps: 30,
        width: 1080,
        height: 1920,
        scenes: [{ text: "Hi", templateId: "one" }],
        brandTokens: { handle: fixture.handle, accent: "#123456" },
      },
    },
    composition: { totalFrames: 300, props: {} },
  }),
}));

it("checks rights, client and render bytes, preserves the solo export, and rejects stale approval", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "delivery-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
  try {
    fixture.video = path.join(root, "actual.mp4");
    await writeFile(fixture.video, "render A");
    fixture.original = fixture.digest = createHash("sha256")
      .update("render A")
      .digest("hex");
    const check: DeliveryAction = {
      id: "post",
      revision: 1,
      destination: "shorts",
      action: "check",
      rights: false,
    };
    const solo = await deliver(check);
    const save: DeliveryAction = {
      ...check,
      action: "package",
      evidence: solo.evidence,
    };
    await expect(deliver(save)).rejects.toThrow(/rights/);
    const a = await deliver({ ...save, rights: true });
    expect(a.folder).toBe((await deliver({ ...save, rights: true })).folder);
    const handoff = { ...save, rights: true, action: "handoff" as const };
    const receipt = await deliver(handoff);
    expect(receipt.receipt).toBe(solo.evidence);
    expect((await deliver(handoff)).folder).toBe(receipt.folder);
    expect(
      await readFile(path.join(root, receipt.folder!, "post.v1.json"), "utf8"),
    ).toContain("video:job");
    fixture.campaign = "client";
    expect((await deliver(check)).notices.some((n) => n.blocking)).toBe(true);
    fixture.approved = true;
    const approved = await deliver(check);
    const b = await deliver({
      ...save,
      rights: true,
      evidence: approved.evidence,
    });
    expect(b.approved).toBe(true);
    expect(b.folder).not.toBe(a.folder);
    fixture.handle = "@wrong";
    expect((await deliver(check)).approved).toBe(false);
    await expect(
      deliver({ ...save, rights: true, evidence: approved.evidence }),
    ).rejects.toThrow();
    fixture.digest = "b".repeat(64);
    await expect(deliver(check)).rejects.toThrow(/changed/);
    expect(
      await readFile(path.join(root, a.folder!, "video.mp4"), "utf8"),
    ).toBe("render A");
  } finally {
    cwd.mockRestore();
    await rm(root, { force: true, recursive: true });
  }
});
