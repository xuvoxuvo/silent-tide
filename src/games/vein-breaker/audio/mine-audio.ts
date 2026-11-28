/**
 * Vein Breaker procedural WebAudio DSP catalog bundle mapped to engine/audio/runtime.
 * Vein Breaker 程序化矿山音效与混响包（复用通用 5 总线/双卷积混响引擎，0 Saltline 资产耦合）。
 */

import {
  Kb,
  Qb,
  St,
  type RenderedPcm,
  type SoundCatalogEntry,
  type SynthGenerator,
  type SynthResult,
  ao,
  at,
  em,
  ml,
  tn,
} from '../../../engine/audio/dsp-core.js';
import { createAudioEngine } from '../../../engine/audio/runtime.js';
import type { AudioCatalogBundle, AudioModule, GameContext } from '../../../engine/core/types.js';

function genJackhammerFire(sr: number, r: () => number): Float32Array {
  const sec = 0.16;
  const out = at(sr, r, sec, 0.04, { lp: 3200, q: 1.1 });
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const punch = Math.sin(2 * Math.PI * (185 * Math.exp(-t * 28) + 60) * t) * Math.exp(-t * 32);
    out[i] = Math.tanh((punch * 0.9 + out[i] * 0.65) * 1.4);
  }
  return out;
}

function genSeismicBoom(sr: number, r: () => number): Float32Array {
  const sec = 0.85;
  const out = at(sr, r, sec, 0.25, { lp: 460, q: 0.9 });
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const sub = Math.sin(2 * Math.PI * (92 * Math.exp(-t * 5) + 34) * t) * Math.exp(-t * 4.5);
    out[i] = Math.tanh((sub * 1.2 + out[i] * 0.85) * 1.5);
  }
  return out;
}

function genCrystalShatter(sr: number, r: () => number): Float32Array {
  const sec = 0.36;
  const out = at(sr, r, sec, 0.045, { hp: 1200, q: 1.2 });
  const freqs = [1680 + r() * 140, 2410 + r() * 200, 3560 + r() * 260, 4890 + r() * 320];
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let ring = 0;
    for (let m = 0; m < freqs.length; m++) {
      ring += Math.sin(2 * Math.PI * freqs[m] * t) * Math.exp(-t * (14 + m * 5)) * (0.45 / (m + 1));
    }
    out[i] = out[i] * 0.3 + ring;
  }
  return out;
}

function genOreChime(sr: number, _r: () => number, v: number): Float32Array {
  const out = St(sr, 0.22);
  const base = 740 * Math.pow(1.06, v % 6);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] =
      (Math.sin(2 * Math.PI * base * t) + 0.45 * Math.sin(2 * Math.PI * base * 1.5 * t)) * Math.exp(-t * 15) * 0.5;
  }
  return out;
}

function genRockImpact(sr: number, r: () => number): Float32Array {
  const out = at(sr, r, 0.22, 0.05, { bp: 620, q: 1.4 });
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = out[i] * 0.75 + Math.sin(2 * Math.PI * 110 * t) * Math.exp(-t * 32) * 0.4;
  }
  return out;
}

function genPlasmaHum(sr: number): Float32Array {
  const out = St(sr, 0.6);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] =
      (0.55 * Math.sin(2 * Math.PI * 145 * t) +
        0.28 * Math.sin(2 * Math.PI * 290 * t) +
        0.16 * Math.sin(2 * Math.PI * 435 * t)) *
      0.55;
  }
  return out;
}

function* genRainLoop(sr: number, r: () => number): SynthGenerator {
  const out = St(sr, 2.0);
  for (let i = 0; i < out.length; i++) {
    if (i > 0 && i % 22000 === 0) yield;
    out[i] = r() * 2 - 1;
  }
  tn(out, 'bp', 1800, 0.7, sr);
  ml(out, 0.35);
  em(out, sr, 0.08, 0.08);
  return out;
}

function* genCavernRainLoop(sr: number, r: () => number): SynthGenerator {
  const out = St(sr, 2.0);
  for (let i = 0; i < out.length; i++) {
    if (i > 0 && i % 22000 === 0) yield;
    out[i] = r() * 2 - 1;
  }
  tn(out, 'lp', 420, 0.8, sr);
  ml(out, 0.3);
  em(out, sr, 0.08, 0.08);
  return out;
}

