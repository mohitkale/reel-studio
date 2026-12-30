import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";
import { chainJoint, reachHand, socket } from "@/engines/hyperframes/world/movement.js";
import { routine, routineGrid, styles, type Routine } from "./routine";
import { dancePose, routineClock } from "./routine-motion.js";
import { routinePlan, type RoutinePlan } from "./routine-plan";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { SERIES_FRAMES, type SeriesFrame } from "@/series/aspect";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import shortcut from "../../examples/series/storyboards/the-shortcut.json";
import push from "../../examples/series/storyboards/one-small-push.json";
import box from "../../examples/series/storyboards/they-need-the-box.json";
import delivery from "../../examples/series/storyboards/special-delivery.json";
import turn from "../../examples/series/storyboards/one-more-turn.json";
import kurta from "../../examples/series/storyboards/the-last-white-kurta.json";

const duo: Routine={style:"salsa",lead:"one",partner:"two",moves:[{step:"basic"}]};
const cast=[{actor:"one",scale:1.05},{actor:"two",scale:.87}];
const pose=(plan:RoutinePlan,beat:number,quiet=false)=>dancePose(plan,beat,quiet,chainJoint,reachHand,socket);
const shot=(board:unknown)=>{
  const {episode}=compileSeries(board);
  return worldPlan(episode,draftTimeline(episode)).shots[0]!;
};

it("compiles both Series guide routines with automatic cast marks and the pinned second phrase",()=>{
  const guide=readFileSync("docs/SERIES.md","utf8").split("#### Dance and cinematic action")[1]!.split("#### Storytime cartoons")[0]!;
  const [minimal,advanced]=Array.from(guide.matchAll(/```json\n([\s\S]+?)\n```/g),match=>JSON.parse(match[1]!));
  const preset=shot(minimal).routine!;
  expect(preset.seconds).toBe(30);
  expect(preset.roles[0]!.x).toBeLessThan(preset.roles[1]!.x);
  minimal.scenes[0].staging.world.routine=advanced;
  const custom=shot(minimal).routine!;
  expect(custom.moves[1]!.seconds).toBe(4.35);
  expect(custom.seconds).toBeCloseTo(8.35,8);
  expect(custom.camera[2]!.rejoin).toBe(11);
});

