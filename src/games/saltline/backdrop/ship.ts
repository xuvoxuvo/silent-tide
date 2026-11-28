/**
 * Procedural moored cargo feeder "KITTIWAKE" and bobbing harbor workboat geometry.
 * 程序化靠泊货轮 “KITTIWAKE” 与随波摇曳的小型工作艇几何生成器。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import {
  MaterialBatcher,
  addRailing,
  beamBetween,
  beaconBulb,
  boxRange,
  catenaryPoints,
  cylAt,
  getPaintedMat,
  planeAt,
  strutBetween,
  tubePolyline,
  v3,
  weatherRgb,
} from './helpers.js';
import type { BlinkingBeaconBatch, RgbTriple } from './helpers.js';

const SHIP_CENTER_X = 41;
const SHIP_HALF_BEAM = 8;
const SHIP_BOW_Z = -9;
const SHIP_LEN = 63;
const SHIP_KEEL_Y = -4.4;
const SHIP_DECK_Y = 13;
const SHIP_WATERLINE_Y = -1.6;

const smooth01 = (edge0: number, edge1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const sheerRaise = (s: number): number =>
  1.7 * Math.pow(Math.max(0, 1 - s / 20), 2) + 0.5 * Math.pow(Math.max(0, (s - (SHIP_LEN - 12)) / 12), 2);
const mainDeckY = (s: number): number => SHIP_DECK_Y + sheerRaise(s);
const bulwarkHeight = (s: number): number => 1.15 * (1 - smooth01(14.5, 18, s) + smooth01(SHIP_LEN - 10.5, SHIP_LEN - 8, s));
const gunwaleY = (s: number): number => mainDeckY(s) + bulwarkHeight(s);
const bowTopY = gunwaleY(0);

function hullPoint(s: number, y: number, side: number): THREE.Vector3 {
  const rake = (bowTopY - y) * 0.22;
  const bowMask = Math.max(0, 1 - s / 22);
  const z = SHIP_BOW_Z - s - rake * bowMask;
  const hNorm = Math.min(1, Math.max(0, (y - SHIP_WATERLINE_Y) / (SHIP_DECK_Y - SHIP_WATERLINE_Y)));
  const entryLen = 17 - 8.5 * Math.pow(hNorm, 1.3);
  const u = s / entryLen;
  const flare = u >= 1 ? 1 : Math.pow(Math.sin((u * Math.PI) / 2), 0.72);
  let halfW = 0.2 + (SHIP_HALF_BEAM - 0.2) * flare;
  const sternT = (s - (SHIP_LEN - 10)) / 10;
  if (sternT > 0) halfW *= 1 - 0.24 * sternT * sternT * (1 - 0.6 * hNorm);
  return v3(SHIP_CENTER_X + side * halfW, y, z);
}

function hullNormal(s: number, y: number, side: number): THREE.Vector3 {
  const ds = hullPoint(s + 0.05, y, side).sub(hullPoint(Math.max(0, s - 0.05), y, side));
  const dy = hullPoint(s, y + 0.05, side).sub(hullPoint(s, y - 0.05, side));
  const n = ds.cross(dy).normalize();
  if (n.x * side + n.z * 0.25 < 0) n.negate();
  return n;
}

function hullSurfacePatch(
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  side: number,
  offset = 0.012,
  segS = 6,
  segY = 1,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    for (let is = 0; is <= segS; is++) {
      const s = s0 + ((s1 - s0) * is) / segS;
      const y = y0 + ((y1 - y0) * iy) / segY;
      const n = hullNormal(s, y, side);
      const p = hullPoint(s, y, side).addScaledVector(n, offset);
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      uv.push(side < 0 ? 1 - is / segS : is / segS, iy / segY);
    }
  }
  const stride = segS + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let is = 0; is < segS; is++) {
      const a = iy * stride + is;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      if (side > 0) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

class HullSurfaceBuilder {
  private p: number[] = [];
  private n: number[] = [];
  private u: number[] = [];
  private c: number[] = [];

  private pushVert(pos: THREE.Vector3, normal: THREE.Vector3, uu: number, vv: number, col: number[]): void {
    this.p.push(pos.x, pos.y, pos.z);
    this.n.push(normal.x, normal.y, normal.z);
    this.u.push(uu, vv);
    this.c.push(col[0], col[1], col[2]);
  }

  quad(pts: THREE.Vector3[], normals: THREE.Vector3[], uvs: Array<[number, number]>, cols: number[][]): void {
    const e1 = pts[1].clone().sub(pts[0]);
    const e2 = pts[3].clone().sub(pts[0]);
    const order = e1.cross(e2).dot(normals[0]) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) this.pushVert(pts[k], normals[k], uvs[k][0], uvs[k][1], cols[k]);
  }

  buildGeo(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return geo;
  }
}

const hash2i = (a: number, b: number): number => {
  let h = Math.imul(a + 31, 374761393) ^ Math.imul(b + 17, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export interface ShipResult {
  root: THREE.Group;
  radar: THREE.Group;
  colliders: Array<{ min: [number, number, number]; max: [number, number, number] }>;
  tris: number;
  name: string;
}

/** Build the docked feeder vessel "KITTIWAKE" with containers, superstructure, bridge, mooring lines, and rotating radar. */
export function buildShip(ctx: GameContext, beacons: BlinkingBeaconBatch): ShipResult {
  const batch = new MaterialBatcher();
  const matHull = getPaintedMat(ctx, 'hull_paint');
  const matBoot = getPaintedMat(ctx, 'hull_red');
  const matWhite = getPaintedMat(ctx, 'paint_white');
  const matDark = ctx.mats.get('steel_dark');
  const matGalv = ctx.mats.get('steel_galv');
  const matRope = ctx.mats.get('rope');
  const matRubber = ctx.mats.get('rubber');

  const warmWin: RgbTriple = [2.6, 1.75, 0.95];
  const addWindow = (geo: THREE.BufferGeometry) => beacons.add(geo, warmWin, 0);
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry | THREE.BufferGeometry[] | null | undefined, tint?: RgbTriple) =>
    batch.add(mat, geo, tint);

  const stations = [0, 0.35, 0.9, 1.8, 3, 4.5, 6, 8, 10, 12, 14.5, 17, 20];
  for (let s = 23; s < SHIP_LEN - 0.5; s += 3) stations.push(s);
  stations.push(SHIP_LEN);

  const deckFracs = [0, 0.17, 0.34, 0.5, 0.66, 0.83, 1];
  const sampleYs = (s: number): number[] => {
    const deck = mainDeckY(s);
    const ys = [SHIP_KEEL_Y, -2.3, -0.4, 1];
    for (let i = 1; i < deckFracs.length; i++) ys.push(1 + (deck - 1) * deckFracs[i]);
    ys.push(gunwaleY(s));
    return ys;
  };

  const yBins = 10;
  const bootBin = 3;
  const lowerHull = new HullSurfaceBuilder();
  const upperHull = new HullSurfaceBuilder();

  const plateColor = (pt: THREE.Vector3, yIdx: number, topEdge: boolean, plateTone: number): RgbTriple => {
    const w = weatherRgb(pt.x * 0.6, pt.y, pt.z * 0.6, undefined, 0.8);
    const c: RgbTriple = [w[0] * plateTone, w[1] * plateTone, w[2] * plateTone];
    if (yIdx < bootBin) {
      if (pt.y < -0.2) {
        c[0] *= 0.55;
        c[1] *= 0.72;
        c[2] *= 0.55;
      } else if (topEdge) {
        c[0] *= 1.12;
        c[2] *= 0.92;
      }
    } else if (pt.y < 1.1) {
      c[0] *= 1.7;
      c[1] *= 1.62;
      c[2] *= 1.45;
    }
    return c;
  };

  for (const side of [-1, 1]) {
    for (let is = 0; is < stations.length - 1; is++) {
      const s0 = stations[is];
      const s1 = stations[is + 1];
      const ys0 = sampleYs(s0);
      const ys1 = sampleYs(s1);
      for (let iy = 0; iy < yBins; iy++) {
        if (iy === yBins - 1 && bulwarkHeight(s0) < 0.02 && bulwarkHeight(s1) < 0.02) continue;
        const tone = (iy < bootBin ? 0.8 : 0.58) + 0.36 * hash2i(is * 7 + (side > 0 ? 100 : 0), iy);
        const pts = [
          hullPoint(s0, ys0[iy], side),
          hullPoint(s1, ys1[iy], side),
          hullPoint(s1, ys1[iy + 1], side),
          hullPoint(s0, ys0[iy + 1], side),
        ];
        const norms = [
          hullNormal(s0, ys0[iy], side),
          hullNormal(s1, ys1[iy], side),
          hullNormal(s1, ys1[iy + 1], side),
          hullNormal(s0, ys0[iy + 1], side),
        ];
        const uvs: Array<[number, number]> = [
          [s0, ys0[iy]],
          [s1, ys1[iy]],
          [s1, ys1[iy + 1]],
          [s0, ys0[iy + 1]],
        ];
        const cols = [
          plateColor(pts[0], iy, false, tone),
          plateColor(pts[1], iy, false, tone),
          plateColor(pts[2], iy, true, tone),
          plateColor(pts[3], iy, true, tone),
        ];
        if (s0 > 1.5 && iy >= 2 && iy < yBins - 1) {
          const mid = pts[0].clone().add(pts[1]).add(pts[2]).add(pts[3]).multiplyScalar(0.25);
          for (let k = 0; k < 4; k++) norms[k].addScaledVector(mid.clone().sub(pts[k]).normalize(), 0.075).normalize();
        }
        (iy < bootBin ? lowerHull : upperHull).quad(pts, norms, uvs, cols);
      }
    }
  }

  {
    const ysBow = sampleYs(0);
    const ysStern = sampleYs(SHIP_LEN);
    const bowN = v3(0, 0.2, 1).normalize();
    const sternN = v3(0, 0, -1);
    const upN = v3(0, 1, 0);
    for (let iy = 0; iy < yBins; iy++) {
      const c = iy < bootBin ? [0.8, 0.8, 0.8] : [0.9, 0.9, 0.9];
      const target = iy < bootBin ? lowerHull : upperHull;
      target.quad(
        [hullPoint(0, ysBow[iy], -1), hullPoint(0, ysBow[iy], 1), hullPoint(0, ysBow[iy + 1], 1), hullPoint(0, ysBow[iy + 1], -1)],
        [bowN, bowN, bowN, bowN],
        [
          [0, ysBow[iy]],
          [0.4, ysBow[iy]],
          [0.4, ysBow[iy + 1]],
          [0, ysBow[iy + 1]],
        ],
        [c, c, c, c],
      );
      target.quad(
        [
          hullPoint(SHIP_LEN, ysStern[iy], -1),
          hullPoint(SHIP_LEN, ysStern[iy], 1),
          hullPoint(SHIP_LEN, ysStern[iy + 1], 1),
          hullPoint(SHIP_LEN, ysStern[iy + 1], -1),
        ],
        [sternN, sternN, sternN, sternN],
        [
          [0, ysStern[iy]],
          [14, ysStern[iy]],
          [14, ysStern[iy + 1]],
          [0, ysStern[iy + 1]],
        ],
        [c, c, c, c],
      );
    }
    for (let is = 0; is < stations.length - 1; is++) {
      const a = hullPoint(stations[is], mainDeckY(stations[is]), -1);
      const b = hullPoint(stations[is], mainDeckY(stations[is]), 1);
      const c = hullPoint(stations[is + 1], mainDeckY(stations[is + 1]), 1);
      const d = hullPoint(stations[is + 1], mainDeckY(stations[is + 1]), -1);
      const col = [0.75, 0.72, 0.7];
      lowerHull.quad(
        [a, b, c, d],
        [upN, upN, upN, upN],
        [
          [a.x, a.z],
          [b.x, b.z],
          [c.x, c.z],
          [d.x, d.z],
        ],
        [col, col, col, col],
      );
    }
  }
  add(matBoot, lowerHull.buildGeo());
  add(matHull, upperHull.buildGeo());

  {
    const surfPt = (s: number, y: number) => hullPoint(s, y, -1).addScaledVector(hullNormal(s, y, -1), 0.012);
    const weldTint: RgbTriple = [1.05, 0.92, 0.8];
    for (let is = 2; is < stations.length - 1; is++) {
      const ys0 = sampleYs(stations[is]);
      const ys1 = sampleYs(stations[is + 1]);
      for (let iy = 4; iy <= 9; iy++) add(matHull, beamBetween(surfPt(stations[is], ys0[iy]), surfPt(stations[is + 1], ys1[iy]), 0.03, 0.045), weldTint);
      for (let iy = 3; iy < 9; iy++) {
        if ((is + iy) % 2 === 0) add(matHull, beamBetween(surfPt(stations[is], ys0[iy]), surfPt(stations[is], ys0[iy + 1]), 0.035, 0.03), weldTint);
      }
    }
  }

  for (const side of [-1, 1]) {
    for (let is = 3; is < stations.length - 1; is++) {
      const rub = (s: number, y: number) => hullPoint(s, y, side).addScaledVector(hullNormal(s, y, side), 0.07);
      add(matHull, beamBetween(rub(stations[is], 9.6), rub(stations[is + 1], 9.6), 0.16, 0.3), [0.55, 0.55, 0.55]);
      if (bulwarkHeight(stations[is]) > 0.6 && bulwarkHeight(stations[is + 1]) > 0.6) {
        add(matDark, strutBetween(hullPoint(stations[is], gunwaleY(stations[is]), side), hullPoint(stations[is + 1], gunwaleY(stations[is + 1]), side), 0.07, 6));
      }
    }
    for (let is = 0; is < 3; is++) {
      add(matDark, strutBetween(hullPoint(stations[is], gunwaleY(stations[is]), side), hullPoint(stations[is + 1], gunwaleY(stations[is + 1]), side), 0.07, 6));
    }

    const railPts: THREE.Vector3[] = [];
    for (let s = 18; s <= SHIP_LEN - 10.4; s += 3) railPts.push(hullPoint(s, mainDeckY(s), side).add(v3(-side * 0.12, 0, 0)));
    addRailing(batch, matDark, railPts, { h: 1.05, post: 1.5, r: 0.028 });

    const hawseS = 4.6;
    const hawseY = mainDeckY(hawseS) - 2.3;
    const hawseP = hullPoint(hawseS, hawseY, side);
    const hawseN = hullNormal(hawseS, hawseY, side);
    add(matDark, strutBetween(hawseP.clone().addScaledVector(hawseN, -0.3), hawseP.clone().addScaledVector(hawseN, 0.22), 0.5, 12, true));
    const anc = (s: number, y: number, off: number) => hullPoint(s, y, side).addScaledVector(hullNormal(s, y, side), off);
    add(matDark, beamBetween(anc(hawseS, hawseY - 0.1, 0.34), anc(hawseS, hawseY - 2.3, 0.3), 0.22, 0.22, 0.03));
    add(matDark, beamBetween(anc(hawseS - 0.95, hawseY - 2.45, 0.34), anc(hawseS + 0.95, hawseY - 2.45, 0.34), 0.42, 0.42, 0.05));
    for (const fl of [-0.8, 0.8]) {
      add(matDark, beamBetween(anc(hawseS + fl, hawseY - 2.4, 0.3), anc(hawseS + fl * 1.1, hawseY - 1.1, 0.34), 0.5, 0.12, 0.02));
    }
  }

  const shipNameLabel = ctx.mats.label('KITTIWAKE', { color: 'white', font: 'sans', distress: 0.3 });
  {
    const len = Math.min(12, 1.7 * Math.max(2, shipNameLabel.aspect || 6));
    add(shipNameLabel.material, hullSurfacePatch(7.6, 7.6 + len, 10.25, 10.25 + 1.7, -1, 0.014, 10, 1));
    add(shipNameLabel.material, hullSurfacePatch(7.6, 7.6 + len, 10.25, 10.25 + 1.7, 1, 0.014, 10, 1));
  }
  const rustDecal = ctx.mats.decal('rust_run');
  add(rustDecal.material, hullSurfacePatch(4.6 - 0.8, 4.6 + 0.8, mainDeckY(4.6) - 9.5, mainDeckY(4.6) - 2.6, -1, 0.012, 2, 3));

  for (let s = 21.5; s < SHIP_LEN - 11; s += 5.5) {
    const p = hullPoint(s, SHIP_DECK_Y - 0.45, -1);
    add(matDark, boxRange(p.x - 0.04, p.y - 0.09, p.z - 0.3, p.x + 0.01, p.y + 0.09, p.z + 0.3));
    const dripH = 2.6 + 3.2 * hash2i(Math.round(s * 10), 5);
    add(rustDecal.material, hullSurfacePatch(s - 0.45, s + 0.45, SHIP_DECK_Y - 0.5 - dripH, SHIP_DECK_Y - 0.5, -1, 0.012, 1, 1));
  }

  for (const s of [6.4, SHIP_LEN - 7]) {
    for (let i = 0; i < 9; i++) {
      const y = 1.6 + i * 0.62;
      add(matWhite, hullSurfacePatch(s, s + (i % 2 ? 0.28 : 0.5), y, y + 0.13, -1, 0.01, 1, 1), [1.1, 1.1, 1.05]);
    }
  }
  add(matWhite, hullSurfacePatch(33, 33.9, 3.2, 3.3, -1, 0.01, 1, 1), [1.1, 1.1, 1.05]);
  add(matWhite, hullSurfacePatch(33.4, 33.5, 2.4, 4.1, -1, 0.01, 1, 1), [1.1, 1.1, 1.05]);

  const fcY = mainDeckY(7);
  for (const side of [-1, 1]) {
    add(matDark, cylAt(0.55, 0.55, 0.9, 'x', SHIP_CENTER_X + side * 1.5, fcY + 0.75, SHIP_BOW_Z - 6.2, 12));
    add(matDark, boxRange(SHIP_CENTER_X + side * 0.5, fcY, SHIP_BOW_Z - 6.9, SHIP_CENTER_X + side * 2.6, fcY + 0.5, SHIP_BOW_Z - 5.5, 0.04));
    for (const dz of [0, 0.7]) add(matDark, cylAt(0.16, 0.16, 0.7, 'y', SHIP_CENTER_X + side * 4.2, fcY + 0.35, SHIP_BOW_Z - 8.5 - dz, 8));
  }

  const foreMastZ = SHIP_BOW_Z - 10.5;
  const foreMastTop = fcY + 15;
  add(matWhite, cylAt(0.26, 0.42, 15, 'y', SHIP_CENTER_X, fcY + 7.5, foreMastZ, 10), [0.85, 0.8, 0.7]);
  add(matWhite, boxRange(SHIP_CENTER_X - 2.6, fcY + 10, foreMastZ - 0.12, SHIP_CENTER_X + 2.6, fcY + 10.24, foreMastZ + 0.12), [0.85, 0.8, 0.7]);
  add(matDark, strutBetween([SHIP_CENTER_X, foreMastTop, foreMastZ], [SHIP_CENTER_X, foreMastTop + 2.4, foreMastZ], 0.03, 5));
  for (const side of [-1, 1]) {
    add(matDark, strutBetween([SHIP_CENTER_X + side * 2.5, fcY + 10.2, foreMastZ], [SHIP_CENTER_X + side * 5.6, fcY + 0.6, foreMastZ - 1.2], 0.022, 4));
    add(matDark, strutBetween([SHIP_CENTER_X + side * 2.5, fcY + 10.2, foreMastZ], [SHIP_CENTER_X, foreMastTop, foreMastZ], 0.02, 4));
  }
  add(matDark, strutBetween([SHIP_CENTER_X, foreMastTop, foreMastZ], [SHIP_CENTER_X, bowTopY + 0.3, SHIP_BOW_Z - 0.4], 0.022, 4));
  add(matDark, strutBetween([SHIP_CENTER_X, bowTopY, SHIP_BOW_Z - 0.3], [SHIP_CENTER_X, bowTopY + 2.6, SHIP_BOW_Z - 0.15], 0.03, 5));

  const derrickBase = v3(SHIP_CENTER_X, fcY + 2.2, foreMastZ - 0.5);
  const derrickTip = v3(SHIP_CENTER_X + 1.2, fcY + 9.5, foreMastZ - 11.5);
  add(matWhite, strutBetween(derrickBase, derrickTip, 0.2, 8, true), [0.85, 0.8, 0.7]);
  add(matDark, strutBetween(derrickTip, [SHIP_CENTER_X, foreMastTop - 0.4, foreMastZ], 0.022, 4));
  add(matDark, strutBetween(derrickTip, [derrickTip.x, SHIP_DECK_Y + 4, derrickTip.z], 0.018, 4));
  add(matDark, boxRange(derrickTip.x - 0.18, SHIP_DECK_Y + 3.4, derrickTip.z - 0.18, derrickTip.x + 0.18, SHIP_DECK_Y + 4, derrickTip.z + 0.18, 0.04));
  beacons.add(beaconBulb(SHIP_CENTER_X, foreMastTop - 0.6, foreMastZ + 0.5, 0.14), [5, 4.6, 3.8], 0);

  const cargoColors: RgbTriple[] = [
    [0.62, 0.17, 0.13],
    [0.17, 0.29, 0.5],
    [0.2, 0.42, 0.3],
    [0.78, 0.36, 0.12],
    [0.8, 0.62, 0.16],
    [0.82, 0.83, 0.8],
    [0.4, 0.43, 0.47],
    [0.16, 0.42, 0.45],
  ];
  const bays: Array<[number, number]> = [
    [-45.6, 12.19],
    [-32.7, 12.19],
    [-22.8, 6.06],
  ];
  bays.forEach(([bz, len], bayIdx) => {
    add(matBoot, boxRange(SHIP_CENTER_X - 7.7, SHIP_DECK_Y, bz - len / 2 - 0.2, SHIP_CENTER_X + 7.7, SHIP_DECK_Y + 0.42, bz + len / 2 + 0.2, 0.04), [0.6, 0.6, 0.62]);
    for (let col = 0; col < 6; col++) {
      const cx = SHIP_CENTER_X + (col - 2.5) * 2.52;
      const tiers = bayIdx === 2 ? 2 : 2 + (hash2i(col * 3 + bayIdx, 9) > 0.4 ? 1 : 0);
      for (let tier = 0; tier < tiers; tier++) {
        const cy = SHIP_DECK_Y + 0.44 + tier * 2.61;
        const tint = cargoColors[Math.floor(hash2i(col * 5 + tier * 13 + bayIdx * 29, 2) * cargoColors.length)];
        add(matWhite, boxRange(cx - 1.22, cy, bz - len / 2, cx + 1.22, cy + 2.59, bz + len / 2, 0.035), tint);
        if (col === 0) {
          for (let rz = bz - len / 2 + 0.5; rz < bz + len / 2 - 0.3; rz += 0.58) {
            add(matWhite, boxRange(cx - 1.24, cy + 0.15, rz - 0.1, cx - 1.21, cy + 2.45, rz + 0.1), tint);
          }
        }
      }
    }
    for (const gz of [bz - len / 2 - 0.45, bz + len / 2 + 0.45]) {
      for (let k = 0; k <= 6; k++) {
        add(matDark, boxRange(SHIP_CENTER_X + (k - 3) * 2.52 - 0.05, SHIP_DECK_Y, gz - 0.05, SHIP_CENTER_X + (k - 3) * 2.52 + 0.05, SHIP_DECK_Y + 5.6, gz + 0.05));
      }
      for (const py of [SHIP_DECK_Y + 2.9, SHIP_DECK_Y + 5.6]) {
        add(matDark, boxRange(SHIP_CENTER_X - 7.6, py - 0.05, gz - 0.12, SHIP_CENTER_X + 7.6, py + 0.05, gz + 0.12));
      }
    }
  });

  const houseTint: RgbTriple = [0.92, 0.93, 0.92];
  const hsFront = -53;
  const hsBack = -66.5;
  const deckTiers: Array<[number, number, number, number]> = [
    [7.2, 13, 15.9, 0],
    [6.7, 15.9, 18.7, 0.5],
    [6.3, 18.7, 21.5, 1],
    [6.5, 21.5, 24.4, 1.5],
  ];
  deckTiers.forEach(([halfW, y0, y1, inset], tierIdx) => {
    add(matWhite, boxRange(SHIP_CENTER_X - halfW, y0, hsBack + inset * 0.4, SHIP_CENTER_X + halfW, y1, hsFront - inset, 0.08), houseTint);
    add(matWhite, boxRange(SHIP_CENTER_X - halfW - 0.7, y1 - 0.06, hsBack + inset * 0.4 - 0.3, SHIP_CENTER_X + halfW + 0.7, y1 + 0.06, hsFront - inset + 1), [0.7, 0.72, 0.72]);
    const railY = y1 + 0.06;
    const xL = SHIP_CENTER_X - halfW - 0.67;
    const xR = SHIP_CENTER_X + halfW + 0.67;
    const zF = hsFront - inset + 0.97;
    const zB = hsBack + inset * 0.4 - 0.27;
    addRailing(
      batch,
      matGalv,
      [
        [xL, railY, zB],
        [xL, railY, zF],
        [xR, railY, zF],
        [xR, railY, zB],
      ],
      { h: 1.05, post: 1.6, r: 0.026 },
    );
    if (tierIdx < 3) {
      for (let wz = hsFront - inset - 1.2, wi = 0; wz > hsBack + 1.5; wz -= 1.45, wi++) {
        const lit = hash2i(wi * 3 + tierIdx * 11, 4) > 0.8;
        for (const side of [-1, 1]) {
          const wg = boxRange(SHIP_CENTER_X + side * (halfW + 0.012) - 0.012, y0 + 1.25, wz - 0.33, SHIP_CENTER_X + side * (halfW + 0.012) + 0.012, y0 + 1.85, wz + 0.33);
          if (lit && side < 0) addWindow(wg);
          else add(matDark, wg);
        }
      }
      for (let wx = SHIP_CENTER_X - halfW + 1, wi = 0; wx < SHIP_CENTER_X + halfW - 0.6; wx += 1.5, wi++) {
        const wg = boxRange(wx - 0.33, y0 + 1.25, hsFront - inset - 0.01, wx + 0.33, y0 + 1.85, hsFront - inset + 0.014);
        if (hash2i(wi + tierIdx * 7, 8) > 0.84) addWindow(wg);
        else add(matDark, wg);
      }
    }
  });

  const bridgeY = 21.5;
  const bridgeZ = hsFront - 1.5;
  const bridgeHalfW = 6.5;
  add(matDark, boxRange(SHIP_CENTER_X - bridgeHalfW + 0.2, bridgeY + 1.3, bridgeZ - 0.01, SHIP_CENTER_X + bridgeHalfW - 0.2, bridgeY + 2.25, bridgeZ + 0.02));
  for (let wx = SHIP_CENTER_X - bridgeHalfW + 0.75, wi = 0; wx < SHIP_CENTER_X + bridgeHalfW - 0.4; wx += 1.05, wi++) {
    if (hash2i(wi, 21) > 0.62) addWindow(boxRange(wx - 0.44, bridgeY + 1.36, bridgeZ + 0.02, wx + 0.44, bridgeY + 2.19, bridgeZ + 0.03));
    add(matWhite, boxRange(wx + 0.48, bridgeY + 1.3, bridgeZ, wx + 0.57, bridgeY + 2.25, bridgeZ + 0.04), houseTint);
  }
  for (const side of [-1, 1]) {
    add(matDark, boxRange(SHIP_CENTER_X + side * bridgeHalfW - 0.02, bridgeY + 1.3, bridgeZ - 5, SHIP_CENTER_X + side * bridgeHalfW + 0.02, bridgeY + 2.25, bridgeZ - 0.2));
    add(matWhite, boxRange(SHIP_CENTER_X + side * 6.4, bridgeY - 0.12, bridgeZ - 3.4, SHIP_CENTER_X + side * 8.3, bridgeY + 0.02, bridgeZ + 0.9, 0.03), houseTint);
    add(matWhite, boxRange(SHIP_CENTER_X + side * 8.22, bridgeY, bridgeZ - 3.4, SHIP_CENTER_X + side * 8.3, bridgeY + 1.1, bridgeZ + 0.9), houseTint);
    add(matWhite, boxRange(SHIP_CENTER_X + side * 6.5, bridgeY, bridgeZ + 0.82, SHIP_CENTER_X + side * 8.3, bridgeY + 1.1, bridgeZ + 0.9), houseTint);
    add(matDark, beamBetween([SHIP_CENTER_X + side * 6.6, bridgeY - 2.6, bridgeZ - 1.2], [SHIP_CENTER_X + side * 8.1, bridgeY - 0.1, bridgeZ - 1.2], 0.12, 0.12));
    beacons.add(beaconBulb(SHIP_CENTER_X + side * 8.25, bridgeY + 1.35, bridgeZ - 0.4, 0.13), side < 0 ? [0.3, 5, 1.6] : [6, 0.4, 0.3], 0);
  }
  addWindow(boxRange(SHIP_CENTER_X - 2.2, 24.42, bridgeZ + 0.6, SHIP_CENTER_X - 1.6, 24.52, bridgeZ + 0.9));
  addWindow(boxRange(SHIP_CENTER_X + 1.6, 24.42, bridgeZ + 0.6, SHIP_CENTER_X + 2.2, 24.52, bridgeZ + 0.9));

  const mastBase = v3(SHIP_CENTER_X, 24.46, -57.5);
  add(matWhite, cylAt(0.16, 0.28, 8.5, 'y', mastBase.x, mastBase.y + 4.25, mastBase.z, 8), houseTint);
  add(matWhite, boxRange(mastBase.x - 2.4, mastBase.y + 5.2, mastBase.z - 0.08, mastBase.x + 2.4, mastBase.y + 5.36, mastBase.z + 0.08), houseTint);
  add(matWhite, boxRange(mastBase.x - 1.3, mastBase.y + 7.3, mastBase.z - 0.06, mastBase.x + 1.3, mastBase.y + 7.42, mastBase.z + 0.06), houseTint);
  add(matWhite, boxRange(mastBase.x - 0.5, mastBase.y + 3.2, mastBase.z, mastBase.x + 0.5, mastBase.y + 3.3, mastBase.z + 1.2), houseTint);
  for (const dx of [-2.3, -1.2, 1.2, 2.3]) {
    add(matDark, strutBetween([mastBase.x + dx, mastBase.y + 5.36, mastBase.z], [mastBase.x + dx, mastBase.y + 5.36 + (Math.abs(dx) > 2 ? 3.2 : 1.2), mastBase.z], 0.012, 4));
  }
  add(matDark, strutBetween([mastBase.x, mastBase.y + 8.5, mastBase.z], [mastBase.x, mastBase.y + 10.8, mastBase.z], 0.015, 4));
  for (const side of [-1, 1]) add(matDark, strutBetween([mastBase.x + side * 2.3, mastBase.y + 5.3, mastBase.z], [SHIP_CENTER_X + side * 6, 24.5, hsBack + 2], 0.014, 4));
  beacons.add(beaconBulb(mastBase.x, mastBase.y + 8.7, mastBase.z + 0.3, 0.14), [5, 4.6, 3.8], 0);
  beacons.add(beaconBulb(mastBase.x, mastBase.y + 7.6, mastBase.z, 0.12), [8, 0.4, 0.25], 3.4, 0.6, 0.4);

  const funnelZ = -62.6;
  add(matWhite, boxRange(SHIP_CENTER_X - 1.7, 24.4, funnelZ - 2.3, SHIP_CENTER_X + 1.7, 29.3, funnelZ + 2.1, 0.25), [0.2, 0.34, 0.5]);
  add(matWhite, boxRange(SHIP_CENTER_X - 1.72, 27.2, funnelZ - 2.32, SHIP_CENTER_X + 1.72, 28.1, funnelZ + 2.12, 0.1), [0.9, 0.88, 0.8]);
  add(matWhite, boxRange(SHIP_CENTER_X - 1.75, 29.3, funnelZ - 2.35, SHIP_CENTER_X + 1.75, 30.3, funnelZ + 2.15, 0.2), [0.07, 0.07, 0.08]);
  for (const dz of [-0.9, 0.5]) add(matDark, cylAt(0.28, 0.28, 1.1, 'y', SHIP_CENTER_X, 30.7, funnelZ + dz, 10));
  const funnelLogo = ctx.mats.decal('logo_b');
  add(funnelLogo.material, planeAt(2.6, 2.6 / Math.max(1, funnelLogo.aspect || 1), SHIP_CENTER_X - 1.705, 26.1, funnelZ - 0.1, -Math.PI / 2));

  {
    const lx = SHIP_CENTER_X - 7.9;
    const ly = 17.5;
    const lz = -61;
    const orange: RgbTriple = [1.25, 0.42, 0.1];
    const cap = new THREE.CapsuleGeometry(1.15, 3.6, 4, 12);
    cap.rotateX(Math.PI / 2);
    cap.scale(0.95, 0.82, 1);
    cap.translate(lx, ly, lz);
    add(matWhite, cap, orange);
    add(matWhite, boxRange(lx - 0.6, ly + 0.7, lz - 1.2, lx + 0.6, ly + 1.25, lz + 0.9, 0.12), orange);
    for (const dz of [-2.1, 2.1]) {
      add(matDark, beamBetween([SHIP_CENTER_X - 6.9, 15.9, lz + dz], [lx - 0.2, ly + 2.3, lz + dz], 0.16, 0.22));
      add(matDark, strutBetween([lx - 0.2, ly + 2.2, lz + dz], [lx, ly + 0.9, lz + dz * 0.8], 0.02, 4));
    }
  }

  add(matDark, strutBetween([SHIP_CENTER_X, gunwaleY(SHIP_LEN), SHIP_BOW_Z - SHIP_LEN + 0.4], [SHIP_CENTER_X, gunwaleY(SHIP_LEN) + 3.4, SHIP_BOW_Z - SHIP_LEN - 0.3], 0.03, 5));
  beacons.add(beaconBulb(SHIP_CENTER_X, gunwaleY(SHIP_LEN) + 0.6, SHIP_BOW_Z - SHIP_LEN - 0.1, 0.1), [4, 3.7, 3], 0);

  {
    const topP = v3(32.55, 13, -51.5);
    const botP = v3(31.4, 1.25, -38.5);
    for (const dx of [-0.4, 0.4]) {
      add(matGalv, beamBetween([topP.x + dx, topP.y - 0.1, topP.z], [botP.x + dx, botP.y - 0.1, botP.z], 0.05, 0.3));
      add(matGalv, strutBetween([topP.x + dx, topP.y + 1, topP.z], [botP.x + dx, botP.y + 1, botP.z], 0.025, 5));
      add(matGalv, strutBetween([topP.x + dx, topP.y + 0.5, topP.z], [botP.x + dx, botP.y + 0.5, botP.z], 0.02, 4));
    }
    for (let i = 0; i <= 8; i++) {
      const p = topP.clone().lerp(botP, i / 8);
      for (const dx of [-0.4, 0.4]) add(matGalv, strutBetween([p.x + dx, p.y - 0.1, p.z], [p.x + dx, p.y + 1, p.z], 0.02, 4));
    }
    for (let i = 1; i < 44; i++) {
      const p = topP.clone().lerp(botP, i / 44);
      add(matGalv, boxRange(p.x - 0.38, p.y - 0.02, p.z - 0.12, p.x + 0.38, p.y, p.z + 0.12));
    }
    add(matGalv, boxRange(31, 1.15, -38.5, 32, 1.2, -37.3));
    add(matGalv, beamBetween([31.2, 1.2, -37.9], [29.2, 0.12, -37.9], 0.8, 0.06));
    addRailing(
      batch,
      matGalv,
      [
        [31, 1.2, -37.32],
        [32, 1.2, -37.32],
        [32, 1.2, -38.5],
      ],
      { post: 1.1 },
    );
    add(matDark, strutBetween([topP.x, topP.y + 3.2, topP.z + 4], [botP.x, botP.y + 1.2, botP.z + 0.3], 0.014, 4));
    add(matDark, beamBetween([33.2, 13.2, topP.z + 4], [32.2, 16.4, topP.z + 4], 0.14, 0.14));
  }

  const addHawser = (s: number, y: number, dst: THREE.Vector3, sag: number): void => {
    const src = hullPoint(s, y, -1);
    src.x -= 0.1;
    const pts = catenaryPoints(src, dst, sag, 12);
    add(matRope, tubePolyline(pts, 0.042, 5));
    const p3 = pts[3];
    const dir = pts[4].clone().sub(p3).normalize();
    const ratGuard = cylAt(0.42, 0.42, 0.012, 'y', 0, 0, 0, 12);
    ratGuard.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
    ratGuard.translate(p3.x, p3.y, p3.z);
    add(matGalv, ratGuard);
    add(matDark, boxRange(src.x - 0.12, src.y - 0.28, src.z - 0.35, src.x + 0.12, src.y + 0.28, src.z + 0.35, 0.05));
  };
  addHawser(4.4, mainDeckY(4.4) + 0.55, v3(29.2, 0.5, -12), 1.3);
  addHawser(4.9, mainDeckY(4.9) + 0.55, v3(29.2, 0.36, -12.1), 1.7);
  addHawser(1.6, mainDeckY(1.6) + 0.6, v3(29.2, 0.5, -2), 1.6);
  addHawser(2.2, mainDeckY(2.2) + 0.6, v3(29.2, 0.36, -2.1), 2.2);
  addHawser(SHIP_LEN - 5, mainDeckY(SHIP_LEN - 5) + 0.6, v3(29.2, 0.5, -82), 1.6);
  addHawser(SHIP_LEN - 9, mainDeckY(SHIP_LEN - 9) + 0.6, v3(29.2, 0.45, -58), 1.2);
  for (const bz of [-82, -58]) {
    add(matDark, cylAt(0.2, 0.26, 0.55, 'y', 29.2, 0.27, bz, 10));
    add(matDark, cylAt(0.34, 0.3, 0.14, 'y', 29.2, 0.6, bz, 10));
  }
  for (const fz of [-17.6, -37, -54]) {
    add(matRubber, cylAt(1.25, 1.25, 2.2, 'z', 31.55, SHIP_WATERLINE_Y + 0.35, fz, 14));
    add(matRubber, cylAt(0.45, 1.25, 0.5, 'z', 31.55, SHIP_WATERLINE_Y + 0.35, fz + 1.35, 14));
    add(matRubber, cylAt(1.25, 0.45, 0.5, 'z', 31.55, SHIP_WATERLINE_Y + 0.35, fz - 1.35, 14));
    add(matRope, strutBetween([31.55, SHIP_WATERLINE_Y + 1.6, fz], [29.9, 0.1, fz + 0.6], 0.03, 4));
  }

  const root = batch.build({ cast: true, recv: true });
  root.name = 'ship';

  const radBatch = new MaterialBatcher();
  radBatch.add(matWhite, boxRange(-1.25, -0.07, -0.1, 1.25, 0.07, 0.1, 0.02), houseTint);
  radBatch.add(matWhite, cylAt(0.1, 0.12, 0.25, 'y', 0, -0.18, 0, 8), houseTint);
  const radar = radBatch.build({ cast: false });
  radar.position.set(mastBase.x, mastBase.y + 3.62, mastBase.z + 0.8);
  radar.userData.noMerge = true;
  root.add(radar);

  const colliders: Array<{ min: [number, number, number]; max: [number, number, number] }> = [
    { min: [33, -5, SHIP_BOW_Z - SHIP_LEN], max: [49, 15, -17.5] },
    { min: [34.9, -5, -17.5], max: [47.1, 15.5, -13] },
    { min: [37.7, -5, -13], max: [44.3, 16, -9.3] },
    { min: [SHIP_CENTER_X - 7.2, 13, hsBack], max: [SHIP_CENTER_X + 7.2, 24.4, hsFront] },
  ];

  return { root, radar, colliders, tris: batch.tris, name: 'KITTIWAKE' };
}

