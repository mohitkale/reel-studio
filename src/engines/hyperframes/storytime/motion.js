// Pose coordinates are relative to the actor's resting head and the prop's
// center. Keep the prop separate so it can lag behind a startled head turn.
const drawings = {
  // head x, y, turn, torso lean, prop x, y, tilt, chin scale
  rest:    [  0,  6,  1,   0, 1145, 813,  0, 1],
  show:    [-30,-16, -8, -22, 1198, 688,  4, 1],
  sip:     [ 56, 29,  6,  32,  965, 629, -9, .98],
  listen:  [ 65,  1,-12,  29, 1166, 645, -6, 1.04],
  inspect: [138, 67, 19,  65, 1177, 753, -1, .98],
  flinch:  [-98,-31,-14, -62, 1243, 810, 10, 1.1],
  brace:   [-35, 68,  5, -20, 1114, 848, -4, .83],
  shrug:   [-16,  8,  8, -12, 1182, 769,  7, .95],
  place:   [ 72, 38,  9, 38, 1300, 865,  0, .98],
  hug:     [ 47, 41, 11,  22, 1045, 762, -6, 1],
};
const heightOf = key => ({hidden:0,ears:.32,peek:.62,up:1})[key.reveal??"hidden"];

// Sample keys directly for arbitrary seeks, including the lagging follow-through.
// Short transitions leave a readable hold. Anticipation goes against the action.
function sampleDrawing(keys,sec,quiet=false){
  // Also used by the server-side physics bake, without a browser timeline.
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,v)=>a+(b-a)*v;
  const i=Math.max(0,keys.findLastIndex(k=>k.at<=sec));
  const a=keys[i], b=keys[i+1]??a;
  const mode=b.motion??"ease";
  const span=Math.min(b.at-a.at,mode==="snap"?.14:mode==="anticipate"?.67:.46);
  const u=(!span || quiet || mode==="hold")?0:clamp(1-(b.at-sec)/span);
  const wind=mode==="anticipate";
  const w=wind?(u<.32?-.14*smooth(u/.32):mix(-.14,1,smooth((u-.32)/.68))):smooth(u);
  const age=sec-a.at;
  const kick=quiet?0:a.motion==="spring" || a.motion==="snap"?1:a.motion==="anticipate"?.65:0;
  const settle=kick*Math.sin(18*age)*Math.exp(-7.6*age)*(1-u);
  const pose=drawings[a.pose].map((v,j)=>{
    const distance=v-drawings[keys[Math.max(i-1,0)].pose][j];
    return mix(v,drawings[b.pose][j],w)+.23*distance*settle;
  });
  const squash=quiet?0:.15*settle+(wind?.075:mode==="snap"?.095:.022)*Math.sin(2*Math.PI*u);
  return {key:u>.65?b:a,pose,squash,age,index:i,settle,
    reveal:Math.max(0,mix(heightOf(a),heightOf(b),w)+.23*settle*(heightOf(a)-heightOf(keys[Math.max(i-1,0)])))};
}

function storyFrame(shot,sec,quiet){
  const s=shot.storytime;
  const rate=s.fps??12;
  const now=Math.floor((sec+1e-6)*rate)/rate;
  const frame=sampleDrawing(s.keys,now,quiet);
  const drag=quiet?frame:sampleDrawing(s.keys,Math.max(0,now-.09));
  const [dx,dy,rot,lean,px,py,tilt,sy]=frame.pose;
  const breathing=quiet?0:Math.sin(now*3.6)*4;
  const y=430+dy+breathing;
  const foam=s.keys.find(k=>k.effect==="splash" && k.at<=now);
  const accent=s.keys.findLast(k=>k.effect && k.at<=now);
  return {...frame,now,quiet,x:778+dx,y,rot,lean,px,py:py+breathing*.6,tilt,
    bounce:Math.max(-16,Math.min(16,(drag.pose[1]-dy)*.26+(drag.pose[2]-rot)*.8)),
    stretch:sy*(1+frame.squash),foam:s.messy||!!foam && (quiet||now-foam.at>.12),
    cel:s.keys[frame.index].cel,fx:!quiet&&accent?.effect,since:accent?now-accent.at:Infinity,
    blink:!quiet && (Math.abs((now+1.24)%3.67-2.3)<.066 || frame.age<.06&&frame.index>0&&frame.key.face==="flat")};
}

