import Matter from "matter-js";
import { ease, pull, rotateToward } from "./world-motors";
import { ground } from "./world-physics";

export type Fall = {
  actor: string;
  x: number;
  scale: number;
  facing: string;
  until: number;
  from?: number;
  // Optional kinematic pose in stage pixels, sampled on the solver clock.
  motion?: (seconds:number)=>number[];
  flinch?: boolean;
  recover?:number;
  stumble?:number;
  passing?: (seconds:number)=>boolean;
  // Absent for an impact-triggered fall. Times are relative to the simulation.
  at?: number;
};

const rad = Math.PI / 180;
const { Bodies, Body, Constraint, Vector } = Matter;
type Point = [number,number];

// Match the standing sockets in world/rig.js. All offsets are in the
// unmirrored drawing's pixels. Only the simulation uses stage coordinates.
export function ragdoll(mark: Fall, group: number) {
  const { scale, x } = mark;
  const face = mark.facing==="left" ? -1 : 1;
  const stage = ([u,v]:Point) => ({x:x+face*scale*u, y:ground+(v-224)*scale});
  const bodies: Matter.Body[] = [];
  const joints: Matter.Constraint[] = [];
  const limits: (()=>void)[] = [];
  const options = {collisionFilter:{group}, friction:.66, frictionAir:.016, restitution:.08};
  function part(body:Matter.Body, mass:number) {
    Body.setMass(body,mass*scale*scale);
    Body.setStatic(body,true);
    bodies.push(body);
    return body;
  }
  function box(center:Point, w:number, h:number, mass:number, angle=0) {
    const p=stage(center);
    return part(Bodies.rectangle(p.x,p.y,w*scale,h*scale,{
      ...options,angle,chamfer:{radius:Math.min(w,h)*scale*.29},
    }),mass);
  }
  function disc(center:Point,r:number,mass:number) {
    const p=stage(center);
    return part(Bodies.circle(p.x,p.y,r*scale,options),mass);
  }
  function bone(a:Point,b:Point,w:number,mass:number) {
    const dx=b[0]-a[0], dy=b[1]-a[1];
    return box([(a[0]+b[0])/2,(a[1]+b[1])/2],w,Math.hypot(dx,dy)+w*.54,mass,
      Math.atan2(-face*dx,dy));
  }
  function pin(a:Matter.Body,b:Matter.Body,anchor:Point,min:number,max:number) {
    const p=stage(anchor);
    const link=Constraint.create({
      bodyA:a, bodyB:b, pointA:Vector.sub(p,a.position), pointB:Vector.sub(p,b.position),
      length:0, stiffness:.88, damping:.16,
    });
    joints.push(link);
    // Share each angular correction by inverse inertia. Moving just the
    // child can drive a planted foot through the floor and launch the rig.
    limits.push(()=>{
      const angle=(b.angle-a.angle)*face;
      const error=face*(angle-Math.min(max*rad,Math.max(min*rad,angle)));
      if (!error) return;
      const weight=a.inverseInertia/(a.inverseInertia+b.inverseInertia);
      Body.rotate(a,error*weight);
      Body.rotate(b,-error*(1-weight));
      const relative=b.angularVelocity-a.angularVelocity;
      if (relative*error>0) {
        Body.setAngularVelocity(a,a.angularVelocity+relative*weight);
        Body.setAngularVelocity(b,b.angularVelocity-relative*(1-weight));
      }
    });
    return ()=>Vector.add(a.position,link.pointA);
  }

  const pelvis=box([0,0],113,58,6);
  const chest=box([0,-91],140,116,10);
  // Include the hair above the face, keeping the chin at its resting height.
  const head=disc([4,-282],151,7);
  pin(pelvis,chest,[0,0],-68,50);
  pin(chest,head,[0,-154],-25,24);
  const limbs=[-1,1].map(s=>{
    const shoulder:Point=[76*s,-105], elbow:Point=[106*s,-33], wrist:Point=[110*s,44];
    const hip:Point=[32*s,0], knee:Point=[46*s+3,96], ankle:Point=[61*s,192];
    const arm=bone(shoulder,elbow,44,2.2), forearm=bone(elbow,wrist,39,1.65);
    const hand=disc([110*s,54],22,1);
    const thigh=bone(hip,knee,56,4), shin=bone(knee,ankle,52,2.9);
    const shoe=box([61*s+15,201],90,45,1.6);
    pin(chest,arm,shoulder,-138,94);
    const sleeve=joints[joints.length-1]!;
    const elbowAt=pin(arm,forearm,elbow,-135,26);
    const wristAt=pin(forearm,hand,wrist,-44,44);
    pin(pelvis,thigh,hip,-115,35);
    const socket=joints[joints.length-1]!;
    const kneeAt=pin(thigh,shin,knee,-9,135);
    const ankleAt=pin(shin,shoe,ankle,-38,45);
    return {s,arm,forearm,hand,thigh,shin,shoe,sleeve,socket,elbowAt,wristAt,kneeAt,ankleAt};
  });

  const frames:number[][]=[];
  const track={actor:mark.actor,first:-1,frames,rise:undefined as number|undefined,steady:undefined as number|undefined};
  let span=32, shoulder=76;
  // Follow both ends of every moving limb up to the actual contact. Static
  // bodies need explicit velocities for relative impact speed and direction.
  function place(seconds:number) {
    if(!mark.motion || track.first>=0) return;
    const f=mark.motion(seconds);
    const point=(i:number)=>({x:f[i]!,y:f[i+1]!});
    const offset=(p:Matter.Vector,u:number,v:number,angle=0)=>
      Vector.add(p,Vector.rotate({x:face*scale*u,y:scale*v},angle));
    function move(b:Matter.Body,p:Matter.Vector,angle:number){
      const v=Vector.sub(p,b.position);
      const spin=angle-b.angle;
      Body.setPosition(b,p);
      Body.setAngle(b,angle);
      Body.setVelocity(b,seconds?v:{x:0,y:0});
      Body.setAngularVelocity(b,seconds?spin:0);
    }
    function segment(b:Matter.Body,a:Matter.Vector,z:Matter.Vector){
      move(b,Vector.mult(Vector.add(a,z),.5),Math.atan2(a.x-z.x,z.y-a.y));
    }
    const root=point(0), torso=f[3]!*rad, tilt=f[6]!*rad;
    span=f[27]!;
    shoulder=f[28]!;
    move(pelvis,root,0);
    move(chest,offset(root,0,-91,torso),torso);
    move(head,offset(point(4),0,-19,tilt),tilt);
    for(const l of limbs){
      const i=l.s===-1?7:17, wrist=f[i+4]!*rad, roll=f[i+9]!*rad;
      const elbow=point(i), palm=point(i+2), knee=point(i+5), ankle=point(i+7);
      l.sleeve.pointA.x=face*scale*shoulder*l.s;
      segment(l.arm,offset(root,shoulder*l.s,-105,torso),elbow);
      segment(l.forearm,elbow,palm);
      move(l.hand,offset(palm,0,10,wrist),wrist);
      l.socket.pointA.x=face*scale*span*l.s;
      segment(l.thigh,offset(root,span*l.s,0),knee);
      segment(l.shin,knee,ankle);
      move(l.shoe,offset(ankle,15,9,roll),roll);
    }
  }
  place(mark.from ?? 0);
  let stance:number|undefined;
  let direction=face;
  let plant:number|undefined;
  function release(tick:number, velocity:number) {
    direction=Math.sign(velocity)||face;
    if(mark.stumble){
      track.rise=tick;
      velocity*=.42;
    }
    track.first=tick;
    // Break balance in the direction of the incoming blow. Feet start
    // planted. The solver transfers the contact impulse to the struck limb.
    const momentum=Math.max(-12,Math.min(12,pelvis.velocity.x));
    for(const body of bodies){
      Body.setStatic(body,false);
      const height=(ground-body.position.y)/scale;
      const carry=mark.motion ? momentum*.55+Math.max(-6,Math.min(6,body.velocity.x))*.3 : 0;
      const y=mark.motion ? Math.max(-4,Math.min(4,body.velocity.y))*.55 : 0;
      Body.setVelocity(body,{x:carry+velocity*Math.min(1.7,(height/370)**2),y});
    }
    const spin=velocity/scale;
    Body.setAngularVelocity(chest,spin/90);
    Body.setAngularVelocity(head,spin*Math.abs(spin)/610);
    if(mark.stumble) return;
    for(const {s,arm,forearm,hand} of limbs){
      for(const b of [arm,forearm,hand]) {
        Body.setVelocity(b,{x:momentum*.55+velocity*.24+s*face*4.6*scale,y:-4.4*scale});
      }
      Body.setAngularVelocity(arm,-s*face*.067);
    }
  }
  // Active ragdoll. Motors work against gravity, contacts and joint limits.
  // Keep every body dynamic, including after the character finds balance.
  function drive(tick:number,rate:number,x:number){
    const age=(tick-track.rise!)/rate;
    const stumble=mark.stumble;
    stance ??= x;
    const u=stumble?Math.min(1,age/stumble):0;
    const dip=Math.sin(Math.PI*ease(u/.69));
    const weight=ease(age/.29);
    // Wait for the support shoe to land before extending the knees.
    if(plant===undefined && age>.34 && limbs.some(l=>l.shoe.bounds.max.y>=ground-5*scale)) plant=tick;
    const stand=stumble?1:plant===undefined?0:ease((tick-plant)/rate/.76);
    const lean=stumble?direction*(23*dip-8*Math.sin(Math.PI*ease((u-.48)/.52))):
      face*(24*(1-stand)-5*Math.sin(Math.PI*ease((stand-.65)/.35)));
    const root=stance+(stumble?direction*scale*62*ease(u/.72):0);
    const h=90+136*stand-50*dip;
    const k=scale;
    const gain=stumble?.13:.015+.13*weight;
    const target=(b:Matter.Body,dx:number,dy:number,angle:number,strength=1)=>{
      pull(b,root+k*dx,ground+k*(dy-h),gain*strength,k*(1.9+2*weight));
      rotateToward(b,angle,gain);
    };
    const r=lean*rad;
    target(pelvis,0,0,0);
    target(chest,91*Math.sin(r),-91*Math.cos(r),r);
    target(head,4*face+243*Math.sin(r),-282*Math.cos(r),r*.54);
    // Widen both the physical anchors and the drawing as the actor turns
    // out of a stride. Matter stores pointA in the parent's rotated axes.
    const widenHip=(32-span)*.14, widenShoulder=(76-shoulder)*.14;
    span+=widenHip;
    shoulder+=widenShoulder;
    for(const l of limbs){
      const s=l.s*face;
      if(widenHip) Vector.add(l.socket.pointA,Vector.rotate({x:s*k*widenHip,y:0},pelvis.angle),l.socket.pointA);
      if(widenShoulder) Vector.add(l.sleeve.pointA,Vector.rotate({x:s*k*widenShoulder,y:0},chest.angle),l.sleeve.pointA);
      const foot=s*(61+24*dip);
      const height=h-32-(s===direction?42*dip:0);
      const dx=foot-s*span;
      const len=Math.max(1,Math.hypot(dx,height));
      const bend=face*Math.sqrt(Math.max(0,97**2-len*len/4))/len;
      const kneeX=s*span+dx/2+height*bend, kneeY=height/2-dx*bend;
      target(l.thigh,(s*span+kneeX)/2,kneeY/2,Math.atan2(s*span-kneeX,kneeY));
      target(l.shin,(kneeX+foot)/2,(kneeY+height)/2,Math.atan2(kneeX-foot,height-kneeY));
      target(l.shoe,foot+face*15,height+10,0,1.75);
      const brace=1-ease(stand*2.5);
      const palmX=s*(110+80*dip)+face*34*brace;
      const palmY=54+(h-19-54)*brace-(168+35*l.s)*dip;
      const ax=s*shoulder*Math.cos(r)+105*Math.sin(r);
      const ay=s*shoulder*Math.sin(r)-105*Math.cos(r);
      const ex=(ax+palmX)/2+s*(9+18*brace);
      const ey=(ay+palmY)/2+34*dip;
      const upper=Math.atan2(ax-ex,ey-ay), lower=Math.atan2(ex-palmX,palmY-ey);
      target(l.arm,(ax+ex)/2,(ay+ey)/2,upper);
      target(l.forearm,(ex+palmX)/2,(ey+palmY)/2,lower);
      target(l.hand,palmX,palmY,lower,brace+1);
    }
    const upright=stand>.97 && (!stumble || u>.94) && Math.abs(chest.angle)<.16 &&
      pelvis.position.y<ground-209*k && Math.abs(pelvis.velocity.y)<1.8;
    if(upright) track.steady ??= tick;
  }

  // Flat pose samples keep the embedded preview small. See world/ragdoll.js.
  function record() {
    for(let pass=0;pass<3;pass++) for(const limit of limits) limit();
    const point=(v:Matter.Vector)=>[v.x,v.y];
    const angle=(b:Matter.Body)=>b.angle/rad;
    const faceCenter=Vector.add(head.position,Vector.rotate({x:0,y:19*scale},head.angle));
    const sample=[...point(pelvis.position),angle(pelvis),angle(chest),...point(faceCenter),angle(head)];
    for(const l of limbs) sample.push(...point(l.elbowAt()),...point(l.wristAt()),angle(l.hand),
      ...point(l.kneeAt()),...point(l.ankleAt()),angle(l.shoe));
    if(mark.motion) sample.push(span,shoulder);
    frames.push(sample.map(n=>Math.round(n*100)/100));
  }
  const landingParts=[chest,head,pelvis,...limbs.map(l=>l.hand)];
  return {mark, bodies, joints, track, place, release, record, drive, landingParts, pelvis};
}
