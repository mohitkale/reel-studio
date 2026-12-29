import { describe, expect, it } from "vitest";
import { bakeWorld } from "./world-motion";
import { worldPhysics, type PropBody } from "./world-physics";

const ball:PropBody = {id:"ball",shape:"ball",x:365,y:290};
const wheel:PropBody = {id:"wheel",shape:"wheel",x:590,y:290};

describe("world rigid bodies",()=>{
  it("keeps both hands attached for a tenth of a second after a late reach",()=>{
    const arm=(face:number)=>({face,scale:1,goal:(time:number)=>{
      // The receiver doesn't start reaching until after the intended pass.
      const x=face===1?800:time<.7?1050:910;
      const pose=Array<number>(22).fill(0);
      pose.splice(17,5,x-face*82,550,x,550,-90*face);
      return {pose,shoulder:[x-face*164,550]};
    }});
    const {grips,rate}=bakeWorld({preset:"clear"},1.5,{grips:[{
      from:0,until:1.5,at:0,pass:.4,pickup:"carry",item:"cup",radius:37,arms:[arm(1),arm(-1)],
    }]});
    const track=grips[0]!;
    const contact=track.events.find(e=>e.kind==="pass")!.tick;
    expect(contact).toBeGreaterThan(.6*rate);
    const masks=track.frames.map(f=>f[3]);
    expect(masks[contact-1]).toBe(1);
    expect(masks.filter(m=>m===3)).toHaveLength(Math.ceil(rate*.1));
    expect(masks[contact+Math.ceil(rate*.1)]).toBe(2);
  });

  const target={actor:"jun",x:960,scale:1,until:4,facing:"left"};
  const strike={...ball,x:610,y:680,vx:950,density:3};

  it("releases only on contact and keeps the props and joined body on one reproducible clock",()=>{
    const options={falls:[target]};
    const cue={preset:"custom" as const,bodies:[strike]};
    const sim=bakeWorld(cue,4,options);
    const pose=sim.poses[0]!;
    const hit=sim.hits.find(h=>h.actor==="jun")!;
    expect(pose.first).toBe(hit.tick);
    expect(sim.hits.filter(h=>h.landing==="jun")).toHaveLength(1);
    expect(sim.hits.find(h=>h.landing)!.tick).toBeGreaterThan(hit.tick);
    expect(pose.frames.every(f=>f.length===27 && f.every(Number.isFinite))).toBe(true);
    expect(pose.frames.at(-1)![0]).toBeGreaterThan(target.x+100);
    expect(pose.frames.at(-1)![1]).toBeGreaterThan(810);
    expect(pose.frames.every(f=>f[1]!<880 && Math.abs(f[3]!-f[6]!)<27)).toBe(true);
    expect(pose.frames.some(f=>Math.abs(f[3]!-f[2]!)>12)).toBe(true);
    for(const i of [7,17]) {
      const lengths=pose.frames.map(f=>Math.hypot(f[i]!-f[i+2]!,f[i+1]!-f[i+3]!));
      expect(Math.min(...lengths)).toBeGreaterThan(72);
      expect(Math.max(...lengths)).toBeLessThan(83);
    }
    expect(bakeWorld(cue,4,options)).toEqual(sim);
    expect(bakeWorld(cue,4).frames.at(-1)).not.toEqual(sim.frames.at(-1));
    expect(bakeWorld({...cue,bodies:[{...strike,vx:-950}]},4,options).poses).toEqual([]);
    const mirror=bakeWorld({...cue,bodies:[{...strike,x:1310,vx:-950}]},4,
      {falls:[{...target,facing:"right"}]});
    expect(mirror.poses[0]!.frames.at(-1)![0]).toBeLessThan(target.x-100);
  });

  it("still blocks a rolling ball after standing up, even after a long delay",()=>{
    const cue={preset:"custom" as const,bodies:[{...ball,x:1500,y:820,vx:-430,spin:-430,density:2}]};
    const fall={...target,x:580,at:0,until:5,recover:.15};
    const sim=bakeWorld(cue,5,{falls:[fall]});
    const free=bakeWorld(cue,5);
    const pose=sim.poses[0]!;
    expect(pose.steady!).toBeGreaterThan(pose.rise!);
    expect(sim.frames[pose.steady!]).toEqual(free.frames[pose.steady!]);
    expect(sim.frames.at(-1)![0]).toBeGreaterThan(free.frames.at(-1)![0]!+40);
    expect(pose.frames.at(-1)![1]).toBeLessThan(670);
    const late=bakeWorld({preset:"clear"},11,{falls:[{...fall,at:3,until:11,recover:5}]}).poses[0]!;
    expect(late.rise!).toBeGreaterThan(8*60);
    expect(late.steady!).toBeGreaterThan(late.rise!);
  });

  it("lets a falling body knock another actor down regardless of cast order",()=>{
    const pair=[{...target,x:800},{...target,actor:"sol",x:1130}];
    for(const falls of [pair,[...pair].reverse()]){
      const sim=bakeWorld({preset:"custom",bodies:[{...strike,x:450}]},2,{falls});
      const hits=sim.hits.filter(h=>h.actor);
      expect(hits.map(h=>h.actor)).toEqual(["jun","sol"]);
      expect(hits[1]!.tick).toBeGreaterThan(hits[0]!.tick);
      expect(sim.frames[hits[1]!.tick]![0]).toBeLessThan(800);
    }
  });

  it("transfers momentum through a domino chain and reports reproducible impacts",()=>{
    const sim=bakeWorld({preset:"chain"},4);
    expect(sim.frames[0]!.at(-1)).toBe(0);
    expect(Math.abs(sim.frames.at(-1)!.at(-1)!)).toBeGreaterThan(80);
    expect(sim.hits[0]!.tick).toBeGreaterThan(0);
    expect(sim).toEqual(bakeWorld({preset:"chain"},4));
  });

  it("tethers the pendulum, hits the crates and launches the catapult ball",()=>{
    const pendulum=bakeWorld({preset:"pendulum"},3);
    for(const f of pendulum.frames){
      const radius=Math.hypot(f[0]!-1040,f[1]!-118);
      expect(Math.abs(radius-Math.hypot(510,232))).toBeLessThan(3);
    }
    expect(pendulum.frames.at(-1)!.at(-3)).toBeGreaterThan(1550);
    const lever=bakeWorld({preset:"catapult"},3);
    expect(Math.min(...lever.frames.map(f=>f[7]!))).toBeLessThan(290);
    expect(lever.frames.every(f=>Math.abs(f[0]!-960)<3)).toBe(true);
  });

  it("pins and couples custom bodies and changes playback speed without changing solver steps",()=>{
    const custom={preset:"custom" as const,bodies:[ball,wheel],
      joints:[{body:"ball",x:365,y:290,length:0},{body:"ball",other:"wheel"}]};
    const sim=bakeWorld(custom,1);
    expect(sim.frames).toEqual(bakeWorld({...custom,speed:.5},2).frames);
    const f=sim.frames.at(-1)!;
    expect(f[0]).toBeCloseTo(365,0);
    expect(f[4]).toBeGreaterThan(290);
    expect(Math.hypot(f[3]!-f[0]!,f[4]!-f[1]!)).toBeCloseTo(225,0);
  });

  it("rejects missing, duplicate and unbounded bodies, scripts and invalid joints",()=>{
    for(const value of [
      {preset:"custom"},{preset:"chain",bodies:[ball]},
      {preset:"custom",bodies:[ball,ball]},
      {preset:"custom",bodies:[{...ball,vx:1e6}]},
      {preset:"custom",bodies:[{...ball,script:"eval()"}]},
      {preset:"custom",bodies:[ball],joints:[{body:"ball",other:"wheel"}]},
      {preset:"custom",bodies:[ball],joints:[{body:"ball",other:"ball"}]},
      {preset:"custom",bodies:Array.from({length:25},(_,i)=>({...ball,id:"b"+i}))},
    ]) expect(worldPhysics.safeParse(value).success).toBe(false);
  });
});