// Object-space hand sockets match the painted palms. Both the static
// reference sheet and the solver start from the same projection.
function storyReach(f,build,near,single){
  const angle=f.tilt*Math.PI/180;
  const end=near?-181:142;
  const wx=f.px+end*Math.cos(angle)-23*Math.sin(angle);
  const wy=f.py+end*Math.sin(angle)+23*Math.cos(angle);
  const sx=783+f.lean+(single||!near?1:-1)*177*build,sy=721+f.pose[1]*.41;
  const dx=wx-sx,dy=wy-sy;
  const len=Math.max(1,Math.hypot(dx,dy));
  const reach=near?280:263;
  const fold=Math.sqrt(Math.max(0,reach*reach-len*len*.25));
  const ex=single?sx+dx*.54+42:(sx+wx)/2-fold*dy/len;
  const ey=single?Math.max(sy,wy)+122:(sy+wy)/2+fold*dx/len;
  return {sx,sy,ex,ey,wx,wy};
}
function storyBuild(sheet){
  return ({regular:1,slim:.85,broad:1.17})[sheet?.build??"regular"];
}
function storyHold(f,single){
  return single?{...f,px:Math.max(f.px+70,1152+f.lean)}:f;
}
const portraitScale=.43;
// Convert a stage contact to the coordinate system of the illustrated
// artwork, including a one-handed pose on the opposite side of the torso.
function storySpace(s,root,scale,lean){
  const face=s.facing==="left"?-1:1;
  const direction=s.hands==="left"?1:s.hands==="right"?-1:face;
  const k=root?scale*portraitScale:portraitScale;
  const x=root?root[0]:960, y=root?root[1]:880-73*k;
  const tilt=root?root[3]:0;
  const r=tilt*Math.PI/180,c=Math.cos(r),sn=Math.sin(r);
  const offset=direction===face?0:2*face*lean;
  function world(u,v){
    const a=(offset+direction*(u-783))*k,b=(v-977)*k;
    return {x:x+a*c-b*sn,y:y+a*sn+b*c};
  }
  function local(u,v){
    const a=u-x,b=v-y;
    return {x:783+direction*((a*c+b*sn)/k-offset),y:977+(b*c-a*sn)/k};
  }
  return {world,local,direction,tilt,k};
}
if(typeof module!=="undefined")module.exports={sampleDrawing,storyReach,storyBuild,storyHold,storySpace,portraitScale};

// Sample the rigid object, elbows and palms together. This does not
// integrate during playback, so scrubbing back across a release is exact.
function sampleCarry(shot,f,s,root,scale){
  const g=shot.grip;
  if(!g || shot.handling || (s.prop!=="mug" && s.prop!=="box")) return;
  const frame=Math.min(g.frames.length-1,Math.max(0,(t-g.at)*g.rate-g.first));
  const i=Math.floor(frame), a=g.frames[i], b=g.frames[i+1]??a;
  const get=n=>mix(a[n],b[n],frame-i);
  const {local,tilt,direction}=storySpace(s,root,scale,f.lean);
  const point=local(get(0),get(1));
  f.px=point.x;
  f.py=point.y;
  f.tilt=direction*(get(2)-tilt);
  f.digits=sampleDigits(g,frame);
  if(f.guest && !f.guest.free){
    const animal=f.guest;
    const r=get(2)*Math.PI/180,c=Math.cos(r),sn=Math.sin(r);
    const dx=(animal.x-get(0))/animal.scale,dy=(animal.y-get(1))/animal.scale;
    animal.x=direction*(dx*c+dy*sn);
    animal.y=dy*c-dx*sn;
    animal.angle=direction*(animal.angle-get(2));
    animal.look*=direction;
  }
  f.arms=[];
  const release=g.events.find(e=>e.kind==="release");
  if(release && frame+g.first>=release.tick){
    f.released=(frame+g.first-release.tick)/g.rate;
  }
  for(let n=4;n<a.length;n+=5){
    const elbow=local(get(n),get(n+1)),palm=local(get(n+2),get(n+3));
    f.arms.push({ex:elbow.x,ey:elbow.y,wx:palm.x,wy:palm.y});
  }
}

// The animal clock is independent of the lead's stepped drawings.
function sampleGuest(shot,sec,quiet,extra){
  const s=shot.storytime,g=extra?shot.animals?.find(a=>a.id===extra.id):shot.guest;
  const plan=extra??s.guest;
  if(!g){
    const scale=portraitScale*(extra?.scale??1);
    if(quiet && plan?.x!==undefined)return {x:plan.x,y:880-120*scale,
      scale,angle:0,free:true,landed:true,look:0,wave:0,flap:0,tilt:0,time:0};
    return;
  }
  const frame=Math.min(g.frames.length-1,Math.max(0,(t-g.at)*g.rate-g.first));
  const i=Math.floor(frame),a=g.frames[i],b=g.frames[i+1]??a;
  const get=n=>mix(a[n],b[n],frame-i);
  const cues=plan?.keys??[];
  const since=name=>sec-(cues.findLast(k=>k.at<=sec && k.action===name)?.at??-Infinity);
  const turn=since("look-left")<since("look-right")?-1:1;
  const age=Math.min(since("look-left"),since("look-right"));
  const wave=since("wave"), flap=since("flutter");
  const free=!!a[3],landed=!!a[6];
  const look=age===Infinity?Math.sin(sec*3.4)*.55:turn*smooth(age*9);
  const blink=since("blink")<.14 || Math.abs((sec+.73)%2.42-2.32)<.06;
  const flutter=flap<.65?Math.sin(Math.PI*flap/.65)*(.6+.4*Math.sin(flap*42)):0;
  const squash=landed?Math.min(.17,Math.max(0,(g.frames[Math.max(0,i-3)][5]-get(5))*.018)):0;
  return {x:get(0),y:get(1),angle:get(2),scale:g.scale,free,landed,look,blink,time:sec,
    parts:a.slice(7).map((_,n)=>get(7+n)),
    tilt:look*6+Math.sin(sec*5)*3-get(4)*.55,squash,
    wave:wave<.76?Math.sin(wave*Math.PI/.76)*(.8+.2*Math.sin(wave*25)):0,
    flap:Math.max(flutter,free && !landed?.49+.33*Math.sin(sec*39):0)};
}
