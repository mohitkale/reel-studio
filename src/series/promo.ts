import { z } from "zod";
import { composeSchema } from "./compose/schema";
import type { SeriesEpisode } from "./schema";

const key = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
const level = z.number().min(0).max(1);
const percent = z.number().min(0).max(100);
export const promoSchema = z.strictObject({
  version: z.literal(1).describe("Promo recipe version."),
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
  for (const [i, s] of ep.scenes.entries()) {
    const step = p.demo[i - 1],
      copy = s.lines[0]?.text ?? s.opening?.lines[0]?.text;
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
      s.lines = [];
      s.dialogueHolds = [];
      s.sfx = [];
      s.hold = step?.seconds ?? 3;
      if (!ep.episode.noCaps.includes(s.id)) ep.episode.noCaps.push(s.id);
    }
    if (!step && i === 0) {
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
          kicker: step?.label ?? ep.episode.mark,
          align: "center",
          size: copy.length > 34 ? 82 : 112,
          w: 1550,
          y: step ? 320 : 455,
        },
        ...(step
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
                y: 755,
                size: 46,
                color: "#B7CCE8",
              },
            ]
          : []),
      ],
    });
  }
}
