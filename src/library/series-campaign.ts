import { z } from "zod";
import template from "../../examples/series/growth/promo-solution.json";
import { localRecord, readClientWork } from "./client-work";
import { digest, project } from "./series-remix";
import { episodeRevision, getSeriesEpisode } from "./series-episodes";
import { runSeriesCompile } from "./series-compile";
import { conflict, scopeKey } from "./series-variation-run";
import { variationSpec } from "./series-variations";

const line = z.string().trim().min(1).max(60);
export const campaignBrief = z.strictObject({
  product: line.max(26),
  problem: line,
  first: line,
  next: line,
  benefit: line,
  call: line,
  start: z.iso.date(),
  days: z.number().int().min(1).max(30),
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
  if (new Set(hooks.map((h) => h.toLowerCase())).size !== hooks.length)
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
  const rows = Array.from({ length: brief.days }, (_, i) => {
    const date = new Date(Date.parse(brief.start) + i * 86400000);
    return {
      name: date.toISOString().slice(0, 10) + " · " + product,
      changes: { opening: hooks[i % 6], reaction: reactions[i % 5] },
    };
  });
  const batches = [];
  const size = Math.max(1, Math.min(10, cap));
  for (let i = 0; i < rows.length; i += size)
    batches.push(variationSpec.parse({
      version: 1, mode: "rows", limit: size, rows: rows.slice(i, i + size),
    }));
  return { storyboard, batches };
}

export async function campaign(
  input: z.infer<typeof campaignRequest> | z.infer<typeof calendarRequest>,
  cap: number,
) {
  if (input.action === "calendar") {
    const { json } = await getSeriesEpisode(input.id);
    const brief = localRecord("calendar:" + scopeKey(input.id), campaignBrief.nullable(), null);
    if (!brief) conflict("Open the saved Campaign Factory episode in its original workspace.");
    return {
      id: input.id, revision: episodeRevision(json), brief,
      batches: campaignPlan(brief, cap).batches,
    };
  }
  const { brief } = input;
  const plan = campaignPlan(brief, cap);
  const active = readClientWork().active;
  const preview = await runSeriesCompile({ storyboard: plan.storyboard, dryRun: true });
  const accept = episodeRevision([active, brief, plan, preview.episode]);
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
