import { resolveStop, type AtlasMap } from "./atlas";
import type { SeriesAspect } from "./aspect";

export function geoBoard(
  title: string,
  format: SeriesAspect,
  narration: string,
  style: AtlasMap["style"],
  stops: AtlasMap["stops"],
) {
  if (!title.trim() || !narration.trim() || !stops.length) return null;
  const map: AtlasMap = {
    dataset: "natural-earth-5.1.2",
    title: title.trim(),
    projection: "equirectangular",
    style,
    center: resolveStop(stops[0]).point,
    zoom: 8,
    fit: "route",
    regions: [],
    stops,
  };
  return {
    version: 1,
    title: map.title,
    format,
    pack: { id: "recipe-explainer", version: 1 },
    scenes: [
      {
        type: "statement",
        headline: map.title,
        narration: narration.trim(),
        staging: { key: "route", evidence: { kind: "illustration" }, map },
      },
    ],
  };
}
