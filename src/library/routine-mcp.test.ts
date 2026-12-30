import { expect, it } from "vitest";
import { z } from "zod";
import { authoringOptions } from "../../mcp/src/authoring";
import { compileSeries } from "@/series/compile";
import { episodeSchema } from "@/series/schema";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import { voiceEpisode, SERIES_VOICE_RATE } from "@/series/voice";
import { draftTimeline } from "@/series/draft";
import { runSeriesCompile } from "./series-compile";
import salsa from "../../examples/series/storyboards/one-more-turn.json";
import holi from "../../examples/series/storyboards/the-last-white-kurta.json";

it.each([
  {example:"one-more-turn",board:salsa,seconds:24,beats:64},
  {example:"the-last-white-kurta",board:holi,seconds:30,beats:60},
])("discovers and dry runs $example without saving or voicing",async ({example,board,seconds,beats})=>{
  const options=await authoringOptions({workflow:"series",format:"stickman-skit",example},false);
  const {storyboard}=z.object({storyboard:z.record(z.string(),z.unknown())}).parse(options);
  expect(options).toMatchObject({routinePresets:expect.arrayContaining([expect.objectContaining({style:"salsa"})])});
  expect(storyboard).toEqual(board);
  const report=await runSeriesCompile({storyboard,dryRun:true});
  expect(report).not.toHaveProperty("id");
  expect(report).toMatchObject({duration:seconds,routines:[{beats,seconds,start:0}]});
  const expanded=episodeSchema.parse(report.episode);
  expect(expanded.scenes[0]!.lines).toEqual([]);
  const {episode}=compileSeries(board);
  const timeline=draftTimeline(episode);
  expect(worldPlan(expanded,timeline)).toEqual(worldPlan(episode,timeline));
  expect(compileSeries(JSON.parse(JSON.stringify(episode))).episode).toEqual(episode);
});

it.each([
  {example:"one-more-turn-voiced",duration:24,line:6,speaker:"gus",beat:48,seconds:18,sound:"rustle"},
  {example:"the-last-white-kurta-voiced",duration:30,line:9,speaker:"tuli",beat:45,seconds:22.5,sound:"canopy"},
])("keeps $example dialogue on the music grid with local takes",async ({example,duration,line,speaker,beat,seconds,sound})=>{
  const options=await authoringOptions({workflow:"series",format:"stickman-skit",example},false);
  const {storyboard}=z.object({storyboard:z.record(z.string(),z.unknown())}).parse(options);
  const report=await runSeriesCompile({storyboard,dryRun:true});
  expect(report).toMatchObject({duration,routines:[{dialogue:expect.arrayContaining([{line,speaker,beat,seconds}])}]});
  const episode=episodeSchema.parse(report.episode);
  expect(episode.score.musicVolume).toBeGreaterThan(0);
  expect(episode.score.sfxVolume).toBeGreaterThan(0);
  // Use a single test voice to exercise separate cues for the same speaker.
  const take=async ()=>new Float32Array(SERIES_VOICE_RATE/2);
  const {timeline}=await voiceEpisode(episode,take);
  expect(timeline.total).toBe(duration);
  expect(timeline.scenes[0]!.lines[line]).toMatchObject({who:speaker,start:seconds});
  expect(worldPlan(episode,timeline).sounds.some(s=>s.kind===sound)).toBe(true);
});
