/**
 * Berth 4 container port level assembly: yard stacks, chain-link perimeter gate, static hierarchy merging, navmesh nudging, and spawn points.
 * 4 号泊位港口关卡装配器：集装箱堆场、围栏大门、静态几何合批、寻路网格对齐、目标中继点与撤离区。
 */

import * as THREE from 'three';
import { mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { GameContext, LevelModule, ShowcaseResult } from '../../../engine/core/types.js';
import { createLevelEnv, packLabelAtlas } from './env.js';
import type { LevelEnv } from './env.js';
import {
  buildCableRun,
  buildJunctionBox,
  buildPartsStillage,
  buildQuay,
  buildRebarBundle,
  buildScrapSkip,
  buildWheelChock,
  placeLaneSign,
} from './quay.js';
import { SHED_BOUNDS, buildShed } from './shed.js';

const PI = Math.PI;
const HPI = PI / 2;
const FORKLIFT_FORK_Y = 0.535;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function buildContainerYard(env: LevelEnv): void {
  const put = env.place;
  const stk = env.stack;

  stk(-19.45, -5.12, [
    [20, 'green'],
    [20, 'grey'],
    [20, 'orange'],
  ]);
  stk(-13.3, -5.12, [[20, 'white', { reefer: true, flip: true }]]);
  stk(3.7, -5.12, [
    [20, 'blue', { doors: 0.8, flip: true }],
    [20, 'white'],
  ]);
  stk(13.53, -5.12, [
    [20, 'teal'],
    [20, 'grey'],
  ]);
  stk(-19.45, 2.08, [[20, 'blue']]);
  stk(-13.35, 2.08, [[20, 'red']]);
  stk(0.8, 2.08, [
    [40, 'orange'],
    [40, 'teal'],
    [20, 'blue', { dx: 3 }],
  ]);
  stk(12.3, 2.08, [
    [20, 'red'],
    [20, 'yellow'],
  ]);
  stk(-21.1, 9.92, [[20, 'yellow']], 0, 0.3);
  stk(
    -13.6,
    9.92,
    [
      [20, 'green'],
      [20, 'blue'],
      [20, 'orange'],
    ],
    0,
    0.3,
  );
  stk(
    -21.6,
    12.42,
    [
      [20, 'red'],
      [20, 'white'],
      [20, 'teal'],
    ],
    0,
    0.3,
  );
  stk(-15.4, 12.42, [[20, 'grey', { doors: 0.6 }]], 0, 0.3);
  stk(4.43, 12.42, [[20, 'blue']], 0, 0);
  stk(13.53, 12.42, [[20, 'green']], 0, 0);

  env.stairs(-0.1, 12.42, 0, 0, { seed: 9 });
  env.catwalk(8.98, 12.42, 0, 2.54, { seed: 10 });
  for (const px of [7.6, 10.36]) {
    for (const pz of [11.86, 12.98]) env.rod('steel_galv', [px, 0, pz], [px, 2.5, pz], 0.035);
  }
  put('sandbags', 15.95, 12.42, HPI, { seed: 61 }, 2.59);
  put('crate_wood', 14.3, 11.75, 0.1, { seed: 62 }, 2.59);
  put('sandbags', 2.3, 11.75, 0, { seed: 63 }, 2.59);

  stk(-16.4, 20.12, [
    [40, 'grey'],
    [40, 'green'],
  ]);
  stk(-2.25, 20.12, [[20, 'red']]);
  stk(3.85, 20.12, [
    [20, 'white'],
    [20, 'blue'],
  ]);
  stk(13.53, 20.12, [
    [20, 'orange'],
    [20, 'teal'],
    [20, 'red'],
  ]);
  stk(-16.4, 22.62, [
    ['hc', 'teal'],
    [40, 'yellow'],
    [40, 'blue'],
  ]);
  stk(0.8, 22.62, [
    [40, 'green'],
    ['hc', 'orange'],
  ]);
  stk(13.53, 22.62, [[20, 'grey', { doors: 0.4 }]]);
  stk(
    -22.6,
    -19.2,
    [
      [40, 'red'],
      [40, 'white'],
    ],
    PI,
  );
  stk(-30.2, -18.4, [[20, 'yellow', { doors: 0.5 }]], 0.35, 0);
  stk(-31.2, 24.7, [
    [40, 'teal'],
    [40, 'orange'],
  ]);

  for (const [mx, mz] of [
    [-23.4, 0.5],
    [-23.4, 21.4],
    [17, -8.7],
    [17, 18.6],
    [-20.6, -11.6],
  ]) {
    put('light_mast', mx, mz, 0, { seed: Math.round(mx * 3 + mz) });
  }

  const addCatCable = (a: [number, number, number], b: [number, number, number], sag: number, r = 0.018) => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
    }
    env.tube('rubber', pts, r, { radial: 5, tension: 0.5 });
  };
  addCatCable([-23.4, 12.4, 0.5], [-20.6, 12.4, -11.6], 1.3);
  addCatCable([-20.6, 11.8, -11.6], [-16.2, 7.25, -11.4], 0.9);
  addCatCable([-23.4, 12, 0.5], [-27.6, 12.2, -0.9], 0.5);
  addCatCable([17, 12.4, -8.7], [12.3, 7.3, -11.3], 1);

  buildRebarBundle(env, -20.9, 8.3, 0.02);
  buildWheelChock(env, -18.6, 3.75, 1.7);
  buildWheelChock(env, 0.4, 13.3, 0.3);
  put('barrel', -19.6, 3.85, 0, { seed: 1, color: 'blue' });
  put('barrel', -18.9, 3.95, 0.7, { seed: 2, color: 'blue' });
  put('pallet_stack', -17.4, 4, 0.08, { seed: 3 });
  put('crate_stack', -14.3, 8.05, 0.04, { seed: 4 });
  put('ibc_tote', -12.95, 7.95, -0.05, { seed: 5 });

  {
    const cs = Math.cos(-0.22);
    const sn = -Math.sin(-0.22);
    put('forklift', -8.6, 4.5, -0.22, { seed: 6, forksUp: 0.3 });
    const px = -8.6 + cs * 1.42;
    const pz = 4.5 + sn * 1.42;
    put('pallet', px, pz, -0.22, { seed: 7 }, FORKLIFT_FORK_Y, { noCol: true });
    put('crate_wood', px, pz, -0.22 + 0.05, { seed: 8 }, FORKLIFT_FORK_Y + 0.144, { noCol: true });
    env.col(px - 0.62, FORKLIFT_FORK_Y - 0.1, pz - 0.62, px + 0.62, FORKLIFT_FORK_Y + 1.15, pz + 0.62, 'wood');
    buildWheelChock(env, -8.6 - 1, 4.5 + 0.78, 0.2);
    buildWheelChock(env, -11.9, 3.6, 2.4);
  }

  put('jersey_barrier', -2.9, 5.3, 0.12, { seed: 11 });
  put('jersey_barrier', 5.6, 5, -0.1, { seed: 12 });
  put('sandbags', -1.7, 9.7, 0.5, { seed: 13 });
  put('ibc_tote', 5.9, 8.9, 0.1, { seed: 14 });
  put('ibc_tote', 5.95, 10.05, -0.05, { seed: 15 });
  put('barrel', 4.9, 9.7, 0, { seed: 16, color: 'red' });
  put('crate_stack', -3.9, 10.5, 0.1, { seed: 17 });
  put('crate_wood', -3.8, 9.35, -0.2, { seed: 18 });
  put('pallet_stack', -4.4, 11.8, 0.02, { seed: 19 });
  put('cable_reel', 4.2, 10.5, 0.3, { seed: 20 });
  put('tarp_cargo', 12.9, 10, 0.04, { seed: 21 });
  put('jersey_barrier', 11.6, 3.95, 0.03, { seed: 81 });
  put('ibc_tote', 15.2, 10.2, 0.1, { seed: 82 });
  for (const [cx, cz] of [
    [0.2, 6.3],
    [2.9, 6.4],
    [2.9, 8.8],
    [0.1, 8.7],
  ]) {
    put('traffic_cone', cx, cz, 0, { seed: Math.round(cx * 9 + cz * 5) });
  }
  buildPartsStillage(env, -9.55, 9.3, 0.04);
  buildRebarBundle(env, -7.6, 11.9, HPI + 0.06);
  buildPartsStillage(env, 9.9, 12.9, HPI, 'paint_blue');
  put('sign_post', -4.8, 3.72, HPI, { seed: 22, sign: 'hazard_voltage' });
  buildJunctionBox(env, 0.9, 3.62, 0);
  buildCableRun(
    env,
    [
      [0.9, 3.9],
      [1.2, 5.2],
      [0.8, 6.2],
      [1.5, 7.1],
    ],
    0.03,
  );
  put('tarp_cargo', -13.5, -3.1, 0.05, { seed: 23 });
  put('pallet_stack', -20.6, -0.1, 0.2, { seed: 24 });
  put('tire_stack', -9.6, 0.2, 0, { seed: 25 });
  put('barrel', 4.5, 0.35, 0, { seed: 26, color: 'yellow' });
  put('barrel', 5.2, 0.3, 0.4, { seed: 27 });
  put('jersey_barrier', 12.2, 0.4, 0.03, { seed: 28 });
  put('crate_wood', 11.2, -3.3, 0.3, { seed: 29 });
  put('cardboard_boxes', -2, 0.3, 0.2, { seed: 30 });
  buildScrapSkip(env, -4.2, -3.2, 0.03, 'paint_orange', 3);
  put('jersey_barrier', -0.9, -7.5, 0.1, { seed: 31 });
  put('sandbags', -6.7, -7.8, -0.1, { seed: 32 });
  put('dumpster', -12.3, -7.05, 0, { seed: 33 });
  put('gas_cylinders', 9.6, -10.45, 0, { seed: 34 });
  put('pallet_stack', 1.2, -9.9, 0.1, { seed: 35 });
  put('barrel', 2.2, -10.3, 0, { seed: 36, color: 'green' });
  put('cable_reel', -18.2, -8, 0.2, { seed: 37 });
  put('traffic_cone', -6.5, -9.9, 0, { seed: 38 });
  put('traffic_cone', -0.5, -9.9, 0, { seed: 39 });
  buildCableRun(
    env,
    [
      [4.6, -10.9, 0.5],
      [4.7, -10.6, 0.05],
      [4.2, -9.2],
      [1, -8.4],
      [-2.6, -9.1],
      [-4.6, -6.4],
      [-5.9, -5.9],
    ],
    0.024,
  );
  put('pipe_stack', -16, 14.4, 0, { seed: 41 });
  put('crate_stack', -10.95, 18.25, 0.06, { seed: 42 });
  put('barrel', -3, 18.35, 0, { seed: 43, color: 'blue' });
  put('dumpster', 4.2, 14.55, 0.02, { seed: 44 });
  put('tire_stack', 10.95, 18.3, 0, { seed: 45 });
  put('ibc_tote', 12, 18.25, 0, { seed: 46 });
  put('pallet_stack', -12.3, 18.2, 0.1, { seed: 47 });
  put('tarp_cargo', -20.5, 18.05, 0.03, { seed: 48 });
  put('jersey_barrier', 0.6, 15.5, 0.12, { seed: 49 });
  put('tire_stack', -8, 26.9, 0, { seed: 51 });
  put('pallet_stack', 8.7, 27, 0.3, { seed: 52 });
  put('crate_wood', -2, 27, 0.2, { seed: 53 });
  put('barrel', 11.2, 27.1, 0, { seed: 54 });
  put('cardboard_boxes', -21, 26.9, 0.4, { seed: 55 });
  buildPartsStillage(env, 16, 26.9, 0.1);
  put('pipe_stack', -30.5, -27, 0.03, { seed: 56 });
  put('pipe_stack', -30.2, -25.4, -0.02, { seed: 57 });
  put('dumpster', -17, -14, HPI, { seed: 58 });
  put('tarp_cargo', -27.5, -11.6, 0.3, { seed: 59 });
  put('tarp_cargo', -29.9, -11, -0.2, { seed: 60 });
  put('cable_reel', -34.6, -22.5, 1, { seed: 64 });
  put('tire_stack', -25.4, -26.9, 0, { seed: 65 });
  put('gas_cylinders', -16.9, -20.4, HPI, { seed: 66 });
  put('crate_stack', -34.8, -13.5, 0.2, { seed: 67 });
  put('barrel', -33.6, -13, 0, { seed: 68 });
  buildScrapSkip(env, -36.6, -26, HPI, 'paint_blue', 4);
  put('generator', -34.2, 14.2, 0.15, { seed: 71 });
  put('floodlight_stand', -31.4, 12.7, 0.55, { seed: 72 });
  buildCableRun(
    env,
    [
      [-33.2, 14],
      [-32.4, 13.2],
      [-31.6, 12.9],
    ],
    0.02,
  );
  put('tire_stack', -36.6, 17.2, 0, { seed: 73 });
  put('tire_stack', -36.5, 18.3, 0.6, { seed: 74 });
  put('dumpster', -36.4, 21, HPI, { seed: 75 });
  put('pallet_stack', -27.8, 16.6, 0.4, { seed: 76 });
  put('jerry_can', -33, 15.2, 0.4, { seed: 77 });
  put('jerry_can', -33.3, 15.35, 1.9, { seed: 78 });
  put('crate_wood', -28.6, 20.6, 0.1, { seed: 79 });
  put('ibc_tote', -26.6, 21.2, 0, { seed: 80 });

  placeLaneSign(env, -22.9, -3.62, 'LANE 1', 'x-');
  placeLaneSign(env, -22.95, 3.62, 'LANE 2', 'x-');
  placeLaneSign(env, -25, 14, 'LANE 3', 'x-');
  placeLaneSign(env, 16.9, 9.5, 'LANE 2', 'x+');
  env.label('BERTH 4 WORKSHOP', 0.55, 4.2, 4.3, SHED_BOUNDS.Z1 + 0.064, 'z+', {
    color: 'white',
    font: 'stencil',
    distress: 0.45,
  });
  env.decal('berth4', 3.2, -12, 3.4, SHED_BOUNDS.Z1 + 0.064, 'z+');
  env.decal('rust_run', 1, 9, 3.2, SHED_BOUNDS.Z1 + 0.064, 'z+');
  env.decal('grime_streak', 1.2, -14, 3.9, SHED_BOUNDS.Z1 + 0.064, 'z+');
}

