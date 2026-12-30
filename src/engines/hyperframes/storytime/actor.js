// Shared costume sheet. Two sleeves and hands are layered around the
// held object. All contact points use the object's own coordinate system.
function storyCostume(f,actor,p){
  const {cloth,skin,accent}=p;
  const hood=actor.sheet?.outfit==="hoodie" || !actor.sheet?.outfit;
  const bib=actor.sheet?.outfit==="overalls";
  const style=actor.sheet?.outfit;
  if(f.dance?.rear<0){
    // A rear cel keeps the front placket, bib and buttons out of view.
    return `<g transform="translate(${783+f.lean} 661) scale(${p.build} 1)">
      <path d="M-205 389L-215 95Q-208-58-70-47L79-43Q207-36 215 109L211 389Z" fill="${cloth}"/>
      <path d="M-207 382Q-153 226-174 71Q-112 220-116 382Z" fill="#542442" opacity=".22" stroke="none"/>
      <path d="M-178 64Q-9 106 178 64M-40 93L-49 200" stroke-width="7" opacity=".3"/>
      ${hood?`<path d="M-174-38Q-206 83-12 180Q192 125 180-34Q4-85-174-38Z" fill="${cloth}"/>
        <path d="M-114 19Q-33 72 94 18M-3 59L-12 164" opacity=".35"/>`:""}
      ${bib?'<path d="M-142-30L119 233M147-30L-112 233M-198 233H201V375H-198Z" stroke="#43738e" stroke-width="44" fill="#43738e"/>':""}
      ${style==="kurta"?`<path d="M-93-29Q0 30 97-29M-186 300H191" stroke="${accent}" stroke-width="12"/>`:""}
    </g>`;
  }
  return `<g transform="translate(${783+f.lean} ${661+f.pose[1]*.41}) scale(${p.build} 1)">
    ${hood?`<path d="M-151 60Q-315-93-189-146Q-90-182 45-112Q224-129 202 40Z" fill="${cloth}"/>
      <path d="M-158 16Q-253-111-78-100L129-43L84 53Z" fill="#562536" opacity=".5"/>`:""}
    <path d="M-186 389Q-198 227-212 108Q-243-7-78-46L97-39Q210-20 215 110L211 558H-224Z" fill="${cloth}"/>
    <path d="M-214 384Q-130 193-153 61Q-64 184-70 395H163L183 504H-209Z" fill="#542442" opacity=".22" stroke="none"/>
    <path d="M-57-133L-66-22Q-1 96 95-16L68-160Z" fill="${skin}"/>
    <path d="M-56-86L-59-33Q0 11 83-31L74-109Z" fill="#a63a43" stroke="none" opacity=".3"/>
    ${hood?`<path d="M-168-49Q-62-40 37 40Q94-25 149-43Q177-29 164-10Q98 57 45 74Q-61 46-168-49Z" fill="${cloth}"/>
      <path d="M6 84L12 208M77 83L103 183" stroke-width="12" stroke="#fff3dc"/>
      <path d="M13 194L12 217M101 176L106 197" stroke-width="15" stroke="${accent}"/>`:
      `<path d="M-87-28Q3 82 107-25" stroke="${accent}" stroke-width="34"/>
      <path d="M-81-8Q1 102 113-4" stroke-width="7"/>`}
    ${style==="kurta"?`<path d="M-69-34L0 52 69-34M0 52V224M-186 300H191" stroke="${accent}" stroke-width="12"/>
      ${repeat(3,i=>`<circle cy="${70+i*58}" r="9" fill="${accent}"/>`)}`:""}
    ${style==="varsity"?`<path d="M0 41V375M-179 324H204M-179 353H204" stroke="#fff3da" stroke-width="17"/>
      <path d="M68 79H151V148L112 174L68 148Z" fill="${accent}"/><path d="M88 111L115 132L136 102"/>`:""}
    ${style==="raincoat"?`<path d="M-153-6L0 54L154-8L96 106L0 54L-97 107Z" fill="${accent}"/>
      <path d="M0 62V381M-186 238H-70M63 238H180"/>${repeat(3,i=>`<circle cx="26" cy="${115+i*79}" r="13" fill="#fff4ca"/>`)}`:""}
    ${style==="sailor"?`<path d="M-167-31L0 115L160-31M-197 263H205M-201 314H211" stroke="#fffceb" stroke-width="27"/>
      <path d="M-23 87H21L34 190L0 222L-33 182Z" fill="${accent}"/>`:""}
    ${bib?`<path d="M-137-6L-92-20L-44 130L125 130L132-13L166-6L170 134L203 184L198 505H-124L-131 154L-83 132Z" fill="#43738e"/>
      <path d="M-24 178H129L116 261Q65 299-16 259Z" fill="#5692ac"/>
      <circle cx="-66" cy="138" r="15" fill="${accent}"/><circle cx="147" cy="138" r="15" fill="${accent}"/>`:""}
  </g>`;
}

