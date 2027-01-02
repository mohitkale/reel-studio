# Contributing to Reel Studio

Help build a useful local video and podcast studio. Bug fixes, readable docs,
new motion treatments, provider integrations, performance improvements, and
reproducible fixtures are welcome. Follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Start developing

Fork the repository, then clone your fork. Use Node 24 LTS (minimum 24.15),
FFmpeg/FFprobe, and an installed Chrome/Chromium browser:

```bash
git clone https://github.com/YOUR-USERNAME/reel-studio.git
cd reel-studio
nvm use
npm ci
npm run setup
npm run dev
```

On Linux x64, run `export ONNXRUNTIME_NODE_INSTALL_CUDA=skip` before `npm ci`, or the
install tries to download a CUDA build of ONNX Runtime and fails without a GPU toolkit.

Open `http://localhost:3000`. Setup preserves existing configuration and uses
versioned database migrations. See [setup](docs/archive/guides/SETUP.md) for Docker, runtime
checks, and troubleshooting. Never use `db:push` to upgrade an existing database.

## Your first contribution: a scene type or a theme

The shortest path to a merged pull request is a new look for videos. Each takes about fifteen
minutes and needs no voice model, network or API key:

```bash
npm run scene:new pro-tip      # a scene type: scaffold, then edit one folder
npm run scene:preview pro-tip  # see it in 9:16, 16:9 and 1:1
npm run theme:new ocean-blue   # a theme: scaffold, then edit the palette
npm run themes:sheet           # one storyboard in every theme
```

