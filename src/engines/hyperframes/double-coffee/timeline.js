setup();
draw(data.offset);
const clock={t:0};
const timeline=gsap.timeline({paused:true});
timeline.to(clock,{t:data.length,duration:data.length,ease:"none",onUpdate:()=>draw(clock.t+data.offset)});
window.__timelines=window.__timelines || {};
window.__timelines.main=timeline;
