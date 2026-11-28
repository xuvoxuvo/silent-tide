/**
 * Reusable 44.1kHz procedural DSP primitives: PRNG, biquad filters, envelopes, synthesis building blocks & loopers.
 * 可复用离线声波合成 DSP 内核：确定性 PRNG、二阶 IIR/时变滤波器、包络、模态共振、粒子噪声与无缝循环。
 */

export type SynthSample = Float32Array;
export type SynthResult = SynthSample | SynthSample[];
export type SynthGenerator<T = SynthResult> = Generator<void, T, unknown>;
export type SynthFactory = (sr: number, rng: () => number, variant: number) => SynthResult | SynthGenerator;

export interface SoundCatalogEntry {
  gen: SynthFactory;
  n: number;
  sr: number;
  peak: number;
  boot?: number;
  loop?: number;
  music?: number;
  ir?: number;
  bus?: string;
  max?: number;
  pri?: number;
  ref?: number;
  roll?: number;
}

export interface RenderedPcm {
  sr: number;
  ch: Float32Array[];
  loop: boolean;
}

export interface NoiseBurstOptions {
  hp?: number;
  lp?: number;
  bp?: number;
  q?: number;
  att?: number;
}

export interface GrainBurstOptions {
  from?: number;
  fall?: number;
  minLen?: number;
  maxLen?: number;
  ampFall?: number;
  hp?: number;
  lp?: number;
  bp?: number;
  q?: number;
}

export const vt = Math.PI * 2;

export function ao(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 1831565813) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function Kb(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const St = (sr: number, sec: number): Float32Array => new Float32Array(Math.max(1, Math.round(sr * sec)));
export const Xt = (rng: () => number, lo: number, hi: number): number => lo + (hi - lo) * rng();
export const Ns = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

export function Qn(sr: number, sec: number, rng: () => number): Float32Array {
  const buf = St(sr, sec);
  for (let i = 0; i < buf.length; i++) buf[i] = rng() * 2 - 1;
  return buf;
}

export type BiquadKind = 'lp' | 'hp' | 'bp';

export function Av(
  kind: BiquadKind | string,
  freq: number,
  q: number,
  sr: number
): [number, number, number, number, number] {
  const w0 = (vt * Math.max(10, Math.min(freq, sr * 0.47))) / sr;
  const cw = Math.cos(w0);
  const sw = Math.sin(w0);
  const alpha = sw / (2 * q);
  let b0: number;
  let b1: number;
  let b2: number;
  const a0 = 1 + alpha;
  const a1 = -2 * cw;
  const a2 = 1 - alpha;
  if (kind === 'lp') {
    b0 = (1 - cw) / 2;
    b1 = 1 - cw;
    b2 = b0;
  } else if (kind === 'hp') {
    b0 = (1 + cw) / 2;
    b1 = -(1 + cw);
    b2 = b0;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

export function tn(buf: Float32Array, kind: BiquadKind | string, freq: number, q: number, sr: number): Float32Array {
  const [b0, b1, b2, a1, a2] = Av(kind, freq, q, sr);
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    buf[i] = y;
  }
  return buf;
}

let biquadZ1 = 0;
let biquadZ2 = 0;

export function di(
  buf: Float32Array,
  kind: BiquadKind | string,
  freqFn: (tFrac: number) => number,
  q: number | ((tFrac: number) => number),
  sr: number,
  passes = 1
): Float32Array {
  const len = buf.length;
  for (let pass = 0; pass < passes; pass++) {
    let z1 = 0;
    let z2 = 0;
    let coeffs: [number, number, number, number, number] = [1, 0, 0, 0, 0];
    if (pass > 0) {
      z1 = biquadZ1;
      z2 = biquadZ2;
    }
    const out = pass === passes - 1 ? buf : null;
    for (let i = 0; i < len; i++) {
      if ((i & 31) === 0) {
        coeffs = Av(kind, freqFn(i / len), typeof q === 'function' ? q(i / len) : q, sr);
      }
      const x = buf[i];
      const y = coeffs[0] * x + z1;
      z1 = coeffs[1] * x - coeffs[3] * y + z2;
      z2 = coeffs[2] * x - coeffs[4] * y;
      if (out) out[i] = y;
    }
    biquadZ1 = z1;
    biquadZ2 = z2;
  }
  return buf;
}

export const Vo = (f0: number, f1: number, curve = 1): ((u: number) => number) => (u) =>
  f0 * Math.pow(f1 / f0, Math.pow(u, curve));

export function lo(buf: Float32Array, sr: number, envFn: (tSec: number) => number): Float32Array {
  for (let i = 0; i < buf.length; i++) buf[i] *= envFn(i / sr);
  return buf;
}

export const co = (dec: number, att = 0): ((t: number) => number) =>
  att > 0 ? (t) => (1 - Math.exp(-t / att)) * Math.exp(-t / dec) : (t) => Math.exp(-t / dec);

export function Se(dst: Float32Array, src: Float32Array, offsetSec: number, gain: number, sr: number): Float32Array {
  const start = Math.round(offsetSec * sr);
  const end = Math.min(src.length, dst.length - start);
  for (let i = Math.max(0, -start); i < end; i++) dst[start + i] += src[i] * gain;
  return dst;
}

export function Us(dst: Float32Array, src: Float32Array, offsetSec: number, gain: number, sr: number): Float32Array {
  const len = dst.length;
  let pos = Math.round(offsetSec * sr) % len;
  if (pos < 0) pos += len;
  for (let i = 0; i < src.length; i++) {
    dst[pos] += src[i] * gain;
    if (++pos >= len) pos = 0;
  }
  return dst;
}

export function Qb(buf: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  return peak;
}

export function ml(buf: Float32Array, gain: number): Float32Array {
  for (let i = 0; i < buf.length; i++) buf[i] *= gain;
  return buf;
}

export function Wo(buf: Float32Array, drive: number): Float32Array {
  const inv = 1 / Math.tanh(drive);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * drive) * inv;
  return buf;
}

export function em(buf: Float32Array, sr: number, fadeInSec: number, fadeOutSec: number): Float32Array {
  const fi = Math.min(buf.length >> 1, Math.round(fadeInSec * sr));
  const fo = Math.min(buf.length >> 1, Math.round(fadeOutSec * sr));
  for (let i = 0; i < fi; i++) buf[i] *= i / fi;
  for (let i = 0; i < fo; i++) {
    const k = i / fo;
    buf[buf.length - 1 - i] *= k * k;
  }
  return buf;
}

export function at(
  sr: number,
  rng: () => number,
  sec: number,
  dec: number,
  opts: NoiseBurstOptions = {}
): Float32Array {
  const buf = Qn(sr, sec, rng);
  if (opts.hp) tn(buf, 'hp', opts.hp, 0.707, sr);
  if (opts.lp) tn(buf, 'lp', opts.lp, 0.707, sr);
  if (opts.bp) tn(buf, 'bp', opts.bp, opts.q || 1, sr);
  lo(buf, sr, co(dec, opts.att || 0));
  const pk = Qb(buf);
  return pk > 0 ? ml(buf, 1 / pk) : buf;
}

export function ei(
  sr: number,
  sec: number,
  f0: number,
  f1: number,
  pitchDec: number,
  ampDec: number,
  att = 6e-4
): Float32Array {
  const buf = St(sr, sec);
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / sr;
    phase += (vt * (f1 + (f0 - f1) * Math.exp(-t / pitchDec))) / sr;
    buf[i] = Math.sin(phase) * Math.exp(-t / ampDec) * (1 - Math.exp(-t / att));
  }
  return buf;
}

