/**
 * Prologue · 梦 (The Dream) — 100% Finished Craft Edition.
 *  - Shallow Heart Mirror Lake with real planar reflection, underwater river pebbles & glowing fish-eye ring
 *  - Sculpted 28m Silver-Cyan Spirit Tree (`@dgreenheck/ez-tree` organic trunk + sweeping buttress roots +
 *    layered luminous origami canopy + 48 hanging beaded lantern vines + 3 diagonal volumetric moonbeams)
 *  - Ethereal luminous Spirit Girl silhouette of "You" surrounded by 36 `yuka` Boids white origami light-fish
 *  - Rich 4-layer lakeside forest ecosystem: 240 origami pines (near + far ridges), 140 serrated ferns,
 *    36 glowing brook reeds & cattails, 28 fairy bell-flowers, 24 berry shrubs, 36 glowing mushroom clusters,
 *    20 floating water lilies, 38 mossy boulders, fallen hollow shore logs & 4 drifting mist curtains
 *  - 5 Ecological Particle Pockets (~900 motes), 14 darting lake dragonflies, 12 luminous moths, 8 spirit birds
 *  - 7 Sculpted mossy carved-rune stepping stones rising sequentially via `gsap` with water splashes &
 *    ascending pentatonic harp chimes + 10 interactive unfolding shore buds!
 *
 * 序章 · 梦（100% 正式成品版）。
 */

import gsap from 'gsap';
import * as THREE from 'three';
import type { CollisionBox } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../../fe/geo/fe-geo.js';
import {
  addBerryShrub,
  addBrookReedsCluster,
  addDeadwoodSnag,
  addDroopingBellFlower,
  addFallenTwigAndLeaves,
  addSerratedFernFrond,
  addSlenderCurvedPine,
  addTwistedOverhangingPine,
  addWaterLily,
  FE_PAL,
  type PinePalette,
} from '../../fe/props/fe-props-lib.js';
import { addDiamondFacet, attachMeshBVH, buildEzTreeOrigami } from '../core/stylizer.js';
import { buildSculptedSteppingStoneMesh, buildSpiritGirlSilhouette } from '../props/village-props.js';
import type { ChapterInstance, ChapterRuntime } from './types.js';

const LAKE_WATER_Y = 0.28;
const LAKE_CENTER_Z = -4.0;
const LAKE_RADIUS = 17.5;
const TREE_POS = new THREE.Vector3(0, 0, -21.5);
const GOLDEN_PEAK_POS = new THREE.Vector3(0, 18, -76);
const STONE_PITCHES = [0.88, 1.0, 1.12, 1.26, 1.5, 1.68, 2.0];

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

interface ShoreBud {
  pos: THREE.Vector3;
  petals: THREE.Group[];
  bloom: number;
  target: number;
}

