# Release readiness

## Geo Stories candidate

[Tracker #405](https://github.com/mohitkale/reel-studio/issues/405) uses
**v3.1** as a planning label for the work after [PR #404](https://github.com/mohitkale/reel-studio/pull/404).
Use [#438](https://github.com/mohitkale/reel-studio/issues/438) and the linked
integration PR for the tested revision, checks, failures, focused reruns and
limitations. The earlier measurements below belong to their original revisions.
Merging the code leaves the version, tag, package publication and release
announcement for separate maintainer approval. Posting remains manual.

### Candidate review

Use disposable Studio storage and synthetic material. Before changing a
working installation, [back up](GETTING_STARTED.md#upgrading-and-rolling-back)
the Studio home, database and media together. Rehearse recovery in a
separate copy. Keep the original render, its `.remix.json` and the matching
bundle together.

1. **Start offline.** After setup, open [Geo Stories](SERIES.md#offline-vector-geography)
   at 375 px. Choose a place with the keyboard, resolve an ambiguous match
   and play the silent captioned draft. Check reduced motion, then
   [remix a route](SERIES.md#remix-a-story) and continue the channel.
   Confirm that an older atlas, dated story and ordinary episode still open.
2. **Check the same input.** Compare [Studio and CLI](SERIES.md#compare-a-map-plan)
   with a [stdio MCP dry run](MCP.md#geo-stories-over-stdio). If using a
   writer, ask it to produce only Storyboard v1 JSON. Check stop coordinates,
   dates and draft cue times, then repair a missing source and replace a
   missing or restricted image.
3. **Inspect the output.** Follow the [frame comparison](SERIES.md#check-geo-stories-frames).
   Label preview sheets separately from frames decoded from a draft MP4.
   Compare shared timestamps around the date line and globe transition.
   Inspect markers, credit lines, captions and missing values in portrait,
   square and landscape. Record viewport, hardware and timing conditions.
   The seek-to-paint interval includes the display refresh wait. The
   benchmark measures browser work and excludes video encoding.
4. **Recover the approved cut.** Rehearse cancellation and retry. In two
   campaigns with the same name, edit a layer after approving A. Verify the
   [local delivery](GETTING_STARTED.md#plan-and-deliver-a-post) still identifies
   the selected campaign, kit and original A. Inspect the MP4, thumbnails,
   both subtitle files and the [credits and source revisions](LICENSING.md#geo-stories-sources-and-delivery).
   Test a modified manifest and an interrupted handoff without posting.

Before merge, check the latest PR head, required reviews and applicable
Ubuntu, Windows, site and visual results. After an authorized squash merge,
compare the refreshed `main` tree with the tested candidate and record its
automatic check results in the tracker. Full golden renders and the release
matrix remain opt-in.

## v3 source release decision

The [v3 roadmap and ticket states](https://github.com/mohitkale/reel-studio/issues/305) track the 44 acceptance tickets. The table links the implementation, representative exported frames and boundaries of the verified workflows. The final group closes #344–349 on merge. Publication requires a separate maintainer decision.

| Milestone                               | Merged work and checks                                       | Render evidence                                                    | Scope of the evidence                                                                     |
| --------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| M01 · Reliability                       | [PR #361](https://github.com/mohitkale/reel-studio/pull/361) | [Frames](assets/series-acting-continuity.jpg)                      | The offline proof starts with a provisioned local voice model and browser.                |
| M02 · Compact authoring                 | [PR #361](https://github.com/mohitkale/reel-studio/pull/361) | [Frames](assets/series-compact-packs.jpg)                          | Compilation produces editable Series JSON. Authored overrides can lock individual scenes. |
| M03 · Art and local media               | [PR #362](https://github.com/mohitkale/reel-studio/pull/362) | [Frames](assets/series-local-artwork.jpg)                          | Creator files require local rights and replacements when a project moves.                 |
| M04 · Shot direction                    | [PR #362](https://github.com/mohitkale/reel-studio/pull/362) | [Frames](assets/series-directed-framing.jpg)                       | The director selects from five named framings.                                            |
| M05 · Skits and acting                  | [PR #363](https://github.com/mohitkale/reel-studio/pull/363) | [Frames](assets/series-performance-packs.jpg)                      | Rigged poses and actions use the local character library.                                 |
| M06 · Original characters and preschool | [PR #363](https://github.com/mohitkale/reel-studio/pull/363) | [Frames](assets/series-preschool.jpg)                              | Child-audience findings support creator review.                                           |
| M07 · Editorial essays                  | [PR #364](https://github.com/mohitkale/reel-studio/pull/364) | [Frames](assets/series-question-led-essay.jpg)                     | Source cards preserve supplied evidence. Factual review stays with the creator.           |
| M08 · Worked lessons                    | [PR #364](https://github.com/mohitkale/reel-studio/pull/364) | [Frames](assets/series-teaching-traces.jpg)                        | Lessons use bounded steps. Language practice requires supplied text and supported voices. |
| M09 · Geography and history             | [PR #364](https://github.com/mohitkale/reel-studio/pull/364) | [Frames](assets/series-dated-history.jpg)                          | Dated boundaries require supplied, credited geometry.                                     |
| M10 · Simulation and data               | [PR #365](https://github.com/mohitkale/reel-studio/pull/365) | [Frames](assets/series-four-experiments.jpg)                       | Four bounded models illustrate the stated assumptions.                                    |
| M11 · Story and niche packs             | [PR #365](https://github.com/mohitkale/reel-studio/pull/365) | [Frames](assets/series-everyday-comic.jpg)                         | The case, comic, concept and scale examples use synthetic stories.                        |
| M12 · Channels and seasons              | [PR #365](https://github.com/mohitkale/reel-studio/pull/365) | [Frames](assets/series-editorial-cuts.jpg)                         | Localization uses supplied translations, voice choices and pronunciations.                |
| M13 · Production review and MCP         | [PR #366](https://github.com/mohitkale/reel-studio/pull/366) | [Frames](assets/series-production-review.jpg)                      | Nine measured rules support manual overrides. Private media stays with its creator.       |
| M14 · Gallery and release verification  | [PR #366](https://github.com/mohitkale/reel-studio/pull/366) | [Frames](../examples/series/gallery/question-led-essay/frames.jpg) | M14 covered 32 packs with three stories each. Three were landscape only.                  |

### Creator experience candidate

[Release tracker #370](https://github.com/mohitkale/reel-studio/issues/370)
extends the source roadmap with eight creator milestones. Follow the
[quickstart](GETTING_STARTED.md#install-and-run), [guided editor](SERIES.md#guided-creation)
and [delivery guide](GETTING_STARTED.md#plan-and-deliver-a-post). The
[preview sheet](assets/creator-previews.jpg) shows synthetic scripts,
three channel styles and three framing choices. The [draft contact
sheet](assets/creator-export.jpg) contains frames decoded from the local
MP4. See [#403](https://github.com/mohitkale/reel-studio/issues/403) for
the checks on the actual candidate and the final main revision.

- On a configured macOS machine with Node 24.18.1, a fresh profile at
  375 × 810 reached the personalized, playing storyboard in 7.1 seconds
  from navigation on the development server. It took two clicks and a
  text edit. The production browser test reached it in 1.97 seconds.
  These automated timings exclude setup, server startup, human typing,
  model downloads and rendering. The development run isolated hot reload
  and Series speech. The production test uses the local export path.
- A new local assignment index starts empty. Back up the Studio home
  directory alongside the database and media before upgrading. Rehearse
  recovery with `node scripts/verify-series-v2-upgrade.mjs <v2-checkout>`
  from the candidate. The paired v2 database, project JSON and media
  checksums must survive restoration. Opening v2 does not display the new
  client, review or posting records.
- A manual scheduler handoff creates local files. Reviewers must check
  media rights and destination requirements before sharing. No platform
  credentials are needed for the rehearsal.

### Verification and limits

- Replay a single story from the [pack gallery](SERIES.md#reproducible-pack-gallery). The original v3 gallery covered 96 compact inputs and 270 frames. With the six Geo stories, the [catalog](../examples/series/gallery/catalog.json) lists 102 inputs across 34 packs and 288 combinations of story and aspect ratio. The generated coverage table counts unique registry entries and records gaps against the longer-term catalog targets.
- Run the [offline benchmark](QUALITY.md#offline-series-benchmark) for the skit, counting story, editorial essay and imported image. Install dependencies, browser, FFmpeg and the required voice weights before blocking outbound connections. The [SDK transcript](MCP.md#local-series-production-transcript) includes scopes, approvals, canceled work and reconnecting by job ID.
- Linux and Windows run the full quality gate. Linux additionally runs browser journeys and compares the demo frames with its image baseline. Windows visual equivalence, high-resolution performance on all platforms and subjective audience review remain unmeasured. On macOS 21 of 288 historical demo frames exceeded the Linux baseline threshold. All 21 difference images were byte-identical when produced with the merged M12 code on the same Mac.
- The [upgrade guide](GETTING_STARTED.md#upgrading-and-rolling-back) covers backups and restoring the prior release. On macOS, `node scripts/verify-series-v2-upgrade.mjs ../reel-studio-v2` exercised the actual v2.0.0 and current project APIs. The disposable test created two Series episodes, independent media copies and a database project, applied migrations, edited the upgraded copies and reopened the originals from a paired backup using v2. All JSON, media checksums and the database record matched. Both trees had 21 migrations.
- The production dependency audit identified vulnerable transitive versions of `cross-spawn` and `tar`. The lockfile now selects 7.1.2 and 8.0.2 respectively, and `css-what` 8.1.0. The audit reports zero critical findings and three high findings accounted for by the [existing voice dependency exceptions](security-exceptions.json). The license inventory covers nine font families, 20 music tracks and 14 dependency families with non-permissive or undeclared licenses.
- Share media only under the applicable rights. Creator bundles retain timing, credits and the finished render. The manifest lists private cover art and other files to supply locally. See [licensing](LICENSING.md) and [creator bundle contents](SERIES.md#portable-creator-bundles).

### Maintainer publication

Follow the [single-PR release procedure](../CONTRIBUTING.md#releases). Include the approved version and changelog with the features before the first push. Use GitHub Actions and existing export evidence. Reserve the local readiness suite for an explicit request. Tag the verified merge on `main` and monitor the Release workflow. Package publication and public announcements require separate approval.

## Historical v1.0 readiness record

The remainder records the November 2026 pre-1.0 review and its publication decisions.

What has to be true before `v1.0.0` (roadmap L6, issue #139), what is checked by a command, and
what is still open. 1.0 is a promise that the storyboard contract, the command line and the MCP
tools are stable; nothing is tagged until every line below is ticked with evidence.

```bash
npm run release:ready            # every check a machine can run, in one table
npm run release:ready -- --quick # skips the production build, browser journeys and frame check
```

It writes `.artifacts/release-ready.json`, exits 1 if anything that ran failed, and lists the
checks that need a person or a published package as **waiting**, never as passed.

Status as of 20 Nov 2026 (package version 0.8.0; the next release number is the maintainer's call).

## The checklist

| Line from the issue                                                     | Status                            | Evidence and how to re-run                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Freeze Storyboard v1; additive-only policy documented                   | **Done**                          | Policy in [STORYBOARD.md](STORYBOARD.md#versioning-and-stability). `src/storyboard/schema-compat.test.ts` compares the published schema with `tests/fixtures/storyboard-v1/frozen.schema.json` and fails on any change that would refuse an old document. Moving the baseline: `npm run storyboard:freeze`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Compatibility test: golden storyboards still validate and render        | **Done**                          | The same test lints the twelve frozen golden storyboards (no errors, no repairs), plans them and builds their compositions. Frame check of the live examples: `npm run examples:lint-frames` (11 videos, 0 failures; the podcast has no frames).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Clean-machine install through `npx` on macOS, Linux and Windows         | **Blocked**                       | The package is not published (`"private": true`, #110). A packed tarball is 64.5 MB and 1,877 files. Needs M1 first, then the install run on three systems.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Upgrade test from v0.8.0 data: projects open and export                 | **Done**                          | `npm run test:upgrade-v080` builds the exact v0.8.0 schema from the git tag, saves a project with a voice take, upgrades it with the real migration script, checks every saved column survived, opens the project and exports a draft MP4 from the saved take (6.0 s, video and audio). 12 seconds.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Older upgrades still work                                               | **Done**                          | `npm run test:release-upgrade` (v0.3.0 and v0.4.0 data, backup and restore, fresh setup). It had been failing since v0.8.0 (a hard-coded migration count and a hand-kept list of tables to drop); both now follow the repository.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Full gate, browser journeys, frame check on the release commit          | **Run once, on the working tree** | On this branch: `typecheck`, `lint`, 1,555 unit tests, 333 integration tests, production build, 16 browser tests (4.8 minutes), frame check of 11 examples. Must be re-run on the release commit with `npm run release:ready`, and the full CI (`ci:full`, Windows) green on it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Render showcase on the release commit                                   | **Waiting**                       | `npm run showcase` renders the golden set with voice, captions and music (about 70 minutes) and someone reviews it ([QUALITY.md](QUALITY.md)). The maintainer decides when.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Security pass: loopback binding                                         | **Done**                          | The supervisor binds to `127.0.0.1` unless `REEL_BIND_HOST` is set (`scripts/supervise.mjs`); `nextServerFlags` adds `--hostname 127.0.0.1` to bare `dev` and `start`, and `src/library/worker-supervision.int.test.ts` covers it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Security pass: MCP secret handling                                      | **Done**                          | The per-install secret is created with mode 0600 and the MCP server authenticates with it (`src/server/local-engine.ts`, tests in `local-engine.test.ts`). Tokens for remote studios are named and scoped ([MCP](MCP.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Security pass: download checksums                                       | **Done**                          | `doctor --fix` fetches a pinned FFmpeg and verifies its checksum; a tampered file is deleted and rejected ([CLI](CLI.md)). The voice model download resumes after an interruption and is checked against the checksum the model host publishes (`src/library/voice-model.ts`); that checksum comes from the host, not from this repository.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Security pass: dependency audit                                         | **Done, with exceptions**         | `npm run audit:check`. Before this change the production tree had 1 critical package (**Next.js: two critical advisories, unauthenticated remote code execution through image optimisation and through `use cache`**) and 11 high ones. Updated `next` 16.3.8 to 16.4.6, `zod` 4.6.5 to 4.6.7, `prisma`, `@prisma/client` and `@prisma/adapter-better-sqlite3` 7.10.0 to 7.10.1, and the transitive `puppeteer`, `chromium-bidi` and `hono` packages. **Now 0 critical, 3 high** (`sharp`, through `kokoro-js` and `@huggingface/transformers`, no fix exists); the reasoning and a review date are in [security-exceptions.json](security-exceptions.json), and the gate fails when an unlisted advisory appears or an exception expires. On 20 Nov three new advisories appeared (Effect ReDoS, reached through the Prisma config loader); `overrides` now pins `effect` to 3.22.5 and the upgrade tests pass with it. |
| Security pass: secret scan                                              | **Done**                          | `npm run security:scan`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Licence inventory current                                               | **Done**                          | `npm run licensing:check` derives the inventory from what ships: six bundled font families (all OFL-1.1, notices present), twenty CC0 music tracks, icons, GSAP, presenters, FFmpeg, the GPL phonemizer with its source archive, and every production dependency with a non-permissive or undeclared licence. It found seven undocumented ones (sharp and libvips under LGPL, elkjs under EPL-2.0, caniuse-lite under CC-BY-4.0, argparse, expand-template and the undeclared HyperFrames package metadata); they are now in [LICENSING.md](LICENSING.md).                                                                                                                                                                                                                                                                                                                                                               |
| Tag `v1.0.0`, publish npm, publish the release with the showcase videos | **Waiting**                       | The maintainer's: needs the gates above, M1, and a decision on the version number. `npm run release` cuts the tag from a verified `main` commit ([CONTRIBUTING.md](../CONTRIBUTING.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

"`npx reel-studio@1.0.0` works on three operating systems" (the second Done-when line) is
therefore **not met**: it depends on publishing the package.

## Known gaps

Found while preparing this list. None is a reason to hide the release; each is a reason to say
so plainly (see the claims table in [LAUNCH.md](LAUNCH.md#3-what-we-can-say-and-what-we-cannot-yet)).

- **The npm package.** Private, 64.5 MB, 1,877 files, with no `files` allow-list. Publishing it is
  its own piece of work (#110, #117).
- **MCP client install guides** are written from each client's documentation; none has been run in
  the real client (#208 to #211).
- **The look of the output is not where the maintainer wants it.** On 20 Nov the maintainer
  reviewed real-content videos (NASA photographs, a Mars explainer) and found the visuals, the
  sound and the voice not premium. This release fixes loudness (-16 LUFS, no chimes, a quiet music
  bed), makes picture scenes show the photograph, and puts text scenes over supplied pictures
  (#246). The 16/20 rubric in [QUALITY.md](QUALITY.md) has still not been scored by a person.
- **Maintainer review** is still needed for the stings, the beat-aligned scene starts and the launch
  video end to end. The 30-second presenter lip-sync sample passed maintainer review at normal and
  half speed.
- **No real Ollama run** (the writer success target is unmeasured, #191), no real ComfyUI run, no
  10-minute recording run, and non-English pronunciation is unsupported (the vendored eSpeak has the
  English dictionary only).
- **Windows** is exercised in CI only.
- **The dark-theme `terminal` scene** draws on a light panel with small text.

## For the release itself

These steps record the historical v1.0 plan. For current releases, use the
[single-PR release procedure](../CONTRIBUTING.md#releases).

1. `git pull --ff-only` on `main`; wait for the full CI (`ci:full`) green on that commit.
2. `npm run release:ready` (no `--quick`); attach `.artifacts/release-ready.json` to the release issue.
3. `npm run showcase`, review the videos, link the review.
4. On a clean machine of each system: clone the release tag and run the launcher through the
   first video.
5. `npm run release`, then publish the release with the showcase videos.
6. Re-run `npm run demo:assets` and `npm run launch:assets` if the product changed, then follow
   [LAUNCH.md](LAUNCH.md).
