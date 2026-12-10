import { z } from "zod";
import type { VideoStoryboard } from "@/storyboard/schema";
import type { SeriesFormat } from "./catalog";

export const essayBeatSchema = z.enum([
  "hook",
  "evidence",
  "mechanism",
  "counterpoint",
  "aside",
  "payoff",
]);
export const essayPack: SeriesFormat = {
  id: "question-led-essay",
  name: "Question-led essay",
  description:
    "Follow a question through a source, a mechanism and a counterpoint to a concise takeaway.",
  family: "explainer",
  aspects: ["9:16", "1:1", "16:9"],
  minutes: 2,
  fields: [],
  prompt: "series-recipes",
  uses: [
    "editorial evidence",
    "source cards",
    "chart annotation",
    "split comparison",
  ],
  optionalAssets: ["image", "table"],
  examples: ["essay-courtyard", "essay-cache", "essay-kettle"].map((id) => ({
    id,
    thumb: { scene: "s02", at: 1.6 },
  })),
  compiler: {
    version: 1,
    kind: "facts",
    sample: "essay-courtyard",
    look: { set: "blueprint" },
  },
};
export function essaySelection(board: VideoStoryboard) {
  const cut = board.pack?.essayCut ?? "short",
    chapters = board.chapters ?? [];
  const beats = board.scenes.map((s) => s.staging?.essayBeat);
  let last = -1;
  for (const beat of [
    "hook",
    "evidence",
    "mechanism",
    "counterpoint",
    "payoff",
  ] as const) {
    const next = beats.indexOf(beat, last + 1);
    if (next < 0)
      throw new Error(
        "Include hook, evidence, mechanism, counterpoint and payoff in order. Missing " +
          beat +
          ".",
      );
    last = next;
  }
  if (beats.some((b) => !b) || beats[0] !== "hook" || beats.at(-1) !== "payoff")
    throw new Error(
      "Give every scene an essay beat, opening with the question and closing with its payoff.",
    );
  if (
    !board.pack?.evidence ||
    !board.scenes.some(
      (s) =>
        s.staging?.essayBeat === "evidence" &&
        s.staging.evidence?.claims?.length,
    )
  )
    throw new Error("Attach frozen claim IDs to an evidence beat.");
  if (
    cut === "chaptered" &&
    (!chapters.length || chapters[0]?.startScene !== 0)
  )
    throw new Error("Begin the chaptered cut with a chapter at scene 0.");
  if (
    chapters.some(
      (c, i) =>
        c.startScene >= beats.length ||
        (i > 0 && c.startScene <= chapters[i - 1]!.startScene),
    )
  )
    throw new Error(
      "Use increasing chapter starts that correspond to existing scenes.",
    );
  const omitted = new Map<number, string>();
  board.scenes.forEach((s, i) => {
    if (
      cut === "short" &&
      s.staging?.essayBeat === "aside" &&
      !s.staging.locked &&
      s.staging.evidence?.kind === "illustration" &&
      !s.staging.evidence.claims.length &&
      !s.stat &&
      !s.chart &&
      !s.quote
    )
      omitted.set(
        i,
        "Omitted optional illustration " +
          (s.staging.key ?? s.headline) +
          " from the short cut.",
      );
  });
  return {
    omitted,
    chapterAt: new Map(
      cut === "chaptered"
        ? chapters.map((c) => [c.startScene, c.title] as const)
        : [],
    ),
  };
}
