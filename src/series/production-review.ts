import { stickRisks, stickRules } from "./stick-review";
import { cueReport } from "./score";
import { reactionSeconds } from "./reaction";
import { z } from "zod";
import { draftTimeline } from "./draft";
import { seriesBibliography } from "./evidence";
import { SERIES_FRAMES } from "./aspect";
import { framingPlacement } from "./shot-framing";
import type { SeriesEpisode, SeriesScene } from "./schema";

const rules = [
  ...stickRules,
  "opening-delay",
  "opening-budget",
  "music-bed",
  "reaction-effect",
  "reaction-tail",
  "episode-framing",
  "season-framing",
  "face-size",
  "reading-speed",
  "visual-coverage",
  "asset-resolution",
  "continuity",
  "stage-order",
  "source-gap",
] as const;
type Rule = (typeof rules)[number];
export const reviewOptions = z.strictObject({
  overrides: z
    .array(
      z.strictObject({
        rule: z.enum(rules),
        scene: z.string().regex(/^s\d{2}$/),
        reason: z.string().trim().min(1).max(180),
      }),
    )
    .max(90)
    .default([]),
  priorEpisodes: z
    .array(z.string().regex(/^ep_[a-z0-9]{10}$/))
    .max(12)
    .default([]),
  offset: z.number().int().min(0).max(20000).default(0),
  frames: z.boolean().default(true),
  revision: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
});
type Overrides = z.infer<typeof reviewOptions>["overrides"];
export type Finding = {
  rule: Rule;
  scene: string;
  start: number;
  end: number;
  threshold: number;
  observed: number;
  unit: string;
  severity: "warning" | "overridden";
  path: string;
  reason?: string;
  suggestion?: string;
};
type Context = {
  overrides?: Overrides;
  previous?: SeriesEpisode[];
  resolution?: Record<string, number>;
  lockedScenes?: string[];
};
function framing(scene: SeriesScene) {
  const card = scene.compose?.elements.find(e => e.type === "site-card");
  if (card?.tour) return JSON.stringify(["site", card.tour.motion, card.tour.focus, card.tour.before]);
  if (scene.world) return "world-" + (scene.world.camera ?? "auto");
  if (scene.cafe) return "cafe-" + (scene.cafe.camera ?? "auto");
  return (
    scene.direction?.shot ??
    JSON.stringify([
      scene.format,
      scene.compose?.camera,
      scene.compose?.elements.map((e) =>
        e.type === "recipe" && e.recipe === "title-card" && e.illustration
          ? ["illustrated", e.illustration.framing ?? "standard"]
          : e.type === "recipe" ? e.recipe : e.type,
      ),
    ])
  );
}
function brand(scene: SeriesScene) {
  return (
    scene.format === "sting" ||
    scene.format === "end" ||
    scene.format === "thumb" ||
    scene.slug.startsWith("starter-") ||
    /^(opener|opening|intro|close|closing|outro|closing-mark)$/.test(scene.slug)
  );
}
function signature(episode: SeriesEpisode) {
  return JSON.stringify(
    episode.scenes.filter((s) => !brand(s) && !s.direction?.held).map(framing),
  );
}
function alternative(scene: SeriesScene) {
  if (scene.compose?.elements.some(e => e.type === "site-card" && e.tour))
    return "Choose a different website shot or focus for “" + scene.slug + "”.";
  if (scene.world) return "Vary the camera or focus in “" + scene.slug + "”.";
  if (scene.cafe) return "Change the café camera on “" + scene.slug + "” to vary the shot.";
  const zoom = scene.direction?.zoom ?? scene.compose?.camera.at(-1)?.zoom ?? 1;
  const change =
    zoom > 1.06
      ? "choose the widest shot to show more of the setting"
      : "choose the tightest shot to emphasize the subject";
  return (
    "In Storyboard, compare shots for “" + scene.slug + "” and " + change + "."
  );
}
function stateKey(s: NonNullable<SeriesScene["continuity"]>["before"]) {
  return JSON.stringify([
    s.props.map((p) => [p.item, p.owner]).sort(),
    s.relationships.map((p) => [p.a, p.b, p.role]).sort(),
  ]);
}
// A cut between two stationary actors on the same set should preserve screen direction.
function stageOrder(scene?: SeriesScene) {
  const cast = scene?.compose?.elements.filter((e) => e.type === "skit");
  if (
    !cast ||
    cast.length !== 1 ||
    cast[0].cast.length !== 2 ||
    cast[0].do?.some((c) => c.move !== undefined)
  )
    return;
  const [a, b] = cast[0].cast;
  if (typeof a.at !== "number" || typeof b.at !== "number" || a.at === b.at)
    return;
  return a.at < b.at ? [a.id, b.id] : [b.id, a.id];
}
/** Draft pacing and declared shot geometry. Every value has an explicit unit. */
export function productionFindings(
  episode: SeriesEpisode,
  context: Context = {},
) {
  const timeline = draftTimeline(episode);
  const sources = seriesBibliography(episode).issues;
  const aspect = episode.episode.aspect ?? "16:9";
  const findings: Finding[] = [];
  const canVary = (scene: SeriesScene, i: number) =>
    !brand(scene) &&
    !scene.direction?.held &&
    !episode.scenes[i + 1]?.direction?.held &&
    !context.lockedScenes?.includes(scene.slug);
  const firstBody = episode.scenes.findIndex(canVary);
  let last = "",
    repeats = 0;
  for (const [i, s] of episode.scenes.entries()) {
    const t = timeline.scenes[i]!;
    const add = (
      rule: Rule,
      threshold: number,
      observed: number,
      unit: string,
      field: string,
      start = t.start,
      end = t.start + t.dur,
    ) => {
      const reason = context.overrides?.find(
        (o) => o.scene === s.id && o.rule === rule,
      )?.reason;
      findings.push({
        rule,
        scene: s.id,
        start,
        end,
        threshold,
        observed: Number(observed.toFixed(3)),
        unit,
        severity: reason ? "overridden" : "warning",
        path: "/scenes/" + i + field,
        ...(rule === "episode-framing" || rule === "season-framing"
          ? { suggestion: alternative(s) }
          : {}),
        ...(rule === "opening-budget"
          ? { suggestion: "Shorten the opening lines or increase budget." }
          : rule === "music-bed"
            ? {
                suggestion:
                  "Restore the requested mood and raise musicVolume, or choose mute.",
              }
            : rule === "reaction-tail"
              ? {
                  suggestion:
                    "Extend the pause or scene tail to fit the reaction.",
                }
              : rule === "reaction-effect"
                ? {
                    suggestion:
                      "Restore the effect and separate competing cues by 2.4 seconds.",
                  }
                : {}),
        ...(reason ? { reason } : {}),
      });
    };
    const h = s.opening;
    if (h) {
      if (t.dur > h.budget + 0.001)
        add("opening-budget", h.budget, t.dur, "seconds", "/opening/budget");
      if (
        h.sound !== "mute" &&
        (!s.mood ||
          (!s.mood.level && !s.mood.pad) ||
          !episode.score.musicVolume ||
          episode.score.moments.some(
            (m) =>
              m.scene === s.id &&
              m.type === "mute" &&
              !m.line &&
              !m.offset &&
              !m.length,
          ))
      )
        add("music-bed", 1, 0, "audible bed", "/mood");
      if (h.reaction) {
        const at = reactionSeconds(h.reaction.anchor, t);
        const duration = s.reaction?.duration ?? h.delivery?.hold ?? 0;
        const remaining = t.start + t.dur - at;
        if (remaining < duration - 0.001)
          add(
            "reaction-tail",
            duration,
            remaining,
            "seconds left",
            "/reaction/duration",
            at,
          );
        const effect = h.reaction.audio ?? s.reaction?.audio;
        if (
          h.sound !== "mute" &&
          effect !== "off" &&
          (!episode.score.sfxVolume ||
            !cueReport(episode, timeline).kept.some(
              (c) =>
                c.gain > 0 && c.type === effect && Math.abs(at - c.t) < 1 / 30,
            ))
        )
          add(
            "reaction-effect",
            1,
            0,
            "audible " + effect + " cue",
            "/sfx",
            at,
          );
      }
    }
    if (i === 0 && t.lines.length && !s.hold && s.lead > 2)
      add(
        "opening-delay",
        2,
        s.lead,
        "seconds",
        "/lead",
        t.start,
        t.lines[0]!.start,
      );
    const key = framing(s);
    repeats = !brand(s) && key === last ? repeats + 1 : 1;
    last = brand(s) ? "" : key;
    if (repeats > 2 && canVary(s, i))
      add(
        "episode-framing",
        2,
        repeats,
        "consecutive shots",
        s.world ? "/world/camera" : s.cafe ? "/cafe/camera" : s.direction ? "/direction/shot" : "/format",
      );
    if (i === firstBody) {
      const layout = signature(episode);
      const n =
        context.previous?.filter((p) => signature(p) === layout).length ?? 0;
      if (n >= 2)
        add("season-framing", 1, n, "matching prior episodes", "/format");
    }
    for (const [j, e] of (s.compose?.elements ?? []).entries()) {
      if (e.type !== "skit") continue;
      for (const risk of stickRisks(episode, s, e, t.dur)) {
        add(
          risk.rule,
          risk.threshold,
          risk.observed,
          risk.unit,
          "/compose/elements/" + j + risk.field,
        );
        findings.at(-1)!.suggestion = risk.suggestion;
      }
      for (const [k, c] of e.cast.entries()) {
        const h =
          (100 *
            (c.scale ?? 1) *
            (e.scale ?? 1) *
            framingPlacement(s, e, aspect).k) /
          SERIES_FRAMES[aspect].h;
        if (h < 0.035)
          add(
            "face-size",
            0.035,
            h,
            "fraction of frame height",
            "/compose/elements/" + j + "/cast/" + k,
          );
      }
    }
    for (const line of t.lines) {
      const cps =
        Array.from(line.text).length / Math.max(0.01, line.end - line.start);
      if (cps > 22)
        add(
          "reading-speed",
          22,
          cps,
          "caption characters per second",
          "/lines/" + line.n + "/text",
          line.start,
          line.end,
        );
    }
    if (
      s.format === "compose" &&
      !s.compose?.elements.length &&
      !s.mediaSlot &&
      !s.hold
    )
      add("visual-coverage", 1, 0, "visual elements", "/compose/elements");
    const resolution = context.resolution?.[s.id];
    if (resolution !== undefined && resolution < 0.5)
      add(
        "asset-resolution",
        0.5,
        resolution,
        "source pixels per display pixel",
        "/mediaSlot",
      );
    const previous = episode.scenes[i - 1];
    const before = stageOrder(previous),
      now = stageOrder(s);
    if (
      before &&
      now &&
      previous?.compose?.set?.type === s.compose?.set?.type &&
      before[0] === now[1] &&
      before[1] === now[0]
    )
      add("stage-order", 0, 1, "side swap", "/compose/elements");
    const prior = episode.scenes[i - 1]?.continuity?.after;
    if (
      prior &&
      s.continuity &&
      stateKey(prior) !== stateKey(s.continuity.before)
    )
      add("continuity", 0, 1, "state mismatches", "/continuity/before");
    const gaps = sources.filter((x) => x.scene === s.slug);
    for (const gap of gaps.filter((x) => x.path.includes("/compose/"))) {
      add(
        "source-gap",
        0,
        1,
        "unresolved source reference",
        gap.path.slice(("/scenes/" + i).length),
      );
      findings.at(-1)!.suggestion = gap.message;
    }
    const missing = gaps.filter((x) => !x.path.includes("/compose/")).length;
    if (missing)
      add(
        "source-gap",
        0,
        missing,
        "unresolved source references",
        "/evidence",
      );
  }
  return findings;
}
/** Only the opening silence is safe to shorten without rewriting authored content. */
export function reviewPatch(findings: Finding[]) {
  return findings
    .filter((f) => f.rule === "opening-delay" && f.severity === "warning")
    .map((f) => ({
      op: "replace" as const,
      path: f.path,
      from: f.observed,
      value: f.threshold,
    }));
}
