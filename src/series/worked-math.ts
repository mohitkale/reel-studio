import { z } from "zod";
const number = z.number().min(-10000).max(10000);
const unit = z
  .string()
  .trim()
  .min(1)
  .max(16)
  .describe("Unit displayed with the result.");
const common = {
  hold: z
    .number()
    .min(0.3)
    .max(10)
    .optional()
    .describe("Response time after the question in seconds."),
  note: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe("Optional creator-supplied step shown as unchecked."),
};
export const mathInputSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...common,
    kind: z.literal("linear").describe("Solve a linear equation."),
    a: number.int().describe("Nonzero coefficient of x."),
    b: number.int().describe("Term added to the left side."),
    rhs: number.int().describe("Value on the right side."),
    answer: number.describe("Expected value of x."),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("area").describe("Add the areas of adjacent rectangles."),
    widths: z
      .array(number.positive())
      .min(2)
      .max(4)
      .describe("Widths of the adjacent rectangles."),
    height: number.positive().describe("Shared height."),
    unit,
    answer: z
      .number()
      .positive()
      .max(1e8)
      .describe("Expected total area in square units."),
  }),
  z.strictObject({
    ...common,
    kind: z
      .literal("plot")
      .describe("Plot ordered samples from a safe expression in x."),
    expression: z
      .string()
      .min(1)
      .max(120)
      .describe("Numbers, x, parentheses and basic arithmetic."),
    x: z.array(number).min(2).max(8).describe("Increasing sample positions."),
    y: z
      .array(z.number().min(-1e6).max(1e6))
      .min(2)
      .max(8)
      .describe("Expected result at each position."),
    xLabel: z.string().min(1).max(20).describe("Horizontal axis and unit."),
    yLabel: z.string().min(1).max(20).describe("Vertical axis and unit."),
  }),
]);
export const lessonBoardSchema = z.object({
  practiceLanguage: z.string().max(16).optional(),
  answerLine: z.number().int().min(1).max(39).optional(),
  question: z.string().min(1).max(180),
  steps: z
    .array(
      z.object({
        title: z.string().min(1).max(100),
        text: z.string().min(1).max(230),
        line: z.number().int().min(1).max(39),
        detail: z.string().max(220).optional(),
        unchecked: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(32),
  plot: z
    .object({
      x: z.array(number).min(2).max(8),
      y: z.array(z.number().min(-1e6).max(1e6)).min(2).max(8),
      xLabel: z.string().max(20),
      yLabel: z.string().max(20),
    })
    .optional(),
  area: z
    .object({
      widths: z.array(number.positive()).min(2).max(4),
      height: number.positive(),
      unit,
    })
    .optional(),
});
export type LessonBoard = z.infer<typeof lessonBoardSchema>;
function bad(message: string): never {
  throw new Error(message);
}
function checked(v: number) {
  if (!Number.isFinite(v) || Math.abs(v) > 1e6)
    bad("Expression is outside the finite domain ±1000000.");
  return v;
}
/** Recursive descent over a closed arithmetic grammar. Never evaluates JavaScript. */
export function mathValue(source: string, x: number): number {
  const input = source.replace(/\s/g, "");
  const tokens = source.match(/(?:\d+(?:\.\d+)?|x|[()+*/^\-])/g) ?? [];
  if (!tokens.length || tokens.length > 64 || tokens.join("") !== input)
    bad("Use numbers, x, parentheses and + - * / ^ only.");
  let i = 0;
  function atom(): number {
    const t = tokens[i++];
    if (t === "(") {
      const n = sum();
      if (tokens[i++] !== ")") bad("Close the parenthesis.");
      return n;
    }
    if (t === "x") return checked(x);
    if (t && /^\d/.test(t)) return checked(Number(t));
    return bad("Expected a number, x or parenthesis.");
  }
  function power() {
    const n = atom();
    if (tokens[i] !== "^") return n;
    i++;
    const exponent = unary();
    if (
      !Number.isInteger(exponent) ||
      Math.abs(exponent) > 8 ||
      (!n && exponent <= 0)
    )
      bad("Use an integer exponent within ±8 and a defined base.");
    return checked(n ** exponent);
  }
  function unary(): number {
    if (tokens[i] === "-" || tokens[i] === "+") {
      const sign = tokens[i++];
      return (sign === "-" ? -1 : 1) * unary();
    }
    return power();
  }
  function product() {
    let n = unary();
    while (tokens[i] === "*" || tokens[i] === "/") {
      const op = tokens[i++],
        r = unary();
      n = checked(op === "*" ? n * r : n / r);
    }
    return n;
  }
  function sum() {
    let n = product();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++],
        r = product();
      n = checked(op === "+" ? n + r : n - r);
    }
    return n;
  }
  const v = sum();
  if (i !== tokens.length) bad("Expected an arithmetic operator.");
  return v;
}
const fmt = (n: number) => String(+n.toPrecision(8));
function equal(expected: number, actual: number) {
  if (Math.abs(expected - actual) > 1e-8 * Math.max(1, Math.abs(actual)))
    bad("Inconsistent answer. Calculated " + fmt(actual) + ".");
}
function fraction(n: number, d: number) {
  let a = Math.abs(n),
    b = Math.abs(d);
  while (b) {
    const r = a % b;
    a = b;
    b = r;
  }
  const divisor = (a || 1) * Math.sign(d);
  return d / divisor === 1
    ? String(n / divisor)
    : n / divisor + "/" + d / divisor;
}
export function workedMath(m: z.infer<typeof mathInputSchema>): LessonBoard {
  const steps: LessonBoard["steps"] = [];
  let question: string, plot: LessonBoard["plot"], area: LessonBoard["area"];
  const step = (title: string, text: string, unchecked?: boolean) =>
    steps.push({ title, text, line: steps.length + 1, unchecked });
  if (m.kind === "linear") {
    if (!m.a) bad("The coefficient of x must be nonzero.");
    equal(m.answer, (m.rhs - m.b) / m.a);
    question =
      m.a + "x " + (m.b < 0 ? "− " : "+ ") + Math.abs(m.b) + " = " + m.rhs;
    step(
      "Isolate the x term",
      m.a + "x = " + m.rhs + " − (" + m.b + ") = " + (m.rhs - m.b),
    );
    step("Divide by " + m.a, "x = " + fraction(m.rhs - m.b, m.a));
    step(
      "Substitute and check",
      fmt(m.a) +
        " × " +
        fraction(m.rhs - m.b, m.a) +
        " + (" +
        m.b +
        ") = " +
        m.rhs,
    );
  } else if (m.kind === "area") {
    const parts = m.widths.map((w) => w * m.height),
      total = parts.reduce((a, b) => a + b, 0);
    equal(m.answer, total);
    question = "Find the combined area in " + m.unit + "².";
    area = { widths: m.widths, height: m.height, unit: m.unit };
    parts.forEach((v, i) =>
      step(
        "Rectangle " + (i + 1),
        fmt(m.widths[i]!) +
          " " +
          m.unit +
          " × " +
          fmt(m.height) +
          " " +
          m.unit +
          " = " +
          fmt(v) +
          " " +
          m.unit +
          "²",
      ),
    );
    step(
      "Add the parts",
      parts.map(fmt).join(" + ") + " = " + fmt(total) + " " + m.unit + "²",
    );
  } else {
    if (
      m.x.length !== m.y.length ||
      m.x.some((x, i) => i > 0 && x <= m.x[i - 1]!)
    )
      bad("Supply one y per x in increasing x order.");
    question = "Plot y = " + m.expression;
    plot = { x: m.x, y: m.y, xLabel: m.xLabel, yLabel: m.yLabel };
    m.x.forEach((x, i) => {
      const y = mathValue(m.expression, x);
      equal(m.y[i]!, y);
      step("Point " + (i + 1), "x = " + fmt(x) + "   ·   y = " + fmt(y));
    });
  }
  if (m.note) step("Creator note", m.note, true);
  return { question, steps, plot, area };
}
