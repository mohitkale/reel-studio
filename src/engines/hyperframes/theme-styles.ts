/**
 * Render side of themes (roadmap V5): the CSS variables, the root attributes
 * and the stylesheet that make a theme's type, shape, background treatment and
 * motion visible. Palette and body font travel on the brand tokens.
 */
import type { BundledFont, Theme } from "@/video/themes/types";

const FALLBACK: Record<BundledFont, string> = {
  Geist: "ui-sans-serif, system-ui, sans-serif",
  Inter: "ui-sans-serif, system-ui, sans-serif",
  "EB Garamond": "Georgia, serif",
  "Archivo Black": "Impact, sans-serif",
  "JetBrains Mono": "ui-monospace, monospace",
  "Bebas Neue": "Impact, sans-serif",
  DMSans: "ui-sans-serif, system-ui, sans-serif",
  InstrumentSerif: "Georgia, serif",
};

/** Custom properties for the composition root. */
export function themeRootStyle(theme: Theme): string {
  // Single quotes: the value sits inside a style="..." attribute.
  const heading = `'${theme.fonts.heading}', ${FALLBACK[theme.fonts.heading]}`;
  return [
    `--theme-heading-font:${heading}`,
    `--theme-weight:${theme.type.weight}`,
    `--theme-tracking:${theme.type.tracking}em`,
    `--theme-case:${theme.type.uppercase ? "uppercase" : "none"}`,
    `--theme-radius:${theme.shape.radius}px`,
    `--theme-stroke:${theme.shape.stroke}px`,
  ].join(";");
}

/** Attributes the stylesheet and the motion script read. */
export function themeRootAttributes(
  theme: Theme,
  background: string = theme.background,
): string {
  return `data-theme="${theme.id}" data-theme-bg="${background}" data-theme-motion="${theme.motion}"`;
}

const HEADINGS = [
  ".fx-stack .fx-line-inner",
  ".fx-list-title",
  ".fx-chart-title",
  ".fx-money-num",
  ".sc-define-term",
  ".sc-card-label",
  ".sc-moment-label",
  ".sc-node-label",
]
  .map((selector) => `#root[data-theme] ${selector}`)
  .join(",\n  ");

