/**
 * Procedural Ship-to-Shore (STS) quay gantry crane and distant container-terminal crane silhouettes.
 * 程序化岸边集装箱龙门吊（STS）与远景码头龙门吊轮廓生成器。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import {
  MaterialBatcher,
  addRailing,
  beamBetween,
  beaconBulb,
  boxRange,
  cylAt,
  getPaintedMat,
  planeAt,
  strutBetween,
  tubePolyline,
  v3,
} from './helpers.js';
import type { BlinkingBeaconBatch, RgbTriple } from './helpers.js';

const RAIL_LAND_X = 18.5;
const RAIL_SEA_X = 28.5;
const LEG_Z_HALF = 5.4;
const BOOM_Y_BOT = 21.2;
const BOOM_Y_TOP = 22.8;
const BOOM_Z_HALF = 1.8;
const BACKREACH_X = 12;
const WATERSIDE_X = 62;
const TROLLEY_X = 41;

const TINT_BLUE: RgbTriple = [0.82, 0.95, 1.12];
const TINT_DARK_BLUE: RgbTriple = [0.6, 0.72, 0.86];
const TINT_YELLOW: RgbTriple = [1, 0.95, 0.85];
const TINT_CAB: RgbTriple = [0.95, 0.96, 0.97];

export interface CraneColliderBox {
  min: [number, number, number];
  max: [number, number, number];
  bulletOnly?: boolean;
}

export interface StsCraneResult {
  root: THREE.Group;
  spreader: THREE.Group;
  colliders: CraneColliderBox[];
  tris: number;
}

/** Build the hero STS container crane on Berth 4 (or remap silhouettes into a distant batch). */
export function buildStsCrane(
  ctx: GameContext,
  beacons: BlinkingBeaconBatch,
  opts: { into?: MaterialBatcher; mat?: THREE.Material; dz?: number } = {},
): StsCraneResult | null {
  const isRemapped = !!opts.into;
  const dz = opts.dz || 0;
  const batch = opts.into || new MaterialBatcher();
  const beaconWriter = isRemapped
    ? {
        add(geo: THREE.BufferGeometry | null | undefined, col: RgbTriple, period = 0, phase = 0, duty = 0.5) {
          if (!geo) return;
          geo.translate(0, 0, dz);
          beacons.add(geo, col, period, phase, duty);
        },
      }
    : beacons;

  const matGrey = getPaintedMat(ctx, 'paint_grey');
  const matYellow = getPaintedMat(ctx, 'paint_yellow');
  const matWhite = getPaintedMat(ctx, 'paint_white');
  const matRed = getPaintedMat(ctx, 'paint_red');
  const matGalv = ctx.mats.get('steel_galv');
  const matDark = ctx.mats.get('steel_dark');
  const matHazard = ctx.mats.get('hazard_stripes');
  const matGlass = ctx.mats.get('glass');
  const matFlood = ctx.mats.emissive(0xffe2b4, 6);

  const add = (mat: THREE.Material, geo: THREE.BufferGeometry | THREE.BufferGeometry[] | null | undefined, tint?: RgbTriple) =>
    batch.add(mat, geo, tint);

  const colliders: CraneColliderBox[] = [];

  if (isRemapped) {
    const remapColors = new Map<string, RgbTriple>([
      [matGrey.uuid, [0.2, 0.25, 0.31]],
      [matYellow.uuid, [0.72, 0.52, 0.12]],
      [matWhite.uuid, [0.78, 0.78, 0.76]],
      [matRed.uuid, [0.5, 0.14, 0.1]],
      [matGalv.uuid, [0.5, 0.52, 0.54]],
      [matDark.uuid, [0.1, 0.1, 0.11]],
      [matHazard.uuid, [0.7, 0.5, 0.1]],
    ]);
    const targetMat = opts.mat!;
    batch.remap = (mat, tint) => {
      const base = remapColors.get(mat.uuid);
      if (!base) return null;
      return [targetMat, tint ? [base[0] * tint[0], base[1] * tint[1], base[2] * tint[2]] : base];
    };
    batch.dz = dz;
    batch.minSize = 2.6;
  }

  function addBogie(rx: number, lz: number): void {
    const inward = rx < 23.5 ? 1 : -1;
    for (const wz of [-1.12, 1.12]) {
      const bz = lz + wz;
      add(matYellow, boxRange(rx - 0.3, 0.36, bz - 0.98, rx + 0.3, 0.84, bz + 0.98, 0.04), TINT_YELLOW);
      for (const wz2 of [-0.56, 0.56]) {
        add(matDark, cylAt(0.33, 0.33, 0.14, 'x', rx, 0.33, bz + wz2, 16));
        add(matDark, cylAt(0.37, 0.37, 0.025, 'x', rx - 0.085, 0.33, bz + wz2, 16));
        add(matDark, cylAt(0.37, 0.37, 0.025, 'x', rx + 0.085, 0.33, bz + wz2, 16));
        add(matGalv, cylAt(0.11, 0.11, 0.7, 'x', rx, 0.33, bz + wz2, 8));
      }
      add(matDark, cylAt(0.16, 0.16, 0.5, 'z', rx + inward * 0.5, 0.6, bz, 10));
      add(matYellow, boxRange(rx + inward * 0.3, 0.42, bz - 0.56 - 0.16, rx + inward * 0.62, 0.8, bz - 0.3, 0.03), TINT_YELLOW);
    }
    add(matDark, boxRange(rx - 0.2, 0.1, lz - 0.22, rx + 0.2, 0.9, lz + 0.22, 0.03));
    add(matGrey, boxRange(rx - 0.34, 0.9, lz - 1.8, rx + 0.34, 1.42, lz + 1.8, 0.05), TINT_BLUE);
    for (const oz of [-1.12, 0, 1.12]) add(matGalv, cylAt(0.14, 0.14, 0.8, 'x', rx, oz ? 1.08 : 1.22, lz + oz, 10));
    add(matGrey, boxRange(rx - 0.54, 1.42, lz - 0.54, rx + 0.54, 1.6, lz + 0.54, 0.03), TINT_DARK_BLUE);
    for (const side of [-1, 1]) {
      const bz = lz + side * 2.1;
      add(matYellow, boxRange(rx - 0.16, 0.44, bz - 0.12, rx + 0.16, 0.8, bz + 0.12, 0.02), TINT_YELLOW);
      add(matGalv, cylAt(0.08, 0.08, 0.34, 'z', rx, 0.62, bz + side * 0.28, 8));
      add(matDark, cylAt(0.17, 0.15, 0.12, 'z', rx, 0.62, bz + side * 0.5, 12));
      add(matHazard, boxRange(rx - 0.28, 0.04, bz + side * 0.13, rx + 0.28, 0.4, bz + side * 0.16));
    }
    colliders.push({ min: [rx - 0.5, 0, lz - 2.7], max: [rx + 0.5, 1.5, lz + 2.7] });
    colliders.push({ min: [rx - 0.62, 0, lz - 0.62], max: [rx + 0.62, 24, lz + 0.62] });
  }

  const legSegments = [3.6, 7.6, 11.2, 12.5, 13.5, 17.2, 20.6, 23.8];
  for (const rx of [RAIL_LAND_X, RAIL_SEA_X]) {
    for (const lz of [-LEG_Z_HALF, LEG_Z_HALF]) {
      addBogie(rx, lz);
      add(matHazard, boxRange(rx - 0.6, 1.6, lz - 0.6, rx + 0.6, 3.6, lz + 0.6, 0.04));
      for (let i = 0; i < legSegments.length - 1; i++) {
        add(matGrey, boxRange(rx - 0.6, legSegments[i], lz - 0.6, rx + 0.6, legSegments[i + 1], lz + 0.6, 0.05), TINT_BLUE);
        if (i === 0 || i === 1 || i === 5) {
          add(matGrey, boxRange(rx - 0.64, legSegments[i] - 0.05, lz - 0.64, rx + 0.64, legSegments[i] + 0.05, lz + 0.64), TINT_DARK_BLUE);
        }
      }
    }
  }

  const hazardDecal = ctx.mats.decal('hazard_voltage');
  for (const lz of [-LEG_Z_HALF, LEG_Z_HALF]) {
    const faceX = RAIL_LAND_X - 0.6;
    add(matWhite, boxRange(faceX - 0.035, 1.72, lz - 0.36, faceX, 3.48, lz + 0.36, 0.012), [0.62, 0.66, 0.7]);
    add(matDark, boxRange(faceX - 0.05, 1.66, lz - 0.42, faceX - 0.005, 1.72, lz + 0.42));
    add(matDark, boxRange(faceX - 0.05, 3.48, lz - 0.42, faceX - 0.005, 3.54, lz + 0.42));
    add(matDark, boxRange(faceX - 0.05, 1.66, lz - 0.42, faceX - 0.005, 3.54, lz - 0.36));
    add(matDark, boxRange(faceX - 0.05, 1.66, lz + 0.36, faceX - 0.005, 3.54, lz + 0.42));
    add(matGalv, strutBetween([faceX - 0.08, 2.45, lz + 0.26], [faceX - 0.08, 2.75, lz + 0.26], 0.014, 5));
    for (const y of [2, 3.2]) add(matDark, boxRange(faceX - 0.06, y - 0.07, lz - 0.37, faceX - 0.03, y + 0.07, lz - 0.33));
    add(matGalv, boxRange(faceX - 0.3, 1.5, lz - 0.4, faceX, 1.56, lz + 0.4));
    add(matGalv, boxRange(faceX - 0.3, 1, lz - 0.4, faceX - 0.02, 1.05, lz + 0.4));
    add(hazardDecal.material, planeAt(0.3, 0.3, faceX - 0.04, 3.1, lz, -Math.PI / 2));
  }

  for (const rx of [RAIL_LAND_X, RAIL_SEA_X]) {
    add(matGrey, boxRange(rx - 0.45, 3.6, -LEG_Z_HALF + 0.6, rx + 0.45, 4.6, LEG_Z_HALF - 0.6, 0.05), TINT_BLUE);
    for (const z of [-2.4, 0, 2.4]) add(matGrey, boxRange(rx - 0.48, 3.58, z - 0.03, rx + 0.48, 4.62, z + 0.03), TINT_DARK_BLUE);
  }

  add(matYellow, cylAt(1.15, 1.15, 0.06, 'x', RAIL_LAND_X - 0.62, 5.85, -2.2, 24), TINT_YELLOW);
  add(matYellow, cylAt(1.15, 1.15, 0.06, 'x', RAIL_LAND_X - 1.02, 5.85, -2.2, 24), TINT_YELLOW);
  add(matDark, cylAt(0.7, 0.7, 0.36, 'x', RAIL_LAND_X - 0.82, 5.85, -2.2, 20));
  add(matGalv, cylAt(0.12, 0.12, 0.9, 'x', RAIL_LAND_X - 0.6, 5.85, -2.2, 8));
  add(matGrey, boxRange(RAIL_LAND_X - 0.5, 4.6, -2.5, RAIL_LAND_X + 0.3, 5.9, -1.9, 0.03), TINT_DARK_BLUE);
  add(matDark, strutBetween([RAIL_LAND_X - 0.82, 4.75, -1.2], [RAIL_LAND_X - 0.82, 0.02, -0.9], 0.035, 6));
  add(matGalv, boxRange(RAIL_LAND_X - 1, 0, -1.15, RAIL_LAND_X - 0.64, 0.5, -0.65, 0.02));
  colliders.push({ min: [RAIL_LAND_X - 1, 0, -1.15], max: [RAIL_LAND_X - 0.64, 0.5, -0.65] });

  add(matWhite, boxRange(RAIL_LAND_X - 0.42, 4.6, 1, RAIL_LAND_X + 0.42, 6.3, 3.6, 0.03), TINT_CAB);
  for (const rz of [1.65, 2.3, 2.95]) add(matDark, boxRange(RAIL_LAND_X - 0.44, 4.7, rz - 0.01, RAIL_LAND_X - 0.42, 6.2, rz + 0.01));
  add(matGalv, boxRange(RAIL_LAND_X - 0.47, 5.6, 1.2, RAIL_LAND_X - 0.42, 6.1, 1.55));

  for (const lz of [-LEG_Z_HALF, LEG_Z_HALF]) {
    add(matGrey, boxRange(RAIL_LAND_X + 0.6, 12.5, lz - 0.45, RAIL_SEA_X - 0.6, 13.5, lz + 0.45, 0.05), TINT_BLUE);
    for (const sx of [21, 23.5, 26]) add(matGrey, boxRange(sx - 0.03, 12.48, lz - 0.48, sx + 0.03, 13.52, lz + 0.48), TINT_DARK_BLUE);
    const sgn = Math.sign(lz);
    add(matGrey, beamBetween([RAIL_LAND_X + 0.5, 9.6, lz], [RAIL_LAND_X + 3.4, 12.6, lz], 0.4, 0.4, 0.03), TINT_BLUE);
    add(matGrey, beamBetween([RAIL_SEA_X - 0.5, 9.6, lz], [RAIL_SEA_X - 3.4, 12.6, lz], 0.4, 0.4, 0.03), TINT_BLUE);
    for (const rx of [RAIL_LAND_X, RAIL_SEA_X]) {
      add(matGrey, beamBetween([rx, 9.6, lz - sgn * 0.5], [rx, 12.6, lz - sgn * 3.4], 0.4, 0.4, 0.03), TINT_BLUE);
    }
    add(matGrey, strutBetween([RAIL_SEA_X - 0.4, 13.7, lz], [RAIL_LAND_X + 0.4, 22.7, lz], 0.2, 10), TINT_BLUE);
    add(matGrey, strutBetween([RAIL_LAND_X + 0.4, 13.7, lz], [RAIL_SEA_X - 0.4, 22.7, lz], 0.2, 10), TINT_BLUE);
    add(matGrey, boxRange(23.5 - 0.5, 17.7, lz - 0.24, 23.5 + 0.5, 18.7, lz + 0.24, 0.03), TINT_DARK_BLUE);
    add(matGrey, boxRange(RAIL_LAND_X + 0.6, 22.95, lz - 0.35, RAIL_SEA_X - 0.6, 23.7, lz + 0.35, 0.04), TINT_BLUE);
  }

  for (const rx of [RAIL_LAND_X, RAIL_SEA_X]) {
    add(matGrey, boxRange(rx - 0.45, 12.5, -LEG_Z_HALF + 0.6, rx + 0.45, 13.5, LEG_Z_HALF - 0.6, 0.05), TINT_BLUE);
    add(matGrey, boxRange(rx - 0.45, 22.8, -LEG_Z_HALF + 0.6, rx + 0.45, 23.8, LEG_Z_HALF - 0.6, 0.05), TINT_BLUE);
    for (const sgn of [-1, 1]) {
      add(matGrey, beamBetween([rx, 20.2, sgn * (LEG_Z_HALF - 0.5)], [rx, 22.8, sgn * (BOOM_Z_HALF + 1.2)], 0.36, 0.36, 0.03), TINT_BLUE);
    }
  }

  add(matGalv, boxRange(RAIL_LAND_X + 0.9, 13.5, 4.05, RAIL_SEA_X - 0.9, 13.55, 4.95));
  addRailing(
    batch,
    matYellow,
    [
      [RAIL_LAND_X + 0.9, 13.55, 4.08],
      [RAIL_SEA_X - 0.9, 13.55, 4.08],
    ],
    { tint: TINT_YELLOW },
  );
  add(matGalv, boxRange(RAIL_LAND_X + 0.45, 13.45, -4.6, RAIL_LAND_X + 1.25, 13.5, 4.05));
  addRailing(
    batch,
    matYellow,
    [
      [RAIL_LAND_X + 1.22, 13.5, -4.6],
      [RAIL_LAND_X + 1.22, 13.5, 4.05],
    ],
    { tint: TINT_YELLOW },
  );

  const hingeX = RAIL_SEA_X + 1.3;
  for (const side of [-1, 1]) {
    const gz = side * BOOM_Z_HALF;
    const bays = [BACKREACH_X, 15.4, RAIL_LAND_X, 22, 25.2, RAIL_SEA_X, hingeX - 0.15, hingeX + 0.15, 34.6, 39.2, 43.8, 48.4, 53, 57.6, WATERSIDE_X];
    for (let i = 0; i < bays.length - 1; i++) {
      if (i === 6) continue;
      add(matGrey, boxRange(bays[i], BOOM_Y_BOT, gz - 0.45, bays[i + 1], BOOM_Y_TOP, gz + 0.45, 0.05), TINT_BLUE);
      if (i > 0 && i !== 7) {
        add(matGrey, boxRange(bays[i] - 0.035, BOOM_Y_BOT - 0.05, gz - 0.5, bays[i] + 0.035, BOOM_Y_TOP + 0.05, gz + 0.5), TINT_DARK_BLUE);
      }
    }
    add(matGrey, boxRange(hingeX - 0.7, BOOM_Y_TOP - 0.1, gz - 0.52, hingeX + 0.7, BOOM_Y_TOP + 0.55, gz - 0.4, 0.03), TINT_DARK_BLUE);
    add(matGrey, boxRange(hingeX - 0.7, BOOM_Y_TOP - 0.1, gz + 0.4, hingeX + 0.7, BOOM_Y_TOP + 0.55, gz + 0.52, 0.03), TINT_DARK_BLUE);
    add(matGalv, cylAt(0.16, 0.16, 1.2, 'z', hingeX, BOOM_Y_TOP + 0.22, gz, 12));
    add(matDark, boxRange(BACKREACH_X + 0.3, BOOM_Y_TOP, gz - side * 0.32 - 0.05, WATERSIDE_X - 0.3, BOOM_Y_TOP + 0.09, gz - side * 0.32 + 0.05));

    const innerZ = gz + side * 0.45;
    const outerZ = gz + side * 1.35;
    add(matGalv, boxRange(BACKREACH_X + 0.2, 21.86, Math.min(innerZ, outerZ), WATERSIDE_X - 0.2, 21.9, Math.max(innerZ, outerZ)));
    for (let cx = BACKREACH_X + 0.6; cx < WATERSIDE_X; cx += 2.45) {
      add(matGrey, beamBetween([cx, 21.84, innerZ], [cx, 21.3, innerZ], 0.07, 0.07), TINT_DARK_BLUE);
      add(matGrey, beamBetween([cx, 21.82, outerZ], [cx, 21.36, innerZ], 0.06, 0.08), TINT_DARK_BLUE);
    }
    addRailing(
      batch,
      matYellow,
      [
        [BACKREACH_X + 0.2, 21.9, outerZ - side * 0.03],
        [WATERSIDE_X - 0.2, 21.9, outerZ - side * 0.03],
      ],
      { post: 2.45, tint: TINT_YELLOW },
    );
    add(matYellow, boxRange(BACKREACH_X + 0.2, 21.9, outerZ - side * 0.03 - 0.008, WATERSIDE_X - 0.2, 22.02, outerZ - side * 0.03 + 0.008), TINT_YELLOW);
    for (const bx of [44, 58]) add(matGrey, boxRange(bx - 0.18, BOOM_Y_TOP, gz - 0.2, bx + 0.18, BOOM_Y_TOP + 1.5, gz + 0.2, 0.03), TINT_BLUE);
  }

  for (const bx of [44, 58]) add(matGrey, boxRange(bx - 0.2, BOOM_Y_TOP + 1.2, -BOOM_Z_HALF - 0.3, bx + 0.2, BOOM_Y_TOP + 1.6, BOOM_Z_HALF + 0.3, 0.04), TINT_BLUE);
  for (const ex of [BACKREACH_X + 0.25, WATERSIDE_X - 0.25]) {
    add(matGrey, boxRange(ex - 0.25, BOOM_Y_BOT + 0.1, -BOOM_Z_HALF + 0.45, ex + 0.25, BOOM_Y_TOP - 0.1, BOOM_Z_HALF - 0.45, 0.05), TINT_BLUE);
    const sgn = ex < 30 ? 1 : -1;
    for (const bz of [-0.8, 0.8]) add(matDark, cylAt(0.14, 0.14, 0.4, 'x', ex + sgn * 0.45, 22, bz, 10));
  }

  add(matGalv, boxRange(WATERSIDE_X - 0.1, 21.86, -BOOM_Z_HALF - 1.35, WATERSIDE_X + 0.9, 21.9, BOOM_Z_HALF + 1.35));
  addRailing(
    batch,
    matYellow,
    [
      [WATERSIDE_X - 0.1, 21.9, -BOOM_Z_HALF - 1.32],
      [WATERSIDE_X + 0.87, 21.9, -BOOM_Z_HALF - 1.32],
      [WATERSIDE_X + 0.87, 21.9, BOOM_Z_HALF + 1.32],
      [WATERSIDE_X - 0.1, 21.9, BOOM_Z_HALF + 1.32],
    ],
    { post: 1.4, tint: TINT_YELLOW },
  );
  add(matGalv, strutBetween([WATERSIDE_X + 0.6, 21.9, 0], [WATERSIDE_X + 0.6, 25.2, 0], 0.035, 6));
  add(matGalv, strutBetween([WATERSIDE_X + 0.6, 24.8, -0.45], [WATERSIDE_X + 0.6, 24.8, 0.45], 0.015, 4));
  beaconWriter.add(beaconBulb(WATERSIDE_X + 0.6, 25.32, 0, 0.13), [9, 0.5, 0.25], 2.6, 0.5, 0.45);
  add(matDark, cylAt(0.1, 0.12, 0.1, 'y', WATERSIDE_X + 0.6, 25.2, 0, 8));

  const apexX = 27.6;
  const apexY = 30;
  const apexZ = 1.5;
  for (const side of [-1, 1]) {
    add(matGrey, beamBetween([RAIL_SEA_X, 23.8, side * LEG_Z_HALF], [apexX, apexY, side * apexZ], 0.55, 0.55, 0.04), TINT_BLUE);
    add(matGrey, beamBetween([RAIL_LAND_X, 23.8, side * LEG_Z_HALF], [apexX, apexY, side * apexZ], 0.5, 0.5, 0.04), TINT_BLUE);
    for (const [bx, r] of [
      [44, 0.1],
      [58, 0.1],
    ] as const) {
      const top = v3(apexX + 0.3, apexY, side * apexZ);
      const bot = v3(bx, BOOM_Y_TOP + 1.45, side * BOOM_Z_HALF);
      add(matGrey, strutBetween(top, bot, r, 8), TINT_BLUE);
      const mid = top.clone().lerp(bot, 0.5);
      add(matGrey, boxRange(mid.x - 0.3, mid.y - 0.16, mid.z - 0.14, mid.x + 0.3, mid.y + 0.16, mid.z + 0.14, 0.03), TINT_DARK_BLUE);
    }
    add(matDark, strutBetween([apexX + 0.2, apexY + 0.35, side * 0.9], [50, BOOM_Y_TOP + 0.2, side * 1], 0.022, 5));
    add(matDark, cylAt(0.5, 0.5, 0.18, 'z', apexX, apexY + 0.25, side * 0.9, 16));
  }

  add(matGrey, boxRange(apexX - 0.45, apexY - 0.35, -apexZ - 0.5, apexX + 0.45, apexY + 0.3, apexZ + 0.5, 0.05), TINT_BLUE);
  {
    const seaPt = (t: number, s: number) => v3(RAIL_SEA_X + (apexX - RAIL_SEA_X) * t, 23.8 + (apexY - 23.8) * t, s * (LEG_Z_HALF + (apexZ - LEG_Z_HALF) * t));
    const landPt = (t: number, s: number) => v3(RAIL_LAND_X + (apexX - RAIL_LAND_X) * t, 23.8 + (apexY - 23.8) * t, s * (LEG_Z_HALF + (apexZ - LEG_Z_HALF) * t));
    add(matGrey, beamBetween(seaPt(0.5, -1), seaPt(0.5, 1), 0.3, 0.3, 0.02), TINT_BLUE);
    add(matGrey, beamBetween(landPt(0.55, -1), landPt(0.55, 1), 0.3, 0.3, 0.02), TINT_BLUE);
    add(matGrey, strutBetween(landPt(0.55, -1), seaPt(0.5, -1), 0.09, 6), TINT_BLUE);
    add(matGrey, strutBetween(landPt(0.55, 1), seaPt(0.5, 1), 0.09, 6), TINT_BLUE);

    const bot = seaPt(0.02, 1);
    const top = seaPt(0.97, 1);
    for (const lz of [-0.22, 0.22]) add(matGalv, strutBetween([bot.x - 0.42, bot.y, bot.z + lz], [top.x - 0.42, top.y, top.z + lz], 0.02, 4));
    for (let t = 0.03; t < 1; t += 0.045) {
      const p = bot.clone().lerp(top, t);
      add(matGalv, strutBetween([p.x - 0.42, p.y, p.z - 0.22], [p.x - 0.42, p.y, p.z + 0.22], 0.012, 4));
    }
  }

  add(matGrey, boxRange(BACKREACH_X + 0.05, BOOM_Y_TOP, -3.6, BACKREACH_X + 0.55, BOOM_Y_TOP + 0.4, 3.6, 0.04), TINT_BLUE);
  for (const side of [-1, 1]) {
    add(matGrey, boxRange(BACKREACH_X + 0.08, BOOM_Y_TOP + 0.4, side * 3.3 - 0.2, BACKREACH_X + 0.52, BOOM_Y_TOP + 1, side * 3.3 + 0.2, 0.03), TINT_DARK_BLUE);
    add(matGrey, strutBetween([apexX - 0.3, apexY, side * apexZ], [BACKREACH_X + 0.3, BOOM_Y_TOP + 0.8, side * 3.3], 0.1, 8), TINT_BLUE);
    add(matGalv, cylAt(0.12, 0.12, 0.6, 'z', BACKREACH_X + 0.3, BOOM_Y_TOP + 0.8, side * 3.3, 10));
  }

  add(matGalv, boxRange(apexX - 1, apexY + 0.3, -apexZ - 0.6, apexX + 1, apexY + 0.34, apexZ + 0.6));
  addRailing(
    batch,
    matYellow,
    [
      [apexX - 0.98, apexY + 0.34, -apexZ - 0.58],
      [apexX + 0.98, apexY + 0.34, -apexZ - 0.58],
      [apexX + 0.98, apexY + 0.34, apexZ + 0.58],
      [apexX - 0.98, apexY + 0.34, apexZ + 0.58],
      [apexX - 0.98, apexY + 0.34, -apexZ - 0.58],
    ],
    { post: 1.2, tint: TINT_YELLOW },
  );
  add(matGalv, strutBetween([apexX, apexY + 0.34, 0], [apexX, apexY + 2, 0], 0.045, 6));
  add(matGalv, strutBetween([apexX, apexY + 2, 0], [apexX, apexY + 3.6, 0], 0.016, 4));
  add(matGalv, strutBetween([apexX - 0.5, apexY + 1.5, 0], [apexX + 0.5, apexY + 1.5, 0], 0.018, 4));
  for (const rx of [-0.5, 0.5]) {
    add(matDark, cylAt(0.1, 0.12, 0.1, 'y', apexX + rx, apexY + 1.56, 0, 8));
    beaconWriter.add(beaconBulb(apexX + rx, apexY + 1.72, 0, 0.15), [10, 0.5, 0.25], 2.6, 0, 0.45);
  }

  const mhX0 = 20.4;
  const mhX1 = 27.9;
  const mhY0 = BOOM_Y_TOP;
  const mhY1 = 26;
  const mhZ = 2.9;
  add(matWhite, boxRange(mhX0, mhY0, -mhZ, mhX1, mhY1, mhZ, 0.06), TINT_CAB);
  add(matGrey, boxRange(mhX0 - 0.15, mhY0 - 0.12, -mhZ - 0.15, mhX1 + 0.15, mhY0 + 0.1, mhZ + 0.15, 0.03), TINT_DARK_BLUE);
  add(matGalv, boxRange(mhX0 - 0.2, mhY1, -mhZ - 0.2, mhX1 + 0.2, mhY1 + 0.12, mhZ + 0.2, 0.03));
  for (const px of [mhX0 + 1.3, mhX0 + 2.6, mhX0 + 3.9, mhX0 + 5.2, mhX0 + 6.5]) {
    if (px >= mhX1) break;
    for (const side of [-1, 1]) {
      add(matWhite, boxRange(px - 0.02, mhY0 + 0.1, side * mhZ - 0.015, px + 0.02, mhY1, side * mhZ + 0.015), [0.7, 0.72, 0.74]);
    }
  }

  function addLouver(cx: number, cy: number, cz: number, w: number, h: number, rotY: number): void {
    const geos = [boxRange(-w / 2, -h / 2, 0, w / 2, h / 2, 0.02)];
    const slats = Math.round(h / 0.12);
    for (let i = 0; i < slats; i++) {
      const slat = boxRange(-w / 2 + 0.03, -0.012, 0, w / 2 - 0.03, 0.012, 0.11);
      slat.rotateX(0.7);
      slat.translate(0, -h / 2 + (i + 0.5) * (h / slats), 0.03);
      geos.push(slat);
    }
    for (const g of geos) {
      g.rotateY(rotY);
      g.translate(cx, cy, cz);
    }
    add(matDark, geos.shift());
    add(matGalv, geos);
  }

  for (const side of [-1, 1]) {
    for (const lx of [mhX0 + 1.4, mhX0 + 3.9, mhX0 + 6.1]) {
      addLouver(lx, 24.5, side * (mhZ + 0.005), 1.5, 1.3, side > 0 ? 0 : Math.PI);
    }
  }
  addLouver(mhX0 - 0.005, 23.75, -1.9, 1.4, 1.1, -Math.PI / 2);
  add(matWhite, boxRange(mhX0 - 0.03, mhY0 + 0.15, 0.8, mhX0, mhY0 + 2.15, 1.7, 0.01), [0.6, 0.64, 0.68]);
  add(matGalv, strutBetween([mhX0 - 0.06, mhY0 + 1, 1.55], [mhX0 - 0.06, mhY0 + 1.3, 1.55], 0.014, 5));
  add(matGalv, boxRange(mhX0 - 0.9, mhY0 + 0.05, 0.3, mhX0, mhY0 + 0.1, 2.2));
  addRailing(
    batch,
    matYellow,
    [
      [mhX0, mhY0 + 0.1, 0.32],
      [mhX0 - 0.88, mhY0 + 0.1, 0.32],
      [mhX0 - 0.88, mhY0 + 0.1, 2.18],
      [mhX0, mhY0 + 0.1, 2.18],
    ],
    { post: 1, tint: TINT_YELLOW },
  );

  const logoDecal = ctx.mats.decal('logo_a');
  add(logoDecal.material, planeAt(1.1 * Math.min(3, logoDecal.aspect || 1), 1.1, mhX0 - 0.012, 25.2, 0, -Math.PI / 2));
  addRailing(
    batch,
    matYellow,
    [
      [mhX0, mhY1 + 0.12, -mhZ],
      [mhX1, mhY1 + 0.12, -mhZ],
      [mhX1, mhY1 + 0.12, mhZ],
      [mhX0, mhY1 + 0.12, mhZ],
      [mhX0, mhY1 + 0.12, -mhZ],
    ],
    { post: 1.95, tint: TINT_YELLOW },
  );

  for (const vx of [mhX0 + 1.9, mhX0 + 5.6]) {
    add(matGalv, cylAt(0.28, 0.28, 0.5, 'y', vx, mhY1 + 0.37, -1.2, 10));
    add(matGalv, cylAt(0.1, 0.5, 0.22, 'y', vx, mhY1 + 0.72, -1.2, 10));
  }
  add(matDark, cylAt(0.13, 0.13, 1.6, 'y', mhX0 + 3.7, mhY1 + 0.9, 1.9, 8));
  add(matDark, cylAt(0.2, 0.14, 0.2, 'y', mhX0 + 3.7, mhY1 + 1.75, 1.9, 8));
  add(matWhite, boxRange(mhX0 + 5.4, mhY1 + 0.12, 0.4, mhX0 + 6.7, mhY1 + 0.85, 1.8, 0.03), [0.7, 0.72, 0.75]);
  add(matGalv, strutBetween([mhX0 + 0.3, mhY1 + 0.12, 2.5], [mhX0 + 0.3, mhY1 + 1.9, 2.5], 0.03, 5));
  beaconWriter.add(beaconBulb(mhX0 + 0.3, mhY1 + 2.02, 2.5, 0.13), [9, 0.5, 0.25], 2.6, 0.25, 0.45);

  const stZ0 = 6.15;
  const stZMid = 6.97;
  const stZ1 = 7.8;
  const landFlightX: [number, number] = [19.4, 20.6];
  const seaFlightX: [number, number] = [26.4, 27.6];

  function addStairFlight(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number): void {
    const dy = y1 - y0;
    const steps = Math.max(2, Math.round(dy / 0.21));
    for (const sz of [z0 + 0.03, z1 - 0.03]) {
      add(matGalv, beamBetween([x0, y0 - 0.12, sz], [x1, y1 - 0.12, sz], 0.05, 0.24));
      add(matYellow, strutBetween([x0, y0 + 1, sz], [x1, y1 + 1, sz], 0.024, 5), TINT_YELLOW);
      add(matYellow, strutBetween([x0, y0 + 0.5, sz], [x1, y1 + 0.5, sz], 0.018, 4), TINT_YELLOW);
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + dy * t;
        add(matYellow, strutBetween([px, py - 0.05, sz], [px, py + 1, sz], 0.02, 4), TINT_YELLOW);
      }
    }
    for (let i = 1; i <= steps; i++) {
      const tx = (i - 0.5) / steps;
      const px = x0 + (x1 - x0) * tx;
      const py = y0 + dy * (i / steps);
      add(matGalv, boxRange(px - 0.13, py - 0.03, z0 + 0.06, px + 0.13, py, z1 - 0.06));
    }
  }

  function addLanding(x0: number, x1: number, y: number, side: number): void {
    add(matGalv, boxRange(x0, y - 0.05, stZ0, x1, y, stZ1));
    add(matGalv, boxRange(x0, y - 0.2, stZ0, x1, y - 0.05, stZ0 + 0.06));
    add(matGalv, boxRange(x0, y - 0.2, stZ1 - 0.06, x1, y - 0.05, stZ1));
    const railX = side > 0 ? x1 - 0.03 : x0 + 0.03;
    const edgeX = side > 0 ? x0 : x1;
    addRailing(
      batch,
      matYellow,
      [
        [edgeX, y, stZ1 - 0.03],
        [railX, y, stZ1 - 0.03],
        [railX, y, stZ0 + 0.03],
      ],
      { post: 0.9, tint: TINT_YELLOW },
    );
  }

  const floorLevels = [3.6, 6.9, 10.2, 13.5, 16.8, 20.1];
  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0) {
      addLanding(landFlightX[0], landFlightX[1], floorLevels[i], -1);
      addStairFlight(landFlightX[1], floorLevels[i], seaFlightX[0], floorLevels[i + 1], stZ0, stZMid);
    } else {
      addLanding(seaFlightX[0], seaFlightX[1], floorLevels[i], 1);
      addStairFlight(seaFlightX[0], floorLevels[i], landFlightX[1], floorLevels[i + 1], stZMid, stZ1);
    }
  }
  addLanding(seaFlightX[0], seaFlightX[1], floorLevels[5], 1);
  addStairFlight(seaFlightX[0], floorLevels[5], 23.4, 21.9, stZMid, stZ1);
  add(matGalv, boxRange(22.5, 21.85, BOOM_Z_HALF + 1.35, 23.4, 21.9, stZ1));
  addRailing(
    batch,
    matYellow,
    [
      [22.53, 21.9, BOOM_Z_HALF + 1.4],
      [22.53, 21.9, stZ1 - 0.03],
      [23.37, 21.9, stZ1 - 0.03],
    ],
    { post: 1.3, tint: TINT_YELLOW },
  );
  addRailing(
    batch,
    matYellow,
    [
      [23.37, 21.9, BOOM_Z_HALF + 1.4],
      [23.37, 21.9, stZMid],
    ],
    { post: 1.3, tint: TINT_YELLOW },
  );
  add(matGalv, boxRange(seaFlightX[0], 13.45, 4.95, seaFlightX[1], 13.5, stZ0));

  for (const cx of [landFlightX[0], seaFlightX[1]]) {
    for (const cz of [stZ0 - 0.05, stZ1 + 0.05]) {
      add(matGrey, boxRange(cx - 0.07, 3.3, cz - 0.07, cx + 0.07, 21.4, cz + 0.07), TINT_BLUE);
    }
  }
  for (let i = 0; i < floorLevels.length; i++) {
    const sy = floorLevels[i] - 0.25;
    add(matGrey, boxRange(landFlightX[0], sy - 0.06, stZ1, seaFlightX[1], sy + 0.06, stZ1 + 0.1), TINT_DARK_BLUE);
    for (const sx of [landFlightX[0], seaFlightX[1]]) {
      add(matGrey, boxRange(sx - 0.05, sy - 0.06, 5.9, sx + 0.05, sy + 0.06, stZ1 + 0.1), TINT_DARK_BLUE);
    }
    if (i < floorLevels.length - 1) {
      const ny = floorLevels[i + 1] - 0.25;
      add(matGrey, strutBetween([landFlightX[0], sy, stZ1 + 0.05], [seaFlightX[1], ny, stZ1 + 0.05], 0.03, 5), TINT_BLUE);
      add(matGrey, strutBetween([seaFlightX[1], sy, stZ1 + 0.05], [landFlightX[0], ny, stZ1 + 0.05], 0.03, 5), TINT_BLUE);
    }
  }

  {
    const lx = landFlightX[0] - 0.05;
    const lz = 7.35;
    for (const oz of [-0.22, 0.22]) add(matGalv, strutBetween([lx, 0.05, lz + oz], [lx, 4.75, lz + oz], 0.022, 5));
    for (let y = 0.3; y < 4.7; y += 0.3) add(matGalv, strutBetween([lx, y, lz - 0.22], [lx, y, lz + 0.22], 0.012, 4));
    const hoop = (y: number): THREE.Vector3[] => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const a = (Math.PI * i) / 8;
        pts.push(v3(lx - Math.sin(a) * 0.7, y, lz - Math.cos(a) * 0.36));
      }
      return pts;
    };
    for (let y = 2.3; y <= 4.75; y += 0.6) add(matGalv, tubePolyline(hoop(y), 0.012, 4));
    for (let i = 1; i < 8; i += 1.5) {
      const a = (Math.PI * i) / 8;
      add(
        matGalv,
        strutBetween([lx - Math.sin(a) * 0.7, 2.3, lz - Math.cos(a) * 0.36], [lx - Math.sin(a) * 0.7, 4.75, lz - Math.cos(a) * 0.36], 0.01, 4),
      );
    }
    colliders.push({ min: [lx - 0.72, 0, lz - 0.4], max: [lx + 0.05, 4.7, lz + 0.4], bulletOnly: false });
  }

  add(matDark, boxRange(13, 21.02, -BOOM_Z_HALF - 0.95, TROLLEY_X - 1.2, 21.12, -BOOM_Z_HALF - 0.85));
  for (let fx = 13.5; fx < TROLLEY_X - 1.2; fx += 3.3) {
    add(matDark, boxRange(fx - 0.03, 21.1, -BOOM_Z_HALF - 0.93, fx + 0.03, 21.86, -BOOM_Z_HALF - 0.87));
  }
  {
    const span = (TROLLEY_X - 1.6 - 13.6) / 15;
    for (let i = 0; i < 15; i++) {
      const fx = 13.6 + i * span;
      const sag = 1.1 + 0.25 * Math.sin(i * 2.1);
      add(matDark, boxRange(fx - 0.1, 20.9, -BOOM_Z_HALF - 0.98, fx + 0.1, 21.02, -BOOM_Z_HALF - 0.82));
      for (const fz of [-0.05, 0.05]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 7; k++) {
          const u = k / 7;
          pts.push(v3(fx + span * u, 20.92 - sag * (1 - (2 * u - 1) ** 2), -BOOM_Z_HALF - 0.9 + fz));
        }
        add(matDark, tubePolyline(pts, 0.03, 4));
      }
    }
  }

  function addFloodCluster(x: number, y: number, z: number, count: number, axis: 'x' | 'z' = 'z'): void {
    const span = count * 0.46;
    if (axis === 'z') add(matDark, boxRange(x - 0.03, y, z - span / 2, x + 0.03, y + 0.06, z + span / 2));
    else add(matDark, boxRange(x - span / 2, y, z - 0.03, x + span / 2, y + 0.06, z + 0.03));
    for (let i = 0; i < count; i++) {
      const d = (i - (count - 1) / 2) * 0.46;
      const lx = axis === 'z' ? x : x + d;
      const lz = axis === 'z' ? z + d : z;
      add(matDark, boxRange(lx - 0.17, y - 0.2, lz - 0.17, lx + 0.17, y, lz + 0.17, 0.02));
      add(matFlood, boxRange(lx - 0.14, y - 0.215, lz - 0.14, lx + 0.14, y - 0.2, lz + 0.14));
    }
  }

  for (const fx of [33, 47.5, 59.5]) {
    for (const sgn of [-1, 1]) addFloodCluster(fx, 21.3, sgn * (BOOM_Z_HALF + 1.3), 3, 'x');
  }
  for (const sgn of [-1, 1]) {
    addFloodCluster(23.5, 12.28, sgn * (LEG_Z_HALF - 0.2), 4, 'x');
    addFloodCluster(15, 21.3, sgn * (BOOM_Z_HALF + 1.3), 2, 'x');
  }
  addFloodCluster(RAIL_SEA_X + 0.1, 12.28, 0, 3, 'z');
  addFloodCluster(RAIL_LAND_X - 0.1, 12.28, 0, 3, 'z');
  addFloodCluster(apexX + 0.6, apexY - 0.55, 0, 3, 'z');

  add(matYellow, boxRange(TROLLEY_X - 2.3, 21.35, -1.25, TROLLEY_X + 2.3, 22.2, 1.25, 0.06), TINT_YELLOW);
  add(matYellow, boxRange(TROLLEY_X - 1.6, 20.7, -1.1, TROLLEY_X + 1.6, 21.35, 1.1, 0.05), TINT_YELLOW);
  for (const ox of [-1.8, 1.8]) {
    for (const side of [-1, 1]) {
      add(matDark, cylAt(0.24, 0.24, 0.16, 'z', TROLLEY_X + ox, 22.42, side * 1.3, 12));
      add(matYellow, boxRange(TROLLEY_X + ox - 0.35, 22.1, side * 1.3 - 0.14, TROLLEY_X + ox + 0.35, 22.5, side * 1.3 + 0.14, 0.03), TINT_YELLOW);
    }
  }
  add(matDark, cylAt(0.42, 0.42, 1.5, 'z', TROLLEY_X - 0.9, 22.35, 0, 14));
  add(matDark, cylAt(0.42, 0.42, 1.5, 'z', TROLLEY_X + 0.9, 22.35, 0, 14));

  const cabX0 = TROLLEY_X + 0.25;
  const cabX1 = TROLLEY_X + 2.65;
  const cabZ0 = 2.35;
  const cabZ1 = 4.4;
  const cabY0 = 18.3;
  const cabY1 = 20.7;
  for (const hx of [cabX0 + 0.12, cabX1 - 0.3]) {
    add(matYellow, boxRange(hx - 0.12, 20.88, -1, hx + 0.12, 21.16, cabZ1, 0.03), TINT_YELLOW);
    for (const hz of [cabZ0 + 0.1, cabZ1 - 0.1]) {
      add(matYellow, boxRange(hx - 0.06, cabY1, hz - 0.06, hx + 0.06, 20.9, hz + 0.06), TINT_YELLOW);
    }
  }
  add(matWhite, boxRange(cabX0, cabY0, cabZ0, cabX1, cabY0 + 0.14, cabZ1, 0.03), TINT_CAB);
  add(matWhite, boxRange(cabX0 - 0.08, cabY1 - 0.02, cabZ0 - 0.08, cabX1 + 0.12, cabY1 + 0.12, cabZ1 + 0.08, 0.03), TINT_CAB);
  add(matWhite, boxRange(cabX0, cabY0 + 0.14, cabZ0, cabX0 + 0.08, cabY1, cabZ1), TINT_CAB);
  for (const wz of [cabZ0, cabZ1 - 0.06]) {
    add(matWhite, boxRange(cabX0, cabY0 + 0.14, wz, cabX1 - 0.5, cabY0 + 0.95, wz + 0.06), TINT_CAB);
    add(matGlass, boxRange(cabX0 + 0.08, cabY0 + 0.95, wz + 0.02, cabX1 - 0.06, cabY1, wz + 0.04));
    add(matGlass, boxRange(cabX1 - 0.5, cabY0 + 0.14, wz + 0.02, cabX1 - 0.06, cabY0 + 0.95, wz + 0.04));
  }
  for (const wz of [cabZ0, cabZ1 - 0.06, (cabZ0 + cabZ1) / 2 - 0.03]) {
    add(matWhite, boxRange(cabX1 - 0.06, cabY0 + 0.14, wz, cabX1, cabY1, wz + 0.06), TINT_CAB);
  }
  add(matGlass, boxRange(cabX1 - 0.04, cabY0 + 0.14, cabZ0 + 0.06, cabX1 - 0.02, cabY1, cabZ1 - 0.06));
  add(matGlass, boxRange(cabX1 - 0.9, cabY0 + 0.02, cabZ0 + 0.3, cabX1 - 0.1, cabY0 + 0.04, cabZ1 - 0.3));
  add(matDark, boxRange(cabX0 + 0.9, cabY0 + 0.14, 3.1, cabX0 + 1.45, cabY0 + 0.6, 3.65, 0.04));
  add(matDark, boxRange(cabX0 + 0.82, cabY0 + 0.6, 3.1, cabX0 + 0.96, cabY0 + 1.35, 3.65, 0.04));
  for (const pz of [2.75, 4]) {
    add(matDark, boxRange(cabX0 + 1.2, cabY0 + 0.14, pz - 0.16, cabX0 + 1.75, cabY0 + 0.85, pz + 0.16, 0.03));
    beaconWriter.add(boxRange(cabX0 + 1.3, cabY0 + 0.855, pz - 0.1, cabX0 + 1.6, cabY0 + 0.865, pz + 0.1), [0.75, 0.5, 0.26], 0);
  }
  beaconWriter.add(boxRange(cabX0 + 0.5, cabY1 - 0.045, 3, cabX0 + 1.5, cabY1 - 0.03, 3.2), [0.75, 0.5, 0.26], 0);
  addFloodCluster(cabX1 + 0.15, cabY0 + 0.1, 3.37, 2, 'z');
  add(matGalv, boxRange(cabX0 - 0.9, cabY0 + 0.1, cabZ0, cabX0, cabY0 + 0.14, cabZ1));
  addRailing(
    batch,
    matYellow,
    [
      [cabX0, cabY0 + 0.14, cabZ0 + 0.03],
      [cabX0 - 0.87, cabY0 + 0.14, cabZ0 + 0.03],
      [cabX0 - 0.87, cabY0 + 0.14, cabZ1 - 0.03],
      [cabX0, cabY0 + 0.14, cabZ1 - 0.03],
    ],
    { post: 1, tint: TINT_YELLOW },
  );

  const label = ctx.mats.label('SALTLINE 04', { color: 'white', font: 'stencil', distress: 0.35 });
  const aspect = Math.max(1, label.aspect || 6);
  {
    const h = Math.min(1.15, 8.6 / aspect);
    for (const side of [-1, 1]) {
      add(label.material, planeAt(h * aspect, h, 36.9, 22, side * (BOOM_Z_HALF + 0.453), side > 0 ? 0 : Math.PI));
    }
  }
  {
    const h = Math.min(0.86, 9.4 / aspect);
    add(label.material, planeAt(h * aspect, h, RAIL_LAND_X - 0.453, 13, 0, -Math.PI / 2));
  }

  if (isRemapped) {
    batch.remap = null;
    batch.dz = 0;
    batch.minSize = 0;
    return null;
  }

  const root = batch.build({ cast: true, recv: true });
  root.name = 'crane';

  const spBatch = new MaterialBatcher();
  const addSp = (mat: THREE.Material, geo: THREE.BufferGeometry | null | undefined, tint?: RgbTriple) => spBatch.add(mat, geo, tint);
  const ropeLen = 8.3;
  for (const sx of [-0.9, 0.9]) {
    for (const sz of [-0.8, 0.8]) addSp(matDark, strutBetween([sx, 0, sz], [sx * 0.8, -ropeLen, sz * 0.7], 0.022, 5));
  }
  addSp(matYellow, boxRange(-0.95, -ropeLen - 0.55, -0.75, 0.95, -ropeLen, 0.75, 0.05), TINT_YELLOW);
  for (const sz of [-0.45, 0.45]) addSp(matDark, cylAt(0.3, 0.3, 0.12, 'z', 0, -ropeLen + 0.12, sz, 12));

  const spTop = -ropeLen - 0.55;
  const spBot = spTop - 0.34;
  for (const sx of [-0.6, 0.6]) addSp(matYellow, boxRange(sx - 0.16, spBot, -6.02, sx + 0.16, spTop, 6.02, 0.03), TINT_YELLOW);
  for (const sz of [-5.92, 5.92]) addSp(matYellow, boxRange(-1.22, spBot, sz - 0.14, 1.22, spTop, sz + 0.14, 0.03), TINT_YELLOW);
  addSp(matYellow, boxRange(-0.9, spBot - 0.02, -1.3, 0.9, spTop + 0.1, 1.3, 0.04), TINT_YELLOW);
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-6, 6]) {
      addSp(matDark, boxRange(sx - 0.1, spBot - 0.1, sz - 0.1, sx + 0.1, spBot + 0.05, sz + 0.1));
      addSp(matYellow, beamBetween([sx * 1.02, spBot, sz * 1.01], [sx * 1.22, spBot - 0.55, sz * 1.04], 0.28, 0.03), TINT_YELLOW);
    }
  }

  const cTop = spBot - 0.08;
  const cBot = cTop - 2.59;
  const contTint: RgbTriple = [0.9, 0.82, 0.8];
  addSp(matRed, boxRange(-1.2, cBot, -6.08, 1.2, cTop, 6.08, 0.03), contTint);
  for (const sx of [-1.22, 1.22]) {
    for (let cz = -5.7; cz <= 5.71; cz += 0.57) {
      addSp(matRed, boxRange(sx - 0.02, cBot + 0.16, cz - 0.1, sx + 0.02, cTop - 0.12, cz + 0.1), contTint);
    }
  }
  for (const cz of [-6.095, 6.095]) {
    for (const cx of [-1.22, 1.22]) addSp(matRed, boxRange(cx - 0.08, cBot, cz - 0.08, cx + 0.08, cTop, cz + 0.08), [0.7, 0.62, 0.6]);
  }
  for (const cx of [-0.8, -0.3, 0.3, 0.8]) addSp(matDark, strutBetween([cx, cBot + 0.08, 6.1], [cx, cTop - 0.08, 6.1], 0.02, 5));

  const spreader = spBatch.build({ cast: true, recv: true });
  spreader.position.set(TROLLEY_X, 20.7, 0);
  spreader.userData.noMerge = true;
  spreader.name = 'crane-spreader';
  root.add(spreader);

  return { root, spreader, colliders, tris: batch.tris + spBatch.tris };
}

