/**
 * Scene transitions (`compose.transition`, the way into a scene). Scenes do not
 * overlap in time, so the build gives each side of a cut its half: the scene
 * before ends (exit) and the scene after starts (enter). transitions.js runs
 * whip, wipe, zoom-through and match from a hidden `transition` element; cut
 * and fade only set the scene's black fades. A scene beside no such cut is
 * left exactly as it was.
 */
import type { CinematicShot } from "./cinematic-schema";
import type { DirectorShot } from "@/video/visual-director";
import { directorTransition } from "./visual-director";
import { expandSceneRecipes } from "./compose/recipes";
import type { SeriesAspect } from "./aspect";
import type { SeriesScene } from "./schema";

type Spec = NonNullable<SeriesScene["compose"]>;
type Element = Spec["elements"][number];
type Transition = NonNullable<Spec["transition"]>;
type Kind = Exclude<Transition, object>;

/** Seconds each side of the cut takes, by kind. */
const DUR: Record<Kind, number> = {
  fade: 0.6,
  cut: 0,
  whip: 0.28,
  wipe: 0.4,
  "zoom-through": 0.45,
  match: 0.8,
};
/** The kinds transitions.js runs. */
export const MOVING = new Set<Kind>(["whip", "wipe", "zoom-through", "match"]);

const norm = (t: Transition | undefined) =>
  t === undefined ? undefined : typeof t === "string" ? { type: t } : t;

/** The transition into a scene, if it is a compose scene that has one. */
export function transitionInto(scene: SeriesScene | undefined, previous?: SeriesScene): ReturnType<typeof norm> {
  if (scene?.format !== "compose") return undefined;
  // A restored shot owns both edges. Preserve explicit transitions on either side.
  const manual = norm(scene.compose?.transition);
  if (manual || (previous && !previous.director)) return manual;
  return directorTransition(scene.director);
}

// Creator montages embed the preceding shot for random-access transitions.
// Give both copies the same movement while retaining the beat grid.
function montageShot(film: CinematicShot, plan?: DirectorShot): CinematicShot {
  if (!plan || plan.keep || film.camera.movement === "custom") return film;
  const movement = plan.camera === "pan" ? "tracking" : plan.camera === "push" ? "dolly" :
    plan.camera === "release" ? "pullback" : "locked";
  return { ...film, camera: { ...film.camera, movement } };
}

/** What identifies an element as "the same" in two scenes. */
function key(e: Element): string | null {
  const r = e as Record<string, unknown>;
  const words = r.text ?? r.title ?? r.label ?? r.icon ?? r.src;
  return typeof words === "string" ? `${e.type}:${words}` : null;
}

/** The shared element of a match cut: [index before, index after], or null. */
function matchPair(
  before: Element[],
  after: Element[],
  from?: number,
  to?: number,
): [number, number] | null {
  if (from != null && to != null)
    return before[from] && after[to] ? [from, to] : null;
  for (let j = 0; j < after.length; j++) {
    const k = key(after[j]!);
    if (!k) continue;
    const i = before.findIndex((e) => key(e) === k);
    if (i >= 0) return [i, j];
  }
  return null;
}

/**
 * The scene's spec with its halves of the cuts on either side: the transition
 * into it, and the one into the scene after it.
 */
export function withTransition<T extends Spec | null | undefined>(
  source: T,
  input: {
    scene: SeriesScene;
    noCaps?: readonly string[];
    prev?: SeriesScene | undefined;
    next?: SeriesScene | undefined;
    aspect: SeriesAspect;
  },
): T {
  if (!source) return source;
  let spec: Spec & { director?: DirectorShot } = source;
  const shot = input.scene.director;
  if (shot && !shot.keep) {
    const elements = spec.elements.map(e => {
      if (e.type !== "cinematic" || !e.direction) return e;
      const film = e.direction;
      return { ...e, direction: {
        ...film,
        shot: montageShot(film.shot, shot),
        ...(film.previous ? { previous: montageShot(film.previous, input.prev?.director) } : {}),
      } };
    });
    spec = {
      ...spec,
      elements,
      director: shot,
      motionFlow: spec.motionFlow ?? shot.flow,
    };
  }
  const into = transitionInto(input.scene, input.prev);
  const out = transitionInto(input.next, input.scene);
  if (
    (!into || into.type === "fade") &&
    (!out || out.type === "fade") &&
    !into?.dur &&
    !out?.dur
  )
    return spec as T;
  const next: Spec = { ...spec };
  let enter: Record<string, unknown> | null = null;
  let exit: Record<string, unknown> | null = null;
  if (into) {
    const dur = into.dur ?? DUR[into.type];
    if (into.type === "fade") next.fadeIn = spec.fadeIn ?? dur;
    else next.fadeIn = spec.fadeIn ?? 0;
    if (MOVING.has(into.type)) {
      enter = { kind: into.type, dur };
      if (spec.motionFlow && into.type === "zoom-through") enter.subtle = true;
      if (into.continuous) enter.continuous = true;
      if (into.color) enter.color = into.color;
    }
    if (into.type === "match") {
      const before =
        input.prev?.format === "compose"
          ? (expandSceneRecipes(input.prev, input.aspect, input.noCaps)?.elements ?? [])
          : [];
      const pair = matchPair(before, spec.elements, into.from, into.to);
      if (pair) {
        const a = before[pair[0]] as Record<string, unknown>;
        const b = spec.elements[pair[1]] as Record<string, unknown>;
        const num = (v: unknown) => (typeof v === "number" ? v : 0);
        enter = {
          ...enter,
          kind: "match",
          target: pair[1],
          dx: num(a.x) - num(b.x),
          dy: num(a.y) - num(b.y),
          s:
            typeof a.size === "number" && typeof b.size === "number"
              ? +(a.size / b.size).toFixed(4)
              : 1,
        };
        // on screen from the cut, where the scene before left it
        next.elements = spec.elements.map((e, i) =>
          i === pair[1] ? ({ ...e, in: { t: 0 } } as Element) : e,
        );
      } else enter = null; // nothing shared: a plain cut
    }
  }
  if (out) {
    const dur = out.dur ?? DUR[out.type];
    if (out.type === "fade") next.fadeOut = spec.fadeOut ?? dur;
    else next.fadeOut = spec.fadeOut ?? 0;
    // a match cut is the scene after's to make: this side just cuts
    if (MOVING.has(out.type) && out.type !== "match") {
      exit = { kind: out.type, dur };
      if ((input.next?.compose?.motionFlow || input.next?.director) && out.type === "zoom-through") exit.subtle = true;
      if (out.continuous) exit.continuous = true;
      if (out.color) exit.color = out.color;
    }
  }
  if (enter || exit)
    next.elements = [
      ...next.elements,
      {
        type: "transition",
        ...(enter ? { enter } : {}),
        ...(exit ? { exit } : {}),
      } as unknown as Element,
    ];
  return next as T;
}
