// Keep the same Playwright project in both jobs so test IDs match --list.
// Group by elapsed time. Each group runs serially on its own installation.
export const browserGroups = {
  creation: [
    "01-onboarding.spec.ts",
    "02-prompt-to-download.spec.ts",
    "07-batch.spec.ts",
  ],
  studio: [
    "03-paste-to-export.spec.ts",
    "04-accessibility.spec.ts",
    "05-tell-me-and-automation.spec.ts",
    "06-podcast-episode.spec.ts",
    "08-studio-navigation.spec.ts",
    "09-live-generation.spec.ts",
    "10-series-render-player.spec.ts",
    "11-guided-series.spec.ts",
    "12-channel-starters.spec.ts",
    "13-local-voices.spec.ts",
    "14-creator-visuals.spec.ts",
    "15-guided-editor.spec.ts",
    "16-opening-title.spec.ts",
    "17-geo-stories.spec.ts",
    "18-geo-gallery.spec.ts",
    "19-cinematic-edits.spec.ts",
    "20-creator-experience.spec.ts",
  ],
};

export type BrowserGroup = keyof typeof browserGroups;

export function browserGroup(value: string | undefined) {
  if (value === undefined || value === "creation" || value === "studio")
    return value;
  throw new Error(`Unknown E2E_GROUP: ${value}`);
}
