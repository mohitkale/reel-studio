import { z } from "zod";
import { SERIES_PLATFORMS } from "@/series/platforms";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const work = z.string().regex(/^(episode|video):[a-zA-Z0-9_-]{1,128}$/);
const cut = z
  .string()
  .regex(
    /^(video:[a-zA-Z0-9_-]{1,128}|episode:ep_[a-z0-9]{10}:[a-zA-Z0-9_-]{1,128})$/,
  );
const hex = z.string().regex(/^[a-f0-9]{64}$/);
const slot = z.object({
  local: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  zone: z.string().trim().min(1).max(100),
  platform: z.enum(SERIES_PLATFORMS),
  channel: z.string().trim().min(1).max(100),
});
export const planAction = z.discriminatedUnion("action", [
  slot.extend({
    action: z.literal("plan"),
    key: work,
    cut: cut.nullable(),
    campaign: id.nullable(),
    revision: z.string().min(1),
    fingerprint: hex.nullable(),
  }),
  slot.extend({
    action: z.literal("reschedule"),
    replace: z.object({ cut, fingerprint: hex }).optional(),
    id,
    revision: z.number().int(),
  }),
  z.object({
    action: z.literal("posted"),
    id,
    revision: z.number().int(),
    value: z.boolean(),
  }),
]);
export const postSchema = slot.extend({
  id,
  key: work,
  title: z.string(),
  href: z
    .string()
    .startsWith("/")
    .refine((x) => !x.startsWith("//")),
  campaign: id.nullable(),
  revision: z.number().int().positive(),
  sourceRevision: z.string(),
  cut: cut.nullable(),
  fingerprint: hex.nullable(),
  at: z.iso.datetime(),
  posted: z.iso.datetime().nullable(),
});
export type PlannedPost = z.infer<typeof postSchema>;
export type ResultSlot = Pick<PlannedPost, "id" | "cut" | "fingerprint" | "local" | "zone" | "platform" | "at"> & {
  account: string;
  scheduled: boolean;
};

export function matchedSlots(
  posts: ResultSlot[],
  clips: { episode?: string; job?: string; sha256?: string }[],
) {
  return posts.flatMap((post) => {
    const index = clips.findIndex((c) => c.episode && c.job && c.sha256 &&
      post.cut === "episode:" + c.episode + ":" + c.job && post.fingerprint === c.sha256);
    return index < 0 ? [] : [{ ...post, index }];
  }).sort((a, b) => b.at.localeCompare(a.at));
}
export type PlanWork = {
  key: string;
  title: string;
  href: string;
  revision: string;
  channel: string;
  campaign: string | null;
};
export type PlanCut = {
  cut: string;
  label: string;
  fingerprint: string;
  approved: boolean;
};
export type PlanView = {
  works: PlanWork[];
  posts: (PlannedPost & { warnings: string[] })[];
  cuts: PlanCut[];
};

/** Match a wall time to the offsets on either side of a clock change. Reject
 * missing or ambiguous minutes instead of silently moving a planned post. */
export function slotInstant(local: string, zone: string) {
  const utc = Date.parse(local + ":00Z");
  if (!Number.isFinite(utc)) throw Error("Choose a valid local date and time.");
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    throw Error("Use a timezone such as Asia/Kolkata or America/New_York.");
  }
  const wall = (t: number) => formatter.format(t).replace(" ", "T");
  const matches = new Set<number>();
  for (const days of [-1, 0, 1]) {
    const test = utc + days * 86400000;
    const candidate = utc + test - Date.parse(wall(test) + ":00Z");
    if (wall(candidate) === local) matches.add(candidate);
  }
  if (matches.size !== 1)
    throw Error(
      "This minute is invalid or occurs twice in this timezone. Choose another time.",
    );
  return new Date([...matches][0]).toISOString();
}
export function planWarnings(
  post: PlannedPost,
  posts: PlannedPost[],
  source: PlanWork | undefined,
  cut: PlanCut | undefined,
  now: string,
) {
  if (post.posted) return [];
  const warnings: string[] = [];
  if (!source) warnings.push("Source missing or archived.");
  else if (source.campaign !== post.campaign)
    warnings.push("Campaign changed. Check the client.");
  else if (!post.cut && source.revision !== post.sourceRevision)
    warnings.push("Draft changed since scheduling.");
  if (post.cut && (!cut || post.fingerprint !== cut.fingerprint))
    warnings.push("Rendered file missing or replaced.");
  if (!post.cut) warnings.push("Draft only. Choose a render before delivery.");
  if (post.at < now && !cut?.approved) warnings.push("Review overdue.");
  if (
    posts.some(
      (p) =>
        !p.posted &&
        p.id !== post.id &&
        p.at === post.at &&
        p.channel.toLowerCase() === post.channel.toLowerCase() &&
        p.platform === post.platform &&
        p.campaign === post.campaign,
    )
  )
    warnings.push("This channel already has a post in this slot.");
  return warnings;
}
