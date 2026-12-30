import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Runs before npm ci and setup-node on both hosted platforms. Leave unknown
// lockfile shapes intact so a format change invalidates the cache.
export function cacheInput(raw) {
  const lock = JSON.parse(raw);
  const root = lock.packages?.[""];
  if (
    lock.lockfileVersion === 3 &&
    root?.name === "reel-studio" &&
    root.name === lock.name &&
    typeof lock.version === "string" &&
    root.version === lock.version
  ) {
    delete lock.version;
    delete root.version;
  }
  return JSON.stringify(lock);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log(cacheInput(readFileSync("package-lock.json", "utf8")));
}
