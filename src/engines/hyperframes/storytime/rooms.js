// Fixed artwork for two sets. Window light and foreground objects frame the
// playable area. The scene is redrawn from a key, never stretched as a bitmap.
function storyRoom(set,clear=false){
  const kitchen=set==="kitchen";
  const wood=kitchen?"#de9570":"#956565";
  const pots=(x,y,size)=>`<g transform="translate(${x} ${y}) scale(${size})">
    <path d="M-7 0Q-41-79-122-83Q-125-2-7 0M-3-10Q-17-117 110-141Q117-37-3-10" fill="#639e85"/>
    <path d="M-3-7Q-102-122-65-203Q35-167-3-7M11 8Q66-86 139-52Q109 29 11 8" fill="#9abb84"/>
    <path d="M-53-156Q-12-64 2 14M-86-63L0 4L78-107M2 6L95-40" stroke="#537775" stroke-width="5"/>
    <path d="M-68 8H68L49 111Q47 121 3 122T-48 111Z" fill="#d9795c"/>
    <path d="M-48 54Q4 71 49 54M-41 77Q3 95 44 77" stroke="#ffdda1"/>
    <rect x="-79" y="-4" width="158" height="31" rx="10" fill="#f8a365"/>
  </g>`;
  const jars=repeat(4,i=>`<g transform="translate(${1304+i*144} 339)">
    <rect x="-53" y="${-139+i*12}" width="106" height="${138-i*12}" rx="23" fill="#fff4d2"/>
    <rect x="-53" y="${-143+i*12}" width="106" height="21" rx="7" fill="${["#bf7266","#e4aa5a","#7bb2a4","#cb7562"][i]}"/>
    <path d="M-34-42Q0-67 34-42L30-16H-31Z" fill="#ecb97d" stroke="none"/>
    <circle cy="-68" r="19" fill="#feb96d" stroke-width="4"/>
  </g>`);
  const books=repeat(9,i=>`<g transform="translate(${1298+i*57} 334) rotate(${i===7?8:0})">
    <rect x="-25" y="${-140-i%3*22}" width="51" height="${140+i%3*22}" rx="7" fill="${["#d88264","#ffce82","#87aca9","#eee1b5"][i%4]}"/>
    <path d="M-12-112H12M-12-96H12M-12-23H12"/></g>`);
  return `<defs>
    <linearGradient id="wall32" x2=".26" y2="1">
      <stop stop-color="${kitchen?"#ffe5bb":"#adacc2"}"/><stop offset="1" stop-color="${kitchen?"#f8c59b":"#efd2b3"}"/>
    </linearGradient>
    <linearGradient id="dawn32" x2="0" y2="1">
      <stop stop-color="#85cdd9"/><stop offset=".85" stop-color="#fff2cb"/>
    </linearGradient>
    <pattern id="checks32" width="142" height="122" patternUnits="userSpaceOnUse">
      <rect width="142" height="122" rx="9" fill="#b7d5c1" stroke="#fff4d5" stroke-width="7"/>
      <path d="M4 107Q4 116 18 116H122" stroke="#84b3a6" stroke-width="5"/>
    </pattern>
    <pattern id="paper32" width="67" height="97" patternUnits="userSpaceOnUse">
      ${repeat(26,i=>`<circle cx="${(i*147.47)%67}" cy="${(i*53.63)%97}" r="${.7+i%4*.28}" fill="#582851" stroke="none"/>`)}
    </pattern>
  </defs>
  <rect x="-500" y="-400" width="3000" height="2200" fill="url(#wall32)" stroke="none"/>
  <g stroke="#79535a" stroke-width="7">
    ${kitchen?'<rect y="475" width="1920" height="400" fill="url(#checks32)"/>':
      '<path d="M0 460H1920V830H0Z" fill="#8a8ba6"/><path d="M0 470H1920" stroke="#ffd09e" stroke-width="16"/>'}
    <path d="M0 813H1920V1080H0Z" fill="${wood}"/>
    <rect x="-10" y="778" width="1950" height="50" rx="8" fill="#ffe8b9"/>
    <path d="M0 881H1920M282 874V1080M1656 874V1080M100 921H175M1764 921H1841" stroke-width="14"/>
    <rect x="74" y="-62" width="624" height="710" rx="25" fill="#ffedc8"/>
    <rect x="106" y="-50" width="558" height="657" rx="14" fill="url(#dawn32)"/>
    <g stroke="none">
      <circle cx="359" cy="216" r="93" fill="#fff3ba"/>
      <path d="M106 420Q136 318 208 370Q311 272 337 412Q470 271 527 420Q604 327 664 391V601H106Z" fill="#a8c89d"/>
      <path d="M106 511Q189 418 243 500Q345 358 437 512Q513 402 664 486V604H106Z" fill="#6eac9d"/>
      <path d="M106 74L350-12H525L106 320ZM513 0H599L107 423V361Z" fill="#fffff0" opacity=".38"/>
    </g>
    <path d="M378-8V606M105 302H665" stroke-width="31" stroke="#fff2d4"/>
    <rect x="41" y="613" width="695" height="44" rx="13" fill="#fff1ce"/>
    <path d="M-20-38H304Q245 189 94 286L180 668L-24 690" fill="${kitchen?"#f49d74":"#baa2b3"}"/>
    <path d="M71-11Q68 174 9 253M184 13Q173 165 84 251M56 329L84 653" stroke="#fff3be" stroke-width="19"/>
    ${pots(266,504,.88)}
    <path d="M1263 324V452L1392 324M1780 324V452L1650 324" fill="${wood}"/>
    ${kitchen?jars:books}
    <rect x="1209" y="335" width="651" height="42" rx="9" fill="${wood}"/>
    <path d="M1228 347H1842" stroke="#ffdaa0"/>
    ${kitchen&&clear?"":kitchen?`
      <path d="M1432 379V426Q1406 478 1374 447M1599 379V426Q1571 473 1546 450M1762 379V426Q1740 470 1712 452" stroke-width="9"/>
      ${repeat(3,i=>`<g transform="translate(${1404+i*163} 473) rotate(${i===1?-9:12})">
        <path d="M-35-32Q-62-78-83-38T-36-5" stroke-width="14"/>
        <path d="M-48-35H51V31Q51 52 0 54T-48 31Z" fill="${["#f5b254","#fff3cc","#e68a72"][i]}"/>
        <path d="M-46 13H50" stroke="#ffffff" opacity=".5"/>
      </g>`)}
      <path d="M1526 764Q1507 551 1622 579L1711 640Q1735 534 1810 655L1819 764Z" fill="#e1ac70"/>
      <rect x="1474" y="641" width="400" height="136" rx="44" fill="#7bb3a8"/>
      <path d="M1508 690Q1514 668 1544 668H1695" stroke="#d4e9c9" stroke-width="12"/>
      <circle cx="1797" cy="711" r="25" fill="#ffefca"/><path d="M1797 711L1805 696"/>`:
      `${pots(1724,623,1.27)}<path d="M1302 774V648L1451 479" stroke-width="19"/>
       <path d="M1444 443Q1540 450 1536 563L1363 511Q1390 438 1444 443" fill="#ffba55"/>`}
  </g>
  <path d="M0 0H1920V1080H0Z" fill="#fff1dd" stroke="none" opacity=".28"/>
  <path d="M200 0H470L1665 1080H997ZM550 0H613L1913 1080H1813Z" fill="#fffcdf" stroke="none" opacity=".24"/>`;
}

