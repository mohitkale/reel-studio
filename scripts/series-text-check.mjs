#!/usr/bin/env node
/**
 * Check the text of a built series project's compose scenes, frame by frame
 * (src/series/text-check.mjs says what it looks for).
 *
 *   node scripts/series-text-check.mjs <projectDir> [sceneId ...] [--json] [--review]
 *     [--platform youtube|shorts|reels|tiktok|linkedin]
 * A 9:16 or 1:1 project (index.html says so) is checked in its own frame, and
 * text must also stay inside that frame's safe area (above the captions, clear
 * of the platform's buttons).
 * Only issues seen at two or more sample times are reported (a crossfade is brief).
 * --json prints the structured result (element indexes, rectangles) instead.
 * --review adds the review's checks (M8.5): an empty frame, nothing moving for
 * more than 2 s, text over the captions.
 * --platform keeps text inside that platform's safe area instead (M9.4): clear of
 * its buttons and description; the project must be in the platform's frame.
 * Exits 1 when it finds an issue. Build the project first (series-render --build-only).
 * To fix what it finds: npm run series:fix -- <episode.json>
 */
import {
  checkSeriesProjectText,
  TEXT_CHECK_PLATFORMS,
} from "../src/series/text-check.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const review = args.includes("--review");
const platformAt = args.indexOf("--platform");
const platformId = platformAt >= 0 ? args[platformAt + 1] : undefined;
const platform = platformId ? TEXT_CHECK_PLATFORMS[platformId] : undefined;
if (platformId && !platform) {
  console.error(
    `Unknown platform ${platformId}: ${Object.keys(TEXT_CHECK_PLATFORMS).join(", ")}`,
  );
  process.exit(2);
}
const [projectDir, ...only] = args.filter(
  (a, i) => !a.startsWith("--") && (platformAt < 0 || i !== platformAt + 1),
);
if (!projectDir) {
  console.error(
    "Usage: node scripts/series-text-check.mjs <projectDir> [sceneId ...] [--json] [--review]",
  );
  process.exit(2);
}
const result = await checkSeriesProjectText(projectDir, {
  only,
  review,
  ...(platform ? { safe: platform.safe } : {}),
  onScene: json
    ? undefined
    : (id, issues, file) => {
        if (!issues.length) return console.log(`${id} … ok`);
        console.log(`${id} … (${file})`);
        for (const f of issues)
          console.log(`  ${f.t.toFixed(1).padStart(5)} s  ${f.message}`);
      },
});
const total = result.scenes.reduce((n, s) => n + s.issues.length, 0);
if (json) console.log(JSON.stringify(result, null, 1));
else console.log(total ? `${total} text issue(s)` : "No text issues.");
process.exit(total ? 1 : 0);
