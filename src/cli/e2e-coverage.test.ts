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
const studio = spec("03-paste-to-export.spec.ts");
const podcast = spec(
  "06-podcast-episode.spec.ts",
  "a podcast storyboard becomes a mastered episode with a package",
);

function report(...tests: ReturnType<typeof spec>[]) {
  return { errors: [], suites: [{ specs: [], suites: [{ specs: tests }] }] };
}

const inventory = report(creation, studio, podcast);

it("keeps local discovery unfiltered and CI assignments disjoint", () => {
  expect(browserGroup(undefined)).toBeUndefined();
  expect(() => browserGroup("typo")).toThrow();
  const files = Object.values(browserGroups).flat();
  expect(new Set(files).size).toBe(files.length);
});

it("accepts a real podcast pass or its specific runtime model skip", () => {
  const check = (episode: typeof podcast) =>
    verifyCoverage(inventory, {
      creation: report(creation),
      studio: report(studio, episode),
    });
  expect(check(podcast)).toBe(3);
  const skipped = structuredClone(podcast);
  skipped.tests[0].results[0].status = "skipped";
  skipped.tests[0].expectedStatus = "skipped";
  expect(() => check(skipped)).toThrow(/unexpected skipped/);
  skipped.tests[0].annotations.push({
    type: "skip",
    description: "the local voice model is not installed",
  });
  expect(check(skipped)).toBe(3);
  expect(() =>
    verifyCoverage(report(creation, studio, skipped), {
      creation: report(creation),
      studio: report(studio, skipped),
    }),
  ).toThrow(/static skip/);
});

it("rejects empty, missing, duplicate, misplaced and unfamiliar results", () => {
  const check = (...tests: (typeof studio)[]) =>
    verifyCoverage(inventory, {
      creation: report(creation),
      studio: report(...tests),
    });
  expect(() => check()).toThrow(/Empty/);
  expect(() => check(studio)).toThrow(/Missing/);
  expect(() => check(studio, studio, podcast)).toThrow(/Duplicate/);
  expect(() => check(studio, creation, podcast)).toThrow(/Duplicate/);
  expect(() => check(spec(studio.file, "other"), podcast)).toThrow(/unknown/);
  expect(() =>
    verifyCoverage(inventory, {
      creation: report(studio),
      studio: report(creation, podcast),
    }),
  ).toThrow(/Wrong browser group/);
});

it.each(["failed", "skipped", "timedOut", "interrupted"])(
  "rejects an unexpected %s result",
  (status) => {
    const changed = structuredClone(creation);
    changed.tests[0].results[0].status = status;
    expect(() =>
      verifyCoverage(inventory, {
        creation: report(changed),
        studio: report(studio, podcast),
      }),
    ).toThrow(/unexpected/);
  },
);

it("rejects unexecuted cases, retries and missing reports", () => {
  const changed = structuredClone(studio);
  const check = () =>
    verifyCoverage(inventory, {
      creation: report(creation),
      studio: report(changed, podcast),
    });
  changed.tests[0].results = [];
  expect(check).toThrow(/one execution/);
  changed.tests[0].results = Array(2).fill({ workerIndex: 0, status: "passed" });
  expect(check).toThrow(/one execution/);
  expect(() =>
    verifyCoverage(inventory, { creation: report(creation), studio: undefined }),
  ).toThrow();
});
