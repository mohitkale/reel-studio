import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import foam from "../../examples/series/storyboards/extra-foam.json";
import delivery from "../../examples/series/storyboards/special-delivery.json";
import box from "../../examples/series/storyboards/they-need-the-box.json";
import { voiceEpisode } from "./voice";
import { cafePage } from "@/engines/hyperframes/double-coffee/page";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { cel, storyShot, type StoryShot } from "./storytime";
import { checkActors, worldTiming, type WorldBeat } from "./world";

const script=["double-coffee/shared", "world/movement", "world/sets", "world/rig", "world/hands", "world/ragdoll", "world/handling",
  "storytime/motion", "storytime/rooms", "storytime/portrait", "storytime/props", "storytime/actor", "storytime/body", "storytime/ensemble", "storytime/stage"]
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
  it("keeps recorded pauses, mouth timing and outro identical in a draft and a voiced cut",async()=>{
    const pcm=Buffer.alloc(48000);
    pcm.writeInt16LE(16384,12000);
    const take={pcm:pcm.toString("base64"),start:.25,end:.75,mouth:"maae   ummmm"};
    const first=box.scenes[0]!;
    const board={...box,scenes:[{...first,durationHint:undefined,staging:{speaker:"mae",world:{
      storytime:{set:"kitchen",framing:"medium",prop:"none",keys:[{at:0,face:"flat",pose:"rest"}],outro:2,take},
    }}}]};
    const {episode}=compileSeries(board);
    const {timeline,voice}=await voiceEpisode(episode,async()=>{throw Error("Unexpected speech request");});
    expect(timeline).toEqual(draftTimeline(episode));
    expect(voice[6000]).toBe(.5);
    expect(timeline.total).toBe(3);
    expect(timeline.scenes[0]!.lines[0]).toMatchObject({start:.25,end:.75,vis:take.mouth});
    const html=cafePage(episode,timeline,"9:16");
    expect(html).not.toContain(take.pcm);
    expect(html).toContain("drawCredit(shot)");
    expect(html).toContain("phoneCounter");
    expect(()=>compileSeries({...board,pack:{...box.pack,world:{environment:"cafe"}}})).toThrow(/credit/);
    const drawing=episode.scenes[0]!.world!.storytime!;
    for(const invalid of [{pcm:"file:///record.wav"},{end:2},{mouth:"mmm"},{start:.8}]){
      expect(storyShot.safeParse({...drawing,take:{...take,...invalid}}).success).toBe(false);
    }
  });

  it("directs a shipping box, open hand and kitten from the portable starter",()=>{
    const {episode}=compileSeries(box);
    const plan=worldPlan(episode,draftTimeline(episode));
    const last=plan.shots.at(-1)!;
    expect(plan.sounds.find(s=>s.kind==="meow")?.at).toBeCloseTo(last.start+2.78);
    const scene=plan.shots[0]!.storytime!;
    const free=sample(scene,1.5,false,actor).art;
    expect(free).not.toEqual(sample({...scene,present:undefined},1.5,false,actor).art);
    expect(sample(last.storytime!,1.4,false,actor).art).toContain("#d79256");
    expect(storyShot.safeParse({...scene,boxStyle:"shipping"}).success).toBe(false);
    expect(storyShot.safeParse({...scene,present:{at:2,until:1}}).success).toBe(false);
    expect(storyShot.safeParse({...scene,pushIn:last.storytime!.pushIn}).success).toBe(false);
    const tag=runInNewContext(script+';storyBed({price:"<g>&"},true,false)');
    expect(tag).toContain("&lt;g&gt;&amp;");
    expect(tag).not.toContain("<g>&");
  });

  it("closes the lips on a recorded pause and follows the angle of the head",()=>{
    const draw=runInNewContext(script+`
      const data={visRate:24};
      line={at:0,mouth:"a m"};
      ((time,view)=>{t=time;return storyMouth({key:{face:"flat",view}},true)})
    `) as (time:number,view:string)=>string;
    expect(draw(0,"front")).toContain("translate(0 138)");
    expect(draw(0,"profile")).toContain("translate(138 134)");
    expect(draw(0,"front")).toContain("#49213a");
    expect(draw(1/24,"front")).not.toContain("#49213a");
    expect(draw(1/48,"front")).not.toBe(draw(0,"front"));
  });

  it("plans the five cuts, local foley and reusable artwork in the same preview and export",()=>{
    const {episode}=compileSeries(foam);
    const timing=draftTimeline(episode);
    const plan=worldPlan(episode,timing);
    expect(plan.shots.map(s=>s.storytime?.framing)).toEqual(["medium","full","insert","close","full"]);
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
    episode.scenes[1]!.world=episode.scenes[2]!.world;
    const {shots}=worldPlan(episode,draftTimeline(episode));
    expect(shots[0]!.track).toBeGreaterThanOrEqual(0);
    expect(shots[1]!.track).toBe(-1);
    expect(shots[1]!.extras).toEqual([]);
    expect(shots[1]!.impacts).toEqual([]);
  });

  it("shares the walking contacts, parcel pass and clock impact with Storytime",()=>{
    for(const board of [foam,delivery]){
      const {episode}=compileSeries(board);
      const data=worldPlan(episode,draftTimeline(episode));
      const full=data.shots.filter(s=>s.storytime?.framing==="full");
      expect(full).toHaveLength(2);
      expect(full.every(s=>s.actors.length===2)).toBe(true);
      const runtime=readFileSync("src/engines/hyperframes/world/runtime.js","utf8");
      const draw=runInNewContext(script+"\n"+runtime+`
        const nodes=new Map();
        const document={getElementById(id){
          if(!nodes.has(id)) nodes.set(id,{setAttribute(){}});
          return nodes.get(id);
        }};
        ((shot,sec)=>{
          t=shot.start+sec;
          return storyEnsemble(shot,sec)+el("handled").innerHTML+el("apparatus").innerHTML;
        })
      `,{data}) as (scene:typeof full[number], sec:number)=>string;
      for(const scene of full){
        const frame=draw(scene,.69);
        for(const member of data.cast) expect(frame).toContain(member.color);
        expect(draw(scene,2.49)).not.toMatch(/NaN|undefined|Infinity/);
        expect(draw(scene,.69)).toBe(frame);
      }
      if(board===foam){
        expect(full[0]!.impacts.some(h=>h.actor==="kai")).toBe(true);
        expect(data.tracks[full[0]!.track]!.poses.some(p=>p.actor==="kai")).toBe(true);
      }else{
        expect(full[0]!.grip?.events.map(e=>e.kind)).toEqual(["pickup","pass"]);
        expect(full[1]!.impacts.some(h=>h.actor==="kai")).toBe(true);
        expect(full[1]!.focus).toBe("kai");
        expect(full[1]!.actor).toBe("mae");
      }
    }
  });

  it("releases the drawn mug and box onto solid surfaces on the same clock as the cast",()=>{
    for(const [board,release,rest] of [[foam,13.65,626],[delivery,12.86,575]] as const){
      const {episode}=compileSeries(board);
      const timing=draftTimeline(episode);
      const {shots}=worldPlan(episode,timing);
      const last=shots.at(-1)!;
      const g=last.grip!;
      const event=g.events.find(e=>e.kind==="release")!;
      const i=event.tick-g.first;
      expect(Math.abs(g.at+event.tick/g.rate-release)).toBeLessThan(.5/g.rate);
      expect(g.frames[i-1]![3]).toBe(3);
      expect(g.frames[i-1]).toHaveLength(14);
      expect(g.frames.slice(i).every(frame=>frame[3]===0)).toBe(true);
      expect(g.frames[i]![1]).toBeLessThan(rest-15);
      expect(last.impacts.some(h=>!h.actor && h.at>release && h.at<release+.4)).toBe(true);
      for(const frame of g.frames.slice(-10)) expect(Math.abs(frame[1]!-rest)).toBeLessThan(2);
      expect(worldPlan(episode,timing).shots.at(-1)!.grip).toEqual(g);
      episode.world!.reduced=true;
      expect(worldPlan(episode,timing).shots.at(-1)!.grip).toBeUndefined();
    }
  });

  it("loads both finger joints and lets the guest hop clear of the prop and land independently",()=>{
    for(const board of [foam,delivery]){
      const {episode}=compileSeries(board);
      const timing=draftTimeline(episode);
      const last=worldPlan(episode,timing).shots.at(-1)!;
      const grip=last.grip!, guest=last.guest!;
      const release=grip.events.find(e=>e.kind==="release")!.tick-grip.first;
      expect(grip.digits[0]).toHaveLength(20);
      expect(new Set(grip.digits[release+2]).size).toBeGreaterThan(4);
      expect(grip.digits[release+2]![1]).toBeGreaterThan(grip.digits[release+2]![0]!);
      expect(Math.max(...grip.digits.at(-1)!)).toBeLessThan(.01);
      const launch=guest.frames.findIndex(f=>f[3]===1);
      expect(launch).toBeGreaterThan(release);
      expect(guest.frames[launch]![5]).toBeLessThan(0);
      expect(guest.frames.at(-1)![6]).toBe(1);
      const [x,y]=guest.frames.at(-1)!;
      expect(Math.abs(x!-grip.frames.at(-1)![0]!)).toBeGreaterThan(120);
      expect(Math.abs(y!+120*guest.scale-(board===foam?680:880))).toBeLessThan(2);
      expect(worldPlan(episode,timing).shots.at(-1)!.guest).toEqual(guest);
      episode.world!.reduced=true;
      expect(worldPlan(episode,timing).shots.at(-1)!.guest).toBeUndefined();
    }
  });

  it("accepts a new six-person cast, a custom carrier and a free guest on the floor",()=>{
    const cast=["ivy","sun","pip","ren","val","tess"].map(id=>({id,name:id,voiceId:"af_heart"}));
    const characters=cast.map(({id},i)=>({actor:id,design:"inventor",
      sheet:{hair:i%2?"bob":"bun",outfit:"sweater",build:i===4?"slim":"regular"}}));
    const keys=[{at:0,pose:"show",face:"joy"}];
    const scenes=[{prop:"box",hands:"right",keys:[{...keys[0],squeeze:.95,reveal:"up"}]},
      {prop:"none",keys,guest:{x:400,keys:[{at:.3,action:"hop",vx:260,vy:-280}]}}].map(shot=>({
      ...foam.scenes[0],staging:{speaker:"ren",world:{focus:"val",
        storytime:{set:"study",framing:"full",animal:"kitten",...shot}}},
    }));
    const {episode}=compileSeries({...foam,scenes,pack:{...foam.pack,cast,world:{...foam.pack.world,characters}}});
    const plan=worldPlan(episode,draftTimeline(episode));
    expect(plan.shots[0]!.actors.map(a=>a.actor)).toEqual(cast.map(c=>c.id));
    expect(plan.shots[0]!.focus).toBe("val");
    expect(plan.shots[0]!.grip!.digits[0]).toHaveLength(10);
    const floor=plan.shots[1]!;
    expect(floor.grip).toBeUndefined();
    expect(floor.guest!.frames[0]![0]).toBe(400);
    expect(floor.guest!.frames.at(-1)![0]).toBeGreaterThan(445);
    expect(floor.guest!.frames.at(-1)![6]).toBe(1);
  });

  it("bakes independent head, feet, arm and tail contacts for a mixed animal cast",()=>{
    for(const board of [foam,delivery]){
      const {episode}=compileSeries(board);
      const timing=draftTimeline(episode);
      const last=worldPlan(episode,timing).shots.at(-1)!;
      expect(last.animals.map(a=>a.id)).toEqual(last.storytime!.animals!.map(a=>a.id));
      expect(last.animals).toHaveLength(2);
      for(const a of [last.guest!,...last.animals]){
        expect(a.frames.every(f=>f.length>=22 && f.every(Number.isFinite))).toBe(true);
        expect(a.frames.some(f=>Math.abs(f[15]!-f[9]!)>5)).toBe(true);
        expect(a.frames.some(f=>Math.abs(f[18]!-f[21]!)>25)).toBe(true);
      }
      expect(last.animals[0]!.frames[0]).toHaveLength(25);
      expect(last.animals[1]!.frames[0]).toHaveLength(22);
      expect(worldPlan(episode,timing).shots.at(-1)!.animals).toEqual(last.animals);
    }
  });

  it("keeps six independent animals on one stage and checks marks, keys and framing",()=>{
    const animals=["kitten","chick","fox","rabbit","panda","puppy"].map((species,i)=>({species,id:"pet-"+i,x:150+285*i}));
    const stage={set:"study",framing:"full",prop:"none",keys:[{at:0,pose:"rest",face:"joy"}],animals};
    expect(storyShot.safeParse(stage).success).toBe(true);
    for(const invalid of [{framing:"medium"},{animal:"fox",prop:"box"},
      {animals:[animals[0],{...animals[1],x:156}]},{animals:[animals[0],{...animals[1],id:"pet-0"}]},
      {animals:[{...animals[0],keys:[{at:.6,action:"wave",vx:10}]}]}])
      expect(storyShot.safeParse({...stage,...invalid}).success).toBe(false);
  });

  it("responds to pressure and rejects impossible guest cues",()=>{
    const {episode}=compileSeries(foam);
    const timing=draftTimeline(episode);
    const first=episode.scenes[0]!.world!.storytime!;
    const digits=()=>worldPlan(episode,timing).shots[0]!.grip!.digits[0]![1]!;
    first.keys[0]!.squeeze=.1;
    const gentle=digits();
    first.keys[0]!.squeeze=1;
    expect(digits()).toBeGreaterThan(gentle);
    for(const guest of [{x:240},{mass:-1},{keys:[{at:1,action:"wave",vx:9}]},
      {keys:[{at:2,action:"hop"},{at:1,action:"wave"}]}])
      expect(storyShot.safeParse({...first,guest}).success).toBe(false);
    expect(storyShot.safeParse({...first,keys:[{...first.keys[0],squeeze:1.1}]}).success).toBe(false);
  });

  it("lets weight change a one-handed carry and limits dynamics to physical artwork",()=>{
    const {episode}=compileSeries(foam);
    const timing=draftTimeline(episode);
    const carry=episode.scenes[1]!.world!.storytime!;
    const frames=()=>worldPlan(episode,timing).shots[1]!.grip!.frames;
    const light=frames();
    expect(light[0]).toHaveLength(9);
    expect(light[0]![3]).toBe(1);
    carry.dynamics={mass:4};
    const heavy=frames();
    expect(heavy[0]).toEqual(light[0]);
    expect(heavy[30]!.slice(0,3)).not.toEqual(light[30]!.slice(0,3));
    for(const dynamics of [{mass:0},{bounce:1},{releaseAt:-1}])
      expect(storyShot.safeParse({...carry,dynamics}).success).toBe(false);
    expect(storyShot.safeParse({...carry,prop:"pot"}).success).toBe(false);
    expect(worldTiming({storytime:{...carry,dynamics:{releaseAt:5}}}).hold).toBeCloseTo(5.85);
  });

  it("lets go on a ragdoll fall even without a release key or a prop setup",()=>{
    const {episode}=compileSeries(foam);
    const scene=episode.scenes[1]!;
    scene.world={storytime:scene.world!.storytime,actors:[{actor:"mae",action:"fall",at:.6,x:780}]};
    const g=worldPlan(episode,draftTimeline(episode)).shots[1]!.grip!;
    expect(g.events.map(e=>e.kind)).toEqual(["pickup","release"]);
    const drop=g.events[1]!.tick-g.first;
    expect(Math.abs(drop/g.rate-.6)).toBeLessThan(.04);
    expect(g.frames[drop-1]![3]).toBe(1);
    expect(g.frames.at(-1)![3]).toBe(0);
    expect(g.frames.at(-1)![1]).toBeGreaterThan(g.frames[drop]![1]!);
  });

  it("rests each arm below its own shoulder after Mae kicks the clock, across builds",()=>{
    const {episode}=compileSeries(delivery);
    const data=worldPlan(episode,draftTimeline(episode));
    const runtime=readFileSync("src/engines/hyperframes/world/runtime.js","utf8");
    const arms=runInNewContext(script+"\n"+runtime+`
      const shot=data.shots.at(-1), mae=shot.actors.find(a=>a.actor==="mae");
      t=shot.end-.2;
      const f=storyFrame({storytime:{...shot.storytime,keys:mae.acting}},t-shot.start,false);
      storyBody(mae,shot,f);
      const points=[];
      storySleeve=(_, ...coords)=>{points.push(coords);return ""};
      for(const build of [.85,1,1.17]) for(const side of [-1,1]) storyFreeArm(f,{build},side);
      points
    `,{data}) as number[][];
    expect(arms).toHaveLength(6);
    for(const [sx,sy,ex,ey,wx,wy] of arms){
      expect(Math.abs(ex!-sx!)).toBeLessThan(60);
      expect(Math.abs(wx!-sx!)).toBeLessThan(50);
      expect(ey).toBeGreaterThan(sy!);
      expect(wy).toBeGreaterThan(ey!);
    }
  });

  it("keeps fingers in front for two hands and thumbs in front for a single hand on either side",()=>{
    for(const facing of ["left","right"] as const){
      for(const hands of ["both","left","right"] as const){
        const {art}=sample({...shot,facing,hands},0,false,actor);
        const front=hands==="both"?"fingers":"thumb";
        const back=hands==="both"?"thumbs":"fingers-behind";
        const cup=art.indexOf("#329b9d");
        expect(cup).toBeGreaterThan(0);
        expect(art.indexOf('data-grip="'+back+'"')).toBeGreaterThan(0);
        expect(art.indexOf('data-grip="'+back+'"')).toBeLessThan(cup);
        expect(art.indexOf('data-grip="'+front+'"')).toBeGreaterThan(cup);
      }
    }
  });

  it("checks supporting keys, prop ownership and visible cast before simulation",()=>{
    const s={...shot,framing:"full" as const};
    const keys=[{at:0,pose:"rest",face:"joy"},{at:5,pose:"show",face:"shock"}] as const;
    const actors=[{actor:"kai",acting:[...keys]},{actor:"mae"}];
    const board={storytime:s,actors};
    expect(worldTiming(board).hold).toBeCloseTo(5.1);
    const check=(beat:WorldBeat,speaker="mae")=>
      checkActors({environment:"cafe"},["kai","mae"],[beat],[speaker]);
    expect(check(board)).toEqual([]);
    expect(check(board,"kai")).toHaveLength(1);
    expect(check({...board,focus:"missing"})).toHaveLength(1);
    expect(check({...board,handling:{actor:"kai",item:"parcel",at:0,pickup:"carry"}})).toHaveLength(1);
    expect(storyShot.safeParse({...s,prop:"none",animal:"kitten"}).success).toBe(false);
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
    expect(worldTiming({storytime:{...shot,guest:undefined}}).hold).toBeCloseTo(shot.keys.at(-1)!.at+.1);
    expect(worldTiming({storytime:shot}).hold).toBeCloseTo(shot.guest!.keys!.at(-1)!.at+.25);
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