function storyWideRoom(set){
  return `<g transform="translate(0 36) scale(1 .72)">${storyRoom(set)}</g>
    <g stroke-width="6" stroke="#976363">
      <path d="M0 618H1920V817H0Z" fill="${set==="kitchen"?"#f1a881":"#be8e75"}"/>
      ${repeat(8,i=>`<g transform="translate(${i*240} 635)">
        <rect x="8" width="224" height="139" rx="9" fill="${set==="kitchen"?"#ffcf9c":"#ddb093"}"/>
        <rect x="91" y="19" width="56" height="11" rx="5" fill="#ffe2af"/>
      </g>`)}
      <path d="M0 793H1920V1080H0Z" fill="#f8d6a2"/>
      <path d="M0 818H1920M0 890H1920M0 994H1920" stroke="#dfac88"/>
      ${repeat(10,i=>`<path d="M${i*240-120} 793L${i*333-538} 1080" stroke="#dfac88"/>`)}
      <path d="M0 793H1920" stroke-width="11"/>
    </g><rect width="1920" height="1080" stroke="none" fill="#fff3d8" opacity=".18"/>`;
}

function storyBed(counter,mirror,quiet){
  const price=(counter.price??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const angle=11+(quiet?0:Math.sin(9*t)*Math.exp(-1.35*t)*13);
  return '<g transform="translate(1480 668)" stroke="#34243b" stroke-width="9">'+
    '<ellipse cx="6" cy="109" rx="313" ry="25" stroke="none" fill="#a95946" opacity=".27"/>'+
    '<path d="M-300 8Q-326-90-245-117L-235-191Q-231-218-199-202L-122-153Q-3-176 120-153L207-208Q238-222 238-180L248-111Q319-86 301 14Z" fill="#45bdb4"/>'+
    '<path d="M-212-143L-209-180L-161-150M174-149L213-178V-137" fill="#ffc997" stroke-width="6"/>'+
    '<ellipse cy="-15" rx="277" ry="106" fill="#177b82"/>'+
    '<path d="M-260 7Q-213-94-109-68Q-43-94 48-73Q186-103 270-8L260 48H-260Z" fill="#fff1bc"/>'+
    '<path d="M-146-32Q-103-58-29-40M97-30L147-22" stroke="#e0b87b" stroke-width="7"/>'+
    '<path d="M-315-9Q-324-80-246-50Q-109 40 39 21Q161 13 244-51Q304-90 315-13L299 53C286 163-278 161-303 54Z" fill="#34aaa7"/>'+
    '<path d="M-287 40Q-296-1-298-22M-266 61Q-55 151 261 64" stroke="#b5f2cc" stroke-width="6" stroke-dasharray="11 16" fill="none"/>'+
    '<g transform="translate(-51 81)" fill="#fff0bd" stroke="none"><path d="M-27-3Q0-43 27-3Q39 20 2 13Q-37 21-27-3"/><ellipse cx="-35" cy="-25" rx="10" ry="13"/><ellipse cy="-40" rx="11" ry="15"/><ellipse cx="33" cy="-26" rx="10" ry="13"/></g>'+
    (price?'<g transform="translate(177 -52) rotate('+angle+')"><path d="M0-24Q-39 21 2 46Q38 22 0-24Z" fill="none" stroke-width="7"/>'+
    '<path d="M-87 63L-24 13H24L91 63V146Q91 162 76 162H-69Q-87 162-87 146Z" fill="#ffca48"/>'+
    '<circle cy="41" r="7" fill="#fff4cb" stroke-width="6"/>'+
    '<text text-anchor="middle" y="133" font-family="Arial" transform="scale('+(mirror?-1:1)+' 1)" font-size="'+Math.min(77,225/counter.price.length)+'" font-weight="900" stroke="none" fill="#31223a">'+price+'</text></g>':'')+'</g>';
}
