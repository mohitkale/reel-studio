import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import shortcut from "../../examples/series/storyboards/the-shortcut.json";
import push from "../../examples/series/storyboards/one-small-push.json";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import { travelPose } from "@/engines/hyperframes/world/movement.js";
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
  it("uses joined falls in both stories and cues one thud at each landing",()=>{
    for(const board of [shortcut,push]){
      const {plan}=fixture(board);
      const shot=plan.shots[2]!;
      const sim=plan.tracks[shot.track]!;
      const pose=sim.poses[0]!;
      const hit=shot.impacts.find(h=>h.actor===pose.actor)!;
      const landing=shot.impacts.find(h=>h.landing===pose.actor)!;
      expect(sim.at+pose.first/sim.rate).toBeCloseTo(hit.at);
      expect(landing.at).toBeGreaterThan(hit.at);
      expect(landing.at).toBeLessThan(shot.end-.5);
      expect(plan.sounds.filter(s=>s.kind==="impact"&&s.at===landing.at)).toHaveLength(1);
      const scale=shot.actors.find(a=>a.actor===pose.actor)!.scale;
      expect(Math.max(...pose.frames.map(f=>f[4]!+155*scale))).toBeLessThan(1920);
    }
  });

  it("clears the last domino before releasing a bystander at different cast scales",()=>{
    const {episode}=compileSeries({...shortcut,scenes:[shortcut.scenes[2]]});
    for(const scale of [.65,.9,1,1.16]){
      episode.world!.characters!.find(c=>c.actor==="jun")!.scale=scale;
      episode.scenes[0]!.world!.actors![1]!.x=1490;
      const plan=worldPlan(episode,draftTimeline(episode));
      const shot=plan.shots[0]!, sim=plan.tracks[shot.track]!;
      const hit=sim.hits.find(h=>h.actor==="jun")!;
      expect(hit.tick).toBeGreaterThan(sim.hits[0]!.tick);
      expect(sim.poses[0]!.frames.every(f=>f[0]!>0 && f[0]!<1920 && f[1]!<=880)).toBe(true);
    }
  });

  it("samples a timed fall without props, including after a long lead-in and reverse seeks",()=>{
    const board={...shortcut,scenes:[{...shortcut.scenes[0],durationHint:13,
      staging:{speaker:"pip",world:{actors:[{actor:"pip",action:"fall",at:10}]}}}]};
    const {plan}=fixture(board);
    const shot=plan.shots[0]!;
    const runtime=readFileSync("src/engines/hyperframes/world/ragdoll.js","utf8");
    const seek=runInNewContext(runtime+"\n;time=>{t=time;return sampleBody(shot,'pip')}",{
      shot,data:plan,mix:(a:number,b:number,p:number)=>a+(b-a)*p,
    }) as (time:number)=>{pose:number[]}|undefined;
    const late=seek(11.5)!.pose;
    expect(seek(9.9)).toBeUndefined();
    expect(seek(10.1)!.pose[1]).toBeLessThan(late[1]!);
    expect(seek(11.5)!.pose).toEqual(late);
    expect(fixture({...board,reduceMotion:true}).plan.shots[0]!.standalone).toEqual([]);
  });

  it("allows a timed tumble to knock a neighbour down without props or a duration hint",()=>{
    const {plan}=fixture({...shortcut,scenes:[{...shortcut.scenes[0],durationHint:undefined,
      staging:{speaker:"pip",world:{actors:[
        {actor:"pip",x:700,facing:"left",action:"fall"},
        {actor:"ace",x:1060,react:"fall"},
      ]}}}]});
    const shot=plan.shots[0]!;
    expect(shot.end).toBeGreaterThanOrEqual(2.4);
    expect(shot.impacts.some(h=>h.actor==="ace")).toBe(true);
    expect(shot.standalone[0]!.poses.map(p=>p.actor)).toEqual(["pip","ace"]);
  });

  it("plants the support foot and returns to a separated resting stance",()=>{
    const motion=readFileSync("src/engines/hyperframes/world/movement.js","utf8");
    const {stridePose,chainJoint}=runInNewContext(motion+"\n;({stridePose,chainJoint})",{
      clamp:(n:number)=>Math.max(0,Math.min(1,n)),mix:(a:number,b:number,t:number)=>a+(b-a)*t,
    }) as {
      stridePose:(p:number,n:number,d:number,run:boolean)=>{progress:number;feet:{x:number;rise:number}[]};
      chainJoint:(...args:number[])=>number[];
    };
    for(const run of [true,false]){
      const d=run?1030:651;
      const pose=(p:number)=>stridePose(p,6,d,run);
      for(const p of [0,1]) expect(pose(p).feet.map(f=>f.x)).toEqual([-61,61]);
      for(const p of [.13,.23,.37,.62,.81]){
        const first=pose(p), next=pose(p+.001);
        const i=first.feet.findIndex(f=>f.rise===0);
        expect(first.feet[i]!.x+d*first.progress).toBeCloseTo(next.feet[i]!.x+d*next.progress);
      }
    }
    for(const s of [-1,1]){
      const [knee]=chainJoint(s*32,0,s*61,192,98,.23);
      expect(Math.abs(knee!-46.5*s)).toBeLessThan(5);
    }
  });

  it("aligns palms and toes with the launch surface and waits for a local collision",()=>{
    const scenes=[fixture(shortcut).plan,fixture(push).plan];
    const launches=scenes.flatMap(plan=>plan.shots.filter(s=>s.actors.some(a=>a.strike)).map(shot=>{
      const a=shot.actors.find(a=>a.strike)!;
      const hit=a.strike!;
      const sim=plan.tracks[shot.track]!;
      const prop=sim.props.find(p=>p.id===hit.body)!;
      const kick=a.action==="kick";
      const x=a.x+(hit.x+(kick?59:24))*a.scale;
      const y=880+(hit.y-224+(kick?9:0))*a.scale;
      expect(Math.hypot(prop.x-x,prop.y-y)).toBeCloseTo(prop.width/2,4);
      expect(hit.at).toBe(sim.at);
      expect(plan.sounds.some(s=>s.kind==="impact"&&s.at===hit.at)).toBe(true);
      const target=shot.actors.find(actor=>actor.guarded)!;
      const local=shot.impacts.find(h=>h.actor===target.actor)!;
      expect(local.at).toBeGreaterThan(shot.impacts[0]!.at);
      const xAtHit=target.steps?travelPose(target,local.at)[0]!:target.x;
      expect(Math.abs(local.x-xAtHit)).toBeLessThan(120);
      return a.action;
    }));
    expect(launches).toEqual(["kick","push","push"]);
  });

  it("swings each wrist primarily along the stride, opposite the foot on that side",()=>{
    for(const action of ["walk","run"]){
      const actor={action,x:0,to:800,steps:6,facing:"right",scale:1,duration:2,at:0};
      const frames=Array.from({length:61},(_,i)=>travelPose(actor,.5+i/60));
      const range=(ns:number[])=>Math.max(...ns)-Math.min(...ns);
      for(const i of [7,17]){
        const dx=frames.map(f=>f[i+2]!-f[0]!);
        const dy=frames.map(f=>f[i+3]!-f[1]!);
        expect(range(dx)).toBeGreaterThan(3*range(dy));
        const forward=frames[dx.indexOf(Math.max(...dx))]!;
        expect(forward[i+7]!).toBeLessThan(forward[0]!);
      }
    }
  });

  it("ignores a missed prop and transfers a moving contact into the same physical scene",()=>{
    for(const action of ["walk","run"]){
      const scene=(x:number,react="fall")=>fixture({...shortcut,scenes:[{...shortcut.scenes[0],
        staging:{speaker:"pip",world:{
          actors:[{actor:"pip",action,x:260,to:1200,react,duration:2}],
          physics:{preset:"custom",at:0,bodies:[
            {id:"ball",shape:"ball",x:1750,y:500},
            {id:"post",shape:"crate",fixed:true,x,y:820},
          ]},
        }},
      }]}).plan;
      const miss=scene(1520);
      expect(miss.shots[0]!.impacts.length).toBeGreaterThan(0);
      expect(miss.tracks[0]!.poses).toEqual([]);
      expect(miss.shots[0]!.impacts.some(h=>h.actor)).toBe(false);
      const hit=scene(975), shot=hit.shots[0]!;
      const impact=shot.impacts.find(h=>h.actor==="pip")!;
      expect(impact.at).toBeGreaterThan(shot.impacts[0]!.at);
      const pose=hit.tracks[0]!.poses[0]!;
      expect(pose.first).toBe(impact.tick);
      const root=travelPose(shot.actors[0]!,impact.at)[0]!;
      expect(Math.abs(pose.frames[0]![0]!-root)).toBeLessThan(22);
      expect(hit.sounds.some(s=>s.kind==="step" && s.at>impact.at)).toBe(false);
      const flinch=scene(975,"flinch");
      expect(flinch.shots[0]!.impacts.some(h=>h.actor==="pip")).toBe(true);
      expect(flinch.tracks[0]!.poses).toEqual([]);
    }
  });

  it("lets the runner knock down only floor extras and scrubs the crowd backwards",()=>{
    const board={...shortcut,scenes:[shortcut.scenes[4]]};
    const {plan}=fixture(board);
    const shot=plan.shots[0]!;
    const impacts=shot.impacts.filter(h=>h.actor);
    expect(impacts.map(h=>h.actor)).toEqual(["pip","@0","@1","@2"]);
    expect(impacts[3]!.at).toBeGreaterThan(impacts[1]!.at+.25);
    expect(shot.extras).toHaveLength(3);
    expect(shot.crowd.count).toBe(22);
    for(const pose of shot.standalone[0]!.poses){
      expect(pose.frames.every(f=>f.every(Number.isFinite) && f[1]!<=880)).toBe(true);
    }
    const runtime=readFileSync("src/engines/hyperframes/world/ragdoll.js","utf8");
    const seek=runInNewContext(runtime+"\n;time=>{t=time;return sampleBody(shot,'@2')}",{
      shot,data:plan,mix:(a:number,b:number,p:number)=>a+(b-a)*p,
    }) as (time:number)=>{pose:number[]}|undefined;
    const end=seek(3.9);
    expect(end).toBeDefined();
    expect(seek(impacts[3]!.at-.05)).toBeUndefined();
    expect(seek(3.9)).toEqual(end);
    expect(fixture({...board,reduceMotion:true}).plan.shots[0]!.standalone).toEqual([]);
    for(const ragdolls of [[250,660,1200],[120,140],[10],[1880]]){
      expect(worldBeat.safeParse({crowd:{count:2,ragdolls}}).success).toBe(false);
    }
  });

  it("still cues a tumble for the actor who released the ball",()=>{
    const {episode}=compileSeries(shortcut);
    episode.scenes=episode.scenes.slice(2,3);
    episode.scenes[0]!.world!.actors![0]!.react="fall";
    const {shots}=worldPlan(episode,draftTimeline(episode));
    const track=shots[0]!.standalone[0]!;
    expect(track.at).toBe(shots[0]!.impacts[0]!.at);
    expect(track.poses[0]!.actor).toBe("pip");
  });

  it("accepts a full floor row and hits only the bystanders reached by a ball",()=>{
    const {episode}=compileSeries(shortcut);
    episode.scenes=episode.scenes.slice(0,1);
    const marks=Array.from({length:9},(_,i)=>120+i*210);
    const world:NonNullable<typeof episode.scenes[number]["world"]>={
      actors:[{actor:"pip",x:200}],
      crowd:{count:36,action:"run",direction:"both",ragdolls:marks},
    };
    episode.scenes[0]!.world=world;
    expect(worldBeat.safeParse(world).success).toBe(true);
    const full=worldPlan(episode,draftTimeline(episode)).shots[0]!;
    expect(full.extras).toHaveLength(9);
    expect(full.standalone[0]!.poses).toHaveLength(8);
    world.crowd={count:12,action:"watch",ragdolls:[230,1090,1380]};
    world.physics={preset:"custom",at:0,bodies:[
      {id:"ball",shape:"ball",x:500,y:780,vx:780,density:2},
    ]};
    const scene=worldPlan(episode,draftTimeline(episode)).shots[0]!;
    expect(scene.impacts.filter(h=>h.actor).map(h=>h.actor)).toEqual(["@1","@2"]);
  });

  it("gives a carried prop direct contact only after the new actor enters",()=>{
    const {episode}=compileSeries(shortcut);
    episode.scenes=episode.scenes.slice(0,2);
    episode.scenes[0]!.world={physics:{preset:"custom",at:2.9,
      bodies:[{id:"ball",shape:"ball",x:300,y:830,vx:800}]}};
    episode.scenes[1]!.world={actors:[{actor:"pip",x:1350,to:640,action:"run",react:"fall"}]};
    const {shots,tracks}=worldPlan(episode,draftTimeline(episode));
    expect(shots[0]!.impacts.some(h=>h.actor)).toBe(false);
    const hit=shots[1]!.impacts.find(h=>h.actor==="pip")!;
    expect(hit.at).toBeGreaterThan(shots[1]!.start);
    expect(tracks[0]!.poses[0]!.first).toBe(hit.tick);
  });

  it("rejects missing or unreachable strike targets and reserves landing space",()=>{
    const {episode}=fixture(shortcut);
    const scene=episode.scenes[2]!;
    const kicker=scene.world!.actors![0]!;
    scene.world!.actors![1]!.x=1880;
    const plan=worldPlan(episode,draftTimeline(episode));
    expect(plan.shots[2]!.actors[1]!.x+440*plan.shots[2]!.actors[1]!.scale).toBeLessThan(1920);
    kicker.contact="missing";
    expect(episodeSchema.safeParse(episode).success).toBe(false);
    kicker.contact="ball";
    scene.world!.physics={preset:"custom",bodies:[{shape:"ball",id:"ball",x:400,y:60}]};
    expect(episodeSchema.safeParse(episode).success).toBe(false);
  });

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
    episode.scenes[0]!.hold=3; // Cut between release at 2.9s and the first hit at 3.18s.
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
