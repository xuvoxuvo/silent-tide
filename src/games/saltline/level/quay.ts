/**
 * Shared level cover/staging helpers (dumpsters, skips, rebar bundles, wheel chocks, cable runs, lane signs) and Berth 4 Quay edge.
 * 关卡通用掩体/堆场组件与 4 号泊位码头边缘（防撞护壁、系船柱、轮胎护舷、起重机轨道与撤离爬梯）。
 */

import * as THREE from 'three';
import { bevelBox, latheCyl, makeMesh, worldUvBox } from '../../../engine/core/geometry.js';
import type { LevelEnv } from './env.js';

function propGroup(env: LevelEnv, x: number, z: number, yaw: number, y = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  env.staticRoot.add(g);
  return g;
}

function addPartBox(
  env: LevelEnv,
  parent: THREE.Object3D,
  mat: string | THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  bevel = 0,
  rot: [number, number, number] | null = null,
): THREE.Mesh {
  const m = makeMesh(bevel ? bevelBox(w, h, d, bevel) : worldUvBox(w, h, d), typeof mat === 'string' ? env.M(mat) : mat);
  m.position.set(x, y, z);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

function addPartCyl(
  env: LevelEnv,
  parent: THREE.Object3D,
  mat: string | THREE.Material,
  r: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rot: [number, number, number] | null = null,
  seg = 8,
): THREE.Mesh {
  const m = makeMesh(latheCyl(r, r, h, seg), typeof mat === 'string' ? env.M(mat) : mat);
  m.position.set(x, y, z);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

function addRotatedBoxCol(
  env: LevelEnv,
  x: number,
  z: number,
  yaw: number,
  w: number,
  d: number,
  h: number,
  surface = 'metal',
  y = 0,
): void {
  const cs = Math.abs(Math.cos(yaw));
  const sn = Math.abs(Math.sin(yaw));
  const shrink = Math.abs(Math.sin(2 * yaw)) > 0.2 ? 0.9 : 1;
  const hw = ((w * cs + d * sn) / 2) * shrink;
  const hd = ((w * sn + d * cs) / 2) * shrink;
  env.col(x - hw, y, z - hd, x + hw, y + h, z + hd, surface);
}

/** Build an open scrap skip / waste bin with mesh sides and rebar/pipe offcuts. */
export function buildScrapSkip(env: LevelEnv, x: number, z: number, yaw = 0, matName = 'paint_blue', seed = 1): THREE.Group {
  const g = propGroup(env, x, z, yaw);
  const w = 2.2;
  const d = 1.2;
  const h = 1.25;
  const frameMat = env.M(matName);
  const darkMat = env.M('steel_dark');
  addPartBox(env, g, darkMat, w, 0.05, d, 0, 0.13, 0);
  for (const sx of [-1, 1]) addPartBox(env, g, frameMat, 0.1, 0.1, d, sx * (w / 2 - 0.25), 0.05, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) addPartBox(env, g, frameMat, 0.07, h - 0.1, 0.07, sx * (w / 2 - 0.035), 0.1 + (h - 0.1) / 2, sz * (d / 2 - 0.035), 0.008);
  }
  for (const sz of [-1, 1]) {
    addPartBox(env, g, frameMat, w, 0.06, 0.06, 0, h - 0.03, sz * (d / 2 - 0.03), 0.008);
    addPartBox(env, g, frameMat, w, 0.05, 0.05, 0, 0.62, sz * (d / 2 - 0.03));
    addPartBox(env, g, env.M('chainlink'), w - 0.14, h - 0.25, 0.012, 0, 0.15 + (h - 0.25) / 2, sz * (d / 2 - 0.035));
  }
  for (const sx of [-1, 1]) {
    addPartBox(env, g, frameMat, 0.06, 0.06, d, sx * (w / 2 - 0.03), h - 0.03, 0, 0.008);
    addPartBox(env, g, env.M('chainlink'), 0.012, h - 0.25, d - 0.14, sx * (w / 2 - 0.035), 0.15 + (h - 0.25) / 2, 0);
  }
  const worn = env.M('steel_worn');
  const rust = env.M('steel_rust');
  for (let i = 0; i < 14; i++) {
    const u = (i * 0.618 + seed * 0.37) % 1;
    const v = (i * 0.414 + seed * 0.11) % 1;
    const len = 1.5 + v * 0.9;
    addPartCyl(
      env,
      g,
      i % 3 ? worn : rust,
      0.014,
      len,
      -w / 2 + 0.25 + u * (w - 0.9),
      0.16 + (len / 2) * 0.96,
      -d / 2 + 0.2 + v * (d - 0.4),
      [0.1 * (v - 0.5), 0, 0.28 * (u - 0.3)],
      5,
    );
  }
  for (let i = 0; i < 6; i++) {
    const u = (i * 0.37 + seed * 0.2) % 1;
    addPartCyl(env, g, rust, 0.035, 0.42, w / 2 - 0.45 + (u - 0.5) * 0.3, 0.22 + i * 0.05, (u - 0.5) * 0.7, [Math.PI / 2 + u, u * 3, 0.2], 6);
  }
  addRotatedBoxCol(env, x, z, yaw, w, d, h, 'metal');
  return g;
}

/** Build a small stillage cage holding steel offcut blocks. */
export function buildPartsStillage(env: LevelEnv, x: number, z: number, yaw = 0, matName = 'paint_red'): THREE.Group {
  const g = propGroup(env, x, z, yaw);
  const w = 1.1;
  const d = 0.8;
  const h = 0.75;
  const mat = env.M(matName);
  for (const sx of [-1, 1]) addPartBox(env, g, mat, 0.09, 0.1, d, sx * 0.36, 0.05, 0);
  addPartBox(env, g, mat, w, 0.04, d, 0, 0.12, 0);
  for (const sz of [-1, 1]) addPartBox(env, g, mat, w, h - 0.1, 0.03, 0, 0.1 + (h - 0.1) / 2, sz * (d / 2 - 0.015), 0.006);
  for (const sx of [-1, 1]) addPartBox(env, g, mat, 0.03, h - 0.1, d, sx * (w / 2 - 0.015), 0.1 + (h - 0.1) / 2, 0, 0.006);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) addPartBox(env, g, mat, 0.06, h, 0.06, sx * (w / 2 - 0.02), h / 2, sz * (d / 2 - 0.02), 0.01);
  }
  addPartBox(env, g, env.M('steel_dark'), w - 0.08, 0.04, d - 0.08, 0, h - 0.22, 0);
  const worn = env.M('steel_worn');
  for (let i = 0; i < 12; i++) {
    const u = (i * 0.618) % 1;
    const v = (i * 0.37) % 1;
    addPartBox(env, g, worn, 0.16, 0.11, 0.1, (u - 0.5) * (w - 0.3), h - 0.16 + (i % 3) * 0.03, (v - 0.5) * (d - 0.25), 0.012, [v, u * 3, u]);
  }
  addRotatedBoxCol(env, x, z, yaw, w, d, h, 'metal');
  return g;
}

