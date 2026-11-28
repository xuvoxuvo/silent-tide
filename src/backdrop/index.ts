/**
 * Procedural distant harbor skyline, animated GPU flock of gulls, backdrop orchestrator, and ?show=backdrop gallery.
 * 远景港口天际线、GPU 动画海鸥群、远景环境主装配器与展示模式。
 */

import * as THREE from 'three';
import { colorGeo } from '../core/geometry.js';
import type { BackdropModule, GameContext, ShowcaseResult } from '../core/types.js';
import { buildDistantCraneSilhouette, buildStsCrane } from './crane.js';
import {
  MaterialBatcher,
  addRailing,
  beamBetween,
  beaconBulb,
  boxRange,
  catenaryPoints,
  createBeaconBatch,
  cylAt,
  getPaintedMat,
  makeLcg,
  noise3D,
  strutBetween,
  tubePolyline,
  v3,
} from './helpers.js';
import type { BlinkingBeaconBatch, RgbTriple } from './helpers.js';
import { buildPatrolBoat, buildShip } from './ship.js';

const WHITE_CONVERTER = new THREE.Color(0xb9bbb6);
const paletteTint = (hex: number, scale = 1): RgbTriple => {
  const c = new THREE.Color(hex);
  return [(scale * c.r) / WHITE_CONVERTER.r, (scale * c.g) / WHITE_CONVERTER.g, (scale * c.b) / WHITE_CONVERTER.b];
};

const DIST_CONTAINER_COLORS: RgbTriple[] = [
  0x7d2219, 0x7d2219, 0x6a2a1c, 0x1f3f66, 0x1f3f66, 0x23344a, 0x2c5a44, 0x2c5a44, 0xb3521a, 0x8a4a22, 0x5a6068,
  0x5a6068, 0x3f464c, 0x1f5d63, 0x9a7218, 0x7b7e7c, 0x6a3d24, 0x6a3d24,
].map((hex) => paletteTint(hex));

const BULK_SHIP_COLORS: RgbTriple[] = [
  [0.6, 0.17, 0.13],
  [0.17, 0.29, 0.5],
  [0.2, 0.42, 0.3],
  [0.76, 0.35, 0.12],
  [0.78, 0.6, 0.16],
  [0.8, 0.81, 0.78],
  [0.4, 0.43, 0.47],
  [0.16, 0.42, 0.45],
  [0.55, 0.2, 0.15],
  [0.2, 0.3, 0.45],
];

const smooth01 = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const skyHazeAtten = (x: number, z: number): number => 1 - 0.6 * smooth01(38, 160, Math.hypot(x + 5, z));

