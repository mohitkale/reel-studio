// The portrait is drawn in a 1920 x 1080 close-up. Map its hips and
// shoulders into the same units used by travelPose and the Matter rig.
const portraitScale=.43;
function storyFreeArm(f,p,side){
  const limb=f.limbs?.[side];
  const sx=783+f.lean+side*160*p.build, sy=706+f.pose[1]*.5;
  const [ex,ey,wx,wy,angle,style]=limb??[sx+side*111,sy+187,sx+side*97,sy+329,side*4,{fan:.34}];
  return storySleeve(p,sx,sy,ex,ey,wx,wy)+
    `<g transform="translate(${wx} ${wy}) rotate(${angle}) scale(${side/portraitScale} ${1/portraitScale})">
      ${handArt(p.skin,style)}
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
      <path d="M-29-18H26V12H-29Z" fill="#fff4dd"/>
      <path d="M-32-6Q-15-12 8-6L28-10Q64 1 57 26H-33Z" transform="translate(${(toe-1)*12} 0)" fill="${accent}"/>
      <g transform="translate(${(toe-1)*12} 0)">
        <path d="M-34 15H58V28H-34Z" fill="#fff4dd"/>
        <path d="M10 2l7-8m6 10 7-8" stroke="#fff4dd" stroke-width="5"/>
      </g>
    </g>
  </g>`;
}

// Stay in stage space for the feet, wrists and ragdoll pivots. Convert once
// at the end, so the mirror and the rotation never change a contact point.
function storyBody(a,shot,f,held){
  const sign=a.facing==="left"?-1:1, k=a.scale;
  const hit=shot.impacts.find(h=>a.guarded?h.actor===a.actor:true);
  const fall=reduced?null:sampleBody(shot,a.actor);
  const elapsed=hit?t-hit.at:-1;
  const react=reduced?0:smooth(elapsed*10)*smooth((1.05-elapsed)*3);
  const recoil=a.react==="flinch"?react:0;
  const u=phase(a.at,a.at+a.duration);
  const strength=reduced?0:smooth(Math.min(u,1-u)*6);
  const action=name=>a.action===name?strength:0;
  const duck=Math.max(action("duck"),a.react==="duck"?react:0);
  const cheer=Math.max(action("cheer"),a.react==="cheer"?react:0);
  const dance=action("dance"), beat=Math.sin((t-a.at)*11);
  const jump=action("jump")*4*u*(1-u)*clamp((846/k-670)/188);
  const strike=a.strike;
  const hitTime=strike?smooth((t-strike.at+.24)/.24)*smooth((strike.at+.25-t)/.25):Math.sin(Math.PI*u)**3;
  const kick=!reduced && a.action==="kick"?hitTime:0;
  const push=!reduced && a.action==="push"?hitTime:0;
  const h=224-56*duck-20*recoil-13*dance*Math.max(0,-beat);
  const lean=duck*13-recoil*17+beat*8*dance-8*kick;
  const x=mix(a.x,a.to,reduced?+(u>=.5):smooth(u));
  const moving=a.steps && !reduced;
  const stride=moving?travelPose(a,t):null;
  const pose=held??fall?.pose??stride??planted(a,x,h,lean);
  const direct=!fall && !held && !stride;
  if(direct){
    pose[1]-=jump*188+Math.max(0,beat)*(dance*19+cheer*29);
    for(const side of [-1,1]){
      const i=side<0?7:17;
      const foot=footPose({h,jump,kick,duck,contact:strike},side);
      const [kx,ky]=chainJoint(foot.hip,0,foot.x,foot.y,98,foot.bend);
      pose.splice(i+5,5,pose[0]+sign*k*kx,pose[1]+k*ky,pose[0]+sign*k*foot.x,pose[1]+k*foot.y,sign*foot.roll);
    }
  }
  function local(i,angle){
    const b=angle*Math.PI/180,c=Math.cos(b),s=Math.sin(b);
    const x=(pose[i]-pose[0])/k,y=(pose[i+1]-pose[1])/k;
    return [sign*(c*x+s*y),c*y-s*x];
  }
  local.sign=sign;
  if(fall && !fall.balanced){
    const [hx,hy]=local(4,pose[3]);
    f.x=783+hx/portraitScale;
    f.y=977+hy/portraitScale;
    f.rot=sign*(pose[6]-pose[3]);
    f.lean=0;
    f.key={...f.key,face:fall.landing && t>=fall.landing.at?"squint":"shock"};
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
    let style=side===1 && held?.fingers?held.fingers:{fan:.21};
    if(direct){
      const wave=side>0?action("wave"):0;
      const point=side>0?action("point"):0;
      const reach=side>0?Math.max(push,point,wave):0;
      const raise=Math.max(jump*.76,cheer,recoil,dance*(.7+side*beat*.3));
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
    f.limbs[side]=[783+pixel(ex),977+pixel(ey),783+pixel(wx),977+pixel(wy),angle,style];
  }
  const weight=fall||moving||a.strike?0:1;
  const legs=storyLeg(pose,1,local,f.accent,weight)+storyLeg(pose,-1,local,f.accent,weight);
  const transform=`translate(${pose[0]} ${pose[1]}) scale(${sign*k} ${k})`;
  return {transform,legs,pose,sign,jump};
}
