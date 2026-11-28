/**
 * Procedural flipbook atlases (lit smoke/fire, additive glow/sparks/rings) and Canvas2D PBR decal atlas.
 * 程序化粒子图集（受光烟火、叠加辉光/火花/水波纹）与 Canvas2D 弹孔焦痕 PBR 图集。
 */

import * as THREE from 'three';

export interface SeededNoise2D {
  noise: (x: number, y: number) => number;
  fbm: (x: number, y: number, octaves?: number) => number;
  rnd: () => number;
}

/** Deterministic tiled 64×64 value noise + FBM used to bake particle and decal atlases. */
export function createSeededNoise(seed: number): SeededNoise2D {
  const table = new Float32Array(4096);
  let state = seed >>> 0;
  const rnd = (): number => {
    state |= 0;
    state = (state + 1831565813) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 4096; i++) table[i] = rnd();

  const noise = (x: number, y: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let fx = x - xi;
    let fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const x0 = xi & 63;
    const x1 = (xi + 1) & 63;
    const y0 = (yi & 63) * 64;
    const y1 = ((yi + 1) & 63) * 64;
    const a = table[y0 + x0];
    const b = table[y0 + x1];
    const c = table[y1 + x0];
    const d = table[y1 + x1];
    return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
  };

  const fbm = (x: number, y: number, octaves = 4): number => {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let px = x;
    let py = y;
    for (let i = 0; i < octaves; i++) {
      sum += noise(px, py) * amp;
      norm += amp;
      px = px * 2.03 + 17.1;
      py = py * 2.03 + 9.7;
      amp *= 0.5;
    }
    return sum / norm;
  };

  return { noise, fbm, rnd };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  let t = (x - edge0) / (edge1 - edge0);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}

export const LIT_ATLAS_COLS = 4;
export const LIT_ATLAS_ROWS = 2;

export const ADD_ATLAS_COLS = 4;
export const ADD_ATLAS_ROWS = 2;

export const ADD_FRAME_GLOW = 0;
export const ADD_FRAME_SPARK = 1;
export const ADD_FRAME_STARBURST_A = 2;
export const ADD_FRAME_STARBURST_B = 3;
export const ADD_FRAME_RING = 4;
export const ADD_FRAME_FIRE_LOBE = 5;
export const ADD_FRAME_DROP = 6;
export const ADD_FRAME_MUZZLE_STREAK = 7;

/**
 * Bake 4×2 RGBA lit flipbook texture:
 * RG = billow tangent normal, B = optical depth / cavity, A = opacity mask.
 * Tiles 0..5 are smoke puffs, 6 is an upward flame plume, 7 is dense dust.
 */
