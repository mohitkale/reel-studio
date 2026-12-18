import { stageX, framingPlacement } from "./shot-framing";
import { SERIES_FRAMES } from "./aspect";
import type { SeriesEpisode, SeriesScene } from "./schema";
import type { ComposeSpec } from "./compose/schema";

type Skit = Extract<ComposeSpec["elements"][number], { type: "skit" }>;
export const stickRules = [
  "prop-face",
  "foot-contact",
  "reach-limit",
  "set-collision",
  "static-hold",
  "caption-conflict",
  "key-time",
  "prop-owner",
] as const;
type Risk = {
  rule: (typeof stickRules)[number];
  field: string;
  observed: number;
  threshold: number;
  unit: string;
  suggestion: string;
};
const limbs = {
  classic: [72, 70, 118, 116],
  round: [66, 64, 104, 112],
  robot: [70, 66, 110, 112],
  chibi: [46, 44, 72, 84],
  thick: [72, 70, 118, 116],
} as const;

// Conservative checks in stage coordinates, before synthesis. Intentional gags
// can be acknowledged using the same overrides as other production findings.
export function stickRisks(
  ep: SeriesEpisode,
  s: SeriesScene,
  e: Skit,
  duration: number,
) {
  const issues: Risk[] = [];
  const flag = (
    rule: Risk["rule"],
    field: string,
    observed: number,
    threshold: number,
    unit: string,
    suggestion: string,
  ) => issues.push({ rule, field, observed, threshold, unit, suggestion });
  const aspect = ep.episode.aspect ?? "16:9",
    placement = framingPlacement(s, e, aspect);
  const floor = e.floor ?? s.compose?.set.floor ?? 820;
  const rad = Math.PI / 180;
  const cameras = s.compose?.camera ?? [];
  if (
    duration > 6 &&
    !s.hold &&
    !s.direction?.held &&
    !e.actions?.length &&
    !e.reactions?.length &&
    !e.tracks?.length &&
    !e.do?.length &&
    !e.props?.some((p) => p.fx?.length) &&
    cameras.length < 2
  )
    flag(
      "static-hold",
      "",
      duration,
      6,
      "seconds without a cue",
      "Add a gesture or camera change, or mark this as an intentional hold.",
    );
  for (const [i, c] of e.cast.entries()) {
    const path = "/cast/" + i;
    const actor = ep.cast?.find((a) => a.id === c.id);
    if (actor?.rig) continue;
    const [thigh, shin, torso, arm] =
      limbs[c.style ?? actor?.style ?? "classic"];
    const scale = (c.scale ?? 1) * (e.scale ?? 1),
      x = stageX(c.at, i);
    const startHold = typeof c.hold === "string" ? c.hold : c.hold?.kind;
    const expected = s.continuity?.before.props.find((p) => p.owner === c.id);
    if (expected && startHold !== expected.item)
      flag(
        "prop-owner",
        path,
        1,
        0,
        "missing held props",
        "Restore " + expected.item + " to " + c.id + " or change the handoff.",
      );
    let held: string | undefined = startHold,
      pose = c.pose;
    const blocks = () =>
      held &&
      held !== "none" &&
      ["phone", "sign", "laptop", "server", "database"].includes(held) &&
      ["think", "facepalm"].includes(pose ?? "");
    let covered = !!blocks();
    for (const d of e.do ?? [])
      if (d.who === c.id) {
        if (d.hold) held = typeof d.hold === "string" ? d.hold : d.hold.kind;
        pose = d.pose ?? pose;
        covered ||= !!blocks();
      }
    if (covered)
      flag(
        "prop-face",
        path,
        1,
        0,
        "likely face obstructions",
        "Lower " + c.id + "’s prop or choose hold before the reaction.",
      );
    const j = e.tracks?.findIndex((t) => t.actor === c.id) ?? -1;
    const track = e.tracks?.[j],
      base = "/tracks/" + j;
    const dest = track?.walk?.x ?? x;
    if (track?.reach) {
      const { target, at, duration: span } = track.reach;
      const walk = track.walk;
      const q = walk
        ? Math.min(1, Math.max(0, (at + span / 2 - walk.at) / walk.duration))
        : 0;
      const shoulder =
        x + (dest - x) * (q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2);
      const d = Math.hypot(
        target[0] - shoulder,
        target[1] - (floor - (thigh + shin + torso - 12) * scale),
      );
      if (d > arm * scale + 4)
        flag(
          "reach-limit",
          base + "/reach/target",
          d,
          arm * scale,
          "pixels from shoulder",
          "Move " + c.id + " closer or lower the hand target.",
        );
    }
    for (const [k, key] of (track?.keys ?? []).entries()) {
      const field = base + "/keys/" + k;
      if (key.at >= duration)
        flag(
          "key-time",
          field + "/at",
          key.at,
          duration,
          "seconds",
          "Move this pose inside the scene.",
        );
      const extension = (h: number, knee: number) =>
        thigh * Math.cos(h * rad) + shin * Math.cos((h + knee) * rad);
      const support = Math.max(
        extension(key.hF, key.kF),
        extension(key.hB, key.kB),
      );
      if (support < 0.4 * (thigh + shin))
        flag(
          "foot-contact",
          field,
          support,
          0.4 * (thigh + shin),
          "pixels of leg support",
          "Straighten a supporting leg or use a jump cue.",
        );
    }
    for (const [k, p] of (e.props ?? []).entries()) {
      if (
        !["desk", "server", "books", "car", "plant", "whiteboard"].includes(
          p.kind,
        ) ||
        p.front ||
        c.pose === "sit" ||
        Math.abs((p.y ?? floor) - floor) > 20
      )
        continue;
      const distance = Math.max(
        0,
        Math.min(x, dest) - p.x,
        p.x - Math.max(x, dest),
      );
      const radius = (p.kind === "desk" ? 124 : 49) * (p.scale ?? 1);
      if (distance < radius)
        flag(
          "set-collision",
          "/props/" + k + "/x",
          distance,
          radius,
          "pixels from walking path",
          "Move the " + p.kind + " clear of " + c.id + " or stage it in front.",
        );
    }
    if (!ep.episode.noCaps?.includes(s.id) && s.lines.length) {
      const bottom = SERIES_FRAMES[aspect].safe.b;
      // Directed skits zoom about the tag baseline, see frameCamera().
      const directed = s.direction
        ? (s.direction.focus?.[1] ?? (e.tags === false ? 540 : floor + 62))
        : undefined;
      const anchor = directed ?? s.compose?.cameraAnchor?.[1] ?? 540;
      const feature =
        e.tags === false ? floor - (thigh + shin + torso) * scale : floor + 62;
      const maxY = Math.max(
        ...(cameras.length ? cameras : [{ zoom: 1, focus: [960, 540] }]).map(
          (k) =>
            placement.y +
            placement.k *
              ((directed ?? k.focus?.[1] ?? 540) + (feature - anchor) * k.zoom),
        ),
      );
      if (maxY > bottom && maxY < SERIES_FRAMES[aspect].h)
        flag(
          "caption-conflict",
          path,
          maxY,
          bottom,
          "projected pixels from top",
          "Lift the framing or hide the name tags to clear captions.",
        );
    }
  }
  return issues;
}
