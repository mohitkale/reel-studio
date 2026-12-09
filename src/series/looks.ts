/**
 * `rotate`: a different backdrop look per scene without hand edits. The look,
 * tint and glows come from the scene's number (s07 → 7), so a build is
 * deterministic and a scene keeps its look when others change.
 */
import { ROTATE_LOOKS } from "./compose/schema";
import type { SeriesScene } from "./schema";

type Spec = NonNullable<SeriesScene["compose"]>;
type SceneSet = Spec["set"];
export type Rotate = NonNullable<SceneSet["rotate"]>;

const TINTS = ["navy", "violet", "teal", "blue", "rose", "warm", "green"];
const GLOW_COLORS = [
  "cyan",
  "violet",
  "pink",
  "gold",
  "warm",
  "money",
] as const;
/** Sets the episode's `rotate` may replace: the plain ones, never a scene's own room. */
const PLAIN = new Set<string>(["dark", "night", "blueprint"]);

/** The scene's number, from its id (s07 → 7). */
const sceneNumber = (id: string) => Number(id.replace(/\D/g, "")) || 0;

/** The set a scene shows after `rotate` (its own, or the episode's), or the set unchanged. */
export function rotatedSet(
  set: SceneSet,
  sceneId: string,
  episodeRotate?: Rotate,
): SceneSet {
  const own = set.rotate;
  const rotate =
    own !== undefined
      ? own
      : episodeRotate && PLAIN.has(set.type)
        ? episodeRotate
        : false;
  if (!rotate) return set;
  const looks: readonly string[] = rotate === true ? ROTATE_LOOKS : rotate;
  const n = sceneNumber(sceneId);
  const type = looks[n % looks.length] as SceneSet["type"];
  const tint = TINTS[(n * 3) % TINTS.length]!;
  // two glows on opposite sides, swapping sides and colours from scene to scene
  const left = n % 2 === 0;
  const glows = [
    {
      x: left ? -200 : 1220,
      y: -160 + (n % 3) * 120,
      color: GLOW_COLORS[n % GLOW_COLORS.length]!,
      opacity: 0.16,
    },
    {
      x: left ? 1300 : -100,
      y: 560 - (n % 2) * 140,
      color: GLOW_COLORS[(n + 2) % GLOW_COLORS.length]!,
      opacity: 0.1,
    },
  ];
  const { rotate: _r, glows: own_glows, tint: own_tint, ...rest } = set;
  void _r;
  return {
    ...rest,
    type,
    tint: own_tint ?? tint,
    glows: own_glows ?? glows,
    ...(type === "night" ? { grid: set.grid ?? n % 2 === 1 } : {}),
  } as SceneSet;
}

/** A compose spec with its backdrop rotated (nothing changes without `rotate`). */
export function withLook<T extends Spec | null | undefined>(
  spec: T,
  sceneId: string,
  episodeRotate?: Rotate,
): T {
  if (!spec) return spec;
  const set = rotatedSet(spec.set, sceneId, episodeRotate);
  return set === spec.set ? spec : ({ ...spec, set } as T);
}
