import fold from "../../examples/series/storyboards/geo-fold.json";
import mail from "../../examples/series/storyboards/geo-night-mail.json";
import crowd from "../../examples/series/storyboards/geo-crowd.json";
import weather from "../../examples/series/storyboards/geo-weather.json";
import dispute from "../../examples/series/storyboards/geo-dispute.json";
import bridge from "../../examples/series/storyboards/geo-bridge.json";
import type { SeriesAspect } from "./aspect";

function story<T extends { title: string; format: string }>(
  id: string,
  storyboard: T,
  duration: number,
  source: string,
  remix: string,
  requirements: string,
) {
  return {
    id,
    storyboard,
    title: storyboard.title,
    aspect: storyboard.format as SeriesAspect,
    duration,
    source,
    remix,
    requirements,
  };
}

export const geoExamples = [
  story(
    "geo-fold",
    fold,
    11.127,
    "Natural Earth 5.1.2 · illustrative flight",
    "Change the launch point, globe flight and reveal.",
    "Bundled atlas only",
  ),
  story(
    "geo-night-mail",
    mail,
    16.945,
    "Natural Earth 5.1.2 · fictional night train",
    "Replace the stops and match each leg to your narration.",
    "Bundled atlas only",
  ),
  story(
    "geo-crowd",
    crowd,
    15.745,
    "Fictional census · people per km²",
    "Choose new regions and replace the dated observations.",
    "Synthetic density table included",
  ),
  story(
    "geo-weather",
    weather,
    16.836,
    "Fictional weather log · January 2026",
    "Choose another window or replace the readings and credit.",
    "Three dates included",
  ),
  story(
    "geo-dispute",
    dispute,
    15.382,
    "Fictional Ink Channel archive · disputed boundary",
    "Compare two dated outlines and mark a missing record.",
    "Outlines and citations included",
  ),
  story(
    "geo-bridge",
    bridge,
    15.018,
    "Fictional Lantern City plans · reconstructed",
    "Reframe the city and annotate what changed.",
    "Three plans and citations included",
  ),
];
export type GeoExample = (typeof geoExamples)[number];
