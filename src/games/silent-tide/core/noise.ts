/**
 * Deterministic seeded Simplex Noise utilities powered by `simplex-noise`.
 * Replaces naive value-noise across all 8 chapters (heart lake, village hills, sand dunes, peaks).
 *
 * 基于 simplex-noise 的确定性多倍频噪声工具：服务 8 章地形起伏、水波纹与沙丘风纹。
 */

import { createNoise2D, createNoise3D } from 'simplex-noise';
import type { Rng } from '../../../engine/core/types.js';

export interface SeededSimplex {
  n2(x: number, y: number): number;
  n3(x: number, y: number, z: number): number;
  fbm2(x: number, y: number, octaves?: number, lacunarity?: number, gain?: number): number;
  ridge2(x: number, y: number, octaves?: number): number;
}

export function createSeededSimplex(rng: Rng): SeededSimplex {
  const n2 = createNoise2D(() => rng());
  const n3 = createNoise3D(() => rng());

  const fbm2 = (x: number, y: number, octaves = 3, lacunarity = 2.05, gain = 0.5): number => {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += n2(x * freq, y * freq) * amp;
      norm += amp;
      freq *= lacunarity;
      amp *= gain;
    }
    return norm > 0 ? sum / norm : 0;
  };

  const ridge2 = (x: number, y: number, octaves = 3): number => {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const v = 1 - Math.abs(n2(x * freq, y * freq));
      sum += v * v * amp;
      norm += amp;
      freq *= 2.1;
      amp *= 0.48;
    }
    return norm > 0 ? sum / norm : 0;
  };

  return { n2, n3, fbm2, ridge2 };
}