describe("shared stage motion",()=>{
  it("keeps existing illustrated boards and the legacy dance on the original path",()=>{
    for(const board of [shortcut,push,box,delivery])expect(shot(board).routine).toBeUndefined();
    const board={...shortcut,scenes:[{...shortcut.scenes[0],staging:{speaker:"pip",world:{actors:[{actor:"pip",action:"dance"}]}}}]};
    expect(shot(board).actors[0]).toMatchObject({action:"dance"});
    expect(shot(board).routine).toBeUndefined();
  });
  it("reports field conflicts before constructing a world plan",()=>{
    for(const patch of [
      {partner:"one"},{loops:17},{moves:[{step:"basic",beats:.1}]},
      {camera:[{at:7,shot:"wide",time:"slow"}]},
      {markers:[{at:2,seconds:2},{at:3,seconds:1}]},
      {effects:[{at:0,from:"one",kind:"jet",flight:1}]},
    ])expect(routine.safeParse({...duo,...patch}).success).toBe(false);
    const board=structuredClone(turn);
    board.scenes[0]!.staging.world.routine.lead="absent";
    expect(()=>compileSeries(board)).toThrow("/scenes/0/staging/world/routine/lead");
  });
  it("inverts explicit anchors, subdivisions, rests and 16 loops within 1e-8 beats",()=>{
    const r:Routine={...duo,bpm:137,offset:.23,loops:16,markers:[{at:4,seconds:2.14},{at:13.5,seconds:6.4}],
      moves:[{step:"basic",beats:7.5},{step:"rest",beats:.5}]};
    const plan=routinePlan(r,cast),grid=routineGrid(r);
    expect(plan.total).toBe(128);
    expect(plan.moves[1]!.parts[0]!.feet[0]!.swing).toBe(0);
    expect(routineClock(plan,.1).audio).toBe(0);
    for(const beat of [0,.25,4,7.5,13.5,127.75,128])
      expect(routineClock(plan,grid.time(beat)).beat).toBeCloseTo(beat,8);
    const time=11.5;
    const sample=(seconds:number)=>pose(plan,routineClock(plan,seconds).beat);
    const expected=sample(time);
    sample(48.25);
    sample(1);
    for(const fps of [24,30,60])expect(sample(Math.round(time*fps)/fps)).toEqual(expected);
  });
  it("steps on 123 and 567 and locks the supporting ankle to 0.001 stage pixels",()=>{
    const plan=routinePlan(duo,cast);
    const feet=plan.moves[0]!.parts.map(p=>p.feet.map(f=>f.swing));
    expect(feet).toEqual([[1,-1,1,0,-1,1,-1,0],[-1,1,-1,0,1,-1,1,0]]);
    const before=pose(plan,.1),during=pose(plan,.62);
    for(const [i,j] of [[0,14],[1,24]] as const){
      for(const n of [j,j+1])expect(before[i]!.pose[n]).toBeCloseTo(during[i]!.pose[n]!,3);
    }
    expect(during[0]!.pose[25]).toBeLessThan(before[0]!.pose[25]!);
  });
  it("locks the planted shoe in both axes as the lead crosses behind the follower",()=>{
    const plan=routinePlan({...duo,moves:[{step:"cross-body"}]},cast);
    const a=pose(plan,2.16)[0]!,b=pose(plan,2.71)[0]!;
    const j=a.foot>0?14:24;
    expect(a.depth).toBeGreaterThan(0);
    expect(b.depth).toBeGreaterThan(a.depth);
    expect(b.pose[j]).toBeCloseTo(a.pose[j]!,5);
    expect(b.pose[j+1]).toBeCloseTo(a.pose[j+1]!,5);
  });
  it("rotates the free foot and wrists around one planted ankle, then returns to the same mark",()=>{
    const spin=routinePlan({style:"action",lead:"one",moves:[{step:"spin",beats:4}]},cast);
    const start=pose(spin,0)[0]!,back=pose(spin,2)[0]!;
    expect(back.rear).toBeCloseTo(-1);
    expect(back.pose[9]!).toBeGreaterThan(back.pose[19]!);
    expect(back.pose[14]!).toBeGreaterThan(back.pose[24]!);
    expect(back.lifts[0]).toBeGreaterThan(0);
    for(const beat of [.5,1.25,2,2.75,3.5,4]){
      const body=pose(spin,beat)[0]!;
      expect(body.pose.slice(24,26)).toEqual(start.pose.slice(24,26));
      for(const side of [-1,1]){
        const [x,y]=socket(body.pose,side,body.k,1);
        const j=side<0?7:17;
        expect(Math.hypot(body.pose[j]!-x,body.pose[j+1]!-y)).toBeLessThanOrEqual(83*body.k+.01);
      }
    }
    expect(pose(spin,4)[0]!.pose[14]).toBeCloseTo(start.pose[14]!,5);
    expect(pose(spin,2,true)[0]!.rear).toBe(1);
  });
  it("carries the dodge into the slide and keeps both sides of the throw and crossing continuous",()=>{
    const plan=shot(kurta).routine!;
    const dodger=pose(plan,10)[0]!;
    expect(dodger.pose[3]!).toBeLessThan(-10);
    expect(dodger.pose[20]!).toBeLessThan(dodger.pose[1]!-120);
    for(const [sequence,beat] of [[plan,4],[plan,10],[plan,16],[shot(turn).routine!,32]] as const){
      const before=pose(sequence,beat-1e-5),after=pose(sequence,beat+1e-5);
      for(const [i,b] of before.entries()){
        for(const j of [0,4,7,9,12,14,17,19,22,24]){
          const p=b.pose,q=after[i]!.pose;
          expect(Math.hypot(p[j]!-q[j]!,p[j+1]!-q[j+1]!)).toBeLessThan(.03);
        }
      }
    }
  });
  it("plants a rear knee and meets the offered colour within a palm width on either side",()=>{
    for(const side of [-1,1]){
      const plan=routinePlan({style:"action",lead:"one",moves:[
        {step:"kneel",parts:[{actor:"two",step:"offer"}]},
      ]},[{actor:"one",scale:1.08,x:960-135*side},{actor:"two",scale:.65,x:960+135*side}]);
      const [a,b]=pose(plan,4);
      const knee=side>0?13:23,hand=side>0?19:9,other=side>0?9:19;
      expect(Math.abs(880-a!.pose[knee]!-36*a!.k)).toBeLessThan(4);
      const dx=a!.pose[hand]!+side*18*a!.k-b!.pose[other]!+side*18*b!.k;
      expect(Math.hypot(dx,a!.pose[hand+1]!-b!.pose[other+1]!)).toBeLessThan(20);
    }
  });
  it("keeps the receiving wrist continuous and the lead elbows within reach on a hand change",()=>{
    const plan=routinePlan({...duo,moves:[{step:"underarm",hold:"change"}]},cast);
    const before=pose(plan,4.15999),after=pose(plan,4.16001);
    expect(Math.abs(before[1]!.pose[9]!-after[1]!.pose[9]!)).toBeLessThan(.02);
    expect(before[0]!.fingers.every(f=>f.hold>.75)).toBe(true);
    for(const j of [7,17]){
      const p=after[0]!.pose;
      expect(Math.hypot(p[j]!-p[j+2]!,p[j+1]!-p[j+3]!)).toBeLessThanOrEqual(83*after[0]!.k+.01);
    }
  });
  it("raises joined palms before the underarm turn without stretching the wrists",()=>{
    const plan=shot(turn).routine!;
    const [lead,follower]=pose(plan,34.5);
    for(const body of [lead!,follower!]){
      const side=body.contact;
      expect(Math.abs(side)).toBe(1);
      const p=body.pose, j=side<0?9:19;
      const [x,y]=socket(p,side,body.k,1);
      expect(y!-p[j+1]!).toBeGreaterThan(70*body.k);
      expect(Math.hypot(x!-p[j]!,y!-p[j+1]!)).toBeLessThanOrEqual(166*body.k+.01);
    }
  });
  it("keeps the elbows outside the shirt when the hands return to the waist",()=>{
    for(const step of ["basic","laugh"] as const){
      const plan=routinePlan({...duo,moves:[{step}]},cast);
      for(const {pose:p,k} of pose(plan,2)){
        const tilt=p[3]!*Math.PI/180;
        for(const side of [-1,1]){
          const j=side<0?7:17;
          const [x,y]=socket(p,side,k,1);
          const dx=p[j]!-x,dy=p[j+1]!-y;
          if(step==="laugh" || side*Math.sign(p[0]!-960)>0)
            expect(side*(dx*Math.cos(tilt)+dy*Math.sin(tilt))).toBeGreaterThan(12*k);
          expect(Math.hypot(dx,dy)).toBeLessThanOrEqual(83*k+.01);
          expect(Math.hypot(p[j+2]!-p[j]!,p[j+3]!-p[j+1]!)).toBeLessThanOrEqual(83*k+.01);
        }
      }
    }
  });
  it("separates palms and avoids elbow flips through the cross-body reach and release",()=>{
    const plan=shot(turn).routine!;
    const lead=(frame:number)=>pose(plan,32+frame*8/90)[0]!.pose;
    const p=lead(45);
    expect(Math.hypot(p[9]!-p[19]!,p[10]!-p[20]!)).toBeGreaterThan(28);
    let prev=lead(0);
    for(let frame=1;frame<=90;frame++){
      const now=lead(frame);
      for(const j of [7,9,17,19])
        expect(Math.hypot(now[j]!-prev[j]!,now[j+1]!-prev[j+1]!)).toBeLessThan(35);
      prev=now;
    }
  });
  it("uses distinct arm, leg and posture channels with joint reach within 0.01 px",()=>{
    const poses=new Set<string>();
    for(const style of styles){
      const plan=routinePlan({...duo,style,moves:[{step:"basic",hold:"free"}]},cast);
      const samples=pose(plan,1.45);
      poses.add(JSON.stringify(samples[0]!.pose));
      for(const {pose:p,k} of samples){
        for(const s of [-1,1]){
          const i=s<0?7:17;
          const [x,y]=socket(p,s,k,1);
          expect(Math.hypot(p[i]!-x,p[i+1]!-y)).toBeLessThanOrEqual(83*k+.01);
          expect(Math.hypot(p[i+2]!-p[i]!,p[i+3]!-p[i+1]!)).toBeLessThanOrEqual(83*k+.01);
          expect(Math.hypot(p[i+7]!-p[i+5]!,p[i+8]!-p[i+6]!)).toBeLessThanOrEqual(98*k+.01);
        }
      }
    }
    expect(poses.size).toBeGreaterThanOrEqual(6);
  });
  it("joins wrists across unequal heights and holds through a cut without a phase reset",()=>{
    const plan=routinePlan({...duo,camera:[{shot:"wide",at:0},{shot:"hands",at:2}]},cast);
    const [a,b]=pose(plan,2);
    expect(a!.grip).toBeCloseTo(1);
    expect(a!.pose[19]).toBeCloseTo(b!.pose[9]!,3);
    expect(a!.pose[20]).toBeCloseTo(b!.pose[10]!,3);
    const before=pose(plan,1.99999)[0]!.pose,after=pose(plan,2.00001)[0]!.pose;
    expect(Math.abs(before[19]!-after[19]!)).toBeLessThan(.05);
    expect(pose(routinePlan(duo,[{...cast[0]!,x:300},{...cast[1]!,x:1590}]),2)[0]!.grip).toBe(0);
  });
  it("braces a supported dip within one stage pixel on either side of the follower",()=>{
    const r:Routine={...duo,moves:[{step:"dip",hold:"support"}]};
    for(const side of [1,-1]){
      const plan=routinePlan(r,cast.map((a,i)=>({...a,x:960+side*(i?155:-155)})));
      const [a,b]=pose(plan,6);
      const p=b!.pose,k=b!.k,angle=p[3]!*Math.PI/180;
      const x=p[0]!+k*(59*Math.sin(angle)-side*56*Math.cos(angle));
      const y=p[1]!-k*(59*Math.cos(angle)+side*56*Math.sin(angle));
      const wrist=side>0?19:9;
      expect(Math.hypot(a!.pose[wrist]!-x,a!.pose[wrist+1]!-y)).toBeLessThan(1);
      expect(Math.sign(p[3]!)).toBe(side);
    }
  });
  it("keeps the downstage hat and the free wrist clear of both faces",()=>{
    const plan=shot(turn).routine!;
    const [lead,partner]=pose(plan,28);
    expect(partner!.depth).toBeLessThan(0);
    expect(partner!.pose[5]!-lead!.pose[5]!).toBeGreaterThan(250);
    for(const side of [1,-1]){
      const dip=routinePlan({...duo,moves:[{step:"dip",hold:"support"}]},
        cast.map((a,i)=>({...a,x:960+side*(i?155:-155)})));
      for(const beat of [3,4,5,6]){
        const follower=pose(dip,beat)[1]!;
        const p=follower.pose,i=side>0?19:9;
        expect(Math.hypot(p[i]!-p[4]!,p[i+1]!-p[5]!)).toBeGreaterThan(145*follower.k);
      }
    }
  });
  it("retimes only visuals and rejoins at explicit contacts with a wide reduced fallback",()=>{
    for(const time of ["pause","slow","ramp"] as const){
      const plan=routinePlan({...duo,camera:[{at:1,shot:"push-in",beats:4,time}],
        effects:[{kind:"powder",from:"one",at:3}]},cast);
      const clock=routineClock(plan,.65);
      expect(clock.beat).toBeLessThan(clock.audio);
      expect(routineClock(plan,1.5).beat).toBeCloseTo(3,8);
      expect(routineClock(plan,.65,true)).toMatchObject({cue:undefined,beat:clock.audio});
    }
  });
  it("separates lanes, mirrors a line and delays entrances without changing the master tempo",()=>{
    const group=[...cast,{actor:"three",scale:.72},{actor:"four",scale:.95}];
    const plan=routinePlan({...duo,partner:undefined,formation:"mirror",stagger:.5},group);
    expect(plan.roles.map(r=>r.mirror)).toEqual([false,true,false,true]);
    expect(pose(plan,.7).map(b=>b.active)).toEqual([true,true,false,false]);
    expect(plan.roles[1]!.x-plan.roles[0]!.x).toBeGreaterThan(300);
    const circle=routinePlan({...duo,partner:undefined,formation:"circle"},group);
    expect(Math.abs(circle.roles[0]!.depth-circle.roles[1]!.depth)).toBeGreaterThan(140);
  });
  it("winds up across a rest and opens the designated hand on the balloon launch beat",()=>{
    const plan=routinePlan({style:"action",lead:"one",moves:[{step:"rest",beats:4},{step:"throw",beats:4}],
      effects:[{kind:"balloon",from:"one",hand:"right",target:"two",at:6,flight:2}]},cast);
    const wind=pose(plan,3.4)[0]!,release=pose(plan,4)[0]!;
    expect(wind.fingers[0]!.hold).toBeGreaterThan(.95);
    expect(release.fingers[0]!.hold).toBe(0);
    expect(release.pose[9]!).toBeLessThan(wind.pose[9]!-100);
    expect(Math.abs(pose(plan,3.99999)[0]!.pose[9]!-release.pose[9]!)).toBeLessThan(.02);
    expect(pose(plan,3.4,true)[0]!.fingers[0]!.hold).toBe(0);
  });
  it("releases a choreographed fall to Matter and schedules a powered recovery",()=>{
    const source={...turn,scenes:[{...turn.scenes[0],staging:{world:{actors:[{actor:"iza",x:900}],
      routine:{style:"action",lead:"iza",moves:[{step:"rest",beats:2},{step:"fall",beats:10},{step:"recover"}]}}}}]};
    const fall=shot(source).standalone[0]!;
    expect(fall.at).toBe(1);
    expect(fall.poses[0]!.rise).toBeGreaterThan(fall.poses[0]!.first);
    expect(fall.poses[0]!.steady).toBeGreaterThan(fall.poses[0]!.rise!);
    expect(shot({...source,reduceMotion:true}).standalone).toHaveLength(0);
  });
});

