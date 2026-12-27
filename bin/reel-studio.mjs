#!/usr/bin/env node
// Runs the TypeScript command line straight from the source tree.
import { tsImport } from "tsx/esm/api";
import { fileURLToPath } from "node:url";

const { main } = await tsImport("../src/cli/main.ts", {
  parentURL: import.meta.url,
  tsconfig: fileURLToPath(new URL("../tsconfig.json", import.meta.url)),
});
const code = await main(process.argv.slice(2));
// Exiting drops output a pipe has not read yet, so let stdout finish first.
await new Promise((resolve) => process.stdout.write("", resolve));
process.exit(code);
