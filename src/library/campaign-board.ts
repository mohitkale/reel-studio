import { z } from "zod";
import { project } from "./series-remix";
import { campaign } from "./series-campaign";
import { getSeriesRender } from "./series-episodes";
import { reviewedCuts } from "./series-comparison";
import { savedGroup, conflict } from "./series-variation-run";

export const boardRequest = z.strictObject({ action: z.literal("campaignBoard"), id: project });

export async function campaignBoard(id: string, cap: number) {
  const plan = await campaign({ action: "calendar", id }, cap);
  if (!("revision" in plan) || !plan.revision || !plan.brief) conflict("Reopen your calendar.");
  const revision = plan.revision;
  const groups = await Promise.all(plan.batches.map(async (spec) => {
    const group = savedGroup(id, revision, spec);
    const choices = group ? reviewedCuts(id, group.batch) : [];
    const rows = await Promise.all((group?.rows ?? []).map(async (row) => {
      const choice = choices.find((c) => c.variant === row.variant);
      const job = choice?.job ?? row.job;
      const render = row.episode && job
        ? await getSeriesRender(row.episode, job).catch(() => null) : null;
      const ready = Boolean(render?.videoUrl);
      return {
        name: row.name, reviewed: Boolean(choice && ready),
        state: ready ? choice?.job ? "Full HD ready" : choice ? "Reviewed" : "Preview ready"
          : render?.state ?? (job ? "Missing" : row.state),
        thumbnail: render?.thumbnailUrl, video: render?.videoUrl,
      };
    }));
    return { spec, batch: group?.batch, rows };
  }));
  const days = plan.days.map((day) => {
    const group = groups.findIndex((g) => g.spec.rows?.some((r) => r.name === day.name));
    const cut = groups[group]!.spec.rows!.findIndex((r) => r.name === day.name);
    return { ...day, group, cut, latest: groups[group]!.rows[cut] };
  });
  return { revision, brief: plan.brief, groups, days };
}
