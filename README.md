# Reel Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-24_LTS-brightgreen.svg)](https://nodejs.org/)
[![Quality](https://github.com/mohitkale/reel-studio/actions/workflows/quality.yml/badge.svg)](https://github.com/mohitkale/reel-studio/actions/workflows/quality.yml)

**Make short videos, series episodes, and podcasts on your own computer.**

Start with a bundled example, write your own JSON, or draft it with an AI assistant. Reel Studio
turns that JSON into voiced scenes with captions, music, and an MP4 you can download.

[Quickstart](#try-it) · [Stickman shorts](#stickman-shorts) · [Series episodes](#series-episodes) · [Gallery](https://mohitkale.github.io/reel-studio/) · [Docs](docs/README.md)

[![Glimpse Season 1 trailer excerpt showing a glowing iceberg, a city at 2:14 a.m., and the Glimpse title](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.mp4)

**Glimpse · Season 1** · [Watch the widescreen trailer excerpt with sound](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.mp4) · [Episode JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.json)

## Stickman shorts

Click a poster to play the GIF. Open its episode JSON in **Series** to remix the scene, cast, and voices.

| Solo adventure                                                                                                                                                                                                                                                                       | Two-person comedy                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.jpg" width="220" alt="Pip counts down beside a rocket in Liftoff"></a> | <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.jpg" width="220" alt="Bob reacts as Ana takes his laptop in Ship It"></a> |
| **Liftoff** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.json)                                                        | **Ship It** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.json)                                                           |

| Three-person explainer                                                                                                                                                                                                                                                                                                       | Robot game show                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.jpg" width="220" alt="Three stickman characters act out script, voice, and motion in Tiny Studio"></a> | <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.jpg" width="220" alt="A robot host reveals Jupiter as the answer in Bot Quiz"></a> |
| **Tiny Studio** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.json)                                                                                    | **Bot Quiz** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.json)                                                                   |

## Try it

Use **Node 24 LTS** (24.15 or newer), **FFmpeg**, **FFprobe** and **Chrome**.
Download the repository or clone it with
`git clone https://github.com/mohitkale/reel-studio.git`.

1. In the repository, double-click **Start Reel Studio.command** (macOS) or
   **Start Reel Studio.cmd** (Windows). On Linux run `node scripts/launcher.mjs`.
   Review the setup prompts and keep the window open. Installation may
   require a download. The browser opens when the local app is ready.
2. In **Your first video**, pick a **Local example**, replace **Opening line**
   and choose **Play preview**. The captioned storyboard works offline after
   setup without a voice model, account or API key.
3. Choose **Export sample MP4**. Download the draft on the result page. In
   **Library**, search for your opening line to return to the video.
   **Settings → Run setup again** brings back the sample.

