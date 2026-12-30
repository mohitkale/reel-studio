import { monoWav, SERIES_VOICE_RATE as rate } from "@/series/voice";
import type { performancePlan } from "./performance";

export type CafeAudio = Pick<ReturnType<typeof performancePlan>, "duration" | "sounds">;

export function foley({ duration, sounds }: CafeAudio) {
  const track = new Float32Array(Math.ceil(rate * duration));
  let seed = 705;
  const noise = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  function layer(at: number, length: number, sample: (s: number) => number) {
    const start = Math.max(0, Math.round(at * rate));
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

  for (const { at, kind, gain } of sounds) {
    switch (kind) {
      case "meow":
        layer(at,.86,s=>{
          const u=s/.86;
          const phase=2*Math.PI*(415*s+44*(1-Math.cos(Math.PI*u))-42*s*s);
          return .27*gain*Math.sin(Math.PI*u)*(
            Math.sin(phase)+.51*Math.sin(2*phase)+.23*Math.sin(3*phase));
        });
        break;
      case "purr":
        layer(at,.94,s=>.23*gain*Math.sin(Math.PI*s/.94)*
          (.55+.45*Math.cos(6.283*25*s))*(Math.sin(6.283*112*s)+noise()*.22));
        break;
      case "pop":
        layer(at,.16,s=>.44*gain*Math.sin(6.283*(190+1350*s)*s)*Math.exp(-20*s));
        break;
      case "spray":
        steam(at,.45,.65*gain);
        steam(at+.09,.32,.36*gain);
        break;
      case "canopy":
        impact(at,161,.48*gain,23);
        impact(at+.033,326,.21*gain,20);
        steam(at,.22,.44*gain);
        break;
      case "dust":
        steam(at-.03,.16,.45*gain);
        steam(at+.05,.27,.29*gain);
        break;
      case "splash":
        steam(at,.34,.69*gain);
        for(let i=0;i<9;i++) impact(at+i*.041,179+(i*127)%400,.14*gain,36);
        break;
      case "squeak":
        layer(at,.28,s=>.16*gain*Math.sin(Math.PI*s/.28)*
          Math.sin(6.283*(512*s+1.6*Math.sin(s*21))));
        break;
      case "rustle":
        steam(at,.18,.32*gain);
        steam(at+.14,.19,.2*gain);
        break;
      case "count":
        steam(at-.2,.23,.05);
        impact(at,145,.16);
        impact(at,1190,.105,10);
        impact(at+.014,2960,.05,8);
        break;
      case "press":
        impact(at,503,.31,57);
        impact(at+.034,154,.28,31);
        impact(at+.8,443,.086,42);
        break;
      case "ring":
        impact(at,1279,.146,4);
        impact(at,2903,.07,6);
        break;
      case "stack":
        for (let i=0;i<7;i++) impact(at+i*.077,350+i%3*36,.095,35);
        break;
      case "rewind":
        steam(at,.58,.22);
        layer(at,.54,s=>Math.sin(6.283*(1450-1200*s)*s)*Math.sin(Math.PI*s/.54)*.05);
        break;
      case "miss": case "spill": case "throw":
        steam(at-.1,.59,.17);
        break;
      case "catch":
        impact(at,242,.29);
        break;
      case "step":
        impact(at,119,.16*gain,34);
        break;
      case "impact":
        impact(at,76,.42*gain,12);
        impact(at,177,.24*gain,16);
        break;
      case "thud":
        impact(at,76,.47,12);
        impact(at,177,.29,16);
        impact(at+.12,385,.14,22);
        break;
      case "clink":
        impact(at,273,.26*gain,20);
        impact(at,1230,.054*gain,24);
        break;
    }
  }
  return monoWav(track);
}
