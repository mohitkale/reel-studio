import Matter from "matter-js";
import { fingerMotion } from "./finger-motion";
import { ground } from "./world-physics";
import { pull, rotateToward } from "./world-motors";

export type Grip = {
  articulated?:boolean;
  from:number; until:number; at:number; pass:number; releaseAt?:number;
  item:"ball"|"cup"|"parcel"|"book"; radius:number; mass?:number;
  pickup:"grab"|"catch"|"carry";
  arms: {
    scale:number; face:number;
    goal:(time:number)=>{pose:number[]; shoulder:number[]};
  }[];
};

const rad=Math.PI/180;
const {Body,Bodies,Composite,Constraint}=Matter;

// Constraints join the shoulder to two dynamic arm segments. A contact
// sensor at the palm closes a physical joint only on an actual overlap.
export function physicalGrip(engine:Matter.Engine,plan:Grip,rate:number){
  const {from,until,at,pass,releaseAt,item,radius,arms}=plan;
  const first=Math.round(from*rate), last=Math.ceil(until*rate);
  const touch=Math.round(at*rate), transfer=Math.round(pass*rate);
  const drop=releaseAt===undefined?Infinity:Math.round(releaseAt*rate);
  const giver=arms[0]!;
  const target=giver.goal(at).pose;
  const x=target[19]!+giver.face*(radius+19*giver.scale), y=target[20]!;
  const flight=plan.pickup==="catch"?Math.max(1,Math.min(touch-first,Math.round(rate*.98))):0;
  const launch=touch-flight;
  const startX=flight?(giver.face>0?2050:-130):x;
  const startY=flight?0:y;
  const options={frictionAir:0,friction:.44,restitution:item==="ball"?.68:.12,
    collisionFilter:{category:8,mask:0xffffffff}};
  const prop=item==="ball"?Bodies.circle(startX,startY,radius,options):
    Bodies.rectangle(startX,startY,2*radius,2*({cup:54,parcel:51,book:62})[item],options);
  Body.setMass(prop,plan.mass??({ball:.85,cup:.6,book:1.25,parcel:1.8})[item]);
  if(flight){
    // Solve the discrete ballistic launch once. The body can miss, bounce
    // or hit an obstacle on the way. No frame is snapped to the target.
    const gravity=engine.gravity.y*engine.gravity.scale*(1000/60)**2;
    Body.setVelocity(prop,{x:(x-startX)/flight,y:(y-startY)/flight-gravity*(flight+1)/2});
    if(item==="ball") Body.setAngularVelocity(prop,giver.face*.078);
  }
  const hands=arms.map(arm=>{
    const {pose,shoulder}=arm.goal(from);
    const k=arm.scale;
    const elbow=Bodies.circle(pose[17]!,pose[18]!,18*k,{isSensor:true,collisionFilter:{mask:0}});
    const palm=Bodies.circle(pose[19]!,pose[20]!,24*k,{isSensor:true,collisionFilter:{category:4,mask:8}});
    Body.setMass(elbow,1.75*k*k);
    Body.setMass(palm,k*k);
    Body.setAngle(palm,pose[21]!*rad);
    const upper=Constraint.create({pointA:{x:shoulder[0]!,y:shoulder[1]!},bodyB:elbow,length:82*k,stiffness:.32,damping:.18});
    const lower=Constraint.create({bodyA:elbow,bodyB:palm,length:82*k,stiffness:.32,damping:.18});
    return {arm,elbow,palm,upper,lower,joint:undefined as Matter.Constraint|undefined,digits:fingerMotion()};
  });
  const parts=hands.flatMap(h=>[h.elbow,h.palm,h.lower,h.upper]);
  const frames:number[][]=[];
  const events:{tick:number;kind:"pickup"|"pass"|"release"|"miss"}[]=[];
  const track={first,frames,events,digits:[] as number[][]};
  let spin=0;
  let missed=false;
  let sharedUntil=Infinity;
  function open(i:number){
    const hand=hands[i]!;
    if(hand.joint) Composite.remove(engine.world,hand.joint);
    hand.joint=undefined;
  }
  function close(i:number,tick:number){
    const h=hands[i]!;
    if(!Matter.Query.collides(h.palm,[prop]).length) return;
    const offset=-h.arm.face*(radius+19*h.arm.scale);
    h.joint=Constraint.create({bodyA:h.palm,bodyB:prop,pointB:{x:offset,y:0},
      length:0,stiffness:.89,damping:.32});
    Composite.add(engine.world,h.joint);
    // Start the shared hold at actual contact, even after a late reach.
    if(i===1) sharedUntil=tick+Math.ceil(.1*rate);
    spin=item==="ball"?prop.angle:0;
    events.push({tick,kind:i?"pass":"pickup"});
  }
  function before(tick:number){
    if(tick===first) Composite.add(engine.world,parts);
    if(tick===(flight?launch+1:first)) Composite.add(engine.world,prop);
    if(tick===last+1){
      for(const i of hands.keys()) open(i);
      for(const part of [...parts,prop]) Composite.remove(engine.world,part);
    }
    if(tick<=first || tick>last)return;
    if(tick===drop){
      if(hands.some(h=>h.joint)) events.push({tick,kind:"release"});
      for(const i of hands.keys()) open(i);
    }
    if(tick===sharedUntil)open(0);
    for(const {arm,palm,elbow,upper} of hands){
      const {pose,shoulder}=arm.goal(tick/rate);
      upper.pointA.x=shoulder[0]!;
      upper.pointA.y=shoulder[1]!;
      pull(elbow,pose[17]!,pose[18]!,.29,8*arm.scale);
      pull(palm,pose[19]!,pose[20]!,.37,12*arm.scale);
      rotateToward(palm,pose[21]!*rad,.31,.22);
    }
    if(hands.some(h=>h.joint))rotateToward(prop,spin,.18,.12);
  }
  function after(tick:number){
    if(tick<first || tick>last)return;
    if(tick>=touch && tick<drop && !missed && !events.length){
      close(0,tick);
      if(!events.length && tick-touch>rate*.14){
        missed=true;
        events.push({tick,kind:"miss"});
      }
    }
    if(hands[1] && tick>=transfer && tick<drop && hands[0]!.joint && !hands[1].joint)close(1,tick);
    const mask=(hands[0]!.joint?1:0)+(hands[1]?.joint?2:0);
    if(plan.articulated) track.digits.push(hands.flatMap(h=>h.digits(prop,h.joint,h.arm.face,prop.mass/(mask===3?2:1))));
    const frame=[prop.position.x,prop.position.y,prop.angle/rad,mask];
    for(const {elbow,palm} of hands)
      frame.push(elbow.position.x,elbow.position.y,palm.position.x,palm.position.y,palm.angle/rad);
    frames.push(frame.map(n=>Math.round(n*100)/100));
  }
  return {before,after,track,first,last};
}
