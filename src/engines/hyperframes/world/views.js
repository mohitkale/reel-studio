// Dedicated silhouettes in head coordinates. Keep the same head and neck
// pivots as the front drawing, so changes of view work during a stride.
function alternateHead(id,{design},tone){
  const [skin,shade]=tone;
  const hair={visor:"#ac422e",beret:"#fff4d4",courier:"#653a39",skater:"#452c3d",
    athlete:"#38283e",inventor:"#fff0cd",curls:"#37283e"}[design];
  const glasses=design==="beret"||design==="curls";
  const bun=design==="curls"?`<circle cx="-111" cy="-217" r="102" fill="${hair}"/>
    <path d="M-184-212Q-172-289-103-275" stroke="#694366" stroke-width="17"/>
    <path d="M-195-140Q-86-201-19-138" stroke="#44ccb1" stroke-width="35"/>`:"";
  const covers={
    courier:`<path d="M-172-66Q-172-237-4-233Q168-232 169-74Z" fill="#ffbe37"/>
      <path d="M-120-81Q-95-217 5-226" stroke="#d77b34" stroke-width="10"/>`,
    athlete:'<path d="M-171-92Q-20-127 171-92" stroke="#ffe9ad" stroke-width="40"/><path d="M-171-92Q-20-127 171-92" stroke="#f46146" stroke-width="16"/>',
    skater:'<path d="M-168-94Q-145-270 0-260Q164-263 170-86Z" fill="#9967af"/><path d="M-70-123Q-49-224 1-246M74-111Q53-224 1-246" stroke="#714581" stroke-width="16"/><path d="M-177-107Q0-143 176-106L176-53Q0-87-177-52Z" fill="#cc84ba"/>',
    beret:'<path d="M-162-83Q-241-197-57-245Q-8-296 12-254Q202-234 172-120L158-87Z" fill="#ffba30"/><path d="M-158-103Q4-142 165-112" stroke="#e58132" stroke-width="26"/>',
    visor:'<path d="M-169-68Q-7-120 170-79" stroke="#c53838" stroke-width="36"/>',
    inventor:'<path d="M-157-65L-226-161L-122-128L-142-245L-38-186L47-294L83-191L208-243L153-128L210-100L152-62Z" fill="#fff0cd"/><path d="M-162-98Q0-171 158-94" stroke="#594050" stroke-width="25"/>',
  };
  const trim=covers[design]??"";
  const glassesArt=glasses?'<path d="M-34-2L38 8" stroke-width="12"/><ellipse cx="92" cy="13" rx="60" ry="70" stroke="#cf783e" stroke-width="12"/>':"";
  return `<g id="${id}Profile" stroke-width="9" display="none">
    ${bun}
    <use id="${id}SideHair" href="#${id}RearHair" display="none"/>
    <defs><clipPath id="${id}Window"><path id="${id}Edge"/></clipPath></defs>
    <g id="${id}SideFace">
    <g id="${id}Cheek">
    <path d="M-138 11Q-177-176 21-170Q172-178 157-6L188 32Q197 49 157 54Q151 168 47 164Q-130 154-138 11Z" fill="${skin}"/>
    <path d="M-149-32Q-215-145-86-191Q58-241 162-94L121-70L64-91Q29-88-5-4L-27 73L-104 93Z" fill="${hair}"/>
    ${design==="visor"?'<path d="M-91-140Q-162-215-68-212Q32-266 187-212L140-183L190-122L18-143Z" fill="#ed663b"/>':""}
    </g>
    </g>
    ${trim}
    <g id="${id}SideDetails">
    <g id="${id}Temple">
    ${["courier","visor"].includes(design)?'<path d="M23-89Q176-111 247-58Q259-40 209-46L15-70Z" fill="#f57938"/>':""}
    ${design==="inventor"?'<circle cx="108" cy="-125" r="54" fill="#ffcd52"/><circle cx="108" cy="-125" r="35" fill="#58bdb3"/>':""}
    <ellipse cx="42" cy="74" rx="27" ry="15" fill="#ef8360" stroke="none"/>
    <g id="${id}SideEye"><ellipse cx="92" cy="13" rx="42" ry="52" fill="#fff9eb"/>
    <g id="${id}SideIris"><ellipse cx="110" cy="14" rx="21" ry="33" fill="#39283c"/><circle cx="115" cy="1" r="9" fill="white" stroke="none"/></g></g>
    ${glassesArt}<path d="M56-50q29-18 57-3" stroke="${hair}" stroke-width="14"/>
    <g id="${id}SideMouth" transform="translate(112 98) scale(.77 .88)"/>
    </g></g>
    <g id="${id}SideEar">
    <ellipse cx="-37" cy="30" rx="42" ry="47" fill="${skin}"/>
    <path d="M-52 29q19-27 31 4" stroke="${shade}"/>
    ${design==="curls"?'<circle cx="-39" cy="98" r="23" stroke="#ffc755" stroke-width="12"/>':""}
    </g>
  </g>
  <g id="${id}Back" stroke-width="9" display="none">
    <g id="${id}RearHair">
    <ellipse rx="193" cy="38" ry="37" fill="${skin}"/>
    <path d="M-166 22Q-211-206-5-207Q194-211 171 20Q171 127 84 155L59 134Q-15 181-107 133Q-163 95-166 22Z" fill="${hair}"/>
    <path d="M-128 47Q-124 99-66 105M-87-95Q-125-61-132-4" stroke="#ffffff" opacity=".18" stroke-width="18"/>
    ${design==="beret"?'<path d="M-130-24Q-138 71-55 105M-83-34Q-86 55 21 88M-13-46Q14 33 105 57" stroke="#dca76a" stroke-width="13" opacity=".68"/>':""}
    </g>
    ${bun}${trim}
    ${design==="courier"?'<path d="M-50-76Q0-167 50-76Z" fill="#653a39"/><rect x="-55" y="-85" width="110" height="24" rx="9" fill="#f58038"/>':""}
  </g>`;
}
function wardrobeBack(design,color){
  return `<path d="M-66-2L-76-110Q-72-144-35-145H36Q78-140 76-105L66-2Q0 14-66-2Z" fill="${design==="inventor"?"#fff4d9":color}"/>
    <path d="M-52-142Q0-112 52-142M-66-21H66" stroke="#fff0c4" stroke-width="13"/>
    ${design==="courier"?'<path d="M63-132L-65-31" stroke="#ffa842" stroke-width="20"/><rect x="-109" y="-63" width="83" height="74" rx="14" fill="#df693d"/><path d="M-100-51H-32V-24H-100Z" fill="#ffa842"/>':
    design==="skater"?'<path d="M-67-136Q0-91 67-136L46-71Q0-30-46-71Z" fill="#bd7bba"/>':
    design==="athlete"?'<path d="M-20-90H21L-6-50" stroke="#fff4cb" stroke-width="14"/>':""}`;
}
function setView(rig,view){
  if(rig.node.dataset.view===view)return;
  rig.node.dataset.view=view;
  const {id,member}=rig;
  for(const key of ["front","profile","back"])
    el(id+({front:"Front",profile:"Profile",back:"Back"})[key]).setAttribute("display",key===view?"inline":"none");
  el(id+"Shirt").innerHTML=view==="back"?wardrobeBack(member.design,member.color):wardrobe(member.design,member.color);
}
