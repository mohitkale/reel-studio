import type { Theme } from "./types";

/**
 * The look of the Glimpse web series: a near-black stage lit by two soft colour
 * glows, a faint dot grid and film grain; Bebas Neue headlines that glow in the
 * accent; small, widely tracked labels; and dark glass panels with a faint edge.
 * Type leads: most scenes are frameless, and a card is one choice among several.
 */
export const glimpse: Theme = {
  id: "glimpse",
  name: "Glimpse",
  description:
    "Cinematic dark stage with soft colour glows, glowing Bebas headlines and glass panels, for tech explainer series.",
  keywords: [
    "series",
    "episode",
    "startup",
    "app",
    "architecture",
    "cloud",
    "backend",
    "security",
    "product",
    "system",
  ],
  palette: {
    background: "#05070B",
    backgroundAccent: "#121A2E",
    foreground: "#F2F3F7",
    muted: "#A9AEC0",
    accent: "#FF5C8A",
    accentSecondary: "#A78BFF",
    accentForeground: "#0B0B12",
  },
  fonts: { heading: "Bebas Neue", body: "DM Sans" },
  type: { weight: 400, tracking: 0.02, uppercase: true },
  shape: { radius: 22, stroke: 2 },
  background: "aurora",
  motion: "smooth",
  captionStyle: "cinematic",
  musicMood: "cinematic electronic",
  layouts: { hero: 0.5, panel: 0.3, band: 0.2 },
};