function genStep(sr: number, r: () => number, metal = false): Float32Array {
  return at(sr, r, 0.14, 0.038, { bp: metal ? 1400 : 380, q: metal ? 2.4 : 1.1 });
}

function genUiTick(sr: number, freq: number): Float32Array {
  const out = St(sr, 0.07);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 55) * 0.45;
  }
  return out;
}

function* genDroneLoop(sr: number, freq: number): SynthGenerator {
  const n = Math.floor(sr * 4.0);
  const L = St(sr, 4.0);
  const R = St(sr, 4.0);
  for (let i = 0; i < n; i++) {
    if (i > 0 && i % 44100 === 0) yield;
    const t = i / sr;
    const swell = 0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t);
    L[i] = Math.sin(2 * Math.PI * freq * t) * swell * 0.35 + Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.15;
    R[i] = Math.sin(2 * Math.PI * (freq * 1.004) * t) * swell * 0.35 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.12;
  }
  em(L, sr, 0.12, 0.12);
  em(R, sr, 0.12, 0.12);
  return [L, R];
}

function* genPulseMusicLoop(sr: number, bpmFreq: number): SynthGenerator {
  const n = Math.floor(sr * 4.0);
  const L = St(sr, 4.0);
  const R = St(sr, 4.0);
  for (let i = 0; i < n; i++) {
    if (i > 0 && i % 44100 === 0) yield;
    const t = i / sr;
    const gate = Math.pow(Math.max(0, Math.sin(2 * Math.PI * bpmFreq * t)), 4);
    const val = Math.sin(2 * Math.PI * 110 * t) * gate * 0.4;
    L[i] = val;
    R[i] = val * 0.92;
  }
  em(L, sr, 0.08, 0.08);
  em(R, sr, 0.08, 0.08);
  return [L, R];
}

function genIR(sr: number, r: () => number, dur: number, lpHz: number): [Float32Array, Float32Array] {
  const L = St(sr, dur);
  const R = St(sr, dur);
  for (let i = 0; i < L.length; i++) {
    const env = Math.exp((-i / sr) * (3.5 / dur));
    L[i] = (r() * 2 - 1) * env;
    R[i] = (r() * 2 - 1) * env;
  }
  tn(L, 'lp', lpHz, 0.7, sr);
  tn(R, 'lp', lpHz, 0.7, sr);
  return [L, R];
}

const SR = 44100;
const SR_HALF = 22050;

