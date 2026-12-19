import { expect, it } from "vitest";
import { durationAdvice } from "./format";

it("uses the measured pace, labels estimates and tolerates sub-second rounding", () => {
  expect(durationAdvice(15, 11.7, "Voiced preview", 35)).toBe("Target 15s · Voiced preview 11.7s · 3.3s short · Add about 10 words");
  expect(durationAdvice(45, 37.6, "Export")).toContain("7.4s short");
  expect(durationAdvice(15, 17, "Estimate")).toContain("2s over · Trim about 6 words");
  expect(durationAdvice(15, 14.7, "Export")).toContain("On target");
});