function storyArm(f,p,near,single=false){
  const {sx,sy,ex,ey,wx,wy}=storyReach(f,p.build,near,single);
  const arm=f.arms?.[near?0:1];
  return storySleeve(p,sx,sy,arm?.ex??ex,arm?.ey??ey,arm?.wx??wx,arm?.wy??wy);
}

function storySleeve(p,sx,sy,ex,ey,wx,wy){
  const angle=Math.atan2(wy-ey,wx-ex)*180/Math.PI;
  // Round the elbow tangent on both sides, without pulling both sleeves
  // toward screen left or using a single curve from the neck to the cuff.
  const bend=`M${sx} ${sy}L${mix(sx,ex,.85)} ${mix(sy,ey,.85)}Q${ex} ${ey} ${mix(ex,wx,.15)} ${mix(ey,wy,.15)}L${mix(ex,wx,.78)} ${mix(ey,wy,.78)}`;
  return `<g>
    <path d="M${ex} ${ey}L${wx} ${wy}" stroke-width="92"/>
    <path d="M${ex} ${ey}L${wx} ${wy}" stroke-width="73" stroke="${p.skin}"/>
    <path d="${bend}" stroke-width="145"/>
    <path d="${bend}" stroke-width="125" stroke="${p.cloth}"/>
    <path d="${bend}" transform="translate(-12 18)" stroke-width="40" stroke="#622337" opacity=".14"/>
    <g transform="translate(${wx-(wx-ex)*.23} ${wy-(wy-ey)*.23}) rotate(${angle})">
      <path d="M-29-64Q4-76 26-60L26 54Q2 68-24 60Z" fill="${p.cloth}"/>
      <path d="M-8-42H14M-9-22H17M-9 26H15M-6 47H15" stroke="#702e40" opacity=".45" stroke-width="6"/>
    </g>
  </g>`;
}

