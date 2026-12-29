import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import foam from "../../examples/series/storyboards/extra-foam.json";
import delivery from "../../examples/series/storyboards/special-delivery.json";
import { cafePage } from "@/engines/hyperframes/double-coffee/page";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { cel, storyShot, type StoryShot } from "./storytime";
import { checkActors, worldTiming } from "./world";

const script=["double-coffee/shared", "world/movement", "world/sets", "world/rig",
  "storytime/motion", "storytime/portrait", "storytime/props", "storytime/actor", "storytime/stage"]
  .map(name=>readFileSync("src/engines/hyperframes/"+name+".js","utf8")).join("\n");

const sample=runInNewContext(script+`
  ((storytime,time,quiet,actor)=>{
    const f=storyFrame({storytime},time,quiet);
    return {pose:f.pose,fx:f.fx,foam:f.foam,bounce:f.bounce,cel:f.cel,
      art:storytime.framing==="sheet"?characterSheet(actor,storytime):storyActor(f,storytime,actor)};
  })
`) as (shot:StoryShot,time:number,quiet:boolean,actor:unknown)=>{
  pose:number[]; fx?:string; foam:boolean; bounce:number; cel?:string; art:string;
};

const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const actor={id:"mae",color:"#ef4021"};
const shot=storyShot.parse(foam.scenes[3]!.staging.world.storytime);

describe("Storytime",()=>{
  it("plans the five cuts, local foley and reusable artwork in the same preview and export",()=>{
    const {episode}=compileSeries(foam);
    const timing=draftTimeline(episode);
    const plan=worldPlan(episode,timing);
    expect(plan.shots.map(s=>s.storytime?.framing)).toEqual(["medium","reaction","insert","close","medium"]);
    expect(plan.cast[0]!.sheet).toMatchObject({hair:"bun",outfit:"hoodie"});
    expect(plan.sounds.find(s=>s.kind==="splash")?.at).toBeCloseTo(plan.shots[3]!.start+1.08);
    expect(foam.scenes.reduce((sum,s)=>sum+s.durationHint,0)).toBeCloseTo(15);
    expect(cafePage(episode,timing,"16:9")).toContain("function drawStory(");
    expect(cafePage(episode,timing,"9:16",{preview:{offset:1,length:2}})).toContain("function drawStory(");
    episode.world!.reduced=true;
    expect(worldPlan(episode,timing).sounds.some(s=>s.kind==="splash")).toBe(false);
  });

  it("separates a reaction insert from the preceding physical set and crowd",()=>{
    const {episode}=compileSeries(foam);
    episode.world!.crowd={count:2,ragdolls:[300]};
    episode.scenes[0]!.world={physics:{preset:"chain"}};
    const {shots}=worldPlan(episode,draftTimeline(episode));
    expect(shots[0]!.track).toBeGreaterThanOrEqual(0);
    expect(shots[1]!.track).toBe(-1);
    expect(shots[1]!.extras).toEqual([]);
    expect(shots[1]!.impacts).toEqual([]);
  });

  it("holds keys, follows through and restores foam when seeking backwards",()=>{
    const flinch=sample(shot,1.17,false,actor);
    expect(flinch.fx).toBe("splash");
    expect(flinch.bounce).not.toBe(0);
    expect(sample(shot,2.46,false,actor).foam).toBe(true);
    expect(sample(shot,.2,false,actor).foam).toBe(false);
    expect(sample(shot,1.17,false,actor)).toEqual(flinch);
    expect(sample(shot,1.17,true,actor).fx).toBeFalsy();
    expect(sample(shot,1.17,true,actor).bounce).toBe(0);
    const held={...shot,keys:[shot.keys[0]!,{...shot.keys[1]!,motion:"hold" as const}]};
    expect(sample(held,.5,false,actor).pose).toEqual(sample(held,0,false,actor).pose);
    expect(worldTiming({storytime:shot}).hold).toBeCloseTo(shot.keys.at(-1)!.at+.1);
  });

  it("redraws the eyes, lips and nose when the head turns",()=>{
    const drawings=["front","three-quarter","profile"].map(view=>{
      const s=storyShot.parse({...shot,keys:[{at:0,pose:"inspect",face:"curious",view}]});
      return sample(s,0,false,{...actor,sheet:{glasses:true}}).art;
    });
    expect(new Set(drawings).size).toBe(3);
    expect(drawings.map(d=>d.match(/<circle r="79"/g)?.length)).toEqual([2,2,1]);
  });

  it("draws both casts, their guests and the six-pose lineup at arbitrary times",()=>{
    for(const board of [foam,delivery]){
      const {episode}=compileSeries(board);
      const plan=worldPlan(episode,draftTimeline(episode));
      for(const scene of plan.shots){
        const s=scene.storytime!;
        for(const key of s.keys){
          const drawing=sample(s,key.at+.1,false,plan.cast[0]);
          expect(drawing.art).not.toMatch(/NaN|Infinity|undefined/);
          expect(drawing.art).toContain(plan.cast[0]!.color);
        }
      }
      const sheet=sample({...plan.shots[0]!.storytime!,framing:"sheet"},0,true,plan.cast[0]);
      expect(sheet.art.match(/<svg /g)).toHaveLength(6);
    }
  });

  it("allows local PNG holds and rejects URLs, malformed timings, missing guests and conflicting beats",()=>{
    const keys=[{...shot.keys[0]!,at:0,cel:png},shot.keys[1]!];
    const art=storyShot.parse({...shot,keys});
    expect(sample(art,.3,false,actor).cel).toBe(png);
    expect(sample(art,.7,false,actor).cel).toBeUndefined();
    for(const value of ["https://example.org/art.png","<svg/>","iVBORw0KGgo",png.repeat(2500)])
      expect(cel.safeParse(value).success).toBe(false);
    for(const bad of [{keys:keys.slice(1)},{keys:[keys[0],keys[0]]},{animal:"none"}])
      expect(storyShot.safeParse({...shot,...bad}).success).toBe(false);
    expect(checkActors({environment:"cafe"},["mae"],[{storytime:art,actors:[{actor:"mae"}]}])).toHaveLength(1);
  });
});
