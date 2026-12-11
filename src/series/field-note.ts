import type { SeriesAspect } from "./aspect";
export const fieldDefaults = {
  mode: "chart",
  source: "Courtyard log (synthetic)",
  date: "2025-09-01",
  excerpt: "We counted 12 seats in the shade and 4 in the sun.",
  question: "Where are the seats?",
  claim: "There were more seats in the shade than in the sun.",
  first: "Shade",
  second: "Sun",
  a: "12",
  b: "4",
  unit: "seats",
  reviewed: false,
  coefficient: "4",
  constant: "1",
  rhs: "3",
  answer: "0.5",
};
function numeric(s: string) {
  if (!s.trim() || !Number.isFinite(Number(s)))
    throw Error("Fill in each value with a number.");
  return Number(s);
}
export function fieldBoard(
  title: string,
  format: SeriesAspect,
  v: typeof fieldDefaults,
) {
  if (v.mode === "math") {
    const math = {
      kind: "linear",
      a: numeric(v.coefficient),
      b: numeric(v.constant),
      rhs: numeric(v.rhs),
      answer: numeric(v.answer),
      hold: 3,
    };
    return {
      version: 1,
      title,
      format,
      pack: { id: "recipe-explainer", version: 1 },
      scenes: [
        {
          type: "statement",
          headline: "Solve for x",
          narration: "What value of x solves this equation?",
          staging: { key: "problem", math },
        },
      ],
    };
  }
  if (!v.reviewed)
    throw Error(
      "Check the claim and any figures against your original source first.",
    );
  const chart = v.mode === "chart";
  const evidence = {
    version: 1,
    strict: true,
    reviewedClaims: ["observation"],
    sources: [
      {
        id: "record",
        title: v.source,
        publishedAt: v.date || undefined,
        excerpts: [{ id: "note", text: v.excerpt }],
      },
    ],
    claims: [
      {
        id: "observation",
        text: v.claim,
        references: [{ sourceId: "record", excerptId: "note" }],
      },
    ],
  };
  const source = v.source;
  const visual = chart
    ? {
        recipe: "chart-annotation",
        headline: "The comparison",
        source,
        items: [
          { label: v.first, value: numeric(v.a), unit: v.unit },
          { label: v.second, value: numeric(v.b), unit: v.unit },
        ],
      }
    : {
        recipe: "document-markup",
        headline: v.date || "The record",
        source,
        excerpt: v.excerpt,
      };
  const proof = { kind: "evidence", claims: ["observation"] };
  return {
    version: 1,
    title,
    format,
    pack: {
      id: chart ? "recipe-explainer" : "history-archive",
      version: 1,
      evidence,
      ...(chart ? {} : { documentaryStyle: "vintage" }),
    },
    scenes: [
      {
        type: "hook",
        headline: title.slice(0, 60),
        narration: v.question,
        staging: { key: "question", evidence: { kind: "illustration" } },
      },
      {
        type: "statement",
        headline: visual.headline,
        narration: v.claim,
        staging: {
          key: "observation",
          evidence: proof,
          compose: {
            set: { type: "night" },
            elements: [{ type: "recipe", ...visual }],
          },
        },
      },
      {
        type: "statement",
        headline: "The source",
        narration: "Here is the original record.",
        staging: { key: "citation", evidence: { ...proof, card: true } },
      },
    ],
  };
}