export function createLitParticleAtlas(tileSize = 128): THREE.DataTexture {
  const width = tileSize * LIT_ATLAS_COLS;
  const height = tileSize * LIT_ATLAS_ROWS;
  const data = new Uint8Array(width * height * 4);
  const { noise, fbm } = createSeededNoise(9173);

  const heightBuf = new Float32Array(tileSize * tileSize);
  const alphaBuf = new Float32Array(tileSize * tileSize);
  const depthBuf = new Float32Array(tileSize * tileSize);

  for (let tile = 0; tile < LIT_ATLAS_COLS * LIT_ATLAS_ROWS; tile++) {
    const col = tile % LIT_ATLAS_COLS;
    const row = Math.floor(tile / LIT_ATLAS_COLS);
    const seedX = tile * 13.37 + 3.1;
    const seedY = tile * 7.77 + 1.3;

    for (let y = 0; y < tileSize; y++) {
      for (let x = 0; x < tileSize; x++) {
        const u = ((x + 0.5) / tileSize) * 2 - 1;
        const v = ((y + 0.5) / tileSize) * 2 - 1;
        const edgeFade = 1 - smoothstep(0.78, 0.98, Math.max(Math.abs(u), Math.abs(v)));
        let alpha: number;
        let depth: number;
        let relief: number;

        if (tile === 6) {
          const t = v * 0.5 + 0.5;
          const halfW = 0.16 + 0.5 * t * t;
          const sway = (fbm(u * 2 + seedX, t * 2 + seedY, 3) - 0.5) * 0.25;
          const profile = 1 - smoothstep(halfW * 0.3, halfW, Math.abs(u + sway * t));
          const detail = fbm(u * 9 + seedX, t * 2.2 + seedY, 4);
          const topFade = 1 - smoothstep(0.55, 0.95, t - (noise(u * 6 + seedX, 3.3) - 0.5) * 0.35);
          const baseFade = smoothstep(0, 0.12, t);
          alpha = profile * topFade * baseFade * smoothstep(0.22, 0.7, detail + 0.25 * (1 - t));
          depth = profile * topFade;
          relief = alpha * 0.5;
        } else {
          const dense = tile === 7;
          const warpAmp = dense ? 0.3 : 0.6;
          const wx = (fbm(u * 1.4 + seedX, v * 1.4 + seedY, 3) - 0.5) * warpAmp;
          const wy = (fbm(u * 1.4 + seedY + 5.2, v * 1.4 + seedX + 1.7, 3) - 0.5) * warpAmp;
          const du = u + wx;
          const dv = v + wy;
          const dist = Math.sqrt(du * du + dv * dv);
          const warp = (fbm(du * 2.2 + seedX, dv * 2.2 + seedY, 3) - 0.5) * 0.6;
          const falloff = 1 - smoothstep(0, dense ? 0.84 : 0.8, dist + warp);
          const detail = fbm(du * 4.2 + seedX * 2, dv * 4.2 + seedY * 2, 5);
          const body = falloff * (dense ? 0.8 + 0.7 * detail : 0.25 + 1.5 * detail);
          alpha = smoothstep(dense ? 0.02 : 0.06, dense ? 0.7 : 0.95, body);
          depth = falloff;
          relief = falloff * 0.55 + falloff * fbm(du * 3.1 + seedX * 3, dv * 3.1 + seedY * 3, 3) * 0.9;
        }

        const idx = y * tileSize + x;
        alphaBuf[idx] = alpha * edgeFade;
        depthBuf[idx] = depth;
        heightBuf[idx] = relief * edgeFade;
      }
    }

    for (let y = 0; y < tileSize; y++) {
      for (let x = 0; x < tileSize; x++) {
        const xm = Math.max(0, x - 2);
        const xp = Math.min(tileSize - 1, x + 2);
        const ym = Math.max(0, y - 2);
        const yp = Math.min(tileSize - 1, y + 2);
        const dx = ((heightBuf[y * tileSize + xp] - heightBuf[y * tileSize + xm]) * tileSize) / 8;
        const dy = ((heightBuf[yp * tileSize + x] - heightBuf[ym * tileSize + x]) * tileSize) / 8;
        const strength = 0.55;
        let nx = -dx * strength;
        let ny = -dy * strength;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        nx *= inv;
        ny *= inv;
        const out = ((row * tileSize + y) * width + col * tileSize + x) * 4;
        const idx = y * tileSize + x;
        data[out] = Math.round((nx * 0.5 + 0.5) * 255);
        data[out + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[out + 2] = Math.min(255, depthBuf[idx] * 255);
        data[out + 3] = Math.min(255, alphaBuf[idx] * 255);
      }
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bake 4×2 additive particle atlas:
 * 0 glow core, 1 stretched spark, 2..3 muzzle starbursts, 4 splash ring, 5 fire lobe, 6 water droplet, 7 muzzle jet.
 */
export function createAdditiveParticleAtlas(tileSize = 128): THREE.DataTexture {
  const width = tileSize * ADD_ATLAS_COLS;
  const height = tileSize * ADD_ATLAS_ROWS;
  const data = new Uint8Array(width * height * 4);
  const { noise, fbm, rnd } = createSeededNoise(4441);

  interface StarRay {
    a: number;
    l: number;
    w: number;
    g: number;
  }

  const bursts: StarRay[][] = [0, 1].map(() => {
    const rayCount = 7 + Math.floor(rnd() * 4);
    const rays: StarRay[] = [];
    for (let i = 0; i < rayCount; i++) {
      rays.push({
        a: (i / rayCount + (rnd() - 0.5) * 0.12) * Math.PI * 2,
        l: 0.35 + rnd() * 0.6,
        w: 0.018 + rnd() * 0.05,
        g: 0.5 + rnd() * 0.5,
      });
    }
    return rays;
  });

  for (let tile = 0; tile < 8; tile++) {
    const col = tile % ADD_ATLAS_COLS;
    const row = Math.floor(tile / ADD_ATLAS_COLS);
    for (let y = 0; y < tileSize; y++) {
      for (let x = 0; x < tileSize; x++) {
        const u = ((x + 0.5) / tileSize) * 2 - 1;
        const v = ((y + 0.5) / tileSize) * 2 - 1;
        const r = Math.sqrt(u * u + v * v);
        const edgeFade = 1 - smoothstep(0.86, 0.99, Math.max(Math.abs(u), Math.abs(v)));
        let value = 0;

        if (tile === ADD_FRAME_GLOW) {
          const falloff = Math.max(0, 1 - r);
          value = falloff * falloff * falloff * 0.75 + Math.exp(-r * r * 22) * 0.5;
        } else if (tile === ADD_FRAME_SPARK) {
          const cap = Math.pow(Math.max(0, 1 - u * u), 1.5);
          value = Math.exp(-(v * v) / (0.42 * 0.42)) * cap;
        } else if (tile === ADD_FRAME_STARBURST_A || tile === ADD_FRAME_STARBURST_B) {
          const rays = bursts[tile - ADD_FRAME_STARBURST_A];
          const theta = Math.atan2(v, u);
          for (const ray of rays) {
            let da = Math.abs(theta - ray.a) % (Math.PI * 2);
            if (da > Math.PI) da = Math.PI * 2 - da;
            const perp = Math.sin(Math.min(da, 1.5)) * r;
            if (da < 1.5) {
              value +=
                ray.g *
                Math.exp(-(perp * perp) / (ray.w * ray.w * (0.4 + r))) *
                Math.pow(Math.max(0, 1 - r / ray.l), 1.4);
            }
          }
          value =
            value * (0.7 + 0.6 * fbm(u * 5 + tile * 9, v * 5, 3)) +
            Math.exp(-r * r * 70) * 1.2 +
            Math.max(0, 1 - r * 2.2) * 0.06;
        } else if (tile === ADD_FRAME_RING) {
          const theta = Math.atan2(v, u);
          const ringR = 0.78 + (noise(Math.cos(theta) * 2 + 5, Math.sin(theta) * 2 + 5) - 0.5) * 0.04;
          value =
            Math.exp(-((r - ringR) * (r - ringR)) / (0.03 * 0.03)) *
              (0.6 + 0.4 * noise(Math.cos(theta) * 5 + 9, Math.sin(theta) * 5 + 9)) +
            0.05 * smoothstep(0.2, 0.78, r) * (1 - smoothstep(0.78, 0.8, r));
        } else if (tile === ADD_FRAME_FIRE_LOBE) {
          const wx = (fbm(u * 1.6 + 3.3, v * 1.6 + 8.1, 3) - 0.5) * 0.5;
          const wy = (fbm(u * 1.6 + 7.7, v * 1.6 + 2.2, 3) - 0.5) * 0.5;
          const du = u + wx;
          const dv = v + wy;
          const dist = Math.sqrt(du * du + dv * dv);
          const falloff = 1 - smoothstep(0, 0.84, dist);
          const detail = fbm(du * 4 + 1.1, dv * 4 + 6.6, 5);
          value = smoothstep(0.04, 0.9, falloff * (0.3 + 1.4 * detail)) * (0.45 + 0.75 * falloff);
        } else if (tile === ADD_FRAME_DROP) {
          value = 1 - smoothstep(0.3, 0.62, r);
        } else if (tile === ADD_FRAME_MUZZLE_STREAK) {
          const t = u * 0.5 + 0.5;
          const spread = 0.22 + 0.3 * t;
          let jet = Math.exp(-(v * v) / (spread * spread)) * Math.pow(t, 1.8);
          const tip = (u - 0.8) / 0.16;
          if (u > 0.8) jet *= Math.max(0, 1 - tip * tip);
          value = jet * 1.15;
        }

        value *= edgeFade;
        const byteVal = Math.max(0, Math.min(255, value * 255));
        const out = ((row * tileSize + y) * width + col * tileSize + x) * 4;
        data[out] = data[out + 1] = data[out + 2] = byteVal;
        data[out + 3] = 255;
      }
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const DECAL_ATLAS_COLS = 4;
export const DECAL_ATLAS_ROWS = 2;

export const DECAL_TILE_MAP: Record<string, number[]> = {
  bullet_metal: [0, 1],
  bullet_concrete: [2, 3],
  bullet_wood: [4],
  scorch: [5],
  soot: [6],
  bullet_glass: [7],
};

export interface DecalAtlas {
  map: THREE.CanvasTexture;
  orm: THREE.CanvasTexture;
  nrm: THREE.CanvasTexture | null;
  uv: (tileIndex: number) => [number, number, number, number];
}

/** Bake Canvas2D albedo + ORM + derived normal decal atlas for dynamic weapon/explosion decals. */
export function createDecalAtlas(tileSize = 256): DecalAtlas {
  const width = tileSize * DECAL_ATLAS_COLS;
  const height = tileSize * DECAL_ATLAS_ROWS;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = width;
  colCanvas.height = height;
  const ormCanvas = document.createElement('canvas');
  ormCanvas.width = width;
  ormCanvas.height = height;
  const hgtCanvas = document.createElement('canvas');
  hgtCanvas.width = width;
  hgtCanvas.height = height;

  const r = colCanvas.getContext('2d')!;
  const a = ormCanvas.getContext('2d')!;
  const l = hgtCanvas.getContext('2d', { willReadFrequently: true })!;

  l.fillStyle = 'rgb(128,128,128)';
  l.fillRect(0, 0, width, height);

  const paintHeightDisc = (stops: Array<[number, number]>, radius: number): void => {
    const grad = l.createRadialGradient(0, 0, 0, 0, 0, radius);
    for (const [offset, gray] of stops) grad.addColorStop(offset, `rgb(${gray},${gray},${gray})`);
    l.fillStyle = grad;
    l.beginPath();
    l.arc(0, 0, radius, 0, Math.PI * 2);
    l.fill();
  };

  const rnd = createSeededNoise(77123).rnd;
  a.fillStyle = 'rgb(0,235,0)';
  a.fillRect(0, 0, width, height);
  const TAU = Math.PI * 2;

  const traceJagged = (
    ctx2d: CanvasRenderingContext2D,
    radius: number,
    jitter: number,
    steps = 22,
    yScale = 1,
  ): void => {
    ctx2d.beginPath();
    for (let i = 0; i < steps; i++) {
      const ang = (i / steps) * TAU;
      const rad = radius * (1 + (rnd() - 0.5) * jitter);
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad * yScale;
      if (i) ctx2d.lineTo(px, py);
      else ctx2d.moveTo(px, py);
    }
    ctx2d.closePath();
  };

  const drawCrack = (
    ctx2d: CanvasRenderingContext2D,
    angle: number,
    rStart: number,
    rEnd: number,
    wobble: number,
    lineWidth: number,
    strokeStyle: string,
  ): void => {
    ctx2d.beginPath();
    let rad = rStart;
    let ang = angle;
    ctx2d.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    const segs = 5 + Math.floor(rnd() * 4);
    for (let i = 1; i <= segs; i++) {
      rad = rStart + ((rEnd - rStart) * i) / segs;
      ang += (rnd() - 0.5) * wobble;
      ctx2d.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx2d.strokeStyle = strokeStyle;
    ctx2d.lineWidth = lineWidth;
    ctx2d.lineCap = 'round';
    ctx2d.lineJoin = 'round';
    ctx2d.stroke();
  };

  const inTile = (tileIndex: number, draw: (half: number) => void): void => {
    const cx = ((tileIndex % DECAL_ATLAS_COLS) + 0.5) * tileSize;
    const cy = (Math.floor(tileIndex / DECAL_ATLAS_COLS) + 0.5) * tileSize;
    const half = tileSize / 2;
    for (const ctx2d of [r, a, l]) {
      ctx2d.save();
      ctx2d.beginPath();
      ctx2d.rect(cx - half, cy - half, tileSize, tileSize);
      ctx2d.clip();
      ctx2d.translate(cx, cy);
    }
    draw(half);
    r.restore();
    a.restore();
    l.restore();
  };

  const radial = (
    ctx2d: CanvasRenderingContext2D,
    r0: number,
    r1: number,
    stops: Array<[number, string]>,
  ): CanvasGradient => {
    const grad = ctx2d.createRadialGradient(0, 0, r0, 0, 0, r1);
    for (const [stop, color] of stops) grad.addColorStop(stop, color);
    return grad;
  };

  for (const tile of DECAL_TILE_MAP.bullet_metal) {
    inTile(tile, (half) => {
      r.fillStyle = radial(r, half * 0.1, half * 0.6, [
        [0, 'rgba(14,13,12,0.4)'],
        [0.5, 'rgba(18,17,16,0.14)'],
        [1, 'rgba(20,20,20,0)'],
      ]);
      r.fillRect(-half, -half, 2 * half, 2 * half);

      const scratchCount = 6 + Math.floor(rnd() * 5);
      for (let i = 0; i < scratchCount; i++) {
        drawCrack(
          r,
          rnd() * TAU,
          half * 0.2,
          half * (0.38 + rnd() * 0.45),
          0.3,
          0.8 + rnd() * 1,
          'rgba(8,8,8,0.55)',
        );
      }

      const chipBaseR = half * (0.24 + rnd() * 0.08);
      const chipAspect = 0.7 + rnd() * 0.5;
      const chipRot = rnd() * TAU;

      const drawChip = (
        ox: number,
        oy: number,
        rad: number,
        rot: number,
        jitt: number,
        verts: number,
      ): void => {
        for (const ctx2d of [r, a]) {
          ctx2d.save();
          ctx2d.translate(ox, oy);
          ctx2d.rotate(rot);
        }
        const profile: number[] = [];
        for (let i = 0; i < verts; i++) profile.push(1 + (rnd() - 0.5) * jitt);
        const path = (ctx2d: CanvasRenderingContext2D, scale: number): void => {
          ctx2d.beginPath();
          for (let i = 0; i < verts; i++) {
            const ang = (i / verts) * TAU;
            const cr = rad * profile[i] * scale;
            const px = Math.cos(ang) * cr;
            const py = Math.sin(ang) * cr * chipAspect;
            if (i) ctx2d.lineTo(px, py);
            else ctx2d.moveTo(px, py);
          }
          ctx2d.closePath();
        };
        path(r, 1);
        r.lineJoin = 'miter';
        r.strokeStyle = 'rgba(92,54,36,0.95)';
        r.lineWidth = Math.max(1.5, rad * 0.14);
        r.stroke();
        const metalTone = 150 + Math.floor(rnd() * 50);
        path(r, 1);
        r.fillStyle = radial(r, 0, rad * 1.2, [
          [0, `rgb(${metalTone - 30},${metalTone - 26},${metalTone - 20})`],
          [0.7, `rgb(${metalTone + 30},${metalTone + 33},${metalTone + 36})`],
          [1, `rgb(${metalTone},${metalTone + 3},${metalTone + 6})`],
        ]);
        r.fill();
        path(a, 1);
        a.fillStyle = 'rgb(0,85,255)';
        a.fill();
        r.restore();
        a.restore();
      };

      drawChip(0, 0, chipBaseR, chipRot, 0.75, 11);
      const satCount = 2 + Math.floor(rnd() * 4);
      for (let i = 0; i < satCount; i++) {
        const ang = rnd() * TAU;
        const dist = chipBaseR * (1 + rnd() * 0.7);
        drawChip(
          Math.cos(ang) * dist,
          Math.sin(ang) * dist,
          chipBaseR * (0.15 + rnd() * 0.3),
          rnd() * TAU,
          0.8,
          7,
        );
      }

      for (let i = 0; i < 9; i++) {
        const ang = rnd() * TAU;
        const r0 = chipBaseR * 0.3;
        const r1 = chipBaseR * (0.6 + rnd() * 0.3);
        r.beginPath();
        r.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        r.lineTo(Math.cos(ang + 0.1) * r1, Math.sin(ang + 0.1) * r1);
        r.strokeStyle = rnd() < 0.5 ? 'rgba(245,246,248,0.7)' : 'rgba(70,72,76,0.5)';
        r.lineWidth = 0.8;
        r.stroke();
      }

      const holeR = half * (0.1 + rnd() * 0.025);
      const petalCount = 8 + Math.floor(rnd() * 5);
      for (let i = 0; i < petalCount; i++) {
        if (rnd() < 0.15) continue;
        const ang = ((i + (rnd() - 0.5) * 0.6) / petalCount) * TAU;
        const tipR = holeR * (1.25 + rnd() * 0.9);
        const span = 0.16 + rnd() * 0.16;
        const tone = 205 + Math.floor(rnd() * 50);
        r.beginPath();
        r.moveTo(Math.cos(ang - span) * holeR * 0.9, Math.sin(ang - span) * holeR * 0.9);
        r.lineTo(Math.cos(ang) * tipR, Math.sin(ang) * tipR);
        r.lineTo(Math.cos(ang + span) * holeR * 0.9, Math.sin(ang + span) * holeR * 0.9);
        r.closePath();
        r.fillStyle = `rgb(${tone},${tone},${Math.min(255, tone + 4)})`;
        r.fill();
        r.strokeStyle = 'rgba(40,40,42,0.6)';
        r.lineWidth = 0.7;
        r.stroke();
      }

      a.beginPath();
      a.arc(0, 0, holeR * 1.8, 0, TAU);
      a.fillStyle = 'rgb(0,60,255)';
      a.fill();
      traceJagged(r, holeR, 0.3, 11);
      r.fillStyle = radial(r, 0, holeR, [
        [0, '#000000'],
        [0.8, '#040404'],
        [1, '#141414'],
      ]);
      r.fill();
      paintHeightDisc(
        [
          [0, 0],
          [0.26, 10],
          [0.36, 240],
          [0.5, 200],
          [0.62, 100],
          [1, 128],
        ],
        holeR * 3.4,
      );
      traceJagged(a, holeR, 0.1, 11);
      a.fillStyle = 'rgb(0,250,0)';
      a.fill();
    });
  }

  for (const tile of DECAL_TILE_MAP.bullet_concrete) {
    inTile(tile, (half) => {
      r.fillStyle = radial(r, half * 0.2, half * 0.9, [
        [0, 'rgba(186,180,168,0.22)'],
        [0.6, 'rgba(180,175,165,0.07)'],
        [1, 'rgba(170,165,155,0)'],
      ]);
      r.fillRect(-half, -half, 2 * half, 2 * half);

      const crackCount = 4 + Math.floor(rnd() * 4);
      for (let i = 0; i < crackCount; i++) {
        const ang = rnd() * TAU;
        const reach = half * (0.5 + rnd() * 0.42);
        drawCrack(r, ang, half * 0.25, reach, 0.35, 1.3 + rnd() * 1.3, 'rgba(20,19,18,0.75)');
        if (rnd() < 0.5) {
          drawCrack(r, ang + (rnd() - 0.5) * 0.6, reach * 0.7, reach * 1.05, 0.6, 0.9, 'rgba(20,19,18,0.5)');
        }
      }

      const spallR = half * (0.33 + rnd() * 0.09);
      const verts = 12;
      const profile: number[] = [];
      for (let i = 0; i < verts; i++) profile.push(1 + (rnd() - 0.5) * 0.6);

      const spallPath = (ctx2d: CanvasRenderingContext2D, scale: number, ox: number, oy: number): void => {
        ctx2d.beginPath();
        for (let i = 0; i < verts; i++) {
          const ang = (i / verts) * TAU;
          const cr = spallR * profile[i] * scale;
          if (i) ctx2d.lineTo(Math.cos(ang) * cr + ox, Math.sin(ang) * cr + oy);
          else ctx2d.moveTo(Math.cos(ang) * cr + ox, Math.sin(ang) * cr + oy);
        }
        ctx2d.closePath();
      };

      spallPath(r, 1.05, 1.5, 1.5);
      r.fillStyle = 'rgba(22,21,20,0.8)';
      r.fill();
      spallPath(r, 1, 0, 0);
      r.fillStyle = radial(r, spallR * 0.1, spallR * 1.1, [
        [0, '#35332f'],
        [0.4, '#6f6b63'],
        [0.8, '#8f8b82'],
        [1, '#9a968c'],
      ]);
      r.fill();
      spallPath(r, 0.97, -1, -1);
      r.strokeStyle = 'rgba(206,201,190,0.55)';
      r.lineWidth = 1.2;
      r.stroke();

      for (let i = 0; i < 6; i++) {
        drawCrack(r, rnd() * TAU, spallR * 0.2, spallR * 0.9, 0.5, 1, 'rgba(28,27,25,0.5)');
      }
      for (let i = 0; i < 60; i++) {
        const ang = rnd() * TAU;
        const rad = Math.sqrt(rnd()) * spallR * 0.85;
        r.fillStyle = rnd() < 0.55 ? 'rgba(36,34,32,0.6)' : 'rgba(196,191,180,0.6)';
        r.beginPath();
        r.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.7 + rnd() * 2, 0, TAU);
        r.fill();
      }
      traceJagged(r, spallR * 0.3, 0.45, 9);
      r.fillStyle = radial(r, 0, spallR * 0.33, [
        [0, '#060606'],
        [0.7, '#161514'],
        [1, '#2c2a27'],
      ]);
      r.fill();
      paintHeightDisc(
        [
          [0, 0],
          [0.24, 20],
          [0.3, 70],
          [0.8, 112],
          [0.88, 150],
          [1, 128],
        ],
        spallR * 1.15,
      );
      for (let i = 0; i < 22; i++) {
        const ang = rnd() * TAU;
        const rad = spallR * (1.15 + rnd() * 1.3);
        r.fillStyle = rnd() < 0.5 ? 'rgba(190,185,175,0.45)' : 'rgba(30,29,27,0.45)';
        r.beginPath();
        r.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.6 + rnd() * 1.6, 0, TAU);
        r.fill();
      }
    });
  }

  for (const tile of DECAL_TILE_MAP.bullet_wood) {
    inTile(tile, (half) => {
      traceJagged(r, half * 0.27, 0.7, 11, 1.45);
      r.fillStyle = 'rgba(206,182,140,0.85)';
      r.fill();
      for (let i = 0; i < 46; i++) {
        const px = (rnd() - 0.5) * half * 0.62;
        const span = half * (0.25 + rnd() * 0.6) * (1 - Math.abs(px) / (half * 0.4));
        const py = (rnd() - 0.5) * half * 0.2;
        r.beginPath();
        r.moveTo(px, py - span);
        r.lineTo(px + (rnd() - 0.5) * 5, py + span);
        r.strokeStyle = rnd() < 0.5 ? 'rgba(236,216,172,0.85)' : 'rgba(88,62,38,0.7)';
        r.lineWidth = 0.8 + rnd() * 2.2;
        r.stroke();
      }
      traceJagged(r, half * 0.1, 0.5, 9, 1.1);
      r.fillStyle = radial(r, 0, half * 0.12, [
        [0, '#050403'],
        [0.8, '#140f0a'],
        [1, '#3a2a1a'],
      ]);
      r.fill();
      paintHeightDisc(
        [
          [0, 0],
          [0.5, 30],
          [0.8, 140],
          [1, 128],
        ],
        half * 0.17,
      );
    });
  }

  for (const tile of DECAL_TILE_MAP.scorch) {
    inTile(tile, (half) => {
      r.fillStyle = radial(r, 0, half * 0.98, [
        [0, 'rgba(6,5,5,0.92)'],
        [0.3, 'rgba(10,9,8,0.85)'],
        [0.55, 'rgba(22,18,15,0.5)'],
        [0.8, 'rgba(30,24,20,0.16)'],
        [1, 'rgba(30,24,20,0)'],
      ]);
      r.fillRect(-half, -half, 2 * half, 2 * half);
      for (let i = 0; i < 90; i++) {
        const ang = rnd() * TAU;
        const r0 = half * (0.1 + rnd() * 0.3);
        const r1 = half * (0.5 + rnd() * 0.46);
        r.beginPath();
        r.moveTo(Math.cos(ang - 0.03) * r0, Math.sin(ang - 0.03) * r0);
        r.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        r.lineTo(Math.cos(ang + 0.03) * r0, Math.sin(ang + 0.03) * r0);
        r.closePath();
        r.fillStyle = `rgba(8,7,6,${0.12 + rnd() * 0.3})`;
        r.fill();
      }
      for (let i = 0; i < 60; i++) {
        const ang = rnd() * TAU;
        const rad = half * (0.15 + rnd() * 0.6);
        r.fillStyle = rnd() < 0.3 ? 'rgba(150,140,128,0.25)' : 'rgba(0,0,0,0.4)';
        r.beginPath();
        r.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 1 + rnd() * 4, 0, TAU);
        r.fill();
      }
    });
  }

  for (const tile of DECAL_TILE_MAP.soot) {
    inTile(tile, (half) => {
      for (let i = 0; i < 14; i++) {
        const ang = rnd() * TAU;
        const dist = rnd() * half * 0.3;
        const puffR = half * (0.15 + rnd() * 0.3);
        const ox = Math.cos(ang) * dist;
        const oy = Math.sin(ang) * dist;
        const grad = r.createRadialGradient(ox, oy, 0, ox, oy, puffR);
        grad.addColorStop(0, 'rgba(8,8,8,0.4)');
        grad.addColorStop(1, 'rgba(8,8,8,0)');
        r.fillStyle = grad;
        r.fillRect(-half, -half, 2 * half, 2 * half);
      }
      traceJagged(r, half * 0.1, 0.4, 12);
      r.fillStyle = 'rgba(0,0,0,0.9)';
      r.fill();
    });
  }

  for (const tile of DECAL_TILE_MAP.bullet_glass) {
    inTile(tile, (half) => {
      r.fillStyle = radial(r, 0, half * 0.5, [
        [0, 'rgba(235,240,242,0.55)'],
        [1, 'rgba(235,240,242,0)'],
      ]);
      r.fillRect(-half, -half, 2 * half, 2 * half);
      for (let i = 0; i < 13; i++) {
        const ang = ((i + rnd() * 0.6) / 13) * TAU;
        drawCrack(r, ang, half * 0.07, half * (0.5 + rnd() * 0.45), 0.12, 0.9 + rnd(), 'rgba(240,246,248,0.85)');
      }
      for (let ring = 0; ring < 3; ring++) {
        const rad = half * (0.2 + ring * 0.17 + rnd() * 0.05);
        for (let seg = 0; seg < 9; seg++) {
          if (rnd() < 0.45) continue;
          const ang = (seg / 9) * TAU;
          r.beginPath();
          r.arc(0, 0, rad, ang, ang + 0.5);
          r.strokeStyle = 'rgba(240,246,248,0.6)';
          r.lineWidth = 1;
          r.stroke();
        }
      }
      traceJagged(r, half * 0.07, 0.3, 10);
      r.fillStyle = '#060606';
      r.fill();
    });
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const orm = new THREE.CanvasTexture(ormCanvas);
  orm.colorSpace = THREE.NoColorSpace;

  const pad = 2 / tileSize;
  const uv = (tileIndex: number): [number, number, number, number] => {
    const col = tileIndex % DECAL_ATLAS_COLS;
    const row = Math.floor(tileIndex / DECAL_ATLAS_COLS);
    return [
      (col + pad) / DECAL_ATLAS_COLS,
      1 - (row + 1 - pad) / DECAL_ATLAS_ROWS,
      (col + 1 - pad) / DECAL_ATLAS_COLS,
      1 - (row + pad) / DECAL_ATLAS_ROWS,
    ];
  };

  let nrm: THREE.CanvasTexture | null = null;
  try {
    const imgData = l.getImageData(0, 0, width, height);
    const src = imgData.data;
    if (src && src.length === width * height * 4) {
      const outData = l.createImageData(width, height);
      const dst = outData.data;
      const slopeScale = 5 / 255;
      for (let y = 0; y < height; y++) {
        const ym = Math.max(0, y - 1) * width;
        const yp = Math.min(height - 1, y + 1) * width;
        for (let x = 0; x < width; x++) {
          const xm = Math.max(0, x - 1);
          const xp = Math.min(width - 1, x + 1);
          const dx = (src[(y * width + xp) * 4] - src[(y * width + xm) * 4]) * slopeScale;
          const dy = (src[(yp + x) * 4] - src[(ym + x) * 4]) * slopeScale;
          const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
          const outIdx = (y * width + x) * 4;
          dst[outIdx] = (-dx * inv * 0.5 + 0.5) * 255;
          dst[outIdx + 1] = (dy * inv * 0.5 + 0.5) * 255;
          dst[outIdx + 2] = (inv * 0.5 + 0.5) * 255;
          dst[outIdx + 3] = 255;
        }
      }
      l.putImageData(outData, 0, 0);
      nrm = new THREE.CanvasTexture(hgtCanvas);
      nrm.colorSpace = THREE.NoColorSpace;
    }
  } catch {
    nrm = null;
  }

  return { map, orm, nrm, uv };
}
