import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from "next/constants";
import { expect, it, vi } from "vitest";

import config from "../../next.config";
import { atomicDevManifests } from "../../scripts/atomic-dev-manifests";

type Compiler = Parameters<typeof atomicDevManifests>[0];

it("limits the Webpack override to the development server", () => {
  expect(config(PHASE_DEVELOPMENT_SERVER).webpack).toBeTypeOf("function");
  expect(config(PHASE_PRODUCTION_BUILD).webpack).toBeUndefined();
  expect(config(PHASE_PRODUCTION_SERVER).webpack).toBeUndefined();
});

// Pause after truncation while a concurrent request reads the manifest.
function fixture(file: string, renameError: Error | null = null) {
  const disk = new Map([[file, '{"old":true}']]);
  const pending: ((error: Error | null) => void)[] = [];
  const shared: Compiler["outputFileSystem"] = {
    writeFile(path, data, done) {
      disk.set(path, "");
      pending.push((error) => {
        if (!error) disk.set(path, String(data));
        done(error);
      });
    },
    rename(from, to, done) {
      if (renameError) return done(renameError);
      disk.set(to, disk.get(from)!);
      disk.delete(from);
      done(null);
    },
    unlink(path, done) {
      disk.delete(path);
      done(null);
    },
  };
  const compiler = { outputFileSystem: shared };
  const original = shared.writeFile;
  atomicDevManifests(compiler);
  expect(shared.writeFile).toBe(original);
  return { disk, pending, write: compiler.outputFileSystem.writeFile };
}

it.each(["server/app-paths-manifest.json", "build-manifest.json"])(
  "keeps %s readable while two writes overlap",
  (file) => {
    const { disk, pending, write } = fixture(file);
    const done = vi.fn();
    write(file, '{"first":1}', done);
    write(file, '{"second":2}', done);
    expect(disk.get(file)).toBe('{"old":true}');
    expect(done).not.toHaveBeenCalled();
    pending[0](null);
    expect(disk.get(file)).toBe('{"first":1}');
    pending[1](null);
    expect([...disk]).toEqual([[file, '{"second":2}']]);
    expect(done.mock.calls).toEqual([[null], [null]]);
  },
);

it.each(["write", "rename"])("cleans up after a failed %s", (step) => {
  const error = new Error(step);
  const file = "server/app-paths-manifest.json";
  const { disk, pending, write } = fixture(
    file,
    step === "rename" ? error : null,
  );
  const done = vi.fn();
  write(file, "{}", done);
  pending[0](step === "write" ? error : null);
  expect([...disk]).toEqual([[file, '{"old":true}']]);
  expect(done.mock.calls).toEqual([[error]]);
});

it("passes through ordinary Webpack writes", () => {
  const { disk, write } = fixture("original");
  write("server/runtime.js", "code", vi.fn());
  expect(disk.get("server/runtime.js")).toBe("");
});
