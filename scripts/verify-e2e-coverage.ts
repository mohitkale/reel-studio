import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { z } from "zod";

import {
  browserGroup,
  browserGroups,
  groupNames,
  type BrowserGroup,
} from "./e2e-groups";

// Read the installed Playwright JSON reporter's public fields. Reject multiple
// projects/repetitions per spec instead of silently counting the first one.
const specSchema = z.object({
  id: z.string().min(1),
  file: z.string().min(1),
  title: z.string(),
  tests: z.tuple([
    z.object({
      expectedStatus: z.string(),
      annotations: z.array(
        z.object({ type: z.string(), description: z.string().optional() }),
      ),
      results: z.array(
        z.object({ status: z.string(), workerIndex: z.number().int() }),
      ),
    }),
  ]),
});
type Spec = z.infer<typeof specSchema>;
const suiteSchema = z.object({
  specs: z.array(specSchema),
  suites: z.array(z.unknown()).default([]),
});

function specs(report: unknown): Spec[] {
  const root = z
    .object({
      errors: z.array(z.unknown()).length(0),
      suites: z.array(z.unknown()),
    })
    .parse(report);
  function flatten(suite: unknown): Spec[] {
    const parsed = suiteSchema.parse(suite);
    return [...parsed.specs, ...parsed.suites.flatMap(flatten)];
  }
  return root.suites.flatMap(flatten);
}

function checkResult(spec: Spec) {
  const [test] = spec.tests;
  const [result] = test.results;
  if (test.results.length !== 1 || result.workerIndex < 0)
    throw new Error(`Expected one execution of ${spec.file} / ${spec.title}`);
  if (result.status === "passed" && test.expectedStatus === "passed") return;
  if (
    result.status === "skipped" &&
    test.expectedStatus === "skipped" &&
    spec.file === "06-podcast-episode.spec.ts" &&
    spec.title ===
      "a podcast storyboard becomes a mastered episode with a package" &&
    test.annotations.some(
      (a) =>
        a.type === "skip" &&
        a.description === "the local voice model is not installed",
    )
  )
    return;
  throw new Error(`${spec.file} / ${spec.title}: unexpected ${result.status}`);
}

// Each runner lists the complete suite without E2E_GROUP. Only equal inventories
// and the complete set of group outputs may pass the workflow's final check.
export function verifyCoverage(
  inventory: unknown,
  group: BrowserGroup,
  report: unknown,
) {
  const ids = new Set<string>();
  const expected = new Map<string, Spec>();
  const populated = new Set<BrowserGroup>();
  const manifest: string[][] = [];
  for (const spec of specs(inventory)) {
    if (ids.has(spec.id)) throw new Error(`Duplicate inventory ID ${spec.id}`);
    ids.add(spec.id);
    if (spec.tests[0].expectedStatus !== "passed")
      throw new Error(`Unexpected static skip or failure in ${spec.file}`);
    const owners = groupNames.filter((name) =>
      browserGroups[name].includes(spec.file),
    );
    if (owners.length !== 1)
      throw new Error(`Expected one browser group for ${spec.file}`);
    const [owner] = owners;
    populated.add(owner);
    manifest.push([spec.id, spec.file, spec.title, owner]);
    if (owner === group) expected.set(spec.id, spec);
  }
  for (const name of groupNames) {
    if (!populated.has(name)) throw new Error(`Empty browser group: ${name}`);
  }

  const actual = specs(report);
  if (!actual.length) throw new Error(`Empty browser report: ${group}`);
  for (const spec of actual) {
    if (!browserGroups[group].includes(spec.file))
      throw new Error(`Wrong browser group for ${spec.file}: ${group}`);
    const original = expected.get(spec.id);
    if (
      !original ||
      original.file !== spec.file ||
      original.title !== spec.title
    )
      throw new Error(`Duplicate or unknown test in ${group}: ${spec.id}`);
    checkResult(spec);
    expected.delete(spec.id);
  }
  if (expected.size) {
    const missing = Array.from(
      expected.values(),
      (s) => `${s.file} / ${s.title}`,
    );
    throw new Error(`Missing browser tests: ${missing.join(", ")}`);
  }
  manifest.sort(([a], [b]) => a.localeCompare(b));
  return createHash("sha256").update(JSON.stringify(manifest)).digest("hex");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const group = browserGroup(process.env.E2E_GROUP);
  const { GITHUB_OUTPUT, GITHUB_SHA } = process.env;
  if (!group || !GITHUB_OUTPUT || !GITHUB_SHA)
    throw new Error("Missing CI inputs");
  const read = (name: string): unknown =>
    JSON.parse(readFileSync(`test-results/${name}.json`, "utf8"));
  const digest = verifyCoverage(
    read("inventory"),
    group,
    read(`reports/${group}`),
  );
  const proof = `${GITHUB_SHA}:${groupNames.join(",")}:${digest}`;
  appendFileSync(GITHUB_OUTPUT, `${group}=${proof}\n`);
  console.log(`Verified ${group} against the full browser inventory ${digest}`);
}