// The palm hides the roots of four individually bending fingers.
function wrappedDigits(joints,skin){
  const paths=[62,73,68,51].map((length,i)=>{
    const base=joints.base[i],pad=joints.curl[i],y=-24+i*25;
    const x=-158+length*(.64+.45*base);
    const tip=y-17+pad*16+(i-1.5)*4;
    return `M-171 ${y} Q-144 ${y-5-base*9} ${x-16} ${tip-2} T${x} ${tip+6*pad}`;
  });
  const lines=(color,w)=>paths.map(d=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`).join("");
  return `<g stroke-linecap="round">
    ${lines("#302036",33)}
    <path d="M-205 49Q-231-25-168-36L-144-33L-147 59Q-192 74-205 49Z" fill="${skin}"/>
    ${lines(skin,21)}
    <path d="M-205 37Q-215-19-178-26L-157-31L-166 52Q-198 62-205 37Z" fill="${skin}" stroke="none"/>
    <path d="M-194 44Q-183 52-161 48" stroke="#ba614f" opacity=".4" stroke-width="6"/>
  </g>`;
}

function storyHands(f,p,near,single){
  const skin=p.skin;
  // Small pressure change about the wrist as the weight shifts.
  const roll=Math.max(-7,Math.min(7,f.tilt*.32+f.squash*38));
  const frame=`translate(${f.px} ${f.py}) rotate(${f.tilt})`;
  if(!single){
    // Viewed from outside the grip, the backs of the two hands frame
    // the cup. The thumbs oppose the fingertips on the hidden surface.
    return `<g transform="${frame}" stroke-width="8" fill="${skin}" data-grip="${near?"fingers":"thumbs"}">
      ${[-1,1].map(side=>{
        const offset=side<0?0:22;
        const squeeze=roll*side;
        const joints=f.digits?.[side<0?0:1];
        if(joints && near)return `<g transform="scale(${-side} 1) translate(${offset} 0) rotate(${squeeze} -155 18)">${wrappedDigits(joints,skin)}</g>`;
        if(joints)return `<g transform="scale(${-side} 1) translate(${offset} 0) rotate(${(joints.thumb-.6)*29} -169 19)">
          <path d="M-209 30Q-221-47-146-52L-103-68Q-70-76-76-48L-128 0L-139 55L-190 60Z"/></g>`;
        return `<g transform="scale(${-side} 1) translate(${offset} 0) rotate(${squeeze} -155 18)">
          ${near?`<path d="M-211-6Q-188-35-160-36L-111-49Q-92-53-88-39Q-85-28-99-22L-86-25Q-69-28-68-12Q-68-3-80 1Q-65 3-69 17Q-71 26-90 29Q-77 32-83 45Q-89 58-128 61Q-171 83-206 53Q-221 31-211-6Z"/>
          <path d="M-206 34Q-179 62-131 52L-96 44Q-138 64-170 62Q-199 59-206 49Z" fill="#9f3541" stroke="none" opacity=".17"/>
          <path d="M-99-22Q-121-15-144-14M-80 1L-134 10M-90 29L-137 35" fill="none" stroke-width="6"/>
          <path d="M-117-34L-104-37M-101-11L-85-14" stroke="#fff6d9" stroke-width="5" opacity=".75"/>`:
          `<path d="M-209 30Q-221-47-146-52L-103-68Q-70-76-76-48L-128 0L-139 55L-190 60Z"/>`}
        </g>`;
      }).join("")}
    </g>`;
  }
  const digits=f.digits?.[0];
  const flex=digits?(digits.thumb-.6)*26:0;
  const tip=digits?(digits.hold-.6)*25:0;
  return `<g transform="${frame}" stroke-width="8" data-grip="${near?"thumb":"fingers-behind"}">
    ${near?
      `<g transform="rotate(${roll+flex} -198 26)">
       <path d="M-222 5C-215-24-193-36-162-39L-127-45Q-99-46 -101 ${-26+tip}Q-101 ${-10+tip} -129-6L-144 3L-140 49Q-169 85-204 57" fill="${skin}"/>
       <path d="M-154-2Q-179-7-185 14" stroke-width="6"/>
       <path d="M-133-29L-119-31" stroke="#fff2d9" opacity=".75" stroke-width="6"/>
       </g>`:
      digits?wrappedDigits(digits,skin):`<path d="M-201 33C-215-14-186-45-131-25L-53-2L-86 69L-178 66Q-212 61-201 33Z" fill="${skin}"/>`}
  </g>`;
}

function storyPalette(actor){
  const sheet=actor.sheet??{};
  const build=storyBuild(sheet);
  return {build,skin:actor.skin?tones[actor.skin][0]:"#ffca9e",cloth:actor.color,hair:sheet.hairColor??"#402438",accent:sheet.accent??"#ffcc51"};
}

function storyActor(f,s,actor){
  const p=storyPalette(actor);
  const single=s.hands==="left" || s.hands==="right";
  const holding=s.prop!=="none";
  const flip=single && (s.hands==="right")!==(s.facing==="left");
  const head=storyHead(f,actor,p);
  const face=f.full?`<g transform="translate(${f.x} ${f.y}) scale(1.25) translate(${-f.x} ${-f.y})">${head}</g>`:head;
  const shirt=storyCostume(f,actor,p);
  const costume=f.full?`<g clip-path="url(#shirt32)">${shirt}</g>
    <path d="M${783+f.lean-192*p.build} 1019q${192*p.build} 6 ${396*p.build} 0" stroke-width="13"/>`:shirt;
  if(f.dance){
    const d=f.dance, far=d.profile<0?-1:1;
    const x=783+f.lean, width=.68+.32*d.project;
    const long=actor.sheet?.outfit==="kurta";
    const hem=long?138-71*d.kneel:31;
    const seam=d.cloth*3;
    const trim=long?`<path d="M${seam-190} ${hem-18}q180 28 380 0" stroke="${p.accent}" stroke-width="9"/>
      <path d="M${seam+121} ${hem-6}l15 -47 16 43" stroke-width="6"/>
      <path d="M-114 44l${seam-18} ${hem-60}M-48 52l${seam-2} ${hem-68}" opacity=".19"/>`:"";
    const clothes=`<g transform="translate(${x} 977) scale(${width} 1)">
      <g transform="scale(${p.build} 1)">
        <path d="M-192-116H190L${196+seam} ${hem}Q${seam} ${hem+28} ${seam-199} ${hem}Z" fill="${p.cloth}"/>
        ${trim}
      </g>
      <g transform="translate(${-x} -977)">${costume}</g>
      <g transform="scale(${1/portraitScale})">${d.marks}</g>
    </g>`;
    const turn=Math.abs(d.profile);
    const arm=side=>storyFreeArm(f,p,side);
    if(d.freeTurn && d.rear<-.67)return arm(far)+arm(-far)+clothes+face+storyAccent(f);
    const arms=(turn>.22?arm(far):"")+clothes+(turn>.22?"":arm(far));
    return arms+(d.freeTurn?arm(-far)+face:face+arm(-far))+storyAccent(f);
  }
  if(!holding) {
    const arm=side=>presentArm(f,p,side,s.present);
    return (f.sideways?arm(1):"")+costume+(f.sideways?"":arm(1))+face+arm(-1)+storyAccent(f);
  }
  const mirror=art=>flip?`<g transform="translate(${2*(783+f.lean)} 0) scale(-1 1)">${art}</g>`:art;
  const hand=f.arms?f:storyHold(f,single);
  if(f.released!==undefined){
    // The hands open as the constraints let go. The object continues
    // along its own trajectory, independent of the actor's next pose.
    const limbs={...f.limbs};
    const easeBack=smooth(f.released/.46);
    f.arms.forEach(({ex,ey,wx,wy},i)=>{
      const side=single?(flip?-1:1):i===0?-1:1;
      const rest=limbs[side]??[783+side*222,875,783+side*213,1042,side*5];
      const local=x=>flip?2*(783+f.lean)-x:x;
      const start=[local(ex),ey,local(wx),wy,side*(single?-62:62)];
      const positions=start.map((v,j)=>mix(v,rest[j],easeBack));
      limbs[side]=[...positions,{fan:1-easeBack*.75,...f.digits?.[i]},easeBack*(rest[6]??1)];
    });
    const free={...f,limbs};
    return costume+face+storyFreeArm(free,p,-1)+storyFreeArm(free,p,1)+mirror(storyProp(f,s))+storyAccent(f);
  }
  const back=single?storyFreeArm(f,p,flip?1:-1):storyArm(f,p,false);
  return (single?"":back)+costume+(single?back:"")+face+
    mirror(storyHands(hand,p,false,single)+storyProp(hand,s)+storyArm(hand,p,true,single)+storyHands(hand,p,true,single)+storyAccent(hand));
}

function presentArm(f,p,side,cue) {
  if(!cue || f.sheet || f.full || side!==(cue.side==="left"?-1:1)) return storyFreeArm(f,p,side);
  const span=Math.min(.46,(cue.until-cue.at)*.43);
  const lift=f.quiet?1:smooth((f.now-cue.at)/span)-smooth((f.now-cue.until+span)/span);
  if(lift<=0)return storyFreeArm(f,p,side);
  const sx=783+f.lean+side*177*p.build, sy=721+f.pose[1]*.41;
  const angle=1.33-(f.phone?.58:1.04)*lift, swing=1.66-(f.phone?2.8:2.35)*lift;
  const ex=sx+side*Math.cos(angle)*177, ey=sy+Math.sin(angle)*177;
  const wx=ex+side*Math.cos(swing)*155, wy=ey+Math.sin(swing)*155;
  const limb=[ex,ey,wx,wy,side*(swing*180/Math.PI-90+13*lift),{fan:.15+lift*.49},1-smooth(lift/.36)];
  return storyFreeArm({...f,limbs:{[side]:limb}},p,side);
}
