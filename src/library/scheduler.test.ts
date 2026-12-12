import { it, expect } from "vitest";
import { handoff, schedulerFiles } from "./scheduler";
import type { PlannedPost } from "@/lib/post-plan";

it("offers a retryable offline adapter with stable duplicate protection", async () => {
  const receipts = new Set<string>();
  let online = false;
  const adapter = {
    save: async (key: string) => {
      if (!online) throw Error("Folder unavailable");
      receipts.add(key);
      return "local/" + key;
    },
  };
  await expect(handoff(adapter, "cut-A")).rejects.toThrow();
  expect(receipts.size).toBe(0);
  online = true;
  const first = await handoff(adapter, "cut-A");
  expect(await handoff(adapter, "cut-A")).toEqual(first);
  expect(receipts.size).toBe(1);
  expect(first).not.toHaveProperty("posted");
});
it("quotes multiline copy and preserves the exact version, timezone and manual intent", () => {
  const p: PlannedPost = {
    id: "post",
    revision: 4,
    key: "video:test",
    campaign: null,
    title: "a",
    href: "/results/job",
    sourceRevision: "a",
    cut: "video:job",
    fingerprint: "a".repeat(64),
    channel: "@tips",
    platform: "shorts",
    at: "2027-01-01T00:30:00.000Z",
    local: "2027-01-01T06:00",
    zone: "Asia/Kolkata",
    posted: null,
  };
  const files = schedulerFiles(p, "shorts", '=title\n"tips"');
  expect(files.get("schedule.csv")!.toString()).toContain(
    '"\'=title\n""tips"""',
  );
  expect(JSON.parse(files.get("post.v1.json")!.toString())).toMatchObject({
    action: "manual",
    version: 1,
    utc: p.at,
    channel: p.channel,
    cut: p.cut,
  });
  expect(p.posted).toBeNull();
});
