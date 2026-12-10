# Quality

How a Reel Studio video is judged. Two parts: ten criteria a person scores, and a
frame check that measures what a machine can.

## The rubric (20 points)

Score each criterion 0, 1 or 2 on the finished MP4, with sound. A video ships at
**16 of 20 or more**.

| #   | Criterion                | 2 means                                                                                  | Measured by                                   |
| --- | ------------------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1   | Frame fill               | Every scene uses the frame: content fills at least 45% of the safe area                  | frame check                                   |
| 2   | Hierarchy                | One thing to look at first in every scene; the headline wins                             | review                                        |
| 3   | Legibility at phone size | No text under 2.2% of frame height (9:16); contrast 4.5 to 1, or 3 to 1 for large type   | frame check                                   |
| 4   | Text fit                 | Nothing cut, nothing outside the safe area, no lone last word                            | frame check, `npm run test:copy-fit`          |
| 5   | Motion with purpose      | Motion explains or emphasizes; nothing moves for its own sake                            | review                                        |
| 6   | Pacing                   | Beats alternate fast and slow; no scene feels stuck or rushed                            | review                                        |
| 7   | Variety across scenes    | Neighbouring scenes differ in layout and motion; no near-identical frames                | frame check (near-identical), review          |
| 8   | Caption sync             | The highlighted word is within 80 ms of the spoken word; captions never repeat the title | spot check, frame check (headline vs caption) |
| 9   | Audio balance            | Narration is clear over music; loudness about −14 LUFS                                   | listen, loudness measurement                  |
| 10  | The first three seconds  | Something moves and something is legible before second three                             | review                                        |

1 means acceptable with a clear flaw; 0 means a viewer would scroll past. Record
scores in the PR that changes a video, next to the contact sheet.

## The frame check

`npm run examples:lint-frames` compiles each golden storyboard (`examples/storyboards`)
exactly as production would (same scene plan, same motion plan, estimated timing, no
voice), renders one frame per scene at 60% of the hold in the render browser, and
measures it. It takes about two minutes for the set.

| Check                      | Fails when                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `frame-fill`               | the content's bounding box is under 45% of the safe area                                                           |
| `text-fill`                | the text's bounding box is under 10% of the safe area (a panel must not hide small type)                           |
| `smallest-text`            | text height is under 2.2% of frame height (9:16), 2.6% (16:9), 2.4% (1:1)                                          |
| `contrast`                 | text against the pixels around it is under 4.5 to 1 (3 to 1 for large type)                                        |
| `outside-safe-area`        | text leaves the safe area                                                                                          |
| `headline-equals-caption`  | the caption repeats the on-screen text (80% of its words)                                                          |
| `near-identical-neighbour` | two adjacent scenes differ in 3 bits or fewer of an 8 by 8 perceptual hash                                         |
| `monotony`                 | across a video, adjacent scenes repeat the layout (any), the entrance (over 50%) or look near-identical (over 20%) |

The safe area keeps platform UI clear: on 9:16 the bottom 18% and right 12%, plus 7.8%
at the top and 6% on the left; 16:9 and 1:1 use 7.5% to 10% margins. Content means text,
images, charts and visible blocks; background layers, glows, grain and the progress bar are
ignored. The 2.6% and 2.4% minimums for 16:9 and 1:1 are decisions (the roadmap fixes only
9:16); contrast follows WCAG, with large type at 4% of frame height.

Options: `--only <name>`, `--theme <id>`, `--seed <text>`, `--variety low|medium|high`, `--arrange 1|2|3` (render every scene with one arrangement, to check each design; neighbouring scenes then look alike on purpose, so expect near-identical findings), `--all-formats` (every example in all three formats),
`--out <dir>`, `--write-baseline`, and `--gate` (exit 1 on any failure). Output is
`frame-lint.json` (scene, check, measured value, threshold) and an annotated contact
sheet per example: green dashed is the safe area, cyan the content box, red a failing scene.

The layout contract these checks measure lives in `src/production/layout.ts`: each format has a safe area, a content region (portrait: 14% to 68% of the frame height; landscape: 12% to 78%; square: 12% to 72%) and a caption band beneath it. Scene content fills its region and the text inside is fitted to it; `debugLayout` on the composition props draws the regions.

The check gates: `npm run examples:lint-frames -- --gate` exits 1 on any failure, and the manual render workflow runs it that way. `npm run themes:sheet` renders one storyboard in every registered theme. Add `-- --theme sunset` to inspect a single theme. `npm run seeds:sheet` renders one storyboard under five seeds, and `npm run showcase` renders the golden set with voice into `media/showcase/index.html` for the 20-point review.
Baseline numbers from before the layout work are in
[quality/baseline.json](quality/baseline.json).

## Measure existing exports

Use the same command for Reel Studio exports and local reference files. It reads
the exported video with FFmpeg and FFprobe.

```bash
npm run quality:baseline -- --out .artifacts/quality-baseline.json media/showcase/explainer.mp4
```

Add `--ocr` if Tesseract with English language data is already available. It
samples six frames and reports word-box height as a percentage of frame height
and estimated contrast against nearby pixels. OCR can miss small or stylized
text. The contrast values are estimates, especially on busy backgrounds.

Pass `--annotations annotations.json` to supply scene boundaries and narration
for each input. Use paths relative to the working directory. For a reference
clip, use a plain-text `transcript` path in place of `storyboard`.

