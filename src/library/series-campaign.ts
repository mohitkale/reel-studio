import { z } from "zod";
import template from "../../examples/series/growth/promo-solution.json";
import { localRecord, readClientWork } from "./client-work";
import { digest, project } from "./series-remix";
import { episodeRevision, getSeriesEpisode } from "./series-episodes";
import { runSeriesCompile } from "./series-compile";
import { conflict, scopeKey } from "./series-variation-run";
import { variationSpec } from "./series-variations";
import { reactionSchema } from "@/series/reaction";

const line = z.string().trim().min(1).max(60);
const testPlan = z.strictObject({
  factor: z.enum(["opening", "reaction"]),
  alternate: line.optional(),
  reaction: reactionSchema.shape.id,
  otherReaction: reactionSchema.shape.id.optional(),
  metric: z.enum(["signups/visits", "clicks/views", "downloads/visits"]),
  hours: z.number().int().min(1).max(87600),
});
export type CampaignTest = z.infer<typeof testPlan>;
export const campaignBrief = z.strictObject({
  product: line.max(26),
  problem: line,
  first: line,
  next: line,
  benefit: line,
  call: line,
  start: z.iso.date(),
  days: z.number().int().min(1).max(30),
  test: testPlan.optional(),
});
export const campaignRequest = z.strictObject({
  action: z.literal("campaign"),
  brief: campaignBrief,
  accept: digest.optional(),
});
export const calendarRequest = z.strictObject({
  action: z.literal("calendar"),
  id: project,
});
type Brief = z.infer<typeof campaignBrief>;

export function campaignPlan(brief: Brief, cap: number) {
  const { product, problem, first, next, benefit, call } = brief;
  const hooks = [
    problem,
    "What can " + product + " do?",
    "Try this in " + product + ".",
    "A closer look at " + product + ".",
    "How does " + product + " work?",
    product + " in three steps.",
  ];
  if (!brief.test && new Set(hooks.map((h) => h.toLowerCase())).size !== hooks.length)
    conflict("Use a distinct opening question about your audience’s problem.");
  const script = [problem, first, next, benefit, call];
  const storyboard = structuredClone(template);
  storyboard.title = product;
  storyboard.scenes.forEach((scene, i) => {
    scene.headline = scene.narration = script[i]!;
  });
  storyboard.pack.promo.demo.forEach((step, i) => {
    step.label = ["Start", "Next", "Result"][i]!;
    step.control = "progress";
  });
  const reactions = ["desk-sigh", "double-take", "aha", "side-eye", "closer-look"];
  const test = brief.test;
  if (test) {
    if (brief.days < 6 || cap < 2)
      conflict("Allow at least six days and two cuts for a test.");
    if (test.factor === "opening"
      ? !test.alternate || test.alternate.toLowerCase() === problem.toLowerCase()
      : !test.otherReaction || test.otherReaction === test.reaction)
      conflict("Choose two different options for the test.");
  }
  const days = Array.from({ length: brief.days }, (_, i) => {
    const date = new Date(Date.parse(brief.start) + i * 86400000);
    const option = i % 2 ? "B" : "A";
    return {
      date: date.toISOString().slice(0, 10),
      name: (test ? option : date.toISOString().slice(0, 10)) + " · " + product,
      changes: test ? {
        opening: i % 2 && test.factor === "opening" ? test.alternate : problem,
        reaction: i % 2 && test.factor === "reaction" ? test.otherReaction : test.reaction,
      } : { opening: hooks[i % 6], reaction: reactions[i % 5] },
    };
  });
  // Repeated dates reuse the identical approved cuts. A render group must be unique.
  const rows = days.slice(0, test ? 2 : days.length).map(({ name, changes }) => ({ name, changes }));
  const batches = [];
  const size = test ? 2 : Math.max(1, Math.min(10, cap));
  for (let i = 0; i < rows.length; i += size)
    batches.push(variationSpec.parse({
      version: 1, mode: "rows", limit: size, rows: rows.slice(i, i + size),
    }));
  return { storyboard, batches, days };
}

export function savedBrief(id: string) {
  return localRecord("calendar:" + scopeKey(id), campaignBrief.nullable(), null);
}

export async function campaign(
  input: z.infer<typeof campaignRequest> | z.infer<typeof calendarRequest>,
  cap: number,
) {
  if (input.action === "calendar") {
    const { json } = await getSeriesEpisode(input.id);
    const brief = savedBrief(input.id);
    if (!brief) conflict("Open the saved Campaign Factory episode in its original workspace.");
    const { batches, days } = campaignPlan(brief, cap);
    return {
      id: input.id, revision: episodeRevision(json), brief,
      batches, days,
    };
  }
  const { brief } = input;
  const plan = campaignPlan(brief, cap);
  const active = readClientWork().active;
  const preview = await runSeriesCompile({ storyboard: plan.storyboard, dryRun: true });
  // Preserve request keys for previously approved exploration briefs.
  const pinned = brief.test ? plan : { storyboard: plan.storyboard, batches: plan.batches };
  const accept = episodeRevision([active, brief, pinned, preview.episode]);
  const report = { ...plan, accept, warnings: preview.warnings };
  if (!input.accept) return report;
  if (accept !== input.accept || readClientWork().active !== active)
    conflict("Brief or workspace changed. Preview again.");
  const saved = await runSeriesCompile({
    storyboard: plan.storyboard, requestKey: "calendar-" + accept,
  });
  if (!("id" in saved) || readClientWork().active !== active)
    conflict("Return to the original workspace before saving.");
  localRecord("calendar:" + scopeKey(saved.id), campaignBrief, brief, () => brief);
  return { ...report, id: saved.id };
}