See [developer setup](docs/GETTING_STARTED.md#developer-setup) for manual
commands, the [CLI](docs/CLI.md) and [MCP](docs/MCP.md) for automation.

### Try an editable Series episode

1. Open [Series in your local Studio](http://localhost:3000/series) and choose **New episode**.
2. Under **Start from**, choose the **Myth or fact** example and click **Create**.
3. Click **Preview** to play the episode. Open **Render**, select **Check (360p, fastest)**,
   and click **Render video**. Keep the Studio terminal open. When it finishes, choose
   **Download MP4** or **Thumbnail**. Click the filename beside the file size to open the episode’s renders folder. Selecting a platform makes its MP4 the playback and clipping source.
   **Create trailer** picks whole scenes from across this render to fit a target duration. Choose **Exact time range** for a manual cut. **Copy path** copies the MP4 path. **Delete** removes the selected render after confirmation.

Use [Create](http://localhost:3000) for a short video from a topic or an example.
To keep your script, paste it once, select **Use my words**, then **Save and preview**.
The [getting started guide](docs/GETTING_STARTED.md) covers setup and `npm run doctor`.
The [v1.0 validation record](docs/RELEASE_READINESS.md#historical-v10-readiness-record) covers npm availability, MCP client
setup, and Windows testing.

## Organize and deliver client work

In **Library**, create [clients and campaigns](docs/GETTING_STARTED.md#clients-and-campaigns),
select a brand kit and preview moves before assigning work. Review a specific MP4,
add notes at a timestamp and record a decision for that cut. The
[Post planner](docs/GETTING_STARTED.md#plan-and-deliver-a-post) checks the version
and campaign before preparing a local posting package. Geo deliveries include
source editions, media credits, captions and checksums for the approved cut.
Posting stays manual.

## Series episodes

Open **Series → Cinematic Edits** to direct [From Dew to Orbit](docs/SERIES.md#cinematic-edits) or try [nine directed storyboards](docs/SERIES.md#directed-templates) and three Vinyl to Saturn cuts. Choose a starting cut, direct each shot and review the beat grid of an imported soundtrack, then save an editable copy. The vertical loop runs without speech, a model download or an API key.

[Make a Geo Story](docs/GETTING_STARTED.md#make-a-geo-story) from a place, follow a paper plane across the Pacific or remix an illustrated journey. [Compare the silent preview with the exported frames](docs/assets/geo-matched.jpg) and try the [MCP walkthrough](docs/MCP.md#geo-stories-over-stdio).

**Start a channel.** In **Create → Channel starters**, search 14 categories,
pick a sample and replace its words. Choose an illustrated, still or classic
title, name the channel and optionally copy a local brand kit’s accent and
handle. **Save and preview** opens the editor. Use
[Auto B-roll](docs/SERIES.md#auto-b-roll) to match local photos and clips
to scenes and check the proposed placements before applying them.
Next time, open **Series → Continue a channel** to reuse
its look and voice. Already have several scripts? **Create a season** checks
up to 50 episodes together and saves editable drafts. See the
[channel and season guide](docs/SERIES.md#channel-starters).

**Try a skit without an AI writer.** From **Create**, choose **Stickman skit**,
choose a [character pair](docs/SERIES.md#character-pairs) or your own speakers,
name the show and select **Save and preview**. Replace the sample with
your own dialogue, then use **Next episode** to keep the same cast and voices.
[Guided creation](docs/SERIES.md#guided-creation) also works with a script,
a preschool activity, a source excerpt or a maths problem.

Plan an episode from an outline, or start with a format for quizzes, chat stories,
countdowns, explainers, or stickman skits. Edit the narration and visuals scene by scene,
preview them with Kokoro voice, and export vertical, square, or widescreen video.
The episode is a single JSON file you can reuse for the next cut.

[Compile a skit or factual explainer](docs/SERIES.md#compile-a-compact-storyboard) from a compact, versioned Storyboard v1 file.

Start a historical, biographical or geographic story from one of the nine [documentary presets](docs/SERIES.md#history-biography-and-geography-presets). Each includes editable dates, source notes and a local artwork fallback.

[Check offline render readiness](docs/GETTING_STARTED.md#check-offline-series-production) for a saved episode or JSON fixture.

Continue a saved Stickman episode with its cast, voices, frame and captions using the [two-step JSON example](docs/SERIES.md#continue-a-stickman-episode).

[Watch six original map shorts](docs/SERIES.md#watch-a-geo-story) in Series, Templates or Examples. [Remix a script or change the subject](docs/SERIES.md#remix-a-story) and draft two more episodes. Open **Geo Stories** in Create or Series to find a place and play a captioned preview without a key. [Edit stops, timing and layers](docs/SERIES.md#direct-a-saved-map) in Scenes and [continue a Geo channel](docs/SERIES.md#keep-a-geo-channel). [Compare a map plan across Studio, CLI and MCP](docs/SERIES.md#compare-a-map-plan) or [check the frames against a draft MP4](docs/SERIES.md#check-geo-stories-frames). Build an [offline map story](docs/SERIES.md#offline-vector-geography) with named stops, coordinates and region highlights. [Align a local PNG](docs/SERIES.md#align-local-imagery) with the map or try the synthetic sample. [Import a dated CSV or JSON table](docs/SERIES.md#import-a-dated-map-table) to keep observations with a scene. [Play three days of fictional weather and trade](examples/series/geo/weather-flow.json) across the date line. [Trace a fictional archive](examples/series/geo/ink-channel.json) with dated boundaries, disputed legs and gaps. [Compare urban growth on a fixed map](docs/SERIES.md#compare-the-same-ground) and [review sources](docs/SERIES.md#review-and-repair-geographical-sources).

For sourced episodes, attach [frozen claims and source cards](docs/SERIES.md#frozen-claims-and-source-cards) to the storyboard and export an ordered bibliography.

Build local Stickman and preschool stories with bundled cast or original SVG and PNG characters. Preview the [preschool packs and audience checks](docs/SERIES.md#preschool-stories-with-original-characters).

Direct individual shots, compare camera alternatives, and replace artwork from the [local catalog or a community manifest](docs/SERIES.md#browse-and-contribute-local-artwork).

Use **Series** in the browser, `npm run series:render` from the [CLI](docs/CLI.md#series-episodes),
or the Series tools in an [MCP client](docs/MCP.md). An assistant can write the episode JSON.
Reel Studio produces the voice, scenes, effects, captions, thumbnail, and MP4 locally.
Series and Stickman can also use [optional Cartesia and ElevenLabs voices](docs/SERIES.md#series-voice-providers) for English, Hindi and Hinglish. Review the lines before spending credits. Once speech is cached, rendering runs locally.

See the [Series guide](docs/SERIES.md), [bundled examples](examples/series), and
[full Glimpse episodes](docs/series/episodes/README.md).

- **Plan and edit** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-plan-edit.mp4) · [GIF](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-plan-edit.gif) · [Plan tab](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-plan.jpg) · [Scene editor](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-editor.jpg)
- **Preview and export** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-preview-export.mp4) · [GIF](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-preview-export.gif) · [Desktop](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-preview.jpg) · [Phone](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-mobile.jpg) · [Export screen](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-render.jpg)
- **More Series examples** · [Montage MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-hero.mp4) · [GIF](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-hero.gif) · [Still](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-hero.jpg) · [Narrated myth-or-fact episode](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-series-episode.mp4)

## What it makes

Every video below was made from a short JSON file in [`examples/storyboards`](examples/storyboards).
Click one for the full MP4 with sound, or watch the
[three-video storyboard montage](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/hero.mp4).

|                                                                                                                                                                                                            |                                                                                                                                                                                                                           |                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![Listicle](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-listicle.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-listicle.mp4)    | [![Product launch](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-product-launch.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-product-launch.mp4) | [![How-to](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-how-to.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-how-to.mp4)                         |
| [![Explainer](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-explainer.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-explainer.mp4) | [![Data story](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-data-story.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-data-story.mp4)             | [![Developer demo](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-developer-demo.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/gallery-developer-demo.mp4) |

**Thirty more, across ten niches** (tech, coding, finance, fitness, history, productivity,
product launches, language learning, science, books), each with its storyboard and the command to
make it again: the [showcase wall](https://mohitkale.github.io/reel-studio/showcase.html) and a
[45-second montage](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/montage.mp4).

Also: **podcasts** with one or two hosts (WAV or chapter-tagged MP3, transcript, video audiograms),
vertical, square or wide output, captions you can edit, and your own footage and music.
Each MP4 export comes with a local folder for posting, including both thumbnail
sizes, caption files, the storyboard, title, description and hashtags.
Create and Library show frames from your finished videos.
The result page shows each production step and a draft preview during export.
After export, edit scenes or choose a different theme on the result page.
Eligible short videos reuse unchanged render sections when you export a scene edit.
**Make other sizes** carries the finished video's look and narration into the other two aspect ratios.
The twenty bundled CC0 music tracks work offline.

## How it works

![An idea becomes a storyboard (the only AI step), then voice, scenes, captions and music are made on your machine and rendered to an MP4](docs/assets/how-it-works.svg)

An AI model, or you, writes one small JSON file, the **storyboard**. Everything after that is
ordinary software: the same storyboard gives the same video, with no cloud render and no
per-video fee. A scene in the file and the frame it becomes:

<table><tr><td>

```json
{
  "type": "hook",
  "headline": "Stop clicking through Excel",
  "narration": "Most people lose hours a week to the mouse. These five Excel shortcuts will win some of that time back."
}
```

</td><td><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/frame-listicle.jpg" alt="The first frame of the listicle video" width="180"></td></tr></table>

The full format is in [STORYBOARD.md](docs/STORYBOARD.md); there is a JSON Schema in
[`schemas/storyboard.v1.json`](schemas/storyboard.v1.json).

## Use it from your agent

**Create → Connect my assistant** prepares a local configuration for Claude
Desktop, Codex or Antigravity. Test discovery first, then ask for a dry run of
your storyboard. See [MCP setup](docs/MCP.md#setup) for permissions and the
optional [HTTP interface](docs/MCP.md#optional-http-interface).

Add the server to Claude Code, Cursor, Codex or any MCP client and ask for a video. It finds or
starts the studio itself and needs no token on your own computer.

```json
{
  "mcpServers": {
    "reel-studio": {
      "command": "node",
      "args": ["/path/to/reel-studio/bin/reel-studio.mjs", "mcp"]
    }
  }
}
```

![An agent makes a video through the MCP server](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/mcp-terminal.gif)

Ask a connected assistant to [write and check a Storyboard v1](docs/MCP.md#choose-a-storyboard-and-check-it) with the `write-storyboard` prompt. It can retrieve editable JSON for any Series format, individual camera and scene schemas, standalone videos and podcasts. A storyboard dry run shows the plan before anything is saved or rendered.

From a source checkout, run `node scripts/series-fixture-studio.mjs verify-mcp-storyboards.mjs` to check the catalog through a real MCP client in a temporary Studio.

The default tools include core production and Series. Additional editing tools are opt-in. See [MCP](docs/MCP.md). No agent? Use the
[command line](docs/CLI.md): `node bin/reel-studio.mjs render story.json -o story.mp4`.
An agent can review exported frames and revise a headline using the existing narration.

## Use it in the browser

![Typing a prompt and getting a finished video](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/ui-prompt-to-video.gif)

<sub>The wait while the video is made is shown twelve times faster. Mobile works too: [home](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/ui-home-mobile.png), [result](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/ui-result-mobile.png).</sub>

The running studio with a video made from the bundled demo storyboard.

Long storyboards with chapter markers can run up to ten minutes. Completed render
sections are reused when the job is retried. See [Storyboard](docs/STORYBOARD.md).
Recording clips can use an animated presenter. Pro mode adds position and scale controls.
See [Animated presenter](docs/LOCAL_AI.md#animated-presenter).

|                                                                                                            |                                                                                                         |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| ![Create: one box, a format, a length and a look](docs/assets/screens/home.jpg)                            | ![Result: watch, share and download the MP4](docs/assets/screens/result.jpg)                            |
| ![Editor: every scene, its text and its voice script, with a live preview](docs/assets/screens/editor.jpg) | ![Scene types: each one drawn with sample content in every format](docs/assets/screens/scene-types.jpg) |

Automation is the default and manual editing is always one switch away (Simple and Pro).
On **Create**, open **Examples** for looping previews and storyboards you can
edit and export with the local engines. See [Getting started](docs/GETTING_STARTED.md#start-from-an-example).
Regenerate these four screenshots with `npm run demo:assets -- --only screens`.

## Themes and scene types

Choose Sunset for travel and photography, Forest for hiking and wellness,
High Contrast for bright text on dark panels, or Retro Terminal for amber
monospaced headings. Explore the frame-checked examples and learn how to add your own.
[themes](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/sheet-themes.jpg) ·
[scene types](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/sheet-scene-types-portrait.jpg) ·
[how to add one](docs/CONTRIBUTING_SCENES.md).

## Local first

|                        | Runs on your computer             | Optional cloud            |
| ---------------------- | --------------------------------- | ------------------------- |
| Writing the storyboard | You, Ollama, LM Studio, llama.cpp | Gemini, OpenAI            |
| Voice                  | Kokoro                            | ElevenLabs, Cartesia      |
| Video, captions, music | Always local                      | None                      |
| Stock footage          | Your uploads                      | Pexels, Pixabay, Unsplash |

Projects and outputs stay on your machine; a provider sees data only if you turn it on.

## What it is and is not

It makes **motion-graphics videos**: text, charts, quotes, lists and code on animated scenes,
with a voice, captions and music. It is free, local and repeatable. It does **not** make talking
avatars of real people or generated footage of invented scenes. If you want those, use a tool
built for them; you can still bring your own clips.

## Contribute

**Star** the repository if you want to find it again, [fork it](https://github.com/mohitkale/reel-studio/fork)
to build on it, or [report an issue](https://github.com/mohitkale/reel-studio/issues/new/choose)
with a storyboard or episode that reproduces the problem.

Add a [scene type or theme](docs/CONTRIBUTING_SCENES.md), a [presenter](docs/CONTRIBUTING_PRESENTERS.md)
or a [storyboard](examples/storyboards). Start with [CONTRIBUTING.md](CONTRIBUTING.md).
Measure sound, pacing and text in existing MP4s with `npm run quality:baseline`.
[Quality guide](docs/QUALITY.md#measure-existing-exports).

All guides: [docs](docs/README.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) ·
[Security](SECURITY.md).

The [v3 roadmap](https://github.com/mohitkale/reel-studio/issues/305) follows the [v2 development pause](https://github.com/mohitkale/reel-studio/pull/296). See the [v3 release evidence](docs/RELEASE_READINESS.md#v3-source-release-decision) and [published releases](https://github.com/mohitkale/reel-studio/releases).

Built by **[Mohit Kale](https://github.com/mohitkale)** with Cursor Agent, OpenAI Codex and
[Claude Code](https://claude.com/claude-code). App code is **MIT**; HyperFrames is
**Apache-2.0**; the speech phonemizer is **GPL-3.0-or-later**; models, fonts and providers keep
their own terms ([licensing](docs/LICENSING.md)).

Series creators can compile [versioned channels and multi-pack seasons](docs/SERIES.md#channel-profiles-and-sequels), or make [short, square and localized cuts](docs/SERIES.md#make-editorial-cuts-from-one-master) from the same JSON through Studio, CLI and scoped MCP.

The [Series production review](docs/SERIES.md#production-review) checks pacing, framing, continuity and sources from saved JSON and returns frame evidence in Studio and MCP.

A finished Series render can be [exported as a local creator bundle](docs/SERIES.md#portable-creator-bundles) with verified remix JSON, alternate thumbnails and voiced subtitles.

Browse [102 reproducible stories across 34 Series packs](docs/SERIES.md#reproducible-pack-gallery), with compact JSON, editable episodes and real frame sheets.
