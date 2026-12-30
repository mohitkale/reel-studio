// The portrait is drawn in a 1920 x 1080 close-up. Map its hips and
// shoulders into the same units used by travelPose and the Matter rig.
function storyFreeArm(f,p,side){
  const limb=f.limbs?.[side];
  const sx=783+f.lean+side*(f.dance?f.dance.pose[28]/portraitScale:177*p.build), sy=f.dance?977-105/portraitScale:721+f.pose[1]*.41;
  // Keep an unoccupied hand beside the same hip as its shoulder. Open
  // gradually into a gesture, leaving travelling and simulated wrists alone.
  const relax=limb?limb[6]??0:1;
  const drift=f.quiet?0:Math.sin(f.now*3.6+side*.4)*6;
  const rest=[sx+side*48+drift,sy+163,sx+side*38+drift*1.3,sy+321+side*4,side*5];
  const [ex,ey,wx,wy,angle]=rest.map((v,i)=>mix(limb?.[i]??v,v,relax));
  const style=limb?.[5]??{fan:.18};
  const loose=`<path d="M-14-7Q-22 5-21 20Q-20 31-14 31Q-8 38-2 34Q5 38 10 33Q16 32 17 20L17 7Q15-3 12-7" fill="${p.skin}" stroke-width="5"/>
    <path d="M-11 6Q-22 12-18 22Q-15 25-9 16L-5 13M-7 26L-9 32M2 26L0 34M10 24L9 32" stroke-width="3.4"/>`;
  return storySleeve(p,sx,sy,ex,ey,wx,wy)+
    `<g transform="translate(${wx} ${wy}) rotate(${angle}) scale(${(style?.reverse?-side:side)*(style?.width??1)/portraitScale} ${1/portraitScale})">
      ${relax>.8?loose:handArt(p.skin,style)}
    </g>`;
}

function storyLeg(pose,side,local,accent,weight){
  const i=side<0?7:17;
  const hip=(pose[27]??32)*side;
  const [kx,ky]=local(i+5,pose[2]),[ax,ay]=local(i+7,pose[2]);
  const leg=`M${hip} -9L${kx} ${ky}L${ax} ${ay}`;
  const near=side<0;
  const toe=near?1-2*weight:1;
  return `<g stroke-width="6">
    <path d="${leg}" stroke-width="76"/>
    <path d="${leg}" stroke-width="64" stroke="${near?"#515473":"#363955"}"/>
    <path d="M${kx-17} ${ky+9}L${ax-17} ${ay-20}" stroke-width="7" stroke="#9596bf" opacity=".32"/>
    <g transform="translate(${ax} ${ay}) rotate(${local.sign*(pose[i+9]-pose[2])})">
      ${pose.pivot?routineShoe(pose.pivot,side,accent):`<path d="M-29-18H26V12H-29Z" fill="#fff4dd"/>
      <path d="M-32-6Q-15-12 8-6L28-10Q64 1 57 26H-33Z" transform="translate(${(toe-1)*12} 0)" fill="${accent}"/>
      <g transform="translate(${(toe-1)*12} 0)">
        <path d="M-34 15H58V28H-34Z" fill="#fff4dd"/>
        <path d="M10 2l7-8m6 10 7-8" stroke="#fff4dd" stroke-width="5"/>
      </g>`}
    </g>
  </g>`;
}

// Stay in stage space for the feet, wrists and ragdoll pivots. Convert once
// at the end, so the mirror and the rotation never change a contact point.
function storyBody(a,shot,f,held){
  const sign=a.facing==="left"?-1:1, k=a.scale;
  const hit=shot.impacts.find(h=>a.guarded?h.actor===a.actor:true);
  const fall=reduced||a.dance?null:sampleBody(shot,a.actor);
  const elapsed=hit?t-hit.at:-1;
  const react=reduced?0:smooth(elapsed*10)*smooth((1.05-elapsed)*3);
  const motion=storyMotion(a,t,reduced,react);
  const {moving,action,duck,jump,kick,push,cheer,dance,beat,recoil,strike}=motion;
  const pose=held??fall?.pose??motion.pose;
  const direct=!fall && !held && !moving;
  function local(i,angle){
    const b=angle*Math.PI/180,c=Math.cos(b),s=Math.sin(b);
    const x=(pose[i]-pose[0])/k,y=(pose[i+1]-pose[1])/k;
    return [sign*(c*x+s*y),c*y-s*x];
  }
  local.sign=sign;
  if(a.dance || (fall && !fall.balanced)){
    const [hx,hy]=local(4,pose[3]);
    f.x=783+hx/portraitScale;
    f.y=977+hy/portraitScale;
    f.rot=sign*(pose[6]-pose[3]);
    f.lean=0;
    if(!a.dance)f.key={...f.key,face:fall.landing && t>=fall.landing.at?"squint":"shock"};
  } else {
    f.y-=40;
    f.rot+=recoil*-11+dance*beat*6;
    if(recoil>.1)f.key={...f.key,face:"shock"};
  }
  f.limbs={};
  f.sideways=!!(moving||fall||f.key.view==="profile");
  for(const side of [-1,1]){
    const i=side===-1?7:17;
    let [ex,ey]=local(i,pose[3]), [wx,wy]=local(i+2,pose[3]);
    let angle=(pose[i+4]-pose[3])*sign;
    let style=a.dance?.fingers[side<0?0:1]??(side===1 && held?.fingers?held.fingers:{fan:.21});
    let relax=0;
    if(direct){
      const wave=side>0?action("wave"):0;
      const point=side>0?action("point"):0;
      const reach=side>0?Math.max(push,point,wave):0;
      const raise=Math.max(jump*.76,cheer,recoil,dance*(.7+side*beat*.3));
      relax=1-Math.max(raise,reach,kick,duck);
      const sx=76*side, sy=-105;
      wx=mix(side*(127+kick*21+duck*28),side*181,raise);
      wy=mix(33-44*kick,-201+74*recoil,raise);
      wx=mix(wx,push?(strike?.x??220):wave?194+33*Math.sin(t*14):222,reach);
      wy=mix(wy,push?(strike?.y??-110):wave?-209:-101,reach);
      [ex,ey]=chainJoint(sx,sy,wx,wy,89,side*mix(.48,-1,Math.max(raise,reach)));
      angle=point>.5 || push>.6?-90:Math.atan2(ex-wx,wy-ey)*180/Math.PI;
      style=point>.5?"point":{fan:Math.max(.22,raise,reach)};
    }
    const pixel=v=>v/portraitScale;
    f.limbs[side]=[783+pixel(ex),977+pixel(ey),783+pixel(wx),977+pixel(wy),angle,style,relax];
  }
  const weight=fall||moving||a.strike?0:1;
  const far=pose.pivot?.profile<0?-1:1;
  const legs=storyLeg(pose,far,local,f.accent,weight)+storyLeg(pose,-far,local,f.accent,weight);
  const transform=`translate(${pose[0]} ${pose[1]}) scale(${sign*k} ${k})`;
  return {transform,legs,pose,sign,jump};
}
