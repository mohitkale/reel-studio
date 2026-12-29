function freeGuest(g,s){
  if(!g?.free)return "";
  const full=s.framing==="full",face=!full && s.facing==="left"?-1:1;
  const x=full?g.x:783+face*(g.x-960)/portraitScale;
  const y=full?g.y:1050+(g.y-880)/portraitScale;
  const scale=full?g.scale:1;
  const floor=g.landed?g.y+120*g.scale:880;
  const shadow=Math.max(.3,1-(floor-g.y-120*g.scale)/510);
  return `<g data-guest="free">
    ${full?`<ellipse cx="${x}" cy="${floor}" rx="${scale*113*shadow}" ry="${scale*17}" stroke="none" fill="#73434b" opacity="${.22*shadow}"/>`:""}
    <g transform="translate(${x} ${y}) scale(${scale*face} ${scale}) rotate(${g.angle}) translate(0 -50)">
      ${guestArt(g,s.animal)}
    </g></g>`;
}

function storyGuest(f,animal){
  if(!animal||animal==="none"||f.reveal<=0||f.guest?.free)return "";
  const g=f.guest??{x:0,y:85-213*f.reveal,angle:-f.tilt*.6,look:0,time:f.quiet?0:f.now};
  return `<g clip-path="url(#opening32)" data-guest="riding">
    <g transform="translate(${g.x} ${g.y}) rotate(${g.angle}) translate(0 -50)">${guestArt(g,animal,f.meow)}</g>
  </g>`;
}

