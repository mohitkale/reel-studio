import { z } from "zod";
import type { ReelBeat, ReelScene } from "./types";
import { sceneFlowSchema } from "./motion-flow";

export const storyIllustrations = [
  "rail-ticket", "savings", "coins", "clock", "window-seats", "train",
] as const;

/** A small, serializable shot list. Timings are local seconds, never wall time. */
export const directorShotSchema = z.object({
  beat: z.enum(["opening", "setup", "question", "turn", "proof", "reveal", "close"]),
  illustration: z.enum(storyIllustrations).optional(),
  musicBed: z.boolean().optional(),
  layout: z.enum(["open", "panel", "band", "hero"]),
  arrange: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  camera: z.enum(["hold", "push", "release", "pan"]),
  angle: z.enum(["wide", "speaker", "left", "right"]).optional(),
  flow: sceneFlowSchema,
  cut: z.enum(["original", "cut", "dissolve", "wipe", "zoom"]),
  blend: z.number().min(0).max(0.45),
  land: z.number().min(0).max(12),
  sound: z.enum(["soft-hit", "swipe", "pop"]).optional(),
  repeated: z.boolean(),
  keep: z.boolean(),
  reason: z.string().max(360),
});
export type DirectorShot = z.infer<typeof directorShotSchema>;
export interface DirectorRow {
  id: string;
  label: string;
  shot?: DirectorShot;
  framing?: string;
}
export interface DirectorInput {
  type: string;
  text: string;
  speech?: string;
  role?: string;
  seconds: number;
  dense?: boolean;
  media?: boolean;
  protect?: boolean;
  ownSound?: boolean;
  subject?: string;
}

const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (s: string) => new Set(normalize(s).split(" ").filter((w) =>
  w.length > 3 && !/^(this|that|they|what|when|with|your|from|have|will|then|there|their|just|into|about)$/.test(w)));

function intent(scene: DirectorInput, index: number, total: number, previous?: DirectorShot): DirectorShot["beat"] {
  const role = scene.role;
  const text = scene.text + " " + (scene.speech ?? "");
  if (role === "cta" || /^(?:try|save|follow|subscribe|share|download)\b/i.test(scene.text)) return "close";
  if (role === "payoff" || role === "emphasis" ||
      /\b(?:finally|the result|it worked|turns out|the answer|in fact|the reveal|instead of|voilà)\b/i.test(text)) return "reveal";
  if (/[?？¿]/.test(text)) return "question";
  if (role === "comparison" || /\b(?:but|however|until|except|instead|suddenly|versus|unexpectedly|yet|aunque|pero)\b/i.test(text)) return "turn";
  if (scene.dense || role === "metric" || /\d[\d,.]*\s*(?:%|×|x\b)|[$€£₹]\d/.test(text)) return "proof";
  if (!index || role === "hook") return "opening";
  if (previous?.beat === "question" || (previous?.beat === "turn" && index === total - 1)) return "reveal";
  if (index === total - 1 || role === "takeaway") return "close";
  return "setup";
}

const motivation: Record<DirectorShot["beat"], string> = {
  opening: "Establish the subject.", setup: "Give the explanation room.",
  question: "Build anticipation before the answer.", turn: "Change framing at the contrast.",
  proof: "Keep the evidence readable.", reveal: "Land the result and let it settle.",
  close: "Leave a stable final frame.",
};

/** Plan across the full edit, including neighbours outside a render section.
 * Repeated subject, repeated wording and repeated framing are distinct signals. */
