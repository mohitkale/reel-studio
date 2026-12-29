/**
 * `npm run site:build`: the project website (roadmap L3), written to `dist/site/`.
 *
 *   npm run site:build [-- --media-base <url> --site-url <url> --preview-dir <dir>]
 *
 * Pages: the landing page, the gallery (every golden storyboard with its video and its
 * JSON), the MCP install page, and the guides in `docs/` rendered as HTML. Geo
 * posters, scene players and downloads ship with the site. No analytics.
 * Pages serves small previews alongside the HTML. Keep original downloads separate.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import pkg from "../package.json";
import { quickstart } from "../src/site/quickstart";
import { linePreview } from "../src/site/line-preview";
import { playlist, tutorial } from "../src/site/tutorial";
import { escapeHtml, renderMarkdown } from "../src/site/markdown";
import { geoGallery } from "./geo-site";

const argv = process.argv.slice(2);
const value = (name: string) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const REPO = "https://github.com/mohitkale/reel-studio";
const MEDIA = (
  value("--media-base") ?? `${REPO}/releases/download/demo-assets`
).replace(/\/$/, "");
const SITE_URL = (
  value("--site-url") ?? "https://mohitkale.github.io/reel-studio/"
).replace(/\/?$/, "/");
const OUT = path.resolve("dist/site");
const PREVIEW_DIR = value("--preview-dir");
const PREVIEWS = PREVIEW_DIR
  ? "previews"
  : value("--media-base") ? MEDIA : `${SITE_URL}previews`;
/** Posters are small and first on screen, so they are served from the site itself when a folder of them is given. */
const POSTER_DIR = value("--poster-dir");
const poster = (file: string, root: string): string =>
  POSTER_DIR ? `${root}media/${file}` : `${MEDIA}/${file}`;

/** What the gallery shows, in order, with one line each. */
const GALLERY: Array<{ name: string; blurb: string }> = [
  {
    name: "listicle",
    blurb:
      "A list that holds attention: five shortcuts, one per scene, with the keys on screen.",
  },
  {
    name: "product-launch",
    blurb: "A product launch: the claim, the proof, the call to action.",
  },
  { name: "how-to", blurb: "A how-to: numbered steps, one idea at a time." },
  {
    name: "explainer",
    blurb: "An explainer in landscape: a question, the answer, a diagram.",
  },
  {
    name: "data-story",
    blurb:
      "Numbers as a story: a chart that builds as the narration reaches it.",
  },
  {
    name: "developer-demo",
    blurb: "A developer demo: a terminal, real commands, a clear ending.",
  },
  {
    name: "comparison",
    blurb: "A comparison: two options side by side, scene by scene.",
  },
  { name: "motivation", blurb: "A short quote reel: one line, one breath." },
  {
    name: "myth-vs-fact",
    blurb: "Myth versus fact: the claim, the correction, the source.",
  },
  {
    name: "news-recap",
    blurb: "A news recap: headlines and the facts behind them.",
  },
  {
    name: "story",
    blurb: "A story told in scenes, with a narrator and music.",
  },
  {
    name: "podcast",
    blurb: "A two-host podcast: a script in, a mastered episode out.",
  },
];

/** Guides, in reading order; the first is the index. */
const DOCS: Array<{ file: string; title: string; group: string }> = [
  { file: "GETTING_STARTED", title: "Getting started", group: "Use it" },
  { file: "CREATING_VIDEOS", title: "Creating videos", group: "Use it" },
  { file: "SERIES", title: "Series", group: "Use it" },
  { file: "PODCASTS", title: "Podcasts and audio", group: "Use it" },
  { file: "LOCAL_AI", title: "Local AI", group: "Use it" },
  { file: "VOICE_PROVIDERS", title: "Voice providers", group: "Use it" },
  { file: "MCP", title: "MCP", group: "Use it" },
  { file: "CLI", title: "Command line", group: "Use it" },
  { file: "STORYBOARD", title: "Storyboard", group: "Use it" },
  { file: "SCENES_AND_THEMES", title: "Scenes and themes", group: "Use it" },
  { file: "QUALITY", title: "Quality", group: "Use it" },
  { file: "TROUBLESHOOTING", title: "Troubleshooting", group: "Use it" },
  { file: "ARCHITECTURE", title: "Architecture", group: "Build on it" },
  {
    file: "CONTRIBUTING_PRESENTERS",
    title: "Contributing presenters",
    group: "Build on it",
  },
  {
    file: "CONTRIBUTING_SCENES",
    title: "Contributing scenes",
    group: "Build on it",
  },
  { file: "FEATURES", title: "Feature inventory", group: "Build on it" },
  { file: "LICENSING", title: "Licensing", group: "Build on it" },
];
const docNames = new Set(DOCS.map((d) => d.file));

const ICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#6d5dfc"/><rect x="8" y="9" width="16" height="14" rx="2" fill="none" stroke="#fff" stroke-width="2"/><path d="M13 13l7 3-7 3z" fill="#fff"/></svg>',
  );

const e = escapeHtml;

function layout(args: {
  title: string;
  description: string;
  /** Path of the page inside the site, for the canonical URL and the nav. */
  page: string;
  body: string;
  nav?: "home" | "gallery" | "showcase" | "mcp" | "docs";
  video?: boolean;
  /** An image that is the first thing on screen; the browser is told to fetch it early. */
  preload?: string;
}): string {
  const depth = args.page.split("/").length - 1;
  const root = depth === 0 ? "" : "../".repeat(depth);
  const url = SITE_URL + args.page.replace(/index\.html$/, "");
  const link = (href: string, label: string, key: string) =>
    `<a href="${root}${href}"${args.nav === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(args.title)}</title>
<meta name="description" content="${e(args.description)}">
<link rel="canonical" href="${e(url)}">
<link rel="icon" href="${ICON}">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Reel Studio">
<meta property="og:title" content="${e(args.title)}">
<meta property="og:description" content="${e(args.description)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(SITE_URL)}assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Reel Studio cartoons featuring a kitten in a cardboard box and a chick in a gift box.">
${args.video ? `<meta property="og:video" content="${e(new URL(`${PREVIEWS}/storytime-v3-2-${featured.id}.mp4`, SITE_URL).href)}">\n<meta property="og:video:type" content="video/mp4">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${root}style.css">
${args.preload ? `<link rel="preload" as="image" href="${e(args.preload)}" fetchpriority="high">` : ""}
</head>
<body class="${args.nav === "home" ? "landing" : "inside"}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="brand" href="${root}index.html"><span class="logo" aria-hidden="true"></span>Reel Studio</a>
  <nav aria-label="Main">
    ${link("gallery.html", "Gallery", "gallery")}
    <a href="${root}index.html#tutorial">Tutorial</a>
    ${link("showcase.html", "Showcase", "showcase")}
    ${link("docs/index.html", "Docs", "docs")}
    ${link("mcp.html", "AI agents", "mcp")}
    <a class="star-link" href="${REPO}">☆ Star on GitHub</a>
  </nav>
</header>
<main id="main">
${args.body}
</main>
<footer class="foot">
  <p>Reel Studio is free software (MIT). This site has no analytics. YouTube connects only when you choose to watch.</p>
  <p><a href="${REPO}">Source</a> · <a href="${REPO}/issues">Issues</a> · <a href="${root}docs/LICENSING.html">Licensing</a> · <a href="${REPO}/blob/main/SECURITY.md">Security</a></p>
</footer>
<script src="${root}site.js" defer></script>
</body>
</html>
`;
}

/** A code block with a Copy button (the script adds the behaviour). */
function codeBlock(code: string, label = "Copy"): string {
  return `<div class="code"><button type="button" class="copy" data-copy>${label}</button><pre><code>${e(code)}</code></pre></div>`;
}

const worlds = [
  {
    id: "the-shortcut",
    title: "The Shortcut",
    prompt: "Follow Pip through six locations. Try moving a commuter into the path of the station crowd.",
  },
  {
    id: "one-small-push",
    title: "One Small Push",
    prompt: "Watch Kit trade a runaway pendulum for a cup of coffee. Change the weight of the cup and watch the wrists.",
  },
];

function illustratedWorlds(defer = false): string {
  const films = worlds.map(({id, title, prompt}) => `
    <article class="world-film">
      <video width="960" height="540" controls playsinline preload="none"
        ${defer?"data-poster":"poster"}="assets/${id}.jpg" src="${PREVIEWS}/worlds-v3-1-${id}.mp4" aria-label="${title}"></video>
      <div>
        <h3>${title}</h3>
        <p>${prompt}</p>
        <a download="${id}.json" href="data:application/json;base64,${readFileSync(`examples/series/storyboards/${id}.json`, "base64")}">Download ${title} JSON ↓</a>
        <a href="${MEDIA}/worlds-v3-1-${id}.mp4">Download full MP4 ↓</a>
      </div>
    </article>`).join("");
  return `
<section class="band worlds" id="illustrated-worlds">
  <p class="eyebrow">Illustrated worlds · v3.1</p>
  <h2>Direct the handoff</h2>
  <p>Watch the fingers close around a ball or cup. Open either storyboard in <strong>Series → New episode</strong> to change the action, cast or camera.</p>
  <div class="world-films">${films}</div>
  <p><a href="docs/SERIES.html#stage-a-handoff">Stage your own handoff</a> · <a href="docs/SERIES.html#illustrated-worlds">Start with JSON or MCP</a></p>
</section>`;
}

const cartoons = [
  {id:"they-need-the-box",title:"They Need the Box",poster:"they-need-the-box",hook:"An $80 cat bed. A free box. One very picky customer.",
    edit:"Try a different punchline or switch to portrait. The starter uses local Kokoro voices, so the delivery differs from the recorded demo."},
  {id:"extra-foam",title:"Extra Foam",poster:"extra-foam-cast",hook:"Did my coffee just purr?",
    edit:"Make the kitten jump farther. In the final shot, change the horizontal speed of its hop."},
  {id:"special-delivery",title:"Special Delivery",poster:"special-delivery",hook:"An alarm clock with a beak.",
    edit:"Change the punchline. Swap the chick for a panda, then adjust the timing of the reveal."},
];

const featured = cartoons[0];

function filmActions(id: string): string {
  return `<div class="film-actions"><a href="storyboards/${id}.json" download="${id}.json">Download JSON ↓</a>
    <a href="${MEDIA}/storytime-v3-2-${id}.mp4">1080p MP4 ↓</a>
    <button type="button" data-share="${id}" hidden>Share ↗</button></div>`;
}

function storytime(films = cartoons): string {
  return `<section class="band premieres" id="storytime">
  <p class="eyebrow">Storytime · Animated shorts</p>
  <h2>Give the story a different ending.</h2>
  <p>Play a short, then open its storyboard in <strong>Series → New episode</strong>. The cast, voices, camera cuts and physics are all in the file.</p>
  <div class="world-films">${films.map(({id,title,poster,hook,edit})=>`
    <article class="world-film cartoon" id="${id}">
      <video controls playsinline preload="none" data-poster="assets/${poster}.webp" width="960" height="540" aria-label="${title}" src="${PREVIEWS}/storytime-v3-2-${id}.mp4">
        <track kind="captions" src="assets/${id}.vtt" srclang="en" label="English">
      </video>
      <div><h3>${title}</h3><strong>${hook}</strong><p>${edit}</p>
      ${filmActions(id)}</div>
    </article>`).join("")}</div>
  <p><a href="docs/SERIES.html#storytime-cartoons">Direct your first cartoon →</a> · <a href="https://www.youtube.com/playlist?list=${playlist}">Reels and tutorials on YouTube ↗</a></p>
</section>`;
}

function landing(): string {
  const tiles = GALLERY.filter(({ name }) => storyboard(name).json.format === "9:16")
    .map(
      ({ name }) =>
        `<a class="tile" href="gallery.html#${name}"><img src="${poster(`gallery-${name}.jpg`, "")}" alt="" width="320" height="568" loading="lazy" decoding="async"><span>${e(storyboardTitle(name))}</span></a>`,
    )
    .join("");
  return `
<section class="hero">
  <div class="hero-text">
    <a class="eyebrow release" href="${REPO}/releases/latest">Reel Studio v${pkg.version} <span>✦</span> Free &amp; open source</a>
    <h1>Make your<br>story <em>move.</em></h1>
    <p class="lead">Turn a script into a narrated cartoon, a YouTube Short or a podcast on your computer. No account or API key required. Add your own branding if you like.</p>
    <p class="cta"><a class="button" href="gallery.html#try">Try a line for free →</a> <a class="button ghost" href="#try-it">Get Reel Studio</a></p>
    <div class="hero-links"><a class="install" href="#tutorial">Watch the 2-minute walkthrough</a> · <a class="install" href="#storytime">Remix a cartoon</a></div>
  </div>
  <article class="demo-reel" id="${featured.id}">
  <div class="screen">
    <video class="hero-video" width="1152" height="648" controls playsinline preload="none" poster="assets/${featured.poster}.webp" aria-label="${featured.title}" src="${PREVIEWS}/storytime-v3-2-${featured.id}.mp4">
      <track kind="captions" src="assets/${featured.id}.vtt" srclang="en" label="English">
    </video>
    <button class="premiere" type="button" hidden>▶ Play cartoon <span>0:17</span></button>
  </div>
  <div class="scene-track" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="film-info">
    <h2>${featured.title}</h2>
    <p>${featured.hook}</p>
    ${filmActions(featured.id)}
  </div>
  </article>
</section>

${storytime(cartoons.slice(1))}

${tutorial()}

<section class="voice-pair">
  <div><p class="eyebrow">Optional · Local narration</p><h2>Find a voice for your cast.</h2>
  <p>Start with the included Kokoro voices. For a voice you own or have permission to use, connect a local <a href="https://github.com/mohitkale/voiceforge/blob/main/docs/REEL_STUDIO.md">VoiceForge server</a>.</p></div>
  <a class="button" href="https://mohitkale.github.io/voiceforge/">Hear VoiceForge samples ↗</a>
</section>

${illustratedWorlds(true)}

<section class="band examples">
  <p class="eyebrow">Made with Reel Studio</p>
  <h2>Pick a short to remix</h2>
  <p><a href="${PREVIEWS}/hero.mp4">Watch three formats side by side</a>, download a <a href="${REPO}/tree/main/examples/storyboards">storyboard</a> and swap in your words.</p>
  <div class="tiles">${tiles}</div>
  <p><a href="gallery.html#geo-stories">Explore six Geo Stories</a> · <a href="gallery.html#video-examples">All twelve, with their storyboards</a> · <a href="showcase.html">Thirty more, across ten niches</a></p>
</section>

<section class="band process">
  <p class="eyebrow">Under the hood</p>
  <h2>How it works</h2>
  <ol class="steps">
    <li><h3>Write the story</h3>Paste a script or start with two quiz rows. An AI assistant can also draft your <a href="docs/STORYBOARD.html">storyboard</a>.</li>
    <li><h3>Direct the scene</h3>Pick a voice, add motion and check your captions. Scrub through the preview to fine-tune the timing.</li>
    <li><h3>Export locally</h3>Save a vertical, square or widescreen MP4. For podcasts, take the finished audio as MP3 or WAV.</li>
  </ol>
  <p><a href="assets/how-it-works.svg">View the production diagram ↗</a></p>
</section>

${quickstart(codeBlock)}

<section class="band">
  <h2>Use it from your agent</h2>
  <p>“Make a short promo for my website.” <a href="docs/SERIES.html#website-to-promo">Start with your landing page</a>, review the script and choose portrait or widescreen.</p>
  <p>Add the server to Claude Code, Cursor, Codex or any MCP client and ask for a video.</p>
  ${codeBlock("claude mcp add reel-studio -- node /path/to/reel-studio/bin/reel-studio.mjs mcp")}
  <p><a href="mcp.html">Setup for each client</a>, including what has and has not been checked.</p>
</section>

<section class="band">
  <h2>Local first</h2>
  <div class="table-wrap"><table>
    <thead><tr><th>Step</th><th>Runs on your computer</th><th>Optional cloud</th></tr></thead>
    <tbody>
      <tr><td>Writing the storyboard</td><td>You, Ollama, LM Studio, llama.cpp</td><td>Gemini, OpenAI</td></tr>
      <tr><td>Voice</td><td>Kokoro</td><td>ElevenLabs, Cartesia</td></tr>
      <tr><td>Video, captions, music</td><td>Always local</td><td>None</td></tr>
      <tr><td>Stock footage</td><td>Your uploads</td><td>Pexels, Pixabay, Unsplash</td></tr>
    </tbody>
  </table></div>
  <p>Projects and outputs stay on your machine; a provider sees data only if you turn it on.</p>
</section>

<section class="band">
  <h2>What can I animate?</h2>
  <p>Try a chart, code walkthrough or Stickman skit. Add your own clips, or <a href="docs/SERIES.html#physics-and-reactions">use physics</a> to knock over a tower and make a character jump. Reel Studio makes motion graphics. Talking avatars and AI-generated footage are outside its scope.</p>
</section>

<section class="band join">
  <h2>Join in</h2>
  <p>Build a new scene, share a storyboard or help another creator get started.</p>
  <p class="cta"><a class="button" href="${REPO}">Star on GitHub</a> <a class="button ghost" href="${REPO}/fork">Fork it</a> <a class="button ghost" href="${REPO}/blob/main/CONTRIBUTING.md">How to contribute</a></p>
  <p><a href="docs/CONTRIBUTING_SCENES.html">Add a scene or storyboard</a> or see what changed in the <a href="${REPO}/releases/latest">latest release</a>.</p>
</section>`;
}

const storyboards = new Map<
  string,
  { raw: string; json: Record<string, unknown> }
>();
function storyboard(name: string) {
  let found = storyboards.get(name);
  if (!found) {
    const raw = readFileSync(
      path.resolve("examples/storyboards", `${name}.json`),
      "utf8",
    );
    found = { raw, json: JSON.parse(raw) as Record<string, unknown> };
    storyboards.set(name, found);
  }
  return found;
}
function storyboardTitle(name: string): string {
  return String(storyboard(name).json.title ?? name);
}

function gallery(): string {
  const cards = GALLERY.map(({ name, blurb }) => {
    const { raw, json } = storyboard(name);
    const isPodcast = json.kind === "podcast";
    const scenes = Array.isArray(json.scenes)
      ? json.scenes.length
      : Array.isArray(json.turns)
        ? json.turns.length
        : 0;
    const format = isPodcast ? "audio" : String(json.format ?? "9:16");
    const portrait = format === "9:16";
    const media = isPodcast
      ? `<audio controls preload="none" src="${PREVIEWS}/gallery-podcast.mp3" aria-label="${e(storyboardTitle(name))}"></audio>`
      : `<video controls preload="none" playsinline poster="${poster(`gallery-${name}.jpg`, "")}" src="${PREVIEWS}/gallery-${name}.mp4" class="${portrait ? "portrait" : format === "1:1" ? "square" : "wide"}" aria-label="${e(storyboardTitle(name))}"></video>`;
    return `
<article class="card" id="${name}">
  <div class="card-media">${media}</div>
  <div class="card-body">
    <h2>${e(storyboardTitle(name))}</h2>
    <p class="meta">${isPodcast ? "Podcast" : "Video"} · ${e(format)} · ${scenes} ${isPodcast ? "turns" : "scenes"}</p>
    <p>${e(blurb)}</p>
    <details open>
      <summary>Its storyboard (JSON)</summary>
      <div class="code"><button type="button" class="copy" data-copy>Copy</button><pre tabindex="0" aria-label="Storyboard JSON for ${e(storyboardTitle(name))}"><code>${e(raw.trim())}</code></pre></div>
      <p><a href="${REPO}/blob/main/examples/storyboards/${name}.json">Raw file on GitHub</a></p>
    </details>
  </div>
</article>`;
  }).join("\n");
  return `
<section class="page-head">
  <h1>Gallery</h1>
  <p class="lead"><a href="#try">Try a line</a> · <a href="#storytime">Storytime cartoons</a> · <a href="#illustrated-worlds">Illustrated worlds</a> · <a href="#geo-stories">Six Geo Stories</a> · <a href="#video-examples">Twelve video and podcast examples</a></p>
</section>
${linePreview()}
<section class="band">
  <p class="eyebrow">Website to promo</p>
  <h2>Turn your landing page into a product tour.</h2>
  <p>Paste your page in Studio. Zoom in on a tool and show the result using an example from your page. Review the script and export narrated portrait and widescreen videos on your computer.</p>
  <p><a href="docs/SERIES.html#website-to-promo">Try it with your website →</a></p>
</section>
${storytime()}
${illustratedWorlds()}
${geoGallery(OUT)}
<h2 id="video-examples">Videos and podcasts</h2>
<div class="cards">
${cards}
</div>`;
}

const CLIENTS: Array<{
  name: string;
  where: string;
  snippet: string;
  lang: string;
}> = [
  {
    name: "Claude Code",
    where: "run once in a terminal",
    lang: "bash",
    snippet:
      "claude mcp add reel-studio -- node /path/to/reel-studio/bin/reel-studio.mjs mcp",
  },
  {
    name: "Claude Desktop, Cursor, Windsurf, Gemini CLI",
    where: "an mcpServers object in the client's MCP settings file",
    lang: "json",
    snippet: JSON.stringify(
      {
        mcpServers: {
          "reel-studio": {
            command: "node",
            args: ["/path/to/reel-studio/bin/reel-studio.mjs", "mcp"],
          },
        },
      },
      null,
      2,
    ),
  },
  {
    name: "Codex CLI",
    where: "~/.codex/config.toml",
    lang: "toml",
    snippet:
      '[mcp_servers.reel-studio]\ncommand = "node"\nargs = ["/path/to/reel-studio/bin/reel-studio.mjs", "mcp"]',
  },
  {
    name: "VS Code",
    where: ".vscode/mcp.json",
    lang: "json",
    snippet: JSON.stringify(
      {
        servers: {
          "reel-studio": {
            type: "stdio",
            command: "node",
            args: ["/path/to/reel-studio/bin/reel-studio.mjs", "mcp"],
          },
        },
      },
      null,
      2,
    ),
  },
];

interface NicheEntry {
  file: string;
  niche: string;
  nicheTitle: string;
  title: string;
  format: string;
  theme: string;
  voice: string;
  style: string;
  presenter: string | null;
  sources: string[];
  brief: string;
}

/** The niche showcase wall (roadmap L8): thirty videos, each with its storyboard and how to make it again. */
function showcasePage(): string {
  const index = JSON.parse(
    readFileSync(path.resolve("examples/niches.json"), "utf8"),
  ) as {
    niches: Record<string, string>;
    entries: NicheEntry[];
  };
  const card = (entry: NicheEntry) => {
    const name = entry.file.replace(/\.json$/, "");
    const raw = readFileSync(
      path.resolve("examples/niches", entry.file),
      "utf8",
    );
    const json = JSON.parse(raw) as {
      scenes: unknown[];
      sources?: Array<{ title: string; url: string }>;
    };
    const cli = `node bin/reel-studio.mjs render examples/niches/${entry.file} -o ${name}.mp4 --quality standard`;
    const mcp = `Call create_video with the storyboard in examples/niches/${entry.file}.`;
    const shape =
      entry.format === "9:16"
        ? "portrait"
        : entry.format === "1:1"
          ? "square"
          : "wide";
    const sources = (json.sources ?? [])
      .map((s) => `<li><a href="${e(s.url)}">${e(s.title)}</a></li>`)
      .join("");
    return `
<article class="card" id="${name}">
  <div class="card-media"><video controls preload="none" playsinline poster="${poster(`niche-${name}.jpg`, "")}" src="${PREVIEWS}/niche-${name}.mp4" class="${shape}" aria-label="${e(entry.title)}"></video></div>
  <div class="card-body">
    <h3>${e(entry.title)}</h3>
    <p class="meta">${e(entry.format)} · ${json.scenes.length} scenes · ${e(entry.theme)} theme · voice ${e(entry.voice)}, ${e(entry.style)}${entry.presenter ? ` · presenter ${e(entry.presenter)}` : ""}</p>
    <p>${e(entry.brief)}</p>
    <details>
      <summary>Make this video yourself</summary>
      <p>The brief the storyboard was written from is the paragraph above. To render the storyboard as it is:</p>
      ${codeBlock(cli)}
      <p>Or with an agent that has the MCP server:</p>
      ${codeBlock(mcp)}
    </details>
    <details>
      <summary>Its storyboard (JSON)</summary>
      <div class="code"><button type="button" class="copy" data-copy>Copy</button><pre tabindex="0" aria-label="Storyboard JSON for ${e(entry.title)}"><code>${e(raw.trim())}</code></pre></div>
    </details>
    ${sources ? `<details><summary>Sources</summary><ul>${sources}</ul></details>` : `<p class="meta">A sample with no factual claims, so no sources.</p>`}
  </div>
</article>`;
  };
  const sections = Object.entries(index.niches)
    .map(
      ([id, title]) => `
<section class="band" id="niche-${id}">
  <h2>${e(title)}</h2>
  <div class="cards">${index.entries
    .filter((x) => x.niche === id)
    .map(card)
    .join("\n")}</div>
</section>`,
    )
    .join("\n");
  return `
<section class="page-head">
  <h1>Showcase</h1>
  <p class="lead">Thirty videos across ten kinds of channel, each with the storyboard that made it and the command to make it again. The storyboards were written by an AI model from a short brief; the voice, scenes, captions, music and video were made on a computer, the same way every time.</p>
  <p>Factual videos cite their sources and were checked against them. Sample products are fictional and say so. Nothing here is financial or medical advice.</p>
</section>
${sections}`;
}

function mcpPage(): string {
  const blocks = CLIENTS.map(
    (c) => `
<section class="band">
  <h2>${e(c.name)}</h2>
  <p>${e(c.where)}</p>
  ${codeBlock(c.snippet)}
</section>`,
  ).join("\n");
  return `
<section class="page-head">
  <h1>Use Reel Studio from your agent</h1>
  <p class="lead">Add the server, then ask your agent for a video. The first call finds a studio engine on your computer or starts one in the background. Nothing else to set up, no token, nothing leaves the machine unless you turn a cloud provider on.</p>
  <p>Replace <code>/path/to/reel-studio</code> with where you cloned the repository. Reel Studio isn't published on npm. The <code>reel-studio</code> package there belongs to a different project.</p>
</section>
${blocks}
<section class="band">
  <h2>What has been checked</h2>
  <p>The server itself was run with the MCP SDK's stdio client on macOS (17 Nov 2026). The configuration shapes above come from each client's own documentation, and <strong>none of them has been run against a real install of that client yet</strong>. If one does not work for you, <a href="${REPO}/issues">please open an issue</a> with what the client printed.</p>
  <p>Eight core tools are on by default: create_video, create_podcast, get_job, list_options, list_videos, open_studio, review_video and revise_video. The rest are opt-in. <a href="docs/MCP.html">Full MCP guide</a>.</p>
</section>`;
}

/** Maps a link in a guide to where it lives on the site, or on GitHub when the site has no such page. */
function docLink(from: string) {
  return (href: string): string => {
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    const [target, hash = ""] = href.split("#");
    const suffix = hash ? `#${hash}` : "";
    const resolved = path.posix.normalize(path.posix.join("docs", target!));
    const mdName = /^docs\/([A-Z_]+)\.md$/.exec(resolved)?.[1];
    if (mdName && docNames.has(mdName)) return `${mdName}.html${suffix}`;
    if (resolved === "docs/README.md") return `index.html${suffix}`;
    if (resolved === "README.md") return `../index.html${suffix}`;
    if (/\.(png|jpe?g|gif|svg|webp)$/.test(resolved) && from)
      return `https://raw.githubusercontent.com/mohitkale/reel-studio/main/${resolved}`;
    return `${REPO}/blob/main/${resolved}${suffix}`;
  };
}