// Face, wings, feet and tail have independent pivots. The illustrated feet
// contact the floor 120 units below the center of the simulated body.
function guestArt(g,animal,meow=0){
  const kitten=animal!=="chick",panda=animal==="panda",rabbit=animal==="rabbit";
  const fur=({kitten:"#403348",chick:"#ffd163",fox:"#ec6735",rabbit:"#fff0dc",puppy:"#d68b55",panda:"#fff9ef"})[animal];
  const trim=panda?"#37283d":animal==="puppy"?"#834539":fur;
  // Apply baked poses in torso space. Each local drawing has its own origin.
  const part=(i,x,y,mirror,fallback)=>{
    const n=i*3,p=g.parts;
    if(!p || n>=p.length)return fallback;
    return `translate(${p[n]} ${p[n+1]}) rotate(${p[n+2]}) scale(${mirror} 1) translate(${-x} ${-y})`;
  };
  const look=g.look,squint=g.blink;
  const spring=g.squash??0;
  const flap=g.flap??0,wave=g.wave??0;
  const air=g.free&&!g.landed;
  return `<g stroke-width="7" transform="translate(0 170) scale(${1+spring*.6} ${1-spring}) translate(0 -170)">
    ${["kitten","fox","puppy"].includes(animal)&&g.free?`<g transform="${part(5,-84,104,1,"")}">
      <path d="M-48 121Q-135 136-124 62Q-114 27-94 48Q-82 58-98 80Q-97 96-34 88Z" fill="${fur}"/>
      <path d="M-124 64Q-117 27-94 48Q-83 58-96 72Z" fill="#fff6dd"/></g>`:""}
    ${[-1,1].map(side=>`<g transform="${part(side<0?1:2,0,0,side,`translate(${36*side} 154) scale(${side} 1)`)}">
      ${kitten?`<path d="M-22 7Q-25-27 12-17Q38-14 33 11Q15 20-20 13Z" fill="${panda?trim:"#fff5d5"}"/>
        <path d="M10 13V6M21 12V5" stroke-width="4"/>`:
        `<path d="M-7-25H7V-3Q37-11 38 7Q40 18-13 13Q-24 7-7-3Z" fill="#ff923c"/>`}
    </g>`).join("")}
    <path d="M-64 125Q-91 20-4 18Q84 19 69 115Q62 165 0 154Q-49 157-64 125Z" fill="${fur}"/>
    <path d="M-42 125Q-50 59-3 51Q44 57 42 128Q19 161-42 125Z" fill="#fff3ce" stroke="none"/>
    ${[-1,1].map(side=>{
      const lift=kitten?(air?.44:0):flap;
      const up=Math.max(lift,side===1?wave:0);
      return `<g transform="${part(side<0?3:4,6,22,side,`translate(${53*side} 74) scale(${side} 1) rotate(${-110*up-9})`)}">
        ${kitten?`<path d="M-16-9Q6-31 22-6L24 35H-15Z" fill="${trim}"/>
          <ellipse cy="37" cx="5" rx="21" ry="18" fill="#fff5d5"/><path d="M1 52V43M11 52V43" stroke-width="4"/>`:
          `<path d="M-13 3Q-1-24 22-9Q47 7 44 44Q41 58 29 49Q21 65 8 49Q-15 55-13 3Z" fill="#ffb441"/>`}
      </g>`;
    }).join("")}
    <g transform="${part(0,0,0,1,`rotate(${g.tilt??0} 0 38)`)}">
      ${rabbit||panda||animal==="puppy"?[-1,1].map(side=>`<g transform="scale(${side} 1)">
        ${rabbit?`<ellipse cx="53" cy="-102" rx="28" ry="80" transform="rotate(13 53 -102)" fill="${fur}"/>
          <ellipse cx="53" cy="-113" rx="12" ry="51" transform="rotate(13 53 -102)" fill="#f6a091" stroke="none"/>`:
          panda?`<circle cx="69" cy="-65" r="37" fill="${trim}"/><circle cx="69" cy="-65" r="17" fill="#855762"/>`:
          `<path d="M36-61Q109-111 122 5Q136 74 69 42Z" fill="${trim}"/>`}
      </g>`).join(""):kitten?`<path d="M-90-8Q-107-89-85-113Q-68-122-26-71Q4-78 31-71Q76-130 91-110Q100-87 90-10Z" fill="${fur}"/>
        <path d="M-80-39L-80-92L-42-51M43-50L81-97L79-36" fill="#ff9e88" stroke-width="4"/>`:
        `<path d="M-27-53Q-60-103-8-71Q5-128 24-77Q63-81 27-50Z" fill="${fur}"/>`}
      <path d="M-88-52Q-42-94 46-67Q91-56 96-12Q119 58 19 66Q-109 73-96-10Z" fill="${fur}"/>
      ${animal==="fox"?'<path d="M-92 3Q-31-15 0 35Q41-18 96 1Q81 63 9 63Q-80 64-92 3Z" fill="#fff3d5" stroke="none"/>':""}
      ${kitten?'<path d="M-39 53Q-56 27-23 17L-6-10Q-3-16 4-8L20 14Q58 23 41 54Q1 73-39 53" stroke="none" fill="#fff6dd"/>':""}
      ${[-1,1].map(side=>`<g transform="translate(${side*49} -7)">
        ${panda||animal==="puppy" && side<0?`<ellipse rx="34" ry="39" transform="rotate(${-side*29})" fill="${trim}" stroke="none"/>`:""}
        ${squint?'<path d="M-17 7Q-2-15 17 7" stroke="'+(panda||animal==="kitten"?"#ffe7a9":"#33243b")+'"/>':
        `<ellipse rx="21" ry="25" fill="${animal==="kitten"?"#fbda75":"#fff9db"}"/>
          <ellipse rx="12" ry="19" cx="${look*8}" fill="#251d31" stroke="none"/>
          <circle fill="#fffcef" stroke="none" cx="${look*8-6}" cy="-10" r="6"/>`}
        <ellipse cx="${side*19}" cy="26" rx="13" ry="7" fill="#ff998c" stroke="none"/>
        ${animal==="kitten"||rabbit?`<path d="M${side*29} 23l${side*47} -4M${side*31} 36l${side*37} 11" stroke-width="4"/>`:""}
      </g>`).join("")}
      ${kitten?`<path d="M-10 9H10Q1 26-10 9" fill="${rabbit||animal==="kitten"?"#fb958e":"#3a2234"}" stroke-width="4"/>
         ${meow>0?'<path d="M-13 27Q0 21 13 27 Q0 '+(32+44*meow)+' -13 27Z" fill="#ef8988" stroke-width="4"/>':""}<path d="M-17 26Q-9 37 0 22Q11 35 17 25" stroke-width="5"/>`:
        '<path d="M-28 11Q2-13 29 12Q1 44-28 11" fill="#ef8146"/>'}

    </g>
  </g>`;
}

