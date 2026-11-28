/**
 * Deterministic Mulberry32 PRNG and scalar math helpers (clamp, lerp, saturate, smoothstep, damp).
 * 确定性伪随机数生成器与常用标量数学工具。
 */

import type { Rng } from './types.js';

export function createRng(seed = 1337): Rng {
  let state = seed >>> 0;
  const next = (() => {
    state |= 0;
    state = (state + 1831565813) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;

  next.range = (min, max) => min + (max - min) * next();
  next.int = (min, max) => Math.floor(min + (max - min + 1) * next());
  next.pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  next.fork = () => createRng(Math.floor(next() * 4294967296));
  return next;
}

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const saturate = (v: number): number => Math.min(1, Math.max(0, v));

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = saturate((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const damp = (current: number, target: number, lambda: number, dt: number): number =>
  target + (current - target) * Math.exp(-lambda * dt);

export {
  createRng as il,
  clamp as Zn,
  lerp as bi,
  saturate as Fo,
  smoothstep as sl,
  damp as kn,
};
