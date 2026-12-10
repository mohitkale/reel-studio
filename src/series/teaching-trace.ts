import { z } from "zod";
import type { LessonBoard } from "./worked-math";
const common = {
  style: z
    .enum(["board", "character"])
    .optional()
    .describe("Choose a board or a local character presenter."),
  hold: z
    .number()
    .min(0.3)
    .max(10)
    .optional()
    .describe("Response time before the first event."),
};
const key = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_-]{0,15}$/)
  .describe("Short unique node or named variable.");
const number = z.number().int().min(-100000).max(100000);
export const teachingTraceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...common,
    kind: z.literal("binary").describe("Binary search over an ordered list."),
    values: z
      .array(number)
      .max(16)
      .describe("Sorted integers, including an empty list."),
    target: number.describe("Value to locate."),
  }),
  z.strictObject({
    ...common,
    kind: z
      .literal("memory")
      .describe(
        "Supplied variable assignments synchronized to an inert listing.",
      ),
    code: z
      .array(z.string().min(1).max(80))
      .min(1)
      .max(24)
      .describe("Source lines for display only."),
    events: z
      .array(
        z.strictObject({
          line: z
            .number()
            .int()
            .min(1)
            .max(24)
            .describe("One-based source line."),
          variable: key,
          value: z
            .union([number, z.string().max(24), z.boolean()])
            .describe("Value after the supplied assignment."),
        }),
      )
      .min(1)
      .max(20)
      .describe("Recorded assignment events in playback order."),
  }),
  z.strictObject({
    ...common,
    kind: z
      .literal("cache")
      .describe("Simulate requests to a bounded least-recently-used cache."),
    nodes: z
      .tuple([key, key, key])
      .describe("Unique client, cache and origin node IDs in order."),
    capacity: z
      .number()
      .int()
      .min(1)
      .max(6)
      .describe("Maximum number of cached keys."),
    requests: z.array(key).min(1).max(20).describe("Requested keys in order."),
  }),
]);
export function teachingTrace(
  input: z.infer<typeof teachingTraceSchema>,
): LessonBoard {
  const steps: LessonBoard["steps"] = [];
  let question: string;
  const add = (title: string, text: string, detail: string) =>
    steps.push({ line: steps.length + 1, title, text, detail });
  if (input.kind === "binary") {
    const { values, target } = input;
    if (values.some((v, i) => i > 0 && v < values[i - 1]!))
      throw new Error("Binary search needs ascending values.");
    question = "Where is " + target + " in [" + values.join(", ") + "]?";
    let low = 0,
      high = values.length - 1;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2),
        v = values[mid]!;
      add(
        "Probe index " + mid,
        "low " + low + " · mid " + mid + " · high " + high,
        "values[" + mid + "] = " + v,
      );
      if (v === target) {
        add("Found", "Return index " + mid, "values[" + mid + "] = " + target);
        return { question, steps };
      }
      if (v < target) low = mid + 1;
      else high = mid - 1;
    }
    add("Absent", "No matching index.", "low " + low + " > high " + high);
  } else if (input.kind === "memory") {
    question = "How do the stored values change?";
    const state = new Map<string, string>();
    for (const e of input.events) {
      const code = input.code[e.line - 1];
      if (!code)
        throw new Error("An event names a missing source line " + e.line + ".");
      state.set(e.variable, String(e.value));
      const values = Array.from(state, ([k, v]) => k + " = " + v).join(" · ");
      if (values.length > 200)
        throw new Error(
          "Use fewer or shorter visible variables in this trace.",
        );
      add("Line " + e.line, values, e.line + " │ " + code);
    }
  } else {
    const [client, cache, origin] = input.nodes;
    if (new Set(input.nodes).size !== 3)
      throw new Error("Every cache network node needs a unique ID.");
    question = "Which requests reach the origin?";
    const keys: string[] = [];
    for (const k of input.requests) {
      const i = keys.indexOf(k),
        hit = i >= 0;
      if (hit) keys.splice(i, 1);
      keys.push(k);
      if (keys.length > input.capacity) keys.shift();
      add(
        (hit ? "Hit" : "Miss") + " · " + k,
        "Cache (oldest first): " + keys.join(", "),
        [client, cache, ...(hit ? [] : [origin])].join(" → "),
      );
    }
  }
  return { question, steps };
}
