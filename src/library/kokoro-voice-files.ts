import { createRequire } from "node:module";
import path from "node:path";

/** Use the installed app's voices first, then a hoisted package in development.
 * Webpack needs a static import.meta.url for createRequire. */
export function kokoroVoiceDirectories() {
  const dirs = new Set([
    path.join(process.cwd(), "node_modules", "kokoro-js", "voices"),
  ]);
  try {
    const require = createRequire(import.meta.url);
    dirs.add(
      path.resolve(path.dirname(require.resolve("kokoro-js")), "..", "voices"),
    );
  } catch {
    // A missing package is reported as a missing voice by the caller.
  }
  return [...dirs];
}