/** Build strapped steel bar bundle on wooden dunnage. */
export function buildRebarBundle(env: LevelEnv, x: number, z: number, yaw = 0, count = 9): THREE.Group {
  const g = propGroup(env, x, z, yaw);
  const worn = env.M('steel_worn');
  const rust = env.M('steel_rust');
  for (const bx of [-1.1, 1.1]) addPartBox(env, g, 'wood_dark', 0.1, 0.08, 0.7, bx, 0.04, 0, 0.008);
  for (let i = 0; i < count; i++) {
    const row = i < 5 ? 0 : 1;
    const col = row ? i - 5 : i;
    addPartCyl(
      env,
      g,
      i % 2 ? worn : rust,
      0.016,
      3.4 + (i % 3) * 0.12,
      (i % 3 - 1) * 0.06,
      0.1 + row * 0.03,
      (col - (row ? 1.5 : 2)) * 0.045 + row * 0.02,
      [0, 0.01 * (i - 4), Math.PI / 2],
      5,
    );
  }
  for (let i = 0; i < count; i += 3) addPartBox(env, g, rust, 0.07, 0.05, 0.03, 1.72, 0.11, (i - 4) * 0.02);
  return g;
}

/** Build a yellow-striped heavy rubber wheel chock. */
export function buildWheelChock(env: LevelEnv, x: number, z: number, yaw = 0): THREE.Group {
  const g = propGroup(env, x, z, yaw);
  const s = new THREE.Shape();
  s.moveTo(-0.16, 0);
  s.lineTo(0.16, 0);
  s.lineTo(0.16, 0.05);
  s.lineTo(-0.1, 0.19);
  s.lineTo(-0.16, 0.19);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
  geo.translate(0, 0, -0.1);
  g.add(makeMesh(geo, env.M('rubber')));
  addPartBox(env, g, 'paint_yellow', 0.012, 0.16, 0.18, -0.166, 0.1, 0);
  return g;
}

