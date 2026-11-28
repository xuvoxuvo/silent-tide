/**
 * Procedural ground heightfield, puddle basins, detail normal maps, and apron painted markings.
 * 地面高度场、26 处水洼分布、细节法线图与码头标线程序化生成。
 */

import * as THREE from 'three';

export function hash3(x: number, y: number, seed: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise2D(x: number, y: number, seed: number, period = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  let x0 = ix;
  let x1 = ix + 1;
  let y0 = iy;
  let y1 = iy + 1;
  if (period) {
    x0 = ((x0 % period) + period) % period;
    x1 = ((x1 % period) + period) % period;
    y0 = ((y0 % period) + period) % period;
    y1 = ((y1 % period) + period) % period;
  }

  const a = hash3(x0, y0, seed);
  const b = hash3(x1, y0, seed);
  const c = hash3(x0, y1, seed);
  const d = hash3(x1, y1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(x: number, y: number, seed: number, octaves = 4, period = 0): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x, y, seed + i * 17, period);
    norm += amp;
    x *= 2;
    y *= 2;
    period *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

export const sat = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = sat((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export const WATER_LEVEL = 0.385;
export const MASK_RECT = { x0: -44, z0: -40, size: 80 };
export const MARK_RECT = { x0: -40, z0: -30, w: 70, h: 60 };

/** Hand-authored puddle basins: [cx, cz, rx, rz, depth] */
export const PUDDLE_BASINS: ReadonlyArray<[number, number, number, number, number]> = [
  [-30.5, 6.6, 2.6, 1.7, 0.24],
  [-19.5, 5.2, 7.5, 1.5, 0.27],
  [-11.5, 7, 5, 1.2, 0.24],
  [-7.6, 5.6, 2.3, 1.7, 0.2],
  [5.6, 4.7, 3.3, 1.35, 0.26],
  [13, 6.6, 2.6, 1.2, 0.2],
  [-13, -1.3, 4.6, 1.5, 0.2],
  [1, -1.6, 3.4, 1.4, 0.18],
  [12.5, -1.4, 2.4, 1.3, 0.18],
  [-3.5, -8.2, 4.4, 1.6, 0.2],
  [-20, -8.6, 3.6, 1.6, 0.18],
  [14.6, -19.5, 2, 3.6, 0.2],
  [23.5, 6.9, 3.2, 2, 0.22],
  [23.2, -7.6, 3.4, 1.8, 0.2],
  [20.8, 1.5, 1.4, 3.6, 0.16],
  [23.5, 22.5, 3, 2, 0.2],
  [24, -25, 2.8, 2.6, 0.2],
  [-1, 16.5, 7, 1.7, 0.2],
  [11.5, 16.9, 3.6, 1.4, 0.18],
  [-17, 15.8, 3.2, 1.5, 0.18],
  [8.6, 12.3, 1.5, 3.4, 0.17],
  [-7.8, 19.5, 1.7, 3.6, 0.17],
  [-8, 25.8, 6, 1.3, 0.18],
  [9, 25.9, 4, 1.2, 0.18],
  [-32, -4, 2.6, 3.4, 0.18],
  [-31, 18, 3, 4, 0.18],
];

const BASIN_SCALE = 1;
const BASIN_DEPTH_BIAS = 0.02;

export function sampleGroundHeight(x: number, z: number): number {
  let h =
    0.5 +
    (fbm2D(x / 8.5, z / 8.5, 11, 4) - 0.47) * 0.3 +
    (fbm2D(x / 2.4, z / 2.4, 23, 3) - 0.5) * 0.14;

  for (let i = 0; i < PUDDLE_BASINS.length; i++) {
    const b = PUDDLE_BASINS[i];
    const dx = (x - b[0]) / (b[2] * BASIN_SCALE);
    const dz = (z - b[1]) / (b[3] * BASIN_SCALE);
    const d2 = dx * dx + dz * dz;
    if (d2 < 9) h -= (b[4] + BASIN_DEPTH_BIAS) * Math.exp(-d2 * d2);
  }

  if (x > -37 && x < 29) {
    const w = 0.5 + 0.5 * valueNoise2D(x / 6, 3.1, 5);
    const d1 = (z - 4.9) / 0.5;
    const d2 = (z - 7.1) / 0.5;
    const d3 = (z - 15.4) / 0.5;
    const d4 = (z - 17.2) / 0.5;
    const lane =
      smoothstep(0.14, 0.34, fbm2D(x / 9, 7.7, 19, 2)) *
      smoothstep(-27, -24, x) *
      (1 - smoothstep(14, 17, x));
    h -=
      0.22 * (0.55 + 0.45 * w) * lane * (Math.exp(-d1 * d1) + Math.exp(-d2 * d2)) +
      0.09 *
        w *
        (1 - smoothstep(0.3, 0.6, fbm2D(x / 9, 7.7, 19, 2))) *
        (Math.exp(-d3 * d3) + Math.exp(-d4 * d4));
  }

  return h + 0.25 * smoothstep(28.6, 29.8, x);
}

export function buildMaskData(res: number): Uint8Array {
  const data = new Uint8Array(res * res * 4);
  const { x0, z0, size } = MASK_RECT;
  const step = size / res;

  for (let rz = 0; rz < res; rz++) {
    const wz = z0 + (rz + 0.5) * step;
    for (let rx = 0; rx < res; rx++) {
      const wx = x0 + (rx + 0.5) * step;
      const idx = (rz * res + rx) * 4;
      const h = sampleGroundHeight(wx, wz);

      data[idx] = Math.round(sat(0.5 + (h - WATER_LEVEL) * 2.5) * 255);
      data[idx + 1] = Math.round(
        sat(0.5 + (fbm2D(wx / 5.5, wz / 5.5, 41, 3) - 0.5) * 1.5 + (0.5 - h) * 0.9) * 255
      );
      const oil =
        smoothstep(0.6, 0.78, fbm2D(wx / 1.4, wz / 1.4, 77, 4)) *
        smoothstep(0.47, 0.62, fbm2D(wx / 9, wz / 9, 91, 2));
      data[idx + 2] = Math.round(sat(oil) * 255);
      data[idx + 3] = Math.round(
        sat(fbm2D(wx / 22, wz / 0.9, 57, 3) * 0.6 + fbm2D(wx / 13, wz / 13, 63, 3) * 0.4) * 255
      );
    }
  }
  return data;
}

export function sampleMaskBilinear(
  data: Uint8Array,
  res: number,
  x: number,
  z: number,
  channel: number
): number {
  let u = ((x - MASK_RECT.x0) / MASK_RECT.size) * res - 0.5;
  let v = ((z - MASK_RECT.z0) / MASK_RECT.size) * res - 0.5;
  u = u < 0 ? 0 : u > res - 1.001 ? res - 1.001 : u;
  v = v < 0 ? 0 : v > res - 1.001 ? res - 1.001 : v;

  const ix = u | 0;
  const iz = v | 0;
  const fx = u - ix;
  const fz = v - iz;
  const i00 = (iz * res + ix) * 4 + channel;
  const row = res * 4;

  return (
    ((data[i00] * (1 - fx) + data[i00 + 4] * fx) * (1 - fz) +
      (data[i00 + row] * (1 - fx) + data[i00 + row + 4] * fx) * fz) /
    255
  );
}

export function buildDetailMaps(res: number): { det: Uint8Array; nrm: Uint8Array } {
  const det = new Uint8Array(res * res * 4);
  const nrm = new Uint8Array(res * res * 4);
  const fine = new Float32Array(res * res);
  const coarse = new Float32Array(res * res);

  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const u = x / res;
      const v = y / res;
      const idx = y * res + x;
      const g = fbm2D(u * 96, v * 96, 3, 2, 96) * 0.6 + fbm2D(u * 40, v * 40, 9, 2, 40) * 0.4;
      const broad = fbm2D(u * 6, v * 6, 21, 4, 6);
      const wx = (fbm2D(u * 8, v * 8, 31, 2, 8) - 0.5) * 0.25;
      const wy = (fbm2D(u * 8, v * 8, 37, 2, 8) - 0.5) * 0.25;
      const crack = 1 - Math.abs(2 * fbm2D((u + wx) * 5, (v + wy) * 5, 43, 3, 5) - 1);
      const chip = fbm2D(u * 28, v * 28, 51, 3, 28);

      det[idx * 4] = Math.round(sat(g) * 255);
      det[idx * 4 + 1] = Math.round(sat(broad) * 255);
      det[idx * 4 + 2] = Math.round(sat(crack) * 255);
      det[idx * 4 + 3] = Math.round(sat(chip) * 255);
      fine[idx] = g;
      coarse[idx] = fbm2D(u * 9, v * 9, 71, 4, 9);
    }
  }

  const wrap = (k: number) => (k + res) % res;
  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const idx = y * res + x;
      const dx = (fine[y * res + wrap(x + 1)] - fine[y * res + wrap(x - 1)]) * 2.2;
      const dy = (fine[wrap(y + 1) * res + x] - fine[wrap(y - 1) * res + x]) * 2.2;
      const cx = (coarse[y * res + wrap(x + 2)] - coarse[y * res + wrap(x - 2)]) * 9;
      const cy = (coarse[wrap(y + 2) * res + x] - coarse[wrap(y - 2) * res + x]) * 9;

      nrm[idx * 4] = Math.round(sat(0.5 - dx) * 255);
      nrm[idx * 4 + 1] = Math.round(sat(0.5 - dy) * 255);
      nrm[idx * 4 + 2] = Math.round(sat(0.5 - cx) * 255);
      nrm[idx * 4 + 3] = Math.round(sat(0.5 - cy) * 255);
    }
  }
  return { det, nrm };
}

