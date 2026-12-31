/**
 * `npm run site:build`: the project website (roadmap L3), written to `dist/site/`.
 *
 *   npm run site:build [-- --media-base <url> --site-url <url> --preview-dir <dir>]
 *
 * Pages: the landing page, showcase, explainer templates, the gallery (video and its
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

import { premiere, cartoons as shorts, routines, worlds as actionWorlds, cinematic, formats, films, type Film } from "../src/site/films";
import lengths from "../src/site/preview-lengths.json";
import { stickExamples } from "../src/series/stick-examples";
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
  const social = ["showcase","gallery","mcp"].includes(args.nav ?? "") ? "-" + args.nav : "";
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
<meta property="og:image" content="${e(SITE_URL)}assets/og${social}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(args.title)} with frames from Reel Studio films.">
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

function illustratedWorlds(): string {
  const films = worlds.map(({id, title, prompt}) => `
    <article class="world-film">
      <video width="960" height="540" controls playsinline preload="none"
        loading="lazy" poster="assets/${id}.jpg" src="${PREVIEWS}/worlds-v3-1-${id}.mp4" aria-label="${title}"><track kind="captions" src="assets/${id}.vtt" srclang="en" label="English"></video>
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
      <video controls playsinline preload="none" loading="lazy" poster="assets/${poster}.webp" width="960" height="540" aria-label="${title}" src="${PREVIEWS}/storytime-v3-2-${id}.mp4">
        <track kind="captions" src="assets/${id}.vtt" srclang="en" label="English">
      </video>
      <div><h3>${title}</h3><strong>${hook}</strong><p>${edit}</p>
      ${filmActions(id)}</div>
    </article>`).join("")}</div>
  <p><a href="docs/SERIES.html#storytime-cartoons">Direct your first cartoon →</a> · <a href="https://www.youtube.com/playlist?list=${playlist}">Reels and tutorials on YouTube ↗</a></p>
</section>`;
}

function landing(): string {
  const tiles = films.filter(f => f.format === "9:16" && !f.watchOnly && f.id !== "they-need-the-box-portrait")
    .map(({ id, poster, title }) => `<a class="tile" href="gallery.html#${id}"><img src="assets/${poster}" alt="" width="320" height="568" loading="lazy" decoding="async"><span>${e(title)}</span></a>`)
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

${illustratedWorlds()}

<section class="band examples">
  <p class="eyebrow">Made with Reel Studio</p>
  <h2>Pick a short to remix</h2>
  <p><a href="${PREVIEWS}/hero.mp4">Watch three formats side by side</a>, download a <a href="${REPO}/tree/main/examples/storyboards">storyboard</a> and swap in your words.</p>
  <div class="tiles">${tiles}</div>
  <p><a href="gallery.html#geo-stories">Explore six Geo Stories</a> · <a href="gallery.html#video-examples">All twelve, with their storyboards</a> · <a href="showcase.html">Watch the showcase</a> · <a href="explainers.html">30 explainer templates</a></p>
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

function lengthLabel(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,"0")}`;
}

function boardTools(file: string, title: string) {
  return `<div class="board-tools"><a href="storyboards/${file}.json" download="${file}.json" aria-label="Download ${e(title)} storyboard">Download JSON ↓</a>
    <button type="button" hidden data-board>Copy JSON</button></div>`;
}

function player(id: string, title: string, file: string, image: string, format: string, seconds: number, captions = false, featuredFilm = false) {
  const [width, height] = format.split(":");
  return `<div class="screen">
    <video controls playsinline preload="none" aria-label="${e(title)}" style="aspect-ratio:${width}/${height}" poster="${image}" src="${PREVIEWS}/${file}">${captions ?
      `<track kind="captions" src="assets/${id}.vtt" srclang="en" label="English">` : ""}</video>
    <button type="button" hidden class="film-play" aria-label="Play ${e(title)}"><span>▶${featuredFilm ? ' Play<span> cartoon</span>' : ""}</span></button>
    <span class="length">${lengthLabel(seconds)}</span>
  </div>`;
}

function filmCard(f: Film, large = false) {
  const {id, title, format, source, poster: image, duration, hook, captions, watchOnly, note} = f;
  return `<article id="${id}" class="film${large ? " spotlight" : ""}">
    ${player(id, title, source, "assets/"+image, format, duration, captions, large)}
    ${large ? '<div aria-hidden="true" class="scene-track"><i></i><i></i><i></i><i></i></div>' : ""}
    <div class="film-copy">
      <div class="film-title"><h3>${e(title)}</h3><span>${format}</span></div>
      <p>${e(hook)}</p>
      <div class="options">
        ${watchOnly ? '<strong>Watch only</strong>' : `<a class="remix" aria-label="Remix ${e(title)}" href="storyboards/${id}.json" download="${id}.json">⇄ Remix</a>`}
        <details><summary>How it was made</summary>
          ${note ? `<p>${e(note)}</p>` : ""}
          ${watchOnly ? "" : `<p>Open the storyboard in <strong>Series → New episode</strong> to change the story, timing or camera.</p>
           <button type="button" hidden data-board>Copy JSON</button>`}
          <a href="${MEDIA}/${source}">Download MP4 ↓</a>
          <button type="button" hidden data-share="${id}">Share ↗</button>
        </details>
      </div>
    </div>
  </article>`;
}

const grid = (items: Film[], variant = "") =>
  `<div class="film-grid ${variant}">${items.map(f => filmCard(f)).join("")}</div>`;

function cartoonShelf(includeFeature = false) {
  return `<section class="shelf" id="storytime" data-kind="cartoons"><h2>Cartoons</h2>
    ${grid(shorts.slice(0,3))}
    ${grid(shorts.slice(3,6),"mixed")}
    ${grid(includeFeature ? [premiere,...shorts.slice(6)] : shorts.slice(6), includeFeature ? "" : "duo")}
    <a href="docs/SERIES.html#storytime-cartoons">Direct your first cartoon →</a>
  </section>`;
}
function actionShelf() {
  return `<section class="shelf" id="action" data-kind="action"><h2>Dance and action</h2>
    <div class="action-row">${filmCard(routines[0]!)}${filmCard(routines[1]!)}</div>
    <div id="illustrated-worlds">${grid(actionWorlds,"duo")}</div>
    <a href="docs/SERIES.html#stage-a-handoff">Stage a handoff →</a> · <a href="docs/SERIES.html#illustrated-worlds">Start with JSON or MCP</a>
  </section>`;
}
function portraitShelf(kind: string, title: string, items: Film[]) {
  return `<section class="shelf" id="${kind}" data-kind="${kind}"><h2>${title}</h2>${grid(items,"portraits")}</section>`;
}

const cinemaShelf = () => portraitShelf("cinematic","Cinematic",cinematic);
const formatShelf = () => portraitShelf("formats","Reels by format",formats);

const nicheIndex = JSON.parse(readFileSync(path.resolve("examples/niches.json"), "utf8")) as {
  niches: Record<string, string>;
  entries: NicheEntry[];
};
const nicheId = (entry: NicheEntry) => entry.file.replace(/\.json$/, "");

function showcasePage() {
  const legacy = [...nicheIndex.entries.map(nicheId), ...Object.keys(nicheIndex.niches).map(id => "niche-" + id)];
  const kinds = [["all","All films"],["cartoons","Cartoons"],["action","Dance and action"],["cinematic","Cinematic"],["formats","Reels by format"]];
  return `${legacy.map(id => `<a class="old-film" id="${id}" href="explainers.html#${id}">View this explainer template →</a>`).join("")}
  <section class="billboard">
    <div>
      <p class="eyebrow">Made with Reel Studio</p>
      <h1>See what you<br>can <em>make.</em></h1>
      <p class="lead">Make a complete video on your own computer, with animation, voice, music and captions.</p>
      <div class="cta"><a class="button" href="gallery.html#try">Try a line, no install →</a><a class="button ghost" href="index.html#try-it">Get Reel Studio</a></div>
    </div>
    ${filmCard(premiere,true)}
  </section>
  <div class="browse"><div class="filters" role="group" aria-label="Filter films" hidden>
    ${kinds.map(([kind,label])=>`<button type="button" aria-pressed="${kind==="all"}" data-filter="${kind}">${label}</button>`).join("")}
  </div><a href="explainers.html">30 explainer templates ↗</a></div>
  ${cartoonShelf()}${actionShelf()}${cinemaShelf()}${formatShelf()}
  <section class="band ideas"><h2>What could you make?</h2>
    ${[["five-stars","A shop promo"],["coffee-refill","A lesson"],["suitcase-holiday","A story"],["special-delivery","A joke"]].map(([id,label]) =>
      `<a class="button ghost" href="#${id}">${label} ↗</a>`).join("")}
  </section>`;
}

function gallery(): string {
  const cards = GALLERY.map(({ name, blurb }) => {
    const { json } = storyboard(name);
    const podcast = json.kind === "podcast";
    const items = podcast ? json.turns : json.scenes;
    const shape = podcast ? "Audio" : String(json.format ?? "9:16");
    const title = storyboardTitle(name);
    const file = "gallery-" + name;
    return `<article class="template" id="${name}">
      ${podcast ? `<audio controls preload="none" src="${PREVIEWS}/gallery-podcast.mp3" aria-label="${e(title)}"></audio>`
        : player(name,title,file+".mp4",poster(file+".jpg",""),shape,templateLength(file))}
      <div><h3>${e(title)}</h3><p>${e(blurb)}</p>
        <details><summary>How it was made</summary>
          <p>${e(shape)} · ${Array.isArray(items) ? items.length : 0} ${podcast ? "turns" : "scenes"}</p>
          ${boardTools(name,title)}
          <a href="${REPO}/blob/main/examples/storyboards/${name}.json">Read on GitHub</a>
        </details>
      </div>
    </article>`;
  }).join("");
  return `<section class="page-head">
    <p class="eyebrow">Remix a film</p>
    <h1>Give it your <em>own spin.</em></h1>
    <p class="lead">Pick a story. Choose <strong>Remix</strong> to download it, then open it in Series to change the cast, the voice or the ending.</p>
    <nav aria-label="Gallery sections" class="jump"><a href="#storytime">Cartoons</a><a href="#action">Dance and action</a><a href="#try">Try a line</a><a href="#cinematic">Cinematic</a><a href="#geo-stories">Geo Stories</a><a href="#video-examples">More templates</a></nav>
  </section>
  ${cartoonShelf(true)}${actionShelf()}${linePreview()}${cinemaShelf()}${geoGallery(OUT)}${formatShelf()}
  <section class="band"><p class="eyebrow">Website to promo</p>
    <h2>Turn your landing page into a product tour.</h2>
    <p>Paste your page in Studio. Zoom in on a tool and show the result. Review the script and export a portrait or widescreen video on your computer.</p>
    <a href="docs/SERIES.html#website-to-promo">Try it with your website →</a>
  </section>
  <section id="video-examples" class="shelf"><h2>Video and podcast templates</h2>
    <div class="templates">${cards}</div>
    <a href="explainers.html">See all 30 explainer templates →</a>
  </section>`;
}

function templateLength(key: string): number {
  const seconds = (lengths as Record<string, number>)[key];
  if (!seconds) throw new Error("Missing preview length for " + key);
  return seconds;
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

function watchFilms(root = "") {
  return `<a class="eyebrow return" href="${root}showcase.html"><img width="84" height="47" src="${root}assets/special-delivery.webp" alt="">${root ? "Watch the films →" : "← Back to Showcase"}</a>`;
}

function explainerPage(): string {
  const card = (entry: NicheEntry) => {
    const name = nicheId(entry);
    const json = JSON.parse(readFileSync(path.resolve("examples/niches", entry.file), "utf8")) as {
      scenes: unknown[];
      sources?: Array<{ title: string; url: string }>;
    };
    const cli = `node bin/reel-studio.mjs render examples/niches/${entry.file} -o ${name}.mp4 --quality standard`;
    const mcp = `Call create_video with the storyboard in examples/niches/${entry.file}.`;
    const sources = (json.sources ?? []).map(s => `<li><a href="${e(s.url)}">${e(s.title)}</a></li>`).join("");
    const file = "niche-" + name;
    return `<article class="template" id="${name}">
      ${player(name,entry.title,file+".mp4",poster(file+".jpg",""),entry.format,templateLength(file))}
      <div><h3>${e(entry.title)}</h3><p class="meta">${e(entry.format)} · ${json.scenes.length} scenes</p>
        <details><summary>How it was made</summary>
          ${boardTools(name,entry.title)}
          <p>${e(entry.brief)}</p>
          <p>Theme ${e(entry.theme)} · Voice ${e(entry.voice)}, ${e(entry.style)}${entry.presenter ? " · Presenter " + e(entry.presenter) : ""}</p>
          <p>From a terminal</p>${codeBlock(cli)}
          <p>With an agent</p>${codeBlock(mcp)}
          ${sources ? `<h4>Sources</h4><ul>${sources}</ul>` : "<p>A fictional sample with no factual claims.</p>"}
        </details>
      </div></article>`;
  };
  const groups = Object.entries(nicheIndex.niches);
  return `<section class="page-head">
    ${watchFilms()}
    <h1>Explainer <em>templates.</em></h1>
    <p class="lead">Start with one of 30 short videos. Open “How it was made” for the brief, storyboard and sources.</p>
    <p>AI wrote the storyboards from short briefs. Reel Studio made the videos locally. Factual videos were checked against their sources. Sample products are fictional. Nothing here is financial or medical advice.</p>
    <nav class="jump" aria-label="Explainer topics">${groups.map(([id,title]) => `<a href="#niche-${id}">${e(title)}</a>`).join("")}</nav>
  </section>${groups.map(([id,title]) => `<section class="shelf" id="niche-${id}">
    <h2>${e(title)}</h2><div class="templates">${nicheIndex.entries.filter(x => x.niche === id).map(card).join("")}</div>
  </section>`).join("")}`;
}

function mcpPage(): string {
  const blocks = CLIENTS.map(c =>
    `<details class="client"><summary>${e(c.name)}</summary><p>${e(c.where)}</p>${codeBlock(c.snippet)}</details>`,
  ).join("");
  return `<section class="billboard agent">
    <div>
      <p class="eyebrow">Reel Studio for AI agents</p>
      <h1>Start with a <em>sentence.</em></h1>
      <blockquote>“Make a short cartoon about Kai ordering an alarm clock. A chick pops out of the gift box. End with ‘Quick! Hit the snooze button!’”</blockquote>
      <p>Your agent writes the storyboard. Reel Studio draws the scenes, adds voices and exports the video on your computer.</p>
      <a class="button" href="#setup">Connect your agent ↓</a>
    </div>
    ${filmCard(premiere,true)}
  </section>
  <section id="setup" class="shelf"><h2>Choose your app</h2>
    <p>Add the MCP server. The first call finds Reel Studio on your computer or starts it in the background. No token is needed for this local setup. Cloud providers are optional.</p>
    <p>Replace <code>/path/to/reel-studio</code> with the folder where you cloned the repository. Reel Studio isn't published on npm. The <code>reel-studio</code> package there belongs to a different project.</p>
    ${blocks}
  </section>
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
    body: `<div class="doc-layout">${docsSidebar(file)}<article class="doc">${watchFilms("../")}${renderMarkdown(md, { link: docLink(file) })}<p class="edit"><a href="${REPO}/edit/main/docs/${file}.md">Edit this page on GitHub</a></p></article></div>`,
  });
}

function docPaths() {
  const paths = [
    ["GETTING_STARTED.html","Make your first video","they-need-the-box.webp"],
    ["SERIES.html#storytime-cartoons","Direct a cartoon","extra-foam-cast.webp"],
    ["SERIES.html","Start a series","one-small-push.jpg"],
    ["../mcp.html","Use an AI agent","special-delivery.webp"],
  ];
  return `<nav class="doc-paths" aria-label="Where to start">${paths.map(([href,title,image]) =>
    `<a href="${href}"><img width="400" height="225" alt="" src="../assets/${image}"><span>${title} →</span></a>`).join("")}</nav>`;
}

function docsIndex(): string {
  const md = readFileSync(path.resolve("docs/README.md"), "utf8");
  const content = renderMarkdown(md, { link: docLink("README") });
  return layout({
    title: "Documentation · Reel Studio",
    description:
      "Guides for making videos and podcasts, using Reel Studio from an agent, and building on it.",
    page: "docs/index.html",
    nav: "docs",
    body: `<div class="doc-layout">${docsSidebar("")}<article class="doc">${content.replace("</h1>", "</h1>" + docPaths())}</article></div>`,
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
  for (const {id, watchOnly} of films) {
    if (watchOnly) continue;
    const target = path.join(OUT, "storyboards", id+".json");
    const voiced = stickExamples.find(item => item.id === id+"-voiced");
    const original = id === "they-need-the-box-portrait" ? "they-need-the-box" : id;
    const file = path.resolve("examples/series/storyboards", original+".json");
    if (voiced) write("storyboards/"+id+".json", JSON.stringify(voiced.board,null,2));
    else if (id === "they-need-the-box-portrait" || id === "last-bean") {
      const board = JSON.parse(readFileSync(file, "utf8"));
      if (id === "last-bean") Object.assign(board,{music:"auto", captions:"off"});
      else {
        board.format = "9:16";
        board.pack.world.portrait = "fill";
      }
      write("storyboards/"+id+".json", JSON.stringify(board,null,2));
    } else cpSync(file, target);
  }
  for (const {name} of GALLERY) {
    write("storyboards/"+name+".json",storyboard(name).raw);
  }
  for (const {file} of nicheIndex.entries) {
    cpSync(path.resolve("examples/niches",file),path.join(OUT,"storyboards",file));
  }
  // Only file:// reviews need a script. Browsers block fetch() of neighbouring local files.
  const boards = path.join(OUT, "storyboards");
  const copies = Object.fromEntries(readdirSync(boards).filter(name => name.endsWith(".json"))
    .map(name => [name, readFileSync(path.join(boards, name), "utf8")]));
  const assets = path.join(OUT, "assets");
  const captions = Object.fromEntries(readdirSync(assets).filter(name => name.endsWith(".vtt"))
    .map(name => [name, readFileSync(path.join(assets, name), "utf8")]));
  write("assets/offline.js", `window.reelFiles = ${JSON.stringify({ boards: copies, captions })};\n`);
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
        "Remix a cartoon, direct a dance, try a line or explore six Geo Stories and twelve video and podcast templates.",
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
        "Watch cartoons, dance, action and cinematic shorts with picture and sound. Try a line or remix a story.",
      page: "showcase.html",
      body: showcasePage(),
      preload: "assets/special-delivery.webp",
      nav: "showcase",
    }),
  );
  write("explainers.html", layout({
    title: "Explainer templates · Reel Studio",
    description: "Explore 30 short explainers with their storyboards, briefs and sources.",
    page: "explainers.html", body: explainerPage(),
  }));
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
    "explainers.html",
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
