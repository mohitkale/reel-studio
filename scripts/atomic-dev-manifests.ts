import { randomUUID } from "node:crypto";

type Done = (error: NodeJS.ErrnoException | null) => void;
interface OutputFiles {
  writeFile(file: string, data: string | Uint8Array, done: Done): void;
  rename(from: string, to: string, done: Done): void;
  unlink(file: string, done: Done): void;
}

/**
 * Next reads route manifests synchronously while Webpack rebuilds other routes.
 * Keep the previous JSON readable until the new file is complete. Only wrap
 * this compiler's output since the underlying filesystem is shared.
 */
export function atomicDevManifests(compiler: {
  outputFileSystem: OutputFiles;
}) {
  const files = compiler.outputFileSystem;
  const output: OutputFiles = Object.create(files);
  output.writeFile = (file, data, done) => {
    if (!file.endsWith("-manifest.json"))
      return files.writeFile(file, data, done);

    const temp = `${file}.${randomUUID()}.tmp`;
    const finish: Done = (error) => {
      if (error) files.unlink(temp, () => done(error));
      else done(null);
    };
    files.writeFile(temp, data, (error) => {
      if (error) finish(error);
      else files.rename(temp, file, finish);
    });
  };
  compiler.outputFileSystem = output;
}
