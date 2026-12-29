// Shared costume sheet. Two sleeves and hands are layered around the
// held object. All contact points use the object's own coordinate system.
function storyCostume(f,actor,p){
  const {cloth,skin,accent}=p;
  const hood=actor.sheet?.outfit==="hoodie" || !actor.sheet?.outfit;
  const bib=actor.sheet?.outfit==="overalls";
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
    ${bib?`<path d="M-137-6L-92-20L-44 130L125 130L132-13L166-6L170 134L203 184L198 505H-124L-131 154L-83 132Z" fill="#43738e"/>
      <path d="M-24 178H129L116 261Q65 299-16 259Z" fill="#5692ac"/>
      <circle cx="-66" cy="138" r="15" fill="${accent}"/><circle cx="147" cy="138" r="15" fill="${accent}"/>`:""}
  </g>`;
}

function storyArm(f,p,near){
  const a=f.tilt*Math.PI/180, side=near?-1:1;
  const end=near?-181:142;
  const wx=f.px+end*Math.cos(a)-23*Math.sin(a);
  const wy=f.py+end*Math.sin(a)+23*Math.cos(a);
  const sx=783+f.lean+side*150*p.build,sy=706+f.pose[1]*.5;
  const dx=wx-sx,dy=wy-sy;
  const len=Math.hypot(dx,dy);
  // Equal upper and lower arm segments, with foreshortening toward
  // the camera. The inside elbow folds down as the cup comes up.
  const reach=near?280:263;
  const fold=Math.sqrt(Math.max(0,reach*reach-len*len*.25));
  const ex=(sx+wx)/2-fold*dy/len,ey=(sy+wy)/2+fold*dx/len;
  const angle=Math.atan2(wy-ey,wx-ex)*180/Math.PI;
  const bend=`M${sx} ${sy}Q${sx+(ex-sx)*.22-36} ${sy+(ey-sy)*.7} ${ex} ${ey}L${wx-(wx-ex)*.22} ${wy-(wy-ey)*.22}`;
  return `<g>
    <path d="M${ex} ${ey}L${wx} ${wy}" stroke-width="92"/>
    <path d="M${ex} ${ey}L${wx} ${wy}" stroke-width="73" stroke="${p.skin}"/>
    <path d="${bend}" stroke-width="159"/>
    <path d="${bend}" stroke-width="139" stroke="${p.cloth}"/>
    <path d="${bend}" transform="translate(-14 30)" stroke-width="49" stroke="#622337" opacity=".14"/>
    <g transform="translate(${wx-(wx-ex)*.23} ${wy-(wy-ey)*.23}) rotate(${angle})">
      <path d="M-29-64Q4-76 26-60L26 54Q2 68-24 60Z" fill="${p.cloth}"/>
      <path d="M-8-42H14M-9-22H17M-9 26H15M-6 47H15" stroke="#702e40" opacity=".45" stroke-width="6"/>
    </g>
  </g>`;
}

function storyHands(f,p,near){
  const skin=p.skin;
  // Small pressure change about the wrist as the weight shifts.
  const roll=Math.max(-7,Math.min(7,f.tilt*.32+f.squash*38));
  return `<g transform="translate(${f.px} ${f.py}) rotate(${f.tilt})" stroke-width="8">
    ${near?
      `<g transform="rotate(${roll} -198 26)">
       <path d="M-222 5C-215-24-193-36-162-39L-127-45Q-99-46-101-26Q-101-10-129-6L-144 3L-140 49Q-169 85-204 57" fill="${skin}"/>
       <path d="M-154-2Q-179-7-185 14" stroke-width="6"/>
       <path d="M-133-29L-119-31" stroke="#fff2d9" opacity=".75" stroke-width="6"/>
       </g><g transform="rotate(${-roll} 152 13)">
       <path d="M165 42Q150 59 132 42L118 2L92-11Q73-22 85-37Q97-50 120-39L144-33Q162-27 167-9" fill="${skin}"/>
       <path d="M119 1Q139-3 146 16" stroke-width="6"/></g>`:
      `<path d="M-201 33C-215-14-186-45-131-25L-53-2L-86 69L-178 66Q-212 61-201 33Z" fill="${skin}"/>
       <path d="M172 53Q160 77 111 61L73-15L132-42Q189-40 172 53Z" fill="${skin}"/>`}
  </g>`;
}

function storyActor(f,s,actor){
  const sheet=actor.sheet??{};
  const build=({regular:1,slim:.85,broad:1.17})[sheet.build??"regular"];
  const palette={build,skin:actor.skin?tones[actor.skin][0]:"#ffca9e",cloth:actor.color,hair:sheet.hairColor??"#402438",accent:sheet.accent??"#ffcc51"};
  return storyArm(f,palette,false)+storyCostume(f,actor,palette)+storyHead(f,actor,palette)+
    storyHands(f,palette,false)+storyProp(f,s)+storyArm(f,palette,true)+storyHands(f,palette,true)+storyAccent(f);
}