function buildPerimeterGate(env: LevelEnv): void {
  const put = env.place;
  const xMin = -38;
  const xMax = 30;
  const zMin = -30;
  const zMax = 28;
  const gateZ0 = 2;
  const gateZ1 = 8;

  function addFenceRun(x0: number, z0: number, x1: number, z1: number, seedBase: number): void {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const panels = Math.max(1, Math.round(len / 3.35));
    const stretch = len / (panels * 3);
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let i = 0; i < panels; i++) {
      const t = (i + 0.5) / panels;
      const obj = put('fence_panel', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, alongX ? 0 : HPI, { seed: seedBase + i, posts: i === panels - 1 ? 'both' : 'left' }, 0, { noCol: true });
      obj.scale.x = stretch;
    }
    env.col(Math.min(x0, x1) - 0.05, 0, Math.min(z0, z1) - 0.05, Math.max(x0, x1) + 0.05, 2.4, Math.max(z0, z1) + 0.05, 'metal');
    env.col(Math.min(x0, x1) - 0.3, 0, Math.min(z0, z1) - 0.3, Math.max(x0, x1) + 0.3, 7, Math.max(z0, z1) + 0.3, 'metal', { playerOnly: true });
  }

  addFenceRun(xMin, zMin, xMax, zMin, 100);
  addFenceRun(xMin, zMax, xMax, zMax, 200);
  addFenceRun(xMin, zMin, xMin, gateZ0, 300);
  addFenceRun(xMin, gateZ1, xMin, zMax, 400);

  for (const pz of [gateZ0 - 0.1, gateZ1 + 0.1]) {
    env.box('steel_dark', 0.22, 3.4, 0.22, xMin, 1.7, pz, { bevel: 0.02 });
    env.box('hazard_stripes', 0.26, 1.2, 0.26, xMin, 0.6, pz, { bevel: 0.02 });
    env.col(xMin - 0.13, 0, pz - 0.13, xMin + 0.13, 3.4, pz + 0.13, 'metal');
  }
  {
    const leafZ = gateZ1 + 3.3;
    const leafX = xMin + 0.28;
    env.box('chainlink', 0.012, 2.1, 6, leafX, 1.25, leafZ);
    for (const pz of [leafZ - 3, leafZ, leafZ + 3]) env.box('steel_galv', 0.06, 2.2, 0.06, leafX, 1.25, pz);
    for (const py of [0.18, 2.32, 1.25]) env.box('steel_galv', 0.06, 0.06, 6.06, leafX, py, leafZ);
    env.rod('steel_galv', [leafX, 0.2, leafZ - 3], [leafX, 2.3, leafZ], 0.018);
    env.rod('steel_galv', [leafX, 0.2, leafZ + 3], [leafX, 2.3, leafZ], 0.018);
    env.slab('steel_dark', leafX - 0.05, 0, gateZ0 - 0.3, leafX + 0.05, 0.03, leafZ + 3.2, { cast: false });
    for (const wz of [leafZ - 2.4, leafZ + 2.4]) env.cyl('rubber', 0.09, 0.05, leafX, 0.1, wz, { axis: 'x', seg: 10 });
  }
  env.col(xMin - 0.4, 0, gateZ0, xMin - 0.1, 7, gateZ1, 'metal', { playerOnly: true });

  put('guard_booth', -35.2, 0.35, 0, { seed: 1 });
  put('gate_arm', -36.3, 5, HPI, { seed: 2 });
  for (const [bx, bz] of [
    [-37, 1.75],
    [-34.4, 2.3],
    [-37, 8.3],
    [-35.6, 8.9],
    [-34.4, 9.9],
    [-33.5, -1.1],
  ]) {
    put('bollard_post', bx, bz, 0, { seed: Math.round(bx * 11 + bz * 7) });
  }
  put('jersey_barrier', -34.7, 3.75, HPI + 0.08, { seed: 3 });
  put('jersey_barrier', -33.3, 8.3, HPI - 0.06, { seed: 4 });
  put('jersey_barrier', -30.6, 10.4, 0.03, { seed: 5 });
  put('jersey_barrier', -27.3, 1.45, 0.05, { seed: 6 });
  put('jersey_barrier', -32.2, 1.45, -0.04, { seed: 7 });
  put('sign_post', -33.2, 9.6, HPI, { seed: 8, sign: 'no_entry' });
  put('sign_post', -25.3, 1.1, HPI, { seed: 9, sign: 'berth4' });
  put('sign_post', -36.6, -1.6, HPI, { seed: 10, sign: 'hazard_general' });
  for (const [cx, cz] of [
    [-34.6, 5.6],
    [-28.3, 2],
    [-33.2, 6.5],
    [-26.6, 9.8],
    [-31.8, 9.9],
  ]) {
    put('traffic_cone', cx, cz, 0, { seed: Math.round(cx * 5 + cz * 3) });
  }
  put('light_mast', -27.6, -0.9, 0, { seed: 11 });
  put('light_mast', -36.3, 12.4, 0, { seed: 12 });
  put('barrel', -33.9, 2, 0, { seed: 13, color: 'yellow' });
  put('pallet_stack', -36.4, 10.3, 0.2, { seed: 14 });
  env.decal('no_entry', 0.7, xMin + 0.34, 1.5, gateZ1 + 3.3, 'x+');
  env.decal('arrow', 2.2, -30.5, 0.006, 6, 'y+', 0);
}

