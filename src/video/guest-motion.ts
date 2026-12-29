import Matter from "matter-js";
import { rotateToward } from "./world-motors";
import { ground } from "./world-physics";

export type GuestPlan = {
  kind:"kitten"|"chick"; from:number; until:number; scale:number;
  x?:number; mass?:number; bounce?:number;
  keys?:{at:number; action:string; vx?:number; vy?:number}[];
  reveal:(seconds:number)=>number;
};

const {Body,Bodies,Composite,Constraint,Vector}=Matter;
const rad=Math.PI/180;
const containerCategory=16;

// The guest has its own weight even when tucked inside a prop. A compliant
// perch transfers that weight to the carrier. Only the hop breaks the link.
export function guestMotion(engine:Matter.Engine,plan:GuestPlan,rate:number,container?:Matter.Body){
  const k=plan.scale;
  const first=Math.round(plan.from*rate), last=Math.ceil(plan.until*rate);
  const offset=(age:number)=>Vector.rotate({x:0,y:(85-213*plan.reveal(age))*k},container?.angle??0);
  const origin=container?Vector.add(container.position,offset(0)):{x:plan.x!,y:ground-120*k};
  const body=Bodies.rectangle(origin.x,origin.y,166*k,240*k,{
    chamfer:{radius:55*k},friction:.68,frictionAir:.003,restitution:plan.bounce??.13,
    collisionFilter:{mask:container?0:0xffffffff},
  });
  Body.setMass(body,plan.mass??(plan.kind==="chick"?.21:.37));
  if(container)container.collisionFilter.category=containerCategory;
  let perch=container?Constraint.create({bodyA:container,pointA:offset(0),bodyB:body,
    length:0,stiffness:.023,damping:.085}):undefined;
  const frames:number[][]=[];
  let contact=container?-Infinity:first;
  let flutter=-Infinity;
  let tick=first;
  function support(event:Matter.IEventCollision<Matter.Engine>){
    for(const pair of event.pairs){
      if(pair.bodyA.parent!==body && pair.bodyB.parent!==body) continue;
      if(pair.collision.supports.some(p=>p && p.y>body.position.y+65*k))contact=tick;
    }
  }
  Matter.Events.on(engine,"collisionStart",support);
  Matter.Events.on(engine,"collisionActive",support);
  const cues=(plan.keys??[]).map(key=>({...key,tick:Math.round((plan.from+key.at)*rate)}));
  function before(now:number){
    tick=now;
    if(tick===first) Composite.add(engine.world,perch?[body,perch]:[body]);
    if(tick===last+1){
      Composite.remove(engine.world,body);
      if(perch)Composite.remove(engine.world,perch);
    }
    if(tick<first || tick>last)return;
    if(perch) perch.pointA=offset(Math.max(0,tick/rate-plan.from));
    for(const key of cues){
      if(key.tick!==tick)continue;
      if(key.action==="flutter") flutter=tick;
      if(key.action!=="hop" || (!perch && tick-contact>3))continue;
      const launch={x:(key.vx??0)/60,y:(key.vy??-440)/60};
      if(perch && container){
        Composite.remove(engine.world,perch);
        perch=undefined;
        // Delay contact with the container itself until clear of the rim.
        body.collisionFilter.mask=~containerCategory;
        Body.setVelocity(body,Vector.add(container.velocity,launch));
        Body.setVelocity(container,Vector.sub(container.velocity,Vector.mult(launch,body.mass/container.mass)));
      }else Body.setVelocity(body,launch);
      contact=-Infinity;
    }
    if(!perch && container && body.collisionFilter.mask!==0xffffffff &&
       !Matter.Query.collides(body,[container]).length) body.collisionFilter.mask=0xffffffff;
    if(!perch && tick-flutter<rate*.46 && tick-contact>2)
      Body.applyForce(body,body.position,{x:0,y:-.62*body.mass*engine.gravity.y*engine.gravity.scale});
    // Balance on the feet, lean into travel, and absorb landing torque.
    rotateToward(body,perch?(container?.angle??0)*.37:Math.max(-.24,Math.min(.24,body.velocity.x*.023)),.13);
  }
  function after(now:number){
    if(now<first || now>last)return;
    frames.push([body.position.x,body.position.y,body.angle/rad,perch?0:1,
      body.velocity.x,body.velocity.y,now-contact<=2?1:0].map(n=>Math.round(n*100)/100));
  }
  return {before,after,first,last,track:{first,frames,scale:k}};
}
