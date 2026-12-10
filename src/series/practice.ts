import { z } from "zod";
import { KOKORO_VOICE_IDS } from "@/providers/voice/kokoro";
import { seriesVoiceSpeaks } from "./language";
import fonts from "./practice-fonts.json";
import type { LessonBoard } from "./worked-math";
const words = z.string().trim().min(1).max(140);
const language = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/)
  .describe("Language code of the supplied practice material.");
const fields = {
  language,
  analogy: words.describe("An analogy for the opening."),
  example: words.describe("A supplied example before the recall prompt."),
  prompt: words.describe("Question shown during the response hold."),
  explanation: words.describe("Feedback after the reveal."),
  repetitions: z
    .number()
    .int()
    .min(1)
    .max(4)
    .optional()
    .describe("Number of answer repetitions."),
  hold: z
    .number()
    .min(0.3)
    .max(10)
    .optional()
    .describe("Response time after the recall prompt."),
  pronunciation: words
    .optional()
    .describe(
      "Spoken reading of the answer; captions preserve its supplied spelling.",
    ),
};
export const practiceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...fields,
    kind: z.literal("vocabulary").describe("Recall a translated word."),
    word: words.describe("Word to study."),
    translation: words.describe("Creator-supplied translation."),
  }),
  z.strictObject({
    ...fields,
    kind: z
      .literal("conversation")
      .describe("Two speakers rehearse a short exchange."),
    turns: z
      .array(
        z.strictObject({
          speaker: z
            .string()
            .regex(/^[a-z][a-z0-9-]{0,23}$/)
            .describe("Existing cast speaker."),
          text: words.describe("Supplied words for this turn."),
          say: words
            .optional()
            .describe("Optional local reading of this line."),
        }),
      )
      .min(2)
      .max(6)
      .describe("Two-speaker conversation in order."),
    reply: words.describe("Expected reply to the final prompt."),
  }),
  z.strictObject({
    ...fields,
    kind: z
      .literal("quiz")
      .describe("Recall a concept and hear the explanation."),
    answer: words.describe("Supplied answer."),
  }),
]);
type Practice = z.infer<typeof practiceSchema>;
const ranges = Object.values(fonts).flatMap((f) =>
  f.ranges.split(" ").map((r) => {
    const [a, b] = r.split("-");
    return [parseInt(a!, 16), parseInt(b ?? a!, 16)] as const;
  }),
);
export function practiceGlyphs(text: string) {
  return [
    ...new Set(
      [...text].filter((c) => {
        const n = c.codePointAt(0)!;
        return !/[\n\t]/.test(c) && !ranges.some(([a, b]) => a <= n && n <= b);
      }),
    ),
  ];
}
export function practiceVoice(
  language: string,
  selected: string,
  fallback?: string,
) {
  const local = (s: string) =>
    seriesVoiceSpeaks(s) && KOKORO_VOICE_IDS.includes(s);
  if (/^en(?:-|$)/i.test(language) && local(selected)) return selected;
  if (fallback && local(fallback)) return fallback;
  throw new Error(
    "Choose an installed English Kokoro voice as pack.practiceFallback and supply a pronunciation for non-English answers. Selected " +
      selected +
      " for " +
      language +
      ".",
  );
}
export function practiceLesson(p: Practice, speaker?: string) {
  if (
    p.kind === "conversation" &&
    new Set(p.turns.map((t) => t.speaker)).size !== 2
  )
    throw new Error("The conversation needs two distinct cast speakers.");
  if (!/^en(?:-|$)/i.test(p.language) && !p.pronunciation)
    throw new Error("Supply pronunciation for the local fallback reading.");
  const steps: LessonBoard["steps"] = [],
    lines: Array<{ text: string; who?: string; say?: string }> = [];
  const add = (title: string, text: string, who = speaker, say?: string) => {
    lines.push({ text, who, say });
    steps.push({ title, text, line: lines.length });
  };
  add("Analogy", p.analogy);
  add("Example", p.example);
  if (p.kind === "conversation")
    for (const t of p.turns) add("Conversation", t.text, t.speaker, t.say);
  add("Recall", p.prompt);
  const holdLine = lines.length;
  const answer =
    p.kind === "vocabulary"
      ? p.translation
      : p.kind === "conversation"
        ? p.reply
        : p.answer;
  for (let i = 0; i < (p.repetitions ?? 1); i++)
    add(
      i ? "Repeat" : "Answer",
      answer,
      p.kind === "conversation" ? p.turns.at(-1)!.speaker : speaker,
      p.pronunciation,
    );
  add("Explanation", p.explanation);
  const question =
    p.kind === "vocabulary"
      ? p.word
      : p.kind === "conversation"
        ? "Practice the exchange"
        : "Knowledge check";
  const missing = practiceGlyphs(
    [question, ...lines.map((l) => l.text)].join(" "),
  );
  if (missing.length)
    throw new Error(
      "Bundled lesson fonts lack " +
        missing
          .map((c) => "U+" + c.codePointAt(0)!.toString(16).toUpperCase())
          .join(", ") +
        ". Supply a supported spelling.",
    );
  return {
    lesson: {
      question,
      steps,
      practiceLanguage: p.language,
      answerLine: holdLine + 1,
    },
    lines,
    holdLine,
  };
}
