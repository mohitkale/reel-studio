import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import shortcut from "../../examples/series/storyboards/the-shortcut.json";
import push from "../../examples/series/storyboards/one-small-push.json";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { checkActors, designs, worldBeat, type WorldBeat } from "./world";

function stage(board:unknown) {
  const {episode}=compileSeries(board);
  return worldPlan(episode,draftTimeline(episode));
}

const script=["movement","ragdoll","acting","handling","views"].map(name=>
  readFileSync("src/engines/hyperframes/world/"+name+".js","utf8")).join("\n");
type Pose=number[] & {balanced?:boolean;open?:boolean};
type Shot=ReturnType<typeof stage>["shots"][number];

function runtime(data:ReturnType<typeof stage>,shot:Shot) {
  return runInNewContext(script+`
    let t, item;
    function move(_,x,y){item=[x,y]}
    ;({
      hold(time){t=time; const poses=handleProp(shot);return {item,poses}},
      pose(time,key){
        t=time;
        const a=[...shot.actors,...shot.extras].find(a=>a.actor===key);
        const body=sampleBody(shot,key);
        return balancePose(a,shot.impacts.find(h=>h.actor===key),body)??body?.pose;
      },
      head(design){return alternateHead("test",{design},["red","brown"])}
    })`,{
      data,shot,reduced:data.settings.reduced,el:()=>({}),propArt:()=>"",
      clamp:(n:number)=>Math.max(0,Math.min(1,n)),mix:(a:number,b:number,p:number)=>a+(b-a)*p,
    }) as {
      hold:(t:number)=>{item:[number,number];poses:Map<string,Pose>};
      pose:(t:number,key:string)=>Pose|undefined;
      head:(design:string)=>string;
    };
}