```json
{
  "media/showcase/explainer.mp4": {
    "sceneBoundariesSeconds": [9, 15, 23, 31, 39],
    "storyboard": "examples/storyboards/explainer.json"
  }
}
```

- **Sound** reports integrated LUFS, true peak in dBTP, and loudness range in LU
  from the first audio track. Integrated loudness is null for digital silence,
  and the sound section is null for files without an audio track.
- **Pacing** reports detected hard cuts and the lengths between them. It reports
  supplied transitions and their scene lengths separately so dissolves and
  same-layout scene changes can be measured. Use the same annotation method
  across the clips you compare.
- **Narration** reports words per minute of video from the supplied text. The
  denominator includes pauses, and each row identifies which text it used.
- **Typography** reports the minimum, 10th percentile, median, 90th percentile,
  and maximum for the recognized word boxes in the sampled frames.

## Offline Series benchmark

Use a clean source checkout and complete local setup, including the Kokoro weights and voice files, before disconnecting. Supply a second checkout of M12 (`3259e6e`) with its dependencies provisioned to compare the same render path. From the first checkout on macOS:

```bash
sandbox-exec -f tests/fixtures/loopback-only.sb node scripts/series-fixture-studio.mjs verify-series-benchmark.mjs --baseline=../m12-reference
sandbox-exec -f tests/fixtures/loopback-only.sb node scripts/series-fixture-studio.mjs verify-series-workflow.mjs
sandbox-exec -f tests/fixtures/loopback-only.sb node scripts/series-fixture-studio.mjs verify-series-bundle.mjs
```

The policy permits loopback and local sockets. On other systems, provision the checkout first and apply an equivalent outbound firewall policy. Use a disposable checkout because these proofs save synthetic projects and renders under `media/series`. The harness creates scoped temporary tokens and a temporary SQLite database. The SDK uses stdio and the local Studio API. The JSON CLI runs independently with the same storyboard. The camera fixture uploads local artwork to its named slot through MCP.

Each case compiles the entire story, renders once with an empty speech-take cache, renders again with the same cache, replays the M12 CLI with those takes and submits an independent MCP production job. `--only=acting-solo` selects one case. Detailed measurements, per-process logs and videos are under `.artifacts/series-benchmark/run-*/`. The checks compare expanded JSON, voiced timelines, stream metadata and RGB samples at 20%, 50% and 80% of duration. The frame comparison scales samples to 160 × 160 and fails if 1% or more of their channel values differ by over 24 levels. It does not establish perceptual equality at every frame.

The reference machine ran macOS 26.7.3 on an Intel Core i7-9750H, 12 logical CPUs, 16 GiB RAM, with Node 24.18.1, FFmpeg 7.1, Puppeteer 25.18.1 and Chrome for Testing 157.0.8103.78. The timed clean source checkout reused installed dependencies and model files, including MCP SDK 1.31.0. The project lockfile specifies SDK 1.32.2. Cache-cold refers to synthesized takes. Peak RSS comes from the CLI timing process and excludes a sum across concurrent browser and worker processes. Disk counts cover each render's project and encoded files. The measurements are single runs on this machine.

| Fixture           | Voiced seconds | Cold CLI s | Warm CLI s | M12 warm s | Warm delta s | MCP job s | Cold peak MiB | Cold disk MiB | Cached takes / KiB |
| ----------------- | -------------: | ---------: | ---------: | ---------: | -----------: | --------: | ------------: | ------------: | -----------------: |
| `acting-solo`     |          7.664 |      22.06 |      15.85 |      14.22 |        +1.63 |     27.15 |           661 |          7.65 |            2 / 207 |
| `count-stars`     |         12.051 |      23.64 |      17.01 |      16.58 |        +0.43 |     20.49 |           642 |         10.90 |            3 / 216 |
| `essay-courtyard` |         25.550 |      46.93 |      24.91 |      23.87 |        +1.04 |     50.52 |           724 |         21.47 |            6 / 860 |
| `camera-slot`     |          2.455 |      15.06 |      13.30 |      10.88 |        +2.42 |     10.23 |           616 |          3.64 |             1 / 59 |

All four retained every cached take on warm replay. The CLI, scoped MCP and M12 produced identical timing and stream measurements for each fixture. None of the 12 sampled frames had a channel difference over the threshold. Each video contained H.264 and stereo 48 kHz AAC. Warm CLI runs were 0.43–2.42 seconds slower than the M12 runs. The CLI, renderer, voice and composition code are identical across these two revisions. The phase logs show differences in browser calibration, capture and encoding times. These single ordered runs cannot isolate an application performance regression.

For failure paths, run `npm run test:int -- src/library/series-readiness.int.test.ts src/library/series-cloud-takes.int.test.ts --maxWorkers=2` for missing local files and interrupted speech preparation. The scoped workflow above checks a denied submission, a canceled approval request, invalid media, a stale revision and worker completion after the client reconnects. The bundle proof imports the approved episode and asks for the creator’s original cover separately.

The four-case timing measurements cover check-quality exports on one Mac. Windows and Linux exercise the compatibility and integration suites in [group CI](https://github.com/mohitkale/reel-studio/pull/366/checks). High-resolution throughput, every video frame, cross-OS pixel equality and subjective audience or pronunciation ratings are unmeasured.

The separate 288-frame demo comparison reported 21 differences across nine examples against the checked-in Linux image baseline on macOS. The difference view for `before-after-demo` shows text edges and placement. Use `npm run series:visual` on the baseline’s Linux runner for the platform-matched gate. Keep these differences visible when evaluating cross-platform replay.
