/**
 * Sculpted Nordic valley heightfield (high-density inner basin), translucent mirror crystal brook,
 * submerged riverbed pebbles & glowing water-weeds, stepping stones, and walkable physics grid
 * including the fallen hollow log bridge.
 * 北欧山谷地形、半透明深蓝溪流、水底鹅卵石与发光水草、踏脚石及可步行倒木桥物理网格。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../geo/fe-geo.js';
import type { FeMaterialSystem } from '../materials/fe-materials.js';
import { FE_PAL } from '../props/fe-props-lib.js';

export function brookCenterX(z: number): number {
  return Math.sin(z * 0.11 + 0.4) * 3.1 - 1.4;
}

export function brookHalfWidth(z: number): number {
  return 2.6 + 0.72 * Math.sin(z * 0.17);
}

function hash2(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const WATER_Y = 0.24;

export function feTerrainHeight(x: number, z: number): number {
  const n1 = (valueNoise(x * 0.085 + 11, z * 0.085 + 7) - 0.5) * 0.95;
  const n2 = (valueNoise(x * 0.24 + 3, z * 0.24 + 19) - 0.5) * 0.32;

  let h = 0.62 + n1 * 0.45 + n2 * 0.35;

  // South Arrival Ridge overlook
  const southMask = smoothstep(14, 27, z) * (1 - smoothstep(34, 46, z));
  h += southMask * (1.82 - Math.min(1, Math.abs(x) / 26) * 0.35);

  // North Sanctuary Terrace for the Giant Ori Spirit Tree around (0, -32)
  const dTree = Math.hypot(x * 0.88, z + 32);
  h += (1 - smoothstep(6, 20, dTree)) * 2.15;

  // West watchpost knoll for Silent Ones around (-14.5, -7.5)
  const dSilent = Math.hypot((x + 14.5) * 0.9, z + 7.5);
  h += (1 - smoothstep(4, 14, dSilent)) * 1.15;

  // Winding Crystal Brook channel carved down to y = 0.03 (so water depth ~0.21m reveals pebbles!)
  if (z > -22 && z < 19) {
    const bx = brookCenterX(z);
    const width = brookHalfWidth(z);
    const dBrook = Math.abs(x - bx);
    const endFade = smoothstep(-22, -16, z) * (1 - smoothstep(13, 19, z));
    const carve = (1 - smoothstep(width * 0.42, width * 1.32, dBrook)) * endFade;
    h = h * (1 - carve) + 0.03 * carve;
  }

  // Amphitheater valley walls & distant layered jagged mountain ridges
  const radial = Math.hypot(x * 1.05, (z + 6) * 0.76);
  const wallFactor = smoothstep(23, 52, radial);
  const farPeak = smoothstep(44, 108, radial);
  const ridgeNoise = Math.abs(valueNoise(x * 0.055 + 31, z * 0.055 + 17) - 0.5) * 2.0;
  const cragNoise = valueNoise(x * 0.14 + 5, z * 0.14 + 23);

  const moonNotch = 1 - 0.52 * (1 - smoothstep(8, 28, Math.abs(x))) * smoothstep(-36, -65, -z);
  h += wallFactor * (6.8 + ridgeNoise * 11.2) * moonNotch;
  h += farPeak * (14.5 + cragNoise * 21.0) * moonNotch;

  const dStart = Math.hypot(x, z - 25);
  const padFade = 1 - smoothstep(2.5, 6.5, dStart);
  h = h * (1 - padFade * 0.65) + 2.38 * (padFade * 0.65);

  return Math.max(0.02, h);
}

export interface FeTerrainResult {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  steppingStones: THREE.Vector3[];
  logBridgeStart: THREE.Vector3;
  logBridgeEnd: THREE.Vector3;
}

export function buildFeTerrain(ctx: GameContext, mats: FeMaterialSystem): FeTerrainResult {
  const group = new THREE.Group();
  group.name = 'fe-terrain';
  const rng = ctx.rng.fork();

  const terrainBuilder = new OrigamiMeshBuilder();
  // Ori x Fe 80/15/5 velvety midnight sapphire-indigo moss ground
  const colHollow: RgbTriple = hexRgb(0x07081e);
  const colSlope: RgbTriple = hexRgb(0x0f1238);
  const colCrest: RgbTriple = hexRgb(0x1a335e);
  const colBrookBed: RgbTriple = hexRgb(0x050e28);
  const colWetBank: RgbTriple = hexRgb(0x0a1c3a);
  const colCliff: RgbTriple = hexRgb(0x110e36);

  // Higher vertex resolution inside playable clearing for finer origami micro-relief
  const xs: number[] = [];
  const zs: number[] = [];
  for (let x = -112; x <= 112; x += Math.abs(x) < 28 ? 1.9 : Math.abs(x) < 48 ? 3.2 : 5.6) xs.push(x);
  for (let z = -140; z <= 84; z += z > -38 && z < 32 ? 1.9 : z > -60 && z < 48 ? 3.2 : 5.6) zs.push(z);

  const nx = xs.length;
  const nz = zs.length;
  const pts: THREE.Vector3[][] = [];
  const cols: RgbTriple[][] = [];

  for (let iz = 0; iz < nz; iz++) {
    const row: THREE.Vector3[] = [];
    const colRow: RgbTriple[] = [];
    for (let ix = 0; ix < nx; ix++) {
      const gx = xs[ix];
      const gz = zs[iz];
      const jx = ix > 0 && ix < nx - 1 ? (hash2(ix * 3, iz * 5) - 0.5) * 0.55 : 0;
      const jz = iz > 0 && iz < nz - 1 ? (hash2(ix * 7 + 1, iz * 11) - 0.5) * 0.55 : 0;
      const px = gx + jx;
      const pz = gz + jz;
      const py = feTerrainHeight(px, pz);
      row.push(new THREE.Vector3(px, py, pz));

      let c = lerpRgb(colHollow, colSlope, smoothstep(0.35, 2.5, py));
      if (py < WATER_Y + 0.18) {
        c = lerpRgb(colBrookBed, colWetBank, smoothstep(0.06, WATER_Y + 0.14, py));
      } else if (py > 2.1) {
        c = lerpRgb(c, colCrest, smoothstep(2.1, 5.2, py) * 0.72);
      }
      if (py > 6.5) c = lerpRgb(c, colCliff, smoothstep(6.5, 18.0, py) * 0.68);
      colRow.push(c);
    }
    pts.push(row);
    cols.push(colRow);
  }

  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const p00 = pts[iz][ix];
      const p10 = pts[iz][ix + 1];
      const p01 = pts[iz + 1][ix];
      const p11 = pts[iz + 1][ix + 1];
      const c00 = cols[iz][ix];
      const c10 = cols[iz][ix + 1];
      const c01 = cols[iz + 1][ix];
      const c11 = cols[iz + 1][ix + 1];

      if ((ix + iz) % 2 === 0) {
        terrainBuilder.addTri(p00, p01, p11, c00, c01, c11);
        terrainBuilder.addTri(p00, p11, p10, c00, c11, c10);
      } else {
        terrainBuilder.addTri(p00, p01, p10, c00, c01, c10);
        terrainBuilder.addTri(p10, p01, p11, c10, c01, c11);
      }
    }
  }

  const terrainMesh = new THREE.Mesh(terrainBuilder.buildGeometry(), mats.origamiMat);
  terrainMesh.name = 'fe-terrain-mesh';
  group.add(terrainMesh);

  // Submerged riverbed faceted pebbles & glowing cyan underwater grass (visible through translucent brook!)
  const bedSolidB = new OrigamiMeshBuilder();
  const bedGlowB = new OrigamiMeshBuilder();
  for (let i = 0; i < 65; i++) {
    const z = rng.range(-17, 15);
    const x = brookCenterX(z) + rng.range(-2.2, 2.2);
    const y = feTerrainHeight(x, z);
    if (y > WATER_Y - 0.03) continue;
    bedSolidB.addRockFacet({
      center: new THREE.Vector3(x, y + 0.03, z),
      rx: rng.range(0.18, 0.42),
      ry: rng.range(0.08, 0.16),
      rz: rng.range(0.16, 0.36),
      detail: 0,
      colBottom: hexRgb(0x091638),
      colTop: hexRgb(0x1f4b78),
      rng,
    });
    if (i % 3 === 0) {
      bedGlowB.addBlade(
        new THREE.Vector3(x, y, z),
        rng() * Math.PI * 2,
        0.32,
        0.09,
        0.16,
        FE_PAL.reedBase,
        FE_PAL.glowCyan,
        0.18,
      );
    }
  }
  group.add(
    new THREE.Mesh(bedSolidB.buildGeometry(), mats.origamiMat),
    new THREE.Mesh(bedGlowB.buildGeometry(), mats.glowMat),
  );

  // Translucent winding mirror brook ribbon (high subdivision for smooth ripple distortion)
  const waterBuilder = new OrigamiMeshBuilder();
  const wSegs = 72;
  const wCols = 14;
  const waterGrid: THREE.Vector3[][] = [];
  const foamGrid: RgbTriple[][] = [];
  for (let iz = 0; iz <= wSegs; iz++) {
    const z = -19 + (iz / wSegs) * 35;
    const cx = brookCenterX(z);
    const halfW = brookHalfWidth(z) * 1.15;
    const row: THREE.Vector3[] = [];
    const fRow: RgbTriple[] = [];
    for (let ix = 0; ix <= wCols; ix++) {
      const u = (ix / wCols) * 2 - 1;
      row.push(new THREE.Vector3(cx + u * halfW, WATER_Y, z));
      const shore = Math.pow(Math.abs(u), 2.1);
      fRow.push([shore, 0, 0]);
    }
    waterGrid.push(row);
    foamGrid.push(fRow);
  }
  for (let iz = 0; iz < wSegs; iz++) {
    for (let ix = 0; ix < wCols; ix++) {
      waterBuilder.addQuad(
        waterGrid[iz][ix],
        waterGrid[iz + 1][ix],
        waterGrid[iz + 1][ix + 1],
        waterGrid[iz][ix + 1],
        foamGrid[iz][ix],
        foamGrid[iz + 1][ix],
        foamGrid[iz + 1][ix + 1],
        foamGrid[iz][ix + 1],
      );
    }
  }
  const waterMesh = new THREE.Mesh(waterBuilder.buildGeometry(), mats.waterMat);
  waterMesh.name = 'fe-mirror-brook';
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // Flat faceted moss stepping stones crossing brook near z = 1.5 and z = -10.5
  const stoneBuilder = new OrigamiMeshBuilder();
  const steppingStones: THREE.Vector3[] = [];
  const stoneColBot = hexRgb(0x101436);
  const stoneColTop = hexRgb(0x284e7a);
  const addStoneCluster = (zCenter: number, count: number) => {
    const bx = brookCenterX(zCenter);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      const sx = bx + t * 4.2 + (i % 2 === 0 ? -0.18 : 0.22);
      const sz = zCenter + Math.sin(i * 1.9) * 0.42;
      const sy = WATER_Y - 0.04;
      stoneBuilder.addBoxPrism(new THREE.Vector3(sx, sy, sz), 1.0, 0.22, 0.85, stoneColBot, stoneColTop, 0, 0, i * 0.55);
      steppingStones.push(new THREE.Vector3(sx, sy + 0.22, sz));
    }
  };
  addStoneCluster(1.5, 5);
  addStoneCluster(-10.5, 4);
  const stonesMesh = new THREE.Mesh(stoneBuilder.buildGeometry(), mats.origamiMat);
  stonesMesh.name = 'fe-stepping-stones';
  stonesMesh.castShadow = true;
  group.add(stonesMesh);

  // Fallen hollow log bridge anchor endpoints spanning diagonally over the brook around z = 8.0
  const bX = brookCenterX(8.0);
  const logBridgeStart = new THREE.Vector3(bX - 3.6, feTerrainHeight(bX - 3.6, 9.2) + 0.1, 9.2);
  const logBridgeEnd = new THREE.Vector3(bX + 3.5, feTerrainHeight(bX + 3.5, 6.8) + 0.05, 6.8);

  // Walkable physics collision tiles inside playable valley [-25, 25] x [-36, 33]
  const physStep = 2.0;
  for (let x = -25; x <= 25; x += physStep) {
    for (let z = -36; z <= 33; z += physStep) {
      const h = feTerrainHeight(x, z);
      ctx.physics.addBox([x - physStep * 0.5, -1, z - physStep * 0.5], [x + physStep * 0.5, h, z + physStep * 0.5], {
        surface: h < WATER_Y + 0.06 ? 'water' : 'moss',
        tag: 'fe-ground',
      });
    }
  }
  for (const s of steppingStones) {
    ctx.physics.addBox([s.x - 0.52, 0, s.z - 0.46], [s.x + 0.52, s.y, s.z + 0.46], { surface: 'stone', tag: 'fe-stone' });
  }
  // Walkable stepped deck boxes along the fallen log bridge
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const p = logBridgeStart.clone().lerp(logBridgeEnd, t);
    const archY = Math.sin(t * Math.PI) * 0.32 + 0.48;
    ctx.physics.addBox([p.x - 0.65, 0, p.z - 0.65], [p.x + 0.65, p.y + archY, p.z + 0.65], {
      surface: 'wood',
      tag: 'fe-log-bridge',
    });
  }
  // Perimeter player-only walls
  ctx.physics.addBox([-27, 0, -38], [-25.5, 18, 35], { playerOnly: true, noNav: true, tag: 'fe-bound' });
  ctx.physics.addBox([25.5, 0, -38], [27, 18, 35], { playerOnly: true, noNav: true, tag: 'fe-bound' });
  ctx.physics.addBox([-27, 0, -38], [27, 18, -36.5], { playerOnly: true, noNav: true, tag: 'fe-bound' });
  ctx.physics.addBox([-27, 0, 33.5], [27, 18, 35], { playerOnly: true, noNav: true, tag: 'fe-bound' });

  return { group, waterMesh, steppingStones, logBridgeStart, logBridgeEnd };
}
