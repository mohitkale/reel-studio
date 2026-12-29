import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { worldPlan } from "../world/performance";
import { performancePlan } from "./performance";

export function illustratedPlan(episode:SeriesEpisode, timeline:SeriesTimeline) {
  return episode.world ? worldPlan(episode,timeline) : performancePlan(episode,timeline);
}