function buildSkyline(ctx: GameContext, beacons: BlinkingBeaconBatch): { root: THREE.Group; tris: number } {
  const batch = new MaterialBatcher();
  const matWhite = getPaintedMat(ctx, 'paint_white');
  const rnd = makeLcg(90417);
  const beaconWarm: RgbTriple = [5.5, 4.3, 2.9];
  const beaconRed: RgbTriple = [8, 0.45, 0.25];
  const shadeTmp: RgbTriple = [0, 0, 0];

  function shadeWorld(base: RgbTriple, x: number, y: number, z: number, haze = 1): RgbTriple {
    const n1 = noise3D(x * 0.23 + 1.3, y * 0.31, z * 0.23 + 7.7);
    const n2 = noise3D(x * 1.9 + 4.1, 2.2, z * 1.9 + 9.3);
    const k = haze * (0.56 + 0.52 * n1) * (0.62 + 0.38 * smooth01(0, 5, y));
    let r = base[0] * k;
    let g = base[1] * k;
    let b = base[2] * k;
    if (n2 > 0.62) {
      const rust = Math.min(1, (n2 - 0.62) / 0.3) * 0.55;
      r = r * (1 - rust) + 0.3 * rust * k;
      g = g * (1 - rust) + 0.15 * rust * k;
      b = b * (1 - rust) + 0.08 * rust * k;
    }
    shadeTmp[0] = r;
    shadeTmp[1] = g;
    shadeTmp[2] = b;
    return shadeTmp;
  }

  const add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[] | null | undefined, tint: RgbTriple): void => {
    if (!geo) return;
    if (Array.isArray(geo)) {
      for (const item of geo) add(item, tint);
      return;
    }
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const cx = (bb.min.x + bb.max.x) / 2;
    const cz = (bb.min.z + bb.max.z) / 2;
    if (cx < 31) {
      const haze = skyHazeAtten(cx, cz);
      colorGeo(geo, (x, y, z) => shadeWorld(tint, x, y, z, haze));
      batch.add(matWhite, geo);
    } else {
      batch.add(matWhite, geo, tint);
    }
  };

  const posArr: number[] = [];
  const normArr: number[] = [];
  const uvArr: number[] = [];
  const colArr: number[] = [];

  function pushFace(pts: RgbTriple[], normal: RgbTriple, cols: RgbTriple[]): void {
    const ux = pts[1][0] - pts[0][0];
    const uy = pts[1][1] - pts[0][1];
    const uz = pts[1][2] - pts[0][2];
    const vx = pts[3][0] - pts[0][0];
    const vy = pts[3][1] - pts[0][1];
    const vz = pts[3][2] - pts[0][2];
    const flip = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2] < 0;
    for (const idx of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const p = pts[idx];
      posArr.push(p[0], p[1], p[2]);
      normArr.push(normal[0], normal[1], normal[2]);
      colArr.push(cols[idx][0], cols[idx][1], cols[idx][2]);
      if (Math.abs(normal[0]) > 0.5) uvArr.push(p[2], p[1]);
      else if (Math.abs(normal[1]) > 0.5) uvArr.push(p[0], p[2]);
      else uvArr.push(p[0], p[1]);
    }
  }

  const eastNorm: RgbTriple = [0.866, -0.5, 0];
  const shadeCorners = (tint: RgbTriple, pts: RgbTriple[], haze: number): RgbTriple[] =>
    pts.map((pt) => [...shadeWorld(tint, pt[0], pt[1], pt[2], haze)] as RgbTriple);

  function addBoxFaces(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    tint: RgbTriple,
    mask: string,
    haze: number,
  ): void {
    for (const f of mask) {
      let pts: RgbTriple[];
      let norm: RgbTriple;
      if (f === 'E') {
        pts = [
          [x1, y0, z1],
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
        ];
        norm = eastNorm;
      } else if (f === 'W') {
        pts = [
          [x0, y0, z0],
          [x0, y0, z1],
          [x0, y1, z1],
          [x0, y1, z0],
        ];
        norm = [-1, 0, 0];
      } else if (f === 'S') {
        pts = [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ];
        norm = [0, 0, 1];
      } else if (f === 'N') {
        pts = [
          [x1, y0, z0],
          [x0, y0, z0],
          [x0, y1, z0],
          [x1, y1, z0],
        ];
        norm = [0, 0, -1];
      } else {
        pts = [
          [x0, y1, z1],
          [x1, y1, z1],
          [x1, y1, z0],
          [x0, y1, z0],
        ];
        norm = [0, 1, 0];
      }
      const cols = shadeCorners(tint, pts, f === 'T' ? haze * 0.8 : f === 'E' ? haze * 0.92 : haze);
      if (y0 < 0.1 && f !== 'T') {
        for (const cIdx of [0, 1]) {
          cols[cIdx][0] *= 0.62;
          cols[cIdx][1] *= 0.62;
          cols[cIdx][2] *= 0.62;
        }
      }
      pushFace(pts, norm, cols);
    }
  }

  function addContainerBlock(
    xs: number[],
    zStart: number,
    zEnd: number,
    { faceZ = 0, ribs = false, doorRows = 0, west = false }: { faceZ?: number; ribs?: boolean; doorRows?: number; west?: boolean } = {},
  ): void {
    const dir = Math.sign(zEnd - zStart);
    const rows: Array<{ z: number; blk: number; first: boolean }> = [];
    for (let z = zStart, step = 1; dir > 0 ? z < zEnd : z > zEnd; z += dir * 2.62, step++) {
      if (step % 8 >= 1 && step % 8 <= 5) rows.push({ z, blk: Math.floor(step / 8), first: step === 1 });
    }
    const heights = rows.map((row) =>
      xs.map((x) => {
        const n = noise3D(x * 0.04 + 3, 0.5, row.z * 0.05 + 7);
        let h = Math.round(0.2 + n * 5.4 + (rnd() - 0.5) * 2.4);
        if (!row.first && rnd() < 0.07) h = 0;
        return Math.max(row.first ? 2 : 0, Math.min(5, h));
      }),
    );
    const heightAt = (r: number, c: number) => (r >= 0 && r < rows.length && c >= 0 && c < xs.length ? heights[r][c] : 0);

    rows.forEach((row, rIdx) => {
      xs.forEach((cx, cIdx) => {
        const stack = heights[rIdx][cIdx];
        const bz = row.z;
        const haze = skyHazeAtten(cx, bz);
        const nearYard = Math.max(Math.abs(cx + 5) - 40, Math.abs(bz) - 30) < 55;
        const adj = (a: number, b: number) => a >= 0 && b >= 0 && a < xs.length && b < xs.length && Math.abs(xs[a] - xs[b]) < 12.8;

        for (let k = 0; k < stack; k++) {
          const pal = DIST_CONTAINER_COLORS[Math.floor(rnd() * DIST_CONTAINER_COLORS.length)];
          const dim = 0.6 + rnd() * 0.4;
          const tint: RgbTriple = [pal[0] * dim, pal[1] * dim, pal[2] * dim];
          const jx = (rnd() - 0.5) * 0.22;
          const y0 = k * 2.6;
          const x0 = cx - 6.095 + jx;
          const x1 = cx + 6.095 + jx;
          const z0 = bz - 1.22;
          const z1 = bz + 1.22;

          let mask = k === stack - 1 ? 'T' : '';
          for (const dz of faceZ ? [faceZ] : [-1, 1]) {
            const nr = rIdx + dz * dir;
            if (!(nr >= 0 && nr < rows.length && rows[nr].blk === row.blk && Math.abs(rows[nr].z - bz) < 2.7) || heightAt(nr, cIdx) <= k) {
              mask += dz > 0 ? 'S' : 'N';
            }
          }
          const eastVis = !(adj(cIdx - 1, cIdx) && heightAt(rIdx, cIdx - 1) > k);
          const westVis = !west && !(adj(cIdx + 1, cIdx) && heightAt(rIdx, cIdx + 1) > k);
          if (eastVis) mask += 'E';
          if (westVis) mask += 'W';
          addBoxFaces(x0, y0, z0, x1, y0 + 2.59, z1, tint, mask, haze);

          const frameTint: RgbTriple = [tint[0] * 0.45, tint[1] * 0.45, tint[2] * 0.45];
          const ribFaces = row.first
            ? faceZ
              ? [faceZ]
              : [-dir]
            : cIdx === 0 && west && Math.abs(bz) < 42
              ? [-1, 1].filter((f) => mask.includes(f > 0 ? 'S' : 'N'))
              : [];

          if (ribs && nearYard && ribFaces.length) {
            for (const rf of ribFaces) {
              const fz = rf > 0 ? z1 : z0;
              const rz = fz + rf * 0.04;
              const ry0 = y0 + 0.15;
              const ry1 = y0 + 2.45;
              const darkTint: RgbTriple = [tint[0] * 0.7, tint[1] * 0.7, tint[2] * 0.7];
              for (let rx = x0 + 0.24; rx < x1 - 0.3; rx += 0.575) {
                let pts: RgbTriple[] = [
                  [rx, ry0, fz],
                  [rx + 0.07, ry0, rz],
                  [rx + 0.07, ry1, rz],
                  [rx, ry1, fz],
                ];
                pushFace(pts, [-0.5, 0, rf * 0.87], shadeCorners(darkTint, pts, haze));
                pts = [
                  [rx + 0.07, ry0, rz],
                  [rx + 0.2, ry0, rz],
                  [rx + 0.2, ry1, rz],
                  [rx + 0.07, ry1, rz],
                ];
                pushFace(pts, [0, 0, rf], shadeCorners(tint, pts, haze));
                pts = [
                  [rx + 0.2, ry0, rz],
                  [rx + 0.27, ry0, fz],
                  [rx + 0.27, ry1, fz],
                  [rx + 0.2, ry1, rz],
                ];
                pushFace(pts, [0.42, -0.52, rf * 0.74], shadeCorners(darkTint, pts, haze));
              }
              for (const [ya, yb] of [
                [y0, ry0],
                [ry1, y0 + 2.59],
              ]) {
                const szOut = fz + rf * 0.05;
                let pts: RgbTriple[] = [
                  [x0, ya, szOut],
                  [x1, ya, szOut],
                  [x1, yb, szOut],
                  [x0, yb, szOut],
                ];
                pushFace(pts, [0, 0, rf], shadeCorners(frameTint, pts, haze));
                pts = [
                  [x0, yb, fz],
                  [x1, yb, fz],
                  [x1, yb, szOut],
                  [x0, yb, szOut],
                ];
                pushFace(pts, [0, ya === y0 ? 1 : -1, 0], shadeCorners(frameTint, pts, haze));
              }
            }
          }

          if (eastVis && cIdx === 0 && rIdx < doorRows) {
            const dx0 = x1 + 0.03;
            const dx1 = x1 + 0.055;
            const dy0 = y0 + 0.02;
            const dy1 = y0 + 2.57;
            const jambTint: RgbTriple = [tint[0] * 0.55, tint[1] * 0.55, tint[2] * 0.55];
            const barTint: RgbTriple = [0.34, 0.35, 0.36];
            const sealTint: RgbTriple = [0.05, 0.05, 0.055];
            const addDoorRect = (px: number, dz0: number, dz1: number, py0: number, py1: number, col: RgbTriple) => {
              const pts: RgbTriple[] = [
                [px, py0, dz1],
                [px, py0, dz0],
                [px, py1, dz0],
                [px, py1, dz1],
              ];
              const cs = shadeCorners(col, pts, haze);
              if (y0 < 0.1 && py0 < 0.3) {
                for (const ci of [0, 1]) {
                  cs[ci][0] *= 0.62;
                  cs[ci][1] *= 0.62;
                  cs[ci][2] *= 0.62;
                }
              }
              pushFace(pts, eastNorm, cs);
            };
            addDoorRect(dx0, z0, z0 + 0.13, dy0, dy1, jambTint);
            addDoorRect(dx0, z1 - 0.13, z1, dy0, dy1, jambTint);
            addDoorRect(dx0, z0 + 0.13, z1 - 0.13, y0, y0 + 0.15, jambTint);
            addDoorRect(dx0, z0 + 0.13, z1 - 0.13, y0 + 2.44, y0 + 2.59, jambTint);
            addDoorRect(dx0, bz - 0.018, bz + 0.018, y0 + 0.15, y0 + 2.44, sealTint);
            for (const barZ of [-0.8, -0.32, 0.32, 0.8]) {
              addDoorRect(dx1, bz + barZ - 0.024, bz + barZ + 0.024, y0 + 0.1, y0 + 2.5, barTint);
              if (rIdx < 8) {
                for (const hy of [0.32, 2.2]) addDoorRect(dx1 + 0.01, bz + barZ - 0.07, bz + barZ + 0.07, y0 + hy, y0 + hy + 0.09, barTint);
              }
            }
            if (rIdx < 8) {
              for (const hz of [-0.56, 0.56]) addDoorRect(dx1 + 0.01, bz + hz - 0.1, bz + hz + 0.1, y0 + 1.02, y0 + 1.1, barTint);
            }
          }
        }
      });
    });
  }

  const westXs = [-48.6, -61.2, -73.8, -90.5, -103.1, -115.7, -132, -144.6];
  const rearXs = [6.3, -6.3, -18.9, -31.5];
  addContainerBlock(westXs, -4.9, -112, { ribs: true, doorRows: 15, west: true });
  addContainerBlock(westXs, 14.9, 112, { ribs: true, doorRows: 15, west: true });
  addContainerBlock(rearXs, -36.4, -110, { faceZ: 1, ribs: true, doorRows: 12 });
  addContainerBlock(rearXs, 33.9, 110, { faceZ: -1, ribs: true, doorRows: 12 });

  {
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    cGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    cGeo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    batch.add(matWhite, cGeo);
  }

  const rtgGrey = paletteTint(0x5a6068, 0.85);
  const darkIron: RgbTriple = [0.1, 0.1, 0.11];
  const steelTrim: RgbTriple = [0.36, 0.38, 0.4];
  const cabYellow = paletteTint(0xb98a1c, 0.5);
  const lightTrim: RgbTriple = [0.5, 0.5, 0.48];
  const rtgRed = paletteTint(0x5e2f1c, 0.7);
  const railWriter = {
    add: (_m: THREE.Material, geo: THREE.BufferGeometry | null, tint?: RgbTriple) => add(geo, tint || cabYellow),
  };

  function addRtgCrane(cx: number, cz: number, bodyTint: RgbTriple, trolleyZ: number, spreaderDrop: number): void {
    const legTint: RgbTriple = [bodyTint[0] * 0.7, bodyTint[1] * 0.7, bodyTint[2] * 0.7];
    for (const sgnZ of [-1, 1]) {
      const bz = cz + sgnZ * 9.5;
      for (const sgnX of [-1, 1]) {
        const bx = cx + sgnX * 7.5;
        add(boxRange(bx - 1.5, 0.05, bz - 0.28, bx + 1.5, 0.8, bz + 0.28), darkIron);
        add(boxRange(bx - 0.36, 0.8, bz - 0.36, bx + 0.36, 19.1, bz + 0.36), bodyTint);
        add(boxRange(bx - 0.4, 6.9, bz - 0.4, bx + 0.4, 7, bz + 0.4), legTint);
        add(boxRange(bx - 0.4, 13, bz - 0.4, bx + 0.4, 13.1, bz + 0.4), legTint);
        add(beamBetween([bx, 14.6, bz], [bx - sgnX * 3.2, 19.1, bz], 0.3, 0.3), bodyTint);
      }
      add(boxRange(cx - 9.3, 0.8, bz - 0.4, cx + 9.3, 1.7, bz + 0.4), bodyTint);
      add(boxRange(cx - 8, 19.1, bz - 0.45, cx + 8, 20.2, bz + 0.45), bodyTint);
      add(boxRange(cx - 2.4, 1.7, bz - 0.5, cx + 0.8, 3.9, bz + 0.5), lightTrim);
    }
    for (const sgnX of [-1, 1]) {
      const gx = cx + sgnX * 3.3;
      const z0 = cz - 9.5 - 5.6;
      const z1 = cz + 9.5 + 5.6;
      add(boxRange(gx - 0.45, 20.2, z0, gx + 0.45, 21.9, z1), bodyTint);
      for (let pz = z0 + 4.4; pz < z1; pz += 4.4) add(boxRange(gx - 0.48, 20.15, pz - 0.03, gx + 0.48, 21.95, pz + 0.03), legTint);
      add(boxRange(gx + sgnX * 0.45, 21, z0, gx + sgnX * 1.3, 21.05, z1), steelTrim);
      addRailing(
        railWriter,
        matWhite,
        [
          [gx + sgnX * 1.27, 21.05, z0],
          [gx + sgnX * 1.27, 21.05, z1],
        ],
        { post: 3.3, r: 0.035, mid: false, tint: cabYellow },
      );
      add(strutBetween([gx, 20.2, cz - 9.5 + 0.5], [gx, 20.2, cz + 9.5 - 0.5], 0.05, 4), darkIron);
    }
    for (const bz of [cz - 9.5 - 5.4, cz + 9.5 + 5.4]) add(boxRange(cx - 3.3, 20.4, bz - 0.25, cx + 3.3, 21.7, bz + 0.25), bodyTint);

    const tz = cz + trolleyZ;
    add(boxRange(cx - 4, 21.9, tz - 2.3, cx + 4, 22.5, tz + 2.3), cabYellow);
    add(boxRange(cx - 2.6, 22.5, tz - 1.7, cx + 1.4, 24.5, tz + 1.7), lightTrim);
    add(boxRange(cx + 1.8, 22.5, tz - 0.9, cx + 3.4, 23.3, tz + 0.9), darkIron);
    add(boxRange(cx + 4.3, 17.2, tz - 1, cx + 6.1, 19.5, tz + 1), lightTrim);
    add(boxRange(cx + 4.4, 18.2, tz - 1.02, cx + 6.12, 19.2, tz + 1.02), [0.08, 0.1, 0.12]);
    for (const dz of [-0.9, 0.9]) add(boxRange(cx + 4.9, 19.5, tz + dz - 0.06, cx + 5.05, 21.9, tz + dz + 0.06), cabYellow);

    const spY = 21.9 - spreaderDrop;
    for (const dx of [-2.2, 2.2]) {
      for (const dz of [-0.8, 0.8]) add(strutBetween([cx + dx, 21.9, tz + dz], [cx + dx, spY, tz + dz], 0.03, 4), darkIron);
    }
    add(boxRange(cx - 6.1, spY - 0.4, tz - 1.22, cx + 6.1, spY, tz + 1.22), cabYellow);
    add(boxRange(cx - 2.4, spY, tz - 0.9, cx + 2.4, spY + 0.5, tz + 0.9), cabYellow);

    {
      const sx = cx - 7.5 - 0.5;
      const sz = cz - 9.5;
      let sy = 1.7;
      for (let i = 0; i < 6; i++) {
        const zA = sz + (i % 2 ? 1.9 : -1.9);
        const zB = sz + (i % 2 ? -1.9 : 1.9);
        const nextY = Math.min(20.2, sy + 3.1);
        add(beamBetween([sx, sy, zA], [sx, nextY, zB], 0.6, 0.07), steelTrim);
        add(strutBetween([sx - 0.3, sy + 1, zA], [sx - 0.3, nextY + 1, zB], 0.03, 4), cabYellow);
        add(boxRange(sx - 0.35, nextY - 0.04, zB - 0.5, sx + 0.35, nextY, zB + 0.5), steelTrim);
        sy = nextY;
      }
      for (const dz of [-2.4, 2.4]) add(boxRange(sx - 0.3, 1.7, sz + dz - 0.05, sx - 0.2, 20.2, sz + dz + 0.05), legTint);
      add(cylAt(1.25, 1.25, 0.5, 'z', cx + 7.5 + 1, 3.3, cz + 9.5 + 0.9, 12), cabYellow);
      add(cylAt(0.5, 0.5, 0.6, 'z', cx + 7.5 + 1, 3.3, cz + 9.5 + 0.9, 8), darkIron);
      for (const dz of [-0.2, 0.2]) add(strutBetween([cx + 7.5 + 0.45, 1.7, cz - 9.5 + dz], [cx + 7.5 + 0.45, 20.2, cz - 9.5 + dz], 0.022, 4), steelTrim);
    }
    beacons.add(beaconBulb(cx, 24.9, tz, 0.3), beaconRed, 3.1, rnd(), 0.4);
    beacons.add(beaconBulb(cx - 3.3, 20, cz - 4, 0.24), beaconWarm, 0);
    beacons.add(beaconBulb(cx + 3.3, 20, cz + 4, 0.24), beaconWarm, 0);
  }

  addRtgCrane(-61, -52.06, rtgGrey, -3, 4.5);
  addRtgCrane(-61, 41.1, rtgRed, 5, 9);
  addRtgCrane(-103, -10.14, rtgRed, 2, 3);
  addRtgCrane(-6, -62.6, rtgGrey, -6, 7);
  addRtgCrane(-12, 60.1, rtgGrey, 4, 5);

  for (const [mx, mz, mh] of [
    [-67.5, -22, 32],
    [-67.5, 31, 32],
    [-122, 4, 34],
    [-12.6, -53, 30],
    [-12.6, 51, 30],
    [-140, -84, 34],
    [-96, 96, 34],
    [0.2, -100, 30],
    [-52, -70, 28],
    [-55, 72, 28],
    [-84, -45, 34],
    [-84, 24, 34],
    [-25, -84, 30],
    [-28, 90, 30],
    [-120, 60, 34],
    [10.5, 49, 26],
  ]) {
    add(cylAt(0.14, 0.3, mh, 'y', mx, mh / 2, mz, 6), steelTrim);
    add(cylAt(1.5, 1.5, 0.18, 'y', mx, mh - 0.5, mz, 8), darkIron);
    for (const [dx, dz] of [
      [-1.4, 0],
      [1.4, 0],
      [0, -1.4],
      [0, 1.4],
    ]) {
      add(boxRange(mx + dx - 0.25, mh - 0.95, mz + dz - 0.25, mx + dx + 0.25, mh - 0.6, mz + dz + 0.25), darkIron);
      beacons.add(beaconBulb(mx + dx, mh - 1.05, mz + dz, 0.2), beaconWarm, 0);
    }
  }

  for (const [tx, tz, th] of [
    [-158, -30, 62],
    [-76, -128, 48],
    [-150, 104, 54],
  ]) {
    const triPts: Array<[number, number]> = [
      [-1.1, -0.638],
      [1.1, -0.638],
      [0, 1.265],
    ];
    for (const [px, pz] of triPts) add(strutBetween([tx + px, 0, tz + pz], [tx + px * 0.3, th, tz + pz * 0.3], 0.07, 4), [0.42, 0.14, 0.1]);
    for (let y = 3, row = 0; y < th; y += 6, row++) {
      for (let i = 0; i < 3; i++) {
        const a = triPts[i];
        const b = triPts[(i + 1) % 3];
        const t0 = 1 - (0.7 * y) / th;
        const t1 = 1 - (0.7 * Math.min(th, y + 6)) / th;
        add(strutBetween([tx + a[0] * t0, y, tz + a[1] * t0], [tx + b[0] * t1, Math.min(th, y + 6), tz + b[1] * t1], 0.04, 3), row % 2 ? lightTrim : [0.42, 0.14, 0.1]);
      }
    }
    for (const ang of [0.5, 2.6, 4.7]) add(strutBetween([tx, th * 0.72, tz], [tx + Math.cos(ang) * th * 0.5, 0, tz + Math.sin(ang) * th * 0.5], 0.025, 3), darkIron);
    add(strutBetween([tx, th, tz], [tx, th + 5, tz], 0.04, 3), darkIron);
    add(boxRange(tx - 0.9, th * 0.8, tz - 0.25, tx + 0.9, th * 0.8 + 1.6, tz + 0.25), lightTrim);
    beacons.add(beaconBulb(tx, th + 0.4, tz, 0.35), beaconRed, 2.4, rnd(), 0.45);
    beacons.add(beaconBulb(tx, th * 0.55, tz, 0.28), beaconRed, 0);
  }

  for (const [wx, wz, len] of [
    [-178, -70, 90],
    [-182, 40, 110],
    [-60, -150, 70],
    [-70, 150, 80],
  ]) {
    const rot = Math.abs(wz) > 120;
    const wBox = (a: number, y0: number, b: number, c: number, y1: number, d: number, tint: RgbTriple) =>
      add(rot ? boxRange(wx + a, y0, wz + b, wx + c, y1, wz + d) : boxRange(wx + b, y0, wz + a, wx + d, y1, wz + c), tint);
    wBox(-len / 2, 0, -16, len / 2, 9.5, 16, [0.2, 0.22, 0.24]);
    wBox(-len / 2, 9.5, -16.4, len / 2, 9.9, 16.4, [0.12, 0.12, 0.13]);
    wBox(-len / 2, 9.9, -10, len / 2, 12.2, 10, [0.17, 0.18, 0.2]);
    wBox(-len / 2 + 4, 12.2, -1.2, len / 2 - 4, 13.3, 1.2, [0.13, 0.13, 0.14]);
    for (let u = -len / 2 + 6; u < len / 2 - 5; u += 12) {
      wBox(u - 0.25, 0, -16.2, u + 0.25, 9.5, 16.2, [0.13, 0.14, 0.15]);
      if ((u | 0) % 3 === 0) wBox(u + 2, 0, -16.1, u + 8, 6.2, 16.1, [0.06, 0.06, 0.07]);
    }
  }

  buildStsCrane(ctx, beacons, { into: batch, mat: matWhite, dz: 66 });

  (
    [
      [-132, 1.15, true, [0.14, 0.17, 0.21]],
      [-186, 1.25, false, [0.14, 0.17, 0.21]],
      [-252, 1.35, true, [0.26, 0.12, 0.06]],
      [-336, 1.4, false, [0.26, 0.12, 0.06]],
      [128, 1.2, false, [0.14, 0.17, 0.21]],
      [182, 1.3, true, [0.24, 0.25, 0.27]],
      [250, 1.4, false, [0.24, 0.25, 0.27]],
      [330, 1.45, true, [0.26, 0.12, 0.06]],
    ] as Array<[number, number, boolean, RgbTriple]>
  ).forEach(([cz, scale, up, tint], idx) => {
    const tip = buildDistantCraneSilhouette(batch, matWhite, 23.5, cz, { s: scale, up, tint });
    beacons.add(beaconBulb(tip[0], tip[1], tip[2], 0.45 * scale), beaconRed, 2.6 + (idx % 3) * 0.35, idx * 0.37, 0.45);
  });

  add(boxRange(-230, -1.6, -384, 30, -0.12, 425), [0.24, 0.24, 0.25]);

  function addDistantShip(x0: number, x1: number, z0: number, z1: number, deckY: number, hullTint: RgbTriple, houseFrac: number): void {
    add(boxRange(x0, -1.6, z0, x1, deckY, z1), hullTint);
    add(boxRange(x0, -1.6, z0, x1, 0.8, z1 + 0.2), [0.42, 0.14, 0.1]);
    const hz = z0 + (z1 - z0) * houseFrac;
    add(boxRange(x0 + 2, deckY, hz - 7, x1 - 2, deckY + 17, hz + 7), [0.72, 0.73, 0.7]);
    add(boxRange((x0 + x1) / 2 - 3, deckY + 17, hz - 5, (x0 + x1) / 2 + 3, deckY + 24, hz + 1), [0.2, 0.3, 0.45]);
    for (let cx = z0 + 12; cx < z1 - 12; cx += 13.2) {
      if (Math.abs(cx + 6 - hz) < 14) continue;
      const h = 2.6 * (2 + Math.floor(rnd() * 4));
      add(boxRange(x0 + 1, deckY, cx, (x0 + x1) / 2 - 0.2, deckY + h, cx + 12.2), BULK_SHIP_COLORS[Math.floor(rnd() * BULK_SHIP_COLORS.length)]);
      add(
        boxRange((x0 + x1) / 2 + 0.2, deckY, cx, x1 - 1, deckY + h - 2.6 * Math.floor(rnd() * 2), cx + 12.2),
        BULK_SHIP_COLORS[Math.floor(rnd() * BULK_SHIP_COLORS.length)],
      );
    }
    beacons.add(beaconBulb((x0 + x1) / 2, deckY + 26, hz, 0.4), [5, 4.6, 3.8], 0);
  }

  addDistantShip(34, 62, 140, 345, 11, [0.1, 0.13, 0.2], 0.78);
  addDistantShip(34, 58, -360, -205, 10, [0.2, 0.08, 0.07], 0.2);
  addDistantShip(470, 500, -190, -40, 9, [0.12, 0.14, 0.17], 0.8);
  addDistantShip(600, 626, 160, 300, 9, [0.16, 0.12, 0.1], 0.2);

  for (let bz = 340; bz > -66; bz -= 12.5) {
    const bx = 398 + Math.sin(bz * 0.013) * 14 + (rnd() - 0.5) * 3;
    const block = boxRange(-6 - rnd() * 2, -1.6, -7, 6 + rnd() * 2, 2.2 + rnd() * 1.2, 7);
    block.rotateY((rnd() - 0.5) * 0.5);
    block.translate(bx, 0, bz);
    add(block, [0.2, 0.21, 0.22]);
  }
  {
    add(cylAt(5, 6, 3.6, 'y', 399, 0.2, -72, 10), [0.3, 0.3, 0.3]);
    add(cylAt(1.7, 2.3, 6, 'y', 399, 5, -72, 10), [0.85, 0.85, 0.82]);
    add(cylAt(1.5, 1.7, 4, 'y', 399, 10, -72, 10), [0.62, 0.14, 0.1]);
    add(cylAt(1.3, 1.5, 4, 'y', 399, 14, -72, 10), [0.85, 0.85, 0.82]);
    add(cylAt(2, 2, 0.3, 'y', 399, 16.1, -72, 10), [0.3, 0.3, 0.32]);
    add(cylAt(0.2, 1.3, 1.2, 'y', 399, 18.9, -72, 8), [0.25, 0.25, 0.27]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      const px = 399 + Math.cos(a) * 1.1;
      const pz = -72 + Math.sin(a) * 1.1;
      add(boxRange(px - 0.06, 16.2, pz - 0.06, px + 0.06, 18.3, pz + 0.06), [0.25, 0.25, 0.27]);
    }
    beacons.add(beaconBulb(399, 17.25, -72, 0.85), [16, 15, 11], 6, 0, 0.09);
  }

  const coastX = 300;
  add(boxRange(coastX - 330, -1.6, -520, coastX + 330, 2.2, -430), [0.16, 0.17, 0.18]);
  for (const [tx, tz, rad, th] of [
    [-150, -452, 17, 15],
    [-112, -458, 17, 15],
    [-76, -450, 13, 18],
    [20, -455, 20, 14],
    [64, -462, 20, 14],
    [104, -452, 14, 19],
    [136, -462, 14, 19],
    [210, -456, 22, 12],
  ]) {
    add(cylAt(rad, rad, th, 'y', coastX + tx, 2.2 + th / 2, tz, 14), [0.62, 0.63, 0.62]);
    add(cylAt(rad * 0.2, rad, th * 0.12, 'y', coastX + tx, 2.2 + th * 1.06, tz, 14), [0.52, 0.53, 0.53]);
  }
  for (const [sx, sz, sh, sr] of [
    [-32, -470, 96, 3.2],
    [168, -475, 70, 2.6],
  ]) {
    add(cylAt(sr * 0.62, sr, sh, 'y', coastX + sx, 2.2 + sh / 2, sz, 10), [0.5, 0.5, 0.5]);
    for (const band of [0.82, 0.94]) add(cylAt(sr * 0.66, sr * 0.7, sh * 0.05, 'y', coastX + sx, 2.2 + sh * band, sz, 10), [0.6, 0.15, 0.1]);
    beacons.add(beaconBulb(coastX + sx, 3.2 + sh, sz, 0.9), beaconRed, 2.2, rnd(), 0.5);
    beacons.add(beaconBulb(coastX + sx + sr, 2.2 + sh * 0.55, sz, 0.7), beaconRed, 2.2, rnd(), 0.5);
  }
  for (const [bx, bz, bw, bh, bd] of [
    [-230, -455, 70, 16, 30],
    [-10, -445, 30, 22, 18],
    [0, -452, 8, 44, 8],
    [-18, -450, 5, 36, 5],
    [270, -450, 60, 12, 30],
    [150, -448, 26, 28, 14],
  ]) {
    add(boxRange(coastX + bx - bw / 2, 2.2, bz - bd / 2, coastX + bx + bw / 2, 2.2 + bh, bz + bd / 2), [0.34, 0.36, 0.38]);
  }
  for (let i = 0; i < 26; i++) {
    beacons.add(
      beaconBulb(coastX - 300 + rnd() * 600, 6 + rnd() * 26, -436 + rnd() * 6, 0.55),
      rnd() > 0.3 ? beaconWarm : [3, 3.4, 3.8],
      0,
    );
  }

  const root = batch.build({ cast: false, recv: false });
  root.name = 'skyline';
  return { root, tris: batch.tris };
}

