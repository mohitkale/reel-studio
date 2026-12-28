import { describe, expect, it } from "vitest";
import shortcut from "../../examples/series/storyboards/the-shortcut.json";
import push from "../../examples/series/storyboards/one-small-push.json";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import { cafePage } from "@/engines/hyperframes/double-coffee/page";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { draftSceneTiming, sceneAudioKey, scenePreviewPage } from "./preview";
import { episodeSchema } from "./schema";
import { designs, locations, worldBeat } from "./world";

function fixture(board: unknown) {
  const {episode} = compileSeries(board);
  const timeline=draftTimeline(episode);
  return {episode,timeline,plan:worldPlan(episode,timeline)};
}

describe("illustrated world",()=>{
  it("builds original cast designs and locations from portable JSON",()=>{
    const {episode,plan}=fixture(shortcut);
    const lab=fixture(push).plan;
    expect(new Set(plan.shots.map(s=>s.environment))).toEqual(new Set(locations));
    expect(new Set([...plan.cast,...lab.cast].map(a=>a.design))).toEqual(new Set(designs));
    expect(plan.shots[1]!.actors.find(a=>a.actor==="pip")!.x).toBe(912);
    expect(plan.shots[2]!.crowd).toMatchObject({count:18,action:"watch"});
    expect(plan.shots[3]!.track).toBe(-1);
    expect(lab.shots[1]!.track).toBe(-1);
    expect(episodeSchema.parse(JSON.parse(JSON.stringify(episode))).world).toEqual(episode.world);
    expect(lab.tracks[1]!.links).toHaveLength(2);
  });

  it("carries an active prop into a cut and scores the actual contact exactly once",()=>{
    const {episode}=fixture(shortcut);
    episode.scenes=episode.scenes.slice(0,2);
    episode.scenes[0]!.world={physics:{preset:"chain",at:2.9}};
    const timeline=draftTimeline(episode);
    const plan=worldPlan(episode,timeline);
    expect(plan.shots.map(s=>s.track)).toEqual([0,0]);
    const hit=plan.shots[1]!.impacts[0]!;
    expect(hit.at).toBeCloseTo(2.9+plan.tracks[0]!.hits[0]!.tick/60);
    expect(plan.sounds.filter(s=>s.at===hit.at)).toHaveLength(1);
    const key=sceneAudioKey(episode,episode.scenes[1]!);
    episode.scenes[0]!.world.physics={preset:"pendulum"};
    expect(sceneAudioKey(episode,episode.scenes[1]!)).not.toEqual(key);
  });

  it("extends short dialogue for longer movement and shares the rig between preview and export",()=>{
    const {episode,timeline,plan}=fixture({...shortcut,reduceMotion:true,
      scenes:[{...shortcut.scenes[0],staging:{speaker:"pip",world:{
        actors:[{actor:"pip",x:300,to:960,at:1,duration:6}],
      }}}]});
    expect(plan.shots[0]!.end).toBeGreaterThanOrEqual(7);
    expect(plan.settings.reduced).toBe(true);
    expect(plan.sounds).toHaveLength(0);
    const scene=episode.scenes[0]!;
    const preview=scenePreviewPage({episode,sceneId:scene.id,timing:draftSceneTiming(scene),kit:"_kit"});
    timeline.scenes[0]!.lines[0]!.text="</script><script>bad()</script>";
    const exportHtml=cafePage(episode,timeline,"9:16");
    for (const page of [preview,exportHtml]) {
      expect(page).toContain("function puppet(");
      expect(page).toContain("window.__timelines.main");
      expect(page).not.toContain("</script><script>bad()");
    }
    expect(exportHtml).toContain('href="#world"');
    expect(preview).toContain("window.PREVIEW=");
  });

  it("rejects invalid crowd sizes, missing actors, hidden focus targets and mixed stages",()=>{
    for(const beat of [{crowd:{count:37}},{actors:[{actor:"pip",action:"script"}]}])
      expect(worldBeat.safeParse(beat).success).toBe(false);
    for(const world of [{actors:[{actor:"unknown"}]},{actors:[{actor:"pip"}],focus:"ace"},
      {actors:[{actor:"pip"},{actor:"pip"}]}])
      expect(()=>compileSeries({...shortcut,scenes:[{...shortcut.scenes[0],staging:{speaker:"pip",world}}]})).toThrow(/actor/i);
    expect(()=>compileSeries({...shortcut,pack:{...shortcut.pack,cafe:{}}})).toThrow(/stage/);
    expect(()=>compileSeries({...shortcut,pack:{...shortcut.pack,world:undefined}})).toThrow(/pack.world/);
  });
});