export const MINE_CATALOG: Record<string, SoundCatalogEntry> = {
  ir_outdoor: { gen: (s, r) => genIR(s, r, 0.65, 3200), n: 1, sr: SR, peak: 0.4, ir: 1, boot: 1 },
  ir_shed: { gen: (s, r) => genIR(s, r, 1.35, 1900), n: 1, sr: SR, peak: 0.45, ir: 1, boot: 1 },
  jackhammer_fire: { gen: (s, r) => genJackhammerFire(s, r), n: 3, sr: SR, peak: 0.65, bus: 'near', max: 4, pri: 9, boot: 1 },
  seismic_boom: { gen: (s, r) => genSeismicBoom(s, r), n: 2, sr: SR, peak: 0.85, bus: 'world', max: 3, pri: 10 },
  crystal_shatter: { gen: (s, r) => genCrystalShatter(s, r), n: 3, sr: SR, peak: 0.55, bus: 'world', max: 5, pri: 8 },
  ore_chime: { gen: (s, r, v) => genOreChime(s, r, v), n: 4, sr: SR_HALF, peak: 0.35, bus: 'dry', max: 6, pri: 7 },
  impact_concrete: { gen: (s, r) => genRockImpact(s, r), n: 3, sr: SR_HALF, peak: 0.45, bus: 'world', max: 5, pri: 5 },
  impact_metal: { gen: (s, r) => genCrystalShatter(s, r), n: 2, sr: SR_HALF, peak: 0.42, bus: 'world', max: 4, pri: 5 },
  impact_enemy: { gen: (s, r) => genCrystalShatter(s, r), n: 2, sr: SR_HALF, peak: 0.48, bus: 'world', max: 4, pri: 6 },
  step_concrete: { gen: (s, r) => genStep(s, r, false), n: 3, sr: SR_HALF, peak: 0.25, bus: 'near', max: 2, pri: 3 },
  step_metal: { gen: (s, r) => genStep(s, r, true), n: 3, sr: SR_HALF, peak: 0.28, bus: 'near', max: 2, pri: 3 },
  jump: { gen: (s, r) => genStep(s, r, false), n: 1, sr: SR_HALF, peak: 0.28, bus: 'near', max: 1, pri: 4 },
  land: { gen: (s, r) => genRockImpact(s, r), n: 1, sr: SR_HALF, peak: 0.4, bus: 'near', max: 1, pri: 5 },
  hurt: { gen: (s, r) => genRockImpact(s, r), n: 1, sr: SR_HALF, peak: 0.55, bus: 'near', max: 1, pri: 8 },
  plasma_hum: { gen: (s) => genPlasmaHum(s), n: 1, sr: SR_HALF, peak: 0.32, bus: 'near', loop: 1, max: 1, pri: 6 },
  rain: { gen: (s, r) => genRainLoop(s, r), n: 1, sr: SR_HALF, peak: 0.28, bus: 'amb', loop: 1, max: 1, pri: 9 },
  rain_interior: { gen: (s, r) => genCavernRainLoop(s, r), n: 1, sr: SR_HALF, peak: 0.24, bus: 'amb', loop: 1, max: 1, pri: 9 },
  sea: { gen: (s, r) => genCavernRainLoop(s, r), n: 1, sr: SR_HALF, peak: 0.2, bus: 'amb', loop: 1, max: 1, pri: 4 },
  wind: { gen: (s, r) => genCavernRainLoop(s, r), n: 1, sr: SR_HALF, peak: 0.16, bus: 'amb', loop: 1, max: 1, pri: 3 },
  relay_hum: { gen: (s) => genPlasmaHum(s), n: 1, sr: SR_HALF, peak: 0.2, bus: 'world', loop: 1, max: 2, pri: 2 },
  gull_rotor: { gen: (s) => genPlasmaHum(s), n: 1, sr: SR_HALF, peak: 0.18, bus: 'world', loop: 1, max: 4, pri: 2 },
  hound_servo: { gen: (s) => genPlasmaHum(s), n: 1, sr: SR_HALF, peak: 0.18, bus: 'world', loop: 1, max: 4, pri: 2 },
  gull_fire: { gen: (s, r) => genJackhammerFire(s, r), n: 2, sr: SR_HALF, peak: 0.35, bus: 'world', max: 3, pri: 5 },
  hound_fire: { gen: (s, r) => genRockImpact(s, r), n: 2, sr: SR_HALF, peak: 0.38, bus: 'world', max: 3, pri: 5 },
  gull_die: { gen: (s, r) => genCrystalShatter(s, r), n: 1, sr: SR, peak: 0.6, bus: 'world', max: 2, pri: 7 },
  hound_die: { gen: (s, r) => genSeismicBoom(s, r), n: 1, sr: SR, peak: 0.65, bus: 'world', max: 2, pri: 7 },
  explosion: { gen: (s, r) => genSeismicBoom(s, r), n: 1, sr: SR, peak: 0.85, bus: 'world', max: 2, pri: 10 },
  ui_click: { gen: (s) => genUiTick(s, 880), n: 1, sr: SR_HALF, peak: 0.28, bus: 'dry', max: 2, pri: 9 },
  ui_hover: { gen: (s) => genUiTick(s, 620), n: 1, sr: SR_HALF, peak: 0.14, bus: 'dry', max: 2, pri: 9 },
  objective: { gen: (s, r) => genOreChime(s, r, 4), n: 1, sr: SR, peak: 0.5, bus: 'music', max: 1, pri: 9 },
  objective_all: { gen: (s, r) => genOreChime(s, r, 6), n: 1, sr: SR, peak: 0.6, bus: 'music', max: 1, pri: 9 },
  complete: { gen: (s, r) => genOreChime(s, r, 7), n: 1, sr: SR, peak: 0.65, bus: 'music', max: 1, pri: 10 },
  death: { gen: (s, r) => genSeismicBoom(s, r), n: 1, sr: SR, peak: 0.65, bus: 'music', max: 1, pri: 10 },
  music_drone: { gen: (s) => genDroneLoop(s, 55), n: 1, sr: SR_HALF, peak: 0.3, bus: 'music', loop: 1, music: 1, max: 1, pri: 5 },
  music_ost: { gen: (s) => genPulseMusicLoop(s, 2.0), n: 1, sr: SR_HALF, peak: 0.24, bus: 'music', loop: 1, music: 1, max: 1, pri: 5 },
  music_perc: { gen: (s) => genPulseMusicLoop(s, 4.0), n: 1, sr: SR_HALF, peak: 0.24, bus: 'music', loop: 1, music: 1, max: 1, pri: 5 },
  music_brass: { gen: (s) => genDroneLoop(s, 110), n: 1, sr: SR_HALF, peak: 0.2, bus: 'music', loop: 1, music: 1, max: 1, pri: 5 },
  music_motif: { gen: (s) => genDroneLoop(s, 220), n: 1, sr: SR_HALF, peak: 0.16, bus: 'music', loop: 1, music: 1, max: 1, pri: 5 },
};

