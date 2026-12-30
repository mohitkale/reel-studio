import { expect, it } from "vitest";

import { cacheInput } from "../../scripts/ci-cache-key.mjs";

const root = { name: "reel-studio", version: "1.0.0" };
const dependency = { version: "1.0.0", integrity: "original" };
const lock = {
  ...root,
  lockfileVersion: 3,
  packages: { "": root, "node_modules/example": dependency },
};
const key = (input: unknown) => cacheInput(JSON.stringify(input));

it("ignores only a matching app version bump", () => {
  const next = structuredClone(lock);
  next.version = next.packages[""].version = "1.1.0";
  expect(key(next)).toBe(key(lock));
  expect(key({ ...lock, version: "1.1.0" })).not.toBe(key(lock));
  expect(key({ ...lock, lockfileVersion: 4 })).not.toBe(key(lock));
});

it("keeps nested versions, integrity and root dependency declarations", () => {
  const packages = lock.packages;
  for (const change of [{ version: "1.1.0" }, { integrity: "changed" }]) {
    const updated = { ...dependency, ...change };
    const changed = { ...packages, "node_modules/example": updated };
    expect(key({ ...lock, packages: changed })).not.toBe(key(lock));
  }
  const app = { ...root, dependencies: { example: "^1.0.0" } };
  expect(key({ ...lock, packages: { ...packages, "": app } })).not.toBe(
    key(lock),
  );
});
