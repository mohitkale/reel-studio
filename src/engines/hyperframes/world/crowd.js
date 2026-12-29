// Extras share a lane speed to avoid passing through one another. Individual
// phases, stride lengths, gazes and response delays are stable on reverse seeks.
const variation=(i,n)=>((i*73+n*137+i*i*11+n*i*29)%223)/223;
function extra(i){
  const skin=Object.values(tones)[(i*7+Math.floor(i/4))%5][0];
  const shirt=paint[Math.floor(variation(i,5)*paint.length)];
  const hair=["#463047","#844937","#442c35","#653449"][i%4];
  const hats=[
    `<path d="M-48-204Q-63-255 1-257Q61-255 45-201L25-225Q-1-202-25-222Z" fill="${hair}"/>`,
    `<path d="M-50-204Q-49-260 2-256Q43-251 48-210L72-202Z" fill="#ffc35a"/>`,
    `<path d="M-50-190Q-71-199-56-218Q-72-250-26-251Q7-278 34-247Q78-243 49-189L33-219Q0-199-34-222Z" fill="${hair}"/>`,
    `<circle cy="-259" r="14" fill="#ffdf91"/><path d="M-51-208Q-43-257 1-249Q47-252 50-208Z" fill="${shirt}"/>
      <path d="M-50-208H49" stroke-width="14"/>`,
    `<circle cy="-241" cx="-36" r="26" fill="${hair}"/><path d="M-48-193Q-72-261 8-248Q61-246 46-195L13-229Q-6-200-48-193" fill="${hair}"/>`,
  ];
  return `<g id="extra${i}" stroke="#493244" stroke-width="7">
    <path id="steps${i}" stroke-width="20"/>
    <g id="bob${i}">
      <path id="hands${i}" stroke-width="20"/>
      <path id="palms${i}" stroke="${skin}" stroke-width="12"/>
      <path d="M-34-66L-35-133Q0-164 35-133L34-66Z" fill="${shirt}"/>
      ${i%2?'<path d="M-27-89H28" stroke="#ffefb8" stroke-width="9"/>':'<path d="M-17-139L0-119L17-139" stroke="#ffefb8" stroke-width="8"/>'}
      <circle cy="-189" r="50" fill="${skin}"/>
      ${hats[(i+Math.floor(i/3))%5]}
      <g id="eyes${i}"><path d="M-18 0v6m36-6v6" stroke-width="9"/></g>
      <path id="grin${i}" d="M-11-166q11 11 22 0"/>
    </g></g>`;
}
function crowd(c,hit){
  if(c.count!==audience){
    audience=c.count;
    el("crowd").innerHTML=repeat(c.count,extra);
  }
  const walk=c.action==="run"||c.action==="walk";
  const clock=reduced?0:t;
  const both=walk && (c.direction??"both")==="both";
  const lanes=Math.max(both?2:1,Math.ceil(c.count/12));
  for(let i=0;i<c.count;i++){
    const row=i%lanes, order=Math.floor(i/lanes);
    const count=Math.ceil((c.count-row)/lanes);
    const sign=c.direction==="left"||(both&&row%2)?-1:1;
    const speed=(c.action==="run"?240:92)+row*17;
    const cycle=clock*(walk?(c.action==="run"?13:7):4.6+variation(i,4)*2.6)+i*2.42;
    const x0=(order+.5+(row%2?.24:-.04))*1920/count;
    const x=walk?((x0+sign*speed*clock+100)%2120+2120)%2120-100:x0;
    const lag=.07+variation(i,3)*.32+(hit?Math.abs(hit.x-x)/3400:0);
    const elapsed=hit?clock-hit.at-lag:-1;
    const react=!reduced && c.react!==false && elapsed>=0 && elapsed<1.6;
    const mood=c.mood && c.mood!=="mixed"?c.mood:["concerned","surprised","excited","surprised"][i%4];
    const response=react?smooth(elapsed*6)*smooth((1.6-elapsed)*3):0;
    const worried=mood==="concerned"?response:0;
    const startle=mood==="surprised"?response:0;
    const cheer=!reduced && (c.action==="cheer" || (react && mood==="excited"));
    const k=.60+.08*row+.14*variation(i,1);
    const stride=walk&&!reduced?Math.cos(cycle)*32:0;
    const hop=cheer && i%4===0?Math.max(0,Math.sin(cycle))*27:0;
    // Reserve a gap on both sides of the nearest impact. Bound each
    // sidestep by the available space in that pedestrian's lane.
    const gap=Math.max(0,1920/count-144*k);
    const retreat=hit?Math.sign(x-hit.x)*Math.min(42,gap*.42)*clamp(1-Math.abs(x-hit.x)/600)*(startle+worried):0;
    move("extra"+i,x+retreat,637+row*51+variation(i,9)*13-hop-startle*12,0,sign*k,k);
    const bob=(walk?Math.sin(cycle)**2*6:Math.sin(cycle)*2)*(reduced?0:1);
    const gaze=hit && elapsed>0?Math.sign(hit.x-x)*sign:walk?1:Math.sign(960-x);
    move("bob"+i,0,bob+worried*5,(walk?4:Math.sin(cycle)*2)+gaze*(worried*5-startle*7));
    const blink=clock>0 && (clock+i*1.927)%3.5<.105;
    move("eyes"+i,7*gaze,-189,0,1,blink?.11:1);
    el("grin"+i).setAttribute("d",worried>.2?"M-11-160q11-14 22 0":startle>.1?"M-7-163a7 9 0 1 0 14 0a7 9 0 1 0-14 0":"M-11-166q11 11 22 0");
    let feet="",arms="",hands="";
    const reach=cheer?(react?response:1):0;
    for(const s of [-1,1]){
      const swing=walk&&!reduced?Math.max(0,-s*Math.sin(cycle)):0;
      const foot=s*(walk?8+stride:21);
      feet+=`M${s*14} -74L${(s*14+foot)*.5+13*swing} ${ -43-swing*9}L${foot} ${-10-23*swing}h12`;
      const raised=Math.max(startle*.72,reach*(i%3===0&&s<0?.22:1));
      const swingX=walk?-s*stride:0;
      const dx=mix(mix(walk?s*28+1.32*swingX:s*51,s*(80+15*Math.sin(cycle)),raised),s*53,worried);
      const dy=mix(mix(-64-(walk?stride*stride*.011:0),-209+23*Math.cos(cycle+s),raised),-155,worried);
      const elbow=mix(walk?s*26+swingX*.57-8:s*51,s*74,raised);
      arms+=`M${s*29} -126L${elbow} ${-99-50*raised}L${dx} ${dy}`;
      hands+=`M${dx} ${dy}v1`;
    }
    el("steps"+i).setAttribute("d",feet);
    el("hands"+i).setAttribute("d",arms);
    el("palms"+i).setAttribute("d",hands);
  }
}