export const THEME_STYLES = `
  ${HEADINGS} {
    font-family: var(--theme-heading-font) !important;
    font-weight: var(--theme-weight) !important;
    letter-spacing: var(--theme-tracking) !important;
    text-transform: var(--theme-case) !important;
  }
  #root[data-theme] .fx-panelled .fx-dialogue {
    border-radius: var(--theme-radius);
    border: var(--theme-stroke) solid color-mix(in srgb, var(--fx-c, #fff) 55%, transparent);
  }
  #root[data-theme] .sc-card, #root[data-theme] .sc-node { border-radius: calc(var(--theme-radius) * 0.7); border-width: var(--theme-stroke); }
  #root[data-theme] .fx-check-num { color: var(--brand-accent-text, var(--fx-ink)) !important; }
  #root[data-theme] .fx-cta-btn, #root[data-theme] .fx-social-btn, #root[data-theme] .fx-yt-btn { color: var(--brand-accent-foreground, #0b0f19); }
  #root[data-theme] .fx-cta-btn, #root[data-theme] .fx-pill { border-radius: calc(var(--theme-radius) * 0.7); }

  #root[data-theme] .scene[data-layout="open"] .fx-panelled .fx-dialogue { background: color-mix(in srgb, var(--fx-glow, var(--fx-c, #fff)) 24%, transparent); border-color: transparent; }
  #root[data-theme] .scene[data-layout="open"] .fx-check-num { color: var(--fx-ink) !important; }
  #root[data-theme] .scene[data-layout="band"] .fx-panelled .fx-dialogue {
    background: color-mix(in srgb, var(--fx-c, #fff) 14%, var(--fx-a, transparent));
    border-left: calc(var(--frame-h, 1920px) * 0.012) solid var(--fx-c, #fff);
  }
  #root[data-theme]:not([data-theme-bg="cinema"]) .fx-letterbox { display: none; }
  #root[data-theme] .fx-panelled .fx-dialogue { background: color-mix(in srgb, var(--fx-ink, #fff) 9%, var(--fx-a, transparent)); }
  #root[data-theme] .fx-stage::after { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none; }
  #root[data-theme-bg="flat"] .fx-grain,
  #root[data-theme-bg="flat"] .fx-deep-orb, #root[data-theme-bg="flat"] .fx-studio-beam,
  #root[data-theme-bg="flat"] .fx-floor-glow, #root[data-theme-bg="flat"] .fx-slash,
  #root[data-theme-bg="flat"] .fx-paper-corner, #root[data-theme-bg="flat"] .fx-void-panel,
  #root[data-theme-bg="flat"] .fx-bill-shine, #root[data-theme-bg="flat"] .fx-min-ring,
  #root[data-theme-bg="flat"] .fx-social-blob { display: none; }
  #root[data-theme-bg="grid"] .fx-stage::after {
    background-image:
      linear-gradient(color-mix(in srgb, var(--fx-c) 14%, transparent) 1px, transparent 1px),
      linear-gradient(90deg, color-mix(in srgb, var(--fx-c) 14%, transparent) 1px, transparent 1px);
    background-size: calc(var(--frame-h) * 0.04) calc(var(--frame-h) * 0.04);
  }
  #root[data-theme-bg="paper"] .fx-stage::after {
    background: radial-gradient(ellipse at 50% 45%, transparent 55%, color-mix(in srgb, var(--fx-ink) 14%, transparent) 100%);
  }
  #root[data-theme-bg="glow"] .fx-stage::after {
    background:
      radial-gradient(circle at 12% 8%, color-mix(in srgb, var(--fx-c) 38%, transparent), transparent 42%),
      radial-gradient(circle at 92% 90%, color-mix(in srgb, var(--fx-glow) 34%, transparent), transparent 44%);
  }
  #root[data-theme-bg="blocks"] .fx-stage::after {
    background:
      linear-gradient(135deg, var(--fx-c) 0 11%, transparent 11%),
      linear-gradient(315deg, var(--fx-glow) 0 7%, transparent 7%);
  }
  #root[data-theme-bg="blobs"] .fx-stage::after {
    background:
      radial-gradient(circle at 0% 0%, color-mix(in srgb, var(--fx-glow) 30%, transparent) 0 22%, transparent 23%),
      radial-gradient(circle at 100% 100%, color-mix(in srgb, var(--fx-c) 26%, transparent) 0 26%, transparent 27%);
  }
  #root[data-theme-bg="cinema"] .fx-stage::after {
    background:
      linear-gradient(#000 0 4.5%, transparent 4.5% 95.5%, #000 95.5%),
      radial-gradient(ellipse at 50% 50%, transparent 52%, rgba(0,0,0,.42) 100%);
  }

  /* Aurora: one opaque stage over every recipe's own backdrop, lit by two soft
     colour glows, a faint dot grid and a vignette. Gradients only, no blur
     filters, so it costs nothing per frame. */
  #root[data-theme-bg="aurora"] .fx-stage::before {
    content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
    background:
      radial-gradient(ellipse 85% 70% at 50% 38%, color-mix(in srgb, var(--fx-b) 85%, transparent) 0%, transparent 72%),
      var(--fx-a);
  }
  #root[data-theme-bg="aurora"] .fx-stage::after {
    background:
      radial-gradient(ellipse at 50% 50%, transparent 50%, rgba(0,0,0,.55) 100%),
      radial-gradient(46% 30% at 10% 16%, color-mix(in srgb, var(--fx-c) 26%, transparent), transparent 70%),
      radial-gradient(50% 34% at 92% 82%, color-mix(in srgb, var(--fx-glow) 28%, transparent), transparent 70%),
      radial-gradient(circle, rgba(255,255,255,.07) 0 14%, transparent 18%) 0 0 / calc(var(--frame-h, 1920px) * 0.026) calc(var(--frame-h, 1920px) * 0.026);
  }

  /* Hero: frameless. The type is the composition; the fit lets it grow larger. */
  #root[data-theme] .scene[data-layout="hero"] .fx-panelled .fx-dialogue {
    background: none !important; border: none !important; box-shadow: none !important;
  }
  #root[data-theme] .scene[data-layout="hero"] .fx-lt-plate {
    background: none; border: none !important; backdrop-filter: none; padding-left: 0; padding-right: 0;
    align-items: center !important; text-align: center; max-width: none;
  }
  #root[data-theme] .scene[data-layout="hero"] .fx-lt-plate .fx-stack,
  #root[data-theme] .scene[data-layout="hero"] .fx-lt-plate .fx-line { align-items: center !important; text-align: center !important; justify-content: center !important; }

  /* Glimpse: glowing headlines and dark glass panels with a faint edge; the
     peak card wears the series gradient as its border. */
  /* Crisp type: a tight dark shadow only. The glow is kept for emphasised
     words, as the series uses it on numbers and key symbols, not on every line. */
  #root[data-theme="glimpse"] .fx-stack .fx-line-inner {
    text-shadow: 0 2px 6px rgba(0,0,0,.55);
    line-height: 1.02;
  }
  #root[data-theme="glimpse"] .fx-stack .em {
    text-shadow: 0 0 calc(var(--frame-h, 1920px) * 0.035) color-mix(in srgb, var(--fx-c) 55%, transparent);
  }
  /* Series captions: 3.5% of the frame height, semibold, no box, a tight dark shadow. */
  #root[data-theme="glimpse"] .rs-subtitle > span {
    font-family: DMSans, ui-sans-serif, system-ui, sans-serif !important;
    font-size: calc(var(--frame-h, 1920px) * 0.035) !important;
    font-weight: 600 !important; background: none !important; padding: 0 !important;
    color: #f6f7fb !important; letter-spacing: 0.005em !important; line-height: 1.25 !important;
    text-shadow: 0 2px 4px rgba(0,0,0,.9), 0 0 calc(var(--frame-h, 1920px) * 0.022) rgba(0,0,0,.85) !important;
  }
  /* Bebas is tall and condensed: stack its lines tightly, as a title card would. */
  #root[data-theme="glimpse"] .fx-stack { gap: 0.02em 0.28em !important; }
  #root[data-theme="glimpse"] .fx-panelled .fx-dialogue,
  #root[data-theme="glimpse"] .sc-card, #root[data-theme="glimpse"] .sc-node, #root[data-theme="glimpse"] .sc-term {
    background: linear-gradient(180deg, rgba(26,32,44,.88), rgba(12,15,22,.88));
    border: 2px solid rgba(255,255,255,.14);
    box-shadow: 0 calc(var(--frame-h, 1920px) * 0.018) calc(var(--frame-h, 1920px) * 0.05) rgba(0,0,0,.55);
  }
  #root[data-theme="glimpse"] .scene[data-layout="open"] .fx-panelled .fx-dialogue {
    background: color-mix(in srgb, var(--fx-ink) 4%, transparent); border-color: transparent; box-shadow: none;
  }
  #root[data-theme="glimpse"] .scene[data-layout="band"] .fx-panelled .fx-dialogue {
    border: 3px solid transparent;
    background:
      linear-gradient(180deg, rgba(30,24,44,.96), rgba(14,12,22,.96)) padding-box,
      linear-gradient(135deg, #ff9f43, var(--fx-c) 55%, var(--fx-glow)) border-box;
  }
  /* Content that brings its own window (terminal, code) is not boxed twice. */
  #root[data-theme="glimpse"] .fx-panelled .fx-dialogue:has(> .sc-term) {
    background: none !important; border: none !important; box-shadow: none !important; padding: 0;
  }
  #root[data-theme="glimpse"] .fx-icon-badge { background: linear-gradient(135deg, #ff9f43, var(--fx-c)) !important; }
`;
