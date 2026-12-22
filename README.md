# Reel Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-24_LTS-brightgreen.svg)](https://nodejs.org/)
[![Quality](https://github.com/mohitkale/reel-studio/actions/workflows/quality.yml/badge.svg)](https://github.com/mohitkale/reel-studio/actions/workflows/quality.yml)

**Make short videos, series episodes, and podcasts on your own computer.**

Open **Create → Make a reel** to watch a voiced example. Paste a script, pick
a voice and add your own clips. Try [five short formats](docs/SERIES.md#vertical-reels)
with no writer account. You can also start from a storyboard, use an AI assistant
to draft one, animate a map or export a podcast as audio.

[![Frames from six local exports showing a skit, whiteboard, story, montage, tutorial and meme](docs/assets/creator-reels.jpg)](docs/SERIES.md#vertical-reels)

[Quickstart](#try-it) · [Stickman shorts](#stickman-shorts) · [Series episodes](#series-episodes) · [Cinematic Edits](#cinematic-edits) · [Geo Stories](#geo-stories) · [MCP](#use-it-from-your-agent) · [Gallery](https://mohitkale.github.io/reel-studio/) · [Docs](docs/README.md)

[![Glimpse Season 1 trailer excerpt showing a glowing iceberg, a city at 2:14 a.m., and the Glimpse title](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.gif)](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.mp4)

**Glimpse · Season 1** · [Watch the widescreen trailer excerpt with sound](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.mp4) · [Episode JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.json)

## Stickman shorts

Try a [word-timed double take](docs/SERIES.md#reaction-presets) with the lost-phone skit in Studio or over local MCP. Use [Hook Factory](docs/SERIES.md#hook-factory) to compare quick, deadpan and silent takes without changing the body.

Click a poster to play the GIF. Open its episode JSON in **Series** to remix the scene, cast, and voices.

| Solo adventure                                                                                                                                                                                                                                                                       | Two-person comedy                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.jpg" width="220" alt="Pip counts down beside a rocket in Liftoff"></a> | <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.jpg" width="220" alt="Bob reacts as Ana takes his laptop in Ship It"></a> |
| **Liftoff** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.json)                                                        | **Ship It** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.json)                                                           |

| Three-person explainer                                                                                                                                                                                                                                                                                                       | Robot game show                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.jpg" width="220" alt="Three stickman characters act out script, voice, and motion in Tiny Studio"></a> | <a href="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.gif"><img src="https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.jpg" width="220" alt="A robot host reveals Jupiter as the answer in Bot Quiz"></a> |
| **Tiny Studio** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.json)                                                                                    | **Bot Quiz** · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.mp4) · [JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.json)                                                                   |

## Plan a campaign

From **Create → Promote a product**, [plan up to 30 days](docs/SERIES.md#campaign-factory) or test two openings or reactions. Resume a dated group, preview credited recordings from Assets and record results in local time. Posting requires separate approval. For a recurring show, **Series → New episode** previews the latest saved episode before you draft.

## Try it

Use **Node 24 LTS** (24.15 or newer), **FFmpeg**, **FFprobe** and **Chrome**.
Download the repository or clone it with
`git clone https://github.com/mohitkale/reel-studio.git`.

1. In the repository, double-click **Start Reel Studio.command** (macOS) or
   **Start Reel Studio.cmd** (Windows). On Linux run `node scripts/launcher.mjs`.
   Review the setup prompts and keep the window open. Installation may
   require a download. The browser opens when the local app is ready.
2. For local narration, choose **Continue → Download the voice** in setup.
   Play a sample, then choose **Back**. You can also skip the download.
   In **Your first video**, choose **Use my script** to start with your own
   words. **Save and preview** completes setup. To try a sample, pick a **Local example**, replace **Opening line**
   and choose **Play preview**. The captioned storyboard works offline after
   setup without a voice model, account or API key.
3. Choose **Export sample MP4**. Download the draft on the result page. In
   **Library**, search for your opening line to return to the video or
   choose **Download MP4** on a completed video.
   **Settings → Run setup again** brings back the sample.

For [local development](docs/GETTING_STARTED.md#developer-setup), `npm run dev`
uses Webpack and keeps media routes available during recompilation.
Press Ctrl+C once to stop Studio and its worker.
See the [CLI](docs/CLI.md) and [MCP](docs/MCP.md) for automation.

### Try an editable Series episode

For a complete conversation, choose **Stickman · rooftop** in the Series editor. [Direct shots and pauses](docs/SERIES.md#stickman-20) plans camera changes, gestures and reveals from local storyboard JSON.

Try [Stickman 2.0](docs/SERIES.md#stickman-20) with the **Stickman · notebook** starter. Scrub a pose track, switch the look and preview local choreography. The same editable storyboard works over MCP.

Reels and Series keep background music at the selected level during narration.
Series previews and exports target −16 LUFS. A brief sound effect or loud
syllable no longer turns down the entire episode.

1. Open [Series in your local Studio](http://localhost:3000/series) and choose **New episode**.
2. Under **Start from**, choose the **Myth or fact** example and click **Create**.
3. Click **Preview** to play the episode. Open **Render**, select **Check (360p, fastest)**,
   and click **Render video**. Keep the Studio terminal open. When it finishes, choose
   **Download MP4** or **Thumbnail**. Click the filename beside the file size to open the episode’s renders folder. Selecting a platform makes its MP4 the playback and clipping source.
   **Create trailer** aims for 50 seconds, keeping the hook and explanation together and favoring a reveal. A pulsing **PRECAP** badge identifies the trailer throughout. Choose **Exact time range** for a manual cut. Trailers keep the opening thumbnail even when the selection starts later. Both the full render and trailer dialogs offer **Add branded outro**, off by default. **Copy path** copies the MP4 path. **Delete** removes the selected render after confirmation.

Use [Create](http://localhost:3000) for a short video from a topic or an example.
Paste your script and choose **Use my words**. Choose whether to speak every line
or keep separate headlines silent. Check **Spoken opening** before **Save and preview**.
After adding or renaming scenes, save and choose **Next episode** to continue the show.
Portrait Series previews and exports keep burned-in captions inside the Reels, Shorts and TikTok guides.
Parallel exports keep each scene’s artwork within its own time on screen.
See [two browser tips](docs/assets/browser-breaks.jpg) with illustrated actions and labeled shortcuts.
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
Posting is manual by default. To schedule an approved public video, see
[optional Postiz scheduling](docs/GETTING_STARTED.md#optional-postiz-scheduling).

## Series episodes

Before capture, Reel Studio checks the built video in Chrome and stops on serious layout problems. For Series, the check uses the final narration timing. See [Fixing layout](docs/SERIES.md#fixing-layout) for spacing and timing controls.

Open **Gallery** to play six local examples and [remix a recipe](docs/SERIES.md#remix-and-continue-locally). Compare cuts with sound, deliver the selected Full HD version, [record private post results](docs/SERIES.md#private-results) or [share a credited JSON pack](docs/SERIES.md#community-packs) offline.

Browse [105 gallery stories across 35 formats](docs/SERIES.md#reproducible-pack-gallery). Each has a compact storyboard, an editable episode and a sheet of real frames. [Nine additional cinematic storyboards](docs/SERIES.md#directed-templates) bring the total available through MCP to 114. These features are available from the [source checkout](#try-it).

### Cinematic Edits

[![Twelve frames from A Universe in a Drop, from an atom to a ringed planet and back](docs/assets/cinematic-worlds.jpg)](examples/series/storyboards/universe-in-a-drop.json)

**A Universe in a Drop** takes 12 shots in 18 seconds. [Open its JSON](examples/series/storyboards/universe-in-a-drop.json) to see how the camera, cuts and music fit together. For a smaller first edit, try this exercise.

1. Open **Series → Cinematic Edits**, choose **From Dew to Orbit** and select **Create editable copy**.
2. In **Scenes**, change the first subject from a droplet to a bloom. Choose **Crane** and change the first shot from four to six beats. At 120 BPM the next shot starts at three seconds and the edit grows from eight to nine seconds.
3. Save and preview. Try **Soundtrack** to import your own music and correct the suggested tempo and downbeat. Under **Render**, check offline readiness and choose **Render video**.

[Direct 1–30 shots](docs/SERIES.md#cinematic-edits) with nine procedural subjects, six environments and eight transitions. Choose a camera move or supply 2–12 keyframes per custom path. Adjust focus, roll and speed, add a still or muted clip, or try the three **Vinyl to Saturn** variations. The local score works without speech or a model download.

### Geo Stories

[Make a Geo Story](docs/GETTING_STARTED.md#make-a-geo-story) from a place, follow a paper plane across the Pacific or remix an illustrated journey. [Compare the silent preview with the exported frames](docs/assets/geo-matched.jpg) and try the [MCP walkthrough](docs/MCP.md#geo-stories-over-stdio).

- [Watch six original map shorts](docs/SERIES.md#watch-a-geo-story) in Series, Templates or Examples. [Remix a script or change the subject](docs/SERIES.md#remix-a-story) and draft two more episodes.
- Open **Geo Stories** in Create or Series to find a place and play a captioned preview without a key. [Edit stops, timing and layers](docs/SERIES.md#direct-a-saved-map) in Scenes and [continue a Geo channel](docs/SERIES.md#keep-a-geo-channel).
- [Compare a map plan across Studio, CLI and MCP](docs/SERIES.md#compare-a-map-plan) or [check the frames against a draft MP4](docs/SERIES.md#check-geo-stories-frames).
- Build an [offline map story](docs/SERIES.md#offline-vector-geography) with named stops, coordinates and region highlights. [Align a local PNG](docs/SERIES.md#align-local-imagery) with the map or try the synthetic sample.
- [Import a dated CSV or JSON table](docs/SERIES.md#import-a-dated-map-table) to keep observations with a scene.
- [Play three days of fictional weather and trade](examples/series/geo/weather-flow.json) across the date line. [Trace a fictional archive](examples/series/geo/ink-channel.json) with dated boundaries, disputed legs and gaps. [Compare urban growth on a fixed map](docs/SERIES.md#compare-the-same-ground) and [review sources](docs/SERIES.md#review-and-repair-geographical-sources).

### Channels, seasons and skits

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
In **Plan**, paste your own paragraphs and choose **Use this script**, or
copy the prompt into a writing assistant. Select **Finish remaining visuals locally**
to illustrate supported briefs in one pass, including browser address bar tips. Review repeated drawings and change the illustration layout before export.
You can also choose to export
an unfinished rough cut for feedback. For portrait videos, review the cover
headline and profile grid crop before exporting. On YouTube, pick a scene or
set a headline for the render and creator bundle. Numbered covers separate the
series label from the episode title. In a saved script, choose
**Next episode** to name the show. Reopening a pilot suggests the next number
and the latest settings, with an option to reuse an earlier style.
New short scripts open on the first beat. Choose **Standard** for longer pauses.
For outlines, enter **Target seconds** or put `(45 seconds)` in the heading.
Preview reports narration progress, compares spoken duration with the target
and suggests edits. Render prepares its audio independently.
Check the viewer question, cliffhanger and starting counters before planning
the next episode.

[Compile a skit or factual explainer](docs/SERIES.md#compile-a-compact-storyboard) from a compact, versioned Storyboard v1 file.

Continue a saved Stickman episode with its cast, voices, frame and captions using the [two-step JSON example](docs/SERIES.md#continue-a-stickman-episode).

### Lessons, documentaries and simulations

- Build a [question-led essay](docs/SERIES.md#question-led-essay) or a lesson with [worked maths](docs/SERIES.md#worked-maths), [algorithm traces](docs/SERIES.md#algorithm-memory-and-cache-traces) and [knowledge checks](docs/SERIES.md#language-practice-and-knowledge-checks).
- Run [repeatable experiments](docs/SERIES.md#fixed-step-experiments) or animate [data stories](docs/SERIES.md#data-stories).
- Try a [case file](docs/SERIES.md#investigation-and-puzzle-pack), [comic](docs/SERIES.md#everyday-comic-stories), [business notebook](docs/SERIES.md#business-and-concept-notebook) or [scale lab](docs/SERIES.md#science-and-scale-lab).

Start a historical, biographical or geographic story from one of the nine [documentary presets](docs/SERIES.md#history-biography-and-geography-presets). Each includes editable dates, source notes and a local artwork fallback.

For sourced episodes, attach [frozen claims and source cards](docs/SERIES.md#frozen-claims-and-source-cards) to the storyboard and export an ordered bibliography.

Build local Stickman and preschool stories with bundled cast or original SVG and PNG characters. Preview the [preschool packs and audience checks](docs/SERIES.md#preschool-stories-with-original-characters).

Direct individual shots, compare camera alternatives, and replace artwork from the [local catalog or a community manifest](docs/SERIES.md#browse-and-contribute-local-artwork).

### Review and export

[Check offline render readiness](docs/GETTING_STARTED.md#check-offline-series-production) for a saved episode or JSON fixture.

After rendering, download the selected MP4 or use **Create trailer → Automatic · whole scenes** to assemble a shorter cut from complete scenes and their audio.

Series can [encode during capture](docs/SERIES.md#how-long-a-render-takes) and skip a redundant platform encode after verifying the result. If Chrome reports “Unable to capture screenshot”, Reel Studio retries once with one software worker at the same quality. The Balanced music default is 0.33 with a steady level during narration. Explicit episode volumes still apply.

Series creators can compile [versioned channels and multi-pack seasons](docs/SERIES.md#channel-profiles-and-sequels), or make [short, square and localized cuts](docs/SERIES.md#make-editorial-cuts-from-one-master) from the same JSON through Studio, CLI and scoped MCP.

The [Series production review](docs/SERIES.md#production-review) checks pacing, framing, continuity and sources from saved JSON and returns frame evidence in Studio and MCP.

A finished Series render can be [exported as a local creator bundle](docs/SERIES.md#portable-creator-bundles) with verified remix JSON, alternate thumbnails and voiced subtitles.

Use **Series** in the browser, `npm run series:render` from the [CLI](docs/CLI.md#series-episodes),
or the Series tools in an [MCP client](docs/MCP.md). An assistant can write the episode JSON.
Reel Studio produces the voice, scenes, effects, captions, thumbnail, and MP4 locally.
Series previews and new renders use [adaptive narration](docs/SERIES.md#adaptive-narration) to break up long passages, add breathing room and slow rushed speech across voices.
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
Create and Library show frames from your finished videos. Library updates episode export status and downloads automatically.
The result page shows each production step and a draft preview during export.
After export, edit scenes or choose a different theme on the result page.
Eligible short videos reuse unchanged render sections when you export a scene edit.
**Make other sizes** carries the finished video's look and narration into the other two aspect ratios.
The twenty bundled CC0 music tracks work offline.

## How it works

![An idea becomes a storyboard (the only AI step), then voice, scenes, captions and music are made on your machine and rendered to an MP4](docs/assets/how-it-works.svg)

You or your assistant write a **storyboard** in JSON. With local voices and bundled media,
the studio can produce the video offline. Optional cloud voice providers may charge for speech.
Here is a scene alongside its rendered frame.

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

Try this prompt in a connected stdio client.

> Use list_options to find the cinematic-edits format and the from-dew-to-orbit storyboard. Change the first shot to six beats and give it a crane move. Run create_series_episode with dryRun and brief both true. Show the new shot timings before saving anything.

Use `list_options` with `{"workflow":"features"}` to see which tools are available or `{"field":"index"}` to find individual schemas. [Preview, revise and render a saved sequence](docs/MCP.md#direct-a-sequence-from-json). The default stdio connection exposes 24 tools. Set `REEL_STUDIO_MCP_TOOLS=all` and reconnect for all 111. Token scopes and approval settings still apply.

From a source checkout, run `node scripts/series-fixture-studio.mjs verify-mcp-storyboards.mjs` to check the catalog through a real MCP client in a temporary Studio.

Prefer a terminal? Use the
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

## Visual styles

Reel Studio animates text, charts, maps, illustrated characters and procedural scenes.
You can also bring your own clips and artwork. Camera moves follow the geometry and
layers supported by each format. A prompt alone cannot generate arbitrary live-action
footage or a talking replica of a real person.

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
