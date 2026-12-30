// Keep the same Playwright project in every job so test IDs match --list.
// Group by elapsed time. Each group runs serially on its own installation.
export const groupNames = ["creation", "keyboard", "studio"] as const;
export type BrowserGroup = (typeof groupNames)[number];

export const browserGroups: Record<BrowserGroup, string[]> = {
  creation: [
    "01-onboarding.spec.ts",
    "07-batch.spec.ts",
    "08-studio-navigation.spec.ts",
    "10-series-render-player.spec.ts",
    "11-guided-series.spec.ts",
    "12-channel-starters.spec.ts",
    "13-local-voices.spec.ts",
  ],
  keyboard: ["02-prompt-to-download.spec.ts"],
  studio: [
    "03-paste-to-export.spec.ts",
    "04-accessibility.spec.ts",
    "05-tell-me-and-automation.spec.ts",
    "06-podcast-episode.spec.ts",
    "09-live-generation.spec.ts",
    "14-creator-visuals.spec.ts",
    "15-guided-editor.spec.ts",
    "16-opening-title.spec.ts",
    "17-geo-stories.spec.ts",
    "18-geo-gallery.spec.ts",
    "19-cinematic-edits.spec.ts",
    "20-creator-experience.spec.ts",
  ],
};

export function browserGroup(value: string | undefined) {
  if (value === undefined) return;
  const group = groupNames.find((name) => name === value);
  if (group) return group;
  throw new Error(`Unknown E2E_GROUP: ${value}`);
}
