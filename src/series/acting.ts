import { z } from "zod";
import { STICK_POSES, type ComposeSpec } from "./compose/schema";

export const actingSchema = z.strictObject({
  beat: z
    .enum(["anticipation", "pause", "payoff"])
    .optional()
    .describe("Comic or dramatic purpose of this scene."),
  pose: z
    .enum(STICK_POSES)
    .optional()
    .describe("Override the active speaker's gesture."),
  hold: z
    .number()
    .min(0)
    .max(8)
    .optional()
    .describe("Seconds of silence after the first line."),
});

type Skit = Extract<ComposeSpec["elements"][number], { type: "skit" }>;
type Line = { who?: string; text: string };
export function directDialogue(
  lines: Line[],
  acting: z.infer<typeof actingSchema>,
  cast: string[],
  lastScene: boolean,
) {
  const speakers = [...new Set(lines.map((l) => l.who!))];
  const actors = speakers.length === 1 && cast.length === 2 ? cast : speakers;
  const beat =
    acting.beat ??
    (lastScene
      ? "payoff"
      : /[?？]$/.test(lines[0]!.text.trim())
        ? "anticipation"
        : "pause");
  const cues: NonNullable<Skit["do"]> = [];
  for (const [i, line] of lines.entries()) {
    const listening = actors.find((id) => id !== line.who);
    for (const actor of actors) {
      const speaking = actor === line.who;
      const question = /[?？]$/.test(line.text.trim());
      cues.push({
        who: actor,
        at: { line: i },
        look: speaking ? (listening ?? "viewer") : line.who,
        pose: speaking
          ? (acting.pose ??
            (question ? "shrug" : beat === "payoff" ? "point" : "wave"))
          : "stand",
        expression: speaking ? (question ? "confused" : "happy") : "neutral",
      });
    }
  }
  const last = lines.length - 1,
    speaker = lines[last]!.who!;
  const reactor = actors.find((id) => id !== speaker) ?? speaker;
  cues.push({
    who: reactor,
    at: { line: last, at: "end" },
    look: reactor === speaker ? "viewer" : speaker,
    pose: beat === "payoff" ? "celebrate" : "think",
    expression: beat === "payoff" ? "excited" : "confused",
  });
  const skit: Skit = {
    type: "skit",
    cast: actors.map((id, i) => ({
      id,
      at: Math.round(600 + (720 * (i + 0.5)) / actors.length),
      look: "auto",
    })),
    do: cues,
  };
  return {
    skit,
    hold:
      acting.hold ??
      (beat === "pause" ? 0.65 : beat === "anticipation" ? 0.32 : 0.2),
    cameraBeat:
      beat === "payoff"
        ? ("reveal" as const)
        : beat === "anticipation"
          ? ("hook" as const)
          : ("reaction" as const),
  };
}