function routineLens(){
  return runInNewContext(["double-coffee/shared","world/movement","world/routine"]
    .map(file=>readFileSync("src/engines/hyperframes/"+file+".js","utf8")).join("\n")+"\n;routineCamera") as (clock:ReturnType<typeof routineClock>,bodies:ReturnType<typeof pose>,w:number,h:number,captions:boolean,split?:boolean,frame?:SeriesFrame["safe"])=>
      {x:number;y:number;z:number;safe:number};
}

it("frames the high canopy and both shoes inside the Series phone and square safe areas",()=>{
  const lens=routineLens();
  const plan=routinePlan({style:"action",lead:"one",moves:[{step:"umbrella"}],
    effects:[{kind:"jet",at:3,from:"two",target:"one",hit:"umbrella"}],
    camera:[{at:0,shot:"track"}]},cast);
  const bodies=pose(plan,3);
  const lead=bodies[0]!;
  for(const aspect of ["9:16","1:1","16:9"] as const){
    const frame=SERIES_FRAMES[aspect];
    const {x,y,z,safe}=lens(routineClock(plan,1.5),bodies,frame.w,frame.h,true,false,frame.safe);
    const p=lead.pose,k=lead.k;
    const theta=lead.tilt*Math.PI/180;
    const i=lead.hand>0?19:9;
    const crownX=p[i]!+226*k*Math.sin(theta),crownY=p[i+1]!-226*k*Math.cos(theta);
    expect(x+z*(crownX-202*k)).toBeGreaterThanOrEqual(frame.safe.l);
    expect(x+z*(crownX+202*k)).toBeLessThanOrEqual(frame.safe.r);
    expect(y+z*(crownY-85*k)).toBeGreaterThanOrEqual(frame.safe.t);
    expect(safe).toBeLessThan(frame.safe.b);
    for(const shoe of [15,25])expect(y+z*(p[shoe]!+34*k)).toBeLessThan(safe);
  }
});

