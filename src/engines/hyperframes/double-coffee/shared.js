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
function caption(color) {
  const cap=el("caption");
  if(!line?.caption){cap.textContent="";return;}
  const words=line.text.split(/\s+/);
  const chunks=[];
  const max=data.vertical?25:47;
  const limit=Math.ceil(line.text.length/Math.ceil(line.text.length/max))+3;
  for(const word of words){
    if(!chunks.length || chunks.at(-1).length+1+word.length>limit) chunks.push(word);
    else chunks[chunks.length-1]+=" "+word;
  }
  if(chunks.length>1 && chunks.at(-1).length<9){
    const last=chunks.pop();
    if(chunks.at(-1).length+last.length<max+5) chunks[chunks.length-1]+=" "+last;
    else {
      const previous=chunks.pop().split(" ");
      chunks.push(previous.slice(0,-1).join(" "),previous.at(-1)+" "+last);
    }
  }
  const index=Math.floor(phase(line.at,line.end)*line.text.length);
  let cursor=0;
  const phrase=chunks.find(c=>(cursor+=c.length+1)>index) ?? chunks.at(-1);
  cap.textContent=phrase;
  cap.style.setProperty("--accent",color);
}