export function makeDataTexture(
  data: Uint8Array,
  size: number,
  { repeat = true, aniso = 1 }: { repeat?: boolean; aniso?: number } = {}
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildApronMarkingsTexture(res: number, aniso = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = res;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, res, res);

  const sx = res / MARK_RECT.w;
  const sy = res / MARK_RECT.h;
  ctx.setTransform(sx, 0, 0, sy, -MARK_RECT.x0 * sx, -MARK_RECT.z0 * sy);
  ctx.globalCompositeOperation = 'lighter';

  const RED = '#ff0000';
  const GREEN = '#00ff00';
  const FONT = '"Big Shoulders Display", "Barlow Condensed", Impact, "Arial Narrow", sans-serif';

  let rngState = 90210;
  const rand = (): number => {
    rngState |= 0;
    rngState = (rngState + 1831565813) | 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const line = (x0: number, y0: number, x1: number, y1: number, w: number, col: string, dash?: number[]): void => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'butt';
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  const box = (x0: number, y0: number, x1: number, y1: number, w: number, col: string): void => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.setLineDash([]);
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  };

  const rect = (x0: number, y0: number, x1: number, y1: number, col: string): void => {
    ctx.fillStyle = col;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  };

  const stencil = (txt: string, x: number, y: number, scale: number, rot: number, col: string): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale / 100, scale / 100);
    ctx.font = `900 100px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    let curX = -ctx.measureText(txt).width / 2;
    ctx.fillText(txt, curX, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    for (const ch of txt) {
      const cw = ctx.measureText(ch).width;
      if (!' I1'.includes(ch)) ctx.fillRect(curX + cw * 0.36, -60, 4.5, 120);
      curX += cw;
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.restore();
  };

  const hatch = (x0: number, y0: number, x1: number, y1: number, col: string, step = 1.1, w = 0.14): void => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();
    const span = x1 - x0 + (y1 - y0);
    for (let d = 0; d < span; d += step) {
      line(x0 + d, y0, x0 + d - (y1 - y0), y1, w, col);
    }
    ctx.restore();
    box(x0, y0, x1, y1, 0.15, col);
  };

  const arrow = (x: number, y: number, dir: number, col: string): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-1.6, -0.14);
    ctx.lineTo(0.5, -0.14);
    ctx.lineTo(0.5, -0.5);
    ctx.lineTo(1.7, 0);
    ctx.lineTo(0.5, 0.5);
    ctx.lineTo(0.5, 0.14);
    ctx.lineTo(-1.6, 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  line(-25.6, 3.6, 16.2, 3.6, 0.15, RED);
  line(-25.6, 8.4, -5.6, 8.4, 0.15, RED);
  line(10.4, 8.4, 16.2, 8.4, 0.15, RED);
  line(-24, 6, -3, 6, 0.12, GREEN, [3, 4.5]);
  line(6, 6, 15.5, 6, 0.12, GREEN, [3, 4.5]);
  line(-23, 14, 16.2, 14, 0.15, RED);
  line(-23, 18.6, 16.2, 18.6, 0.15, RED);
  line(-23, 16.3, 15.5, 16.3, 0.1, GREEN, [2, 6]);
  line(-23, -3.6, 16.2, -3.6, 0.12, RED);
  line(-23, 0.56, 16.2, 0.56, 0.12, RED);
  line(-23, 24.2, 16.2, 24.2, 0.12, RED);
  line(-37.5, 2.6, -26.4, 2.6, 0.15, GREEN);
  line(-37.5, 9.2, -26.4, 9.2, 0.15, GREEN);

  arrow(-14, 4.7, 1, GREEN);
  arrow(13, 7.3, -1, GREEN);
  arrow(-16, 15.2, 1, GREEN);
  arrow(2, 17.5, -1, GREEN);
  rect(-26.2, 3.6, -25.75, 8.4, GREEN);
  for (let y = 2.75; y < 9; y += 1) rect(-31.2, y, -28.2, y + 0.5, GREEN);

  stencil('SLOW', -21.4, 6, 1.7, Math.PI / 2, GREEN);
  stencil('10', -19, 6, 1.8, Math.PI / 2, GREEN);
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  ctx.ellipse(-19, 6, 1.35, 1.8, 0, 0, Math.PI * 2);
  ctx.stroke();

  line(-30.4, 2.6, -30.4, -10.2, 0.12, GREEN);
  line(-29, 2.6, -29, -8.8, 0.12, GREEN);
  line(-30.4, -10.2, -7, -10.2, 0.12, GREEN);
  line(-29, -8.8, -7, -8.8, 0.12, GREEN);
  for (let x = -28; x < -7.5; x += 2.2) line(x, -10.2, x + 0.9, -8.8, 0.1, GREEN);
  for (let y = -7.5; y < 2; y += 2.2) line(-30.4, y, -29, y + 0.9, 0.1, GREEN);

  const bays: Array<[number, number]> = [
    [-22.5, -10.3],
    [-5.3, 6.9],
    [10.5, 16.6],
  ];
  const drawBayRow = (z0: number, z1: number, prefix: string, labelZ: number, rot: number, skipMid: boolean): void => {
    bays.forEach((b, idx) => {
      if (skipMid && idx === 1) return;
      const nx = idx === 2 ? 1 : 2;
      const nz = z1 - z0 > 4 ? 2 : 1;
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          const x0 = b[0] + ((b[1] - b[0]) * ix) / nx;
          const x1 = b[0] + ((b[1] - b[0]) * (ix + 1)) / nx;
          const y0 = z0 + ((z1 - z0) * iz) / nz;
          const y1 = z0 + ((z1 - z0) * (iz + 1)) / nz;
          box(x0 - 0.12, y0 - 0.12, x1 + 0.12, y1 + 0.12, 0.1, GREEN);
        }
      }
      stencil(prefix + (idx + 1), (b[0] + b[1]) / 2, labelZ, 0.85, rot, RED);
    });
  };

  drawBayRow(-6.34, -3.9, 'D0', -2.9, Math.PI, false);
  drawBayRow(0.86, 3.3, 'C0', -0.15, 0, false);
  drawBayRow(8.7, 13.64, 'B0', 14.75, Math.PI, true);
  drawBayRow(18.9, 23.84, 'A0', 17.85, 0, false);

  for (const x of [-10.3, -5.3, 6.9, 10.5]) {
    const ox = x + (x === -10.3 || x === 6.9 ? 0.35 : -0.35);
    line(ox, -6.3, ox, 23.8, 0.1, RED, [1.5, 1.5]);
  }

  hatch(-6.6, -10.9, -0.4, -8.9, RED, 0.9, 0.12);
  hatch(12.2, -22.6, 16.2, -16.4, RED);
  hatch(-0.9, 5.4, 3.9, 9.9, RED, 0.95, 0.13);
  stencil('KEEP CLEAR', 1.5, 10.6, 0.62, 0, RED);
  hatch(19.8, -4.2, 27.2, 4.2, RED, 1.2, 0.16);
  stencil('KEEP CLEAR', 17.4, -19.5, 0.8, Math.PI / 2, RED);

  line(16.9, -29.5, 16.9, 27.5, 0.15, RED);
  line(17.7, -29.5, 17.7, 27.5, 0.1, RED, [1, 1]);
  line(19.3, -29.5, 19.3, 27.5, 0.1, RED, [1, 1]);
  line(27.7, -29.5, 27.7, 27.5, 0.1, RED, [1, 1]);
  stencil('BERTH 4', 23.5, 21.6, 1.9, 0, GREEN);
  stencil('BERTH 4', 23.5, -7.7, 1.7, Math.PI, GREEN);
  for (let z = -27; z < 27; z += 9) {
    stencil(String(400 + Math.round((z + 27) / 9) * 5), 26.9, z + 2, 0.5, Math.PI / 2, GREEN);
  }

  ctx.lineCap = 'round';
  const tirePair = (x0: number, y0: number, x1: number, y1: number, bend: number, alpha: number): void => {
    for (const ax of [-0.95, 0.95]) {
      for (const rib of [-0.16, 0.16]) {
        ctx.strokeStyle = `rgba(0,0,255,${alpha})`;
        ctx.lineWidth = 0.26;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + ax + rib);
        ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend + ax + rib, x1, y1 + ax + rib);
        ctx.stroke();
      }
    }
  };

  for (let i = 0; i < 46; i++) {
    const baseZ = rand() < 0.68 ? 6 : 16.3;
    const z0 = baseZ + (rand() - 0.5) * 2.6;
    const x0 = -36 + rand() * 40;
    const len = 8 + rand() * 26;
    tirePair(x0, z0, Math.min(x0 + len, 28), z0 + (rand() - 0.5) * 1.6, (rand() - 0.5) * 1.4, 0.1 + rand() * 0.22);
  }
  for (let i = 0; i < 12; i++) {
    const z0 = rand() < 0.5 ? 6 : 16.3;
    const dir = rand() < 0.5 ? -1 : 1;
    const alpha = 0.12 + rand() * 0.2;
    ctx.strokeStyle = `rgba(0,0,255,${alpha})`;
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(10 + rand() * 4, z0 + (rand() - 0.5) * 2);
    ctx.quadraticCurveTo(21 + rand() * 3, z0, 22 + rand() * 4, z0 + dir * (8 + rand() * 10));
    ctx.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const x = -34 + rand() * 62;
    const z = -8 + rand() * 34;
    const len = 0.6 + rand() * 2.5;
    const ang = (rand() - 0.5) * 0.5;
    ctx.strokeStyle = `rgba(0,0,255,${0.15 + rand() * 0.3})`;
    ctx.lineWidth = 0.12 + rand() * 0.2;
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x + Math.cos(ang) * len, z + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}
