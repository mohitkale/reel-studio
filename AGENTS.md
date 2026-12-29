<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Agent rules (single source for every coding agent)

`CLAUDE.md`, `.cursorrules`, `.windsurfrules`, `DEVIN.md` and `.github/copilot-instructions.md` only point here. An explicit request in chat outranks this file.

## Product

Reel Studio is a local-first content factory for short videos and podcasts. **An LLM may only write the storyboard JSON.** Voice (Kokoro), scenes, motion (HyperFrames), captions, audio and MP4 export stay local and deterministic. Automation is the default, manual editing stays available, and no existing feature is removed or hidden without a maintainer decision recorded in an issue (inventory: `docs/FEATURES.md`, guarded by `npm run test:parity`). A PR that removes or hides a row there says so in its title and links the decision; a new page, route or MCP tool adds a row.

## Architecture boundaries

- `src/app`, `src/server`: pages and API routes. `src/library`: repositories, storage, render orchestration.
- `src/engines/hyperframes`: templates and HTML builders. `src/providers`: voice and AI providers. `src/production`: shared schemas and workers.
- `src/video`: engine-neutral scene, timing and design contracts; no framework imports.
- `src/storyboard`: Storyboard v1, the one public contract an LLM writes (`schemas/storyboard.v1.json` is generated; `npm run storyboard:schema`).
- MP4 export runs only through `src/library/hyperframes-render.ts` and `scripts/hyperframes-render-worker.mjs`.
- Strict TypeScript, no unjustified `any`, Zod for API input and external IO. Keep diffs small; no unrelated reformatting or renames.

## Picking up an issue

1. Roadmap: issue #140. Take the lowest-numbered open `agent-ready` issue in the earliest open milestone whose dependencies are closed. `needs-decision` issues wait for the maintainer.
2. Follow the batching rules below. During local-only work, keep progress in local commits and chat. Comment on GitHub only when authorized.
3. Confirm the file paths named in the issue against the code before editing.

## Branches and PRs

- `main` is the only long-lived branch. Branch from fresh `main` as `feature|fix|chore|docs/<issue>-<slug>`; never name branches after a tool or agent; never push to `main`.
- **Commit locally by default.** Keep each milestone on one branch with a commit per issue or coherent change. Finish the requested scope, examples, docs, tests and any approved release metadata before the first push. No interim pushes or draft PRs. Wait for the maintainer's authorization to push and open a PR. Honor authorization already given for that batch.
- **One PR per approved release** (maintainer decision, 2026-12-29). Include the feature work and release metadata together. Follow [Releases](CONTRIBUTING.md#releases). For work without a requested release, leave the version alone. Keep unrelated fixes separate.
- Start the PR body with one `Closes #<n>` line per linked issue. Tick each **Done when** item with evidence and state what remains. For direct requests with no issue, describe the request. Apply the relevant `area:*` labels and include `ci:full` at creation for releases, Windows-sensitive changes and changes under `prisma/`, `scripts/`, `src/library/`, `src/series/`, `src/server/`, `vendor/`, workflows or package manifests.
- Wait for `gate`, applicable checks and required reviews on the latest head. Batch necessary fixes into one push on the same branch when possible. Never bypass checks or reviews. When approved, squash-merge, remove the merged remote branch and refresh `main` with `git pull --ff-only`.

## Local work and GitHub CI

**GitHub Actions runs the full checks, including releases.** Review the diff and let the existing pre-commit hook scan staged changes for secrets. Use CI results and artifacts from the exact revision. Check existing runs before starting anything. A request to release does not request a local test suite.

- Use a focused local check only for a specific unresolved problem or a maintainer request. Do not repeat passing checks. If a local check stalls, stop that check and use CI evidence before considering a retry. For docs-only and CI-only edits, review the diff and keep the staged secret scan.
- Leave formatting, links, type checking, lint, full test suites, parity, builds, browser journeys, platform checks and visual comparisons to GitHub Actions. Use `ci:full` when the PR needs the full Quality workflow. Windows runs only in CI.
- Check the latest PR commit on GitHub. Use CI logs and artifacts to diagnose failures, push fixes on the same branch and let CI verify them. Never bypass required checks or reviews.
- Keep adding regression tests for changed behavior. Use fixtures and keep paid providers and model downloads opt-in. Update `docs/FEATURES.md` when adding or changing a page, route or MCP tool.
- Run local `release:ready` (including `--quick`), builds, full suites, browser journeys, frame sweeps, `examples:render` and `release:matrix` only on explicit request. A requested export covers only the named clips. If CI lacks evidence, flag the gap. Give a time estimate before any step expected to take over 15 minutes.

## Visual changes

Judge visual changes using actual exported frames. Reuse relevant CI artifacts or existing exports from the current changes. Attach a contact sheet of real frames (synthetic demo content only) to the PR. If suitable frames are unavailable, flag the missing evidence instead of starting an unrequested local render.

## Secrets and environment

- Never commit keys, tokens, `.env.local` values, private media or personal paths. `.env.example` holds placeholders. Keep the staged secret scan enabled. The full `npm run security:scan` must pass in CI.
- Node 24 LTS (minimum 24.15), FFmpeg and Chrome are required. Ask before installing software, changing machine settings or deleting data; reuse installed tools.
- Ask the maintainer before renaming the repo, publishing to npm, or posting publicly.

## Docs and releases

- Update the owning guide and `README.md` when setup, scripts, env vars or behavior change; keep one canonical guide per topic (`docs/README.md`).
- For an approved release, run `npm version X.Y.Z --no-git-tag-version` on the feature branch with the chosen version. Commit `package.json`, `package-lock.json` and the matching `CHANGELOG.md` section before the first push. Skip the legacy `npm run release -- minor` command and its patch and major variants because they open a second PR.
- After the combined PR merges, verify the exact merged commit on clean `main` and its GitHub checks. Use `npm run release -- tag` there, then monitor the Release workflow and verify the published release. Never tag a feature branch. No per-milestone validation documents or acceptance JSON.

## Attribution

Keep the maintainer as Git author. Add a `Co-Authored-By` trailer only for the agent that did the work, and never strip it:

- Claude: `Co-Authored-By: Claude <noreply@anthropic.com>`
- Codex: `Co-authored-by: Codex <codex@openai.com>`
- Cursor: `Co-authored-by: Cursor <cursoragent@cursor.com>`
