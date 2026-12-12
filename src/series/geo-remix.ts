import { mapStyleSchema } from "./atlas";
import type { GeoExample } from "./geo-examples";
import type { geoBoard } from "./geo-start";

/** Summarize only installed examples. Replacing the subject always starts
 * from a new map so edits to the original evidence cannot leak through. */
export function remixGuide({ storyboard }: GeoExample) {
  const places = new Set<string>();
  const values = new Set<string>();
  const first = storyboard.scenes[0]!.staging;
  const style =
    "map" in first ? first.map.style : first.compose.elements[0]!.history.style;
  for (const { staging } of storyboard.scenes) {
    if ("map" in staging) {
      const m = staging.map;
      for (const stop of m.stops)
        places.add(
          stop.place ??
            ("label" in stop && stop.label ? stop.label : "Waypoint"),
        );
      for (const region of m.regions) places.add(region);
      if ("data" in m)
        for (const row of m.data.rows)
          values.add(
            row.date +
              " · " +
              row.region +
              " · " +
              (row.value === null ? "missing" : row.value + " " + m.data.unit),
          );
    } else {
      for (const { history } of staging.compose.elements) {
        places.add(history.title);
        for (const f of history.frames) values.add(f.year + " · " + f.label);
      }
    }
  }
  return {
    style: mapStyleSchema.catch("political").parse(style),
    places: [...places],
    values: [...values],
    sources: storyboard.pack.evidence.sources.map((s) => s.title),
  };
}

// Recreate the flight and line from the new stops. Never copy a recorded
// track, dated comparison or old camera target to a different subject.
export function remixMovement(
  board: NonNullable<ReturnType<typeof geoBoard>>,
  example: GeoExample,
) {
  const original = example.storyboard.scenes[0]!.staging;
  if (!("map" in original)) return board;
  const scene = board.scenes[0]!;
  const map = scene.staging.map;
  const flight = "flight" in original.map;
  const start = flight ? 1.5 : 0.35;
  const legs = map.stops.slice(1).map((_, i) => ({ at: start + i, dur: 0.85 }));
  return {
    ...board,
    scenes: [
      {
        ...scene,
        durationHint: Math.max(3, start + legs.length + 1),
        staging: {
          ...scene.staging,
          map: {
            ...map,
            ...(flight
              ? {
                  flight: { stop: 0, at: 0.2, dur: 1 },
                  camera: [{ kind: "fit-route" as const, at: 1.22, dur: 0.6 }],
                }
              : {}),
            ...("journey" in original.map && legs.length
              ? {
                  journey: {
                    kind: "illustrative" as const,
                    arrows: true,
                    legs,
                  },
                }
              : {}),
          },
        },
      },
    ],
  };
}
