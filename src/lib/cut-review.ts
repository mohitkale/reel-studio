import { z } from "zod";

export const cutId = z
  .string()
  .regex(/^(?:video:[\w-]{1,128}|episode:ep_[a-z0-9]{10}:[\w-]{1,128})$/);
const id = z
  .string()
  .regex(/^[\w-]{1,128}$/)
  .nullable();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const reviewIdentity = z.object({
  cut: cutId,
  fingerprint: digest,
  campaignId: id,
  brandKitId: id,
  snapshotHash: digest.optional(),
  brandHash: digest.optional(),
});
const author = z.string().trim().min(1).max(100);
const note = z.strictObject({
  action: z.enum(["note", "changes"]),
  at: z.number().min(0).max(86400),
  author,
  text: z.string().trim().min(1).max(2000),
});
export const feedbackFile = z.strictObject({
  version: z.literal(1),
  ...reviewIdentity.shape,
  notes: z.array(note).min(1).max(100),
});
export const reviewRequest = z.strictObject({
  ...reviewIdentity.shape,
  revision: z.number().int().nonnegative(),
  entry: z.discriminatedUnion("action", [
    note,
    z.strictObject({
      action: z.literal("approved"),
      author,
      confirmed: z.literal(true),
    }),
    z.strictObject({ action: z.literal("import"), file: feedbackFile }),
  ]),
});
export const reviewEvent = z.strictObject({
  ...reviewIdentity.shape,
  action: z.enum(["note", "changes", "approved"]),
  recordedAt: z.iso.datetime(),
  author,
  text: z.string().max(2000),
  at: note.shape.at.nullable(),
  imported: z.boolean(),
});
export type ReviewRequest = z.infer<typeof reviewRequest>;
export type ReviewEvent = z.infer<typeof reviewEvent>;
type Identity = z.infer<typeof reviewIdentity>;
export function sameCut(a: Identity, b: Identity) {
  return (
    a.cut === b.cut &&
    a.fingerprint === b.fingerprint &&
    a.campaignId === b.campaignId &&
    a.brandKitId === b.brandKitId &&
    a.snapshotHash === b.snapshotHash &&
    a.brandHash === b.brandHash
  );
}
export type ReviewState = Identity & {
  revision: number;
  videoUrl: string;
  status: "pending" | "changes" | "approved";
  notes: ReviewEvent[];
  history: ReviewEvent[];
};

export function reviewFilename(cut: string, fingerprint: string) {
  return "review-" + cut.replaceAll(":", "-") + "-" + fingerprint.slice(0, 12);
}