export function planVisualDirection(input: DirectorInput[]): DirectorShot[] {
  const shots: DirectorShot[] = [];
  const seen = new Set<string>();
  const lastLayout = new Map<string, DirectorShot["arrange"]>();
  let clock = 0, lastAccent = -Infinity, lastSound = -Infinity;
  for (const [i, scene] of input.entries()) {
    const prev = shots[i - 1], before = input[i - 1], next = input[i + 1];
    const beat = intent(scene, i, input.length, prev);
    const copy = normalize(scene.text);
    const echo = copy.length > 0 && seen.has(copy);
    const repeated = echo || !!before && before.type === scene.type;
    const subject = words(scene.text);
    const related = !!before && (!!scene.subject && before.subject === scene.subject ||
      [...words(before.text)].some(w => subject.has(w)));
    const dense = scene.dense || scene.text.length > 116 || scene.text.split(/\s+/).length > 19;
    const seconds = scene.seconds;
    const keep = !!scene.protect;
    const short = seconds < 1.05;
    const peak = beat === "turn" || beat === "reveal" || beat === "opening";
    const rest = dense || short || beat === "proof" || beat === "close" || keep;
    const afterPeak = clock - lastAccent < 2.4 || prev?.cut === "zoom" || prev?.cut === "wipe";
    const accent = !rest && peak && !afterPeak && seconds >= 1.45;
    const flow = accent || short ? "punchy" : "smooth";
    const room = Math.min(seconds, before?.seconds ?? 0);
    const cut: DirectorShot["cut"] = keep || prev?.keep ? "original" :
      room < 0.85 ? "cut" :
      accent && room >= 1.45 ? (beat === "turn" ? "wipe" : "zoom") :
      related || beat === "close" || beat === "setup" && !repeated ? "dissolve" : "cut";
    const blend = cut === "cut" || cut === "original" ? 0 :
      +Math.min(room * 0.2, cut === "wipe" ? 0.38 : cut === "zoom" ? 0.28 : 0.32).toFixed(3);
    let camera: DirectorShot["camera"] = "hold";
    if (!rest && cut !== "zoom" && cut !== "wipe") {
      if (beat === "question" || (next && intent(next, i + 1, input.length) === "reveal")) camera = "push";
      else if (prev?.camera === "push" && related) camera = "release";
      else if (scene.media && seconds >= 2.4) camera = "pan";
      else if (beat === "opening" || beat === "reveal" || repeated) camera = "push";
      if (camera === prev?.camera && camera !== "hold") camera = "hold";
    }
    let layout: DirectorShot["layout"] = dense ? "panel" : beat === "reveal" ? "band" :
      (beat === "opening" || beat === "question") && scene.text.length <= 58 ? "hero" :
      beat === "turn" ? "panel" : "open";
    if (repeated && layout === prev?.layout && !dense) layout = layout === "open" ? "panel" : "open";
    const prior = lastLayout.get(scene.type);
    const arrange = prior === 1 ? 2 : prior === 2 ? 3 : 1;
    const land = +(blend || Math.min(0.42, seconds * 0.26)).toFixed(3);
    const sound = !keep && !scene.ownSound && !dense && !short && !prev?.keep &&
      clock + land - lastSound >= 2.5 &&
      (accent || beat === "proof" && !afterPeak)
      ? cut === "wipe" ? "swipe" : beat === "proof" ? "pop" : "soft-hit" : undefined;
    const reason = keep ? "Keep the existing direction." :
      [motivation[beat], short ? "Short insert, hold still." : dense ? "Hold for reading." : "",
       echo ? "Repeated headline. Check the wording." : repeated ? "Vary the repeated framing." : "",
       related && cut === "dissolve" ? "Carry the subject across the cut." : ""].filter(Boolean).join(" ");
    shots.push({ beat, layout, arrange, camera, flow, cut, blend, land,
      ...(sound ? { sound } : {}), repeated, keep, reason });
    if (sound) lastSound = clock + land;
    if (accent) lastAccent = clock;
    if (!keep) lastLayout.set(scene.type, arrange);
    if (copy) seen.add(copy);
    clock += seconds;
  }
  return shots;
}

export type DirectorScene = Pick<ReelScene, "id" | "text" | "direction" | "role" | "locks" |
  "motion" | "chart" | "items" | "background"> & { templateId?: string; spokenText?: string | null };

export function directReel(scenes: readonly DirectorScene[], timeline: readonly ReelBeat[], fps: number) {
  const byId = new Map(scenes.map(s => [s.id, s]));
  return planVisualDirection(timeline.map((beat, i) => {
    const scene = byId.get(beat.sceneId);
    const role = scene?.role ?? scene?.direction?.role;
    return {
      type: scene?.templateId ?? "unknown", role, text: scene?.text ?? "",
      speech: scene?.spokenText ?? undefined, media: !!scene?.background,
      seconds: Math.max(1, Math.min(beat.durationFrames,
        (timeline[i + 1]?.startFrame ?? Infinity) - beat.startFrame)) / fps,
      dense: !!scene?.chart || (scene?.items?.length ?? 0) > 3 ||
        ["chart", "code", "terminal", "diagram", "screenshot-demo", "diff"].includes(role ?? ""),
      protect: !scene || !!scene.locks?.scene || !!scene.motion || !!scene.direction?.motion ||
        !!scene.direction?.graphic || scene.direction?.composition === "layered-title",
    };
  }));
}