/** Build simplified distant crane silhouette placed along adjacent container berths. */
export function buildDistantCraneSilhouette(
  batch: MaterialBatcher,
  mat: THREE.Material,
  x: number,
  z: number,
  opts: { s?: number; up?: boolean; tint?: RgbTriple } = {},
): RgbTriple {
  const s = opts.s ?? 1;
  const boomUp = !!opts.up;
  const tint: RgbTriple = opts.tint ?? [0.3, 0.36, 0.44];
  const geos: THREE.BufferGeometry[] = [];
  const pushBox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    geos.push(boxRange(x0, y0, z0, x1, y1, z1));

  for (const lx of [-5, 5]) {
    for (const lz of [-5.4, 5.4]) pushBox(lx - 0.6, 0, lz - 0.6, lx + 0.6, 24, lz + 0.6);
  }
  for (const lz of [-5.4, 5.4]) {
    pushBox(-5, 12.5, lz - 0.45, 5, 13.5, lz + 0.45);
    pushBox(-5, 23, lz - 0.4, 5, 23.8, lz + 0.4);
    geos.push(beamBetween([-5, 13.5, lz], [5, 23, lz], 0.4, 0.4));
  }
  for (const lx of [-5, 5]) {
    pushBox(lx - 0.45, 12.5, -5.4, lx + 0.45, 13.5, 5.4);
    pushBox(lx - 0.45, 22.8, -5.4, lx + 0.45, 23.8, 5.4);
    pushBox(lx - 0.45, 3.6, -5.4, lx + 0.45, 4.6, 5.4);
  }
  pushBox(-11.5, 21.2, -2.3, 6.3, 22.8, 2.3);
  pushBox(-10.9, 22.8, -2.9, -3.1, 26, 2.9);
  for (const side of [-1, 1]) {
    geos.push(beamBetween([5, 23.8, side * 5.4], [4.1, 30, side * 1.5], 0.6, 0.6));
    geos.push(beamBetween([-5, 23.8, side * 5.4], [4.1, 30, side * 1.5], 0.5, 0.5));
  }
  pushBox(3.6, 29.6, -2, 4.6, 30.4, 2);
  if (boomUp) {
    geos.push(beamBetween([6.6, 22, 0], [10.5, 52, 0], 4.6, 1.6));
    geos.push(beamBetween([4.1, 30, 0], [9.4, 44, 0], 0.3, 0.3));
  } else {
    pushBox(6.6, 21.2, -2.3, 38.5, 22.8, 2.3);
    geos.push(beamBetween([4.1, 30, 0], [20.5, 24.3, 0], 0.3, 0.3));
    geos.push(beamBetween([4.1, 30, 0], [34.5, 24.3, 0], 0.3, 0.3));
    pushBox(15, 18.3, 2.4, 19.5, 22.2, 4.4);
  }
  for (const g of geos) {
    g.scale(s, s, s);
    g.translate(x, 0, z);
    batch.add(mat, g, tint);
  }
  return boomUp ? [x + 10.5 * s, 52.6 * s, z] : [x + 4.1 * s, 31 * s, z];
}
