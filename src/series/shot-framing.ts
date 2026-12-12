import { SERIES_FRAMES, skitPlacement, type SeriesAspect } from "./aspect";
import type { SeriesScene } from "./schema";
import type { ComposeSpec } from "./compose/schema";

type Skit = Extract<ComposeSpec["elements"][number], { type: "skit" }>;
type Box = { l: number; r: number; t: number; b: number };
// The stickman runtime places a fixed-height name tag 22px below the floor.
const TAG_BOTTOM = 22 + 40;
export const STAGE_SPOTS: Record<string, number> = {
  "far-left": 260,
  left: 560,
  "center-left": 760,
  center: 960,
  "center-right": 1160,
  right: 1360,
  "far-right": 1660,
};
export function stageX(
  value: number | string | undefined,
  index: number,
): number {
  return typeof value === "number"
    ? value
    : (STAGE_SPOTS[value ?? ""] ?? 760 + index * 400);
}
/** Includes the speaking face, floor label, and any prop the camera must retain. */
export function subjectBoxes(skit: Skit, floor: number): Box[] {
  const boxes = skit.cast.map((c, i) => {
    const x = stageX(c.at, i),
      k = (c.scale ?? 1) * (skit.scale ?? 1);
    return {
      l: x - 110 * k,
      r: x + 110 * k,
      t: floor - 390 * k,
      b: floor + (skit.tags === false ? 50 * k : TAG_BOTTOM),
    };
  });
  for (const d of skit.do ?? [])
    if (d.move !== undefined) {
      const i = skit.cast.findIndex((c) => c.id === d.who);
      if (i >= 0) {
        const origin = boxes[i]!,
          dx = stageX(d.move, i) - stageX(skit.cast[i]!.at, i);
        boxes.push({ ...origin, l: origin.l + dx, r: origin.r + dx });
      }
    }
  for (const p of skit.props ?? []) {
    const radius = 110 * (p.scale ?? 1),
      y = p.y ?? floor;
    boxes.push({ l: p.x - radius, r: p.x + radius, t: y - 2 * radius, b: y });
  }
  return boxes;
}
/** Limit the zoom in stage coordinates before both preview and export expand the scene. */
export function frameCamera(
  scene: SeriesScene,
  aspect: SeriesAspect,
  skit: Skit | undefined,
  place: { k: number; x: number; y: number },
) {
  const { compose, direction } = scene;
  if (!compose || !direction) return compose;
  const floor = skit?.floor ?? compose.set.floor ?? 820;
  // In square frames tags already touch the safe edge. Zoom about that edge
  // instead of pushing names into captions or flattening every shot to 1×.
  const focus: [number, number] = direction.focus ?? [
    960,
    skit && skit.tags !== false ? floor + TAG_BOTTOM : 540,
  ];
  let cap = direction.zoom;
  if (skit) {
    const safe = SERIES_FRAMES[aspect].safe;
    const boxes = subjectBoxes(skit, floor);
    const bounds = {
      l: (safe.l - place.x) / place.k,
      r: (safe.r - place.x) / place.k,
      t: (safe.t - place.y) / place.k,
      b: (safe.b - place.y) / place.k,
    };
    if (
      direction.focus &&
      (focus[0] < bounds.l ||
        focus[0] > bounds.r ||
        focus[1] < bounds.t ||
        focus[1] > bounds.b)
    )
      throw new Error(
        "/scenes/" +
          scene.id +
          "/direction/focus: the locked point falls outside the safe frame.",
      );
    for (const b of boxes) {
      for (const [point, mid, lo, hi] of [
        [b.l, focus[0], bounds.l, bounds.r],
        [b.r, focus[0], bounds.l, bounds.r],
        [b.t, focus[1], bounds.t, bounds.b],
        [b.b, focus[1], bounds.t, bounds.b],
      ] as const) {
        if (point < lo - 1 || point > hi + 1)
          throw new Error(
            "/scenes/" +
              scene.id +
              "/direction: a subject or prop falls outside the safe frame; adjust its position or scale.",
          );
        if (point !== mid)
          cap = Math.min(cap, ((point < mid ? lo : hi) - mid) / (point - mid));
      }
    }
  }
  const camera = compose.camera.map((k) => ({
    ...k,
    zoom: Math.max(1, Math.min(cap, k.zoom)),
    focus,
  }));
  return { ...compose, camera, cameraAnchor: focus, steadyCamera: true };
}
export function framingPlacement(
  scene: SeriesScene,
  skit: Skit,
  aspect: SeriesAspect,
) {
  return aspect === "16:9"
    ? { k: 1, x: 0, y: 0, view: [0, 1920] as [number, number] }
    : skitPlacement(
        aspect,
        skit.floor ?? scene.compose?.set.floor ?? 820,
        scene.compose?.reframe,
      );
}
