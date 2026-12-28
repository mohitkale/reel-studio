// Pose in actor pixels, before mirroring. Each step has a stationary support
// shoe. The other shoe travels from the previous mark to the next one.
function smooth(u) {
  u=clamp(u);
  return u*u*(3-2*u);
}
function stridePose(p,steps,length,running) {
  const ramp=.12;
  const progress=p<ramp ? .5*p*p/ramp/(1-ramp) :
    p>1-ramp ? 1-.5*(1-p)**2/ramp/(1-ramp) : (p-ramp/2)/(1-ramp);
  const phase=progress*steps;
  const step=Math.min(steps-1,Math.floor(phase)), u=phase-step;
  const travel=length || steps*(running?158:108);
  const gap=travel/steps, distance=travel*progress;
  const mark=i=>i===0?61* Math.sign(travel):i===steps-1?travel-61*Math.sign(travel):(i+.5)*gap;
  const plant=mark(step);
  const start=step===0?-61*Math.sign(travel):mark(step-1);
  const end=step===steps-1?travel+61*Math.sign(travel):mark(step+1);
  const swing=mix(start,end,smooth(u));
  const lift=Math.sin(Math.PI*u)**2;
  const weight=smooth(Math.min(phase,steps-phase)*1.6);
  const feet=[-1,1].map(s=>{
    const free=s===(step%2===0?-1:1);
    const reach=(free?swing:plant)-distance;
    return {
      x:reach, rise:free?lift*(running?79:47):0,
      roll:free?lift*(running?46:28)*(1.2-1.6*u):0,
      hip:s*mix(32,9,weight),
    };
  });
  return {progress,feet,weight,swing:Math.cos(phase*Math.PI)*weight,
    flight:running?weight*19*Math.max(0,Math.cos(u*Math.PI*2)):0};
}
// In a three-quarter view, relaxed joints bend mostly in depth. Project
// only the visible part of the bend instead of forcing a sideways squat.
function chainJoint(x,y,u,v,r,bend) {
  const dx=u-x,dy=v-y,d=Math.max(1,Math.hypot(dx,dy));
  const offset=bend*Math.sqrt(Math.max(0,r*r-d*d/4))/d;
  return [(x+u)/2+dy*offset,(y+v)/2-dx*offset];
}
function footPose(pose,s) {
  const {stride,jump,duck,kick,fall,h,contact}=pose;
  const f=stride?.feet[s===1?1:0];
  const kickFoot=s===1?kick:0;
  const x=(f?.x ?? s*61)+s*duck*16;
  const y=h-32-(f?.rise??0)-jump*(s>0?96:52);
  return {
    hip:f?.hip ?? s*32,
    x:mix(x,contact?.x ?? 211,kickFoot),
    y:mix(y+fall*(72+s*16),contact?.y ?? 35,kickFoot),
    roll:(f?.roll??0)+jump*(s>0?-14:26)-kickFoot*(contact?0:20)-fall*18,
    bend:.23+.77*Math.max(stride?.weight??0,jump,duck,fall,kickFoot),
  };
}
