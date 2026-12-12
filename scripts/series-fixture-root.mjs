// Series stores files relative to the app's working directory. A separate
// database and REEL_STUDIO_HOME alone still expose a creator's real episodes.
// Only stage code, migrations and bundled assets. Never copy .env or media.
import { cpSync, mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";

export function stageFixtureApp(directory, reuseBuild = false) {
  mkdirSync(directory);
  for (const name of [
    "src",
    "scripts",
    "e2e",
    "mcp",
    "prisma/migrations",
    "prisma/schema.prisma",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "next.config.ts",
    "postcss.config.mjs",
    "prisma.config.ts",
    "playwright.config.ts",
    "AGENTS.md",
  ])
    cpSync(name, path.join(directory, name), { recursive: true });
  for (const name of [
    "node_modules",
    "examples",
    "schemas",
    "docs",
    "vendor",
    "public",
  ])
    symlinkSync(path.resolve(name), path.join(directory, name), "junction");
  if (reuseBuild)
    cpSync(".next", path.join(directory, ".next"), {
      recursive: true,
      filter: (src) =>
        ![".next/cache", ".next/dev"].includes(src.split(path.sep).join("/")),
    });
  return directory;
}
