// Every pose is a function of composition time, including during reverse seeks.
let t = 0, line;
const el = id => document.getElementById(id);
const mix = (a,b,f) => a + (b-a)*f;
const clamp = f => Math.max(0, Math.min(f,1));
const phase = (a,b) => clamp((t-a)/(b-a));
function ease(a,b) {
  const f = phase(a,b);
  return f*f*(3-2*f);
}
const pulse = (at,w) => Math.max(0, 1-Math.abs(t-at)/w);
function move(id,x,y,angle=0,sx=1,sy=sx) {
  el(id).setAttribute("transform",`translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy})`);
}
function point(keys) {
  for(let i = 1; i < keys.length; i++) {
    const [a,x,y] = keys[i-1], [b,x2,y2] = keys[i];
    if (t <= b) return [mix(x,x2,ease(a,b)),mix(y,y2,ease(a,b))];
  }
  return keys.at(-1).slice(1);
}
const {events,press,release,caught,miss,thud} = data;
const cup = (id) => '<g id="'+id+'"><use href="#cup"/></g>';
const positions = [];
function setup() {
  for(const actorId of ["kit","sol","guest"]) actor(actorId);
  el("awning").innerHTML = Array.from({length:8},(_,i)=>
    `<path transform="translate(${-107+100*i} 0)" fill="${i%2?"#fff0bc":"#ec6844"}" d="M0 -76H100V80A50 50 0 0 1 0 80Z" stroke-width="6"/>`).join("");
  // Receding racks. Build in rows to avoid ever covering the display.
  for (const side of [-1,1]) {
    for(let row=0;row<5;row++) {
      for(let j=0;j<3;j++) {
        positions.push({x:960+side*(711+j*98+row*12), y:758-115*row,
          at:[0,1.62,events.half,events.half+.2,events.full][row]+j*.08, scale:.89});
      }
    }
  }
  el("backRack").innerHTML = positions.map((_,i)=>cup("rack"+i)).join("");
  // A separate plane for the loose props, with one cup left on the lower tray.
  positions.push({x:876,y:798,at:events.half+.17,scale:1,front:true},
    {x:762,y:798,at:events.half+.08,scale:1,front:true},
    {x:648,y:798,at:events.half+.32,scale:1,front:true},
    {x:705,y:664,at:events.full+.13,scale:1,front:true});
  el("extraCups").innerHTML = positions.map((p,i)=>p.front ? cup("rack"+i):"").join("");
  el("loose").innerHTML = data.spill.frames[0].map((_,i)=>cup("fall"+i)).join("");
  el("heroCup").innerHTML = cup("held");
  el("spillBehind").innerHTML = cup("flying");
  el("guest").insertAdjacentHTML("beforeend",`
    <g id="teacup" stroke-width="7">
      <path d="M-54 28L-141 114" stroke-width="109"/><path d="M-54 28L-141 114" stroke="#ffbd3e" stroke-width="93"/>
      <path d="M-62 7Q-30 -44 4 0L13 42Q-54 77 -62 7Z" fill="#e6a06f"/>
      <path d="M23 -40Q6 -92 64 -90Q124 -91 94 -32Q78 -5 39 -6" fill="none" stroke-width="13"/>
      <path d="M-32 -65H66Q70 39 16 39Q-35 40 -32 -65" fill="#fff8d1"/>
      <path d="M0 -62V25" stroke-width="4"/>
      <path d="M-24 11L-6 0L23 8L24 55L-24 55Z" fill="#5cbda4" stroke-width="5"/>
      <path d="M-9 43Q-16 17 13 16Q12 42 -9 43" stroke="none" fill="#195347"/>
      <path id="steam" d="M-3 -86q-16 -16 0 -36t0 -35M25 -84q-15 -12 0 -29t0 -28" fill="none" stroke="#fffae6" stroke-width="9"/>
    </g>`);
}
function showCup(id,at,x,y,angle,scale=1) {
  const pop = ease(at,at+.14);
  const stretch = 1+.08*pulse(at+.14,.085);
  move(id,x,y-52*(1-pop),angle,pop*scale/stretch,pop*scale*stretch);
}
function sample(track,at) {
  return track.frames[Math.round(clamp((t-at)*track.fps/(track.frames.length-1))*(track.frames.length-1))];
}
function fly() {
  positions.forEach((p,i)=>showCup("rack"+i,p.at<1?-1:p.at,p.x,p.y,0,p.scale));
  sample(data.spill,release).forEach(({x,y,angle},i)=>{
    showCup("fall"+i,i<3 ? events.half+i*.12 : events.full+(i-2)*.09,x,y,angle);
  });
  const lost = sample(data.lost,miss)[0];
  showCup("flying",events.full+.13,lost.x,lost.y,lost.angle);
  const arc = phase(release,caught);
  const lean = -8*pulse(10.73,.17)+26*ease(10.81,release);
  const x = mix(1177+lean,1298,arc)-22*ease(13.55,14.12)+28*ease(14.82,15.65);
  const y = mix(530,604,arc)-698*arc*(1-arc)-Math.abs(lean)*.21*(1-arc)+33*pulse(caught+.08,.09)
    -60*ease(12.26,12.69)+111*ease(13.37,14.08)-61*ease(14.89,15.73);
  const angle = mix(lean*.84,360,arc)-10*ease(caught,12.42)+13*ease(13.55,14.08);
  showCup("held",events.full+.38,x,y,angle);
  return {x,y,angle};
}
function arm(x,y,px,py,bend,kit=false) {
  const mid = (x+px)/2;
  const elbow = Math.max(y,py)+bend;
  const path = `M${x} ${y}Q${mid} ${elbow} ${px} ${py}`;
  return `<g fill="none">
    <path d="${path}" stroke-width="82"/>
    <path d="${path}" stroke="${kit?"#c56c49":"#ffb77b"}" stroke-width="66"/>
    <path d="${path}" stroke-width="119" pathLength="100" stroke-dasharray="32 110"/>
    <path d="${path}" stroke="${kit?"#ffefc6":"#ef6844"}" stroke-width="101" pathLength="100" stroke-dasharray="32 110"/>
    <path d="${path}" stroke="${kit?"#f5bc84":"#fcc06e"}" stroke-width="105" stroke-linecap="butt" pathLength="100" stroke-dasharray="0 25 6 110"/>
  </g>`;
}
function fist(x,y,angle,kit=false) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${kit?"#c56c49":"#ffb77b"}">
    <path d="M-38 12Q-63 -20 -27 -35Q-18 -50 2 -39Q25 -44 32 -18Q63 1 33 28Q-9 60 -38 12Z"/>
    <path d="M-27 -32l8 18M0 -34l7 15M32 -18Q-16 -15 -4 12" fill="none" stroke-width="5"/>
  </g>`;
}
function arms(kx,ky,sx,sy,held) {
  const [kx1,ky1] = point([[0,326,783],[1.4,330,783],[1.8,325,701],[3.36,340,769],[3.82,337,574],[4.6,345,545],[7,370,738],[9.41,339,755],[10,341,545],[11.4,348,546],[12.4,347,777]]);
  const [kx2,ky2] = point([[0,607,731],[.45,643,579],[1.7,630,581],[2.18,593,775],[3.45,584,771],[3.91,636,532],[7.75,597,737],[9.38,589,768],[9.88,560,548],[10.95,582,522],[11.96,565,659],[14.1,577,611],[16,518,687]]);
  el("handKit").innerHTML = arm(kx-118,ky+235,kx1,ky1,70,true)+fist(kx1,ky1,-52,true)
    +arm(kx+105,ky+228,kx2,ky2,136,true)+fist(kx2,ky2,43,true);
  const depth = ease(press,press+.066)-ease(5.53,5.63);
  move("button",0,depth*17);
  // Both arms drop behind the counter lip during the duck.
  el("armBounds").setAttribute("height",1080-273*(ease(13.14,13.28)-ease(15.41,15.57)));
  const [px,py] = point([[0,1315,764],[2.88,1316,774],[3.13,1379,797],[3.91,1194,628],
    [4.06,1146,612],[4.32,1094,572],[4.56,1031,567],[press,1016,587],[press+.065,1014,607],
    [5.53,1014,607],[5.68,1102,571],[5.96,1308,715],
    [7,1303,773],[10.85,1318,770],[11.28,1447,714],[11.75,1324,635],[caught,1298,604]]);
  const [ox,oy] = point([[0,1680,775],[2.08,1670,732],[2.44,1714,560],[3.26,1719,596],
    [4,1691,777],[9.4,1668,772],[10.1,1694,528],[11.07,1672,575],[12.3,1705,737],
    [13,1696,743],[13.48,1698,466],[13.75,1740,615],[14.09,1626,990],[15.4,1650,780]]);
  let hands = arm(sx+117,sy+227,ox,oy,74)+fist(ox,oy,21);
  const grabbing = ease(11.76,caught);
  const pointing = ease(3.1,3.55)-ease(5.75,6.25);
  const hx = mix(px+110*pointing,held.x+37,grabbing);
  const hy = mix(py+depth*17+20*pointing,held.y+6,grabbing);
  hands += arm(sx-113,sy+233,hx,hy,t<6?79:113);
  if(pointing>.001) {
    hands += `<g transform="translate(${hx} ${hy})" fill="#ffb77b">
      <path d="M-37 -36L${-93*pointing} -39a19 19 0 0 0 0 38L-51 1Q-58 25 -44 34Q-31 62 7 53Q48 46 39 -8Q26 -59 -37 -36Z"/>
      <path d="M-48 0L-19 1Q1 3 -6 19M-46 23H-21" stroke-width="5" fill="none"/>
      <path d="M-13 -21Q-62 -16 -47 10Q-39 17 -14 9Q-4 33 8 26" stroke-width="6"/>
    </g>`;
  } else {
    hands += fist(hx,hy,-27);
  }
  el("handSol").innerHTML = hands;
  el("grip").innerHTML = grabbing > .85 ?
    `<g transform="translate(${held.x} ${held.y}) rotate(${held.angle})" fill="#ffb77b" stroke-width="6">
      <path d="M51 -10Q33 -35 -1 -9Q-13 10 23 7Q-7 15 12 27Q44 39 57 9Z"/>
      <path d="M21 7L32 4"/>
    </g>`:"";
}
function bursts(x,y,size,angle=0) {
  if (size<=0) return "";
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})" fill="#ffda4b" stroke-width="5">`+
    [0,45,90,135,180,225,270,315].map((r,i)=>
      `<path transform="rotate(${r})" d="M-5 -75L-15 ${i%2?-121:-146}L10 ${i%2?-135:-151}L5 -77Z"/>`).join("")+"</g>";
}
function shoot() {
  let x=960,y=540,z=1;
  if(t<4) {
    z += .087*ease(0,4); y-=22*ease(0,4);
  } else if(t<5.8) {
    x=1003; y=573; z=1.92+.13*ease(4,4.65)-.08*pulse(press+.04,.12);
  } else if(t<7.47) {
    x=673; y=452; z=1.69+.1*ease(5.8,7.47);
  } else if(t<10.98) {
    x=958; y=527; z=1.28+.3*ease(7.47,9.45)-.43*ease(9.49,10.52);
    y+=16*ease(9.48,10.69);
  } else if(t<16) {
    x=1210+33*ease(12.68,13.78);
    y=529+83*ease(13.39,14.21)-55*ease(14.69,15.68);
    z=1.37+.1*ease(11,12.2)-.045*ease(13.62,14.1);
  } else {
    z=1+.056*ease(16.14,19.8);
    x=960-44*ease(16.14,19.8);
  }
  const shake=Math.max(0,t-thud);
  y+=t>=thud?20*Math.cos(43*shake)*Math.exp(-11*shake):0;
  move("camera",960-x*z,540-y*z,0,z);
}
function draw(seconds) {
  t=seconds;
  line=data.lines.find(l=>t>=l.at && t<l.end);
  const caption=el("caption");
  caption.textContent=line?.text || "";
  caption.style.setProperty("--accent",line?.speaker==="kit"?"#74e5c0":line?.speaker==="sol"?"#ff906b":"#ffd15a");
  const held = fly();
  const jump = pulse(9.63,.19)+pulse(11.36,.18);
  const duck = ease(13.16,13.62)-ease(14.67,15.57);
  const shock = pulse(thud+.065,.12);
  const guest = ease(16.05,16.76);
  const react = ease(18.78,19.04);
  const glance = ease(16.25,16.42)-react;
  const reach = ease(3.1,4.38)-ease(5.64,6.38);
  const kx=461+27*ease(0,1.52)-39*ease(1.6,2.05)-26*jump+70*guest;
  const ky=400-24*jump-18*pulse(3.95,.3)+28*shock+10*glance;
  const sx=1493-116*reach+36*jump+39*duck-30*ease(11.5,12.03)+26*guest;
  const sy=391+35*reach-24*jump+356*duck+28*shock+18*glance;
  const kitLook=1-2*glance;
  const solLook=-1+1.92*ease(13.02,13.38)-1.92*ease(14.16,15.1);
  const lookingDown=ease(.56,.75)-ease(1.65,1.85)+ease(2.93,3.12)-ease(3.76,3.93)
    +ease(7.17,7.38)-ease(10.97,11.12)+ease(11.47,11.98)-ease(12.92,13.12);
  perform("kit",kx,ky,.7*kitLook,kitLook,.52*lookingDown+.77*glance-.45*pulse(11.6,.27),
    6-11*glance-8*pulse(3.79,.3)-11*pulse(9.58,.32)+6*shock,
    t<1.58?"smile":t<3.4?"frown":t<5.7?"gasp":t<9.47?"frown":t<15.9?"gasp":"flat",
    t<1.58?.2:t<7.5?.8:t<15.9?1.3:.3,[.52,2.82,6.83,9.27,12.2,thud,16.29,19.19]);
  perform("sol",sx,sy,.69*solLook,solLook,.68*lookingDown+.73*glance-.9*pulse(11.6,.38)-.91*pulse(13.18,.41),
    -6-7*reach+11*pulse(2.54,.47)+10*jump+15*duck-6*react,
    t<7.8?"smile":t<11.89?"gasp":t<12.89?"smile":t<15.92?"frown":"flat",
    t<7.8?.11:t<12?.97:t<12.8?.32:1.11,[1.7,3.14,5.51,8.95,10.45,13.44,thud,15.78,18.96]);
  perform("guest",-332+478*guest,709-56*guest,.74,1,-.66,3+6*pulse(18.25,.46),
    "flat",.35,[17.24,19.56],1.02);
  const lift=ease(17.5,18.21)-.5*ease(18.58,19.08);
  move("teacup",174+19*lift,217-73*lift,9-13*lift);
  move("steam",Math.sin(t*7)*3,-11*phase(16,19.8));
  arms(kx,ky,sx,sy,held);
  const counts = [[0,"128"],[1.62,"256"],[events.half,"512"],[events.full,"1,024"]];
  const [at,number] = counts.filter(([s])=>t>=s).at(-1);
  const red=number==="1,024";
  el("counterLabel").textContent=t>=10.13?"24 OVER LIMIT":"CUPS";
  el("count").textContent=number;
  el("count").setAttribute("fill",red?"#ff7461":"#99f5c1");
  const pop = at===0?0:pulse(at+.07,.155);
  move("count",951,490,0,1+.06*pop,1+.16*pop);
  const stopped=t>press+.12 && t<events.half;
  el("buttonLabel").textContent=stopped?"OK":"STOP";
  el("button").firstElementChild.setAttribute("fill",stopped?"#119875":"url(#red)");
  el("fx").innerHTML=bursts(1016,627,pulse(press+.054,.135),10)
    +bursts(held.x,held.y,pulse(caught+.05,.14),18)
    +bursts(1815,797,pulse(thud+.045,.15),8)
    +(red && t<11 ? '<path d="M720 319l-34 -49M684 354l-54 -23M1184 319l34 -49M1217 354l54 -23" fill="none" stroke="#fff0ab" stroke-width="17"/>':"");
  shoot();
}
setup();
draw(0);
const clock={t:0};
const timeline=gsap.timeline({paused:true});
timeline.to(clock,{t:data.duration,duration:data.duration,ease:"none",onUpdate:()=>draw(clock.t)});
window.__timelines=window.__timelines || {};
window.__timelines.main=timeline;