it("pushes off and brakes a slide with the soles on the floor and finishes on the requested mark",()=>{
  const plan=routinePlan({style:"action",lead:"one",moves:[
    {step:"slide",beats:6,parts:[{actor:"one",to:1170}]},{step:"rest"},
  ]},[cast[0]!]);
  const a=pose(plan,1)[0]!,b=pose(plan,4)[0]!,end=pose(plan,6)[0]!;
  expect(b.pose[0]!).toBeGreaterThan(a.pose[0]!);
  for(const body of [a,b,end]){
    expect(body.lifts).toEqual([0,0]);
    for(const j of [15,25])expect(body.pose[j]!+32*body.k).toBeCloseTo(880,5);
  }
  expect(end.pose[0]).toBeCloseTo(1170,5);
});

it("steps in opposite depths on the salsa basic and returns to neutral for the settle",()=>{
  const plan=routinePlan(duo,cast);
  const [lead,follow]=pose(plan,1);
  expect(lead!.depth).toBeLessThan(0);
  expect(follow!.depth).toBeGreaterThan(0);
  expect(lead!.lookY).toBeGreaterThan(0);
  expect(follow!.lookY).toBeLessThan(0);
  expect(pose(plan,3.5).map(b=>b.depth)).toEqual([0,0]);
});

