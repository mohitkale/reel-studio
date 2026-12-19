import { createHash } from "node:crypto";
import { lstat, readFile } from "node:fs/promises";
import { z } from "zod";
import { schedulerAccount } from "@/lib/delivery";
import type { PlannedPost } from "@/lib/post-plan";
import { ProviderError } from "@/providers/voice/types";
import { localRecord } from "./client-work";

const receipt = z.object({
  cut: z.string().nullish(), fingerprint: z.string().nullish(), platform: z.string().optional(),
  evidence: z.string(), integration: z.string(), account: z.string(),
  at: z.string(), postId: z.string().nullable(), discloseAI: z.boolean(),
}).nullable();
type Account = z.infer<typeof schedulerAccount>;
const providers = {
  shorts: ["youtube"], youtube: ["youtube"],
  linkedin: ["linkedin", "linkedin-page"],
  reels: ["instagram", "instagram-standalone"],
  tiktok: [],
} satisfies Record<PlannedPost["platform"], string[]>;

function fail(message: string): never {
  throw new ProviderError(message, 409);
}
export function receiptFor(id: string) {
  return localRecord("postiz:" + id, receipt, null) ?? undefined;
}

async function request(endpoint: string, body?: FormData | string): Promise<unknown> {
  const apiKey = process.env.POSTIZ_API_KEY?.trim();
  if (!apiKey) fail("Set POSTIZ_API_KEY on the Studio server and restart it.");
  try {
    const response = await fetch("https://api.postiz.com/public/v1/" + endpoint, {
      headers: {
        Authorization: apiKey,
        ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}),
      },
      method: body ? "POST" : "GET",
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(90000), body,
    });
    if (response.ok) return await response.json();
  } catch {
    // Provider error bodies and credentials must stay off the client.
  }
  fail("Postiz request failed. Check the integration and connection in Postiz.");
}

export async function accounts(platform: PlannedPost["platform"]) {
  const allowed: string[] = providers[platform];
  if (!allowed.length) fail("Use a local scheduler copy for this destination.");
  const list = z.array(schedulerAccount.extend({ disabled: z.boolean() }))
    .safeParse(await request("integrations"));
  if (!list.success) fail("Check the connected accounts in Postiz.");
  return list.data.filter((a) => !a.disabled && allowed.includes(a.identifier))
    .map((a) => schedulerAccount.parse(a));
}

export async function schedule(
  post: PlannedPost, account: Account, copy: string, evidence: string,
  video: string, discloseAI: boolean, recheck: () => Promise<void>,
) {
  const key = "postiz:" + post.id;
  const prior = receiptFor(post.id);
  if (prior) {
    if (prior.evidence === evidence && prior.integration === account.id &&
        prior.discloseAI === discloseAI && prior.postId) return prior;
    fail("This slot was already submitted. Check Postiz before making a new plan.");
  }
  function future() {
    if (post.posted || Date.parse(post.at) < Date.now() + 60000)
      fail("Choose a slot more than one minute in the future.");
  }
  future();
  const connected = await accounts(post.platform);
  if (!connected.some((a) => a.id === account.id && a.identifier === account.identifier &&
      a.name === account.name && a.profile === account.profile))
    fail("Account changed. Reload Postiz accounts and review the destination.");
  const stat = await lstat(video);
  if (!stat.isFile() || stat.size > 256 * 1024 * 1024)
    fail("Use local delivery for files above 256 MiB or missing video.");
  const bytes = await readFile(video);
  if (createHash("sha256").update(bytes).digest("hex") !== post.fingerprint)
    fail("Video changed. Review the new cut.");
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(bytes)], { type: "video/mp4" }), "video.mp4");
  await recheck();
  future();
  const media = z.object({ id: z.string().min(1), path: z.string().min(1) })
    .safeParse(await request("upload", form));
  if (!media.success) fail("Check the uploaded video in Postiz and retry.");
  const settings = {
    __type: account.identifier,
    ...(post.platform === "reels" ? { post_type: "post" } : {}),
    ...(account.identifier === "youtube" ? {
      title: copy.split("\n")[0]!.slice(0, 100), type: "public",
    } : {}),
    ...(post.platform === "linkedin" ? {} : { made_with_ai: discloseAI }),
  };
  const body = JSON.stringify({
    type: "schedule", date: post.at, shortLink: false, tags: [],
    posts: [{
      integration: { id: account.id }, value: [{ content: copy, image: [media.data] }], settings,
    }],
  });
  await recheck();
  future();
  // Reserve before dispatch. Never repeat an ambiguous submission after a crash.
  const pending = {
    cut: post.cut, fingerprint: post.fingerprint, platform: post.platform,
    evidence, integration: account.id, account: account.profile || account.name,
    at: post.at, postId: null, discloseAI,
  };
  localRecord(key, receipt, null, (old) => {
    if (old) fail("Submission already started. Check the calendar in Postiz.");
    return pending;
  });
  try {
    const [result] = z.array(z.object({
      postId: z.string().min(1), integration: z.literal(account.id),
    })).length(1).parse(await request("posts", body));
    const saved = { ...pending, postId: result!.postId };
    localRecord(key, receipt, null, () => saved);
    return saved;
  } catch {
    fail("Schedule unconfirmed. Check Postiz before making another plan. Automatic retry is blocked.");
  }
}
