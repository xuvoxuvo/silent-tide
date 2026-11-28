/**
 * Workshop / Cargo Shed structure: epoxy floor, corrugated walls/roof, skylights, mezzanine office, workbench, gantry hoist, and interior lights.
 * 港口车间/仓库棚屋生成器：环氧地坪、彩钢墙体与屋面、天窗、夹层办公室、工作台、小型门吊与室内照明。
 */

import * as THREE from 'three';
import { bevelBox, latheCyl, worldUvBox } from '../../../engine/core/geometry.js';
import type { LevelEnv } from './env.js';

export const SHED_BOUNDS = {
  X0: -16,
  X1: 12,
  Z0: -28,
  Z1: -11,
  EAVE: 7,
  RIDGE: 9.5,
  ZR: -19.5,
  FLOOR: 0.03,
};

const BAY_XS = [-16, -11.1, -6.2, -0.8, 5.6, 12];
const SOUTH_DOOR = { x0: -6, x1: -1, h: 5 };
const EAST_DOOR = { z0: -22, z1: -17, h: 4.5 };
const SKYLIGHT_SLOTS: Array<[string, number, number]> = [
  ['S', 1, 4],
  ['S', 2, 5],
  ['S', 1, 11],
  ['S', 2, 15],
  ['S', 3, 8],
  ['N', 2, 7],
  ['N', 1, 13],
  ['N', 3, 17],
];
const ROOF_RUN_FRACS = [-0.04, 0.25, 0.5, 0.75, 1];
const ROOF_BAYS = 20;

export interface ShedBuildResult {
  fan: THREE.Group;
  lights: THREE.PointLight[];
  skylights: Array<{ x: number; y: number; z: number; w: number; d: number }>;
  relayPos: THREE.Vector3;
  update: (dt: number) => void;
}