describe("illustrated acting",()=>{
  it("lobs over the crossing pedestrian and opens the palm before contact",()=>{
    const data=stage({...shortcut,scenes:[shortcut.scenes[0]]});
    const shot=data.shots[0]!, {hold}=runtime(data,shot);
    const catchAt=shot.handling!.at;
    const crossing=hold(catchAt*.8);
    expect(crossing.item[1]+55).toBeLessThan(880-700*shot.extras[0]!.scale);
    expect(crossing.poses.get("pip")!.open).toBe(true);
    expect(hold(catchAt).poses.get("pip")!.open).toBe(false);
  });

  it("supports leftward handoffs and uses held poses with reduced motion",()=>{
    const board={...shortcut,scenes:[{...shortcut.scenes[0],staging:{speaker:"pip",world:{
      actors:[{actor:"pip",x:1210,facing:"left"},{actor:"ace"}],
      handling:{actor:"pip",item:"parcel",pickup:"carry",at:0,giveTo:"ace"},
    }}}]};
    for(const reduceMotion of [true,false]){
      const data=stage({...board,reduceMotion});
      const shot=data.shots[0]!, {hold}=runtime(data,shot);
      const pass=shot.handling!.pass;
      const before=hold(0), after=hold(pass+.6);
      expect(shot.actors[1]!.facing).toBe("right");
      expect(before.poses.get("pip")![19]).toBeGreaterThan(before.item[0]);
      expect(after.poses.get("ace")![19]).toBeLessThan(after.item[0]);
      expect(after.poses.has("pip")).toBe(!reduceMotion);
    }
  });

  it("holds one prop through pickup, travel and the shared grip, even on reverse seeks",()=>{
    for(const board of [push,shortcut]){
      const data=stage(board);
      for(const shot of data.shots){
        const h=shot.handling;
        if(!h) continue;
        const {hold}=runtime(data,shot);
        const grip=(time:number,key:string)=>{
          const {item:[x,y],poses}=hold(time);
          const hand=poses.get(key)!;
          const actor=shot.actors.find(a=>a.actor===key)!;
          expect(hand[19]).toBeCloseTo(x-(actor.facing==="left"?-1:1)*(h.radius+19*actor.scale));
          expect(hand[20]).toBeCloseTo(y);
          return [x,y];
        };
        const start=grip(h.at,h.actor);
        if(h.pickup==="grab") expect(start[1]).toBeGreaterThan(810);
        if(h.pickup==="catch") expect(hold(shot.start).item[0]).toBeGreaterThan(1920);
        const a=shot.actors.find(a=>a.actor===h.actor)!;
        expect(grip(a.at+a.duration/2,h.actor)[0]).toBeGreaterThan(start[0]!);
        if(h.giveTo){
          expect(grip(h.pass,h.actor)).toEqual(grip(h.pass,h.giveTo));
          grip(h.pass+.5,h.giveTo);
          expect(shot.end).toBeGreaterThan(h.pass+.5);
        }
        expect(hold(h.at).item).toEqual(start);
      }
    }
  });

  it("plants each participant separately after the station pile-up",()=>{
    const data=stage({...shortcut,scenes:[shortcut.scenes[4]]});
    const shot=data.shots[0]!, track=shot.standalone[0]!;
    const {pose}=runtime(data,shot);
    const xs=track.poses.map(p=>{
      const a=[...shot.actors,...shot.extras].find(a=>a.actor===p.actor)!;
      const at=track.at+p.rise!/track.rate;
      const last=pose(shot.end-.01,p.actor)!;
      expect(last.balanced).toBe(true);
      expect(last[1]).toBeCloseTo(880-224*a.scale);
      expect(last[15]).toBeCloseTo(880-32*a.scale);
      expect(last[25]).toBeCloseTo(last[15]);
      expect(pose(at,p.actor)!.slice(0,27)).toEqual(p.frames.at(-1)!.slice(0,27));
      expect(pose(shot.end-.01,p.actor)).toEqual(last);
      return last[0]!;
    }).sort((a,b)=>a-b);
    expect(xs).toHaveLength(4);
    expect(xs.slice(1).every((x,i)=>x-xs[i]!>210)).toBe(true);
  });

  it("staggers only on contact and regains balance without a ragdoll",()=>{
    const data=stage({...push,scenes:[push.scenes[0]]});
    const shot=data.shots[0]!;
    const hit=shot.impacts.find(h=>h.actor==="sol")!;
    const {pose}=runtime(data,shot);
    expect(pose(hit.at-.01,"sol")).toBeUndefined();
    expect(pose(hit.at+.42,"sol")![25]).toBeLessThan(pose(hit.at,"sol")![25]!);
    expect(pose(hit.at+1.4,"sol")!.balanced).toBe(true);
    expect(data.tracks[0]!.poses).toEqual([]);
  });

  it("reserves a passing lane and disables floor collisions only for the detour",()=>{
    const scene=(avoid:boolean)=>stage({...shortcut,scenes:[{...shortcut.scenes[0],
      staging:{speaker:"pip",world:{actors:[{actor:"pip",x:320,to:1550,action:"run",duration:2.5,react:"fall"}],
        crowd:{count:8,action:"walk",direction:"left",ragdolls:[1150],avoid}}}}]}).shots[0]!;
    const hit=scene(false).impacts.find(h=>h.actor==="pip")!;
    const clear=scene(true);
    expect(clear.impacts).toEqual([]);
    const [pass]=clear.extras[0]!.passes;
    expect(pass!.enter).toBeLessThan(hit.at);
    expect(pass!.exit).toBeGreaterThan(hit.at);
    expect(pass!.exit).toBeLessThan(clear.end);
  });

  it("rejects impossible handoffs and bounds new controls",()=>{
    const actors=[{actor:"pip",x:400,to:920,at:1.2,duration:1.6},{actor:"ace"}];
    const handling={actor:"pip",pickup:"catch",at:.6,item:"ball",giveTo:"ace",passAt:3.4} as const;
    const check=(beat:WorldBeat)=>checkActors({environment:"court"},["pip","ace"],[beat]);
    expect(check({actors,handling})).toEqual([]);
    for(const change of [{at:.1},{at:1},{giveTo:"pip"},{giveTo:"jun"},{giveTo:undefined},{passAt:3}]){
      expect(check({actors,handling:{...handling,...change}})).not.toEqual([]);
    }
    for(const invalid of [{actors:[{actor:"pip",recover:-1}]},{crowd:{count:8,mood:"missing"}},
      {actors:[{actor:"pip",view:"missing"}]}]) expect(worldBeat.safeParse(invalid).success).toBe(false);
  });

  it("gives every design separate profile and rear artwork",()=>{
    const data=stage({...push,scenes:[push.scenes[1]]});
    const {head}=runtime(data,data.shots[0]!);
    const art=designs.map(head);
    for(const drawing of art){
      expect(drawing).toContain('id="testSideMouth"');
      expect(drawing).toContain('id="testBack"');
      expect(drawing).not.toContain("undefined");
    }
    expect(new Set(art).size).toBe(designs.length);
  });
});
