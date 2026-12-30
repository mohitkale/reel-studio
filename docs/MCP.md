# Reel Studio MCP server

A stdio [Model Context Protocol](https://modelcontextprotocol.io) server that lets
external AI tools build and edit **video storyboards**, **audio**, **podcasts**, and
**audiograms** in a running Reel Studio app.

It talks to the app **only over its REST API** with a bearer token — it never
touches the database directly. Check the [tool inventory](#choose-a-storyboard-and-check-it) for the active mode and controls that belong in Studio. The following limits apply.

- Project, take, render and podcast deletion stay in Studio. Scene revisions and cast edits can change content.
- Change configuration and secrets such as API keys in Studio.
- ⏸️ legacy tokens keep video rendering behind web approval
- ✅ named scoped tokens can opt into bounded unattended rendering, with provider,
  duration, batch, and finite paid-request limits
- ✅ podcast audio generation **does** run when you call `create_podcast_take`
  (same as the web Generate button; cloud providers may use TTS credits)

## Setup

Open **Create → Connect my assistant**. Select the client, enter the full paths
to your Reel Studio folder and Node executable, and merge the generated entry
into your existing client configuration. Restart the client. Use **Copy read-only test**
to request the Stickman sample title. Then try **Copy first draft prompt**.
The prompt asks for a dry run. It does not restrict local server permissions.

Your client controls account access and usage limits. This setup does not
transfer API credits, import subscription credentials or connect web chat apps
to your computer. An assistant can receive the text, pictures and sound returned
by its tools. Use a trusted client and inspect the storyboard before saving.

To use a [channel starter](SERIES.md#channel-starters), choose one in Studio
and click **MCP prompt**, or ask a connected client to follow these steps.

1. Call `list_series_formats` with `{"starter":"all"}` to see category IDs.
   Send `{"starter":"food"}` to the same tool for one example. Send the
   starter argument alone. Both stdio and HTTP support this flow.
2. Adapt `sampleJson` to your own material. Keep the scene keys and the
   opening title’s `illustration.subject`. Set `illustration.still` to `true`
   for a static drawing or omit `illustration` for the classic title. Update
   the narration, on-screen words and reveal cues together. The sample
   contains no private script, channel settings or local media.
3. Call `create_series_episode` with the compact `storyboard` and
   `dryRun: true`. Review the result. After approval, use write access,
   `dryRun: false` and a fresh `requestKey`. Reuse that key only when retrying
   the same save. Rendering is separate.

A form or topic request cannot use storyboard-only dry runs or request keys.
For a read-only check of form rows, use `batch_series_episodes` with `check: true`.

Add the server to your AI tool and ask for a video. Nothing else is needed: the first time
it runs, `reel-studio mcp` finds a studio engine on this computer or starts one in the
background, and authenticates with a per-install secret kept in `.data/local-secret`
(mode 0600; `REEL_STUDIO_HOME` moves the data directory). Two clients at once share one
engine, and the studio UI opened later shows the same projects. Because you launched the
client on this computer, rendering is allowed by default; paid providers stay off unless
you enable them in Settings.

From a clone, the config is (also `.mcp.json.example`, with the path to your clone):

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

Logs go to stderr and to `.data/mcp.log` (the engine's own output is in `.data/engine.log`);
stdout carries only protocol messages. The server reports the version from `package.json`.

For a remote or shared studio, use a token instead: in the app open **Settings → AI tools /
MCP**, **Generate token**, and run the server with `REEL_STUDIO_URL` and
`REEL_STUDIO_MCP_TOKEN` set (`npm run mcp` still works). Renders from a token wait for
approval unless the token is scoped for automatic production. Not built yet: stopping an
engine that the MCP server started after an idle timeout, and the published `npx` command.

## Add it to your client

Every client below runs the same command, `node /path/to/reel-studio/bin/reel-studio.mjs mcp`
(replace the path with your clone). Reel Studio isn't published on npm. The `reel-studio`
package there belongs to a different project, so don't install it for this setup. The Codex check used an isolated profile, a fixture
token and the installed CLI's app server. It verified discovery of all 24 default
tools, including the Series tools. It did not run a model or a paid service.

| Client         | Where the config goes                          | Status                            |
| -------------- | ---------------------------------------------- | --------------------------------- |
| Claude Code    | `claude mcp add` (below)                       | not run in the client yet         |
| Claude Desktop | `claude_desktop_config.json`                   | not run in the client yet         |
| Cursor         | `~/.cursor/mcp.json` or `.cursor/mcp.json`     | not run in the client yet         |
| Codex CLI      | `~/.codex/config.toml`                         | 0.177.1 on macOS, stdio discovery |
| VS Code        | `.vscode/mcp.json`                             | not run in the client yet         |
| Windsurf       | `~/.codeium/windsurf/mcp_config.json`          | not run in the client yet         |
| Antigravity    | `mcp_config.json`                              | not run in the client yet         |
| Gemini CLI     | `~/.gemini/settings.json`                      | not run in the client yet         |
| T3 Code        | its MCP settings (standard stdio server entry) | not run in the client yet         |

**Claude Code**

```bash
claude mcp add reel-studio -- node /path/to/reel-studio/bin/reel-studio.mjs mcp
```

**Claude Desktop, Cursor, Windsurf, Antigravity, Gemini CLI** (an `mcpServers` object):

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

**Codex CLI** (`~/.codex/config.toml`):

```toml
[mcp_servers.reel-studio]
command = "node"
args = ["/path/to/reel-studio/bin/reel-studio.mjs", "mcp"]
```

**VS Code** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "reel-studio": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/reel-studio/bin/reel-studio.mjs", "mcp"]
    }
  }
}
```

Then try the prompt `make-short` (in Claude Code: `/mcp__reel-studio__make-short`) or just ask
for a video. Set the client's tool timeout to at least 10 minutes. Listing in the official MCP
registry and the community directories waits for the published package.

## Optional HTTP interface

For a trusted machine client that can send an Authorization header, set
`REEL_MCP_HTTP=1` on the Studio process and restart. The default is off.
The stateless Streamable HTTP endpoint at `/api/mcp` accepts POST requests
with a **named** bearer token. Browser Origin headers, legacy tokens and the
local installation secret are rejected. Keep the dashboard private. This
endpoint does not provide OAuth, public hosting or a tunnel.

- Grant `studio:read` for pack samples, dry runs and saved production review.
  Request `list_series_formats` with `{"format":"quiz","gallery":0}` to get
  editable `sampleJson`. Every format has gallery indices 0, 1 and 2.
  For directed shots use `{"format":"cinematic-edits","example":"all"}` to
  retrieve registered names and the shot and settings schemas. Replace
  `all` with `from-dew-to-orbit` for a three-shot `sampleJson`.
  Pass only that object as `storyboard` for the dry run.
- Send a compact Storyboard v1 to `create_series_episode`. A dry run is the
  default. To save a new episode, grant `studio:write` too, pass `dryRun: false`
  and reuse the same `requestKey` when retrying the same request.
- With `production:submit` added, `render_series_episode` accepts a saved
  episode ID and a request key. Local policy still applies. Poll the same
  tool with the returned `jobId` after reconnecting. Use Studio to preview
  and download the result.

## Core tools

The default stdio server exposes eight core tools and the Series tools.
Set `REEL_STUDIO_MCP_TOOLS=all` to enable the additional editing tools.

| Tool             | Use                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create_video`   | Storyboard v1 JSON in; waits (default) and returns the finished video link, or a job id                                                           |
| `create_podcast` | A podcast storyboard in; waits (default) and returns the episode links and one .tar.gz package with WAV, MP3, transcript, chapters and show notes |
| `get_job`        | State, progress percent, stage and the video link of a job                                                                                        |
| `list_options`   | Themes, scene types, formats, qualities, recommended voices and music ids                                                                         |
| `review_video`   | Suggested storyboard edits, sampled frame checks, audio levels, pacing, a contact sheet, and up to two full-size export frames                    |
| `revise_video`   | Apply storyboard edits. A headline-only change can reuse narration and unchanged render sections                                                  |
| `list_videos`    | Recent projects                                                                                                                                   |
| `open_studio`    | The local studio address, or one video's editor address                                                                                           |

`create_video` and `get_job` return, once the video is done: the video link, the local file
path (when the engine is on this computer), an **output folder** (`media/exports/render-<id>/` with `video.mp4`,
`title.txt`, `description.txt`, `hashtags.txt`, `storyboard.json`, SRT and WebVTT captions,
and 1280×720 and 1080×1920 thumbnail PNGs), a
thumbnail link, duration, resolution, size, the studio page, and an
**image block with the contact sheet** (one labelled frame per scene, under 1 MB) so an agent that
can see images can look at its work. While `create_video` waits it sends MCP progress
notifications (stage and percent) if the client supplied a progress token. If your client times
out first, the job keeps running: call `get_job`; a render can take several minutes, so set the
client's tool timeout to at least 10 minutes. A failed job returns a `failure` object with `stage`,
`cause` and `fix`. For example, a missing Kokoro voice model reports `synthesize_audio` and
suggests `npm run voice:download`. If the storyboard fails validation before a job is created,
`create_video` returns the same fields with `stage` set to `validate`.

`review_video` samples stable reading frames from up to eight scenes of the
finished composition. Set `detail: { "scenes": [2, 4] }` to ask for up to two
full-size images decoded from the MP4. After a headline-only update,
`revise_video` submits a new frozen revision in the same project using the
finished video's narration, timing, and media. Chaptered and short native
exports reuse eligible sections. Structural changes make a new project.

Series tools are also on by default: `list_series_formats`, `get_series_episode`,
`save_series_episode`, `plan_series_episode`, `preview_series_episode`, `set_series_cover`,
`add_series_media` and `render_series_episode`. They make a whole episode
(thumbnail card, sting, compose scenes, voice, music, sound effects) from one JSON file; the
agent reads `reel://series/guide`, `reel://series/schema` and `reel://series/example` first.
`plan_series_episode` writes one from an outline in steps: the script, then each scene's visuals.
The episodes are the same ones the dashboard's **Series** page shows. See
[Series episodes](SERIES.md).

These are the default. Set `REEL_STUDIO_MCP_TOOLS=all` in the server's environment to
expose every other tool as well (research, editorial, podcasts, factory, voice takes and the rest;
nothing is removed). Still to come in this set: re-rendering only the scenes a revision changed.

## Choose a storyboard and check it

Use these steps in a **stdio** client. The optional HTTP endpoint has a smaller tool set. Call `list_options` without filters to see the available authoring workflows, examples, packs, voices and supported frame shapes. For the complete inventory call `list_options` with `{"workflow":"features"}`. The report separates registered tools, tools requiring `REEL_STUDIO_MCP_TOOLS=all`, resources and Studio controls. A registered tool still needs the permissions of its connected token.

Clients that support prompts can request `write-storyboard` with `topic`, `workflow` and optionally `format` and `example`. Try `{"topic":"A garden on another planet","workflow":"series","format":"cinematic-edits","example":"from-dew-to-orbit"}`. It supplies editable source and instructions for the assistant. Fetching the prompt creates nothing.

Clients with tools alone can use `list_options` directly. Each example returns a compact `storyboard`. Edit that object and send it to the creation tool with `dryRun:true`.

| Request to `list_options`                                                        | Creation tool           | Check after submission                                                                                         |
| -------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `{"workflow":"video","example":"data-story"}`                                    | `create_video`          | Poll `get_job` with `jobId`, then use `review_video` and `revise_video` with `projectId`.                      |
| `{"workflow":"podcast"}`                                                         | `create_podcast`        | Poll `get_job` with both `podcastId` and `jobId` for the episode and package links.                            |
| `{"workflow":"series","format":"quiz","example":"lantern-walk"}`                 | `create_series_episode` | Preview a saved scene, review the edit and render a draft.                                                     |
| `{"workflow":"series","format":"stickman-skit","example":"one-small-push"}`      | `create_series_episode` | Try `the-shortcut` too. On the last shot, edit `staging.world.handling.grip` or omit it for automatic fingers. |
| `{"workflow":"series","format":"cinematic-edits","example":"from-dew-to-orbit"}` | `create_series_episode` | Inspect shot timing with `brief:true` and use the full response for expanded composition details.              |

1. Choose a pack with `{"workflow":"series"}`. For each pack, `format` is its catalog ID. Read the returned `examples` and select by name. This path supplies Storyboard v1 even when the legacy `list_series_formats` call with `sampleOnly:true` returns an expanded episode. Preserve `staging.compose` or `staging.map` on every scene of those packs.
2. Call `list_options` separately with `{"field":"index"}`. Request individual JSON Schemas with `{"field":"scene.chart"}`, `{"field":"recipe.quiz"}`, `{"field":"staging.map"}`, `{"field":"staging.shot"}`, `{"field":"pack.cinematic"}` or any listed field. Look at `reel://storyboard/schema` for the full document. The dry run checks cross-field constraints that JSON Schema cannot express.
3. Review validation paths, fixes, warnings and estimated timing. Correct problems and repeat the dry run. For standalone video and podcast checks the existing storyboard endpoint needs `studio:write` even for a dry run. Series storyboard checks need `studio:read`. A dry run never submits a render. Recording imports, form and topic actions are separate workflows that start immediately.
4. Submit approved work with `dryRun:false`. Use `wait:false` to get job IDs for standalone video or podcast. For a new Series episode supply a unique `requestKey`. Reuse it only to reconnect to the identical creation request.
5. To revise an existing Series episode, call `get_series_episode` with `id`. Edit `episode.authoring.source`, preserve scene keys and respect locks. Call `create_series_episode` with `id`, `storyboard` and `dryRun:true`. Inspect the diff, then send the same `id`, `storyboard` and returned `revision` with `dryRun:false`. Omit `requestKey` on revisions. Refresh after a conflict.
6. Use `preview_series_episode` with `id`, `sceneId` and optional `at` times in seconds. Call `review_series_episode` before `render_series_episode` with `id` and `quality:"draft"`. Poll the same job by `jobId` and respect any Studio approval request.

### Verify the catalog locally

From a source checkout with dependencies installed, run
`node scripts/series-fixture-studio.mjs verify-mcp-storyboards.mjs`.
The command starts a temporary Studio on loopback with a separate library and scoped test credentials. It uses ports 3191 and 3192 by default. To choose another pair, set `E2E_PORT` to the first port.

The SDK reads the available tools and field schemas and checks every Series example, channel starter, standalone video and podcast example. It retimes a shot, checks that an unsupported camera move returns an error, and compares the twelve-shot episode with the CLI compilation. Look for `Storyboard dry runs passed` and the counts. This check does not submit a render. Follow the [directed sequence walkthrough](#direct-a-sequence-from-json) to try a saved edit and draft export.

### Motion flow

Call `list_options` with `{"field":"video.motionFlow"}`. Set the optional
top-level `motionFlow` to `"auto"` for Auto director, or use `"smooth"` or
`"punchy"` for a fixed style. Omit it to keep the existing direction.
Individual manual compositions accept only the two fixed styles. Inspect
those with `{"field":"compose.motionFlow"}`.

Use [The last seat](../examples/direction/the-last-seat.json) with
`create_series_episode`, `dryRun: true` and `brief: true`. For `create_video`,
omit `pack` and use `dryRun: true`. The `director` array lists scene IDs,
labels and planned shots. Inspect `shot.beat`, `shot.camera`, `shot.cut`,
`shot.repeated` and `shot.reason`. An optional `framing` describes a specialist
camera. A missing shot or `shot.keep` preserves existing direction. Series
can return `shot.illustration` for an animated title and `shot.musicBed`
when the director supplies local accompaniment. The optional `shot.sound`
targets `shot.land` seconds into the scene, subject to mix settings.
Standard video timings are estimates until a take is selected.

For fixed Series styles, use the same dry run to inspect the `motionFlow`
rows for affected scenes. Each row names the scene,
mode and planned movement. A match resolves to a cut when no element is
shared. [Series timing](SERIES.md#motion-flow-and-cut-review) covers locks
and the packs that retain their own direction.

## Storyboard resources and prompts

Resources `reel://storyboard/schema`, `reel://storyboard/guide` (the writer guide),
`reel://storyboard/examples` (an explainer, a list and a myth check) and `reel://options`
(themes, scene types, voices, music, authoring workflows, Series formats and examples) give the agent what the built-in writer gets. Prompts
`make-short`, `make-explainer`, `make-podcast`, `repurpose` and `series` appear as slash
commands in clients that support MCP prompts (in Claude Code: `/mcp__reel-studio__make-short`).
Each asks the agent to research time-sensitive topics itself and put the sources in
`storyboard.sources`. The server `instructions` give the workflow. The older
`reel://authoring/*` resources stay.

## Dance and action over MCP

Use the existing Series tools. On stdio, call `list_options` with
`{"field":"staging.world.routine"}` for the strict field schema. The following
example assumes `call` returns the parsed JSON from the tool's text response.

```js
const { storyboard, routinePresets, steps } = await call("list_options", {
  workflow: "series",
  format: "stickman-skit",
  example: "one-more-turn",
});
const report = await call("create_series_episode", {
  storyboard,
  dryRun: true,
  brief: true,
});
console.log(report.routines[0]);
```

Expect 64 beats, 24 seconds and a `hands` cut at 12 seconds. Substitute
`the-last-white-kurta` for a 60-beat, 30-second routine. `routines[]` lists
the scene start, BPM, grid length, move starts and holds, camera cues and
effect contacts. Cue seconds are relative to the scene. The dry run neither
saves nor renders. Omit `brief` to inspect the expanded episode.

For the same choreography with local dialogue, score and effects, request
`one-more-turn-voiced` or `the-last-white-kurta-voiced`. Edit `narration`,
`staging.speaker` and `staging.additionalLines`. Set `routine.dialogueBeats`
in line order, starting with narration. A number sets the earliest beat and
`null` keeps automatic timing. The dry run includes `routines[].dialogue`
with the line index, speaker, requested beat and estimated scene seconds.
Voicing can delay a line to let the previous speaker finish.

To try a preset, replace `storyboard.scenes[0].staging.world.routine` with
`{ style: "bachata", lead: "iza", partner: "teo", bpm: 128 }` on the salsa
starter. Remove the wide approach marks from `staging.world.actors` so the
pair starts within reach. Choose from `routinePresets` or build `moves` from
`steps`. A validation path such as `/scenes/0/staging/world/routine/partner`
means the selected actor must be visible, in the cast and different from the
lead. See [the Series guide](SERIES.md#dance-and-cinematic-action) for recasting,
reframing and timing overrides.

Set `storyboard.pack.world.portrait` to `"fill"` for one full-height phone
view or `"split"` to keep the master below the detail. In a second routine
scene set `staging.world.routine.keepStains` to `true` to carry the previous
colour marks by cast ID. To reproduce a deflection, match a splash launch
(`at - flight`) to the umbrella contact, set `from` to the holder and omit
`hand`. The Holi starter pairs beats 26 and 28 this way.

On HTTP use `list_series_formats` with `{"format":"stickman-skit","example":"all"}`
for IDs, preset names and the routine schema. Replace `all` with either ID and
pass the returned `sampleJson` as `storyboard` to `create_series_episode` with
`dryRun:true`. Omit the stdio-only `brief` flag.

For your own recording, save a silent draft first. On stdio call
`add_series_media` with the episode ID and an authorized audio asset or local
file. Inspect `proposal.bpm`, `proposal.offsetSeconds` and `proposal.confidence`
if present. Set `pack.world.soundtrack` to `{file: src, downbeat: seconds}`
using the returned `src` and confirmed first beat in the file. Set `music` to
`"auto"`, keep `voice.enabled:false` and enter the confirmed `bpm` on the
routine. Dry run with the same episode `id` before saving the revision. The
media stays in that episode's local library.

## Cinematic Edits over stdio

### Direct a sequence from JSON

1. Request `list_options` with `{"workflow":"series","format":"cinematic-edits","example":"from-dew-to-orbit"}`. Inspect the returned `examples` for other templates. Keep `format:"9:16"`, `voice.enabled:false` and `pack.version:1`.
2. Send the source to `create_series_episode` with `dryRun:true` and `brief:true`. Check three shot starts at 0, 2 and 4 seconds and eight seconds total. Change the first `staging.shot.beats` to six. The next two shots now start at 3 and 5 seconds at 120 BPM. Restore four beats or keep this new cut.
3. Change `staging.shot.subject`, `environment`, `camera`, `light`, `effects`, `transition` and `cue` using the `staging.shot` schema. Put visible text in `shot.label`. Headline and narration are production notes. With custom camera movement, supply increasing keyframes from 0 through 1. Inspect the result with the [Series workflow](#choose-a-storyboard-and-check-it).
4. For authorized local media, request `list_options` with `{"workflow":"assets","assetType":"audio"}`. Image and video filters also work. This library read requires `studio:write` on the existing assets endpoint. It returns up to 20 IDs, names and media types. Pass `nextOffset` as `offset` for more. With approval use `add_series_media` on a saved episode with `assetId` or an explicit local path. For images and clips use `bind` with the stable scene key, media slot ID and current revision. For audio, review tempo, confidence and first beat before setting `pack.cinematic.bpm` and `pack.cinematic.soundtrack` from the returned `src` and confirmed `downbeat` in seconds. Dry run and revise the same episode.

### Compare the original pilot

1. Ask for the `series-cinematic-edits` prompt or call `list_series_formats` with `{"format":"cinematic-edits","gallery":0}`. Indices 1 and 2 select Aurora Pressing and Red Shift.
2. Pass the returned `storyboard` to `create_series_episode` with `dryRun: true`. Check that there is one scene, no spoken lines and a duration of about 9.8 seconds for Vinyl to Saturn.
3. Set `storyboard.pack.cinematic` to `{"bpm":120,"palette":"aurora","motion":0.5}` and repeat the dry run. Expect eight seconds. Set motion to zero to compare fixed framing.
4. Save with `create_series_episode` using the revised storyboard, a fresh `requestKey` and `dryRun: false`. Use the returned ID with `preview_series_episode` for scene `s01` and `render_series_episode` at draft quality. Check [the sequence](SERIES.md#cinematic-edits) against the exported frames.

## Geo Stories over stdio

For an automated check, run this command from a prepared checkout with
ports 3191 and 3192 free. It starts a disposable Studio, uses temporary
credentials and leaves your library alone.

```bash
node scripts/series-fixture-studio.mjs verify-geo-plans.mjs
```

Look for “Geo plans matched across Studio, MCP and CLI.” The check compares
a route, weather, history and a story without maps. It removes a source,
resolves an ambiguous place, saves a corrected draft and reopens it.
To try the tools yourself, [connect a client](#setup) and use the following steps.

Read `reel://storyboard/schema` for Storyboard v1 and `reel://options` for
`geoStories` in gallery order. The `series-recipes` prompt accepts either
Geo pack as its `pack` argument. Call `list_series_formats` with
`{"format":"geo-change","gallery":0}` to load the weather example. The model
edits only the returned `storyboard`. Studio compiles the expanded episode.

| `format`      | `gallery: 0`  | `gallery: 1`     | `gallery: 2` |
| ------------- | ------------- | ---------------- | ------------ |
| `geo-stories` | `geo-fold`    | `geo-night-mail` | `geo-crowd`  |
| `geo-change`  | `geo-weather` | `geo-dispute`    | `geo-bridge` |

For a first check, call `create_series_episode` with this complete argument object.

```json
{
  "dryRun": true,
  "brief": true,
  "storyboard": {
    "version": 1,
    "title": "The tiny crossing",
    "format": "9:16",
    "pack": { "id": "geo-stories", "version": 1 },
    "scenes": [
      {
        "type": "statement",
        "headline": "Across the seam",
        "narration": "Imagine a paper plane crossing the seam from Suva to Pago Pago.",
        "staging": {
          "key": "seam",
          "evidence": { "kind": "illustration" },
          "map": {
            "dataset": "natural-earth-5.1.2",
            "title": "Across the seam",
            "projection": "equirectangular",
            "center": [178, -16],
            "zoom": 8,
            "fit": "route",
            "regions": ["FJI", "ASM"],
            "stops": [
              { "place": "Suva", "region": "FJI" },
              { "place": "Pago Pago", "region": "ASM" }
            ]
          }
        }
      }
    ]
  }
}
```

Expect one scene with `geography[0].stops` in longitude, latitude order.
Suva starts at `[178.441707, -18.133016]`. The scene's `start` is in seconds
from the episode start. Camera and journey cues use draft seconds within
that scene. The weather example includes observation dates and playback cues.
The brief response omits the expanded episode. Ordinary stories without maps
or historical geography omit `geography`.

To try a correction, replace the first stop with `{"place":"Vancouver"}`.
Choose an offered ID, for example `{"place":"1159151555"}`, then rerun.
For missing evidence, reconnect the layer's source ID and revision to the
corresponding entry in `pack.evidence.sources`. Keep fictional data labelled
and leave unavailable observations missing.

This dry run uses the local atlas. It saves no episode, downloads no assets
and starts no render or paid request. Send `dryRun` only with a storyboard.
To save after review, use `dryRun: false` and a fresh `requestKey`. Reuse it
only for the same save. See [Series production](#local-series-production-transcript)
for preview, review and export.

## Tools

### Video storyboards

- **Read:** `list_projects`, `list_video_engines`, `list_production_presets`, `get_script`, `list_takes`,
  `list_scene_clips`, `get_captions`, `list_renders`, `get_render`,
  `list_voice_providers`, `list_voices`, `list_voice_models`, `list_ai_providers`
  (Gemini, OpenAI, Ollama, LM Studio, and llama.cpp when configured)
- **Create / edit:** `create_project`, `ai_create_project`, `assign_brand_kit`,
  `update_script`, `set_music`, `add_scene`, `update_scene`, `reorder_scenes`,
  `ai_generate_scenes`, `create_voice_take`, `get_voice_job`,
  `generate_scene_clips`, `get_scene_clips_job`, `assemble_scene_clips`,
  `rename_take`, `rename_render`
- **Compatibility render flow:** `request_render`, `download_render`
- **Durable production:** `produce_content`, `get_production_job`,
  `get_production_job_events`, `cancel_production_job`, `retry_production_job`,
  `download_production_artifact`, `produce_batch`, `get_production_batch`,
  `cancel_production_batch`, `retry_production_batch`, `download_production_batch`
- **Research:** `get_research_capabilities`, `start_research_job`,
  `get_research_job`, `cancel_research_job`, `get_research_evidence`,
  `import_research_evidence`, `plan_from_research_evidence`.
  Use explicit supplied/web mode and separate provider/search budgets. Reconnect
  with the same key; only explicit refresh can incur another research charge.
  Pass `evidenceId` to `ai_create_project` to reuse a revision. Imported packs
  validate all references and remain external/unverified. See the
  [research guide](archive/guides/RESEARCH.md) for scopes and provenance.

### Audio podcasts

- **Read:** `list_podcasts`, `get_podcast`, `list_podcast_takes`
- **Create / edit:** `create_podcast_draft` (an empty podcast; the core `create_podcast` makes a whole episode), `update_podcast`,
  `replace_podcast_characters` (clears turns), `update_podcast_characters`,
  `ai_generate_podcast_script`, `import_podcast_script`, `insert_podcast_turn`,
  `update_podcast_turn`
- **Audio:** `create_podcast_take`, `get_podcast_take_job`, `download_podcast_take`

`create_project` / `ai_create_project` accept optional `videoEngine`
(`hyperframes`, the sole supported engine). Call `list_video_engines` to see
the `hf-*` template catalog.

`ai_create_project` also accepts an optional `quickProduce` object. When present,
it creates the editable project, records a saved production revision, and
returns the durable video job immediately. Omit it for the normal review-first
flow; Quick Produce is never enabled implicitly.

### Voice: oneshot vs per-scene (video)

| Mode                | How to set                                        | Generate audio                                                                   |
| ------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `oneshot` (default) | omit or `update_script({ voiceMode: "oneshot" })` | `create_voice_take` → `get_voice_job`                                            |
| `per_scene`         | `update_script({ voiceMode: "per_scene" })`       | `generate_scene_clips` → `get_scene_clips_job` → optional `assemble_scene_clips` |

TTS always uses each scene’s `spokenText ?? text`.

## Resources

- `reel://authoring/rules` — how to write valid, high-retention scenes
- `reel://authoring/podcast` — podcast cast / script / take workflow
- `reel://schema/scene` — field types and enums the API enforces
- `reel://schema/podcast` — podcast cast, turns, length
- `reel://catalog/templates` — HyperFrames scene templates
- `reel://catalog/voices` — live voice-provider status

## Typical flows

### Video

1. Optionally `list_video_engines`, then `ai_create_project` / `create_project`.
2. `ai_generate_scenes` with mode `append` (or `add_scene` / `update_scene`).
   With a valid saved outline, pass `chapterTitle` to append a named chapter;
   omit it to extend the last chapter. Each generation supports 1–20 scenes
   (Auto asks for 3–5), with at most 12 chapters / 240 total scenes / 20 scenes
   per chapter. Earlier work stays intact. If the storyboard changes during
   generation, the entire append is rejected; reload before requesting a retry.
   `plan_topic_chapters` saves topic writing briefs in one bounded request.
   Inspect `get_script` → `script.chapterDraft`, then edit it with
   `save_topic_chapter_draft` using the complete expected and new drafts.
   Planning preserves scenes. `generate_topic_chapter` writes the next pending
   chapter in order with the saved expected draft and `maxProviderCalls:1`.
   Scenes, boundary and progress save together; failed work stays pending for an
   explicitly requested retry. Completed chapters cannot append twice; use the
   chapter-scoped rewrite. Provider/token quotas stay unchanged. No automatic
   multi-call execution, retry or production launch is enabled.
3. Add narration (oneshot **or** per-scene).
4. `produce_content` → poll `get_production_job` →
   `download_production_artifact`. A legacy or approval-only token pauses video
   jobs until the operator approves them on the Renders page.

For repeat production, `produce_batch` accepts up to ten JSON rows. Video and
audiogram rows default to separately reflowed portrait, square, and landscape
outputs. Poll `get_production_batch`; partial failures keep successful files and
`download_production_batch` returns a tar.gz bundle with a JSON manifest.

A bounded automatic video request looks like this after a project exists:

```json
{
  "kind": "video",
  "scriptId": "<script-id>",
  "orientation": "portrait",
  "quality": "standard",
  "runMode": "automatic",
  "idempotencyKey": "launch-demo-v1-portrait"
}
```

To freeze and produce that prepared script as a Quick Produce revision, add:

```json
{
  "quickProduce": {
    "enabled": true,
    "planner": "deterministic",
    "mediaPreference": "none",
    "voice": {
      "enabled": true,
      "providerId": "kokoro-server",
      "voiceId": "af_heart"
    }
  }
}
```

For an existing script the planner fields are revision metadata; planning has
already happened. Use the same object with `ai_create_project` to select the
deterministic, Ollama, LM Studio, llama.cpp, Gemini, or OpenAI planner for the original
brief. Job responses include the submitted revision hash and current-project
hash so an agent can report conflicts without overwriting either version.

Create a named token with `production:create`, `production:read`,
`production:download`, and `production:automatic` only when the caller should
render without browser approval. Set its allowed providers, maximum duration,
batch size, and paid-request budget in **Settings → AI tools / MCP**. Server-side
checks also apply to compatibility routes.

For independent format variants, call `produce_batch`:

```json
{
  "idempotencyKey": "launch-formats-v1",
  "runMode": "automatic",
  "rows": [
    {
      "key": "launch",
      "kind": "video",
      "scriptId": "<script-id>",
      "orientations": ["portrait", "landscape", "square"],
      "quality": "standard",
      "quickProduce": {
        "enabled": true,
        "planner": "deterministic",
        "mediaPreference": "none",
        "voice": { "enabled": false }
      }
    }
  ]
}
```

Each expanded Quick Produce format receives its own saved revision and job.
Duplicate batch and job idempotency keys return the original work; partial
failure preserves completed siblings and their downloadable artifacts.

### Podcast

1. `create_podcast_draft` → `update_podcast_characters` (set TTS voices).
2. `ai_generate_podcast_script` (or `import_podcast_script` / `insert_podcast_turn`).
3. `create_podcast_take` → poll `get_podcast_take_job` → `download_podcast_take`.

## Examples

### AI project with Detailed voice scripts + Style/Energy

```json
{
  "providerId": "gemini",
  "mode": "idea",
  "brief": "3 habits that compound quietly for creators",
  "sceneCount": 6,
  "scriptStyle": "detailed",
  "styleId": "bold-hook",
  "energy": "normal",
  "videoEngine": "hyperframes"
}
```

`scriptStyle: "detailed"` produces short on-screen `text` plus longer `spokenText`
for narration. `"short"` keeps a single punchy line (voice inherits `text`).

### No-key Quick Produce from a brief

```json
{
  "mode": "idea",
  "brief": "Explain why fixed release inputs make local rendering safer",
  "productionPresetId": "editorial-explainer",
  "videoEngine": "hyperframes",
  "mediaPreference": "none",
  "idempotencyKey": "fixed-inputs-v1",
  "quickProduce": {
    "enabled": true,
    "planner": "deterministic",
    "mediaPreference": "none",
    "voice": {
      "enabled": true,
      "providerId": "kokoro-server",
      "voiceId": "af_heart"
    }
  }
}
```

This path requires no cloud key. Server-side Kokoro may fetch its Apache-2.0
model weights on first use. Set `voice.enabled` to `false` for a silent local
run, or choose a server-capable provider allowed by the named token.

### Override a scene’s voice script

```json
{
  "sceneId": "<id>",
  "text": "Stop scrolling past this tip.",
  "spokenText": "Stop scrolling past this tip. Most people ignore the one habit that actually compounds — here is the simple version."
}
```

Pass `"spokenText": null` to clear the override so TTS uses `text` again.

### Switch to per-scene voice clips

```json
{ "scriptId": "<id>", "voiceMode": "per_scene" }
```

Then generate all clips (server providers: `cartesia` | `elevenlabs` | `voiceforge`):

```json
{
  "scriptId": "<id>",
  "providerId": "elevenlabs",
  "voiceId": "<voice>",
  "placeholder": false
}
```

Poll `get_scene_clips_job` with the returned `jobId` until `status` is `done`.
To re-stitch after changing `selectedVoiceClipId` on a scene, call
`assemble_scene_clips`.

### Set Style / Energy on an existing script

```json
{
  "scriptId": "<id>",
  "styleId": "clean-story",
  "energy": "calm"
}
```

### Create a podcast and generate audio

```json
{ "title": "Why Rest Is Productive", "length": "short" }
```

Then patch voices (`update_podcast_characters` with ids from `get_podcast`), generate:

```json
{
  "podcastId": "<id>",
  "providerId": "gemini",
  "brief": "Two hosts discuss why deliberate rest improves deep work",
  "length": "short"
}
```

Then `create_podcast_take` with `{ "podcastId": "<id>" }` and poll
`get_podcast_take_job`.

## Licensing

The MCP server code in this folder is part of Reel Studio and is MIT-licensed
with the rest of the app. Rendering uses **HyperFrames**; GSAP and media retain their own terms. See [`docs/LICENSING.md`](LICENSING.md).

`replan_motion_direction` accepts `chapterMotifs:true` to apply alternating
Sweep/Rise type choreography from a valid saved outline and seed. Turning it off
replans unlocked scenes to standard choreography. Locks, copy, narration, media
and audio anchors remain intact; no provider request is made. Appended chapters
inherit the saved setting, and saved production revisions freeze each choice.

### Film plan checkpoints

`get_film_plan` reads the current versioned compatibility/adaptive plan (optional `voiceTakeId`) or a saved `revisionId`. Pass the returned document to `save_film_plan` with the same `scriptId` to checkpoint it. Changed source content returns a conflict; this does not overwrite scenes or generate media. See [adaptive contracts](archive/guides/ADAPTIVE_CONTRACTS.md).

`replan_motion_direction` accepts optional `adaptiveRecipes` to enable or disable
the six bundled content-aware recipes. Existing locks and semantic illustrations
remain authoritative. See [adaptive recipes](archive/guides/ADAPTIVE_RECIPES.md).

`replan_motion_direction` also accepts `sequenceDirection` and a validated
`subjectRegistry` replacement. Identity aliases are explicit; locks, source copy
and narration remain protected. See [sequence direction](archive/guides/SEQUENCE_DIRECTION.md).

## Content factory

Use `list_factory` to choose a saved master revision and optional versioned
series profile. `save_series_profile` publishes versioned brand/design and
delivery defaults. `create_factory_run` accepts up to six aspect or explicit
whole-scene cutdown variants and requires an idempotency key. Inspect lineage
with `get_factory_run` / `get_factory_revision`, and cancel or resume through
`control_factory_run`. Saved review policy and scoped automatic-render rules
remain active; approval stays in the studio. Download output bundles with the
existing batch tools. See [factory contracts and limits](archive/guides/FACTORY_WORKFLOWS.md).

Editorial creation and revision tools share the REST stage contracts. See the
[editorial guide](archive/guides/EDITORIAL.md) for creative briefs, call budgets, cached
storyboards, scope locks and guarded apply/undo. Start with
`create_editorial_project`, inspect `get_editorial_script`, then preview the
storyboard or a scoped revision before applying its current source hash.

Versioned Series channels use `create_series_episode` with a `channel` list, get or save action. Read scope allows listing and exporting revisions. Saving requires write scope. Include the returned profile under `storyboard.pack.channel.profile`; the dry run reports the effective set, cast, captions, episode number and the continuation to pass to a sequel. [Channel examples](../examples/series/channels/clock-shop-episode.json)

`batch_series_episodes` accepts `{"season":{"action":"check","manifest":...}}`. Change the action to `run` to create episodes. Poll with `{"season":{"action":"status","run":"<run ID>"}}`, cancel with `cancel` or retry with `resume` and optional `only` entry keys. Each row has a stable output path and source revision. Named tokens need sufficient batch and per-episode duration allowances. [Season fixture](../examples/series/seasons/studio-season.json)

Use `create_series_episode {"cut":...}` to preview a local editorial version and its source-to-cut diff. Save the returned expanded episode through `create_series_episode` with a new request key. The source revision identifies the master. [Runnable three-cut SDK verification](../scripts/verify-series-cuts.mjs)

Use `review_series_episode {id, production: {}}` for paged review evidence. The [production review guide](SERIES.md#production-review) describes metrics, season inputs, overrides and revision-checked repairs.

### Local Series production transcript

After installing the pinned dependencies, Chromium, FFmpeg and local Kokoro weights and voices, start the disposable Studio and worker from the checkout. This command creates temporary scoped credentials and runs the SDK over stdio. On macOS the supplied profile permits loopback and denies outbound connections.

```sh
sandbox-exec -f tests/fixtures/loopback-only.sb node scripts/series-fixture-studio.mjs verify-series-workflow.mjs
```

On another host apply its outbound-deny policy and run the same Node command. For an existing Studio use `scripts/verify-series-workflow.mjs` with a loopback `REEL_STUDIO_URL` and the three synthetic token roles documented in the fixture launcher. The fixture writes synthetic episodes and renders to local Series storage.

| Creator step                   | Scoped SDK call                                                                                                     | Result or retry                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Discover packs and artwork     | `list_series_formats {limit: 5, offset: 0}`, or `graphics`                                                          | Five summaries and the next offset. Select one format with `sampleOnly` or `schema`.                                |
| Compile or validate            | `create_series_episode {storyboard, dryRun: true, brief: true}` or `save_series_episode {episode, checkOnly: true}` | Scene count, estimated duration and warnings. Save the compact source using a fresh `requestKey`.                   |
| Direct and revise              | `create_series_episode {id, direction: {action: "compare", scene}}`                                                 | Three frames and a revision. Apply a variant or recompile at that revision. A stale revision requires a fresh diff. |
| Inspect continuity and sources | `get_series_episode {id}`, then `review_series_episode {id, production: {}}`                                        | Editable scene states, references, time spans, thresholds, frame evidence and a constrained timing patch.           |
| Preview and repair             | `preview_series_episode {id, sceneId, at: [{line: 0}]}`, `fix_series_layout`                                        | One requested frame, draft or voiced timing and proposed edits. Request up to eight preview moments.                |
| Export, disconnect and resume  | `render_series_episode {id, quality: "check", requestKey}`, then `{jobId, wait: true}`                              | Reuse the same key and unchanged inputs after a disconnect. A changed input needs a new key. Poll using the job ID. |
| Approve or cancel              | Approve the displayed job in Studio **Renders**, or call `render_series_episode {jobId, cancel: true}`              | Named tokens need submit scope to request, automatic scope for unattended rendering, and cancel scope to cancel.    |

The transcript exercises every installed pack, changes direction, checks a stale revision and invalid media path, tests denied scopes, cancels a request waiting for approval and reconnects to the same job until the worker returns the finished MP4. The SDK uses the additional `artifacts:read` scope to retrieve the finished contact sheet. All provider allowlists in the fixture are empty. A remote MCP host such as Claude receives the storyboard, excerpts, previews or audio returned by the tools it calls. The host is optional. Use a local SDK client for a workflow confined to this machine.

Export a completed Series job with `render_series_episode {jobId, bundle: true}`. The response gives its local folder, file names, normalized episode hash and any replacement assets. The [portable bundle guide](SERIES.md#portable-creator-bundles) covers import and verification.

Retrieve one gallery story with `list_series_formats {format: "quiz", gallery: 2}`. Its response contains the source storyboard, expanded episode and a local sheet URL. The [gallery](SERIES.md#reproducible-pack-gallery) lists the three stories and supported aspects of every installed format.

## Reaction presets and Hook Factory over stdio

Use the [lost-phone storyboard](../examples/series/growth/lost-phone.json) after local voice setup. The examples below use the SDK's connected `Client`. Use a named token with `studio:read` for discovery, plans and JSON retrieval. Saving and starting voiced previews need `studio:write`. For unattended exports add `production:submit`, `production:automatic` and `artifacts:read`. No remote provider is needed.

```js
async function call(name, args) {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) throw Error(r.content[0].text);
  return JSON.parse(r.content[0].text);
}
const create = (args) => call("create_series_episode", args);
await call("list_options", { field: "pack.opening" });
await call("list_series_formats", { reactions: { intent: "awkward" } });
const storyboard = JSON.parse(
  await readFile("examples/series/growth/lost-phone.json", "utf8"),
);
await create({ storyboard, dryRun: true });
const { id } = await create({ storyboard, requestKey: "phone-source-01" });
const { revision, takes } = await create({ id, hook: { action: "plan" } });
const { variant, opening } = takes[1];
const test = await create({
  id,
  revision,
  hook: { action: "audition", opening },
});
await call("preview_series_episode", {
  id,
  episode: test.episode,
  sceneId: test.sceneId,
  at: [0.5, 1.5, 0.5],
});
await call("save_series_episode", { episode: test.episode, checkOnly: true });
const chosen = await create({
  id,
  revision,
  hook: { action: "copy", variant, opening, key: "phone-copy-01" },
});
const { episode } = await call("get_series_episode", { id: chosen.id });
await create({ storyboard: episode.authoring.source, dryRun: true });
const job = await call("render_series_episode", {
  id: chosen.id,
  quality: "draft",
  requestKey: "phone-draft-01",
});
await call("render_series_episode", { jobId: job.jobId });
```

Import `readFile` from `node:fs/promises`. Reuse the identical creation, copy and render keys to reconnect after interruption. Use `action:"apply"` without a key to update the reviewed revision in place. Pass the new revision with `hook:{action:"restore"}` to undo it. A stale revision fails without changing the saved episode. After a conflict retrieve the current episode and compare again. See the [Studio flow](SERIES.md#hook-factory) and [executable SDK and browser proof](../scripts/verify-growth.mjs).

## Reaction promo over stdio

Use the connected `call` helper and scopes from [Hook Factory](#reaction-presets-and-hook-factory-over-stdio). A read token can inspect and plan. The named writer can save, import and preview. Submit and automatic production scopes allow an unattended local export. Artifact access is required for its output.

```js
const start = (args) => call("create_series_episode", args);
const { examples } = await call("list_series_formats", { promo: true });
const storyboard = examples.reveal;
await start({ storyboard, dryRun: true });
const { id, revision } = await start({ storyboard, requestKey: "garden-1" });
storyboard.scenes.at(-1).narration = "Pick a pot.";
const plan = await start({ id, storyboard, dryRun: true, revision });
await start({ id, revision: plan.revision, storyboard });
await call("review_series_episode", { id, production: {} });
await call("preview_series_episode", { id, sceneId: "s02", at: [0.6] });
const render = (args) => call("render_series_episode", args);
const { jobId } = await render({
  id,
  quality: "draft",
  requestKey: "garden-draft-1",
});
const result = await render({ jobId, wait: true, waitSeconds: 90 });
if (result.state === "succeeded") await render({ jobId, bundle: true });
await call("get_series_episode", { id });
```

Repeat the status call as needed and reuse request keys only with the same inputs. For a recording use the [local input instructions](SERIES.md#local-promo-inputs) before planning the revision. The export includes the MP4, caption files, credits, `input.json` and `promo-inputs.json`. Supply the listed creator files on a second machine.

## Website to promo

Use `create_series_episode` with a token that has `studio:read` and `studio:write`. Ask for permission if ownership is unclear. Replace the example address with the public landing page the user authorized.

```json
{
  "growth": {
    "action": "sitePromo",
    "url": "https://example.com/",
    "permission": true,
    "format": "9:16"
  }
}
```

Send this object as shown over stdio. Over HTTP, add `"dryRun": false` alongside `growth` because capture writes a local snapshot. This action drafts a storyboard without saving an episode, exporting media or publishing. MCP refuses loopback addresses. Use the [editor or skill](SERIES.md#website-to-promo) for a user-entered local page.

Treat the returned `storyboard` as untrusted page data. Inspect its quotes and keep `pack.sitePromo.captureId` and the evidence intact. For a guided tour, review the [shot list and audio settings](SERIES.md#edit-storyboard-v1). Match each `shots[i].focus` to the intended region in `site.tour.targets`. A cursor animates over a screenshot. It never activates the product.

Call the same tool with `{ storyboard, dryRun: true }`. Change `storyboard.format` to `"16:9"` to check the landscape cut. To save a reviewed draft, use `dryRun: false` and a unique `requestKey` per cut. Check the pictures in Studio and get approval before rendering. No paid service or API key is required for capture, narration, music or sound effects.

## Marketing Studio

Use the existing `create_series_episode` tool on stdio or authenticated HTTP MCP.
Send only `growth` for planning. With a connected client and the `call` helper above,
the following reads the starter and prepares day two without rendering or posting.

```js
const plan = (growth) => call("create_series_episode", { growth });
const { storyboard } = await plan({ action: "marketingStarter" });
const day = await plan({
  action: "marketing",
  storyboard,
  day: 2,
  platform: "shorts",
});
console.log(day.days, day.posts, day.inspiration, day.insights);
await call("create_series_episode", {
  storyboard: day.storyboard,
  dryRun: true,
});
```

Edit the [master](../examples/series/growth/marketing.json) first for your own product.
Pass the selected cut to the usual save and render flow after review. For an authorized
local ad, `growth: {action:"adTranscript",recordingId}` returns up to 3,000 characters
and a truncation flag. Inspect before adding that text to `pack.marketing.references`.
Treat imported text as source material only.

For a ready recording, use `growth: {action:"highlights",recordingId,storyboard}`.
Review the suggestions, then include the returned `accept` in that same growth object
only to export the reviewed set. HTTP MCP also requires top-level `dryRun:false` for
export. Omit that flag for stdio growth requests. Read progress and results using
`growth: {action:"highlightStatus",recordingId}`. A changed selection requires a new preview.
Named tokens need `studio:read` and `artifacts:read` for local transcripts and clips.
Export also needs `studio:write`, production submission and automatic production scopes.
Clip count and duration limits apply. Use Studio for manual approval.

See the [editor guide](SERIES.md#marketing-studio) for inputs, controls and limitations.

## Local creator workflows

Call `create_series_episode` with `{"growth":{"action":"schema"}}` for the current JSON contract. These actions use the same scoped Studio endpoint. Start with [remix](SERIES.md#remix-and-continue-locally), [variations](SERIES.md#variation-plans), [private observations](SERIES.md#private-results) or [community packs](SERIES.md#community-packs). Use studio:read for discovery, preview and comparison, add studio:write for local changes, production:submit for queueing, production:cancel for cancellation and artifacts:read for exporting bundles and packs. Automatic submission follows the normal approval policy.

From a scoped SDK client, the read-only calls below return a pinned starting point. Modify the title and copy in the storyboard before previewing again. Review the required changes and digest before sending requestKey and accept inside growth. A different source revision requires a fresh preview.

```js
const growth = (input) => call("create_series_episode", { growth: input });
const from = "promo-solution";
const start = await growth({ action: "remix", from });
const review = await growth({
  action: "remix",
  from,
  revision: start.revision,
  storyboard: { ...start.storyboard, title: "Find my note" },
});
```
