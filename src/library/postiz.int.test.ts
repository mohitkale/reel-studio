// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import type { PlannedPost } from "@/lib/post-plan";
import { accounts, schedule, receiptFor } from "./postiz";

it("checks the account and bytes and never repeats a successful or uncertain submission", async ({ onTestFinished }) => {
  const dir = await mkdtemp(path.join(tmpdir(), "scheduler-"));
  vi.stubEnv("REEL_STUDIO_HOME", dir);
  vi.stubEnv("POSTIZ_API_KEY", "test-only");
  onTestFinished(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await rm(dir, { recursive: true, force: true });
  });
  const file = path.join(dir, "video.mp4");
  await writeFile(file, "fixture");
  const account = { id: "channel", name: "Studio", identifier: "instagram" };
  const submissions: unknown[] = [];
  let uploads = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/integrations"))
      return Response.json([{ ...account, disabled: false }, { ...account, id: "inactive", disabled: true }]);
    if (url.endsWith("/upload")) {
      uploads++;
      return Response.json({ id: "video", path: "video.mp4" });
    }
    submissions.push(JSON.parse(String(init.body)));
    if (submissions.length > 1) throw Error("timeout");
    return Response.json([{ integration: account.id, postId: "first" }]);
  });
  expect(await accounts("linkedin")).toEqual([]);
  expect(await accounts("reels")).toEqual([account]);
  const post: PlannedPost = {
    id: "slot", revision: 1, key: "video:test", campaign: null, title: "demo",
    href: "/", sourceRevision: "a", cut: "video:test",
    fingerprint: createHash("sha256").update("fixture").digest("hex"),
    channel: "Studio", platform: "reels", at: "2099-02-01T10:00:00.000Z",
    local: "2099-02-01T10:00", zone: "UTC", posted: null,
  };
  const send = (p = post, a = account) =>
    schedule(p, a, "Demo", "review", file, false, async () => {});
  await expect(send(post, { ...account, name: "other" })).rejects.toThrow(/Account/);
  await expect(send({ ...post, fingerprint: "missing" })).rejects.toThrow(/changed/);
  await expect(send({ ...post, at: "2000-01-01T00:00:00Z" })).rejects.toThrow(/future/);
  expect(uploads).toBe(0);
  expect(await send()).toEqual(await send());
  expect(receiptFor(post.id)).toMatchObject({
    cut: post.cut, fingerprint: post.fingerprint, platform: post.platform, account: "Studio",
  });
  expect(submissions).toHaveLength(1);
  expect(submissions[0]).toMatchObject({
    type: "schedule", date: post.at, posts: [{ integration: { id: "channel" },
      settings: { __type: "instagram", post_type: "post" } }],
  });
  const uncertain = { ...post, id: "next" };
  await expect(send(uncertain)).rejects.toThrow(/unconfirmed/);
  await expect(send(uncertain)).rejects.toThrow(/already/);
  expect(receiptFor("next")?.postId).toBeNull();
  expect(submissions).toHaveLength(2);
});
