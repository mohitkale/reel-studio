import { resolveStop, type AtlasMap } from "./atlas";
import type { History } from "./history";
import { draftSceneTiming } from "./preview";
import type { SeriesEpisode } from "./schema";
import { anchorSeconds } from "./warnings";

const seconds = (n: number) => Number(n.toFixed(3));
type AnchorTime = (anchor: unknown, fallback: number) => number;

// A map label is free text, even when the underlying place is public.
// Keep the point available if the label resembles a path, key or URL.
function publicStop(stop: AtlasMap["stops"][number], index: number) {
  const { label, point } = resolveStop(stop);
  const text = label.normalize("NFKC");
  const portable =
    /^[\p{L}\p{N}\p{M} ,.’'“”·°()–—-]{1,45}$/u.test(text) &&
    !/(?:token|secret|bearer|password|credential|api[ -]?key|private[ -]?key|\bsk-|\bAKIA|[a-z0-9]{22,}|\.[a-z0-9]{2,6}$)/i.test(
      text,
    );
  return { label: portable ? label : "Stop " + (index + 1), point };
}

function mapPlan(map: AtlasMap, time: AnchorTime, enter: number, exit: number) {
  const { flight, journey, playback, flow } = map;
  const start = (at: unknown) => Math.max(enter, time(at, enter));
  const depart = flight ? start(flight.at) : enter;
  const arrival = depart + (flight?.dur ?? 0);
  const camera = (map.camera ?? [])
    .map((cue) => {
      const at = Math.max(arrival, time(cue.at, enter));
      return {
        kind: cue.kind,
        at: seconds(at),
        dur: seconds(Math.max(0, Math.min(exit - at, cue.dur))),
        ...(cue.stop !== undefined ? { stop: cue.stop } : {}),
        ...(cue.center ? { center: cue.center } : {}),
        ...(cue.zoom !== undefined ? { zoom: cue.zoom } : {}),
      };
    })
    .sort((a, b) => a.at - b.at);

  // As in geo-route.js, a later leg must wait for both arrival and hold.
  let ready = enter;
  const legs = (journey?.legs ?? []).map((leg, i) => {
    const at = Math.max(ready, time(leg.at, ready));
    ready = at + leg.dur + (leg.hold ?? 0);
    return {
      from: i,
      to: i + 1,
      at: seconds(at),
      dur: leg.dur,
      ...(leg.hold !== undefined ? { hold: leg.hold } : {}),
    };
  });
  const dates = [...new Set(map.data?.rows.map((row) => row.date))].sort();
  return {
    kind: "map" as const,
    dataset: map.dataset,
    projection: map.projection,
    fit: map.fit ?? "manual",
    regions: map.regions,
    stops: map.stops.map(publicStop),
    reducedMotion: !!map.reducedMotion,
    dates,
    ...(map.data && !playback ? { date: map.date ?? dates[0] } : {}),
    ...(playback
      ? {
          playback: {
            from: playback.from,
            to: playback.to,
            at: time(playback.at, enter),
            secondsPerDate: playback.secondsPerDate,
          },
        }
      : {}),
    ...(flight
      ? {
          flight: {
            stop: flight.stop,
            at: depart,
            dur: flight.dur,
            ...(flight.returnAt !== undefined
              ? {
                  returnAt: seconds(
                    Math.max(arrival, time(flight.returnAt, arrival)),
                  ),
                }
              : {}),
          },
        }
      : {}),
    camera,
    legs,
    ...(journey?.borders
      ? {
          borders: journey.borders.map((b) => ({
            region: b.region,
            at: time(b.at, enter),
            dur: b.dur,
          })),
        }
      : {}),
    ...(flow
      ? { flow: { kind: flow.kind, at: start(flow.at), dur: flow.dur } }
      : {}),
  };
}

function historyPlan(
  history: Exclude<History, { kind: "family" }>,
  enter: number,
  duration: number,
) {
  return {
    kind: history.kind,
    reducedMotion: !!history.comparison?.reducedMotion,
    ...(history.comparison ? { comparison: history.comparison.mode } : {}),
    frames: history.frames.map(({ year, status, at, from, to }) => ({
      year,
      status,
      at: seconds(enter + at * (duration - enter)),
      ...(from !== undefined ? { from, to } : {}),
    })),
  };
}

type PlanEntry = {
  scene: string;
  element: number;
  start: number;
  duration: number;
} & (ReturnType<typeof mapPlan> | ReturnType<typeof historyPlan>);

/** Episode starts are absolute. Cue times are draft seconds within the scene.
 * Only return selected fields. In particular, never serialize a cue's word,
 * media reference, observation row or evidence excerpt. */
export function geographyPlan(episode: SeriesEpisode): PlanEntry[] {
  const plan: PlanEntry[] = [];
  let elapsed = 0;
  for (const scene of episode.scenes) {
    const timing = draftSceneTiming(scene);
    const time: AnchorTime = (a, fallback) =>
      seconds(
        anchorSeconds(a, timing, (n) => scene.lines[n]?.text) ?? fallback,
      );
    scene.compose?.elements.forEach((el, element) => {
      const base = {
        scene: scene.id,
        element,
        start: seconds(elapsed),
        duration: timing.dur,
      };
      if (
        el.type === "geo-map" ||
        (el.type === "recipe" && el.recipe === "vector-map")
      ) {
        const end = el.out
          ? Math.min(timing.dur, time(el.out, timing.dur))
          : timing.dur;
        plan.push({ ...base, ...mapPlan(el.map, time, time(el.in, 0), end) });
      } else if (
        (el.type === "historical-panel" ||
          (el.type === "recipe" && el.recipe === "dated-history")) &&
        el.history.kind !== "family"
      )
        plan.push({
          ...base,
          ...historyPlan(el.history, time(el.in, 0), timing.dur),
        });
    });
    elapsed += timing.dur;
  }
  return plan;
}