/** Place an overhead yard lane stencil sign post. */
export function placeLaneSign(
  env: LevelEnv,
  x: number,
  z: number,
  text: string,
  dir: 'x+' | 'x-' | 'z+' | 'z-' = 'x-',
  height = 3.2,
): void {
  const alongX = dir[0] === 'x';
  env.cyl('steel_galv', 0.045, height, x, height / 2, z, { seg: 8 });
  env.box('steel_dark', 0.3, 0.02, 0.3, x, 0.01, z);
  const boardW = 1.1;
  const boardH = 0.62;
  const boardT = 0.03;
  env.box('paint_yellow', alongX ? boardT : boardW, boardH, alongX ? boardW : boardT, x, height - boardH / 2 - 0.05, z, { bevel: 0.01 });
  const sgn = dir[1] === '+' ? 1 : -1;
  env.label(text, 0.4, alongX ? x + sgn * (boardT / 2 + 0.003) : x, height - boardH / 2 - 0.05, alongX ? z : z + sgn * (boardT / 2 + 0.003), dir, {
    color: 'black',
    font: 'stencil',
    distress: 0.35,
  });
  env.col(x - 0.06, 0, z - 0.06, x + 0.06, height, z + 0.06, 'metal', { noNav: true });
}

/** Build a stacked stack of flatbed flat-rack cargo bolsters. */
export function buildFlatrackStack(
  env: LevelEnv,
  x: number,
  z: number,
  count = 2,
  rotate90 = true,
  jitterYaw = 0.02,
): number {
  const mats = ['paint_grey', 'paint_teal', 'paint_grey', 'steel_rust'];
  for (let i = 0; i < count; i++) {
    const ox = i ? 0.12 * Math.sin(i * 2.1) : 0;
    const oz = i ? 0.18 * Math.cos(i * 1.7) : 0;
    const yaw = (rotate90 ? Math.PI / 2 : 0) + jitterYaw * (i % 2 ? -1 : 1.3);
    const g = propGroup(env, x + ox, z + oz, yaw, 0);
    const baseY = 0.1 + i * 0.6;
    for (const dx of [-3.6, 0, 3.6]) addPartBox(env, g, 'wood_dark', 0.14, 0.1, 4, dx, baseY - 0.05, 0, 0.01);
    const frameMat = env.M(mats[i % mats.length]);
    addPartBox(env, g, frameMat, 10.4, 0.42, 4.2, 0, baseY + 0.21, 0, 0.03);
    addPartBox(env, g, frameMat, 9.9, 0.08, 3.7, 0, baseY + 0.46, 0, 0.02);
    for (const rz of [-1.4, -0.7, 0, 0.7, 1.4]) addPartBox(env, g, frameMat, 9.5, 0.05, 0.09, 0, baseY + 0.52, rz, 0.01);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addPartBox(env, g, 'steel_dark', 0.32, 0.12, 0.32, sx * 4.85, baseY + 0.48, sz * 1.75, 0.02);
        addPartBox(env, g, 'paint_yellow', 0.5, 0.4, 0.02, sx * 4.7, baseY + 0.21, sz * 2.106);
      }
    }
    for (const sx of [-1, 1]) addPartBox(env, g, 'rubber', 0.04, 0.12, 3.8, sx * 5.21, baseY + 0.1, 0);
  }
  const top = 0.1 + count * 0.6;
  const hw = (rotate90 ? 4.2 : 10.4) / 2 + 0.05;
  const hd = (rotate90 ? 10.4 : 4.2) / 2 + 0.05;
  env.col(x - hw, 0, z - hd, x + hw, top, z + hd, 'metal');
  env.metalRects.push([x - hw, z - hd, x + hw, z + hd]);
  return top;
}