/** Build the covered Berth 4 workshop shed, interior structures, and clutter. */
export function buildShed(env: LevelEnv): ShedBuildResult {
  const { M, MI, box, slab, cyl, rod, ibeam, col, add, G } = env;
  const { X0, X1, Z0, Z1, EAVE, RIDGE, ZR, FLOOR } = SHED_BOUNDS;
  const halfSpan = (Z1 - Z0) / 2;
  const rise = RIDGE - EAVE;
  const pitch = Math.atan2(rise, halfSpan);
  const slopeLen = Math.hypot(halfSpan, rise);
  const roofHeightAt = (z: number) => EAVE + rise * (1 - Math.abs(z - ZR) / halfSpan);

  const matRoofOut = M('corrugated_roof');
  const matRoofIn = MI('corrugated_roof');
  const matConcrete = M('concrete');
  const matConcreteIn = MI('concrete_painted');
  const matGreyIn = MI('paint_grey');
  const matGalvIn = MI('steel_galv');
  const matGalvOut = M('steel_galv');
  const matDarkIn = MI('steel_dark');
  const WALL_T = 0.25;

  slab(MI('floor_epoxy'), X0, -0.25, Z0, X1, FLOOR, Z1, { cast: false });
  col(X0, -0.5, Z0, X1, FLOOR, Z1, 'concrete');
  slab(matConcrete, SOUTH_DOOR.x0 - 0.4, -0.2, Z1, SOUTH_DOOR.x1 + 0.4, 0.02, Z1 + 1.4, { cast: false });
  slab(matConcrete, X1, -0.2, EAST_DOOR.z0 - 0.4, X1 + 1.4, 0.02, EAST_DOOR.z1 + 0.4, { cast: false });

  function wallZ(zOuter: number, outwardZ: number, x0: number, x1: number, y0: number, y1: number): void {
    if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
    const zIn = zOuter - outwardZ * WALL_T;
    if (y0 < 1.2) {
      const midZ = zOuter - outwardZ * WALL_T * 0.5;
      slab(matConcrete, x0, FLOOR - 0.2, Math.min(zOuter, midZ), x1, Math.min(1.2, y1), Math.max(zOuter, midZ), { bevel: 0.015 });
      slab(matConcreteIn, x0, FLOOR - 0.2, Math.min(midZ, zIn), x1, Math.min(1.2, y1), Math.max(midZ, zIn), { bevel: 0.015 });
    }
    const upperY0 = Math.max(y0, 1.2);
    if (y1 <= upperY0) return;
    slab(matRoofOut, x0, upperY0 - 0.03, Math.min(zOuter + outwardZ * 0.02, zOuter + outwardZ * 0.06), x1, y1, Math.max(zOuter + outwardZ * 0.02, zOuter + outwardZ * 0.06));
    slab(matRoofIn, x0, upperY0, Math.min(zOuter - outwardZ * 0.1, zOuter - outwardZ * 0.13), x1, y1, Math.max(zOuter - outwardZ * 0.1, zOuter - outwardZ * 0.13));
  }

  function wallX(xOuter: number, outwardX: number, z0: number, z1: number, y0: number, y1: number): void {
    if (z1 - z0 < 0.02 || y1 - y0 < 0.02) return;
    const xIn = xOuter - outwardX * WALL_T;
    if (y0 < 1.2) {
      const midX = xOuter - outwardX * WALL_T * 0.5;
      slab(matConcrete, Math.min(xOuter, midX), FLOOR - 0.2, z0, Math.max(xOuter, midX), Math.min(1.2, y1), z1, { bevel: 0.015 });
      slab(matConcreteIn, Math.min(midX, xIn), FLOOR - 0.2, z0, Math.max(midX, xIn), Math.min(1.2, y1), z1, { bevel: 0.015 });
    }
    const upperY0 = Math.max(y0, 1.2);
    if (y1 <= upperY0) return;
    slab(matRoofOut, Math.min(xOuter + outwardX * 0.02, xOuter + outwardX * 0.06), upperY0 - 0.03, z0, Math.max(xOuter + outwardX * 0.02, xOuter + outwardX * 0.06), y1, z1);
    slab(matRoofIn, Math.min(xOuter - outwardX * 0.1, xOuter - outwardX * 0.13), upperY0, z0, Math.max(xOuter - outwardX * 0.1, xOuter - outwardX * 0.13), y1, z1);
  }

  function louversZ(zOuter: number, outwardZ: number, x0: number, x1: number, y0: number, y1: number, tilt = 0.25, step = 0.45, slatD = 0.26): void {
    const count = Math.max(1, Math.floor((y1 - y0 - 0.1) / step));
    for (let i = 0; i <= count; i++) {
      const sy = y0 + 0.08 + ((y1 - y0 - 0.16) * i) / count;
      box(matGalvOut, x1 - x0, 0.018, slatD, (x0 + x1) / 2, sy, zOuter - outwardZ * 0.06, { r: [outwardZ * tilt, 0, 0] });
    }
    for (const mx of [x0 + 0.03, x1 - 0.03, (x0 + x1) / 2]) slab(matGalvOut, mx - 0.03, y0, zOuter - outwardZ * 0.2, mx + 0.03, y1, zOuter + outwardZ * 0.06);
    slab(matGalvOut, x0, y0 - 0.05, zOuter - outwardZ * 0.2, x1, y0, zOuter + outwardZ * 0.07);
    slab(matGalvOut, x0, y1, zOuter - outwardZ * 0.2, x1, y1 + 0.05, zOuter + outwardZ * 0.07);
  }

  function louversX(xOuter: number, outwardX: number, z0: number, z1: number, y0: number, y1: number, tilt = 0.5, step = 0.45, slatW = 0.26): void {
    const count = Math.max(1, Math.floor((y1 - y0 - 0.1) / step));
    for (let i = 0; i <= count; i++) {
      const sy = y0 + 0.08 + ((y1 - y0 - 0.16) * i) / count;
      box(matGalvOut, slatW, 0.018, z1 - z0, xOuter - outwardX * 0.06, sy, (z0 + z1) / 2, { r: [0, 0, -outwardX * tilt] });
    }
    for (const mz of [z0 + 0.03, z1 - 0.03, (z0 + z1) / 2]) slab(matGalvOut, xOuter - outwardX * 0.2, y0, mz - 0.03, xOuter + outwardX * 0.06, y1, mz + 0.03);
    slab(matGalvOut, xOuter - outwardX * 0.2, y0 - 0.05, z0, xOuter + outwardX * 0.07, y0, z1);
    slab(matGalvOut, xOuter - outwardX * 0.2, y1, z0, xOuter + outwardX * 0.07, y1 + 0.05, z1);
  }

  const WIN_Y0 = 5.45;
  const WIN_Y1 = 6.8;
  for (let i = 0; i < BAY_XS.length - 1; i++) {
    const bx0 = BAY_XS[i];
    const bx1 = BAY_XS[i + 1];
    if (i === 2) {
      wallZ(Z1, 1, bx0, SOUTH_DOOR.x0, 0, EAVE);
      wallZ(Z1, 1, SOUTH_DOOR.x1, bx1, 0, EAVE);
      wallZ(Z1, 1, SOUTH_DOOR.x0, SOUTH_DOOR.x1, SOUTH_DOOR.h, EAVE);
    } else {
      wallZ(Z1, 1, bx0, bx1, 0, WIN_Y0 - 0.05);
      wallZ(Z1, 1, bx0, bx1, WIN_Y1 + 0.05, EAVE);
      louversZ(Z1, 1, bx0 + 0.15, bx1 - 0.15, WIN_Y0, WIN_Y1);
    }
  }

  wallZ(Z0, -1, X0, X1, 0, EAVE);
  slab(MI('paint_grey'), 6.2, FLOOR, Z0 + WALL_T, 7.2, 2.1, Z0 + WALL_T + 0.04);
  slab(M('paint_grey'), 6.2, 0, Z0 - 0.09, 7.2, 2.1, Z0 - 0.05);
  wallX(X0, -1, Z0, Z1, 0, EAVE);
  wallX(X1, 1, Z0, EAST_DOOR.z0, 0, WIN_Y0 - 0.05);

  const sideDoor = { z0: -15.55, z1: -13.35, y0: 3.3 };
  wallX(X1, 1, EAST_DOOR.z1, sideDoor.z0, 0, WIN_Y0 - 0.05);
  wallX(X1, 1, sideDoor.z1, Z1, 0, WIN_Y0 - 0.05);
  wallX(X1, 1, sideDoor.z0, sideDoor.z1, 0, sideDoor.y0);
  box(matRoofOut, 0.03, 1.5, 1.05, X1 + 0.2, sideDoor.y0 - 0.55, sideDoor.z0 + 0.5, { r: [0.25, 0.1, -0.22] });
  box(matRoofOut, 1, 0.03, 2, X1 + 1.3, 0.05, sideDoor.z0 + 1.6, { r: [0.02, 0.5, 0.03] });
  for (const lz of [sideDoor.z0, sideDoor.z1]) slab(matGalvIn, X1 - 0.16, sideDoor.y0, lz - 0.03, X1 - 0.1, WIN_Y0 - 0.05, lz + 0.03);
  wallX(X1, 1, EAST_DOOR.z0, EAST_DOOR.z1, EAST_DOOR.h, WIN_Y0 - 0.05);
  wallX(X1, 1, Z0, Z1, WIN_Y1 + 0.05, EAVE);
  for (const [lz0, lz1] of [
    [Z0 + 0.3, -22.45],
    [-22.15, -16.85],
    [-16.55, Z1 - 0.3],
  ]) {
    louversX(X1, 1, lz0, lz1, WIN_Y0, WIN_Y1);
  }

  const fanVent = { y: 8.02, r: 0.56 };
  function addGableWall(xPos: number, outwardX: number, withHole: boolean): void {
    const extrude = (depth: number, mat: THREE.Material, xOff: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-(Z1 + 0.05), EAVE - 0.02);
      shape.lineTo(-ZR, RIDGE);
      shape.lineTo(-(Z0 - 0.05), EAVE - 0.02);
      shape.closePath();
      if (withHole) {
        const hole = new THREE.Path();
        hole.absarc(-ZR, fanVent.y, fanVent.r, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 20 });
      geo.rotateY(Math.PI / 2);
      geo.translate(xPos + xOff, 0, 0);
      add(geo, mat);
    };
    extrude(0.04, matRoofOut, outwardX > 0 ? 0.02 : -0.06);
    extrude(0.03, matRoofIn, outwardX > 0 ? -0.13 : 0.1);
  }
  addGableWall(X1, 1, true);
  addGableWall(X0, -1, false);

  col(X0, 0, Z1 - WALL_T, SOUTH_DOOR.x0, EAVE, Z1 + 0.06, 'metal');
  col(SOUTH_DOOR.x1, 0, Z1 - WALL_T, X1, EAVE, Z1 + 0.06, 'metal');
  col(SOUTH_DOOR.x0, SOUTH_DOOR.h - 0.5, Z1 - 0.6, SOUTH_DOOR.x1, EAVE, Z1 + 0.06, 'metal');
  col(X0, 0, Z0 - 0.06, X1, EAVE, Z0 + WALL_T, 'metal');
  col(X0 - 0.06, 0, Z0, X0 + WALL_T, RIDGE, Z1, 'metal');
  col(X1 - WALL_T, 0, Z0, X1 + 0.06, RIDGE, EAST_DOOR.z0, 'metal');
  col(X1 - WALL_T, 0, EAST_DOOR.z1, X1 + 0.06, RIDGE, -15.55, 'metal');
  col(X1 - WALL_T, 0, -13.35, X1 + 0.06, RIDGE, Z1, 'metal');
  col(X1 - WALL_T, 0, -15.55, X1 + 0.06, 3.3, -13.35, 'metal');
  col(X1 - WALL_T, 5.4, -15.55, X1 + 0.06, RIDGE, -13.35, 'metal');
  col(X1 - WALL_T, EAST_DOOR.h, EAST_DOOR.z0, X1 + 0.06, RIDGE, EAST_DOOR.z1, 'metal');

  const skylights: Array<{ x: number; y: number; z: number; w: number; d: number }> = [];
  const bayW = (X1 - X0 + 0.6) / ROOF_BAYS;
  const bayStart = X0 - 0.3;
  for (const sideName of ['S', 'N'] as const) {
    const sgn = sideName === 'S' ? 1 : -1;
    const rot: [number, number, number] = [sgn * pitch, 0, 0];
    const cosP = Math.cos(pitch);
    const sinP = sgn * Math.sin(pitch);

    for (let rIdx = 0; rIdx < 4; rIdx++) {
      const f0 = ROOF_RUN_FRACS[rIdx];
      const f1 = ROOF_RUN_FRACS[rIdx + 1];
      const fMid = (f0 + f1) / 2;
      const runLen = (f1 - f0) * slopeLen;
      const cz = ZR + sgn * halfSpan * (1 - fMid);
      const cy = EAVE + rise * fMid;

      let bx = 0;
      while (bx < ROOF_BAYS) {
        if (SKYLIGHT_SLOTS.some((sk) => sk[0] === sideName && sk[1] === rIdx && sk[2] === bx)) {
          bx++;
          continue;
        }
        let end = bx;
        while (end + 1 < ROOF_BAYS && !SKYLIGHT_SLOTS.some((sk) => sk[0] === sideName && sk[1] === rIdx && sk[2] === end + 1)) {
          end++;
        }
        const px0 = bayStart + bx * bayW;
        const px1 = bayStart + (end + 1) * bayW;
        const cx = (px0 + px1) / 2;
        box(matRoofOut, px1 - px0, 0.04, runLen + 0.02, cx, cy + cosP * 0.03, cz + sinP * 0.03, { r: rot });
        box(matRoofIn, px1 - px0, 0.02, runLen + 0.02, cx, cy - cosP * 0.02, cz - sinP * 0.02, { r: rot });
        const zA = ZR + sgn * halfSpan * (1 - f0);
        const zB = ZR + sgn * halfSpan * (1 - f1);
        col(Math.max(px0, X0 - 0.3), EAVE + rise * Math.max(0, f0) - 0.05, Math.min(zA, zB), px1, EAVE + rise * f1 + 0.08, Math.max(zA, zB), 'metal', { noNav: true });
        bx = end + 1;
      }
    }

    for (const sk of SKYLIGHT_SLOTS) {
      if (sk[0] !== sideName) continue;
      const f0 = ROOF_RUN_FRACS[sk[1]];
      const f1 = ROOF_RUN_FRACS[sk[1] + 1];
      const px0 = bayStart + sk[2] * bayW;
      const fMid = (f0 + f1) / 2;
      const cz = ZR + sgn * halfSpan * (1 - fMid);
      const cy = EAVE + rise * fMid;
      skylights.push({ x: px0 + bayW / 2, y: cy, z: cz, w: bayW, d: (f1 - f0) * halfSpan });
      env.decal('leak_stain', 1.9, px0 + bayW / 2 + 0.2, FLOOR + 0.004, cz, 'y+', sk[2] * 1.7);
      box(matGalvIn, 0.05, 0.05, (f1 - f0) * slopeLen, px0 + 0.02, cy - cosP * 0.06, cz - sinP * 0.06, { r: rot });
      box(matGalvIn, 0.05, 0.05, (f1 - f0) * slopeLen, px0 + bayW - 0.02, cy - cosP * 0.06, cz - sinP * 0.06, { r: rot });
    }

    for (const pf of [0.03, 0.2, 0.37, 0.54, 0.71, 0.88, 0.985]) {
      const pz = ZR + sgn * halfSpan * (1 - pf);
      const py = EAVE + rise * pf;
      box(matGalvIn, X1 - X0 - 0.3, 0.17, 0.06, (X0 + X1) / 2, py - cosP * 0.13, pz - sinP * 0.13, { r: rot });
    }

    const gutterZ = ZR + sgn * (halfSpan + 0.38);
    slab(matGalvOut, X0 - 0.3, EAVE - 0.22, Math.min(gutterZ, gutterZ + sgn * 0.16), X1 + 0.3, EAVE - 0.08, Math.max(gutterZ, gutterZ + sgn * 0.16));
    slab(matGalvOut, X0 - 0.3, EAVE - 0.22, Math.min(gutterZ - sgn * 0.05, gutterZ + sgn * 0.21), X1 + 0.3, EAVE - 0.19, Math.max(gutterZ - sgn * 0.05, gutterZ + sgn * 0.21));
    for (let i = 0; i < BAY_XS.length; i++) {
      if (sideName === 'S' && (i === 2 || i === 3)) continue;
      const dx = Math.min(X1 - 0.5, Math.max(X0 + 0.5, BAY_XS[i])) + 0.42;
      const dz = ZR + sgn * (halfSpan + 0.13);
      cyl(matGalvOut, 0.055, EAVE - 0.4, dx, (EAVE - 0.4) / 2 + 0.2, dz, { seg: 8 });
      rod(matGalvOut, [dx, EAVE - 0.2, dz], [dx, EAVE - 0.12, gutterZ + sgn * 0.08], 0.05);
      for (const cy of [1.6, 3.6, 5.6]) box(matGalvOut, 0.16, 0.04, 0.14, dx, cy, dz - sgn * 0.02);
      rod(matGalvOut, [dx, 0.2, dz], [dx + 0.02, 0.06, dz + sgn * 0.22], 0.055);
    }
  }

  for (const sgn of [-1, 1]) box(matGalvOut, X1 - X0 + 0.7, 0.03, 0.34, (X0 + X1) / 2, RIDGE + 0.03, ZR + sgn * 0.15, { r: [sgn * pitch, 0, 0] });
  for (const lx of [X0 - 0.31, X1 + 0.31]) {
    for (const sgn of [-1, 1]) box(matGalvOut, 0.04, 0.22, slopeLen + 0.4, lx, (EAVE + RIDGE) / 2 - 0.05, ZR + sgn * (halfSpan / 2 + 0.1), { r: [sgn * pitch, 0, 0] });
  }

  const colZs = [Z1 - WALL_T - 0.24, Z0 + WALL_T + 0.24];
  for (let i = 0; i < BAY_XS.length; i++) {
    const cx = i === 0 ? X0 + WALL_T + 0.12 : i === BAY_XS.length - 1 ? X1 - WALL_T - 0.12 : BAY_XS[i];
    for (const cz of colZs) {
      ibeam(matGreyIn, 'y', EAVE - 0.35, cx, FLOOR + (EAVE - 0.35) / 2, cz, { depth: 0.46, width: 0.22, depthAxis: 'z' });
      box(matDarkIn, 0.36, 0.03, 0.62, cx, FLOOR + 0.015, cz);
      col(cx - 0.12, 0, cz - 0.24, cx + 0.12, EAVE, cz + 0.24, 'metal');
    }
    for (const sgn of [1, -1]) {
      const rz = ZR + (sgn * halfSpan) / 2 - sgn * 0.14;
      const ry = EAVE + rise / 2 - 0.42;
      ibeam(matGreyIn, 'z', slopeLen - 0.5, cx, ry, rz, { depth: 0.4, width: 0.2, depthAxis: 'y', r: [sgn * pitch, 0, 0] });
      box(matGreyIn, 0.014, 0.5, 1.5, cx, EAVE - 0.55, ZR + sgn * (halfSpan - WALL_T - 0.9), { r: [sgn * (pitch + 0.22), 0, 0] });
      box(matGreyIn, 0.2, 0.02, 1.55, cx, EAVE - 0.82, ZR + sgn * (halfSpan - WALL_T - 0.95), { r: [sgn * (pitch + 0.42), 0, 0] });
    }
    box(matGreyIn, 0.22, 0.5, 0.03, cx, RIDGE - 0.55, ZR);
  }

  for (const lx of [X0 + WALL_T + 0.12, X1 - WALL_T - 0.12]) {
    for (const lz of [-22.3, -16.7]) {
      const mh = roofHeightAt(lz) - 0.55;
      ibeam(matGreyIn, 'y', mh, lx, FLOOR + mh / 2, lz, { depth: 0.3, width: 0.18, depthAxis: 'x' });
      col(lx - 0.16, 0, lz - 0.1, lx + 0.16, mh, lz + 0.1, 'metal');
    }
  }

  for (const cz of colZs) {
    const dir = cz > ZR ? 1 : -1;
    for (const gy of [2.3, 3.7, 5.15]) {
      if (dir > 0) {
        slab(matGalvIn, X0 + 0.3, gy - 0.08, Z1 - 0.2, SOUTH_DOOR.x0 - 0.2, gy + 0.08, Z1 - 0.14);
        slab(matGalvIn, SOUTH_DOOR.x1 + 0.2, gy - 0.08, Z1 - 0.2, X1 - 0.3, gy + 0.08, Z1 - 0.14);
      } else {
        slab(matGalvIn, X0 + 0.3, gy - 0.08, Z0 + 0.14, X1 - 0.3, gy + 0.08, Z0 + 0.2);
      }
    }
    box(matGreyIn, X1 - X0 - 0.6, 0.14, 0.14, (X0 + X1) / 2, EAVE - 0.25, cz);
  }
  for (const lx of [X0 + 0.17, X1 - 0.17]) {
    for (const gy of [2.3, 3.7, 5.15]) {
      if (lx > 0) {
        slab(matGalvIn, lx - 0.03, gy - 0.08, Z0 + 0.3, lx + 0.03, gy + 0.08, EAST_DOOR.z0 - 0.2);
        slab(matGalvIn, lx - 0.03, gy - 0.08, EAST_DOOR.z1 + 0.2, lx + 0.03, gy + 0.08, Z1 - 0.3);
      } else {
        slab(matGalvIn, lx - 0.03, gy - 0.08, Z0 + 0.3, lx + 0.03, gy + 0.08, Z1 - 0.3);
      }
    }
  }

  for (const [bx0, bx1] of [
    [BAY_XS[0] + 0.4, BAY_XS[1]],
    [BAY_XS[4], BAY_XS[5] - 0.4],
  ]) {
    for (const cz of colZs) {
      rod(matGalvIn, [bx0, 1.35, cz], [bx1, 5.3, cz], 0.016);
      rod(matGalvIn, [bx1, 1.35, cz + 0.04], [bx0, 5.3, cz + 0.04], 0.016);
    }
    for (const sgn of [1, -1]) {
      const bz = ZR + sgn * (halfSpan - 0.6);
      rod(matGalvIn, [bx0, EAVE - 0.2, bz], [bx1, RIDGE - 0.4, ZR + sgn * 0.3], 0.014);
      rod(matGalvIn, [bx1, EAVE - 0.2, bz], [bx0, RIDGE - 0.4, ZR + sgn * 0.3], 0.014);
    }
  }

  {
    const zBase = Z1 - WALL_T;
    for (const px of [SOUTH_DOOR.x0 - 0.07, SOUTH_DOOR.x1 + 0.07]) {
      slab(matDarkIn, px - 0.07, FLOOR, zBase - 0.16, px + 0.07, SOUTH_DOOR.h + 0.75, Z1 + 0.07);
      slab(M('hazard_stripes'), px - 0.11, FLOOR, zBase - 0.2, px + 0.11, 1.3, Z1 + 0.1, { bevel: 0.01 });
    }
    slab(matDarkIn, SOUTH_DOOR.x0 - 0.2, SOUTH_DOOR.h, zBase - 0.1, SOUTH_DOOR.x1 + 0.2, SOUTH_DOOR.h + 0.14, Z1 + 0.08);
    slab(matGalvIn, SOUTH_DOOR.x0 - 0.25, SOUTH_DOOR.h + 0.78, zBase - 0.72, SOUTH_DOOR.x1 + 0.25, SOUTH_DOOR.h + 0.81, zBase);
    slab(matGalvIn, SOUTH_DOOR.x0 - 0.25, SOUTH_DOOR.h + 0.3, zBase - 0.72, SOUTH_DOOR.x1 + 0.25, SOUTH_DOOR.h + 0.81, zBase - 0.69);
    for (const px of [SOUTH_DOOR.x0 - 0.24, SOUTH_DOOR.x1 + 0.24]) slab(matGalvIn, px - 0.012, SOUTH_DOOR.h + 0.05, zBase - 0.72, px + 0.012, SOUTH_DOOR.h + 0.81, zBase);
    cyl(matRoofIn, 0.3, SOUTH_DOOR.x1 - SOUTH_DOOR.x0 + 0.3, (SOUTH_DOOR.x0 + SOUTH_DOOR.x1) / 2, SOUTH_DOOR.h + 0.44, zBase - 0.36, { axis: 'x', seg: 18 });
    cyl(matDarkIn, 0.05, SOUTH_DOOR.x1 - SOUTH_DOOR.x0 + 0.46, (SOUTH_DOOR.x0 + SOUTH_DOOR.x1) / 2, SOUTH_DOOR.h + 0.44, zBase - 0.36, { axis: 'x', seg: 8 });
    slab(matRoofIn, SOUTH_DOOR.x0 + 0.02, SOUTH_DOOR.h - 0.42, zBase - 0.09, SOUTH_DOOR.x1 - 0.02, SOUTH_DOOR.h + 0.42, zBase - 0.06);
    slab(M('hazard_stripes'), SOUTH_DOOR.x0 + 0.02, SOUTH_DOOR.h - 0.52, zBase - 0.12, SOUTH_DOOR.x1 - 0.02, SOUTH_DOOR.h - 0.42, zBase - 0.03);
    slab(matDarkIn, SOUTH_DOOR.x1 + 0.28, SOUTH_DOOR.h + 0.2, zBase - 0.6, SOUTH_DOOR.x1 + 0.7, SOUTH_DOOR.h + 0.7, zBase - 0.15, { bevel: 0.02 });
    rod(matDarkIn, [SOUTH_DOOR.x1 + 0.5, SOUTH_DOOR.h + 0.2, zBase - 0.3], [SOUTH_DOOR.x1 + 0.5, 1.2, zBase - 0.3], 0.008);
    for (const bx of [SOUTH_DOOR.x0 - 0.45, SOUTH_DOOR.x1 + 0.45]) env.place('bollard_post', bx, Z1 + 0.55, 0, { seed: 5 });
  }

  {
    const gateX = X1 + 0.12;
    const zClose = EAST_DOOR.z0 - 0.25;
    const zOpen = zClose - 5.1;
    slab(matRoofOut, gateX, 0.12, zOpen, gateX + 0.05, EAST_DOOR.h + 0.1, zClose);
    for (const pz of [zOpen, zClose, (zOpen + zClose) / 2]) slab(matGalvOut, gateX - 0.02, 0.1, pz - 0.05, gateX + 0.09, EAST_DOOR.h + 0.12, pz + 0.05);
    for (const py of [0.14, EAST_DOOR.h + 0.08, EAST_DOOR.h * 0.5]) slab(matGalvOut, gateX - 0.02, py - 0.05, zOpen, gateX + 0.09, py + 0.05, zClose);
    rod(matGalvOut, [gateX + 0.02, 0.2, zOpen + 0.1], [gateX + 0.02, EAST_DOOR.h, (zOpen + zClose) / 2], 0.02);
    rod(matGalvOut, [gateX + 0.02, 0.2, zClose - 0.1], [gateX + 0.02, EAST_DOOR.h, (zOpen + zClose) / 2], 0.02);
    slab(matDarkIn, gateX - 0.04, EAST_DOOR.h + 0.16, zOpen - 0.2, gateX + 0.12, EAST_DOOR.h + 0.3, EAST_DOOR.z1 + 0.3);
    slab(matDarkIn, X1 - WALL_T - 0.02, FLOOR, EAST_DOOR.z0 - 0.12, X1 + 0.08, EAST_DOOR.h + 0.1, EAST_DOOR.z0);
    slab(matDarkIn, X1 - WALL_T - 0.02, FLOOR, EAST_DOOR.z1, X1 + 0.08, EAST_DOOR.h + 0.1, EAST_DOOR.z1 + 0.12);
    slab(matDarkIn, X1 - WALL_T - 0.02, EAST_DOOR.h, EAST_DOOR.z0 - 0.12, X1 + 0.08, EAST_DOOR.h + 0.12, EAST_DOOR.z1 + 0.12);
    for (const pz of [EAST_DOOR.z0 - 0.06, EAST_DOOR.z1 + 0.06]) slab(M('hazard_stripes'), X1 - WALL_T - 0.05, FLOOR, pz - 0.1, X1 + 0.1, 1.3, pz + 0.1, { bevel: 0.01 });
    col(gateX - 0.05, 0, zOpen, gateX + 0.12, EAST_DOOR.h + 0.3, zClose, 'metal');
    env.place('bollard_post', X1 + 0.6, EAST_DOOR.z0 - 0.4, 0, { seed: 6 });
  }

  const fan = new THREE.Group();
  fan.position.set(X1 - 0.05, fanVent.y, ZR);
  fan.userData.noMerge = true;
  {
    const ringOut = new THREE.TorusGeometry(fanVent.r + 0.02, 0.05, 8, 28);
    ringOut.rotateY(Math.PI / 2);
    add(ringOut, matGalvOut, { p: [X1 + 0.04, fanVent.y, ZR] });
    const ringIn = new THREE.TorusGeometry(fanVent.r + 0.02, 0.035, 6, 28);
    ringIn.rotateY(Math.PI / 2);
    add(ringIn, matGalvIn, { p: [X1 - 0.16, fanVent.y, ZR] });
    for (const a of [0.4, 0.4 + Math.PI / 2]) {
      rod(matGalvOut, [X1 + 0.1, fanVent.y - Math.sin(a) * fanVent.r, ZR - Math.cos(a) * fanVent.r], [X1 + 0.1, fanVent.y + Math.sin(a) * fanVent.r, ZR + Math.cos(a) * fanVent.r], 0.012);
    }
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      rod(matGalvIn, [X1 - 0.18, fanVent.y + Math.sin(a) * fanVent.r, ZR + Math.cos(a) * fanVent.r], [X1 - 0.18, fanVent.y, ZR], 0.014);
    }
    cyl(matDarkIn, 0.13, 0.26, X1 - 0.22, fanVent.y, ZR, { axis: 'x', seg: 12 });
    const matBlade = MI('steel_worn');
    for (let i = 0; i < 5; i++) {
      const bladeGeo = worldUvBox(0.012, 0.42, 0.2);
      bladeGeo.rotateY(0.5);
      bladeGeo.translate(0, 0.3, 0);
      bladeGeo.rotateX((i / 5) * Math.PI * 2);
      const mesh = new THREE.Mesh(bladeGeo, matBlade);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      fan.add(mesh);
    }
    const hub = new THREE.Mesh(latheCyl(0.1, 0.1, 0.1, 12).rotateZ(Math.PI / 2), matDarkIn);
    hub.castShadow = true;
    fan.add(hub);
    env.dynRoot.add(fan);
  }

  const matLampBulb = G.mats.emissive(0xffb468, 7);
  const matLampShade = MI('aluminium');
  const lampCoords: Array<[number, number]> = [];
  for (const z of [-15.4, -23.6]) {
    for (const x of [-13.6, -8.5, -3.5, 2.6, 8.6]) {
      if (!(z < -20 && x < -10)) lampCoords.push([x, z]);
    }
  }
  for (const [lx, lz] of lampCoords) {
    const ceilingY = roofHeightAt(lz) - 0.3;
    const lampY = 6.05;
    rod(matDarkIn, [lx, ceilingY, lz], [lx, lampY + 0.3, lz], 0.012, { cast: false });
    cyl(matLampShade, 0.33, 0.3, lx, lampY + 0.15, lz, { rTop: 0.09, seg: 14 });
    cyl(matDarkIn, 0.09, 0.14, lx, lampY + 0.37, lz, { seg: 10 });
    cyl(matLampBulb, 0.24, 0.02, lx, lampY + 0.02, lz, { seg: 14, cast: false, recv: false });
  }

  const lights: THREE.PointLight[] = [];
  for (const [lx, lz] of [
    [-8.5, -15.4],
    [2.6, -15.4],
    [-3.5, -23.6],
    [8.6, -23.6],
  ]) {
    const light = new THREE.PointLight(0xffc48a, 34, 13, 2);
    light.position.set(lx, 5.75, lz);
    light.castShadow = false;
    env.dynRoot.add(light);
    lights.push(light);
  }

  {
    const mx0 = X0 + WALL_T + 0.02;
    const mx1 = -10.25;
    const mz0 = Z0 + WALL_T + 0.02;
    const mz1 = -23.75;
    slab(MI('diamond_plate'), mx0, 2.5, mz0, mx1, 2.6, mz1);
    for (const gx of [mx0 + 0.1, -13, mx1 - 0.08]) slab(matGreyIn, gx - 0.07, 2.3, mz0, gx + 0.07, 2.5, mz1);
    for (const [cx, cz] of [
      [mx1 - 0.08, mz1 - 0.08],
      [mx1 - 0.08, mz0 + 0.3],
      [-13, mz1 - 0.08],
    ]) {
      box(matGreyIn, 0.14, 2.5, 0.14, cx, 1.25, cz, { bevel: 0.01 });
      col(cx - 0.08, 0, cz - 0.08, cx + 0.08, 2.6, cz + 0.08, 'metal', { noNav: true });
    }

    const matOffice = MI('paint_white');
    const matGlass = M('glass_dirty');
    const ox0 = mx0 + 0.05;
    const ox1 = mx1 - 0.05;
    const oz0 = mz0 + 0.05;
    const oz1 = mz1 - 0.05;
    const roofY = 5;
    const addCornerWalls = (y0: number, y1: number, mat: THREE.Material, thick = 0.07) => {
      slab(mat, ox0, y0, oz1 - thick, ox1, y1, oz1);
      slab(mat, ox1 - thick, y0, oz0, ox1, y1, oz1 - thick);
    };
    addCornerWalls(2.6, 3.5, matOffice);
    addCornerWalls(4.45, roofY, matOffice);
    addCornerWalls(3.5, 4.45, matGlass, 0.02);
    for (const sx of [ox0 + 0.04, -14.2, -12.9, -11.75, ox1 - 0.04]) slab(matOffice, sx - 0.04, 3.5, oz1 - 0.07, sx + 0.04, 4.45, oz1);
    for (const sz of [oz0 + 0.04, -26.3, -25, oz1 - 0.04]) slab(matOffice, ox1 - 0.07, 3.5, sz - 0.04, ox1, 4.45, sz + 0.04);
    slab(MI('paint_grey'), -11.65, 2.6, oz1 - 0.01, -10.75, 4.6, oz1 + 0.03);
    slab(matOffice, ox0, roofY, oz0, ox1 + 0.1, roofY + 0.08, oz1 + 0.1);
    slab(MI('wood_dark'), ox0 + 0.2, 3.3, oz0 + 0.3, ox1 - 0.3, 3.36, oz0 + 1);
    slab(matDarkIn, -13.4, 3.36, oz0 + 0.5, -12.7, 3.8, oz0 + 0.56);
    box(G.mats.emissive(0xcfe2ff, 2.4), 1.2, 0.04, 0.14, -13, roofY - 0.05, -25.8, { cast: false, recv: false });
    box(G.mats.emissive(0x9fd0ff, 1.6), 0.6, 0.36, 0.01, -13.05, 3.6, oz0 + 0.59, { cast: false, recv: false });
    col(ox0, 2.48, oz0, ox1, roofY + 0.08, oz1, 'metal', { noNav: true });
    col(mx0, 2.48, mz0, mx1, 2.6, mz1, 'metal', { noNav: true });

    const walkZ = mz1 + 0.6;
    env.catwalk(-14.25, walkZ, 0, 2.55, { seed: 2 }, [false, true]);
    env.catwalk(-11.25, walkZ, 0, 2.55, { seed: 3 }, [false, true]);
    for (const px of [-15.6, -12.75, -9.85]) box(matGreyIn, 0.1, 2.48, 0.1, px, 1.24, walkZ + 0.5, { bevel: 0.01 });
    slab(matGreyIn, -15.75, 2.34, walkZ + 0.44, -9.75, 2.48, walkZ + 0.56);
    env.stairs(-8.25, walkZ, Math.PI, 0, { seed: 4 });
    env.metalRects.push([mx0, mz0, -6.7, walkZ + 0.6]);
  }

  {
    const wz1 = Z1 - WALL_T - 0.05;
    const wz0 = wz1 - 0.75;
    slab(MI('wood_dark'), 1.6, 0.88, wz0, 5, 0.94, wz1, { bevel: 0.012 });
    for (const lx of [1.66, 4.94, 3.3]) {
      for (const lz of [wz0 + 0.06, wz1 - 0.06]) box(matDarkIn, 0.05, 0.86, 0.05, lx, FLOOR + 0.43, lz);
    }
    slab(matDarkIn, 1.64, 0.2, wz0 + 0.06, 4.96, 0.23, wz1 - 0.04);
    slab(MI('paint_grey'), 1.7, 0.55, wz0 + 0.04, 2.9, 0.86, wz1 - 0.05, { bevel: 0.01 });
    slab(MI('wood_pallet'), 1.6, 1.25, wz1 - 0.02, 5, 2.3, wz1 + 0.01);
    for (let i = 0; i < 7; i++) {
      rod(matGalvIn, [1.9 + i * 0.42, 1.5 + (i % 3) * 0.12, wz1 - 0.04], [1.9 + i * 0.42, 2.05 + (i % 2) * 0.1, wz1 - 0.04], 0.012 + (i % 2) * 0.006, { cast: false });
    }
    box(matDarkIn, 0.16, 0.14, 0.3, 4.5, 1.01, wz0 + 0.2, { bevel: 0.015 });
    box(matGalvIn, 0.03, 0.03, 0.34, 4.5, 1.1, wz0 + 0.12);
    box(MI('paint_red'), 0.45, 0.22, 0.24, 3.5, 1.05, wz0 + 0.35, { bevel: 0.02, r: [0, 0.3, 0] });
    slab(matDarkIn, 1.6, 2.5, wz1 - 0.3, 5, 2.53, wz1);
    box(G.mats.emissive(0xfff0d0, 3), 3, 0.03, 0.1, 3.3, 2.48, wz1 - 0.18, { cast: false, recv: false });
    col(1.6, 0, wz0, 5, 0.94, wz1, 'wood');
  }

  {
    for (const sgn of [-1, 1]) {
      const lx = -11.6 + sgn * 1.3;
      rod(MI('paint_yellow'), [lx, FLOOR, -18.5], [lx, 3.3, -17.6], 0.045);
      rod(MI('paint_yellow'), [lx, FLOOR, -16.7], [lx, 3.3, -17.6], 0.045);
      rod(MI('paint_yellow'), [lx, 1, -18.22], [lx, 1, -16.98], 0.03);
      for (const cz of [-18.5, -16.7]) cyl(matDarkIn, 0.07, 0.1, lx, FLOOR + 0.05, cz, { axis: 'x', seg: 8 });
    }
    ibeam(MI('paint_yellow'), 'x', 3.1, -11.6, 3.4, -17.6, { depth: 0.22, width: 0.14 });
    box(matDarkIn, 0.3, 0.26, 0.24, -11.4, 3.16, -17.6, { bevel: 0.02 });
    rod(matGalvIn, [-11.4, 3.04, -17.6], [-11.4, 1.75, -17.6], 0.012);
    rod(matGalvIn, [-11.28, 3.04, -17.6], [-11.26, 2.2, -17.58], 0.008);
    box(matDarkIn, 0.85, 0.5, 0.55, -11.4, 1.42, -17.6, { bevel: 0.03, r: [0, 0.2, 0.05] });
    box(MI('steel_worn'), 0.7, 0.16, 0.42, -11.4, 1.74, -17.6, { bevel: 0.02, r: [0, 0.2, 0.05] });
    cyl(MI('steel_bare'), 0.16, 0.12, -11.88, 1.4, -17.68, { axis: 'x', seg: 12 });
    col(-13, 0, -17.95, -10.2, 1.9, -17.25, 'metal');
  }

  const HPI = Math.PI / 2;
  const put = (name: string, x: number, z: number, yaw: number, props: Record<string, unknown>, y = FLOOR, opts?: { dynamic?: boolean; noCol?: boolean }) =>
    env.place(name, x, z, yaw, props, y, opts);

  for (const sx of [-8.4, -5.6, -2.8, 2.8, 5.6, 8.4]) put('shelf_rack', sx, Z0 + WALL_T + 0.62, 0, { seed: Math.round(sx * 7 + 90) });
  for (const sx of [2.8, 5.6, 8.4]) put('shelf_rack', sx, -23.45, 0, { seed: Math.round(sx * 5 + 40) });

  put('pallet_stack', 0, -26.9, 0.1, { seed: 3 });
  put('cardboard_boxes', -0.05, -26.9, 0.5, { seed: 4 }, FLOOR + 1.15, { noCol: true });
  put('crate_stack', 2.9, -15.9, 0.12, { seed: 11 });
  put('crate_wood', 4.15, -16.3, -0.25, { seed: 12 });
  put('pallet_stack', 2, -17.3, 1.45, { seed: 13 });
  put('ibc_tote', 6.9, -19.6, 0.1, { seed: 14 });
  put('barrel', 7.9, -18.5, 0, { seed: 15, color: 'blue' });
  put('barrel', 6, -18.4, 0.6, { seed: 16, color: 'red' });
  put('ibc_tote', -7.6, -16.4, -0.08, { seed: 17 });
  put('barrel', -8.6, -15.3, 0, { seed: 18 });
  put('barrel', -7.9, -15, 0.9, { seed: 19, color: 'yellow' });
  put('sandbags', 10.2, -16.4, HPI + 0.05, { seed: 20 });
  put('forklift', 8.3, -13.9, 2.75, { seed: 21 });
  put('toolbox_cart', 6, -12.2, 0.15, { seed: 22 });
  put('gas_cylinders', 10.9, -11.9, 0, { seed: 23 });
  put('tarp_cargo', -13.2, -13.2, 0.12, { seed: 24 });
  put('tire_stack', -15, -15.6, 0, { seed: 25 });
  put('tire_stack', -14.9, -16.6, 0.4, { seed: 26 });
  put('cardboard_boxes', -14.6, -26.6, 0.2, { seed: 27 });
  put('crate_wood', -12.4, -26.9, -0.1, { seed: 28 });
  put('barrel', -10.9, -27, 0, { seed: 29, color: 'green' });
  put('crate_wood', -14.7, -24.6, 0.3, { seed: 30 });
  put('jerry_can', -9.3, -12, 0.4, { seed: 31 });
  put('jerry_can', -9.7, -12.1, 1.2, { seed: 32 });
  put('pallet', 10.6, -13.6, 0.2, { seed: 33 });
  put('cardboard_boxes', 10.6, -13.6, 0.3, { seed: 34 }, 0.17);
  put('traffic_cone', -6.6, -12.2, 0, { seed: 35 });
  put('traffic_cone', -0.4, -12.3, 0, { seed: 36 });

  env.tube(MI('rubber'), [
    [1.7, 0.9, -11.9],
    [1.4, 0.4, -12.3],
    [1.2, 0.06, -13.2],
    [2.4, 0.055, -14],
    [1, 0.055, -14.9],
    [-0.8, 0.055, -14.4],
    [-1.6, 0.055, -15.6],
  ], 0.018, { cast: false });

  slab(matDarkIn, 7.2, FLOOR, -14.6, 8.4, FLOOR + 0.04, -13.6);
  env.decal('oil_stain', 2.2, 7.6, FLOOR + 0.004, -15.2, 'y+', 0.6);
  env.decal('oil_stain', 1.6, -3.8, FLOOR + 0.004, -13.6, 'y+', 2.1);
  env.decal('hazard_voltage', 0.5, -1.25, 1.9, Z1 - WALL_T - 0.142, 'z-');
  env.decal('caution_stripes', 2.4, -3.5, FLOOR + 0.004, -11.9, 'y+', 0);

  return {
    fan,
    lights,
    skylights,
    relayPos: new THREE.Vector3(-2, FLOOR, -19.5),
    update(dt: number) {
      fan.rotation.x += dt * 1.7;
    },
  };
}
