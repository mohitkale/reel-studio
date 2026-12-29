import { z } from "zod";

export const channels = ["shorts", "reels", "tiktok", "linkedin", "x"] as const;
export const treatments = ["demo", "cartoon", "lesson", "testimonial"] as const;
const line = z.string().trim().min(1).max(60);
const count = z.number().int().min(0).max(1_000_000_000);
const day = z.number().int().min(1).max(30);

export const highlightSettings = z.strictObject({
  topics: z.array(line).max(8).optional().describe("Prioritize these phrases in the local transcript."),
  count: z.number().int().min(1).max(10).describe("Maximum number of distinct highlights."),
  minSeconds: z.number().int().min(3).max(90).describe("Shortest complete passage in seconds."),
  maxSeconds: z.number().int().min(3).max(90).describe("Longest complete passage in seconds."),
  reframe: z.enum(["auto", "blur", "fill"]).describe("Follow the main motion region, keep the whole frame or crop to center."),
}).refine(x => x.minSeconds <= x.maxSeconds, {
  message: "Set the minimum duration at or below the maximum.", path: ["minSeconds"],
});
export type HighlightSettings = z.infer<typeof highlightSettings>;

const observation = z.strictObject({
  day: day.describe("One-based calendar day of the measured post."),
  platform: z.enum(channels).describe("Platform where the post appeared."),
  hours: z.number().int().min(1).max(8760).describe("Elapsed hours at measurement."),
  views: count.positive().describe("Observed views in that window."),
  clicks: count.describe("Views that led to a click."),
  signups: count.describe("Clicks that led to a signup."),
}).refine(x => x.signups <= x.clicks && x.clicks <= x.views, {
  message: "Use unique conversions with signups ≤ clicks ≤ views.",
});
export type Observation = z.infer<typeof observation>;

export const marketingSchema = z.strictObject({
  audience: line.describe("Who the demonstration helps."),
  start: z.iso.date().describe("First suggested posting date, YYYY-MM-DD."),
  days: day.describe("Calendar length in days. Planning does not schedule or publish."),
  platforms: z.array(z.enum(channels)).min(1).max(5).describe("Prepare separate copy for these destinations."),
  mix: z.array(z.enum(treatments)).min(1).max(4).describe("Rotate through these video treatments in order."),
  hooks: z.array(line).max(10).optional().describe("Additional approved opening lines, after the original."),
  calls: z.array(line).max(6).optional().describe("Alternative closing invitations, after the original."),
  tags: z.array(z.string().regex(/^[\p{L}\p{N}_]{2,40}$/u)).max(6).optional().describe("Product or topic tags without the hash sign."),
  quote: z.strictObject({
    words: line.describe("Verbatim customer statement approved for publication."),
    credit: z.string().trim().min(1).max(24).describe("Approved public attribution."),
    permission: z.literal(true).describe("The creator confirms consent to reuse these words and credit."),
  }).optional().describe("Required for testimonials. The presenter reads the attributed quotation."),
  references: z.array(z.strictObject({
    label: line.describe("Name for this supplied ad or transcript."),
    text: z.string().trim().min(1).max(3000).describe("Reference copy for structural analysis only."),
  })).max(8).optional().describe("Optional supplied ads. Never use their wording as product facts."),
  test: z.enum(["opening","cta"]).optional().describe("Change only this element across alternating A and B cuts."),
  metric: z.enum(["clicks/views","signups/clicks"]).optional().describe("Rate for comparing posts. Defaults to clicks per view."),
  results: z.array(observation).max(150).optional().describe("One measurement per day and platform. Compare equal time windows."),
  clipper: highlightSettings.optional().describe("Optional local recording highlight and vertical crop settings."),
}).superRefine((value, ctx) => {
  const issue = (name: string, message: string) => ctx.addIssue({ code: "custom", path: [name], message });
  for (const field of ["platforms", "mix"] as const)
    if (new Set<string>(value[field]).size !== value[field].length) issue(field, "Choose each option once.");
  if (value.mix.includes("testimonial") && !value.quote)
    issue("quote", "Supply a permitted quote and credit before making a testimonial.");
  if (value.test && (value.days < 2 || value.mix.length !== 1))
    issue("test", "For a controlled test, choose one treatment and at least two days.");
  const seen = new Set<string>();
  for (const row of value.results ?? []) {
    const id = row.day + "/" + row.platform;
    if (row.day > value.days || !value.platforms.includes(row.platform) || seen.has(id))
      issue("results", "Use one observation per scheduled day and platform.");
    seen.add(id);
  }
});
export type Marketing = z.infer<typeof marketingSchema>;
