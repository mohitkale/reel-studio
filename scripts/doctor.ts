/**
 * `npm run doctor [-- --fix [--yes]]`: report what the studio needs (Node,
 * FFmpeg, FFprobe, a browser, disk space, the voice model, optional Whisper)
 * and, with --fix, fetch what is missing after one question per download
 * (roadmap M8). System tools are used when present. Nothing downloads without
 * consent: --yes (or REEL_STUDIO_AUTO_INSTALL=1) answers the question for you.
 */
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

import puppeteer from "puppeteer";

import { prisma } from "../src/library/db";
import { collectStudioDiagnostics } from "../src/library/studio-diagnostics";
import {
  ffmpegBuildFor,
  ffmpegInstallHint,
  hasHomebrew,
  installFfmpeg,
} from "../src/library/tool-install";
import {
  downloadVoiceModel,
  getVoiceModelStatus,
  KOKORO_APPROX_BYTES,
} from "../src/library/voice-model";
import { engineHome } from "../src/server/local-engine";

const args = process.argv.slice(2);
const fix = args.includes("--fix");
const assumeYes =
  args.includes("--yes") || process.env.REEL_STUDIO_AUTO_INSTALL === "1";

async function ask(question: string): Promise<boolean> {
  if (assumeYes) return true;
  if (!process.stdin.isTTY) {
    console.log(`  ${question} (not asked: no terminal; re-run with --yes)`);
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`  ${question} [y/N] `);
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

/** Whether a Chrome executable actually starts: a half-unpacked download exists but cannot run. */
function browserStarts(executable: string): boolean {
  // chrome.exe prints no version on Windows, and the missing execute bit this
  // guards against is a macOS and Linux problem.
  if (process.platform === "win32") return true;
  const result = spawnSync(executable, ["--version"], {
    encoding: "utf8",
    timeout: 20_000,
  });
  return result.status === 0 && /\d+\.\d+/.test(result.stdout);
}

async function browserPath(): Promise<{
  path: string | null;
  broken: string | null;
}> {
  const configured = process.env.REEL_VERIFY_CHROME;
  if (configured && existsSync(configured))
    return browserStarts(configured)
      ? { path: configured, broken: null }
      : { path: null, broken: configured };
  try {
    const executable = await puppeteer.executablePath();
    if (!existsSync(executable)) return { path: null, broken: null };
    return browserStarts(executable)
      ? { path: executable, broken: null }
      : { path: null, broken: executable };
  } catch {
    return { path: null, broken: null };
  }
}

/** The Chrome for Testing build folder that holds a Puppeteer-managed executable. */
function puppeteerBuildDir(executable: string): string | null {
  // …/puppeteer/chrome/<platform>-<version>/chrome-<platform>/chrome (deeper on macOS)
  for (let dir = path.dirname(executable); ; dir = path.dirname(dir)) {
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    if (path.basename(parent) === "chrome" && /-\d+\./.test(path.basename(dir)))
      return dir;
  }
}

async function main() {
  const report = await collectStudioDiagnostics();
  console.log(`Reel Studio diagnostics · ${report.platform}`);
  for (const check of report.checks) {
    const marker =
      check.status === "pass" ? "✓" : check.status === "warn" ? "!" : "×";
    console.log(`${marker} ${check.label}: ${check.detail}`);
    if (check.fix) console.log(`  ${check.fix}`);
  }
  const found = await browserPath();
  const browser = found.path;
  console.log(
    browser
      ? `✓ Browser: ${browser}`
      : found.broken
        ? `× Browser: ${found.broken} is there but does not start (often an interrupted download)\n  Run: npm run doctor -- --fix (reinstalls Chrome for Testing, about 150 MB)`
        : "× Browser: no Chrome for rendering was found\n  Run: npm run doctor -- --fix (downloads Chrome for Testing, about 150 MB)",
  );
  if (process.getuid?.() === 0)
    console.log(
      "! Running as root: exports run Chrome without its sandbox, and Website to promo capture will not start.\n  Run Studio as a normal user where you can.",
    );
  const voice = await getVoiceModelStatus();
  console.log(
    voice.cached
      ? `✓ Voice model: ${voice.location}`
      : `! Voice model: not downloaded (videos are silent with captions)\n  Run: npm run voice:download (about 90 MB)`,
  );
  const failed = report.checks.filter((c) => c.status === "fail");
  console.log(
    `\n${report.summary.passed} passed · ${report.summary.warnings} warnings · ${report.summary.failed + (browser ? 0 : 1)} failed`,
  );

  if (fix) {
    console.log(
      "\nFixing what is missing (system tools are used when present):",
    );
    const needsFfmpeg = failed.some((c) =>
      /encoder|verification/i.test(c.label),
    );
    if (needsFfmpeg) {
      const build = ffmpegBuildFor(process.platform, process.arch);
      const homebrew = process.platform === "darwin" && hasHomebrew();
      if (
        !build &&
        homebrew &&
        (await ask("Install FFmpeg with Homebrew (brew install ffmpeg)?"))
      ) {
        const result = spawnSync("brew", ["install", "ffmpeg"], {
          stdio: "inherit",
        });
        console.log(
          result.status === 0
            ? "  ✓ FFmpeg installed with Homebrew"
            : "  × brew install ffmpeg failed; check the messages above",
        );
      } else if (!build)
        console.log(
          `  FFmpeg: no pinned download for this platform. ${ffmpegInstallHint(
            process.platform,
            {
              arch: process.arch,
              homebrew: process.platform === "darwin" ? homebrew : undefined,
            },
          )}`,
        );
      else if (
        await ask(
          `Download FFmpeg ${build.version} (about ${Math.round(build.approxBytes / 1e6)} MB) from ${build.source} into ${engineHome()}/tools? Licence: ${build.license}.`,
        )
      ) {
        const bin = await installFfmpeg({ build, home: engineHome() });
        console.log(
          `  ✓ FFmpeg installed: ${bin}. The studio uses it automatically.`,
        );
      }
    }
    const brokenDir =
      found.broken && !process.env.REEL_VERIFY_CHROME
        ? puppeteerBuildDir(found.broken)
        : null;
    if (
      !browser &&
      (await ask(
        brokenDir
          ? `Remove the Chrome that does not start (${brokenDir}) and download it again (about 150 MB)?`
          : "Download Chrome for Testing (about 150 MB) with Puppeteer's installer?",
      ))
    ) {
      // Puppeteer skips a version folder that already exists, even a broken one.
      if (brokenDir) rmSync(brokenDir, { recursive: true, force: true });
      const result = spawnSync(
        "npx",
        ["puppeteer", "browsers", "install", "chrome"],
        { stdio: "inherit", shell: process.platform === "win32" },
      );
      console.log(
        result.status === 0
          ? "  ✓ Chrome installed"
          : "  × Chrome install failed",
      );
    }
    if (
      !voice.cached &&
      (await ask(
        `Download the voice model (about ${Math.round(KOKORO_APPROX_BYTES / 1e6)} MB) to ${voice.location}?`,
      ))
    ) {
      await downloadVoiceModel({});
      console.log("  ✓ Voice model ready");
    }
  } else if (failed.length > 0 || !browser) {
    console.log(
      '\nRun "npm run doctor -- --fix" to fetch what is missing (it asks first).',
    );
  }
  if (!report.ready || !browser) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
