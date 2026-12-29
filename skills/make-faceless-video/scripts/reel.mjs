#!/usr/bin/env node
// Runs a local copy of Reel Studio for the make-faceless-video skill.
// No dependencies. It never downloads, installs, uploads or deletes anything.
import { execFile, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "https://github.com/mohitkale/reel-studio.git";
const EXAMPLES = "examples/series";
const QUALITIES = ["check", "preview", "draft", "standard", "high"];
const HELP = `Usage: node reel.mjs <command> [--studio <reel-studio folder>]

  where                              find Reel Studio and check it is ready
  starters [type]                    list video types, or the examples of one
  start <example> <folder>           copy an example to <folder>/storyboard.json
  from-site <url> <folder> --permission yes [--local-url <same-url>]
                                     capture an authorized website and draft both layouts
  fields [path]                      explain storyboard fields, e.g. scenes.staging.stick
  preview <storyboard.json>          check it and draw every scene (no voice)
  render <storyboard.json> [--quality ${QUALITIES.join("|")}]
  publish <storyboard.json> [--cover-scene s03]
                                     write the post text, captions and thumbnail

Exit codes: 0 done, 1 usage, 2 the storyboard needs fixing, 3 Reel Studio is missing or not ready, 4 the render failed.`;

class Stop extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const json = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Stop(2, `${file}: ${error.message}`);
  }
};

// --- Finding Reel Studio ---------------------------------------------------

export function isStudio(dir) {
  try {
    const pkg = JSON.parse(
      readFileSync(path.join(dir, "package.json"), "utf8"),
    );
    return (
      pkg.name === "reel-studio" &&
      existsSync(path.join(dir, "scripts", "series-compile.ts"))
    );
  } catch {
    return false;
  }
}

/** The given folder, then REEL_STUDIO_DIR, then this folder, the skill's folder and their parents. */
export function findStudio(given, env = process.env, cwd = process.cwd()) {
  const named = given ?? env.REEL_STUDIO_DIR;
  if (named) {
    const dir = path.resolve(cwd, named);
    if (isStudio(dir)) return dir;
    throw new Stop(3, `${dir} is not a Reel Studio folder.`);
  }
  for (const start of [cwd, path.dirname(fileURLToPath(import.meta.url))])
    for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
      for (const candidate of [dir, path.join(dir, "reel-studio")])
        if (isStudio(candidate)) return candidate;
      if (dir === path.dirname(dir)) break;
    }
  throw new Stop(
    3,
    `Reel Studio was not found. If the user already has it, pass --studio <folder> or set REEL_STUDIO_DIR.
Otherwise ask the user first (it downloads about 2 GB with its packages), then run:
  git clone --depth 1 ${REPO}
  cd reel-studio && npm ci
  node bin/reel-studio.mjs doctor`,
  );
}

function readyStudio(given) {
  const studio = findStudio(given);
  if (!existsSync(path.join(studio, "node_modules", "tsx")))
    throw new Stop(
      3,
      `Reel Studio is in ${studio}, but its packages are not installed. Ask the user, then run: cd "${studio}" && npm ci`,
    );
  return studio;
}