/** Build a meandering ground power/hose cable run from 2D [x,z] waypoints. */
export function buildCableRun(
  env: LevelEnv,
  waypoints: Array<[number, number] | [number, number, number]>,
  radius = 0.025,
  mat: string | THREE.Material = 'rubber',
  floorY: number | null = null,
): THREE.Mesh {
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const wy = wp.length > 2 ? (wp as [number, number, number])[2] : floorY ?? radius * 0.9;
    pts.push([wp[0], wy, wp[1]]);
    if (i < waypoints.length - 1) {
      const next = waypoints[i + 1];
      const dx = next[0] - wp[0];
      const dz = next[1] - wp[1];
      const len = Math.hypot(dx, dz);
      if (len > 2.2 && wp.length < 3 && next.length < 3) {
        const segs = Math.floor(len / 1.6);
        for (let k = 1; k < segs; k++) {
          const t = k / segs;
          const sway = Math.sin((i * 3.1 + k) * 2.3) * Math.min(0.28, len * 0.04);
          pts.push([wp[0] + dx * t - (dz / len) * sway, floorY ?? radius * 0.9, wp[1] + dz * t + (dx / len) * sway]);
        }
      }
    }
  }
  return env.tube(mat, pts, radius, { radial: 6, cast: false });
}

/** Build a shore-power / relay junction pedestal box. */
export function buildJunctionBox(env: LevelEnv, x: number, z: number, yaw = 0): THREE.Group {
  const g = propGroup(env, x, z, yaw);
  addPartBox(env, g, 'concrete', 0.7, 0.12, 0.5, 0, 0.06, 0, 0.015);
  addPartBox(env, g, 'paint_grey', 0.55, 0.9, 0.3, 0, 0.57, 0, 0.015);
  addPartBox(env, g, 'steel_dark', 0.5, 0.03, 0.34, 0, 1.03, 0);
  addPartBox(env, g, 'hazard_stripes', 0.3, 0.12, 0.01, 0, 0.8, 0.156);
  addRotatedBoxCol(env, x, z, yaw, 0.7, 0.5, 1.05, 'metal');
  return g;
}

export const QUAY_CONFIG = {
  X: 30,
  LADDER_Z: 20,
  RAILS: [18.5, 28.5] as const,
  Z0: -30,
  Z1: 28,
};