function docsSidebar(current: string): string {
  const groups = ["Use it", "Build on it"];
  return `<nav class="side" aria-label="Guides">
${groups
  .map(
    (g) =>
      `<h2>${g}</h2><ul>${DOCS.filter((d) => d.group === g)
        .map(
          (d) =>
            `<li><a href="${d.file}.html"${d.file === current ? ' aria-current="page"' : ""}>${e(d.title)}</a></li>`,
        )
        .join("")}</ul>`,
  )
  .join("\n")}
</nav>`;
}

function docPage(file: string, title: string): string {
  const md = readFileSync(path.resolve("docs", `${file}.md`), "utf8");
  const description = (
    /^[A-Za-z][^\n#|`>-].{40,}/m.exec(md.replace(/^#.*\n/, ""))?.[0] ?? title
  ).slice(0, 200);
  return layout({
    title: `${title} · Reel Studio`,
    description,
    page: `docs/${file}.html`,
    nav: "docs",
    body: `<div class="doc-layout">${docsSidebar(file)}<article class="doc">${renderMarkdown(md, { link: docLink(file) })}<p class="edit"><a href="${REPO}/edit/main/docs/${file}.md">Edit this page on GitHub</a></p></article></div>`,
  });
}

function docsIndex(): string {
  const md = readFileSync(path.resolve("docs/README.md"), "utf8");
  return layout({
    title: "Documentation · Reel Studio",
    description:
      "Guides for making videos and podcasts, using Reel Studio from an agent, and building on it.",
    page: "docs/index.html",
    nav: "docs",
    body: `<div class="doc-layout">${docsSidebar("")}<article class="doc">${renderMarkdown(md, { link: docLink("README") })}</article></div>`,
  });
}

function write(rel: string, content: string): void {
  const file = path.join(OUT, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

/** Fails the build when a page links to a page, file or heading on this site that does not exist. */
function checkLinks(): void {
  const pages = readdirSync(OUT, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".html"));
  const ids = new Map<string, Set<string>>();
  const html = new Map<string, string>();
  for (const page of pages) {
    const text = readFileSync(path.join(OUT, page), "utf8");
    html.set(page, text);
    ids.set(
      page,
      new Set([...text.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!)),
    );
  }
  const broken: string[] = [];
  for (const [page, text] of html) {
    for (const m of text.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const href = m[1]!;
      if (/^(https?:|mailto:|data:)/.test(href)) continue;
      const [target, hash] = href.split("#");
      const file = target
        ? path.posix.normalize(
            path.posix.join(path.posix.dirname(page), target),
          )
        : page;
      if (!existsSync(path.join(OUT, file))) {
        broken.push(`${page}: ${href} (no such file)`);
      } else if (hash && file.endsWith(".html") && !ids.get(file)?.has(hash)) {
        broken.push(`${page}: ${href} (no such heading)`);
      }
    }
  }
  if (broken.length) {
    console.error(`Broken links on the site:\n${broken.join("\n")}`);
    process.exit(1);
  }
}

function main(): void {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  cpSync(path.resolve("site"), OUT, { recursive: true });
  if (PREVIEW_DIR)
    cpSync(path.resolve(PREVIEW_DIR), path.join(OUT, "previews"), { recursive: true });
  for(const {id} of cartoons) {
    cpSync(path.resolve(`examples/series/storyboards/${id}.json`),path.join(OUT,"storyboards",id+".json"));
  }
  cpSync(path.resolve("src/series/compose/physics.js"), path.join(OUT, "assets/physics.js"));
  cpSync(
    path.resolve("docs/assets/how-it-works.svg"),
    path.join(OUT, "assets/how-it-works.svg"),
  );
  if (POSTER_DIR)
    cpSync(path.resolve(POSTER_DIR), path.join(OUT, "media"), {
      recursive: true,
    });

  write(
    "index.html",
    layout({
      title: "Reel Studio · Free, open-source cartoon and short video maker",
      description:
        "Make cartoons, YouTube Shorts and podcasts locally. Watch They Need the Box, download the storyboard or try a line in your browser for free.",
      page: "index.html",
      body: landing(),
      nav: "home",
      video: true,
      preload: `assets/${featured.poster}.webp`,
    }),
  );
  write(
    "gallery.html",
    layout({
      title: "Gallery · Reel Studio",
      description:
        "Play six Geo Stories, download their storyboards and explore twelve more video and podcast examples.",
      page: "gallery.html",
      body: gallery(),
      nav: "gallery",
    }),
  );
  write(
    "showcase.html",
    layout({
      title: "Showcase · Reel Studio",
      description:
        "Thirty videos across ten niches, each with its storyboard JSON and the command that makes it again.",
      page: "showcase.html",
      body: showcasePage(),
      nav: "showcase",
    }),
  );
  write(
    "mcp.html",
    layout({
      title: "Use Reel Studio from your agent · Reel Studio",
      description:
        "Add the Reel Studio MCP server to Claude Code, Cursor, Codex, VS Code and other clients and ask for a video.",
      page: "mcp.html",
      body: mcpPage(),
      nav: "mcp",
    }),
  );
  write("docs/index.html", docsIndex());
  for (const d of DOCS) write(`docs/${d.file}.html`, docPage(d.file, d.title));
  const pages = [
    "index.html",
    "gallery.html",
    "showcase.html",
    "mcp.html",
    "docs/index.html",
    ...DOCS.map((d) => `docs/${d.file}.html`),
  ];
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE_URL}${p.replace(/index\.html$/, "")}</loc></url>`).join("\n")}\n</urlset>\n`,
  );
  write(
    "robots.txt",
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`,
  );
  write(".nojekyll", "");
  checkLinks();
  const count = readdirSync(OUT, { recursive: true }).filter((f) =>
    String(f).endsWith(".html"),
  ).length;
  console.log(
    `Wrote ${count} pages to ${path.relative(".", OUT)}/ (previews from ${PREVIEWS}).`,
  );
  if (!existsSync(path.resolve("site/assets/og.png")))
    console.warn(
      "site/assets/og.png is missing: link previews will have no image.",
    );
}

main();