export function jc(sr: number, sec: number, f0: number, f1: number, envWindow = true): Float32Array {
  const buf = St(sr, sec);
  let phase = 0;
  const len = buf.length;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    phase += (vt * f0 * Math.pow(f1 / f0, u)) / sr;
    buf[i] = Math.sin(phase) * (envWindow ? Math.sin(Math.PI * u) : 1);
  }
  return buf;
}

export function dn(
  sr: number,
  sec: number,
  modes: ReadonlyArray<readonly [number, number, number]>,
  rng?: (() => number) | null
): Float32Array {
  const buf = St(sr, sec);
  for (const [freq, dec, amp] of modes) {
    if (freq > sr * 0.46) continue;
    const dPhi = (vt * freq) / sr;
    const p0 = rng ? rng() * vt : 0;
    const decay = Math.exp(-1 / (dec * sr));
    let a = amp;
    for (let i = 0; i < buf.length; i++) {
      buf[i] += Math.sin(dPhi * i + p0) * a;
      a *= decay;
      if (a < 1e-5) break;
    }
  }
  const attN = Math.min(buf.length, Math.round(4e-4 * sr));
  for (let i = 0; i < attN; i++) buf[i] *= i / attN;
  return buf;
}

export function Jc(
  sr: number,
  rng: () => number,
  sec: number,
  count: number,
  opts: GrainBurstOptions = {}
): Float32Array {
  const buf = St(sr, sec);
  const from = opts.from || 0;
  const fall = opts.fall || 1;
  for (let i = 0; i < count; i++) {
    const tStart = from + (sec - from - 0.02) * Math.pow(rng(), fall);
    const sStart = Math.round(tStart * sr);
    const gLen = Math.round(Xt(rng, opts.minLen || 0.001, opts.maxLen || 0.004) * sr);
    const amp = Xt(rng, 0.2, 1) * (opts.ampFall ? Math.exp(-tStart / opts.ampFall) : 1);
    for (let k = 0; k < gLen && sStart + k < buf.length; k++) {
      buf[sStart + k] += (rng() * 2 - 1) * amp * Math.exp((-4 * k) / gLen);
    }
  }
  if (opts.hp) tn(buf, 'hp', opts.hp, 0.707, sr);
  if (opts.lp) tn(buf, 'lp', opts.lp, 0.707, sr);
  if (opts.bp) tn(buf, 'bp', opts.bp, opts.q || 1, sr);
  return buf;
}

export function Rv(buf: Float32Array, loopSamples: number, equalPower: boolean): Float32Array {
  const overlap = buf.length - loopSamples;
  const out = new Float32Array(loopSamples);
  out.set(buf.subarray(0, loopSamples));
  for (let i = 0; i < overlap; i++) {
    const u = (i + 0.5) / overlap;
    const wA = equalPower ? Math.sin((u * Math.PI) / 2) : u;
    const wB = equalPower ? Math.cos((u * Math.PI) / 2) : 1 - u;
    out[i] = buf[i] * wA + buf[loopSamples + i] * wB;
  }
  return out;
}

export function Zc(
  sr: number,
  sec: number,
  rng: () => number,
  shapeFn: (buf: Float32Array) => void,
  tailSec = 0.4
): Float32Array {
  const buf = Qn(sr, sec + tailSec, rng);
  shapeFn(buf);
  return Rv(buf, Math.round(sr * sec), true);
}

export function Q1(len: number, ...tracks: Array<[Float32Array, number]>): Float32Array {
  const out = new Float32Array(len);
  for (const [src, gain] of tracks) {
    for (let i = 0; i < Math.min(len, src.length); i++) out[i] += src[i] * gain;
  }
  return out;
}

export const pi = (v: number, loV: number, hiV: number): number => Math.min(hiV, Math.max(loV, v));
export const Pv = (e0: number, e1: number, x: number): number => {
  const u = pi((x - e0) / (e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};