The step-by-step tutorial is in [contributing scenes](docs/CONTRIBUTING_SCENES.md). Pick an
open [good first issue](https://github.com/mohitkale/reel-studio/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22),
comment that you are taking it, and open a pull request with the contact sheet attached. Made a
video you are proud of? Share it in
[Show and tell](https://github.com/mohitkale/reel-studio/discussions/categories/show-and-tell).

## What to expect from us

This is a small project. We aim to reply to a new issue, discussion or pull request within three
working days, and to review a small pull request within a week. If you have heard nothing after
that, add a comment; it was missed, not ignored. Replying is not a promise to build something.

## Branches and PRs

`main` is the only long-lived branch and is always releasable.

- Branch from fresh `main` and name the branch after its issue:
  `feature/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<issue>-<slug>` or
  `docs/<issue>-<slug>`. Do not use tool or agent names as prefixes.
- Keep a milestone on one branch with a commit per issue. For a planned release,
  include the feature and version changes in [one PR](#releases). Start the PR
  body with a `Closes #<issue>` line for each linked issue and give evidence for
  each **Done when** item. Keep unrelated changes separate.
- PRs are squash-merged and the branch is deleted automatically on merge.
  Never push to `main` directly.
- Releases are tags on `main` (`vX.Y.Z`). There are no release branches unless
  a patch must skip unreleased work.
- Work is planned in [GitHub milestones](https://github.com/mohitkale/reel-studio/milestones).
  Take the lowest-numbered open `agent-ready` issue in the earliest open
  milestone whose dependencies are closed.

### Labels

| Label                                 | Meaning                                                                     |
| ------------------------------------- | --------------------------------------------------------------------------- |
| `area:*`                              | Part of the product: engine, storyboard, mcp, studio, audio, ci, docs, repo |
| `priority:p0` / `p1` / `p2`           | Blocks the milestone / needed for it / nice to have                         |
| `size:S` / `M` / `L`                  | Under half a day / one to two days / several days                           |
| `agent-ready`                         | Fully specified; anyone can pick it up                                      |
| `needs-decision`                      | Waits for a maintainer decision                                             |
| `tracking`                            | Roadmap or milestone overview                                               |
| `bug`, `enhancement`, `documentation` | Reports and requests from the issue forms                                   |
| `good first issue`, `help wanted`     | Good entry points for new contributors                                      |

Before opening the PR, add tests for changed behavior, update the owning guide,
inspect your diff and keep the staged secret scan enabled. Contributors without
write access push to a fork. Agents keep work committed locally until the
maintainer authorizes the completed batch for GitHub.

## Verify in proportion to the change

Use GitHub Actions for the full checks. The commands below are available for
focused diagnosis or an explicitly requested local run. A release request
alone does not require a second copy of CI on the maintainer's machine.

```bash
# Fast unit tests: no database, filesystem, FFmpeg or child processes
npm run test:unit
npm run test:unit -- src/video/motion-spec.test.ts

# Integration tests (*.int.test.ts): SQLite, filesystem, FFmpeg, workers
npm run test:int -- --maxWorkers=2
npm run test:int -- src/library/production-jobs.int.test.ts

# Browser tests: all journeys and accessibility against a throwaway install
# with a fake writer (no network). Real draft exports; needs FFmpeg and Chrome.
npm run test:e2e

npm run typecheck
npm run lint
npm run security:scan
```

A test that opens a database, writes files, or starts a process is an
integration test and is named `*.int.test.ts`. Unit tests run in the Node
environment; start a file with `// @vitest-environment jsdom` when it needs a DOM.
Integration tests inherit a 60-second timeout on Windows and a 20-second timeout
elsewhere. On Windows, integration setup and cleanup hooks also have 60 seconds.
Use the project default unless a test needs more time.

Keep external providers mocked unless live usage is explicitly authorized.
Review visual changes using actual exported frames from existing examples or
CI artifacts for the change. Flag missing evidence and get an explicit request
before starting any local render.

**CI:** every PR runs the fast Linux checks (secret scan, docs links, changed
Markdown and YAML formatting, typecheck, lint and unit tests). Documentation-only
PRs skip the code steps. The required `gate` waits for the fast checks and every
applicable Quality, Website, Series visual and Phonemizer job on that revision.
Only jobs excluded by [the PR path rules](scripts/ci-scope.ts) may skip.
The full Linux and Windows checks run on `main`, nightly, for tags through
Release and on PRs that touch risky paths (including browser tests) or carry
`ci:full`. GitHub can deliver labels separately from PR creation. A `ci:full`
event checks the changed paths first. If they already require Quality, the
revision run owns the only `gate`. Otherwise the label requests full verification
including all applicable path checks. Labels never cancel the revision run.

Full verification includes native builds, process cancellation checks and
separate unit and integration jobs on Linux and Windows. Linux integration
uses two workers. Windows runs both Vitest shards (`1/2` and `2/2`) on separate
runners with one worker each to isolate SQLite fixtures. The gate requires
both shards for the same revision. Every build compiles the app. Full video
matrices are manual.

Keep CI within GitHub's free allowances. Use standard GitHub-hosted runners
for this public repository and keep the default 10 GiB cache limit. Report
elapsed time and total runner minutes separately from billable usage.

The [Node setup action](.github/actions/setup-cached-node/action.yml) keys npm
downloads and the Next.js compiler cache on a copy of the lockfile that omits
only the two matching app versions. Dependency versions and integrity hashes
remain in the key. Every app install uses the original lockfile. Windows and
one Linux job save compiler inputs immediately after a successful build so
later test failures do not discard them. Cold builds follow the same steps.

[Cache maintenance](.github/workflows/cache-maintenance.yml) runs separately
from verification. When a same-repository PR closes or merges into `main`,
the close handler removes only its `refs/pull/<number>/merge` caches without
checking out code. After Quality succeeds on a push to `main` or a nightly run,
a second pass covers earlier closures, forks, Dependabot PRs and late cache
uploads. Both paths check the live PR state and skip open or reopened PRs.

The second pass also retains the two newest Next.js compiler caches per OS and
architecture on `main`. It retires the old compiler key format only after a
replacement exists for that platform. GitHub's normal eviction policy handles
npm downloads and website previews on `main`, unknown keys on `main` and tags.
The sweep checks [synthetic records](scripts/ci-cache-plan.test.jq) before
deleting by cache ID. The workflow summary records the number removed.

CI splits the [browser files](scripts/e2e-groups.ts) across three Linux jobs.
Each Linux job has its own checkout, build, migrated database, writer, voice
fixture, ports and exports, with one Playwright worker and zero retries.

- `creation` starts empty for onboarding, then covers batch, navigation and series.
- `keyboard` sets up Simple mode and the writer before the full prompt, edit,
  render and download journey.
- `studio` prepares the writer and a real pasted export for accessibility and
  automation, then covers podcast, live retry and the remaining creator tools.

Local `npm run test:e2e` still runs the whole suite in one installation. Assign
each new spec file to one group. Every job lists the full suite, checks the
partition and requires exactly one execution of each assigned test. The gate
requires all three jobs to agree on the revision, groups and complete inventory.
Only the podcast journey can skip when the local voice model is absent.

Report merging runs alongside verification using the Playwright CLI and core
from the same lockfile. Both must succeed. Inspect the merged `playwright-report`
artifact, individual `e2e-results` and failing groups' `e2e-traces` for diagnosis.
See [agent rules](AGENTS.md#local-work-and-github-ci).

## Architecture and extensions

- Pages and API handlers: `src/app/` and `src/server/`.
- Repositories, media storage, render orchestration: `src/library/`.
- Shared production schemas and workers: `src/production/`.
- HyperFrames HTML, templates, and motion renderers: `src/engines/hyperframes/`.
- Engine-neutral scene/timing/motion contracts: `src/video/`.
- AI, voice, and stock providers: `src/providers/`.

HyperFrames is the sole video engine. Read [architecture](docs/ARCHITECTURE.md)
and [contributing scenes](docs/CONTRIBUTING_SCENES.md) before extending it.
Do not reintroduce removed Remotion folders or accept executable AI compositions.

## Security and licenses

- Keep keys and tokens out of code, Markdown, screenshots, recordings, and fixtures.
- `.env.example` contains placeholders; `.env.local` and user data stay ignored.
- Enable the staged secret-scan hook with `npm run prepare:hooks`.
- Report vulnerabilities according to [SECURITY.md](SECURITY.md).
- Document provenance, redistribution rights, and required notices for added assets/dependencies.
- Contributions use the application's MIT license; third-party terms stay distinct.
  See [licensing](docs/LICENSING.md).

## Releases

**One feature PR, one verified tag.** The maintainer chooses the release
version. Leave the version unchanged for work without an approved release.

1. Finish the feature, tests, examples and docs in local commits. On that same
   branch run `npm version X.Y.Z --no-git-tag-version` with the chosen version.
   Review the version changes in both package files. Keep `## Unreleased` and
   add a `## X.Y.Z (YYYY-MM-DD)` section below it in `CHANGELOG.md`. Include
   this feature and other changes since the last tag. Include upgrade notes
   for migrations and breaking changes. Commit all three files locally.
2. Push the completed branch when authorized and open one PR with `ci:full`,
   the relevant `area:*` labels and `breaking` if applicable. The legacy
   `npm run release -- minor` command and its patch and major variants create
   a separate PR, so skip them. Use GitHub Actions results for the latest
   commit. Fix failures on the same branch. Respect required reviews.
3. Once approved and green, squash-merge. Switch to `main`, run
   `git pull --ff-only` and verify a clean tree, the expected merge SHA,
   successful checks for that SHA, matching versions and an unused tag.
   If `main` advanced, stop and verify the intended release target.
4. Run `npm run release -- tag --dry-run` and check its version and commit.
   Run `npm run release -- tag` on that verified `main`. Watch the Release
   workflow through publication. It checks Linux and Windows, runs a render
   smoke test, builds the phonemizer source archive and publishes the GitHub
   release from the changelog. Verify the published URL, notes and assets.

Keep migration backups and upgrade tests. Local `npm run release:ready` is
opt-in for maintainers. Publishing to npm and public announcements require
separate approval.

Add yourself to [CONTRIBUTORS.md](CONTRIBUTORS.md) with your merged contribution.
Credit only the people and agents involved. Preserve author/co-author metadata
when merging; do not rewrite released history to add attribution.

For an issue, include reproduction steps, expected/actual behavior, OS, Node
version, and redacted logs or screenshots. Feature requests should explain a
creator use case and a concrete example input/output.