it("keeps the feet insert fixed on the floor while the shoe rises",()=>{
  const lens=routineLens();
  const plan=routinePlan({...duo,camera:[{at:0,shot:"feet"}]},cast);
  const frame=(beat:number)=>lens(routineClock(plan,beat/2),pose(plan,beat),1080,1920,true);
  const start=frame(.1),lift=frame(.52);
  expect(lift).toEqual(start);
  expect(lift.z).toBeGreaterThan(1.25);
  expect(lift.y+880*lift.z).toBeLessThan(lift.safe);
});

it("starts a whip in the current two-shot and fits the tall close-up above captions",()=>{
  const lens=routineLens();
  const plan=routinePlan({...duo,camera:[{at:0,shot:"two-shot"},{at:2,shot:"whip",actor:"two"}]},cast);
  const frame=(beat:number)=>lens(routineClock(plan,beat/2),pose(plan,beat),1080,1920,true);
  expect(frame(2).x).toBeCloseTo(frame(1.999999).x,3);
  const end=frame(4);
  expect(end.z).toBeGreaterThan(frame(2).z);
  const person=pose(plan,4)[1]!;
  for(const j of [4,9,14,19,24]){
    expect(end.y+end.z*person.pose[j+1]!).toBeLessThan(end.safe);
    expect(end.x+end.z*person.pose[j]!).toBeGreaterThan(0);
    expect(end.x+end.z*person.pose[j]!).toBeLessThan(1080);
  }
});