const ALIASES: Record<string, string> = {
  shot: 'jackhammer_fire',
  rifle_shot: 'jackhammer_fire',
  step: 'step_concrete',
  impact_water: 'impact_concrete',
  impact_wood: 'impact_concrete',
  impact_glass: 'impact_metal',
  ricochet: 'crystal_shatter',
  reload_magout: 'ui_click',
  reload_magin: 'ui_click',
  reload_bolt: 'ore_chime',
  shell_bounce: 'ore_chime',
  ear_ring: 'crystal_shatter',
  objective_done: 'objective',
  extraction: 'complete',
  enemy_alert: 'hound_fire',
};

const isGen = (v: unknown): v is SynthGenerator => Boolean(v && typeof (v as { next?: unknown }).next === 'function');

function finalizePcm(entry: SoundCatalogEntry, res: SynthResult, sr: number): RenderedPcm {
  const ch: Float32Array[] = Array.isArray(res) ? res : [res];
  if (!entry.loop) {
    for (const buf of ch) em(buf, sr, entry.ir ? 0 : 3e-4, entry.ir ? 0.05 : 0.012);
  }
  let peak = 0;
  for (const buf of ch) peak = Math.max(peak, Qb(buf));
  const scale = peak > 0 ? entry.peak / peak : 1;
  for (const buf of ch) ml(buf, scale);
  return { sr, ch, loop: !!entry.loop };
}

function renderSync(name: string, variant = 0, srOverride?: number): RenderedPcm | null {
  const entry = MINE_CATALOG[name];
  if (!entry) return null;
  const sr = srOverride || entry.sr;
  const v = variant % entry.n;
  let out = entry.gen(sr, ao(Kb(name) + v * 7919), v);
  if (isGen(out)) {
    let step;
    do step = out.next();
    while (!step.done);
    out = step.value;
  }
  return finalizePcm(entry, out, sr);
}

function renderStepped(name: string, variant = 0, srOverride?: number): { step(): RenderedPcm | null } | null {
  const entry = MINE_CATALOG[name];
  if (!entry) return null;
  const sr = srOverride || entry.sr;
  const v = variant % entry.n;
  let out = entry.gen(sr, ao(Kb(name) + v * 7919), v);
  let done: RenderedPcm | null = null;
  return {
    step() {
      if (done) return done;
      if (isGen(out)) {
        const res = out.next();
        if (!res.done) return null;
        out = res.value;
      }
      return (done = finalizePcm(entry, out, sr));
    },
  };
}

export const MINE_AUDIO_BUNDLE: AudioCatalogBundle = {
  catalog: MINE_CATALOG,
  aliases: ALIASES,
  renderSync,
  renderStepped,
  priorityOrder: Object.keys(MINE_CATALOG),
  musicLayers: ['music_drone', 'music_ost', 'music_perc', 'music_brass', 'music_motif'],
  deferredSounds: new Set(['seismic_boom', 'explosion', 'hound_die', 'gull_die', 'complete']),
  impactBySurface: {
    metal: 'impact_metal',
    glass: 'crystal_shatter',
    concrete: 'impact_concrete',
    water: 'impact_concrete',
  },
  stepBySurface: {
    metal: 'step_metal',
    concrete: 'step_concrete',
    water: 'step_concrete',
  },
};

export function createMineAudio(ctx: GameContext): Promise<AudioModule> {
  return createAudioEngine(ctx, MINE_AUDIO_BUNDLE);
}
