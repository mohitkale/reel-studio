import { z } from "zod";

export const subscriptionSchema = z
  .strictObject({
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .describe("Billing month, YYYY-MM."),
    currency: z
      .enum(["USD", "EUR", "GBP"])
      .describe("Currency with 100 minor units per major unit."),
    plans: z
      .array(
        z.strictObject({
          name: z.string().trim().min(1).max(30).describe("Unique plan name."),
          accounts: z
            .number()
            .int()
            .min(0)
            .max(100000)
            .describe("Paying accounts for the full month."),
          priceMinor: z
            .number()
            .int()
            .nonnegative()
            .max(100000)
            .describe("Monthly price in minor currency units."),
        }),
      )
      .min(1)
      .max(5)
      .describe("Hypothetical full-month subscription groups."),
    totalMinor: z
      .number()
      .int()
      .nonnegative()
      .max(5e10)
      .describe("Expected monthly revenue in minor currency units."),
  })
  .superRefine((s, ctx) => {
    if (new Set(s.plans.map((p) => p.name)).size !== s.plans.length)
      ctx.addIssue({
        code: "custom",
        path: ["plans"],
        message: "Use distinct plan names.",
      });
    if (
      s.plans.reduce((n, p) => n + p.priceMinor * p.accounts, 0) !==
      s.totalMinor
    )
      ctx.addIssue({
        code: "custom",
        path: ["totalMinor"],
        message: "Expected total differs from accounts times monthly prices.",
      });
  });
export function subscriptionStory(s: z.infer<typeof subscriptionSchema>) {
  const amount = (minor: number) => s.currency + " " + (minor / 100).toFixed(2);
  const lines = s.plans.map((p) => ({
    text:
      p.name +
      ": " +
      p.accounts +
      " accounts at " +
      amount(p.priceMinor) +
      " yield " +
      amount(p.accounts * p.priceMinor) +
      ".",
  }));
  lines.push({
    text:
      "Hypothetical total for " + s.month + ": " + amount(s.totalMinor) + ".",
  });
  return {
    lines,
    element: {
      type: "recipe",
      recipe: "data-story",
      chart: {
        title: "Hypothetical revenue · " + s.month,
        unit: s.currency,
        origin: "Supplied subscription ledger · " + s.month,
        assumptions:
          "Full month at list price. No discounts, refunds or tax. Total " +
          amount(s.totalMinor) +
          ".",
        source: {
          kind: "table",
          rows: s.plans.map((p) => ({
            name: p.name,
            period: Number(s.month.replace("-", "")),
            value: (p.accounts * p.priceMinor) / 100,
          })),
        },
        view: "ranked",
      },
    },
  };
}
