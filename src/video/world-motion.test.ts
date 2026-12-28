import { describe, expect, it } from "vitest";
import { bakeWorld } from "./world-motion";
import { worldPhysics, type PropBody } from "./world-physics";

const ball:PropBody = {id:"ball",shape:"ball",x:365,y:290};
const wheel:PropBody = {id:"wheel",shape:"wheel",x:590,y:290};

describe("world rigid bodies",()=>{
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
