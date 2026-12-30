import { readFileSync } from "node:fs";

// CI receives a NUL-delimited diff with renames expanded to both paths.
// Keep the PR checks independent of npm installation and the fast job.
export function prScope(files: string[], full: boolean) {
  const touches = (pattern: RegExp) => files.some((file) => pattern.test(file));
  const nodeSetup = touches(
    /^(\.github\/actions\/setup-cached-node\/|scripts\/ci-cache-key\.mjs$|\.nvmrc$)/,
  );
  return {
    quality:
      full ||
      nodeSetup ||
      touches(
        /^(prisma\/|scripts\/|e2e\/|src\/(library|series|server)\/|vendor\/|\.github\/workflows\/|package(-lock)?\.json$|vitest\.config\.mts$|(next|playwright)\.config\.ts$|Dockerfile$|docker-compose\.yml$)/,
      ),
    website: nodeSetup || touches(
      /^(site\/|docs\/|examples\/(series\/)?storyboards\/|scripts\/(build-site\.ts|site-previews\.sh|verify-gallery-preview\.ts)$|src\/(video\/physics[^/]*\.ts$|series\/compose\/physics\.js$|site\/)|\.github\/workflows\/pages(-build)?\.yml$)/,
    ),
    visual: nodeSetup || touches(
      /^(src\/series\/|examples\/series\/|tests\/visual\/series\/|scripts\/series-visual\.ts$|\.github\/workflows\/series-visual\.yml$)/,
    ),
    phonemizer: touches(
      /^(vendor\/phonemizer\/|scripts\/[^/]*phonemizer[^/]*$|tests\/fixtures\/release-v030\/phonemizer-1\.2\.1\.json$|\.github\/workflows\/phonemizer-source\.yml$)/,
    ),
  };
}

// The revision run already owns every path-required check, regardless of
// label delivery order. Only schedule another gate when the scope expands.
export function fullLabelScope(files: string[]) {
  const paths = prScope(files, false);
  return paths.quality ? { redundant: true } : { ...paths, quality: true };
}

if (import.meta.main) {
  const files = readFileSync(0, "utf8").split("\0").filter(Boolean);
  const scope =
    process.env.FULL_LABEL_EVENT === "true"
      ? fullLabelScope(files)
      : prScope(files, process.env.FULL_LABEL === "true");
  for (const [job, required] of Object.entries(scope)) {
    console.log(`${job}=${required}`);
  }
}
