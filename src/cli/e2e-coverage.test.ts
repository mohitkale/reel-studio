import { expect, it } from "vitest";

import { browserGroup, browserGroups } from "../../scripts/e2e-groups";
import { verifyCoverage } from "../../scripts/verify-e2e-coverage";

function spec(file: string, title = "journey") {
  return {
    id: file + title,
    file,
    title,
    tests: [
      {
        expectedStatus: "passed",
        annotations: [] as { type: string; description: string }[],
        results: [{ status: "passed", workerIndex: 0 }],
      },
    ],
  };
}

const creation = spec("01-onboarding.spec.ts");
const keyboard = spec("02-prompt-to-download.spec.ts");
const studio = spec("03-paste-to-export.spec.ts");
const podcast = spec(
  "06-podcast-episode.spec.ts",
  "a podcast storyboard becomes a mastered episode with a package",
);

function report(...tests: ReturnType<typeof spec>[]) {
  return { errors: [], suites: [{ specs: [], suites: [{ specs: tests }] }] };
}

const inventory = report(creation, keyboard, studio, podcast);

it("keeps local discovery unfiltered and CI assignments disjoint", () => {
  expect(browserGroup(undefined)).toBeUndefined();
  expect(() => browserGroup("typo")).toThrow();
  const files = Object.values(browserGroups).flat();
  expect(new Set(files).size).toBe(files.length);
});

it("binds every runner to the same full inventory regardless of order", () => {
  const digest = verifyCoverage(inventory, "creation", report(creation));
  expect(digest).toMatch(/^[a-f0-9]{64}$/);
  expect(verifyCoverage(inventory, "keyboard", report(keyboard))).toBe(digest);
  const reversed = report(podcast, studio, keyboard, creation);
  expect(verifyCoverage(reversed, "studio", report(studio, podcast))).toBe(digest);
  const changed = report(creation, keyboard, spec(studio.file, "new"), podcast);
  expect(verifyCoverage(changed, "creation", report(creation))).not.toBe(digest);
});

it("rejects unassigned files, duplicate IDs and empty groups before filtering", () => {
  const check = (...others: (typeof creation)[]) =>
    verifyCoverage(report(creation, studio, ...others), "creation", report(creation));
  expect(() => check(keyboard, spec("new.spec.ts"))).toThrow(/one browser group/);
  expect(() => check(keyboard, keyboard)).toThrow(/Duplicate inventory/);
  expect(() => check()).toThrow(/Empty browser group: keyboard/);
});

it("accepts a real podcast pass or its specific runtime model skip", () => {
  const check = (episode: typeof podcast) =>
    verifyCoverage(inventory, "studio", report(studio, episode));
  const digest = check(podcast);
  const skipped = structuredClone(podcast);
  skipped.tests[0].results[0].status = "skipped";
  skipped.tests[0].expectedStatus = "skipped";
  expect(() => check(skipped)).toThrow(/unexpected skipped/);
  skipped.tests[0].annotations.push({
    type: "skip",
    description: "the local voice model is not installed",
  });
  expect(check(skipped)).toBe(digest);
  expect(() =>
    verifyCoverage(
      report(creation, keyboard, studio, skipped),
      "studio",
      report(studio, skipped),
    ),
  ).toThrow(/static skip/);
});

it("rejects empty, missing, duplicate, misplaced and unfamiliar results", () => {
  const check = (...tests: (typeof studio)[]) =>
    verifyCoverage(inventory, "studio", report(...tests));
  expect(() => check()).toThrow(/Empty/);
  expect(() => check(studio)).toThrow(/Missing/);
  expect(() => check(studio, studio, podcast)).toThrow(/Duplicate/);
  expect(() => check(studio, creation, podcast)).toThrow(/Wrong browser group/);
  expect(() => check(spec(studio.file, "other"), podcast)).toThrow(/unknown/);
  expect(() => check({ ...studio, title: "other" }, podcast)).toThrow(/unknown/);
});

it.each(["failed", "skipped", "timedOut", "interrupted"])(
  "rejects an unexpected %s result",
  (status) => {
    const changed = structuredClone(creation);
    changed.tests[0].results[0].status = status;
    expect(() => verifyCoverage(inventory, "creation", report(changed))).toThrow(
      /unexpected/,
    );
  },
);

it("rejects unexecuted cases, retries and missing or broken reports", () => {
  const changed = structuredClone(studio);
  const check = () =>
    verifyCoverage(inventory, "studio", report(changed, podcast));
  changed.tests[0].results = [];
  expect(check).toThrow(/one execution/);
  changed.tests[0].results = Array(2).fill({ workerIndex: 0, status: "passed" });
  expect(check).toThrow(/one execution/);
  expect(() => verifyCoverage(inventory, "studio", undefined)).toThrow();
  const broken = { ...report(keyboard), errors: [{ message: "interrupted" }] };
  expect(() => verifyCoverage(inventory, "keyboard", broken)).toThrow();
});
