import { describe, expect, it } from "vitest";
import coffee from "../../examples/series/storyboards/double-coffee-full.json";
import bean from "../../examples/series/storyboards/last-bean.json";
import legacy from "../../examples/series/stickman-2/physics.json";
import { performancePlan } from "@/engines/hyperframes/double-coffee/performance";
import { cafePage } from "@/engines/hyperframes/double-coffee/page";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { cafePreviewTimeline, draftSceneTiming, sceneAudioKey, scenePreviewPage } from "./preview";
import { episodeSchema } from "./schema";
import { cafeBeat } from "./cafe";

function fixture(input: unknown) {
  const {episode} = compileSeries(input);
  const timeline = draftTimeline(episode);
  return {episode, timeline, plan:performancePlan(episode,timeline)};
}

describe("illustrated café", () => {
  it("anchors the next preview to the measured duration of a preceding shot", () => {
    const {episode}=fixture(bean);
    const [first,second]=episode.scenes;
    const earlier={ ...draftSceneTiming(first!), dur:5.72 };
    const selected=draftSceneTiming(second!);
    const timeline=cafePreviewTimeline(episode,second!.id,selected,new Map([[first!.id,earlier]]));
    expect(timeline.scenes[1]!.start).toBe(5.72);
    expect(timeline.scenes[1]!.lines[0]!.start).toBeCloseTo(5.72+selected.lines[0]!.start);
    expect(selected.lines[0]!.start).toBe(second!.lead);
  });

  it("compiles and reloads the compact source without a custom scene script", () => {
    const {episode,plan} = fixture(coffee);
    const saved = episodeSchema.parse(JSON.parse(JSON.stringify(episode)));
    expect(saved.cafe).toEqual(episode.cafe);
    expect(saved.scenes.map(s=>s.cafe)).toEqual(episode.scenes.map(s=>s.cafe));
    expect(plan.shots.map(s=>s.count).filter(Boolean)).toEqual(
      [1,2,4,8,16,32,64,128,256,512,1024,128,256,512],
    );
    const click = plan.events.find(e=>e.action==="press")!;
    expect(plan.sounds).toContainEqual({kind:"press",at:click.at,gain:1});
    const lost = plan.tracks.find(t=>t.behind)!;
    const thud = lost.at + lost.motion.hits[0]!.tick/lost.motion.fps;
    expect(plan.impacts.find(h=>h.behind)?.at).toBe(thud);
    expect(plan.sounds.find(s=>s.kind==="thud")?.at).toBe(thud);
    expect(plan.tracks.every(tr=>tr.until<=plan.duration)).toBe(true);
    expect(plan.held.find(h=>h.start===plan.flights[0]!.end)?.end).toBe(lost.until);
  });

  it("preserves a handoff and inherits the drop position after a cut and a retime", () => {
    const { episode, timeline, plan } = fixture(bean);
    const flight=plan.flights[0]!;
    const [giver,receiver]=plan.held;
    expect(flight.prop).toBe("bean");
    expect(flight.start).toBe(giver!.end);
    expect(flight.end).toBe(receiver!.start);
    const drop=plan.tracks[0]!;
    expect(drop.at).toBe(receiver!.end);
    expect(drop.prop).toBe("bean");
    expect(drop.motion.frames[0]![0]).toMatchObject(flight.to);
    const longer=structuredClone(timeline);
    for(const s of longer.scenes.slice(1)){
      s.start+=1;
      for(const l of s.lines){ l.start+=1; l.end+=1; }
    }
    longer.total+=1;
    const retimed=performancePlan(episode,longer);
    expect(retimed.flights[0]!.start).toBeCloseTo(flight.start+1);
    expect(retimed.impacts[0]!.at).toBeCloseTo(plan.impacts[0]!.at+1);
  });

  it("shares the runtime between preview and export and escapes authored text", () => {
    const {episode, timeline} = fixture({ ...bean, reduceMotion:true });
    expect(episode.cafe?.reduced).toBe(true);
    const scene=episode.scenes[3]!;
    const key=sceneAudioKey(episode,scene);
    scene.cafe={actions:[{ action:"ring", at:.4 }]};
    expect(sceneAudioKey(episode,scene)).not.toBe(key);
    const preview=scenePreviewPage({episode,sceneId:scene.id,timing:draftSceneTiming(scene),kit:"_kit"});
    expect(preview).toContain("window.PREVIEW=");
    expect(preview).toContain('"prop":"bean"');
    timeline.scenes[0]!.lines[0]!.text="</script><script>alert(1)</script>";
    const html=cafePage(episode,timeline,"9:16");
    expect(html).not.toContain("</script><script>alert(1)");
    expect(html).toContain('data-width="1080" data-height="1920"');
    expect(html).toContain('href="#world"');
    expect(html).toContain("window.__timelines.main");
  });

  it("keeps ordinary skits unchanged and rejects missing actors and executable or unbounded inputs", () => {
    expect(compileSeries(legacy).episode.cafe).toBeUndefined();
    expect(()=>compileSeries({...bean,pack:{...bean.pack,cafe:undefined}})).toThrow(/pack.cafe/);
    expect(()=>compileSeries({...bean,pack:{...bean.pack,cast:bean.pack.cast.slice(0,1)}})).toThrow(/baristas/);
    for(const action of [{action:"eval"},{action:"drop",vx:Infinity},{action:"hold",script:"run()"}])
      expect(cafeBeat.safeParse({actions:[action]}).success).toBe(false);
  });
});