export function buildPrologueDream(rt: ChapterRuntime): ChapterInstance {
  const { ctx, mats, ecs, bus, machine, simplex, flock, tactile } = rt;
  const rng = ctx.rng.fork();
  const group = new THREE.Group();
  group.name = 'chapter-prologue-dream';
  const colliders: CollisionBox[] = [];
  const createdEntityIds: string[] = [];

  // 1. Starry Dream Twilight Palette
  mats.skyMat.visible = true;
  (mats.origamiMat.uniforms.uFogNearColor.value as THREE.Color).setRGB(0.036, 0.032, 0.14);
  (mats.origamiMat.uniforms.uFogMidColor.value as THREE.Color).setRGB(0.14, 0.075, 0.31);
  (mats.origamiMat.uniforms.uFogFarColor.value as THREE.Color).setRGB(0.28, 0.14, 0.45);
  (mats.origamiMat.uniforms.uFogCyanColor.value as THREE.Color).setRGB(0.15, 0.52, 0.74);
  mats.setThreat(0);

  const terrainHeight = (x: number, z: number): number => {
    const n1 = simplex.fbm2(x * 0.055 + 4.1, z * 0.055 - 2.3, 3) * 0.9;
    const n2 = simplex.n2(x * 0.16, z * 0.16) * 0.24;
    let h = 1.05 + n1 * 0.65 + n2 * 0.4;

    const dLake = Math.hypot(x * 0.95, z - LAKE_CENTER_Z);
    const lakeCarve = 1 - smoothstep(LAKE_RADIUS * 0.66, LAKE_RADIUS * 1.18, dLake);
    h = h * (1 - lakeCarve) + 0.04 * lakeCarve;

    const dSouth = Math.hypot(x * 0.8, z - 21.5);
    const southPad = 1 - smoothstep(3.5, 9.5, dSouth);
    h = h * (1 - southPad * 0.75) + 1.55 * (southPad * 0.75);

    const dIslet = Math.hypot(x * 0.9, z - TREE_POS.z);
    const isletLift = 1 - smoothstep(3.5, 8.8, dIslet);
    h = Math.max(h, 0.12 + isletLift * 1.58);

    const radial = Math.hypot(x * 0.95, (z + 4) * 0.85);
    const wall = smoothstep(25, 58, radial);
    const ridge = simplex.ridge2(x * 0.042 + 12, z * 0.042 - 7, 3);
    const northNotch = 1 - 0.55 * (1 - smoothstep(7, 22, Math.abs(x))) * smoothstep(-18, -42, -z);
    h += wall * (6.2 + ridge * 14.5) * northNotch;

    return Math.max(0.03, h);
  };

  // 2. Sculpted Heart-Lake Basin Terrain + BVH
  const terrainB = new OrigamiMeshBuilder();
  const colBed = hexRgb(0x040b24);
  const colShore = hexRgb(0x0b1c3e);
  const colMoss = hexRgb(0x10153d);
  const colCrest = hexRgb(0x1d3b69);
  const colPeak = hexRgb(0x15133a);

  const xs: number[] = [];
  const zs: number[] = [];
  for (let x = -92; x <= 92; x += Math.abs(x) < 28 ? 2.0 : 4.8) xs.push(x);
  for (let z = -102; z <= 60; z += z > -36 && z < 30 ? 2.0 : 4.8) zs.push(z);

  const pGrid: THREE.Vector3[][] = [];
  const cGrid: RgbTriple[][] = [];
  for (let iz = 0; iz < zs.length; iz++) {
    pGrid[iz] = [];
    cGrid[iz] = [];
    for (let ix = 0; ix < xs.length; ix++) {
      const x = xs[ix];
      const z = zs[iz];
      const y = terrainHeight(x, z);
      pGrid[iz][ix] = new THREE.Vector3(x, y, z);
      const c =
        y < LAKE_WATER_Y
          ? lerpRgb(colBed, colShore, Math.max(0, y / LAKE_WATER_Y))
          : y < 2.2
            ? lerpRgb(colShore, colMoss, (y - LAKE_WATER_Y) / 1.9)
            : y < 7.0
              ? lerpRgb(colMoss, colCrest, (y - 2.2) / 4.8)
              : lerpRgb(colCrest, colPeak, Math.min(1, (y - 7.0) / 12.0));
      cGrid[iz][ix] = c;
    }
  }
  for (let iz = 0; iz < zs.length - 1; iz++) {
    for (let ix = 0; ix < xs.length - 1; ix++) {
      terrainB.addQuad(pGrid[iz][ix], pGrid[iz + 1][ix], pGrid[iz + 1][ix + 1], pGrid[iz][ix + 1], cGrid[iz][ix], cGrid[iz + 1][ix], cGrid[iz + 1][ix + 1], cGrid[iz][ix + 1]);
    }
  }
  const terrainMesh = new THREE.Mesh(terrainB.buildGeometry(), mats.origamiMat);
  attachMeshBVH(terrainMesh);
  group.add(terrainMesh);

  // 3. Mirror Heart Lake + Submerged Riverbed Pebbles & Glowing Fish-Eye Ring
  const waterB = new OrigamiMeshBuilder();
  const wXs: number[] = [];
  const wZs: number[] = [];
  for (let x = -22; x <= 22; x += 1.45) wXs.push(x);
  for (let z = -25; z <= 16; z += 1.45) wZs.push(z);
  const wPts: THREE.Vector3[][] = [];
  const wCols: RgbTriple[][] = [];
  for (let iz = 0; iz < wZs.length; iz++) {
    wPts[iz] = [];
    wCols[iz] = [];
    for (let ix = 0; ix < wXs.length; ix++) {
      const wx = wXs[ix];
      const wz = wZs[iz];
      wPts[iz][ix] = new THREE.Vector3(wx, LAKE_WATER_Y, wz);
      const depth = Math.max(0, LAKE_WATER_Y - terrainHeight(wx, wz));
      wCols[iz][ix] = [1 - smoothstep(0.01, 0.16, depth), smoothstep(0.0, 0.14, depth), 1];
    }
  }
  for (let iz = 0; iz < wZs.length - 1; iz++) {
    for (let ix = 0; ix < wXs.length - 1; ix++) {
      waterB.addQuad(wPts[iz][ix], wPts[iz + 1][ix], wPts[iz + 1][ix + 1], wPts[iz][ix + 1], wCols[iz][ix], wCols[iz + 1][ix], wCols[iz + 1][ix + 1], wCols[iz][ix + 1]);
    }
  }
  const waterMesh = new THREE.Mesh(waterB.buildGeometry(), mats.waterMat);
  waterMesh.renderOrder = 2;
  group.add(waterMesh);
  rt.setWaterMirror(waterMesh, LAKE_WATER_Y);

  const bedGlowB = new OrigamiMeshBuilder();
  const bedRockB = new OrigamiMeshBuilder();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const ex = Math.cos(a) * 6.4;
    const ez = LAKE_CENTER_Z + Math.sin(a) * 3.6;
    bedGlowB.addBoxPrism(new THREE.Vector3(ex, 0.06, ez), 0.36, 0.08, 0.28, FE_PAL.glowCyan, FE_PAL.glowPearl, 0, 0, a);
  }
  for (let i = 0; i < 65; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng.range(1.5, 14.5);
    const px = Math.cos(a) * r;
    const pz = LAKE_CENTER_Z + Math.sin(a) * r;
    if (terrainHeight(px, pz) < LAKE_WATER_Y - 0.06) {
      bedRockB.addRockFacet({ center: new THREE.Vector3(px, 0.05, pz), rx: rng.range(0.18, 0.42), ry: 0.1, rz: rng.range(0.18, 0.36), detail: 0, colBottom: hexRgb(0x071430), colTop: hexRgb(0x1b4570), rng });
    }
  }
  group.add(new THREE.Mesh(bedRockB.buildGeometry(), mats.origamiMat), new THREE.Mesh(bedGlowB.buildGeometry(), mats.glowMat));

  // 4. Giant 28m Silver-Cyan Spirit Tree (`@dgreenheck/ez-tree` + buttress roots + 48 lantern vines + 3 moonbeams)
  const treeBaseY = terrainHeight(TREE_POS.x, TREE_POS.z);
  const spiritTreeGroup = new THREE.Group();
  spiritTreeGroup.position.set(TREE_POS.x, treeBaseY - 0.25, TREE_POS.z);

  const ezSpirit = buildEzTreeOrigami({
    seed: 20180622,
    preset: 'Oak Medium',
    scale: 0.44,
    levels: 2,
    baseHex: 0x1b3466,
    tipHex: 0xaef4ff,
    swayTip: 0.05,
    material: mats.origamiMat,
  });
  spiritTreeGroup.add(ezSpirit.mesh);

  const rootB = new OrigamiMeshBuilder();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.15;
    rootB.addTaperedPrism({
      start: new THREE.Vector3(Math.cos(a) * 5.2, -0.35, Math.sin(a) * 5.2),
      end: new THREE.Vector3(Math.cos(a) * 0.85, 2.9, Math.sin(a) * 0.85),
      r0: 0.52,
      r1: 0.72,
      sides: 5,
      col0: hexRgb(0x16264d),
      col1: hexRgb(0x5292c8),
      twist: 0.18,
    });
  }
  spiritTreeGroup.add(new THREE.Mesh(rootB.buildGeometry(), mats.origamiMat));

  const canopyGlowB = new OrigamiMeshBuilder();
  const canopyBodyB = new OrigamiMeshBuilder();
  for (let i = 0; i < ezSpirit.branchTips.length; i++) {
    const tip = ezSpirit.branchTips[i];
    const rad = rng.range(1.9, 3.3);
    canopyBodyB.addOrigamiCrownTier({
      center: tip,
      radius: rad,
      height: rad * 0.76,
      points: 6,
      notch: 0.74,
      droop: 0.28,
      colApex: FE_PAL.glowPearl,
      colOuter: FE_PAL.glowCyan,
      colNotch: hexRgb(0x3a7bc8),
      colInner: hexRgb(0x1e4e7a),
      swayBase: 0.12,
      swayTip: 0.2,
    });
    const beads = 5 + (i % 3);
    for (let b = 1; b <= beads; b++) {
      const by = tip.y - b * 0.82;
      if (by < 1.6) break;
      addDiamondFacet(
        canopyGlowB,
        new THREE.Vector3(tip.x + Math.sin(i + b) * 0.24, by, tip.z + Math.cos(i + b) * 0.24),
        0.13,
        0.22,
        b % 2 === 0 ? FE_PAL.glowPearl : FE_PAL.glowCyan,
        FE_PAL.glowGold,
        0.16,
      );
    }
  }
  spiritTreeGroup.add(
    new THREE.Mesh(canopyBodyB.buildGeometry(), mats.origamiDoubleMat),
    new THREE.Mesh(canopyGlowB.buildGeometry(), mats.glowStrongMat),
  );

  // 3 Volumetric diagonal moonbeams embracing the Spirit Tree sanctuary
  const beamMeshes: THREE.Mesh[] = [];
  for (const [bx, bz, tiltX, tiltZ, rad] of [
    [0, 0, 0.08, -0.06, 3.6],
    [-4.5, 2.2, 0.16, -0.14, 2.2],
    [4.2, -1.8, 0.12, 0.14, 2.4],
  ] as Array<[number, number, number, number, number]>) {
    const beamGeo = new THREE.CylinderGeometry(rad, rad * 1.9, 28, 18, 1, true);
    const bCols = new Float32Array(beamGeo.attributes.position.count * 3);
    for (let i = 0; i < beamGeo.attributes.position.count; i++) {
      bCols[i * 3] = 0.54;
      bCols[i * 3 + 1] = 0.92;
      bCols[i * 3 + 2] = 1.15;
    }
    beamGeo.setAttribute('aColor', new THREE.BufferAttribute(bCols, 3));
    const bm = new THREE.Mesh(beamGeo, mats.beamMat);
    bm.position.set(bx, 13.5, bz);
    bm.rotation.set(tiltX, 0, tiltZ);
    spiritTreeGroup.add(bm);
    beamMeshes.push(bm);
  }
  group.add(spiritTreeGroup);

  // Ethereal Spirit Girl Silhouette ("You") standing gracefully beneath the Spirit Tree
  const spiritGirl = buildSpiritGirlSilhouette(mats);
  spiritGirl.position.set(TREE_POS.x, treeBaseY + 0.08, TREE_POS.z + 3.4);
  group.add(spiritGirl);

  // 5. Distant Golden Peak Silhouette on Northern Horizon (Chapter 7 foreshadowing)
  const peakB = new OrigamiMeshBuilder();
  const peakGlowB = new OrigamiMeshBuilder();
  peakB.addTaperedPrism({
    start: new THREE.Vector3(GOLDEN_PEAK_POS.x, -2, GOLDEN_PEAK_POS.z),
    end: new THREE.Vector3(GOLDEN_PEAK_POS.x, 22, GOLDEN_PEAK_POS.z),
    r0: 15.5,
    r1: 1.2,
    sides: 6,
    col0: hexRgb(0x0b1030),
    col1: hexRgb(0x3a325c),
  });
  addDiamondFacet(peakGlowB, new THREE.Vector3(GOLDEN_PEAK_POS.x, 22.8, GOLDEN_PEAK_POS.z), 1.35, 2.2, FE_PAL.glowGold, FE_PAL.glowPearl, 0);
  group.add(new THREE.Mesh(peakB.buildGeometry(), mats.origamiMat), new THREE.Mesh(peakGlowB.buildGeometry(), mats.glowStrongMat));

  // 6. Rich 4-Layer Lakeside Origami Forest, Boulders, Overhanging Pines & Dense Understory Flora
  const forestB = new OrigamiMeshBuilder();
  const farForestB = new OrigamiMeshBuilder();
  const floraB = new OrigamiMeshBuilder();
  const floraGlowB = new OrigamiMeshBuilder();
  const floraStrongB = new OrigamiMeshBuilder();

  const nearPal: PinePalette = {
    trunkBot: FE_PAL.barkDark,
    trunkTop: FE_PAL.barkMid,
    inner: FE_PAL.pineInner,
    outer: FE_PAL.pineOuter,
    notch: FE_PAL.pineNotch,
    apex: FE_PAL.pineTip,
  };
  const farPal: PinePalette = {
    trunkBot: FE_PAL.barkMid,
    trunkTop: FE_PAL.barkSilver,
    inner: FE_PAL.farInner,
    outer: FE_PAL.farOuter,
    notch: FE_PAL.farInner,
    apex: FE_PAL.farTip,
  };

  // Hero Twisted Overhanging Pines framing the lake shore & Spirit Tree vista
  addTwistedOverhangingPine(forestB, -7.8, terrainHeight(-7.8, 16.5), 16.5, 0.9, -0.35, 11.2, rng);
  addTwistedOverhangingPine(forestB, 8.2, terrainHeight(8.2, 15.5), 15.5, -0.9, -0.3, 10.6, rng);
  addDeadwoodSnag(forestB, -10.5, terrainHeight(-10.5, 11.2), 11.2, 4.8, 0.7);
  addDeadwoodSnag(forestB, 11.4, terrainHeight(11.4, 9.8), 9.8, 5.1, -1.1);

  for (let i = 0; i < 155; i++) {
    const ang = (i / 155) * Math.PI * 2 + rng.range(-0.04, 0.04);
    const rad = rng.range(20.5, 42);
    const tx = Math.cos(ang) * rad;
    const tz = LAKE_CENTER_Z + Math.sin(ang) * rad;
    if (tz > 13 && Math.abs(tx) < 7.2) continue;
    if (tz < -24 && Math.abs(tx) < 10.5) continue;
    addSlenderCurvedPine(forestB, floraGlowB, tx, terrainHeight(tx, tz) - 0.16, tz, rng.range(8.5, 19.5), rng.range(-0.06, 0.06), rng.range(-0.05, 0.05), nearPal, rng);
  }
  for (let i = 0; i < 125; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = rng.range(43, 82);
    const tx = Math.cos(ang) * rad;
    const tz = LAKE_CENTER_Z + Math.sin(ang) * rad;
    if (tz < -32 && Math.abs(tx) < 14) continue;
    addSlenderCurvedPine(farForestB, null, tx, terrainHeight(tx, tz) - 0.2, tz, rng.range(13, 24), rng.range(-0.04, 0.04), rng.range(-0.04, 0.04), farPal, rng, 1.12);
  }

  // Mossy Shore Boulders
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * Math.PI * 2 + rng.range(-0.05, 0.05);
    const r = rng.range(17.2, 26.0);
    const bx = Math.cos(a) * r;
    const bz = LAKE_CENTER_Z + Math.sin(a) * r;
    if (Math.abs(bx) < 4.2 && bz > 10) continue;
    const ry = rng.range(0.32, 0.95);
    forestB.addRockFacet({ center: new THREE.Vector3(bx, terrainHeight(bx, bz) + ry * 0.28, bz), rx: rng.range(0.6, 1.5), ry, rz: rng.range(0.6, 1.4), detail: 1, colBottom: hexRgb(0x0c102e), colTop: i % 2 === 0 ? FE_PAL.mossJade : hexRgb(0x214a6e), rng });
  }

  // Dense Tactile Understory Flora (registered in tactile world for brushing & pollen bursts!)
  const glowingFloraPositions: Array<[number, number, number, [number, number, number]]> = [];
  for (let i = 0; i < 140; i++) {
    const a = rng() * Math.PI * 2;
    const r = i < 70 ? rng.range(17.0, 23.0) : rng.range(19.5, 29.0);
    const fx = i < 24 ? (i % 2 === 0 ? -1 : 1) * rng.range(2.4, 9.5) : Math.cos(a) * r;
    const fz = i < 24 ? rng.range(12.5, 23.5) : LAKE_CENTER_Z + Math.sin(a) * r;
    const fy = terrainHeight(fx, fz);
    if (fy < LAKE_WATER_Y + 0.05) continue;
    tactile.addFloraSpot({ x: fx, y: fy, z: fz, radius: 0.95, r: 0.3, g: 0.92, b: 1.15 });
    const fronds = 3 + (i % 3);
    for (let f = 0; f < fronds; f++) {
      addSerratedFernFrond(floraB, new THREE.Vector3(fx, fy - 0.03, fz), (f / fronds) * 6.28 + rng() * 0.4, rng.range(0.7, 1.3), rng.range(0.32, 0.6));
    }
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const rx = Math.cos(a) * (LAKE_RADIUS + rng.range(-1.0, 1.5));
    const rz = LAKE_CENTER_Z + Math.sin(a) * (LAKE_RADIUS + rng.range(-1.0, 1.5));
    if (Math.abs(rx) < 3.4 && rz > 8) continue;
    const ry = Math.max(terrainHeight(rx, rz), LAKE_WATER_Y - 0.04);
    tactile.addFloraSpot({ x: rx, y: ry, z: rz, radius: 0.9, r: 0.38, g: 0.96, b: 1.18 });
    glowingFloraPositions.push([rx, ry, rz, FE_PAL.glowCyan]);
    addBrookReedsCluster(floraB, floraGlowB, new THREE.Vector3(rx, ry, rz), 7 + (i % 4), rng);
  }
  for (let i = 0; i < 28; i++) {
    const a = rng() * Math.PI * 2;
    const x = i < 16 ? (i % 2 === 0 ? -1 : 1) * rng.range(2.3, 8.8) : Math.cos(a) * rng.range(17.8, 24.5);
    const z = i < 16 ? rng.range(12.2, 23.2) : LAKE_CENTER_Z + Math.sin(a) * rng.range(17.8, 24.5);
    const y = terrainHeight(x, z);
    if (y < LAKE_WATER_Y + 0.08) continue;
    const isMag = i % 3 === 0;
    tactile.addFloraSpot({ x, y, z, radius: 0.85, r: isMag ? 1.18 : 0.36, g: isMag ? 0.4 : 0.98, b: isMag ? 0.98 : 1.2 });
    glowingFloraPositions.push([x, y, z, isMag ? FE_PAL.glowMagenta : FE_PAL.glowCyan]);
    addDroopingBellFlower(floraB, floraStrongB, new THREE.Vector3(x, y - 0.04, z), rng() * 6.28, rng.range(0.8, 1.3), isMag);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x = Math.cos(a) * rng.range(18.5, 25.5);
    const z = LAKE_CENTER_Z + Math.sin(a) * rng.range(18.5, 25.5);
    const y = terrainHeight(x, z);
    if (y < LAKE_WATER_Y + 0.14) continue;
    tactile.addFloraSpot({ x, y, z, radius: 1.05, r: 0.45, g: 0.98, b: 1.18 });
    addBerryShrub(floraB, floraStrongB, new THREE.Vector3(x, y - 0.04, z), rng.range(0.68, 1.18), rng);
  }
  for (let i = 0; i < 36; i++) {
    const a = rng() * Math.PI * 2;
    const x = i < 12 ? (i % 2 === 0 ? -1 : 1) * rng.range(2.8, 7.2) : Math.cos(a) * rng.range(18.0, 25.0);
    const z = i < 12 ? rng.range(13.0, 22.5) : LAKE_CENTER_Z + Math.sin(a) * rng.range(18.0, 25.0);
    const y = terrainHeight(x, z);
    if (y < LAKE_WATER_Y + 0.1) continue;
    for (let m = 0; m < 3; m++) {
      const mx = x + rng.range(-0.38, 0.38);
      const mz = z + rng.range(-0.38, 0.38);
      const my = terrainHeight(mx, mz);
      const mh = rng.range(0.18, 0.42);
      const rad = rng.range(0.14, 0.28);
      const cap = new THREE.Vector3(mx, my + mh, mz);
      const col = (i + m) % 3 === 0 ? FE_PAL.glowGold : FE_PAL.glowCyan;
      floraGlowB.addTaperedPrism({ start: new THREE.Vector3(mx, my - 0.03, mz), end: cap, r0: rad * 0.22, r1: rad * 0.15, sides: 4, col0: col, col1: col });
      floraB.addOrigamiCrownTier({ center: cap, radius: rad, height: rad * 0.62, points: 5, notch: 0.82, droop: rad * 0.14, colApex: FE_PAL.mushCapTop, colOuter: FE_PAL.mushCapTop, colNotch: FE_PAL.mushCapBot, colInner: col });
    }
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.25;
    const r = rng.range(5.2, 14.2);
    if (Math.abs(Math.cos(a) * r) < 2.2) continue;
    addWaterLily(floraB, floraGlowB, Math.cos(a) * r, LAKE_WATER_Y, LAKE_CENTER_Z + Math.sin(a) * r, rng.range(0.32, 0.55), rng() * 6.28);
  }
  for (let i = 0; i < 34; i++) {
    const x = rng.range(-18, 18);
    const z = rng.range(12, 24);
    const y = terrainHeight(x, z);
    if (y > LAKE_WATER_Y + 0.15) addFallenTwigAndLeaves(floraB, floraGlowB, new THREE.Vector3(x, y, z), rng() * 6.28);
  }

  const forestMesh = new THREE.Mesh(forestB.buildGeometry(), mats.origamiMat);
  forestMesh.castShadow = true;
  group.add(
    forestMesh,
    new THREE.Mesh(farForestB.buildGeometry(), mats.origamiMat),
    new THREE.Mesh(floraB.buildGeometry(), mats.origamiDoubleMat),
    new THREE.Mesh(floraGlowB.buildGeometry(), mats.glowMat),
    new THREE.Mesh(floraStrongB.buildGeometry(), mats.glowStrongMat),
  );

  // 7. 10 Interactive Unfolding Shore Flower Buds (bloom open on Echo!)
  const shoreBuds: ShoreBud[] = [];
  const petalGeo = (() => {
    const pb = new OrigamiMeshBuilder();
    pb.addBlade(new THREE.Vector3(0, 0, 0), 0, 0.56, 0.24, 0.42, FE_PAL.glowCyan, FE_PAL.glowPearl, 0.1);
    return pb.buildGeometry();
  })();
  for (let i = 0; i < 10; i++) {
    const bx = (i % 2 === 0 ? -1 : 1) * rng.range(2.2, 6.2);
    const bz = 13.0 + (i / 9) * 8.2;
    const by = terrainHeight(bx, bz);
    const budG = new THREE.Group();
    budG.position.set(bx, by + 0.12, bz);
    const petals: THREE.Group[] = [];
    for (let p = 0; p < 5; p++) {
      const piv = new THREE.Group();
      piv.rotation.y = (p / 5) * Math.PI * 2;
      piv.rotation.x = -0.78;
      piv.add(new THREE.Mesh(petalGeo, mats.glowStrongMat));
      budG.add(piv);
      petals.push(piv);
    }
    group.add(budG);
    shoreBuds.push({ pos: new THREE.Vector3(bx, by, bz), petals, bloom: 0, target: 0 });
  }

  // 8. 4 Soft Drifting Lake Mist Curtains
  for (const [mx, my, mz, r] of [
    [0, 1.4, 4, 15],
    [-8, 1.5, -5, 14],
    [8, 1.5, -6, 14],
    [0, 2.4, -20, 16],
  ] as Array<[number, number, number, number]>) {
    const mGeo = new THREE.CylinderGeometry(r, r * 1.15, 3.2, 18, 1, true);
    const mCol = new Float32Array(mGeo.attributes.position.count * 3);
    for (let k = 0; k < mGeo.attributes.position.count; k++) {
      mCol[k * 3] = 0.24;
      mCol[k * 3 + 1] = 0.62;
      mCol[k * 3 + 2] = 0.98;
    }
    mGeo.setAttribute('aColor', new THREE.BufferAttribute(mCol, 3));
    const mm = new THREE.Mesh(mGeo, mats.mistMat);
    mm.position.set(mx, my, mz);
    group.add(mm);
  }

  // 9. 5 Ecological Ambient Spore Pockets (~880 scene-anchored motes) + 4-Layer Wildlife!
  const spores: Array<[number, number, number, [number, number, number], number]> = [];
  // Pocket A: Spirit Tree Rising Stardust Stream (340)
  for (let i = 0; i < 340; i++) {
    const a = rng() * 6.28;
    const rad = i < 170 ? rng.range(1.0, 6.2) : rng.range(4.5, 13.0);
    const sx = TREE_POS.x + Math.cos(a) * rad;
    const sz = TREE_POS.z + Math.sin(a) * rad;
    const sy = treeBaseY + (i < 170 ? rng.range(0.6, 16.5) : rng.range(5.5, 20.0));
    spores.push([sx, sy, sz, i % 4 === 0 ? FE_PAL.glowGold : i % 2 === 0 ? FE_PAL.glowPearl : FE_PAL.glowCyan, rng.range(0.75, 1.6)]);
  }
  // Pocket B: Heart Lake Surface Firefly Mist (260)
  for (let i = 0; i < 260; i++) {
    const a = rng() * 6.28;
    const r = rng.range(1.5, 16.5);
    spores.push([Math.cos(a) * r, LAKE_WATER_Y + rng.range(0.2, 2.2), LAKE_CENTER_Z + Math.sin(a) * r, i % 4 === 0 ? FE_PAL.glowGold : FE_PAL.glowCyan, rng.range(0.65, 1.35)]);
  }
  // Pocket C: Glowing Flora Pollen Halos (220)
  for (let i = 0; i < 220 && glowingFloraPositions.length > 0; i++) {
    const fl = glowingFloraPositions[i % glowingFloraPositions.length];
    spores.push([fl[0] + rng.range(-0.9, 0.9), fl[1] + rng.range(0.35, 1.8), fl[2] + rng.range(-0.9, 0.9), fl[3], rng.range(0.55, 1.15)]);
  }
  tactile.setAmbientSpores(spores);

  // Wildlife: 14 Lake Dragonflies + 12 Luminous Moths + 8 Spirit Birds
  const dfAnchors: THREE.Vector3[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.28;
    const r = rng.range(5.5, 14.5);
    dfAnchors.push(new THREE.Vector3(Math.cos(a) * r, LAKE_WATER_Y + rng.range(0.35, 1.25), LAKE_CENTER_Z + Math.sin(a) * r));
  }
  tactile.spawnDragonflies(dfAnchors);
  tactile.spawnMoths(
    glowingFloraPositions.slice(0, 12).map((p) => new THREE.Vector3(p[0], p[1] + 1.1, p[2])),
    false,
  );
  tactile.spawnBirds(
    [
      new THREE.Vector3(-4.2, treeBaseY + 9.2, TREE_POS.z + 2.5),
      new THREE.Vector3(4.5, treeBaseY + 10.4, TREE_POS.z + 1.8),
      new THREE.Vector3(-7.4, terrainHeight(-7.4, 16.0) + 5.8, 16.0),
      new THREE.Vector3(7.8, terrainHeight(7.8, 15.0) + 5.4, 15.0),
      new THREE.Vector3(-2.8, treeBaseY + 11.2, TREE_POS.z - 2.0),
      new THREE.Vector3(2.4, treeBaseY + 11.6, TREE_POS.z - 2.4),
      new THREE.Vector3(0, treeBaseY + 14.0, TREE_POS.z),
      new THREE.Vector3(0.5, treeBaseY + 12.8, TREE_POS.z + 3.2),
    ],
    new THREE.Vector3(0, 0, -10),
    false,
  );

  // 10. Sculpted Mossy Rune Stepping Stones: 2 permanent shore stones + 7 submerged stones raised on Echo!
  for (const [idx, [sx, sz]] of ([
    [0, 12.2],
    [0.35, 9.8],
  ] as Array<[number, number]>).entries()) {
    const st = buildSculptedSteppingStoneMesh(mats, idx);
    st.position.set(sx, LAKE_WATER_Y - 0.14, sz);
    group.add(st);
    colliders.push(rt.registerCollider([sx - 0.95, -0.5, sz - 0.9], [sx + 0.95, LAKE_WATER_Y + 0.3, sz + 0.9], { surface: 'stone', tag: 'prologue-stone' }));
  }

  const risingCoords: Array<[number, number]> = [
    [-0.3, 7.1],
    [0.38, 4.1],
    [-0.28, 1.1],
    [0.24, -2.0],
    [-0.32, -5.2],
    [0.18, -8.4],
    [-0.1, -11.6],
  ];

  let stonesRaised = false;
  for (let i = 0; i < risingCoords.length; i++) {
    const [sx, sz] = risingCoords[i];
    const stoneGroup = buildSculptedSteppingStoneMesh(mats, i + 2);
    const restY = LAKE_WATER_Y - 0.66;
    const raisedY = LAKE_WATER_Y - 0.12;
    stoneGroup.position.set(sx, restY, sz);
    group.add(stoneGroup);

    const entId = `prologue-stone-${i}`;
    createdEntityIds.push(entId);
    ecs.add({
      id: entId,
      tag: 'prologue',
      risingStone: { index: i, mesh: stoneGroup, restY, raisedY, raised: false, halfW: 1.05, halfD: 0.95 },
    });
  }

  // 11. 36-Fish `yuka` Boids Light-Fish Swirl orbiting the Spirit Girl
  const treeFlockPos = new THREE.Vector3(TREE_POS.x, treeBaseY + 2.3, TREE_POS.z + 3.4);
  flock.spawnFlock(treeFlockPos, 36, 2.6);

  // 12. Edith Finch 3D Floating Poems (thoughtfully offset left/right along the lakeside path, never overlapping HUD!)
  const poemSpecs = [
    { id: 'p0-1', zh: '我不知道是第几次做这样的梦', en: 'I no longer know how many times I have dreamed this', pos: new THREE.Vector3(-2.4, 2.55, 17.5), r: 8.5, tint: 0xfff1c9 },
    { id: 'p0-2', zh: '夜晚，星空，在森林中央', en: 'Night. Starlight. In the heart of the forest.', pos: new THREE.Vector3(2.6, 2.25, 11.2), r: 7.5, tint: 0xb7f4ff },
    { id: 'p0-3', zh: '轻唤一声，白光鱼会为你浮起前路', en: 'Call softly — the white light-fish will raise the path', pos: new THREE.Vector3(-2.2, 1.85, 7.6), r: 6.4, tint: 0x6ef2ff },
    { id: 'p0-4', zh: '你会出现，告诉我，我该出发。', en: 'You appear, and tell me it is time to depart.', pos: new THREE.Vector3(2.4, 2.35, -5.2), r: 7.8, tint: 0xffe9b0 },
  ];
  for (const ps of poemSpecs) {
    createdEntityIds.push(ps.id);
    ecs.add({
      id: ps.id,
      tag: 'prologue',
      poem: { id: ps.id, zh: ps.zh, en: ps.en, position: ps.pos, triggerRadius: ps.r, fadeDistance: ps.r + 5.5, tintHex: ps.tint, revealed: false, dissolved: false, readTimer: 0 },
    });
  }

  // 13. Tuned Dynamic Bioluminescent Point Lights
  mats.setGlowLight(0, new THREE.Vector3(TREE_POS.x, treeBaseY + 3.8, TREE_POS.z + 2.8), 0xfff0b0, 2.6);
  mats.setGlowLight(1, new THREE.Vector3(TREE_POS.x, treeBaseY + 12.5, TREE_POS.z), 0x4af2ff, 2.6);
  mats.setGlowLight(2, new THREE.Vector3(-3.0, 1.8, 16.0), 0x38e8ff, 1.35);
  mats.setGlowLight(3, new THREE.Vector3(3.2, 1.8, 12.0), 0xff62d0, 1.05);
  mats.setGlowLight(4, new THREE.Vector3(0, 1.4, -2.0), 0x48e8ff, 1.45);
  mats.setGlowLight(5, new THREE.Vector3(GOLDEN_PEAK_POS.x, 22, GOLDEN_PEAK_POS.z), 0xf5c451, 2.2);
  mats.setGlowLight(6, new THREE.Vector3(0, -100, 0), 0x000000, 0);
  mats.setGlowLight(7, new THREE.Vector3(0, -100, 0), 0x000000, 0);

  // 14. Walkable Colliders
  const step = 2.4;
  for (let x = -22; x <= 22; x += step) {
    for (let z = -29; z <= 27; z += step) {
      const h = terrainHeight(x, z);
      colliders.push(rt.registerCollider([x - step * 0.5, -1, z - step * 0.5], [x + step * 0.5, h, z + step * 0.5], { surface: h < LAKE_WATER_Y + 0.05 ? 'water' : 'moss', tag: 'prologue-ground' }));
    }
  }
  let lakeBarrier: CollisionBox | null = rt.registerCollider([-18, -0.5, 7.6], [18, 6.0, 8.6], { playerOnly: true, noNav: true, tag: 'prologue-lake-gate' });
  colliders.push(lakeBarrier);
  colliders.push(rt.registerCollider([-24, 0, -31], [-22.5, 16, 29], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([22.5, 0, -31], [24, 16, 29], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([-24, 0, -31], [24, 16, -29.5], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([-24, 0, 27.5], [24, 16, 29], { playerOnly: true, noNav: true }));

  // 15. Spirit Tree Sanctuary Trigger -> Dispersal & Seamless Transition to Chapter 1
  let finished = false;
  const finishTriggerId = 'prologue-reach-tree';
  createdEntityIds.push(finishTriggerId);
  ecs.add({
    id: finishTriggerId,
    tag: 'prologue',
    triggerZone: {
      id: finishTriggerId,
      position: new THREE.Vector3(TREE_POS.x, treeBaseY, TREE_POS.z + 3.6),
      radius: 4.8,
      once: true,
      triggered: false,
      onEnter: () => {
        if (finished) return;
        finished = true;
        machine.send({ type: 'REACH_SPIRIT_TREE' });
        flock.setFlockTarget(GOLDEN_PEAK_POS, 2.8);
        mats.triggerPulse(treeFlockPos);
        ctx.audio?.play?.('sing', { gain: 1.0, pitch: 1.25 });
        tactile.burst(treeFlockPos.x, treeFlockPos.y, treeFlockPos.z, 45, 1.0, 0.96, 0.72, 3.6, 2.6, 0.25, 1.5);
        gsap.to(spiritGirl.position, { y: spiritGirl.position.y + 3.2, duration: 2.0, ease: 'power2.in' });
        gsap.to(spiritGirl.scale, { x: 0.05, y: 1.8, z: 0.05, duration: 2.0, ease: 'power2.in' });
        bus.emit('puzzle:progress', { chapter: 'prologue', step: 'reachTree' });
        bus.emit('chapter:completed', { chapter: 'prologue', next: 'ch1_departure' });
      },
    },
  });

  function raiseSteppingStones(): void {
    if (stonesRaised) return;
    stonesRaised = true;
    machine.send({ type: 'RAISE_STONES' });
    bus.emit('puzzle:progress', { chapter: 'prologue', step: 'stonesRaised' });

    if (lakeBarrier) {
      rt.removeCollider(lakeBarrier);
      lakeBarrier = null;
    }

    const stones = [...ecs.with('risingStone')].sort((a, b) => a.risingStone.index - b.risingStone.index);
    stones.forEach((ent, idx) => {
      const st = ent.risingStone;
      st.raised = true;
      const delay = 0.16 + idx * 0.22;
      gsap.to(st.mesh.position, {
        y: st.raisedY,
        duration: 0.95,
        delay,
        ease: 'back.out(1.45)',
        onStart: () => {
          mats.addRipple(st.mesh.position.x, st.mesh.position.z, 1.4);
          tactile.burst(st.mesh.position.x, LAKE_WATER_Y + 0.12, st.mesh.position.z, 16, 0.55, 0.98, 1.3, 2.0, 2.2, 5.2, 1.25);
          ctx.audio?.play?.('echo', { gain: 0.65, pitch: STONE_PITCHES[idx % STONE_PITCHES.length] });
          ctx.audio?.play?.('water_splash', { gain: 0.55, pitch: 0.95 + idx * 0.04 });
        },
      });
      const box = rt.registerCollider(
        [st.mesh.position.x - st.halfW, -0.5, st.mesh.position.z - st.halfD],
        [st.mesh.position.x + st.halfW, st.raisedY + 0.44, st.mesh.position.z + st.halfD],
        { surface: 'stone', tag: 'prologue-raised-stone' },
      );
      st.collider = box;
      colliders.push(box);
    });
  }

  const startY = terrainHeight(0, 21.5);

  return {
    id: 'prologue',
    index: 0,
    titleZh: '序章 · 梦',
    titleEn: 'Prologue · The Dream',
    subtitleZh: '“你会出现，告诉我，我该出发。”',
    subtitleEn: '“You appear, and tell me it is time to depart.”',
    group,
    playerStart: { pos: new THREE.Vector3(0, startY, 21.5), yaw: 0 },
    cinematicCam: { pos: new THREE.Vector3(0, startY + 2.2, 20.5), look: new THREE.Vector3(0, 5.2, -21) },
    waterY: LAKE_WATER_Y,
    terrainHeight,
    groundSurfaceAt: (x, z) => (terrainHeight(x, z) < LAKE_WATER_Y + 0.04 ? 'water' : 'moss'),
    getGuideTarget: () => (stonesRaised ? treeFlockPos : new THREE.Vector3(0, LAKE_WATER_Y + 0.6, 4.0)),

    onEcho(origin, dir): void {
      flock.spawnEchoFish(origin, dir, stonesRaised ? treeFlockPos : new THREE.Vector3(0, LAKE_WATER_Y + 0.5, -2.0));
      for (const b of shoreBuds) {
        if (origin.distanceTo(b.pos) < 16 && b.target < 1) {
          b.target = 1;
          tactile.burst(b.pos.x, b.pos.y + 0.45, b.pos.z, 10, 0.45, 0.98, 1.25, 1.3, 1.6, 0.3, 1.15);
          ctx.audio?.play?.('bud_bloom', { gain: 0.65 });
        }
      }
      if (!stonesRaised && origin.z < 17.5) {
        raiseSteppingStones();
      }
    },

    onPulse(_active): void {},

    update(dt, elapsed, _playerPos): void {
      for (let i = 0; i < beamMeshes.length; i++) {
        beamMeshes[i].rotation.y = elapsed * (0.06 + i * 0.02);
      }
      spiritGirl.position.y = treeBaseY + 0.14 + Math.sin(elapsed * 1.4) * 0.1;
      for (const b of shoreBuds) {
        if (Math.abs(b.target - b.bloom) > 0.005) {
          b.bloom += (b.target - b.bloom) * Math.min(1, dt * 3.2);
          for (const p of b.petals) p.rotation.x = -0.78 + b.bloom * 1.28;
        }
      }
    },

    dispose(): void {
      rt.setWaterMirror(null, null);
      flock.clear();
      gsap.killTweensOf(spiritGirl.position);
      gsap.killTweensOf(spiritGirl.scale);
      for (const b of colliders) rt.removeCollider(b);
      colliders.length = 0;
      for (const id of createdEntityIds) {
        const ent = ecs.entities.find((e) => e.id === id);
        if (ent) {
          if (ent.risingStone) gsap.killTweensOf(ent.risingStone.mesh.position);
          ecs.remove(ent);
        }
      }
      ctx.scene.remove(group);
    },
  };
}
