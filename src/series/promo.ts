import { z } from "zod";
import { promoClip, promoBox } from "./promo-media";
import { composeSchema } from "./compose/schema";
import type { SeriesEpisode } from "./schema";

const key = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
const level = z.number().min(0).max(1);
const percent = z.number().min(0).max(100);
export const promoSchema = z.strictObject({
  clips: z
    .array(promoClip)
    .max(7)
    .optional()
    .describe(
      "Pinned local footage, at most one file per opening or demo scene.",
    ),
  version: z.literal(1).describe("Promo format version."),
  opening: key.describe("Stable key of the first scene."),
  character: key.describe("Onstage character performing the opening reaction."),
  ending: key.describe("Key of the last scene with the call to action."),
  credit: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .describe("Author and source of the demo."),
  illustrative: z
    .boolean()
    .describe("True for simulated products and results."),
  sound: z
    .enum(["narrated", "silent"])
    .describe("Use dialogue or display the supplied words silently."),
  music: level.describe("Local music level."),
  effects: level.describe("Local effect level."),
  demo: z
    .array(
      z.strictObject({
        scene: key.describe("Matching body scene key, in order."),
        control: z
          .enum(["progress", "dial", "task"])
          .optional()
          .describe("Generated product control, with progress as the default."),
        seconds: z
          .number()
          .min(1)
          .max(12)
          .describe("Minimum hold, in seconds."),
        label: z
          .string()
          .trim()
          .min(1)
          .max(32)
          .describe("Short label for the product state."),
        from: percent.describe("Initial position of the demo control."),
        value: percent.describe("Final position of the demo control."),
      }),
    )
    .min(1)
    .max(6)
    .describe(
      "One to six local transitions. Each entry refers to one flat scene.",
    ),
});
export type Promo = z.infer<typeof promoSchema>;
export function stagePromo(
  ep: SeriesEpisode,
  p: Promo,
  fail: (path: string, message: string) => never,
) {
  const silent = p.sound === "silent",
    first = ep.scenes[0]!;
  if (ep.scenes.length !== p.demo.length + 2)
    fail(
      "/pack/promo/demo",
      "Provide one demo entry per scene between the opening and ending.",
    );
  if (first.slug !== p.opening || first.reaction?.actor !== p.character)
    fail(
      "/pack/promo/character",
      "Match the first scene key and the actor of its reaction.",
    );
  if (ep.scenes.at(-1)?.slug !== p.ending)
    fail("/pack/promo/ending", "Reference the final scene key.");
  if (
    silent &&
    (p.music || p.effects || typeof first.reaction?.anchor !== "number")
  )
    fail(
      "/pack/promo/sound",
      "Use zero levels and a scene-time reaction for a silent promo.",
    );
  ep.score.musicVolume = p.music;
  ep.score.sfxVolume = p.effects;
  ep.promo = p;
  const used = new Set<string>();
  for (const [i, c] of (p.clips ?? []).entries()) {
    const at = "/pack/promo/clips/" + i;
    if (
      used.has(c.scene) ||
      !(c.scene === p.opening || p.demo.some((d) => d.scene === c.scene))
    )
      fail(at + "/scene", "Use one clip per opening or demo scene.");
    used.add(c.scene);
    if (
      c.duration === 0
        ? c.start !== 0 || c.end !== 0
        : c.end - c.start < 0.1 || c.end > c.duration
    )
      fail(
        at + "/end",
        "Choose an in-bounds trim of at least 0.1 seconds or two zeroes for an image.",
      );
    if (c.volume && (!c.audio || silent))
      fail(
        at + "/volume",
        "Mute the clip or use a narrated promo with a source track.",
      );
  }
  for (const [i, s] of ep.scenes.entries()) {
    const step = p.demo[i - 1],
      copy = s.lines[0]?.text ?? s.opening?.lines[0]?.text;
    const clip = p.clips?.find((c) => c.scene === s.slug && !c.fallback);
    const media = clip
      ? {
          type: "media",
          layer: "screen",
          src: clip.file,
          start: clip.start,
          trimEnd: clip.end,
          fit: clip.fit,
          focus: clip.focus,
          move: "none",
          ...promoBox(i === 0),
        }
      : undefined;
    if (!copy || copy.length > 60 || (s.lines.length > 1 && (i > 0 || silent)))
      fail(
        "/scenes/" + i + "/narration",
        "Use a single line of up to 60 characters for this beat.",
      );
    if (step && step.scene !== s.slug)
      fail(
        "/pack/promo/demo/" + (i - 1) + "/scene",
        "Use the key " + s.slug + " here.",
      );
    if (silent) {
      s.direction = undefined;
      s.lines = [];
      s.dialogueHolds = [];
      s.sfx = [];
      s.hold = step?.seconds ?? 3;
      if (!ep.episode.noCaps.includes(s.id)) ep.episode.noCaps.push(s.id);
    }
    if (!step && i === 0) {
      if (media)
        s.compose!.elements.push(
          composeSchema.parse({ elements: [media] }).elements[0]!,
        );
      if (silent && !s.opening) {
        const skit = s.compose?.elements.find((e) => e.type === "skit");
        if (skit) skit.do = skit.do?.filter((a) => typeof a.at === "number");
        s.compose!.elements.push(
          composeSchema.parse({
            elements: [
              {
                type: "title",
                text: copy,
                layer: "screen",
                x: 960,
                y: 145,
                align: "center",
                anchor: "center",
                size: 108,
                w: 1560,
              },
            ],
          }).elements[0]!,
        );
      }
      continue;
    }
    s.direction = undefined;
    s.dialogueHolds = [];
    s.hold = step?.seconds ?? 3;
    const screen = { layer: "screen", anchor: "center", x: 960 };
    s.compose = composeSchema.parse({
      set: { type: step ? "night" : "mesh" },
      steadyCamera: true,
      elements: [
        {
          ...screen,
          type: "title",
          text: copy,
          kicker: media ? undefined : (step?.label ?? ep.episode.mark),
          align: "center",
          size: media
            ? Math.max(54, Math.min(110, 2100 / copy.length))
            : copy.length > 34
              ? 86
              : 142,
          w: 1550,
          y: media ? 44 : step ? 185 : 425,
        },
        ...(media
          ? [media]
          : step?.control === "dial"
            ? [
                {
                  ...screen,
                  type: "gauge",
                  y: 390,
                  r: 270,
                  start: step.from,
                  value: step.value,
                  until: step.seconds * 0.65,
                  showValue: false,
                },
              ]
            : step?.control === "task"
              ? [
                  {
                    ...screen,
                    type: "toggle",
                    style: "card",
                    label: step.label,
                    y: 500,
                    w: 520,
                    moves: [{ at: 0, scale: 2.3, dur: 0.25 }],
                    on: step.from >= 50,
                    flips: step.from >= 50 !== step.value >= 50 ? [0.75] : [],
                    color: "#48E6AC",
                  },
                ]
              : step
                ? [
                    {
                      ...screen,
                      type: "progress",
                      y: 600,
                      w: 1280,
                      h: 98,
                      max: 100,
                      from: step.from,
                      value: step.value,
                      show: "none",
                      until: step.seconds * 0.7,
                    },
                  ]
                : []),
        ...(p.illustrative
          ? [
              {
                ...screen,
                type: "title",
                text: "Illustrative demo",
                align: "center",
                w: 1400,
                y: step?.control === "dial" ? 870 : 780,
                size: 60,
                color: "#B7CCE8",
              },
            ]
          : []),
      ],
    });
  }
}