it("lands the whip at reaction scale and keeps the dip closer than the master",()=>{
  const lens=routineLens(), plan=shot(turn).routine!;
  const frame=(beat:number)=>lens(routineClock(plan,beat*60/plan.bpm),pose(plan,beat),
    1920,1080,false,false,SERIES_FRAMES["16:9"].safe);
  expect(frame(47.99999).z).toBeCloseTo(frame(48).z,3);
  expect(frame(60).z).toBeGreaterThan(frame(53).z*1.25);
  // Both the back break and the rise from the dip used to pump the lens.
  expect(frame(12.05).z).toBeCloseTo(frame(14).z,3);
  expect(frame(60).z).toBeCloseTo(frame(62).z,3);
  expect(frame(60).z).toBeCloseTo(frame(63.5).z,3);
});

it("fits the full-body two-shot above captions in portrait and landscape",()=>{
  const lens=routineLens();
  const plan=routinePlan({...duo,camera:[{at:0,shot:"two-shot"}]},cast);
  const bodies=pose(plan,1.25);
  for(const [w,h] of [[1080,1056],[1920,1080]] as const){
    const {x,y,z,safe}=lens(routineClock(plan,.625),bodies,w,h,true);
    for(const {pose:p} of bodies){
      for(const i of [4,9,14,19,24]){
        expect(x+z*p[i]!).toBeGreaterThan(0);
        expect(x+z*p[i]!).toBeLessThan(w);
        expect(y+z*p[i+1]!).toBeGreaterThan(0);
        expect(y+z*p[i+1]!).toBeLessThan(safe);
      }
    }
  }
});