function tsx(studio, script, args, { live = false } = {}) {
  const argv = ["--import", "tsx", path.join("scripts", script), ...args];
  if (live)
    return new Promise((resolve) => {
      const child = spawn(process.execPath, argv, {
        cwd: studio,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let log = "";
      const read = (chunk) => {
        log = (log + chunk).slice(-8000);
        for (const line of String(chunk).split("\n"))
          if (/^\s+(voice|build|mix|render|encode|finish)\b.*%/.test(line))
            console.log(line);
      };
      child.stdout.on("data", read);
      child.stderr.on("data", read);
      child.on("error", (error) => resolve({ code: 1, out: error.message }));
      child.on("close", (code) => resolve({ code: code ?? 1, out: log }));
    });
  return new Promise((resolve) =>
    execFile(
      process.execPath,
      argv,
      { cwd: studio, maxBuffer: 64 * 1024 * 1024 },
      (error, out, err) =>
        resolve({
          code: error ? Number(error.code) || 1 : 0,
          out,
          err: String(err),
        }),
    ),
  );
}

// --- Starters and fields ---------------------------------------------------

export function starters(studio) {
  const found = [];
  for (const group of ["storyboards", "stickman-2"]) {
    const dir = path.join(studio, EXAMPLES, group);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      if (!name.endsWith(".json")) continue;
      const board = json(path.join(dir, name));
      if (!Array.isArray(board.scenes) || !board.pack?.id) continue;
      const id = name.slice(0, -5);
      found.push({
        id: group === "stickman-2" ? `stick-${id}` : id,
        file: path.join(dir, name),
        type: board.pack.id,
        title: board.title,
        format: board.format,
        board,
      });
    }
  }
  return found;
}

/** Follow $ref and pick the object or array inside an anyOf. */
function resolveNode(schema, node) {
  let at = node;
  for (let i = 0; at && i < 20; i += 1) {
    if (at.$ref)
      at = at.$ref
        .replace(/^#\/?/, "")
        .split("/")
        .filter(Boolean)
        .reduce((o, key) => o?.[key], schema);
    else if (!at.properties && !at.items && (at.anyOf ?? at.oneOf))
      at = (at.anyOf ?? at.oneOf).find(
        (o) => o.$ref || o.properties || o.items,
      ) ?? {
        ...at,
        anyOf: undefined,
        oneOf: undefined,
        choices: at.anyOf ?? at.oneOf,
      };
    else break;
  }
  return at ?? {};
}

const typeOf = (node) => {
  if (node.const !== undefined) return JSON.stringify(node.const);
  if (node.enum) return node.enum.join(" | ");
  if (node.choices) return node.choices.map(typeOf).join(" | ");
  const limits = [
    node.minimum !== undefined && `from ${node.minimum}`,
    node.maximum !== undefined && `to ${node.maximum}`,
    node.maxLength && `up to ${node.maxLength} characters`,
    node.maxItems && `up to ${node.maxItems}`,
  ].filter(Boolean);
  const kind = node.type ?? (node.properties ? "object" : "value");
  return limits.length ? `${kind}, ${limits.join(" ")}` : String(kind);
};

export function describeFields(schema, dotted = "") {
  let node = resolveNode(schema, schema);
  for (const key of dotted.split(".").filter(Boolean)) {
    if (node.items) node = resolveNode(schema, node.items);
    const next = node.properties?.[key];
    if (!next)
      throw new Stop(
        1,
        `No field "${key}". Choose from: ${Object.keys(node.properties ?? {}).join(", ") || "none"}`,
      );
    node = {
      ...resolveNode(schema, next),
      description: next.description ?? resolveNode(schema, next).description,
    };
  }
  const lines = [`${dotted || "storyboard"}: ${typeOf(node)}`];
  if (node.description) lines.push(`  ${node.description}`);
  const inner = node.items ? resolveNode(schema, node.items) : node;
  if (node.items && !inner.properties) lines.push(`  each: ${typeOf(inner)}`);
  for (const [name, raw] of Object.entries(inner.properties ?? {})) {
    const child = resolveNode(schema, raw);
    const about = (raw.description ?? child.description ?? "").split("\n")[0];
    const type = typeOf(child);
    lines.push(
      `- ${name}${inner.required?.includes(name) ? " (required)" : ""}: ${type.length > 160 ? `${type.slice(0, 157)}...` : type}${about ? `. ${about.length > 180 ? `${about.slice(0, 177)}...` : about}` : ""}`,
    );
  }
  return lines.join("\n");
}

// --- Originality -----------------------------------------------------------

const words = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[’']/g, "")
    .match(/[\p{L}\p{N}]+/gu) ?? [];

export const spokenLines = (board) =>
  (board.scenes ?? []).flatMap((scene) => [
    ...(scene.narration ? [scene.narration] : []),
    ...(scene.staging?.additionalLines ?? []).map((line) => line.text),
  ]);

const phrases = (lines, size = 4) =>
  new Set(
    lines.flatMap((line) => {
      const w = words(line);
      return w.slice(size - 1).map((_, i) => w.slice(i, i + size).join(" "));
    }),
  );

const shape = (board) =>
  JSON.stringify([
    board.pack?.id,
    board.pack?.stickLook,
    (board.scenes ?? []).map((s) => [s.type, s.staging?.speaker]),
  ]);

/** Compare a storyboard with earlier ones. `others` is [{ name, board, starter }]. */
export function repeats(board, others) {
  const lines = spokenLines(board);
  const mine = phrases(lines);
  const findings = [];
  let sameShape = 0;
  for (const other of others) {
    const theirs = spokenLines(other.board);
    const keys = new Set(theirs.map((l) => words(l).join(" ")));
    const copied = lines.filter(
      (l) => words(l).length >= 4 && keys.has(words(l).join(" ")),
    );
    const where = other.starter
      ? `the starter "${other.name}"`
      : `"${other.name}"`;
    if (copied.length)
      findings.push(
        `${copied.length} spoken ${copied.length === 1 ? "line is" : "lines are"} the same as in ${where}: "${copied[0]}"`,
      );
    else {
      const old = phrases(theirs);
      const shared = [...mine].filter((p) => old.has(p)).length;
      if (mine.size >= 8 && shared / mine.size >= 0.25)
        findings.push(
          `${Math.round((shared / mine.size) * 100)}% of the four-word phrases are also in ${where}`,
        );
    }
    if (other.starter) continue;
    const opening = words(lines[0]).slice(0, 4).join(" ");
    if (
      !copied.includes(lines[0]) &&
      opening.split(" ").length === 4 &&
      opening === words(theirs[0]).slice(0, 4).join(" ")
    )
      findings.push(`It opens with the same words as ${where}: "${opening}"`);
    if (shape(board) === shape(other.board)) sameShape += 1;
  }
  if (sameShape >= 2)
    findings.push(
      `${sameShape} earlier videos have the same style, scene order and speaker order. Change the structure, not only the words`,
    );
  return findings;
}

function earlierVideos(file) {
  const own = path.dirname(file);
  const parent = path.dirname(own);
  return readdirSync(parent, { withFileTypes: true })
    .filter((d) => d.isDirectory() && path.join(parent, d.name) !== own)
    .flatMap((d) => {
      const other = path.join(parent, d.name, "storyboard.json");
      if (!existsSync(other)) return [];
      try {
        return [
          { name: d.name, board: JSON.parse(readFileSync(other, "utf8")) },
        ];
      } catch {
        return [];
      }
    });
}

// --- Framing and cover -----------------------------------------------------

const skitOf = (scene) =>
  scene.compose?.elements?.find((e) => e.type === "skit");

/** Vertical skit scenes that lost the close camera, so captions cover the cast. */
export function farScenes(episode) {
  if ((episode.episode?.aspect ?? "16:9") !== "9:16") return [];
  return episode.scenes
    .filter((scene) => skitOf(scene) && !scene.compose.reframe)
    .map((scene) => scene.id);
}

const HINTS = {
  "episode-framing":
    "the same shot is used too many times in a row. Remove staging.direction from these scenes or vary its shot",
  "season-framing": "the shots repeat an earlier episode. Vary them",
  "opening-delay": "the first words come too late. Start talking sooner",
  "opening-budget": "the opening is too long. Cut it",
  "face-size": "faces are too small to read on a phone. Move the camera closer",
  "reading-speed": "the text goes by too fast. Use fewer words",
  "source-gap": "a claim has no source. Add it to sources",
};

const xml = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Big outlined words for the top of a cover, as an SVG layer. */
export function coverWords(text, width, height) {
  const all = text.trim().split(/\s+/);
  const rows = Math.min(2, all.length);
  let lines = [text.trim()];
  if (rows === 2) {
    // The split with the shortest longest line gives the biggest type.
    const splits = all
      .slice(1)
      .map((_, i) => [
        all.slice(0, i + 1).join(" "),
        all.slice(i + 1).join(" "),
      ]);
    const longest = (pair) => Math.max(...pair.map((l) => l.length));
    lines = splits.sort((a, b) => longest(a) - longest(b))[0];
  }
  const chars = Math.max(...lines.map((l) => l.length));
  const size = Math.floor(
    Math.min((width * 0.9) / (chars * 0.6), (height * 0.17) / lines.length),
  );
  const rowsOfText = lines
    .map(
      (line, i) =>
        `<text x="${width / 2}" y="${Math.round(height * 0.045 + size * (0.8 + i * 1.08))}">${xml(line)}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g font-family="Arial Black,DejaVu Sans,Arial,sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" fill="#fff" stroke="#111" stroke-width="${Math.round(size * 0.16)}" stroke-linejoin="round" paint-order="stroke">${rowsOfText}</g></svg>`;
}

/** A cover from a drawn scene without captions, with the agreed words on top. */
async function cover(studio, episodeFile, words, sceneId, out) {
  const episode = json(episodeFile);
  const scene = sceneId
    ? episode.scenes.find((s) => s.id === sceneId)
    : episode.scenes[0];
  if (!scene)
    throw new Stop(
      1,
      `No scene "${sceneId}". Choose from: ${episode.scenes.map((s) => s.id).join(", ")}`,
    );
  if (!skitOf(scene)) return false;
  const work = path.join(path.dirname(episodeFile), "cover");
  mkdirSync(work, { recursive: true });
  episode.episode.noCaps = episode.scenes.map((s) => s.id);
  const plain = path.join(work, "episode.json");
  writeFileSync(plain, JSON.stringify(episode));
  const frames = path.join(work, "frames");
  const drawn = await tsx(studio, "series-draft.ts", [
    plain,
    "--project",
    path.join(work, "draft"),
    "--frames",
    frames,
    "--scenes",
    scene.id,
  ]);
  const frame = existsSync(frames)
    ? readdirSync(frames).find(
        (f) => f.includes(scene.id) && /\.jpe?g$/.test(f),
      )
    : undefined;
  if (drawn.code || !frame) return false;
  const sharp = createRequire(path.join(studio, "package.json"))("sharp");
  const picture = sharp(path.join(frames, frame));
  const { width, height } = await picture.metadata();
  const scale = Math.max(1, 1080 / Math.min(width, height));
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
  await picture
    .resize(w, h)
    .composite([{ input: Buffer.from(coverWords(words, w, h)) }])
    .jpeg({ quality: 92 })
    .toFile(out);
  return true;
}

// --- Post text and captions ------------------------------------------------

const stamp = (seconds) => {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const two = (n) => String(n).padStart(2, "0");
  return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`;
};

/** SRT from the voiced timing. A line is split at its sentences, then by length. */
export function captions(timeline, limit = 42) {
  const cues = [];
  for (const line of timeline.scenes.flatMap((s) => s.lines ?? [])) {
    if (!line.text?.trim()) continue;
    const parts = [];
    for (const sentence of line.text.trim().split(/(?<=[.!?…])\s+/)) {
      parts.push("");
      for (const word of sentence.split(/\s+/)) {
        const last = parts.at(-1);
        if (last && last.length + word.length + 1 > limit) parts.push(word);
        else parts[parts.length - 1] = last ? `${last} ${word}` : word;
      }
    }
    const size = parts.reduce((n, p) => n + p.length, 0);
    let at = line.start;
    for (const text of parts) {
      const end = at + ((line.end - line.start) * text.length) / size;
      cues.push({ start: at, end, text });
      at = end;
    }
  }
  return cues
    .map(
      (c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`,
    )
    .join("\n");
}

export function postWarnings(board) {
  const post = board.publish ?? {};
  const warnings = [];
  if (!post.title)
    warnings.push(
      "Add publish.title: what the viewer gets, in the words they would search for.",
    );
  else if (post.title.length > 70)
    warnings.push(
      `The title has ${post.title.length} characters. Phones may cut it, so put the important words first.`,
    );
  if (!post.description)
    warnings.push(
      "Add publish.description. Answer the question in the first line.",
    );
  if (!post.thumbnailText)
    warnings.push("Add publish.thumbnailText: three to six big words.");
  else if (
    post.title &&
    words(post.thumbnailText).join(" ") === words(post.title).join(" ")
  )
    warnings.push("The thumbnail repeats the title. Make it add something.");
  if ((post.hashtags ?? []).length > 5)
    warnings.push("Use two or three hashtags that fit, not a long list.");
  const numbers = spokenLines(board).filter((l) =>
    /\d|percent|million|billion/i.test(l),
  );
  if (numbers.length && !(board.sources ?? []).length)
    warnings.push(
      `No sources are listed, but a number is spoken: "${numbers[0]}". Check it and add it to sources.`,
    );
  return warnings;
}

function postText(board, warnings) {
  const post = board.publish ?? {};
  const tags = (post.hashtags ?? []).map((t) =>
    t.startsWith("#") ? t : `#${t}`,
  );
  const sources = (board.sources ?? []).map(
    (s) => `- ${s.title}${s.url ? ` ${s.url}` : ""}`,
  );
  return [
    "# Title",
    "",
    post.title ?? board.title,
    "",
    "# Description",
    "",
    post.description ?? "(missing)",
    "",
    ...(sources.length ? ["Sources:", ...sources, ""] : []),
    ...(tags.length ? [tags.join(" "), ""] : []),
    "# Thumbnail words",
    "",
    post.thumbnailText ?? "(missing)",
    "",
    "# Before you post",
    "",
    ...warnings.map((w) => `- [ ] ${w}`),
    "- [ ] Watch the whole video once with sound.",
    "- [ ] Upload the captions file with it.",
    "- [ ] If it shows realistic AI-made people, places or voices, turn on the platform's AI label.",
    "",
  ].join("\n");
}

// --- Commands --------------------------------------------------------------

async function compile(studio, file) {
  const site = json(file).pack?.sitePromo;
  const evidence = path.resolve(path.dirname(file), "..", "site.json");
  if (site && existsSync(evidence)) {
    const original = json(evidence);
    if (JSON.stringify(site.site) !== JSON.stringify(original.site) ||
        JSON.stringify(site.images) !== JSON.stringify(original.images))
      throw new Stop(2, "Website evidence changed. Restore the source from site.json before continuing.");
  }
  const work = path.join(path.dirname(file), "build");
  mkdirSync(work, { recursive: true });
  const done = await tsx(studio, "series-compile.ts", [file]);
  if (done.code)
    throw new Stop(2, (done.err || done.out).trim().slice(0, 3000));
  const episode = path.join(work, "episode.json");
  const words = json(file).publish?.thumbnailText;
  const made = JSON.parse(done.out);
  if (words) made.episode.coverHeadline = words;
  writeFileSync(episode, JSON.stringify(made, null, 1));
  return { episode, work };
}

async function preview(studio, file) {
  const board = json(file);
  const { episode, work } = await compile(studio, file);
  const sheet = path.join(path.dirname(file), "preview.jpg");
  const [check, review] = await Promise.all([
    tsx(studio, "series-check.ts", [episode]),
    tsx(studio, "series-production-review.ts", [episode, "--no-frames"]),
  ]);
  if (check.code)
    throw new Stop(2, (check.out || check.err).trim().slice(0, 3000));
  const draft = await tsx(studio, "series-draft.ts", [
    episode,
    "--project",
    path.join(work, "draft"),
    "--sheet",
    sheet,
  ]);
  if (draft.code)
    throw new Stop(4, (draft.err || draft.out).trim().slice(-3000));

  const notes = check.out
    .split("\n")
    .filter((l) => /^\s+warning/.test(l))
    .map((l) => l.replace(/^\s+warning\s+/, ""));
  try {
    const byRule = new Map();
    for (const f of JSON.parse(review.out).findings)
      byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f.scene]);
    for (const [rule, scenes] of byRule)
      notes.push(
        `${[...new Set(scenes)].join(", ")}: ${HINTS[rule] ?? rule.replaceAll("-", " ")}`,
      );
  } catch {
    notes.push("The pacing review could not run.");
  }
  const examples = starters(studio).map((s) => ({
    name: s.id,
    board: s.board,
    starter: true,
  }));
  const far = farScenes(json(episode));
  if (far.length)
    notes.push(
      `${far.join(", ")}: the characters are small, so captions cover them. Set pack.directShots to true and remove staging.acting and staging.direction from these scenes`,
    );
  const repeated = repeats(board, [...earlierVideos(file), ...examples]);
  const length = /Draft project \(([\d.]+) s\)/.exec(draft.out)?.[1];
  const print = (title, list) =>
    console.log(
      list.length
        ? `${title}:\n${list.map((l) => `- ${l}`).join("\n")}`
        : `${title}: nothing found`,
    );
  console.log(
    `Length: about ${length ?? "?"} s, ${board.scenes.length} scenes, ${spokenLines(board).flatMap(words).length} words`,
  );
  print("Layout and pacing", notes);
  print("Repeated content", repeated);
  console.log(
    `Picture: ${sheet}\nNext: open the picture and look at every scene. Then show it to the user with the script and ask whether to render.`,
  );
}

async function render(studio, file, quality) {
  if (!QUALITIES.includes(quality))
    throw new Stop(1, `--quality must be one of ${QUALITIES.join(", ")}`);
  const { episode, work } = await compile(studio, file);
  const ready = await tsx(studio, "series-render.ts", [episode, "--readiness"]);
  let missing = [];
  try {
    missing = JSON.parse(ready.out).checks.filter((c) => !c.ready);
  } catch {
    throw new Stop(3, (ready.err || ready.out).trim().slice(-2000));
  }
  if (missing.length)
    throw new Stop(
      3,
      `Not ready to render:\n${missing.map((c) => `- ${c.component}: ${c.remedy ?? "missing"}`).join("\n")}\nAsk the user before downloading anything.`,
    );
  const out = path.join(path.dirname(file), `video-${quality}.mp4`);
  const done = await tsx(
    studio,
    "series-render.ts",
    [
      episode,
      "-o",
      out,
      "--quality",
      quality,
      "--project",
      path.join(work, "voiced"),
    ],
    { live: true },
  );
  if (done.code || !existsSync(out))
    throw new Stop(4, `The render failed.\n${done.out.trim().slice(-3000)}`);
  const base = out.slice(0, -4);
  console.log(`Video: ${out}`);
  for (const [label, extra] of [
    ["Thumbnail", `${base}.thumbnail.jpg`],
    ["Frames", `${base}.sheet.jpg`],
  ])
    if (existsSync(extra)) console.log(`${label}: ${extra}`);
  console.log("Next: look at the frames, then run publish.");
}

async function publish(given, file, coverScene) {
  const board = json(file);
  const folder = path.join(path.dirname(file), "publish");
  mkdirSync(folder, { recursive: true });
  const warnings = postWarnings(board);
  writeFileSync(path.join(folder, "post.md"), postText(board, warnings));
  console.log(`Post text: ${path.join(folder, "post.md")}`);
  const timeline = path.join(
    path.dirname(file),
    "build",
    "voiced",
    "timeline.voiced.json",
  );
  const spoken = (lines) => lines.map((l) => words(l).join(" ")).join("|");
  const voiced = existsSync(timeline) ? json(timeline) : undefined;
  if (
    voiced &&
    spoken(
      voiced.scenes.flatMap((s) => s.lines ?? []).map((l) => l.text ?? ""),
    ) !== spoken(spokenLines(board))
  )
    warnings.push(
      "The script changed after the last render, so the captions were not updated. Render again, then run publish.",
    );
  else if (voiced) {
    writeFileSync(path.join(folder, "captions.srt"), captions(voiced));
    console.log(`Captions: ${path.join(folder, "captions.srt")}`);
  } else
    warnings.push(
      "There are no captions yet. Render the video first, then run publish again.",
    );
  const onCover = board.publish?.thumbnailText;
  const episode = path.join(path.dirname(file), "build", "episode.json");
  if (onCover && existsSync(episode)) {
    const out = path.join(folder, "thumbnail.jpg");
    if (await cover(readyStudio(given), episode, onCover, coverScene, out))
      console.log(`Thumbnail: ${out}`);
    else
      console.log(
        "Thumbnail: use the .thumbnail.jpg next to the video. It has your thumbnail words.",
      );
  }
  if (warnings.length)
    console.log(`To fix:\n${warnings.map((w) => `- ${w}`).join("\n")}`);
}

export async function main(argv) {
  const args = [...argv];
  const option = (flag) => {
    const i = args.indexOf(flag);
    if (i < 0) return undefined;
    const [, value] = args.splice(i, 2);
    if (!value) throw new Stop(1, `${flag} needs a value.`);
    return value;
  };
  const given = option("--studio");
  const permission = option("--permission");
  const localUrl = option("--local-url");
  const coverScene = option("--cover-scene");
  const quality = option("--quality") ?? "preview";
  const [command, first, second] = args;
  const file = () => {
    if (!first) throw new Stop(1, HELP);
    const full = path.resolve(first);
    if (!existsSync(full)) throw new Stop(1, `${full} does not exist.`);
    return full;
  };
  switch (command) {
    case "where": {
      const studio = readyStudio(given);
      const [major, minor] = process.versions.node.split(".").map(Number);
      if (major < 24 || (major === 24 && minor < 15))
        throw new Stop(
          3,
          `Node.js 24.15 or later is needed. This is ${process.versions.node}.`,
        );
      console.log(
        `Reel Studio: ${studio}\nNext: run starters to see the video types.`,
      );
      return;
    }
    case "starters": {
      const all = starters(findStudio(given));
      if (first) {
        const some = all.filter((s) => s.type === first);
        if (!some.length)
          throw new Stop(1, `No type "${first}". Run starters to see them.`);
        for (const s of some)
          console.log(
            `${s.id}  ${s.format}  ${s.board.scenes.length} scenes  ${s.title}`,
          );
      } else
        for (const type of [...new Set(all.map((s) => s.type))]) {
          const some = all.filter((s) => s.type === type);
          console.log(
            `${type}  ${some.length} examples, such as ${some
              .slice(0, 2)
              .map((s) => `${s.id} (${s.title})`)
              .join(", ")}`,
          );
        }
      return;
    }
    case "from-site": {
      if (!first || !second || args.length !== 3) throw new Stop(1, HELP);
      if (permission !== "yes")
        throw new Stop(1, "Use --permission yes only for a site the user owns or has permission to promote.");
      if (localUrl && localUrl !== first)
        throw new Stop(1, "Use the exact local URL entered by the user.");
      const folder = path.resolve(second);
      if (existsSync(folder)) throw new Stop(1, "Choose a new folder for the website drafts.");
      const result = await tsx(readyStudio(given), "site-promo.ts", [
        first, folder, permission, ...(localUrl ? [localUrl] : []),
      ]);
      if (result.code) throw new Stop(2, (result.err || result.out).trim().slice(0, 1000));
      console.log(result.out.trim());
      return;
    }
    case "start": {
      if (!first || !second) throw new Stop(1, HELP);
      const starter = starters(findStudio(given)).find((s) => s.id === first);
      if (!starter)
        throw new Stop(
          1,
          `No example "${first}". Run starters <type> to see them.`,
        );
      const target = path.resolve(second, "storyboard.json");
      if (existsSync(target))
        throw new Stop(1, `${target} already exists. Choose another folder.`);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, `${JSON.stringify(starter.board, null, 2)}\n`);
      console.log(
        `Copied to ${target}\nNext: replace every line, headline and scene key with the user's own video.`,
      );
      return;
    }
    case "fields":
      console.log(
        describeFields(
          json(path.join(findStudio(given), "schemas", "storyboard.v1.json")),
          first,
        ),
      );
      return;
    case "preview":
      return preview(readyStudio(given), file());
    case "render":
      return render(readyStudio(given), file(), quality);
    case "publish":
      return publish(given, file(), coverScene);
    default:
      if (!command || command === "help" || command === "--help")
        return console.log(HELP);
      throw new Stop(1, HELP);
  }
}

// realpath: installers often link the skill folder instead of copying it.
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Stop ? error.message : error);
    process.exitCode = error instanceof Stop ? error.code : 1;
  });