/** Build the concrete quay wall, crane rails, mooring bollards, tire fenders, and extraction ladder. */
export function buildQuay(env: LevelEnv): { relayPos: THREE.Vector3; extraction: THREE.Vector3 } {
  const { M, box, slab, cyl, rod, tube, col, add, place } = env;
  const { X, LADDER_Z, Z0, Z1 } = QUAY_CONFIG;

  const matConc = M('concrete');
  const matDirty = M('concrete_dirty');
  const matWorn = M('steel_worn');
  const matDark = M('steel_dark');
  const matGalv = M('steel_galv');
  const matYellow = M('paint_yellow');

  const ladZ0 = LADDER_Z - 0.42;
  const ladZ1 = LADDER_Z + 0.42;
  for (const [za, zb] of [
    [Z0 - 1, ladZ0],
    [ladZ1, Z1 + 1],
  ]) {
    slab(matConc, X - 0.65, -0.7, za, X, 0.028, zb, { bevel: 0.03 });
    slab(matWorn, X - 0.07, -0.16, za, X + 0.022, 0.036, zb, { bevel: 0.012 });
    slab(matYellow, X - 0.66, 0, za, X - 0.5, 0.032, zb);
    slab(matDirty, X - 0.55, -4.2, za, X - 0.02, -0.7, zb);
  }
  slab(matConc, X - 0.65, -0.7, ladZ0, X - 0.38, 0.028, ladZ1);
  slab(matDirty, X - 0.55, -4.2, ladZ0, X - 0.38, -0.7, ladZ1);
  for (const lz of [ladZ0, ladZ1]) slab(matWorn, X - 0.38, -0.16, lz - 0.02, X + 0.02, 0.034, lz + 0.02);

  for (let z = Z0 + 4; z < Z1; z += 6) {
    if (Math.abs(z - LADDER_Z) < 1) continue;
    slab(matDark, X - 0.03, -4.2, z - 0.02, X - 0.012, -0.2, z + 0.02, { cast: false });
    env.decal('rust_run', 0.7, X - 0.015, -1.3, z + 1.4, 'x+');
  }
  col(X - 0.65, -4.2, Z0 - 1, X, 0.028, Z1 + 1, 'concrete', { noNav: true });
  col(X + 0.03, -5, Z0 - 2, X + 0.7, 8, Z1 + 2, 'concrete', { playerOnly: true });

  {
    const lx = X - 0.12;
    for (const sgn of [-1, 1]) {
      const rz = LADDER_Z + sgn * 0.26;
      tube(
        matYellow,
        [
          [lx, -3.9, rz],
          [lx, 0.2, rz],
          [lx, 0.95, rz],
          [lx - 0.12, 1.12, rz],
          [lx - 0.5, 1.12, rz],
          [lx - 0.62, 0.95, rz],
          [lx - 0.62, 0.03, rz],
        ],
        0.024,
        { radial: 7, tension: 0.2 },
      );
      box(matDark, 0.12, 0.012, 0.12, lx - 0.62, 0.034, rz);
    }
    for (let y = -3.7; y < 0; y += 0.3) rod(matGalv, [lx, y, LADDER_Z - 0.26], [lx, y, LADDER_Z + 0.26], 0.014, { seg: 6 });
    for (const y of [-3, -1.6, -0.3]) {
      for (const sgn of [-1, 1]) rod(matGalv, [lx, y, LADDER_Z + sgn * 0.26], [X - 0.38, y, LADDER_Z + sgn * 0.26], 0.012);
    }
    for (const rz of [LADDER_Z - 2.6, LADDER_Z - 0.9, LADDER_Z + 0.9, LADDER_Z + 2.6]) {
      cyl(matYellow, 0.032, 1.05, X - 0.82, 0.525, rz, { seg: 8 });
      cyl(matDark, 0.09, 0.02, X - 0.82, 0.01, rz, { seg: 10 });
      cyl(matDark, 0.045, 0.03, X - 0.82, 1.06, rz, { seg: 8 });
    }
    for (const [za, zb] of [
      [LADDER_Z - 2.6, LADDER_Z - 0.9],
      [LADDER_Z + 0.9, LADDER_Z + 2.6],
    ]) {
      for (const cy of [0.98, 0.55]) {
        tube(
          matGalv,
          [
            [X - 0.82, cy, za],
            [X - 0.82, cy - 0.1, (za + zb) / 2 - 0.3],
            [X - 0.82, cy - 0.12, (za + zb) / 2 + 0.3],
            [X - 0.82, cy, zb],
          ],
          0.012,
          { radial: 5 },
        );
      }
    }
    env.label('BOAT STN 4', 0.2, X - 1.3, 0.006, LADDER_Z - 1.4, 'y+', {
      color: 'yellow',
      font: 'stencil',
      distress: 0.4,
    });
  }

  const tireGeo = new THREE.TorusGeometry(0.4, 0.16, 8, 16);
  tireGeo.rotateY(Math.PI / 2);
  for (let z = Z0 + 2.5, k = 0; z < Z1; z += 5, k++) {
    if (Math.abs(z - LADDER_Z) < 2) continue;
    slab(env.M('wood_dark'), X, -3.9, z - 0.16, X + 0.2, -0.25, z + 0.16, { bevel: 0.02 });
    slab(matDark, X - 0.01, -0.5, z - 0.2, X + 0.215, -0.42, z + 0.2);
    slab(matDark, X - 0.01, -2.4, z - 0.2, X + 0.215, -2.32, z + 0.2);
    const fz = z + 2.4;
    if (Math.abs(fz - LADDER_Z) < 1.6 || fz > Z1 - 0.5) continue;
    const fy = -0.85 - (k % 3) * 0.18;
    add(tireGeo.clone(), env.M('tire'), { p: [X + 0.17, fy, fz] });
    if (k % 2) add(tireGeo.clone(), env.M('tire'), { p: [X + 0.17, fy - 0.86, fz + 0.05] });
    for (const sgn of [-1, 1]) rod(matGalv, [X - 0.02, 0.02, fz + sgn * 0.3], [X + 0.17, fy + 0.36, fz + sgn * 0.16], 0.011, { seg: 5 });
    box(matDark, 0.1, 0.03, 0.8, X - 0.06, 0.04, fz);
  }

  const bollardZs = [-22, -12, -2, 9, 16.4, 25.6];
  for (const bz of bollardZs) place('bollard_mooring', 29.2, bz, 0, { seed: Math.round(bz + 40) });
  {
    const gaps = [...bollardZs.map((bz) => [bz - 1.1, bz + 1.1]), [LADDER_Z - 3, LADDER_Z + 3]].sort((a, b) => a[0] - b[0]);
    let curZ = Z0 + 0.3;
    for (const [za, zb] of [...gaps, [Z1 - 0.3, Z1]]) {
      if (za - curZ > 1) {
        slab(matYellow, X - 0.4, 0.12, curZ, X - 0.2, 0.3, za, { bevel: 0.02 });
        for (let cz = curZ + 0.3; cz < za; cz += 1.6) slab(matDark, X - 0.42, 0.028, cz - 0.12, X - 0.18, 0.12, cz + 0.12);
      }
      curZ = Math.max(curZ, zb);
    }
  }

  for (const rx of QUAY_CONFIG.RAILS) {
    slab(matDark, rx - 0.19, 0, Z0 + 0.4, rx + 0.19, 0.007, Z1 - 0.4, { cast: false });
    slab(env.M('steel_rust'), rx - 0.075, 0, Z0 + 0.4, rx + 0.075, 0.018, Z1 - 0.4, { cast: false });
    slab(matWorn, rx - 0.037, 0, Z0 + 0.4, rx + 0.037, 0.034, Z1 - 0.4, { bevel: 0.008, cast: false });
    for (let z = Z0 + 0.8; z < Z1 - 0.5; z += 0.9) {
      for (const sgn of [-1, 1]) box(matDark, 0.07, 0.022, 0.1, rx + sgn * 0.115, 0.012, z, { cast: false });
    }
    for (const [bz, dir] of [
      [Z0 + 0.75, 1],
      [Z1 - 0.75, -1],
    ]) {
      slab(matYellow, rx - 0.28, 0, bz - 0.3, rx + 0.28, 0.75, bz + 0.3, { bevel: 0.03 });
      slab(env.M('rubber'), rx - 0.16, 0.3, bz + dir * 0.3, rx + 0.16, 0.62, bz + dir * 0.42, { bevel: 0.03 });
      slab(matDark, rx - 0.34, 0, bz - 0.38, rx + 0.34, 0.04, bz + 0.38);
      col(rx - 0.28, 0, bz - 0.36, rx + 0.28, 0.75, bz + 0.36, 'metal');
    }
  }

  buildFlatrackStack(env, 23.3, -15.4, 2, true, 0.02);
  buildFlatrackStack(env, 23.7, 14.4, 2, true, -0.025);
  place('jersey_barrier', 20.5, -4.7, Math.PI / 2 + 0.12, { seed: 31 });
  place('jersey_barrier', 25.3, 3.1, -0.2, { seed: 32 });
  buildScrapSkip(env, 25.7, -3.3, 0.08, 'paint_blue', 2);
  place('sandbags', 20.6, 3, 1.25, { seed: 33 });
  place('barrel', 26.5, -1.7, 0, { seed: 34, color: 'red' });
  place('barrel', 26.9, -1.05, 0.5, { seed: 35 });
  buildPartsStillage(env, 20.55, 1.35, 0.12);
  place('traffic_cone', 22, -1.9, 0, { seed: 36 });
  place('traffic_cone', 24.2, 1.7, 0, { seed: 37 });
  env.stack(23.2, -28.6, [
    [20, 'white', { reefer: true }],
    [20, 'white', { reefer: true }],
  ]);
  env.stack(23, -25.95, [[20, 'grey', { reefer: true }]]);
  place('generator', 15, -26.6, 0.06, { seed: 41 });
  place('floodlight_stand', 16.4, -23.6, 0.3, { seed: 42 });
  buildCableRun(
    env,
    [
      [16.1, -26.6],
      [18, -27.6],
      [19.2, -27.2],
      [19.6, -26.4],
    ],
    0.028,
  );
  buildCableRun(
    env,
    [
      [15.6, -26],
      [16.2, -24.6],
      [16.4, -23.9],
    ],
    0.018,
  );
  buildScrapSkip(env, 27, -18.1, Math.PI / 2 + 0.05, 'paint_orange', 5);
  place('tire_stack', 24.1, -9.5, 0, { seed: 43 });
  place('tire_stack', 25.05, -9.6, 0.5, { seed: 44 });
  place('cable_reel', 14.3, -12.9, 0.4, { seed: 45 });
  place('cable_reel', 15.6, -14.3, 1.9, { seed: 46 });
  place('pallet_stack', 20.3, -9.3, 0.1, { seed: 47 });
  place('crate_wood', 19.9, -22.6, 0.3, { seed: 48 });
  place('barrel', 12.75, -23.3, 0, { seed: 49, color: 'blue' });
  place('barrel', 12.9, -24.1, 0, { seed: 50, color: 'blue' });
  place('light_mast', 26.6, -28.7, 0, { seed: 51 });
  place('light_mast', 26.6, 26.7, 0, { seed: 52 });
  buildScrapSkip(env, 20.6, 22.4, 0.04, 'paint_blue', 7);
  buildScrapSkip(env, 20.7, 24.2, -0.06, 'paint_orange', 9);
  buildPartsStillage(env, 26.6, 5.5, 0.1);
  buildPartsStillage(env, 26.7, 6.45, -0.15, 'paint_blue');
  place('crate_stack', 26.4, 23.6, 0.2, { seed: 53 });
  place('ibc_tote', 22.6, 26.3, 0.05, { seed: 54 });
  place('pallet_stack', 24, 26.2, 0.2, { seed: 55 });
  place('barrel', 22.6, 20.3, 0, { seed: 56, color: 'yellow' });
  place('barrel', 23.4, 20.4, 0, { seed: 57 });
  place('tarp_cargo', 20.3, 12.6, Math.PI / 2, { seed: 59 });
  buildRebarBundle(env, 19.6, 17.5, Math.PI / 2 + 0.05);
  buildWheelChock(env, 19.6, 10.4, 0.4);
  buildWheelChock(env, 20.5, 16.1, -2.6);
  place('traffic_cone', 28.2, 18.2, 0, { seed: 60 });
  place('traffic_cone', 28.3, 21.8, 0, { seed: 61 });
  buildCableRun(
    env,
    [
      [28.9, 6.2],
      [28.6, 9.5],
      [28.95, 13],
      [28.7, 16.6],
      [28.3, 17.4],
      [28.6, 17.9],
      [28.9, 17.3],
    ],
    0.022,
  );

  return {
    relayPos: new THREE.Vector3(23, 0, 0),
    extraction: new THREE.Vector3(29, 0, LADDER_Z),
  };
}