export interface PatrolBoatResult {
  root: THREE.Group;
  hullGrp: THREE.Group;
  tris: number;
}

/** Build the moored RIB workboat with sponson collars, A-frame mast, twin outboards, and console. */
export function buildPatrolBoat(ctx: GameContext, beacons: BlinkingBeaconBatch): PatrolBoatResult {
  const batch = new MaterialBatcher();
  const matTube = getPaintedMat(ctx, 'plastic_grey');
  const matOrange = getPaintedMat(ctx, 'paint_orange');
  const matBlack = ctx.mats.get('polymer_black');
  const matGalv = ctx.mats.get('steel_galv');
  const matGlass = ctx.mats.get('glass');
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry | THREE.BufferGeometry[] | null | undefined, tint?: RgbTriple) =>
    batch.add(mat, geo, tint);

  const tubeTint: RgbTriple = [2, 2.02, 2.08];
  const darkTrim: RgbTriple = [0.5, 0.5, 0.52];
  const ropeTint: RgbTriple = [1.9, 1.7, 1.2];

  const halfCoords = [
    [-3.35, 0.5, 1.03],
    [-1.6, 0.5, 1.06],
    [0.5, 0.52, 1.05],
    [1.8, 0.58, 0.93],
    [2.75, 0.68, 0.6],
    [3.3, 0.78, 0.22],
  ];
  const collarPts = [
    ...halfCoords.map(([x, y, z]) => v3(x, y, z)),
    v3(3.43, 0.8, 0),
    ...halfCoords.slice().reverse().map(([x, y, z]) => v3(x, y, -z)),
  ];
  const collarCurve = new THREE.CatmullRomCurve3(collarPts, false, 'centripetal');
  const collarGeo = new THREE.TubeGeometry(collarCurve, 60, 0.27, 12, false);
  {
    const uv = collarGeo.attributes.uv;
    const len = collarCurve.getLength();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * 1.7);
  }
  add(matTube, collarGeo, tubeTint);
  for (const side of [-1, 1]) add(matTube, cylAt(0.07, 0.27, 0.42, 'x', -3.56, 0.5, side * 1.03, 12), tubeTint);

  const grabPosts = 11;
  const grabPts: THREE.Vector3[] = [];
  for (let i = 0; i < grabPosts; i++) {
    const t = 0.04 + (0.92 * i) / (grabPosts - 1);
    const p = collarCurve.getPointAt(t);
    const tan = collarCurve.getTangentAt(t);
    const band = new THREE.TorusGeometry(0.276, 0.016, 5, 14);
    band.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), tan));
    band.translate(p.x, p.y, p.z);
    add(matTube, band, darkTrim);
    const outDir = v3(p.x, 0, p.z).sub(v3(Math.min(p.x, 2.2), 0, 0)).normalize();
    grabPts.push(p.clone().addScaledVector(outDir, 0.2).add(v3(0, 0.2, 0)));
  }
  for (let i = 0; i < grabPosts - 1; i++) add(matTube, tubePolyline(catenaryPoints(grabPts[i], grabPts[i + 1], 0.1, 4), 0.012, 4), ropeTint);

  const secX = [-3.4, -2, -0.5, 1, 2, 2.8, 3.3];
  const secW = [0.9, 0.93, 0.93, 0.85, 0.62, 0.34, 0.08];
  const secY = [0.22, 0.22, 0.24, 0.3, 0.42, 0.56, 0.7];
  const keelY = [-0.3, -0.32, -0.33, -0.3, -0.15, 0.15, 0.62];
  const triPos: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const out = v3(0, mid.y - 0.45, mid.z);
    if (Math.abs(mid.x) > 3.39) out.set(mid.x, 0, 0);
    if (normal.dot(out) < 0) triPos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
    else triPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < secX.length - 1; i++) {
      const k0 = v3(secX[i], keelY[i], 0);
      const k1 = v3(secX[i + 1], keelY[i + 1], 0);
      const c0 = v3(secX[i], secY[i], side * secW[i]);
      const c1 = v3(secX[i + 1], secY[i + 1], side * secW[i + 1]);
      const t0 = v3(secX[i], 0.5 + Math.max(0, secY[i] - 0.22) * 0.6, side * (secW[i] + 0.1));
      const t1 = v3(secX[i + 1], 0.5 + Math.max(0, secY[i + 1] - 0.22) * 0.6, side * (secW[i + 1] + 0.1));
      pushTri(k0, k1, c1);
      pushTri(k0, c1, c0);
      pushTri(c0, c1, t1);
      pushTri(c0, t1, t0);
    }
    pushTri(v3(-3.4, keelY[0], 0), v3(-3.4, secY[0], side * secW[0]), v3(-3.4, 0.78, side * (secW[0] + 0.1)));
    pushTri(v3(-3.4, keelY[0], 0), v3(-3.4, 0.78, side * (secW[0] + 0.1)), v3(-3.4, 0.78, 0));
  }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(triPos, 3));
  hullGeo.computeVertexNormals();
  add(matBlack, hullGeo);

  add(matTube, boxRange(-3.38, 0.2, -0.86, 2.1, 0.26, 0.86), darkTrim);
  add(matTube, boxRange(2, 0.26, -0.62, 2.85, 0.56, 0.62, 0.05), darkTrim);
  add(matBlack, boxRange(-3.46, 0.1, -0.92, -3.34, 0.8, 0.92, 0.02));
  add(matGalv, strutBetween([3.2, 0.95, -0.12], [3.2, 0.95, 0.12], 0.02, 5));
  add(matGalv, strutBetween([3.2, 0.8, 0], [3.2, 0.95, 0], 0.018, 5));
  add(matOrange, boxRange(0.3, 0.26, -0.4, 1, 1.12, 0.4, 0.05), [1, 0.9, 0.85]);
  add(matBlack, beamBetween([0.28, 1.14, 0], [0.86, 1.3, 0], 0.76, 0.05));

  const windshield = boxRange(-0.012, 0, -0.42, 0.012, 0.5, 0.42);
  windshield.rotateZ(0.42);
  windshield.translate(0.95, 1.2, 0);
  add(matGlass, windshield);
  for (const wz of [-0.43, 0.43]) {
    add(matGalv, strutBetween([0.95, 1.2, wz], [0.95 - Math.sin(0.42) * 0.52, 1.2 + Math.cos(0.42) * 0.52, wz], 0.016, 5));
  }
  add(
    matGalv,
    strutBetween(
      [0.95 - Math.sin(0.42) * 0.52, 1.2 + Math.cos(0.42) * 0.52, -0.43],
      [0.95 - Math.sin(0.42) * 0.52, 1.2 + Math.cos(0.42) * 0.52, 0.43],
      0.016,
      5,
    ),
  );

  const wheel = new THREE.TorusGeometry(0.18, 0.017, 6, 18);
  wheel.rotateY(Math.PI / 2);
  wheel.rotateZ(-0.5);
  wheel.translate(0.2, 1.12, -0.12);
  add(matBlack, wheel);
  add(matGalv, strutBetween([0.2, 1.12, -0.12], [0.36, 1.03, -0.12], 0.02, 5));
  for (const a of [0, 2.1, 4.2]) {
    add(
      matGalv,
      strutBetween(
        [0.2, 1.12, -0.12],
        [0.2 + Math.sin(-0.5) * Math.cos(a) * -0.17, 1.12 + Math.cos(-0.5) * Math.cos(a) * 0.17, -0.12 + Math.sin(a) * 0.17],
        0.01,
        4,
      ),
    );
  }
  add(matBlack, boxRange(0.34, 1.16, 0.16, 0.5, 1.34, 0.3, 0.02));
  add(matGalv, strutBetween([0.42, 1.34, 0.23], [0.36, 1.48, 0.23], 0.012, 4));
  add(matGalv, strutBetween([0.35, 0.3, -0.46], [0.35, 1, -0.46], 0.02, 5));
  add(matGalv, strutBetween([0.35, 1, -0.46], [0.95, 1, -0.46], 0.02, 5));
  add(matGalv, strutBetween([0.35, 0.3, 0.46], [0.35, 1, 0.46], 0.02, 5));
  add(matGalv, strutBetween([0.35, 1, 0.46], [0.95, 1, 0.46], 0.02, 5));

  for (const sx of [-0.75, -1.75]) {
    add(matOrange, boxRange(sx - 0.28, 0.26, -0.2, sx + 0.28, 0.82, 0.2, 0.05), [1, 0.9, 0.85]);
    add(matBlack, boxRange(sx - 0.3, 0.82, -0.22, sx + 0.3, 0.93, 0.22, 0.04));
    add(matBlack, boxRange(sx - 0.34, 0.93, -0.2, sx - 0.26, 1.2, 0.2, 0.03));
    add(matGalv, strutBetween([sx + 0.3, 0.6, -0.22], [sx + 0.3, 1.02, 0], 0.014, 4));
    add(matGalv, strutBetween([sx + 0.3, 0.6, 0.22], [sx + 0.3, 1.02, 0], 0.014, 4));
  }

  add(matOrange, boxRange(-2.9, 0.26, -0.3, -2.45, 0.58, 0.3, 0.04), [1.1, 0.5, 0.4]);
  for (const side of [-1, 1]) {
    add(matGalv, strutBetween([-2.95, 0.55, side * 0.9], [-2.75, 2, side * 0.55], 0.03, 6));
    add(matGalv, strutBetween([-2.3, 0.55, side * 0.9], [-2.75, 1.3, side * 0.7], 0.022, 5));
  }
  add(matGalv, strutBetween([-2.75, 2, -0.55], [-2.75, 2, 0.55], 0.03, 6));
  add(matGalv, boxRange(-2.88, 2, -0.2, -2.62, 2.04, 0.2));
  add(matBlack, cylAt(0.05, 0.06, 0.1, 'y', -2.75, 2.09, 0, 8));
  add(matBlack, strutBetween([-2.75, 2, 0.42], [-2.9, 3.7, 0.46], 0.011, 5));
  add(matBlack, cylAt(0.16, 0.16, 0.07, 'y', -2.75, 2.1, -0.36, 10));

  for (const ez of [-0.36, 0.36]) {
    add(matGalv, boxRange(-3.6, 0.42, ez - 0.16, -3.44, 0.78, ez + 0.16, 0.02));
    add(matBlack, boxRange(-4.1, 0.78, ez - 0.23, -3.48, 1.4, ez + 0.23, 0.09));
    add(matTube, boxRange(-4.11, 1, ez - 0.235, -3.47, 1.05, ez + 0.235), [1.4, 1.4, 1.4]);
    add(matBlack, boxRange(-3.92, -0.05, ez - 0.085, -3.62, 0.8, ez + 0.085, 0.03));
    add(matBlack, boxRange(-4.02, -0.52, ez - 0.04, -3.6, -0.05, ez + 0.04, 0.015));
    add(matBlack, cylAt(0.07, 0.03, 0.42, 'x', -3.9, -0.3, ez, 8));
  }

  for (const fx of [-1.8, 0.4, 1.7]) {
    add(matOrange, cylAt(0.11, 0.11, 0.42, 'y', fx, 0.42, 1.36, 10), [1.2, 0.8, 0.7]);
    add(matTube, strutBetween([fx, 0.63, 1.36], [fx, 0.78, 1.12], 0.01, 4), ropeTint);
  }
  const lifebuoy = new THREE.TorusGeometry(0.26, 0.07, 6, 16);
  lifebuoy.rotateY(Math.PI / 2);
  lifebuoy.translate(1.02, 0.72, 0);
  add(matOrange, lifebuoy, [1.3, 0.6, 0.45]);

  const hullGrp = batch.build({ cast: true, recv: true });
  beacons.add(beaconBulb(-2.75, 2.2, 0, 0.075), [1.2, 11, 3.2], 1.5, 0, 0.1);
  beacons.add(beaconBulb(-2.75, 2.2, 0, 0.074), [1.2, 11, 3.2], 1.5, 0.2, 0.08);
  const beaconMesh = beacons.build();
  if (beaconMesh) {
    beaconMesh.frustumCulled = false;
    hullGrp.add(beaconMesh);
  }
  const root = new THREE.Group();
  root.name = 'boat';
  root.add(hullGrp);
  root.userData.noMerge = true;
  return { root, hullGrp, tris: batch.tris };
}
