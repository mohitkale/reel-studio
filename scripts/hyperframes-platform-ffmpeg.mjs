#!/usr/bin/env node
// Scoped to one studio worker via HyperFrames' FFmpeg binary option.
// Inherit the producer's pipes, backpressure, cancellation group and stderr.
import { spawnSync } from "node:child_process";
import { platformStreamArgs } from "../src/series/platform-video.ts";

const args = platformStreamArgs(
  process.argv.slice(2),
  Number(process.env.REEL_PLATFORM_KBPS),
);
const result = spawnSync("ffmpeg", args, { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
