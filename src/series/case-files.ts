import { z } from "zod";
import type { LessonBoard } from "./worked-math";
const key = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9-]{0,30}$/);
const text = z.string().trim().min(1).max(140);
export const caseSchema = z.strictObject({
  mode: z
    .enum(["fiction", "logic", "evidence"])
    .describe("Fictional mystery, logic puzzle or sourced investigation."),
  question: text.describe("Question shown before revealing the solution."),
  clues: z
    .array(
      z.strictObject({
        id: key.describe("Stable clue ID."),
        text: text
          .optional()
          .describe("Clue text. Withheld text is removed before saving."),
        redacted: z
          .boolean()
          .optional()
          .describe("Withhold the clue text from every published surface."),
        after: z
          .array(key)
          .max(6)
          .optional()
          .describe("Earlier clues required by this clue."),
        claim: key
          .optional()
          .describe("Frozen evidence claim for a factual clue."),
      }),
    )
    .min(2)
    .max(8)
    .describe("Clues in presentation order."),
  solution: z
    .strictObject({
      answer: text.describe(
        "Literal solution withheld until the response hold ends.",
      ),
      because: text.describe("Explanation connecting the clues."),
      clues: z
        .array(key)
        .min(1)
        .max(8)
        .describe("Visible clues supporting the solution."),
    })
    .describe("The linked solution."),
  hold: z
    .number()
    .min(0.3)
    .max(10)
    .describe("Silent response time before the solution in seconds."),
});
type Case = z.infer<typeof caseSchema>;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export function redactCaseSource<T>(raw: T): T {
  if (!record(raw) || !Array.isArray(raw.scenes)) return raw;
  const secrets: string[] = [];
  const scenes = raw.scenes.map((s: unknown) => {
    if (
      !record(s) ||
      !record(s.staging) ||
      !record(s.staging.caseFile) ||
      !Array.isArray(s.staging.caseFile.clues)
    )
      return s;
    const clues = s.staging.caseFile.clues.map((c: unknown) => {
      if (!record(c) || c.redacted !== true || typeof c.text !== "string")
        return c;
      const { text, ...rest } = c;
      if (text.trim()) secrets.push(text.trim().toLowerCase());
      return rest;
    });
    return {
      ...s,
      staging: { ...s.staging, caseFile: { ...s.staging.caseFile, clues } },
    };
  });
  if (!secrets.length) return raw;
  const clean = { ...raw, scenes };
  const check = (v: unknown): boolean =>
    typeof v === "string"
      ? secrets.some((s) => v.toLowerCase().includes(s))
      : Array.isArray(v)
        ? v.some(check)
        : record(v)
          ? Object.entries(v).some(([k, val]) => check(k) || check(val))
          : false;
  if (check(clean))
    throw new Error(
      "Withheld clue text also appears in a public field. Remove the duplicate.",
    );
  return clean as T;
}
export function caseLesson(
  c: Case,
  headline: string,
  narration: string,
  claims: string[],
  strict: boolean,
) {
  const label = {
    fiction: "Fictional mystery",
    logic: "Logic puzzle",
    evidence: "Sourced investigation",
  }[c.mode];
  if (c.mode === "evidence" && !strict)
    throw Error("Attach reviewed frozen evidence in strict mode.");
  const seen = new Set<string>(),
    visible = new Set<string>(),
    steps: LessonBoard["steps"] = [];
  const early = [headline, narration, c.question];
  for (const clue of c.clues) {
    if (seen.has(clue.id) || clue.after?.some((id) => !seen.has(id)))
      throw Error("Duplicate clue or unsatisfied earlier clue: " + clue.id);
    seen.add(clue.id);
    if (!clue.redacted && !clue.text)
      throw Error("Supply text or redact clue " + clue.id + ".");
    if (
      !clue.redacted &&
      c.mode === "evidence" &&
      (!clue.claim || !claims.includes(clue.claim))
    )
      throw Error("Link visible clue " + clue.id + " to a frozen scene claim.");
    if (!clue.redacted) visible.add(clue.id);
    const content = clue.redacted
      ? "Withheld from the public record."
      : clue.text!;
    early.push(content, clue.id);
    steps.push({
      line: steps.length + 1,
      title: "Clue " + (steps.length + 1) + " · " + clue.id,
      text: content,
    });
  }
  if (
    new Set(c.solution.clues).size !== c.solution.clues.length ||
    c.solution.clues.some((id) => !visible.has(id))
  )
    throw Error("Link the solution only to distinct visible clues.");
  if (
    early.some((s) => s.toLowerCase().includes(c.solution.answer.toLowerCase()))
  )
    throw Error(
      "The solution appears before the reveal. Revise the clue, question or narration.",
    );
  steps.push({ line: steps.length + 1, title: "Your turn", text: c.question });
  const holdLine = steps.length,
    answerLine = holdLine + 1;
  steps.push({
    line: answerLine,
    title: "Solution · " + c.solution.clues.join(", "),
    text: c.solution.answer,
    detail: c.solution.because,
  });
  const lesson: LessonBoard = {
    question: label + " · " + headline,
    steps,
    answerLine,
  };
  return {
    lesson,
    holdLine,
    lines: steps.map((s) => ({
      text: s.title + ". " + s.text + (s.detail ? " " + s.detail : ""),
    })),
  };
}