function createGulls(_ctx: GameContext, uTime: { value: number }, count = 12): THREE.Mesh {
  const rnd = makeLcg(5521);
  const pos: number[] = [];
  const orbit: number[] = [];
  const par: number[] = [];
  const wingVerts = [
    [0.15, 0, 0, 0],
    [-0.13, 0, 0, 0],
    [-0.24, 0, 0.8, 1],
    [0.15, 0, 0, 0],
    [-0.24, 0, -0.8, 1],
    [-0.13, 0, 0, 0],
  ];
  for (let i = 0; i < count; i++) {
    const center =
      i % 3 === 0 ? [54 + rnd() * 30, 9 + rnd() * 14, -4 + rnd() * 56] : [16 + rnd() * 26, 33 + rnd() * 12, -14 + rnd() * 28];
    const radius = 9 + rnd() * 16;
    const speed = (0.16 + rnd() * 0.16) * (rnd() > 0.5 ? 1 : -1);
    const phase = rnd() * 6.283;
    const flapFreq = 5 + rnd() * 3;
    for (const v of wingVerts) {
      pos.push(v[0], v[1] - 60, v[2]);
      orbit.push(center[0], center[1], center[2], radius);
      par.push(speed, phase, flapFreq, v[3]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aOrbit', new THREE.Float32BufferAttribute(orbit, 4));
  geo.setAttribute('aPar', new THREE.Float32BufferAttribute(par, 4));

  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.2, 0.21, 0.23),
    side: THREE.DoubleSide,
    fog: false,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      `attribute vec4 aOrbit;\nattribute vec4 aPar;\nuniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `\n  float ga = aPar.y + uTime * aPar.x;\n  float gdir = sign(aPar.x);\n  vec3 gfw = vec3(-sin(ga), 0.0, cos(ga)) * gdir;\n  vec3 grt = vec3(gfw.z, 0.0, -gfw.x);\n  vec3 gl = position + vec3(0.0, 60.0, 0.0);\n  float glide = smoothstep(-0.2, 0.5, sin(uTime * 0.31 + aPar.y * 3.0));\n  float gflap = sin(uTime * aPar.z + aPar.y * 7.0) * mix(0.12, 0.55, glide) + 0.18;\n  gl.y += aPar.w * gflap * abs(gl.z);\n  gl.z *= mix(1.0, 0.86, aPar.w * abs(gflap));\n  vec3 gc = aOrbit.xyz + vec3(cos(ga), 0.0, sin(ga)) * aOrbit.w + vec3(0.0, sin(ga * 0.7 + aPar.y) * 2.2 + sin(uTime * 0.23 + aPar.y) * 1.5, 0.0);\n  vec3 transformed = gc + gfw * gl.x + grt * gl.z + vec3(0.0, gl.y - 0.3 * gdir * gl.z, 0.0);`,
      );
  };
  mat.customProgramCacheKey = () => 'saltline-gulls';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.name = 'gulls';
  return mesh;
}

const BACKDROP_SUBVIEWS = ['crane', 'ship', 'boat', 'sky'];

function assembleBackdrop(
  ctx: GameContext,
  { only = null, isShowcase = false }: { only?: string | null; isShowcase?: boolean } = {},
): BackdropModule & Record<string, unknown> {
  const showPart = (name: string) => !only || only === name;
  const root = new THREE.Group();
  root.name = 'backdrop';

  const beacons = createBeaconBatch();
  const boatBase = new THREE.Vector3(31.5, -1.6, 21);
  if (isShowcase) boatBase.set(24, 0.34, 15);

  let boat: ReturnType<typeof buildPatrolBoat> | null = null;
  let crane: ReturnType<typeof buildStsCrane> = null;
  let ship: ReturnType<typeof buildShip> | null = null;
  let sky: ReturnType<typeof buildSkyline> | null = null;
  let gulls: THREE.Mesh | null = null;

  if (showPart('boat')) {
    boat = buildPatrolBoat(ctx, beacons);
    boat.root.position.copy(boatBase);
    boat.root.rotation.y = -Math.PI / 2;
    root.add(boat.root);
    if (!isShowcase) {
      const lineBatch = new MaterialBatcher();
      const matRope = ctx.mats.get('rope');
      lineBatch.add(matRope, tubePolyline(catenaryPoints(v3(3.2, 0.95, 0.05), v3(4.6, 2.12, 2.3), 0.22, 7), 0.016, 5));
      lineBatch.add(matRope, tubePolyline(catenaryPoints(v3(-3.25, 0.82, 0.95), v3(-4.6, 2.12, 2.3), 0.2, 7), 0.016, 5));
      boat.root.add(lineBatch.build({ cast: false, recv: false }));
    }
  }
  if (showPart('crane')) {
    crane = buildStsCrane(ctx, beacons);
    if (crane) root.add(crane.root);
  }
  if (showPart('ship')) {
    ship = buildShip(ctx, beacons);
    root.add(ship.root);
  }
  if (showPart('sky')) {
    sky = buildSkyline(ctx, beacons);
    root.add(sky.root);
  }
  if (showPart('sky') || showPart('crane')) {
    gulls = createGulls(ctx, beacons.uTime, 12);
    root.add(gulls);
  }

  const lamps = beacons.build();
  if (lamps) {
    lamps.name = 'backdrop-lamps';
    lamps.frustumCulled = false;
    root.add(lamps);
  }
  ctx.scene.add(root);

  const colliders: unknown[] = [];
  const pushCol = (box: { min: [number, number, number]; max: [number, number, number]; noNav?: boolean }, surface: string) => {
    if (ctx.physics?.addBox) {
      colliders.push(ctx.physics.addBox(box.min, box.max, { surface, tag: 'backdrop', noNav: !!box.noNav }));
    }
  };
  if (crane) for (const b of crane.colliders) pushCol(b, 'metal');
  if (ship) for (const b of ship.colliders) pushCol(b, 'metal');
  if (boat && !isShowcase) pushCol({ min: [30.25, -1.7, 17.4], max: [32.8, -0.7, 24.6] }, 'rubber');

  let tris = 0;
  let drawCalls = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      drawCalls++;
      const geo = (obj as THREE.Mesh).geometry;
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    }
  });

  let elapsed = 0;
  function update(dt: number): void {
    elapsed += dt;
    beacons.uTime.value = elapsed;
    if (crane) {
      const sp = crane.spreader;
      sp.rotation.x = 0.012 * Math.sin(elapsed * 0.52) + 0.004 * Math.sin(elapsed * 1.31 + 1);
      sp.rotation.z = 0.009 * Math.sin(elapsed * 0.41 + 1.1);
    }
    if (ship) ship.radar.rotation.y = elapsed * 1.9;
    if (boat) {
      boat.root.position.y = boatBase.y + (isShowcase ? 0 : 0.05 * Math.sin(elapsed * 1.15) + 0.025 * Math.sin(elapsed * 2.3 + 1.3));
      boat.hullGrp.rotation.x = 0.05 * Math.sin(elapsed * 0.9 + 0.4) + 0.016 * Math.sin(elapsed * 2.1);
      boat.hullGrp.rotation.z = 0.02 * Math.sin(elapsed * 1.3 + 2);
    }
  }
  update(0);

  return {
    update,
    root,
    boat: boat ? boat.root : new THREE.Object3D(),
    crane: crane ? crane.root : null,
    ship: ship ? ship.root : null,
    skyline: sky ? sky.root : null,
    gulls,
    lamps,
    colliders,
    spreader: crane ? crane.spreader : null,
    boatBase,
    extractionPoint: new THREE.Vector3(30, 0, 20),
    shipName: 'KITTIWAKE',
    craneId: 'SALTLINE 04',
    stats: { tris: Math.round(tris), drawCalls },
  };
}

export async function createBackdrop(ctx: GameContext): Promise<BackdropModule & Record<string, unknown>> {
  return assembleBackdrop(ctx, {});
}

export function showcase(ctx: GameContext): ShowcaseResult {
  const only = ctx.params && BACKDROP_SUBVIEWS.includes(ctx.params.bshow) ? ctx.params.bshow : null;
  const built = assembleBackdrop(ctx, { only, isShowcase: true });
  console.log('[backdrop] ' + JSON.stringify(built.stats));
  const views: Record<string, { cam: [number, number, number]; target: [number, number, number] }> = {
    crane: { cam: [0, 1.7, 27], target: [33, 13, 0] },
    ship: { cam: [24, 1.7, -2], target: [38, 9, -24] },
    boat: { cam: [19.5, 1.7, 11.5], target: [24, 0.9, 15] },
    sky: { cam: [-32, 1.7, 6], target: [30, 9, 0] },
  };
  const camCfg = (only && views[only]) || views.crane;
  return {
    ...camCfg,
    update: (dt: number) => built.update(dt),
  };
}

export { createBackdrop as pv, showcase as MR };