function hasNoMergeAncestor(obj: THREE.Object3D | null, stopAt: THREE.Object3D): boolean {
  let cur = obj;
  while (cur && cur !== stopAt) {
    if (cur.userData?.noMerge) return true;
    cur = cur.parent;
  }
  return false;
}

function countMeshes(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n++;
  });
  return n;
}

/** Build the complete Berth 4 port arena, merge static batches, and register objectives/spawns. */
export async function createLevel(ctx: GameContext): Promise<LevelModule & Record<string, unknown>> {
  const root = new THREE.Group();
  root.name = 'level';
  ctx.scene.add(root);

  const env = createLevelEnv(ctx);
  buildContainerYard(env);
  buildPerimeterGate(env);
  const shed = buildShed(env);
  const quay = buildQuay(env);

  const relayA = env.place('relay_node', 1.5, 7.5, 0.35, { seed: 1 }, 0);
  const relayB = env.place('relay_node', shed.relayPos.x, shed.relayPos.z, HPI * 0.9, { seed: 2 }, SHED_BOUNDS.FLOOR);
  const relayC = env.place('relay_node', quay.relayPos.x, quay.relayPos.z, -0.2, { seed: 3 }, 0);

  buildCableRun(
    env,
    [
      [-2, -27.5, 1.2],
      [-2, -27.55, 0.08],
      [-1.4, -25.6],
      [-2.4, -23],
      [-1.9, -20.3],
    ],
    0.03,
    env.MI('rubber'),
    SHED_BOUNDS.FLOOR + 0.028,
  );
  buildJunctionBox(env, 20.4, -7.3, 0.2);
  buildCableRun(
    env,
    [
      [20.5, -7],
      [21.4, -4.9],
      [22.4, -2.6],
      [22.9, -0.7],
    ],
    0.03,
  );

  env.staticRoot.updateMatrixWorld(true);
  const detachedNoMerge: THREE.Object3D[] = [];
  env.staticRoot.traverse((obj) => {
    if (obj.userData?.noMerge && !hasNoMergeAncestor(obj.parent, env.staticRoot)) {
      detachedNoMerge.push(obj);
    }
  });
  for (const obj of detachedNoMerge) env.dynRoot.attach(obj);

  const usedMats = new Set<THREE.Material>();
  env.staticRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material)) usedMats.add(mesh.material);
  });

  const vcUpgrades = new Map<THREE.Material, THREE.Material>();
  for (const mat of usedMats) {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial || std.vertexColors || std.transparent || !std.name || !(ctx.mats.names || []).includes(std.name)) {
      continue;
    }
    try {
      const opts = std.userData?.interior ? { interior: true } : {};
      if (ctx.mats.get(std.name, opts) !== std) continue;
      const vcMat = ctx.mats.get(std.name, { ...opts, vertexColors: true });
      if (vcMat !== std && usedMats.has(vcMat)) vcUpgrades.set(std, vcMat);
    } catch {
      // ignore fallback materials
    }
  }

  env.staticRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const upgraded = vcUpgrades.get(mesh.material);
    if (upgraded) mesh.material = upgraded;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    const casts = !mat.transparent && !mat.isMeshBasicMaterial;
    mesh.castShadow = casts;
    mesh.receiveShadow = !mat.isMeshBasicMaterial;
  });

  let labelAtlas: ReturnType<typeof packLabelAtlas> = { count: 0, material: null, update() {} };
  try {
    labelAtlas = packLabelAtlas(env.staticRoot);
  } catch (err) {
    console.error('[level] label atlas failed', err);
  }

  const merged = mergeStaticGroup(env.staticRoot);
  merged.name = 'level-merged';
  root.add(merged);
  root.add(env.dynRoot);

  for (const relay of [relayA, relayB, relayC]) {
    for (let i = relay.children.length - 1; i >= 0; i--) relay.remove(relay.children[i]);
    env.dynRoot.add(relay);
  }

  let tris = 0;
  merged.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry;
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    }
  });

  const playerStart = { pos: v3(-32, 0, 6), yaw: -HPI };
  const objectives = [
    { id: 'relay_a', label: 'Relay A — Yard', zone: 'yard', pos: v3(1.5, 0, 7.5), object: relayA },
    { id: 'relay_b', label: 'Relay B — Shed', zone: 'shed', pos: v3(shed.relayPos.x, SHED_BOUNDS.FLOOR, shed.relayPos.z), object: relayB },
    { id: 'relay_c', label: 'Relay C — Quay', zone: 'quay', pos: v3(quay.relayPos.x, 0, quay.relayPos.z), object: relayC },
  ];

  const gSpawn = (x: number, z: number, zone: string) => ({ pos: v3(x, 0, z), zone, type: 'ground' as const });
  const aSpawn = (x: number, y: number, z: number, zone: string) => ({ pos: v3(x, y, z), zone, type: 'air' as const });

  const enemySpawns = [
    gSpawn(-19, -1.4, 'yard'),
    gSpawn(3.5, -1.6, 'yard'),
    gSpawn(14.2, 16.4, 'yard'),
    gSpawn(-3.2, 16.6, 'yard'),
    gSpawn(-16, 26, 'yard'),
    gSpawn(6, 26, 'yard'),
    gSpawn(4.2, -5.12, 'yard'),
    gSpawn(-7.8, 21.4, 'yard'),
    gSpawn(-11.3, 12.5, 'yard'),
    gSpawn(17.5, 22.2, 'yard'),
    aSpawn(10, 11, 23.5, 'yard'),
    aSpawn(2, 11, 21.5, 'yard'),
    aSpawn(13, 9, 11, 'yard'),
    aSpawn(-4, 12.5, -4.5, 'yard'),
    aSpawn(9, 10, 1.5, 'yard'),
    aSpawn(-10, 12, 24.5, 'yard'),
    gSpawn(-12.4, -24.8, 'shed'),
    gSpawn(9.6, -25.3, 'shed'),
    gSpawn(-13.4, -19.6, 'shed'),
    gSpawn(4.6, -13.8, 'shed'),
    gSpawn(-21, -27.2, 'shed'),
    gSpawn(-18.6, -22, 'shed'),
    gSpawn(13.6, -24, 'shed'),
    gSpawn(-26.6, -15, 'shed'),
    aSpawn(-8, 5.4, -20.5, 'shed'),
    aSpawn(5, 5.2, -18, 'shed'),
    aSpawn(-20, 10.5, -20, 'shed'),
    aSpawn(14.5, 10, -22, 'shed'),
    aSpawn(-2, 12.5, -8.5, 'shed'),
    gSpawn(27.7, -24.2, 'quay'),
    gSpawn(18.3, -25.4, 'quay'),
    gSpawn(27.2, -12.6, 'quay'),
    gSpawn(20.2, 14, 'quay'),
    gSpawn(23.4, 23.2, 'quay'),
    gSpawn(18, 24.4, 'quay'),
    gSpawn(27.4, 11.6, 'quay'),
    aSpawn(36, 9, 4, 'quay'),
    aSpawn(38, 11, -6, 'quay'),
    aSpawn(35, 8.5, 16, 'quay'),
    aSpawn(24, 12.5, 10.5, 'quay'),
    aSpawn(33.5, 10, 24.5, 'quay'),
    aSpawn(22, 13, -14, 'quay'),
  ];

  const zones = [
    { name: 'gate', min: [-40, -30] as [number, number], max: [-24, 30] as [number, number] },
    { name: 'yard', min: [-24, -10] as [number, number], max: [16, 30] as [number, number] },
    { name: 'shed', min: [-24, -30] as [number, number], max: [16, -10] as [number, number] },
    { name: 'quay', min: [16, -30] as [number, number], max: [40, 30] as [number, number] },
  ];
  const interiorBoxes = [{ min: v3(SHED_BOUNDS.X0, 0, SHED_BOUNDS.Z0), max: v3(SHED_BOUNDS.X1, SHED_BOUNDS.RIDGE, SHED_BOUNDS.Z1) }];
  const cinematicPath = [
    { pos: [-34, 1.6, 6.2] as [number, number, number], look: [-12, 2.6, 6.6] as [number, number, number] },
    { pos: [-20, 1.3, 5.6] as [number, number, number], look: [0, 2.2, 7] as [number, number, number] },
    { pos: [-6.2, 2.1, 7.9] as [number, number, number], look: [2, 1.6, 7.6] as [number, number, number] },
    { pos: [-6.6, 2.5, 0.4] as [number, number, number], look: [-4, 2.6, -12] as [number, number, number] },
    { pos: [-4.4, 1.9, -8.6] as [number, number, number], look: [-2.4, 2.8, -19.5] as [number, number, number] },
    { pos: [-3.2, 2.2, -15] as [number, number, number], look: [-2, 2.2, -20.5] as [number, number, number] },
    { pos: [4.2, 2.6, -19.6] as [number, number, number], look: [12, 3.2, -19.5] as [number, number, number] },
    { pos: [15, 2, -19.5] as [number, number, number], look: [24, 3.5, -6] as [number, number, number] },
    { pos: [20.2, 1.7, -9] as [number, number, number], look: [23, 1.6, 0] as [number, number, number] },
    { pos: [25.9, 1.8, 1.5] as [number, number, number], look: [27.5, 1.2, 12] as [number, number, number] },
    { pos: [27.3, 1.8, 12] as [number, number, number], look: [29.6, 0.4, 20] as [number, number, number] },
    { pos: [28.4, 1.9, 17.2] as [number, number, number], look: [31.5, -0.8, 21] as [number, number, number] },
  ];

  const coverPoints = [
    v3(-33.9, 0, 3.8),
    v3(-27.3, 0, 2.3),
    v3(-19.2, 0, 4.7),
    v3(-17.4, 0, 4.9),
    v3(-12.5, 0, 7.2),
    v3(-9.3, 0, 6.4),
    v3(-6.3, 0, 7.3),
    v3(-2.9, 0, 6.1),
    v3(-2.9, 0, 4.5),
    v3(5.6, 0, 5.8),
    v3(5.6, 0, 4.2),
    v3(-2.2, 0, 10.4),
    v3(5, 0, 8.9),
    v3(-4.8, 0, 10.6),
    v3(7.5, 0, 7.7),
    v3(9.2, 0, 4.4),
    v3(-1, 0, 13.6),
    v3(-13.5, 0, -1.5),
    v3(-9.6, 0, -0.7),
    v3(7.8, 0, -1.5),
    v3(-4.2, 0, -2.2),
    v3(-0.9, 0, -6.7),
    v3(-6.7, 0, -7),
    v3(1.2, 0, -8.9),
    v3(-8.1, 0, 15.4),
    v3(0.6, 0, 16.9),
    v3(4.2, 0, 15.7),
    v3(-16, 0, 15.6),
    v3(12, 0, 17.2),
    v3(2.9, 0, -17),
    v3(4.2, 0, -15.3),
    v3(6.9, 0, -20.6),
    v3(-7.6, 0, -17.4),
    v3(-8.3, 0, -14.3),
    v3(9.6, 0, -21.9),
    v3(-13.2, 0, -14.4),
    v3(-11.6, 0, -18.6),
    v3(0, 0, -25.8),
    v3(-12.4, 0, -25.8),
    v3(21.4, 0, -4.7),
    v3(25.3, 0, 3.9),
    v3(25.7, 0, -4.4),
    v3(20.2, 0, -15.4),
    v3(26.4, 0, -15.4),
    v3(20.6, 0, 14.4),
    v3(26.8, 0, 14.4),
    v3(20.6, 0, 21.2),
    v3(27.4, 0, 22.4),
    v3(19.6, 0, -21.4),
    v3(27, 0, -16.2),
    v3(25.6, 0, 6),
    v3(13.5, 2.59, 12.4),
    v3(4.4, 2.59, 12.4),
    v3(12.9, 0, 8.8),
    v3(11.6, 0, 4.9),
  ];

  const nav = ctx.physics.nav;
  const snapToNav = (pt: THREE.Vector3) => {
    if (!nav?.isWalkable || pt.y > 0.2 || nav.isWalkable(pt.x, pt.z)) return;
    for (const r of [0.5, 1, 1.5, 2]) {
      for (let i = 0; i < 8; i++) {
        const nx = pt.x + Math.cos(i * 0.7854) * r;
        const nz = pt.z + Math.sin(i * 0.7854) * r;
        if (nav.isWalkable(nx, nz)) {
          pt.x = nx;
          pt.z = nz;
          return;
        }
      }
    }
  };
  coverPoints.forEach(snapToNav);
  enemySpawns.forEach((s) => {
    if (s.type === 'ground') snapToNav(s.pos);
  });

  let loggedErr = false;
  return {
    root,
    playerStart,
    objectives,
    extraction: { pos: quay.extraction.clone(), radius: 2.5 },
    enemySpawns,
    zones,
    interiorBoxes,
    cinematicPath,
    coverPoints,
    skylights: shed.skylights,
    shedLights: shed.lights,
    vantage: { stairsFoot: v3(-2.2, 0, 12.4), roof: v3(13.5, 2.59, 12.4) },
    stats: {
      labelsAtlased: labelAtlas.count,
      containers: env.placed.filter((p) => p.name.startsWith('container')).length,
      props: env.placed.length,
      tris: Math.round(tris),
      meshes: merged.children.length + countMeshes(env.dynRoot),
    },
    placed: env.placed,
    groundSurfaceAt(x: number, z: number) {
      return env.isMetal(x, z) ? 'metal' : 'concrete';
    },
    update(dt: number) {
      shed.update(dt);
      labelAtlas.update(dt);
      for (let i = 0; i < env.updaters.length; i++) {
        try {
          env.updaters[i](dt);
        } catch (err) {
          if (!loggedErr) {
            loggedErr = true;
            console.error('[level] prop update threw', err);
          }
        }
      }
    },
  };
}

export async function showcase(ctx: GameContext): Promise<ShowcaseResult> {
  const built = await createLevel(ctx);
  return {
    cam: [-32, 1.7, 6],
    target: [0, 2.4, 6.4],
    update: (dt: number) => built.update(dt),
  };
}

export { createLevel as C1, showcase as mR };
