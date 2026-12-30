// Glimpse series sound library: deterministic synth instruments, two buses (music ducks, SFX doesn't), WAV writer.
// Episode score scripts:  import { score } from "../../kit/tools/audio.mjs";  const A = score(durationSeconds);
//   A.music(() => { A.pad(...); A.motif(...) })   A.sfx(() => { A.notif(t); A.stamp(t) })   A.finish("assets/audio")
// SIGNATURE MOTIF (series identity): A4 -> E5 -> D5 (MIDI 69, 76, 74). Use A.motif(t, style) everywhere.
import { writeFileSync } from "node:fs";

export function score(DURATION) {
  const SR = 44100, DUR = Math.ceil((DURATION + 0.1) * 10) / 10, N = Math.round(SR * DUR);
  const mk = () => ({ L: new Float32Array(N), R: new Float32Array(N), SEND: new Float32Array(N) });
  const MUS = mk(), FX = mk(); let B = MUS;
  let seed = 0x5eed1234;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const noise = () => rnd() * 2 - 1;
  const add = (i, v, pan = 0, send = 0) => { if (i < 0 || i >= N) return; B.L[i] += v * Math.cos((pan + 1) * Math.PI / 4); B.R[i] += v * Math.sin((pan + 1) * Math.PI / 4); B.SEND[i] += v * send; };
  const S = (t) => Math.round(t * SR);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const A = { SR, DUR, rnd, mtof };

  A.music = (fn) => { const p = B; B = MUS; fn(); B = p; };
  A.sfx = (fn) => { const p = B; B = FX; fn(); B = p; };

  A.kick = (t, g = 1, len = 0.45) => { const s0 = S(t); let ph = 0; for (let i = 0; i < S(len); i++) { const x = i / SR; ph += (2 * Math.PI * (45 + 140 * Math.exp(-x * 28))) / SR; add(s0 + i, (Math.tanh(Math.sin(ph) * 2.2) * Math.exp(-x * 7.5) + (i < 90 ? noise() * 0.5 * (1 - i / 90) : 0)) * 0.8 * g); } };
  A.boom = (t, g = 1, len = 2.6) => { const s0 = S(t); let ph = 0; for (let i = 0; i < S(len); i++) { const x = i / SR; ph += (2 * Math.PI * (30 + 90 * Math.exp(-x * 9))) / SR; add(s0 + i, Math.tanh(Math.sin(ph) * 3) * Math.exp(-x * 1.5) * 0.9 * g, 0, 0.08); } };
  A.hat = (t, g = 1, open = false, pan = 0.25) => { const s0 = S(t); let hp = 0, prev = 0; for (let i = 0; i < S(open ? 0.22 : 0.05); i++) { const x = i / SR, n = noise(); hp = 0.6 * (hp + n - prev); prev = n; add(s0 + i, hp * Math.exp(-x * (open ? 14 : 70)) * 0.28 * g, pan); } };
  A.tick = (t, g = 1, pan = 0, f = 2400) => { const s0 = S(t); for (let i = 0; i < S(0.03); i++) { const x = i / SR; add(s0 + i, (Math.sin(2 * Math.PI * f * x) * 0.6 + noise() * 0.4) * Math.exp(-x * 220) * 0.35 * g, pan, 0.1); } };
  A.pop = (t, g = 1) => { const s0 = S(t); let lp = 0; for (let i = 0; i < S(0.18); i++) { const x = i / SR; lp += 0.5 * (noise() - lp); add(s0 + i, (lp * 0.7 + Math.sin(2 * Math.PI * (900 - 3000 * x) * x) * 0.5) * Math.exp(-x * 30) * 0.8 * g, 0, 0.4); } };
  A.bell = (t, midi, g = 1, pan = 0, len = 1.6, detune = 0) => { const s0 = S(t), f = mtof(midi); for (let i = 0; i < S(len); i++) { const x = i / SR, w = 1 + detune * Math.sin(x * 9); const v = Math.sin(2 * Math.PI * f * w * x) + 0.45 * Math.sin(2 * Math.PI * f * 2.76 * x) * Math.exp(-x * 5) + 0.2 * Math.sin(2 * Math.PI * f * 5.4 * x) * Math.exp(-x * 9); add(s0 + i, v * Math.exp(-x * 2.6) * Math.min(1, i / 30) * 0.2 * g, pan, 0.55); } };
  A.pluck = (t, midi, g = 1, pan = 0, len = 0.6) => { const s0 = S(t), f = mtof(midi); let ph = 0; for (let i = 0; i < S(len); i++) { const x = i / SR; ph += (2 * Math.PI * f * (1 + 0.6 * Math.exp(-x * 40))) / SR; add(s0 + i, (Math.sin(ph) + 0.35 * Math.sin(2 * ph) * Math.exp(-x * 20)) * Math.exp(-x * 9) * Math.min(1, i / 60) * 0.35 * g, pan, 0.35); } };
  A.whoosh = (tEnd, len = 0.5, g = 1, rise = true) => { const s0 = S(tEnd - len); let b1 = 0, b2 = 0; for (let i = 0; i < S(len + 0.15); i++) { const x = i / S(len), p = Math.min(1, x), fc = rise ? 300 + 5000 * p * p : 5000 - 4500 * p, k = Math.min(0.99, (2 * Math.PI * fc) / SR); b1 += k * (noise() - b1); b2 += k * (b1 - b2); add(s0 + i, (b1 - b2) * (x < 1 ? Math.pow(p, 2.2) : Math.exp(-(x - 1) * 25)) * 1.1 * g, Math.sin(p * Math.PI * 2) * 0.6, 0.3); } };
  A.riser = (t0, t1, g = 1, m0 = 57, m1 = 81) => { const s0 = S(t0); let ph = 0, ph2 = 0; for (let i = 0; i < S(t1 - t0); i++) { const p = i / S(t1 - t0), f = mtof(m0 + (m1 - m0) * p * p); ph += (2 * Math.PI * f) / SR; ph2 += (2 * Math.PI * f * 1.007) / SR; add(s0 + i, ((((ph / Math.PI) % 2) - 1) + (((ph2 / Math.PI) % 2) - 1)) * 0.05 * p * p * g, Math.sin(p * 20) * 0.4, 0.3); } };
  A.pad = (t0, t1, midis, g = 1, atk = 0.6, rel = 0.8, cut = 0.025) => { const s0 = S(t0), len = t1 - t0, n = S(len + rel); midis.forEach((m, k) => { const f = mtof(m); let ph = 0, ph2 = 0, lp = 0; for (let i = 0; i < n; i++) { const x = i / SR; ph += (2 * Math.PI * f) / SR; ph2 += (2 * Math.PI * f * 1.004) / SR; lp += cut * ((((ph / Math.PI) % 2) - 1 + ((ph2 / Math.PI) % 2) - 1) * 0.5 - lp); const env = Math.min(1, x / atk) * (x > len ? Math.max(0, 1 - (x - len) / rel) : 1); add(s0 + i, lp * env * 0.1 * g, (k / Math.max(1, midis.length - 1) - 0.5) * 0.9, 0.3); } }); };
  A.drone = (t0, t1, midi, g = 1, atk = 1.5, rel = 1.2) => { const s0 = S(t0), len = t1 - t0, n = S(len + rel), f = mtof(midi); let ph = 0, ph2 = 0; for (let i = 0; i < n; i++) { const x = i / SR; ph += (2 * Math.PI * f) / SR; ph2 += (2 * Math.PI * f * 2.003) / SR; const env = Math.min(1, x / atk) * (x > len ? Math.max(0, 1 - (x - len) / rel) : 1) * (0.85 + 0.15 * Math.sin(x * 1.3)); add(s0 + i, (Math.sin(ph) * 0.7 + Math.sin(ph2) * 0.2) * env * 0.22 * g, 0, 0.2); } };
  A.stab = (t, midis, len, g = 1) => midis.forEach((m, k) => { const s0 = S(t), f = mtof(m); let ph = 0, ph2 = 0, lp = 0; const pan = (k / Math.max(1, midis.length - 1) - 0.5) * 1.2; for (let i = 0; i < S(len); i++) { const x = i / SR; ph += (2 * Math.PI * f) / SR; ph2 += (2 * Math.PI * f * 1.006) / SR; lp += (0.03 + 0.3 * Math.exp(-x * 5)) * ((((ph / Math.PI) % 2) - 1 + ((ph2 / Math.PI) % 2) - 1) * 0.5 - lp); add(s0 + i, lp * Math.min(1, i / 200) * Math.exp(-x * 1.5) * 0.22 * g, pan, 0.6); } });
  A.crash = (t, g = 1) => { const s0 = S(t); let hp = 0, prev = 0; for (let i = 0; i < S(2.2); i++) { const x = i / SR, n = noise(); hp = 0.8 * (hp + n - prev); prev = n; add(s0 + i, hp * Math.exp(-x * 2.2) * 0.35 * g, (rnd() - 0.5) * 0.8, 0.4); } };
  A.hum = (t0, t1, g = 1) => { const s0 = S(t0); let lp = 0; for (let i = 0; i < S(t1 - t0); i++) { const x = i / SR, p = i / S(t1 - t0); lp += 0.01 * (noise() - lp); add(s0 + i, (lp * 3 + Math.sin(2 * Math.PI * 55 * x) * 0.15) * Math.min(1, p * 4, (1 - p) * 4) * 0.5 * g, 0, 0.1); } };

  // ---- trailer / groove kit ----
  A.clap = (t, g = 1) => { const s0 = S(t); let lp = 0, hp = 0, prev = 0; for (let i = 0; i < S(0.28); i++) { const x = i / SR, b = x < 0.03 ? Math.exp(-((x % 0.01) * 400)) : Math.exp(-(x - 0.03) * 18), n = noise(); hp = 0.92 * (hp + n - prev); prev = n; lp += 0.35 * (hp - lp); add(s0 + i, lp * b * 0.9 * g, 0, 0.3); } };
  A.bass = (t, midi, len, g = 1) => { const s0 = S(t), f = mtof(midi); let ph = 0, ph2 = 0, lp = 0; for (let i = 0; i < S(len); i++) { const x = i / SR; ph += (2 * Math.PI * f) / SR; ph2 += (2 * Math.PI * f * 0.5) / SR; lp += (0.05 + 0.2 * Math.exp(-x * 12)) * ((((ph / Math.PI) % 2) - 1) - lp); const env = Math.min(1, i / 100) * (x > len - 0.02 ? Math.max(0, (len - x) / 0.02) : 1); add(s0 + i, (lp * 0.75 + Math.sin(ph2) * 0.5) * env * 0.5 * g); } };
  A.tom = (t, g = 1, f0 = 110) => { const s0 = S(t); let ph = 0; for (let i = 0; i < S(0.5); i++) { const x = i / SR; ph += (2 * Math.PI * (f0 + f0 * 0.8 * Math.exp(-x * 18))) / SR; add(s0 + i, Math.tanh(Math.sin(ph) * 1.8) * Math.exp(-x * 7) * 0.6 * g, 0, 0.25); } };
  A.braam = (t, midis, len = 2.4, g = 1) => midis.forEach((m, k) => { const s0 = S(t), f = mtof(m); let p1 = 0, p2 = 0, p3 = 0, lp = 0; for (let i = 0; i < S(len); i++) { const x = i / SR; p1 += (2 * Math.PI * f) / SR; p2 += (2 * Math.PI * f * 1.008) / SR; p3 += (2 * Math.PI * f * 0.994) / SR; const saw = ((((p1 / Math.PI) % 2) - 1) + (((p2 / Math.PI) % 2) - 1) + (((p3 / Math.PI) % 2) - 1)) / 3; lp += (0.01 + 0.09 * Math.min(1, x * 3) * Math.exp(-x * 1.2)) * (saw - lp); add(s0 + i, Math.tanh(lp * 2.5) * Math.min(1, i / 300) * Math.exp(-x * 0.9) * 0.3 * g, (k % 2 ? 0.3 : -0.3), 0.4); } });
  A.impact = (t, g = 1) => { A.boom(t, 0.9 * g, 2.6); A.kick(t, 0.9 * g, 0.6); A.crash(t, 0.45 * g); };
  A.reverse = (tEnd, len = 1.2, g = 1) => { const s0 = S(tEnd - len); let hp = 0, prev = 0; for (let i = 0; i < S(len); i++) { const p = i / S(len), n = noise(); hp = 0.85 * (hp + n - prev); prev = n; add(s0 + i, hp * Math.pow(p, 3) * 0.5 * g, Math.sin(p * 8) * 0.3, 0.5); } };
  // beat grid helper: every beat k from t0 (inclusive) to t1 (exclusive), returns [time, beatIndexFrom0]
  A.beats = (bpm, t0, t1, sub = 1) => { const b = 60 / bpm / sub, out = []; for (let k = Math.ceil(t0 / b - 1e-6); k * b < t1 - 1e-6; k++) out.push([k * b, k]); return out; };

  // ---- arrangement helpers (shared by every episode) ----
  // PROG: [[bassMidi, [chord midis]], ...] one chord per bar. lv: 0 none, 1 light, 2 groove, 3 full.
  A.PROG = { Am: [[33, [57, 60, 64]], [29, [57, 60, 65]], [36, [55, 60, 64]], [31, [55, 59, 62]]], dark: [[33, [57, 60, 64]], [29, [56, 60, 65]], [28, [56, 59, 64]], [33, [57, 60, 64]]], warm: [[29, [57, 60, 65]], [36, [55, 60, 64]], [33, [57, 60, 64]], [31, [55, 59, 62]]] };
  A.groove = (bpm, t0, t1, lv, prog = A.PROG.Am, gain = 1) => {
    const BT = 60 / bpm, BAR = BT * 4, ch = (t) => prog[Math.floor(t / BAR + 1e-6) % prog.length];
    for (const [t, k] of A.beats(bpm, t0, t1)) {
      const c = ch(t), bi = k % 4;
      if (lv >= 1 && (lv >= 2 || bi % 2 === 0)) A.kick(t, (lv >= 3 ? 0.95 : 0.7) * gain);
      if (lv >= 2 && (bi === 1 || bi === 3)) A.clap(t, (lv >= 3 ? 0.65 : 0.45) * gain);
      if (lv >= 1) A.hat(t + BT / 2, (lv >= 2 ? 0.7 : 0.45) * gain, false, 0.25);
      if (lv >= 3) { A.hat(t + BT / 4, 0.25 * gain, false, -0.3); A.hat(t + (3 * BT) / 4, 0.25 * gain, false, -0.3); }
      if (lv >= 1) { A.bass(t + 0.02, c[0], BT * 0.45, (lv >= 2 ? 0.8 : 0.55) * gain); if (lv >= 2) A.bass(t + BT / 2, c[0], BT * 0.42, 0.6 * gain); }
      if (lv >= 2) { A.pluck(t, c[1][k % 3] + 12, 0.14 * gain, -0.35, 0.25); A.pluck(t + BT / 2, c[1][(k + 1) % 3] + 24, 0.1 * gain, 0.35, 0.22); }
    }
  };
  A.pads = (bpm, t0, t1, gain = 0.7, prog = A.PROG.Am, oct = 0, cut = 0.025) => {
    const BAR = (60 / bpm) * 4;
    for (let t = Math.floor(t0 / BAR) * BAR; t < t1 - 1e-6; t += BAR) { const a = Math.max(t, t0), b = Math.min(t + BAR, t1); if (b - a > 0.05) A.pad(a, b - 0.02, prog[Math.floor(t / BAR + 1e-6) % prog.length][1].map((m) => m + oct), gain, 0.15, 0.25, cut); }
  };
  // SFX cue mapper for compositions/sfx/<id>.json entries [t, type, gain, dur?]
  A.cue = (t, type, g = 1, d = 0.5) => {
    g = Math.min(1.3, Math.max(0.1, g));
    switch (type) {
      case "whoosh": A.whoosh(t + 0.25, 0.4, 0.55 * g); break;
      case "swoosh-down": A.whoosh(t + 0.3, 0.5, 0.5 * g, false); break;
      case "pop": A.pop(t, 0.32 * g); break;
      case "notif": A.notif(t, 0.45 * g); break;
      case "stamp": A.stamp(t, 0.9 * g); break;
      case "cash": A.cash(t, 0.7 * g); break;
      case "flip": A.flip(t, 0.9 * g); break;
      case "impact": A.boom(t, 0.6 * g, 2.0); A.crash(t, 0.2 * g); break;
      case "bell": case "chime": A.bell(t, 84, 0.5 * g, 0, 1.4); break;
      case "type": A.type(t, Math.min(4, d), 0.7 * g); break;
      default: A.pop(t, 0.25 * g);
    }
  };

  // ---- signature + story SFX ----
  A.motif = (t, style = "box", g = 1) => {
    const M = [69, 76, 74], gap = style === "big" ? 0.32 : 0.26;
    M.forEach((m, i) => {
      if (style === "box") A.bell(t + i * gap, m + 12, 0.9 * g, (i - 1) * 0.3, 1.8);
      else if (style === "broken") A.bell(t + i * gap * 1.2, m + 12 - (i === 2 ? 0.6 : 0), 0.8 * g, (i - 1) * 0.3, 1.6, 0.012 * (i + 1));
      else if (style === "low") A.pad(t + i * gap * 2, t + i * gap * 2 + 1.6, [m - 24, m - 12], 1.4 * g, 0.4, 1.4);
      else { A.bell(t + i * gap, m + 12, 1.0 * g, (i - 1) * 0.35, 2.6); A.pluck(t + i * gap, m, 0.6 * g, (i - 1) * 0.35, 1.2); }
    });
  };
  A.shutter = (t, g = 1) => { [0, 0.045].forEach((o, k) => { const s0 = S(t + o); let hp = 0, prev = 0; for (let i = 0; i < S(0.06); i++) { const x = i / SR, n = noise(); hp = 0.75 * (hp + n - prev); prev = n; add(s0 + i, (hp * 0.9 + Math.sin(2 * Math.PI * (k ? 1800 : 1300) * x) * 0.4) * Math.exp(-x * 90) * 0.7 * g, k ? 0.15 : -0.15, 0.2); } }); };
  A.notif = (t, g = 1, hi = 0) => { A.bell(t, 88 + hi, 0.55 * g, 0.2, 0.5); A.bell(t + 0.09, 93 + hi, 0.45 * g, 0.2, 0.6); };
  A.stamp = (t, g = 1) => { A.boom(t, 0.5 * g, 0.9); const s0 = S(t); let lp = 0; for (let i = 0; i < S(0.12); i++) { const x = i / SR; lp += 0.3 * (noise() - lp); add(s0 + i, lp * Math.exp(-x * 40) * 1.4 * g, 0, 0.3); } };
  A.cash = (t, g = 1) => { A.bell(t, 84, 0.5 * g); A.bell(t + 0.08, 91, 0.4 * g); A.tick(t, 0.5 * g, 0.2, 3500); };
  A.slice = (t, g = 1) => { A.whoosh(t, 0.18, 0.7 * g, false); A.bell(t, 96, 0.35 * g, 0.4, 0.9, 0.02); };
  A.errBeep = (t, g = 1) => [0, 0.16].forEach((o) => { const s0 = S(t + o); let ph = 0; for (let i = 0; i < S(0.12); i++) { const x = i / SR; ph += (2 * Math.PI * 196) / SR; add(s0 + i, (Math.sign(Math.sin(ph)) * 0.5 + Math.sin(ph * 1.06) * 0.5) * Math.exp(-x * 14) * 0.22 * g, 0, 0.1); } });
  A.alarm = (t0, t1, g = 1) => { const s0 = S(t0); let ph = 0; for (let i = 0; i < S(t1 - t0); i++) { const x = i / SR, f = Math.floor(x * 3.2) % 2 ? 660 : 880; ph += (2 * Math.PI * f) / SR; add(s0 + i, Math.sin(ph) * 0.12 * g * Math.min(1, x * 20, (t1 - t0 - x) * 10), 0, 0.15); } };
  A.flip = (t, g = 1) => { A.tick(t, 1.2 * g, -0.1, 1600); A.tick(t + 0.11, 0.9 * g, 0.1, 1200); };
  A.tap = (t, g = 1) => { A.pop(t, 0.5 * g); A.tick(t, 0.8 * g, 0, 1700); };
  A.type = (t, d, g = 1) => { for (let k = 0; k * 0.065 < d; k++) A.tick(t + k * 0.065, 0.3 * g * (0.7 + 0.3 * rnd()), (rnd() - 0.5) * 0.4, 2600 + rnd() * 900); };
  A.scribble = (t, d, g = 1) => { const s0 = S(t); let b1 = 0, b2 = 0; for (let i = 0; i < S(d); i++) { const x = i / SR, k = 0.35; b1 += k * (noise() - b1); b2 += k * (b1 - b2); const am = 0.5 + 0.5 * Math.sin(x * 2 * Math.PI * 7) ** 2; add(s0 + i, (b1 - b2) * am * Math.min(1, x * 20, (d - x) * 20) * 0.5 * g, -0.1, 0.05); } };
  A.heartbeat = (t, g = 1) => { A.kick(t, 0.7 * g, 0.3); A.kick(t + 0.22, 0.5 * g, 0.3); };

  // hard silence windows (applied to both buses after reverb): A.mute(t0, t1) for dramatic stops
  const MUTES = []; A.mute = (t0, t1, fade = 0.03) => MUTES.push([t0, t1, fade]);
  // reverb + soft clip + normalise; music bus gets a fade-out tail
  A.finish = (dir, fadeFrom = DUR - 1.5, trim = {}) => {
    const out = (bus, file, fade, gain = 1) => {
      const { L, R, SEND } = bus;
      const combs = [1557, 1617, 1491, 1422].map((d) => ({ d, buf: new Float32Array(d), i: 0, fb: 0.78 })), aps = [225, 556].map((d) => ({ d, buf: new Float32Array(d), i: 0 }));
      for (let n = 0; n < N; n++) { let x = SEND[n], acc = 0; for (const c of combs) { const y = c.buf[c.i]; c.buf[c.i] = x + y * c.fb; c.i = (c.i + 1) % c.d; acc += y; } acc *= 0.25; for (const a of aps) { const b = a.buf[a.i]; const y = -acc + b; a.buf[a.i] = acc + b * 0.5; a.i = (a.i + 1) % a.d; acc = y; } L[n] += acc * 0.6; R[n] += acc * 0.55; }
      for (const [m0, m1, f] of MUTES) for (let n = Math.max(0, S(m0 - f)); n < Math.min(N, S(m1)); n++) { const k = n < S(m0) ? (S(m0) - n) / S(f) : 0; L[n] *= k; R[n] *= k; }
      let peak = 0;
      for (let n = 0; n < N; n++) { const tail = fade && n > S(fade) ? Math.max(0, 1 - (n - S(fade)) / S(DUR - fade)) : 1; L[n] = Math.tanh(L[n] * 1.2) * tail; R[n] = Math.tanh(R[n] * 1.2) * tail; peak = Math.max(peak, Math.abs(L[n]), Math.abs(R[n])); }
      const norm = 0.89 * gain / Math.max(1e-6, peak), buf = Buffer.alloc(44 + N * 4);
      buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
      buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
      for (let n = 0; n < N; n++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[n] * norm)) * 32767), 44 + n * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[n] * norm)) * 32767), 46 + n * 4); }
      writeFileSync(`${dir}/${file}`, buf); console.log("wrote", `${dir}/${file}`, DUR + "s", "peak", peak.toFixed(2));
    };
    out(MUS, "music.wav", fadeFrom, trim.music); out(FX, "sfx.wav", 0, trim.sfx);
  };
  return A;
}
