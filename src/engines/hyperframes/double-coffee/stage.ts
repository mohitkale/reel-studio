import { releaseProps } from "@/video/prop-motion";
import { VIS_RATE } from "@/series/visemes";
import { duration, rate, type dialogue } from "./dialogue";

export function stage(lines: Awaited<ReturnType<typeof dialogue>>) {
  const press = 4.7;
  const release = 11.2;
  const caught = 12.07;
  const miss = 12.7;
  const props = [
    [1040, 798, -370, -211, -280],
    [1152, 798, -110, -90, -40],
    [1264, 798, 330, -122, 140],
    [1096, 664, -310, -260, -290],
    [1208, 664, 410, -187, 360],
  ].map(([x,y,vx,vy,spin]) => ({
    x: x!, y: y!, vx: vx!, vy: vy!, spin: spin!, width: 102, height: 132,
  }));
  const spill = releaseProps(props, 864, 4);
  const lost = releaseProps([{
    x: 876, y: 664, width: 102, height: 132, vx: 770, vy: -1130, spin: 440,
  }], 994, 2);
  const thud = miss + lost.hits[0]!.tick / lost.fps;
  const events = Object.fromEntries(lines.map(line => [line.key, line.at]));
  return { press, release, caught, miss, thud, spill, lost, events, visRate: VIS_RATE };
}

export function sound(lines: Awaited<ReturnType<typeof dialogue>>, scene: ReturnType<typeof stage>) {
  const track = new Float32Array(rate * duration);
  let seed = 705;
  const noise = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  function layer(at: number, length: number, sample: (s: number) => number) {
    const start = Math.round(at * rate);
    for (let i = 0; i < length * rate && i+start < track.length; i++) {
      track[i+start] = track[i+start]! + sample(i/rate);
    }
  }
  function impact(at: number, freq: number, gain: number, decay = 18) {
    layer(at, 6/decay, s => gain * Math.exp(-decay*s) * (
      Math.sin(6.283*freq*s) + 0.38*Math.sin(6.283*2.38*freq*s)
      + noise() * 0.82 * Math.exp(-92*s)
    ));
  }
  function steam(at: number, length: number, level: number) {
    let filtered = 0;
    layer(at, length, s => {
      filtered = filtered*.77 + noise()*.23;
      return filtered * Math.sin(Math.PI*s/length) * level;
    });
  }

  for (const [i, line] of lines.entries()) {
    if (line.end > (lines[i+1]?.at ?? duration))
      throw new Error("Overlapping performance at " + line.key);
    const power = line.take.reduce((sum, v) => sum + v*v, 0) / line.take.length;
    const volume = Math.min(2.4, .125/Math.sqrt(power));
    track.set(line.take.map(v => v * volume), Math.round(line.at * rate));
  }
  steam(0, 4.74, .019);
  const { press, release, caught, miss, thud, events, spill } = scene;
  for (const at of [1.62, events.half!, events.full!]) {
    steam(at-.38, .44, .075);
    impact(at, 130, .14);
    impact(at, 1190, .096, 9);
    impact(at+.014, 2960, .036, 8);
  }
  impact(press, 503, .25, 57);
  impact(press+.034, 154, .21, 31);
  impact(5.57, 443, .07, 42);
  for (const at of [7.99, 9.64]) {
    for (let i=0; i<6; i++) impact(at+i*.095, 350+i%3*36, .061, 35);
  }
  steam(release-.16,.51,.12);
  let previous = -1;
  for (const hit of spill.hits) {
    const at = release + hit.tick/spill.fps;
    if (at - previous < .06) continue;
    previous = at;
    impact(at, 207+hit.index*64, Math.min(.23,hit.speed*.00033), 20);
    impact(at, 1140+hit.index*79, .038, 24);
  }
  impact(caught, 242, .21);
  steam(miss-.17, .98, .12);
  impact(thud, 76, .39, 12);
  impact(thud, 177, .22, 16);
  impact(thud+.12, 385, .09, 22);
  impact(16.22, 1279, .112, 4);
  impact(16.22, 2903, .05, 6);
  return track.map(v => Math.tanh(v*1.34)*.89);
}