function storyProp(f,s){
  const box=s.prop==="box", pot=s.prop==="pot";
  const shipping=box && s.boxStyle==="shipping";
  const base=shipping?"#d79256":box?"#ffc357":pot?"#ed825c":"#329b9d";
  const paws=!f.guest?.free && f.reveal>.57 && s.animal!=="none" && s.animal;
  return `<g transform="translate(${f.px} ${f.py}) rotate(${f.tilt})" stroke-width="9">
    ${!box&&!pot?`<path d="M-114-52C-248-114-204 82-112 52" stroke-width="47"/>
      <path d="M-114-52C-248-114-204 82-112 52" stroke="#329b9d" stroke-width="29"/>`:""}
    <ellipse cy="-88" rx="132" ry="30" fill="${base}"/>
    <ellipse cy="-87" rx="115" ry="19" fill="${pot?"#774033":"#674032"}" stroke-width="5"/>
    ${pot?'<path d="M-38-75Q-150-120-117-218Q-8-213-11-88M38-97Q36-214 132-176Q147-112 38-97" fill="#82b36d"/>':""}
    ${storyGuest(f,s.animal)}
    <path d="${box?"M-131-96H131V102H-131Z":pot?"M-132-94Q-35-67 132-94L98 110Q0 135-98 110Z":"M-132-92C-86-65 80-65 132-92L119 53Q112 124 0 122Q-112 120-119 52Z"}" fill="${base}"/>
    <path d="M-113-72Q-54-59-28-62L-29 56Q-25 90 49 103Q-88 124-108 53Z" fill="#272e56" stroke="none" opacity=".2"/>
    ${shipping?'<path d="M-23-95H23V98H-23Z" fill="#f6c68a" stroke="none"/><path d="M-130-96H131L145-47H-144Z" fill="#eeb777"/><path d="M-21-91H23L25-53H-24Z" fill="#f9d496" stroke="none"/><g stroke="#77442c" stroke-width="6" fill="none"><path d="M35 82H91M46 68V37M80 68V37M35 46L46 33L57 46M69 46L80 33L91 46"/></g><g transform="translate(-86 72) rotate(4)" fill="#fff4df" stroke="none"><rect x="-28" y="-18" width="58" height="35" rx="3"/><path d="M-17-10V9M-11-10V9M-2-10V9M3-10V9M11-10V9M20-10V9" stroke="#47273e" stroke-width="3"/></g>':
    box?'<path d="M-18-92H18V100H-18Z" fill="#f16250"/><path d="M-127-30H129"/><path d="M-132-96H132V-55H-132Z" fill="#ffe394"/>':
    pot?'<path d="M-138-94Q0-65 138-94L132-46Q0-22-132-46Z" fill="#ffaf70"/>':
      `<path d="M-122-87Q-24-62 115-87" stroke="#fff2c5" stroke-width="9"/>
      <path d="M84-52L80-7" stroke="#d0fff2" stroke-width="14"/>
      <path d="M-88 73Q-2 111 82 73" stroke="#ffebbc" stroke-width="6"/>`}
    ${!box?`<g fill="#fff6cf" stroke="none" transform="translate(9 14)">
      ${repeat(9,i=>`<ellipse cy="-30" rx="11" ry="22" transform="rotate(${i*40})"/>`)}
      <circle r="22" fill="#ffc742"/><path d="M-7-5v3M7-5v3M-6 7Q0 12 6 7" stroke-width="3.5" fill="none" stroke="#59333d"/></g>`:""}
    ${paws?[-1,1].filter(side=>side<0 || !(f.guest?.wave>.18 || f.guest?.flap>.17)).map(k=>`<g transform="translate(${k*(f.reveal<.75?87:66)+(f.guest?.x??0)} -79)" stroke-width="6">
       <path d="M-22 4C-22-30 24-31 23 1Q23 27 3 23Q-17 27-22 4" fill="${s.animal==="chick"?"#ff9540":"#fff2d5"}"/>
       <path d="M-9 19V10M7 20V10" stroke-width="4"/></g>`).join(""):""}
    ${!pot&&!box&&!f.foam&&f.reveal<.15?repeat(2,i=>{
      const u=f.quiet?.5:(f.now*.82+i*.5)%1;
      return `<path d="M${-64+i*126} ${-121-u*79}q-19-26 1-51t4-41" stroke="#fffdf4" stroke-width="${9+u*10}" opacity="${.75*Math.sin(u*Math.PI)}"/>`;
    }):""}
  </g>`;
}

