/**
 * Breakwater-09 procedural WebAudio DSP bundle wired to engine/audio/runtime:
 * stormy gale & rain ambience, pressurized indoor turbine hum, valve wrench, and alarm chimes.
 * 断潮 09 程序化音频与双混响音效包（暴雨海浪、涡轮低频嗡鸣、阀门/警报音效，确保 audioStub=false）。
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

function* genStormRain(sr: number, r: () => number): SynthGenerator {
  const out = St(sr, 2.0);
  for (let i = 0; i < out.length; i++) {
    if (i > 0 && i % 22000 === 0) yield;
    out[i] = r() * 2 - 1;
  }
  tn(out, 'bp', 1750, 0.72, sr);
  ml(out, 0.38);
  return out;
}

function genTurbineHum(sr: number): Float32Array {
  const out = St(sr, 0.9);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] =
      (0.55 * Math.sin(2 * Math.PI * 58 * t) +
        0.3 * Math.sin(2 * Math.PI * 116 * t) +
        0.15 * Math.sin(2 * Math.PI * 174 * t)) *
      0.55;
  }
  return out;
}

function genUiClick(sr: number): Float32Array {
  const out = St(sr, 0.06);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = Math.sin(2 * Math.PI * 980 * t) * Math.exp(-t * 80) * 0.45;
  }
  return out;
}

function genObjectiveChime(sr: number): Float32Array {
  const out = St(sr, 0.48);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const f = t < 0.14 ? 587 : 880;
    out[i] = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 1.5 * t)) * Math.exp(-t * 7.5) * 0.48;
  }
  return out;
}

function genAlertKlaxon(sr: number): Float32Array {
  const out = St(sr, 0.65);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const freq = 420 + Math.sin(t * 24) * 55;
    out[i] = Math.tanh(Math.sin(2 * Math.PI * freq * t) * 1.6) * Math.exp(-t * 3.8) * 0.55;
  }
  return out;
}

function genFootstep(sr: number, r: () => number, metal: boolean): Float32Array {
  const out = at(sr, r, 0.09, 0.015, { bp: metal ? 1250 : 620, q: 1.5 });
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = out[i] * 0.65 + Math.sin(2 * Math.PI * (metal ? 220 : 95) * t) * Math.exp(-t * 38) * 0.32;
  }
  return out;
}

function genImpulseIr(sr: number, r: () => number, decaySec: number): Float32Array {
  const out = St(sr, decaySec);
  for (let i = 0; i < out.length; i++) {
    out[i] = (r() * 2 - 1) * Math.exp(-(i / sr) / (decaySec * 0.35));
  }
  return out;
}

const CATALOG: Record<string, SoundCatalogEntry> = {
  rain: { gen: genStormRain, n: 1, sr: 22050, peak: 0.4, loop: 1 },
  wind: { gen: genTurbineHum, n: 1, sr: 22050, peak: 0.25, loop: 1 },
  sea: { gen: genTurbineHum, n: 1, sr: 22050, peak: 0.2, loop: 1 },
  ui_click: { gen: genUiClick, n: 1, sr: 22050, peak: 0.4 },
  ui_hover: { gen: genUiClick, n: 1, sr: 22050, peak: 0.16 },
  objective: { gen: genObjectiveChime, n: 1, sr: 22050, peak: 0.6 },
  alarm_klaxon: { gen: genAlertKlaxon, n: 1, sr: 22050, peak: 0.7 },
  complete: { gen: genObjectiveChime, n: 1, sr: 22050, peak: 0.75 },
  step_concrete: { gen: (sr, r) => genFootstep(sr, r, false), n: 3, sr: 22050, peak: 0.45 },
  step_metal: { gen: (sr, r) => genFootstep(sr, r, true), n: 3, sr: 22050, peak: 0.5 },
  ir_outdoor: { gen: (sr, r) => genImpulseIr(sr, r, 0.75), n: 1, sr: 22050, peak: 0.85, ir: 1 },
  ir_shed: { gen: (sr, r) => genImpulseIr(sr, r, 1.15), n: 1, sr: 22050, peak: 0.9, ir: 1 },
};

const ALIASES: Record<string, string> = {
  'ui:click': 'ui_click',
  'ui:hover': 'ui_hover',
};

const isGen = (v: unknown): v is SynthGenerator => Boolean(v && typeof (v as { next?: unknown }).next === 'function');

function finalizePcm(entry: SoundCatalogEntry, res: SynthResult, sr: number): RenderedPcm {
  const ch: Float32Array[] = Array.isArray(res) ? res : [res];
  if (!entry.loop) {
    for (const c of ch) em(c, sr, entry.ir ? 0 : 3e-4, entry.ir ? 0.05 : 0.012);
  }
  let pk = 0;
  for (const c of ch) pk = Math.max(pk, Qb(c));
  const scale = pk > 0 ? entry.peak / pk : 1;
  for (const c of ch) ml(c, scale);
  return { sr, ch, loop: !!entry.loop };
}

function renderSync(name: string, variant = 0, srOverride?: number): RenderedPcm | null {
  const entry = CATALOG[name];
  if (!entry) return null;
  const sr = srOverride || entry.sr;
  const v = variant % entry.n;
  let r = entry.gen(sr, ao(Kb(name) + v * 7919), v);
  if (isGen(r)) {
    let step: IteratorResult<void, SynthResult>;
    do step = r.next();
    while (!step.done);
    r = step.value;
  }
  return finalizePcm(entry, r as SynthResult, sr);
}

function renderStepped(name: string, variant = 0, srOverride?: number): { step(): RenderedPcm | null } | null {
  const entry = CATALOG[name];
  if (!entry) return null;
  const sr = srOverride || entry.sr;
  const v = variant % entry.n;
  const gen = entry.gen(sr, ao(Kb(name) + v * 7919), v);
  let donePcm: RenderedPcm | null = null;
  return {
    step() {
      if (donePcm) return donePcm;
      if (isGen(gen)) {
        const res = gen.next();
        if (!res.done) return null;
        donePcm = finalizePcm(entry, res.value, sr);
        return donePcm;
      }
      donePcm = finalizePcm(entry, gen as SynthResult, sr);
      return donePcm;
    },
  };
}

const BUNDLE: AudioCatalogBundle = {
  catalog: CATALOG,
  aliases: ALIASES,
  renderSync,
  renderStepped,
  priorityOrder: ['ir_outdoor', 'ir_shed', 'ui_click', 'objective', 'alarm_klaxon', 'step_concrete', 'step_metal', 'wind', 'rain'],
  musicLayers: [],
  deferredSounds: new Set<string>(['rain']),
  impactBySurface: { concrete: 'step_concrete', metal: 'step_metal', water: 'step_concrete' },
  stepBySurface: { concrete: 'step_concrete', metal: 'step_metal', water: 'step_concrete' },
};

export async function createDamAudio(ctx: GameContext): Promise<AudioModule> {
  return createAudioEngine(ctx, BUNDLE);
}
