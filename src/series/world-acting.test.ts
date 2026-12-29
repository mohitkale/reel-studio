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

const script=["movement","hands","ragdoll","handling","views"].map(name=>
  readFileSync("src/engines/hyperframes/world/"+name+".js","utf8")).join("\n");
type Pose=number[] & {balanced?:boolean;open?:boolean;fingers?:{
  active:boolean;style:string;curl:number[];fan:number;
}};
type Shot=ReturnType<typeof stage>["shots"][number];

function runtime(data:ReturnType<typeof stage>,shot:Shot) {
  return runInNewContext(script+`
    let t, item;
    function move(_,x,y){item=[x,y]}
    ;({
      hold(time){t=time; const poses=handleProp(shot);return {item,poses}},
      pose(time,key){
        t=time;
        const body=sampleBody(shot,key);
        return body && Object.assign(body.pose,{balanced:body.balanced});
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
  it("puts only the opposing thumb in front for a side grip",()=>{
    const draw=runInNewContext(script+"\nhandArt",{
      mix:(a:number,b:number,p:number)=>a+(b-a)*p,
    }) as (tone:string,style:unknown,over?:boolean)=>string;
    for(const style of ["wrap","pinch","cradle"]){
      const hand={style,radius:40,hold:1,curl:[1,1,1,1],active:true};
      expect(draw("#fcb",hand).match(/stroke="#fcb"/g)).toHaveLength(4);
      expect(draw("#fcb",hand,true).match(/<path /g)).toHaveLength(1);
      expect(draw("#fcb",{...hand,active:false},true)).toBe("");
    }
  });

  it("draws finite paths for all four fingers and the thumb without a prop",()=>{
    const draw=runInNewContext(script+"\nhandArt",{
      mix:(a:number,b:number,p:number)=>a+(b-a)*p,
    }) as (tone:string,style:unknown)=>string;
    for(const pose of ["rest","point","open",{fan:.45}]){
      const svg=draw("#fcb",pose);
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      expect(svg.match(/stroke="#fcb"/g)).toHaveLength(5);
    }
  });

  it("lobs over the crossing pedestrian and opens the palm before contact",()=>{
    const data=stage({...shortcut,scenes:[shortcut.scenes[0]]});
    const shot=data.shots[0]!, {hold}=runtime(data,shot);
    const catchAt=shot.handling!.at;
    const crossing=hold(catchAt*.8);
    expect(crossing.item[1]+55).toBeLessThan(880-700*shot.extras[0]!.scale);
    expect(crossing.poses.get("pip")!.open).toBe(true);
    expect(hold(catchAt).poses.get("pip")!.open).toBe(false);
    const digits=(t:number)=>hold(t).poses.get("pip")!.fingers!;
    const closing=digits(catchAt+.05);
    expect(closing.style).toBe("cradle");
    expect(closing.curl[0]!).toBeGreaterThan(closing.curl[3]!);
    expect(digits(catchAt+.18).curl).toEqual([1,1,1,1]);
    expect(digits(catchAt+.05)).toEqual(closing);
    expect(digits(catchAt-.1).active).toBe(false);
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
      expect(after.poses.get("ace")!.fingers).toMatchObject({active:true,style:"cradle",curl:[1,1,1,1]});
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
          const distance=Math.hypot(x-hand[19]!,y-hand[20]!);
          expect(Math.sign(x-hand[19]!)).toBe(actor.facing==="left"?-1:1);
          // The joint can rotate and compress on impact.
          expect(Math.abs(distance-h.radius-19*actor.scale)).toBeLessThan(9);
          return [x,y];
        };
        const sim=shot.grip!;
        const events=sim.events.map(e=>e.kind);
        expect(events[0]).toBe("pickup");
        const at=sim.at+sim.events[0]!.tick/sim.rate;
        expect(Math.abs(h.at-at)).toBeLessThan(1/sim.rate);
        const start=grip(at,h.actor);
        if(h.pickup==="grab") expect(start[1]).toBeGreaterThan(810);
        if(h.pickup==="catch") expect(hold(shot.start).item[0]).toBeGreaterThan(1920);
        const a=shot.actors.find(a=>a.actor===h.actor)!;
        expect(grip(a.at+a.duration/2,h.actor)[0]).toBeGreaterThan(start[0]!);
        if(h.giveTo){
          expect(events).toContain("pass");
          expect(sim.frames.some(f=>f[3]===3)).toBe(true);
          expect(grip(h.pass,h.actor)).toEqual(grip(h.pass,h.giveTo));
          const shared=hold(h.pass+.05).poses;
          for(const id of [h.actor,h.giveTo]){
            expect(shared.get(id)!.fingers).toMatchObject({active:true,style:h.grip});
          }
          expect(hold(h.pass+.2).poses.get(h.actor)!.fingers!.active).toBe(false);
          grip(h.pass+.5,h.giveTo);
          expect(shot.end).toBeGreaterThan(h.pass+.5);
        }
        if(h.releaseAt!==undefined){
          expect(events.at(-1)).toBe("release");
          const free=sim.frames.slice(sim.events.at(-1)!.tick-sim.first);
          expect(free.every(f=>f[3]===0)).toBe(true);
          const opened=hold(h.releaseAt+.05).poses.get(h.giveTo??h.actor)!.fingers!;
          expect(opened.active).toBe(false);
          expect(opened.fan).toBeGreaterThan(.9);
          const floor=Math.max(...free.map(f=>f[1]!));
          expect(floor).toBeGreaterThan(818);
          const landing=free.findIndex(f=>f[1]!>818);
          expect(Math.min(...free.slice(landing).map(f=>f[1]!))).toBeLessThan(floor-42);
        }
        expect(hold(at).item).toEqual(start);
      }
    }
  });

  it("misses a deflected ball and never scores a phantom catch",()=>{
    const scene=structuredClone(shortcut.scenes[0]!);
    const world=scene.staging.world;
    Object.assign(world,{crowd:{count:0},physics:{preset:"custom",at:.12,bodies:[
      {id:"screen",shape:"crate",fixed:true,x:1150,y:280,width:130,height:660},
    ]}});
    const data=stage({...shortcut,scenes:[scene]});
    const sim=data.shots[0]!.grip!;
    expect(sim.events.map(e=>e.kind)).toEqual(["miss"]);
    const shot=data.shots[0]!;
    const pose=runtime(data,shot).hold(shot.handling!.at+.2).poses.get("pip")!;
    expect(pose.fingers).toMatchObject({active:false,curl:[0,0,0,0]});
    expect(sim.frames.every(f=>f[3]===0)).toBe(true);
    expect(data.sounds.some(s=>s.kind==="impact" && s.gain===.33)).toBe(false);
  });

  it("transfers held mass into a moving wrist and preserves release momentum",()=>{
    function carry(mass:number){
      const scene={...shortcut.scenes[0],staging:{speaker:"pip",world:{
        actors:[{actor:"pip",x:320,to:1330,duration:2,action:"run"}],
        handling:{actor:"pip",pickup:"carry",at:0,item:"book",mass,releaseAt:1},
      }}};
      return stage({...shortcut,scenes:[scene]}).shots[0]!.grip!;
    }
    const light=carry(.3), heavy=carry(3);
    expect(heavy.frames[44]![7]).toBeGreaterThan(light.frames[44]![7]!);
    expect(heavy.frames[66]![0]).toBeGreaterThan(heavy.frames[60]![0]!+20);
    expect(heavy.frames[66]![3]).toBe(0);
    expect(carry(3)).toEqual(heavy);
    for(const mass of [.19,5.01])expect(worldBeat.safeParse({
      handling:{actor:"pip",pickup:"carry",at:0,item:"book",mass},
    }).success).toBe(false);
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
      expect(Math.abs(last[1]!-(880-224*a.scale))).toBeLessThan(6);
      for(const ankle of [15,25])expect(Math.abs(last[ankle]!-(880-32*a.scale))).toBeLessThan(3);
      expect(p.steady!).toBeGreaterThan(p.rise!);
      expect(p.frames.length+p.first).toBeGreaterThan(p.steady!);
      expect(pose(at,p.actor)![1]).toBeGreaterThan(last[1]!+60);
      expect(pose(at+.35,p.actor)![1]).toBeCloseTo(p.frames[p.rise!-p.first+21]![1]!);
      // A walking shoulder sits closer to the neck than a resting one.
      // The solver pins and drawing must widen together on both sides.
      for(const side of [-1,1]){
        const i=side<0?7:17;
        const shoulder=last[0]!+side*(a.facing==="left"?-1:1)*last[28]!*a.scale;
        const length=Math.hypot(last[i]!-shoulder,last[i+1]!-last[1]!+105*a.scale);
        expect(Math.abs(length/a.scale-78)).toBeLessThan(4);
      }
      expect(pose(shot.end-.01,p.actor)).toEqual(last);
      return last[0]!;
    }).sort((a,b)=>a-b);
    expect(xs).toHaveLength(4);
    expect(xs.slice(1).every((x,i)=>x-xs[i]!>210)).toBe(true);
  });

  it("keeps both palms on stage during near-edge stumbles in either direction",()=>{
    for(const [board,index] of [[shortcut,5],[push,0]] as const){
      const data=stage({...board,scenes:[board.scenes[index]]});
      const shot=data.shots[0]!;
      const reaction=shot.actors.find(a=>a.react==="stumble")!;
      const pose=data.tracks[shot.track]!.poses.find(p=>p.actor===reaction.actor)!;
      const palms=pose.frames.flatMap(f=>[f[9]!,f[19]!]);
      expect(Math.min(...palms)).toBeGreaterThan(32*reaction.scale);
      expect(Math.max(...palms)).toBeLessThan(1920-32*reaction.scale);
    }
  });

  it("uses a supported ragdoll for a stumble only on contact",()=>{
    const data=stage({...push,scenes:[push.scenes[0]]});
    const shot=data.shots[0]!;
    const hit=shot.impacts.find(h=>h.actor==="sol")!;
    const {pose}=runtime(data,shot);
    expect(pose(hit.at-.01,"sol")).toBeUndefined();
    const start=pose(hit.at,"sol")!, step=pose(hit.at+.42,"sol")!;
    // Sol faces left and is pushed right. The rightward leg takes the step.
    expect(step[15]).toBeLessThan(start[15]!-12);
    expect(step[1]).toBeGreaterThan(start[1]!+15);
    expect(pose(hit.at+1.4,"sol")!.balanced).toBe(true);
    expect(data.tracks[0]!.poses[0]!.first).toBe(hit.tick);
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
    for(const change of [{releaseAt:3.6},{at:.1},{at:1},{giveTo:"pip"},{giveTo:"jun"},{giveTo:undefined},{passAt:3}]){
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