function storyAccent(f){
  const p=f.since;
  if(!f.fx || p<0 || p>1.15)return "";
  const splash=f.fx==="splash", hearts=f.fx==="hearts", rattle=f.fx==="rattle";
  const pet=hearts && f.reveal>.57 && !f.guest?.free;
  const x=pet?f.px:splash||rattle?f.px:f.x,y=pet?f.py-145:splash||rattle?f.py-95:f.y;
  if(rattle) return `<g transform="translate(${x} ${y})" opacity="${1-p/1.15}">
    <path d="M149-70q34 17 35 63M177-87q43 16 42 75" stroke-width="10"/></g>`;
  const u=1-Math.exp(-10*p);
  return `<g transform="translate(${x} ${y})" opacity="${Math.min(1,(1.15-p)*2.7)}" stroke-width="6">
    ${splash && p<.26?`<g fill="#fffcee" transform="scale(${Math.sin(Math.PI*p/.26)})">
      <path d="M-70 1Q-148-108-310-123Q-424-151-341-188Q-281-207-205-147Q-295-290-210-264Q-170-265-106-150L-53-59Z"/>
      <path d="M81-18Q188-237 219-174Q242-136 199-121Q155-109 81-18Z"/>
    </g>`:""}
    ${splash && p<.055?"":repeat(splash?22:pet?3:7,i=>{
      const a=i*2.4;
      if(splash){
        const dx=(-340+Math.sin(a)*480)*u,dy=(-365+Math.cos(a)*285)*u+820*p*p;
        return `<ellipse cx="${dx}" cy="${dy}" rx="${11+i%4*5}" ry="${11+i%3*7}" fill="#fffcee"/>`;
      }
      const dx=(i%2?-1:1)*(pet?152+30*Math.cos(a)+28*u:253+89*Math.cos(a)+62*u);
      const dy=pet?-106+i*42-118*p:-208+i*57-86*p;
      return `<g transform="translate(${dx} ${dy}) rotate(${dx<0?-18:18}) scale(${u*(.8+i%3*.12)})">
        ${hearts?'<path d="M0 29Q-55-16-25-30Q-9-38 0-20Q16-44 33-22Q49-6 0 29" fill="#ff6470"/>':
          f.fx==="shine"?'<path d="M0-46Q4-2 33 0Q2 6 0 46Q-6 3-32 0Q-3-4 0-46" fill="#fff8ac"/>':
          '<path d="M-27-31L31-18L-6 35Z" fill="#ffc448"/>'}
      </g>`;
    })}
  </g>`;
}

function storyParcel(){
  return `<rect x="-61" y="-48" width="122" height="96" rx="6" fill="#ffc357"/>
    <path d="M-59-9H59V45H-59Z" fill="#995831" opacity=".16" stroke="none"/>
    <rect x="-61" y="-48" width="122" height="23" rx="6" fill="#ffe394"/>
    <path d="M-9-47H9V47H-9Z" fill="#f16250" stroke-width="4"/>`;
}

function storyBall(b,i,art){
  if(!art || art==="basketball") return propArt(b,i);
  return `<g transform="scale(${b.width/100})" stroke-width="5">
    <circle r="48" fill="${b.color??"#eb6d67"}"/>
    ${art==="clock"?`<circle r="38" fill="#fff6d7" stroke-width="4"/>
      ${repeat(12,n=>`<path d="M0-32v${n%3?3:6}" transform="rotate(${n*30})" stroke-width="${n%3?2:4}"/>`)}
      <path d="M-11-10L0 0L12-19"/><circle r="4" fill="#ffba45" stroke-width="2"/>`:
      `<path d="M-34-30Q-32 8 19 42M-16-40Q-14 6 35 28M2-42Q13-7 43 6M-43-4Q-25 31-1 43" stroke="#ffcec1" stroke-width="7"/>
       <path d="M-42 13Q-3 15 25-36M-30 29Q13 17 39-17" stroke="#9e4249" stroke-width="6"/>`}
    <path d="M-34-19L-25-29" stroke="#ffefd6" opacity=".7"/>
  </g>`;
}

// Dress horizontal fixed bodies as furniture without changing their
// contact planes. Moving crates and planks keep the world prop artwork.
function storyFixture(b,i,style){
  if(b.shape==="ball") return storyBall(b,i,style);
  const {width:w,height:h}=b;
  if(!b.fixed || w<135 || w<h || !["crate","plank"].includes(b.shape))return propArt(b,i);
  const shelf=h<66,wood=b.color??"#d7885b";
  const d=Math.min(h,31);
  return `<g transform="translate(${-w/2} ${-h/2})" stroke-width="7" stroke="#553449">
    ${shelf?`<path d="M23 ${h-2}v40l54-40M${w-23} ${h-2}v40l-54-40" fill="${wood}"/>`:`
      <rect x="8" y="16" width="${w-16}" height="${h-18}" rx="12" fill="${wood}"/>
      <rect x="22" y="42" width="${w-44}" height="${h-56}" rx="10" fill="#ffbc84"/>
      <path d="M23 ${h*.58}H${w-23}"/>
      ${[.38,.75].map(v=>`<rect x="${w/2-27}" y="${h*v-7}" width="54" height="14" rx="7" fill="#ffdf83"/>`).join("")}`}
    <rect width="${w}" height="${d}" rx="7" fill="#ffcc92"/>
    <path d="M12 10H${w-12}" stroke="#fff1bf" stroke-width="5"/>
  </g>`;
}
