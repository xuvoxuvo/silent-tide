/**
 * Prologue · 梦 (The Dream) — Opening Chapter of 《The Fish · 黄金之钟》.
 *  - Shallow Heart Mirror Lake with real planar reflection & subtle underwater fish-eye pebble motif
 *  - 28m Silver-Cyan Spirit Tree generated via `@dgreenheck/ez-tree` organic branching + Ori×Fe shader override
 *  - Silhouette of "You" beneath the tree formed by 32 swirling white origami light-fish (`yuka` Boids)
 *  - Edith Finch 3D floating poetry anchored along the shore and lake path
 *  - Teaching puzzle (`轻唤 · 唤鱼`): Echo sends a white light-fish across the mirror lake, raising 6 glowing
 *    submerged stepping stones via `gsap` to reach the Spirit Tree -> white-fade transition into Chapter 1!
 *
 * 序章 · 梦：星夜心海浅湖、ez-tree 银白巨树、yuka 白光鱼灵体、3D 浮空诗句与轻唤升石解谜。
 */

import gsap from 'gsap';
import * as THREE from 'three';
import type { CollisionBox } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../../fe/geo/fe-geo.js';
import {
  addBrookReedsCluster,
  addDroopingBellFlower,
  addSerratedFernFrond,
  addSlenderCurvedPine,
  addWaterLily,
  FE_PAL,
  type PinePalette,
} from '../../fe/props/fe-props-lib.js';
import { addDiamondFacet, attachMeshBVH, buildEzTreeOrigami } from '../core/stylizer.js';
import type { ChapterInstance, ChapterRuntime } from './types.js';

const LAKE_WATER_Y = 0.28;
const LAKE_CENTER_Z = -4.0;
const LAKE_RADIUS = 17.5;
const TREE_POS = new THREE.Vector3(0, 0, -21.5);
const GOLDEN_PEAK_POS = new THREE.Vector3(0, 18, -76);

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function buildPrologueDream(rt: ChapterRuntime): ChapterInstance {
  const { ctx, mats, ecs, bus, machine, simplex, flock } = rt;
  const rng = ctx.rng.fork();
  const group = new THREE.Group();
  group.name = 'chapter-prologue-dream';
  const colliders: CollisionBox[] = [];
  const createdEntityIds: string[] = [];

  // 1. Calibrate Twilight Starry Dream Palette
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

    // Shallow circular Heart Lake basin around (0, -4)
    const dLake = Math.hypot(x * 0.95, z - LAKE_CENTER_Z);
    const lakeCarve = 1 - smoothstep(LAKE_RADIUS * 0.66, LAKE_RADIUS * 1.18, dLake);
    h = h * (1 - lakeCarve) + 0.04 * lakeCarve;

    // South arrival shore pad around (0, 21)
    const dSouth = Math.hypot(x * 0.8, z - 21.5);
    const southPad = 1 - smoothstep(3.5, 9.5, dSouth);
    h = h * (1 - southPad * 0.75) + 1.55 * (southPad * 0.75);

    // North silver sanctuary islet around TREE_POS (0, -21.5)
    const dIslet = Math.hypot(x * 0.9, z - TREE_POS.z);
    const isletLift = 1 - smoothstep(3.2, 8.2, dIslet);
    h = Math.max(h, 0.12 + isletLift * 1.55);

    // Outer amphitheater mountain silhouette
    const radial = Math.hypot(x * 0.95, (z + 4) * 0.85);
    const wall = smoothstep(25, 58, radial);
    const ridge = simplex.ridge2(x * 0.042 + 12, z * 0.042 - 7, 3);
    // Leave clear sightline north toward the Golden Peak
    const northNotch = 1 - 0.55 * (1 - smoothstep(7, 22, Math.abs(x))) * smoothstep(-18, -42, -z);
    h += wall * (6.2 + ridge * 14.5) * northNotch;

    return Math.max(0.03, h);
  };

  // 2. Build Heart-Lake Basin & Forest Amphitheater Terrain
  const terrainB = new OrigamiMeshBuilder();
  const colBed = hexRgb(0x040b24);
  const colShore = hexRgb(0x0b1c3e);
  const colMoss = hexRgb(0x10153d);
  const colCrest = hexRgb(0x1d3b69);
  const colPeak = hexRgb(0x15133a);

  const xs: number[] = [];
  const zs: number[] = [];
  for (let x = -86; x <= 86; x += Math.abs(x) < 28 ? 2.2 : 5.2) xs.push(x);
  for (let z = -96; z <= 56; z += z > -36 && z < 30 ? 2.2 : 5.2) zs.push(z);

  const hGrid: number[][] = [];
  const pGrid: THREE.Vector3[][] = [];
  const cGrid: RgbTriple[][] = [];
  for (let iz = 0; iz < zs.length; iz++) {
    hGrid[iz] = [];
    pGrid[iz] = [];
    cGrid[iz] = [];
    for (let ix = 0; ix < xs.length; ix++) {
      const x = xs[ix];
      const z = zs[iz];
      const y = terrainHeight(x, z);
      hGrid[iz][ix] = y;
      pGrid[iz][ix] = new THREE.Vector3(x, y, z);
      let c: RgbTriple;
      if (y < LAKE_WATER_Y) {
        c = lerpRgb(colBed, colShore, Math.max(0, y / LAKE_WATER_Y));
      } else if (y < 2.2) {
        c = lerpRgb(colShore, colMoss, (y - LAKE_WATER_Y) / 1.9);
      } else if (y < 7.0) {
        c = lerpRgb(colMoss, colCrest, (y - 2.2) / 4.8);
      } else {
        c = lerpRgb(colCrest, colPeak, Math.min(1, (y - 7.0) / 12.0));
      }
      cGrid[iz][ix] = c;
    }
  }
  for (let iz = 0; iz < zs.length - 1; iz++) {
    for (let ix = 0; ix < xs.length - 1; ix++) {
      terrainB.addQuad(
        pGrid[iz][ix],
        pGrid[iz + 1][ix],
        pGrid[iz + 1][ix + 1],
        pGrid[iz][ix + 1],
        cGrid[iz][ix],
        cGrid[iz + 1][ix],
        cGrid[iz + 1][ix + 1],
        cGrid[iz][ix + 1],
      );
    }
  }
  const terrainMesh = new THREE.Mesh(terrainB.buildGeometry(), mats.origamiMat);
  terrainMesh.name = 'prologue-terrain';
  attachMeshBVH(terrainMesh);
  group.add(terrainMesh);

  // 3. Mirror Heart Lake Water Surface (with real planar reflection Pre-Pass)
  const waterB = new OrigamiMeshBuilder();
  const wXs: number[] = [];
  const wZs: number[] = [];
  for (let x = -22; x <= 22; x += 1.6) wXs.push(x);
  for (let z = -25; z <= 16; z += 1.6) wZs.push(z);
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
      const foam = 1 - smoothstep(0.01, 0.16, depth);
      const edgeDamp = smoothstep(0.0, 0.14, depth);
      wCols[iz][ix] = [foam, edgeDamp, 1];
    }
  }
  for (let iz = 0; iz < wZs.length - 1; iz++) {
    for (let ix = 0; ix < wXs.length - 1; ix++) {
      waterB.addQuad(
        wPts[iz][ix],
        wPts[iz + 1][ix],
        wPts[iz + 1][ix + 1],
        wPts[iz][ix + 1],
        wCols[iz][ix],
        wCols[iz + 1][ix],
        wCols[iz + 1][ix + 1],
        wCols[iz][ix + 1],
      );
    }
  }
  const waterMesh = new THREE.Mesh(waterB.buildGeometry(), mats.waterMat);
  waterMesh.name = 'prologue-heart-lake';
  waterMesh.renderOrder = 2;
  group.add(waterMesh);
  rt.setWaterMirror(waterMesh, LAKE_WATER_Y);

  // Subtle submerged luminous fish-eye pebble ring on the shallow lake bed
  const eyeRingB = new OrigamiMeshBuilder();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const ex = Math.cos(a) * 6.2;
    const ez = LAKE_CENTER_Z + Math.sin(a) * 3.4;
    eyeRingB.addBoxPrism(new THREE.Vector3(ex, 0.06, ez), 0.36, 0.08, 0.3, FE_PAL.glowCyan, FE_PAL.glowPearl, 0, 0, a);
  }
  group.add(new THREE.Mesh(eyeRingB.buildGeometry(), mats.glowMat));

  // 4. Giant Silver-Cyan Spirit Tree built with `@dgreenheck/ez-tree` + Origami Luminous Canopy
  const treeBaseY = terrainHeight(TREE_POS.x, TREE_POS.z);
  const spiritTreeGroup = new THREE.Group();
  spiritTreeGroup.position.set(TREE_POS.x, treeBaseY - 0.25, TREE_POS.z);

  const ezSpirit = buildEzTreeOrigami({
    seed: 20180622,
    preset: 'Oak Medium',
    scale: 0.42,
    levels: 2,
    baseHex: 0x1b3466,
    tipHex: 0xaef4ff,
    swayTip: 0.05,
    material: mats.origamiMat,
  });
  spiritTreeGroup.add(ezSpirit.mesh);

  // Stylized origami glowing foliage crowns & hanging silver-cyan lantern vines on ez-tree branch tips
  const canopyGlowB = new OrigamiMeshBuilder();
  const canopyBodyB = new OrigamiMeshBuilder();
  for (let i = 0; i < ezSpirit.branchTips.length; i++) {
    const tip = ezSpirit.branchTips[i];
    const rad = rng.range(1.6, 2.9);
    canopyBodyB.addOrigamiCrownTier({
      center: tip,
      radius: rad,
      height: rad * 0.72,
      points: 6,
      notch: 0.76,
      droop: 0.25,
      colApex: FE_PAL.glowPearl,
      colOuter: FE_PAL.glowCyan,
      colNotch: hexRgb(0x3a7bc8),
      colInner: FE_PAL.glowPearl,
      swayBase: 0.14,
      swayTip: 0.18,
    });
    // Hanging glowing vine beads
    const beads = 4 + (i % 3);
    for (let b = 1; b <= beads; b++) {
      const by = tip.y - b * 0.85;
      if (by < 1.8) break;
      addDiamondFacet(
        canopyGlowB,
        new THREE.Vector3(tip.x + Math.sin(i + b) * 0.22, by, tip.z + Math.cos(i + b) * 0.22),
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

  // Soft volumetric moonbeam column descending onto the Spirit Tree islet
  const beamGeo = new THREE.CylinderGeometry(3.2, 6.4, 28, 20, 1, true);
  const bCols = new Float32Array(beamGeo.attributes.position.count * 3);
  for (let i = 0; i < beamGeo.attributes.position.count; i++) {
    bCols[i * 3] = 0.55;
    bCols[i * 3 + 1] = 0.92;
    bCols[i * 3 + 2] = 1.15;
  }
  beamGeo.setAttribute('aColor', new THREE.BufferAttribute(bCols, 3));
  const beamMesh = new THREE.Mesh(beamGeo, mats.beamMat);
  beamMesh.position.set(0, 13.5, 0);
  spiritTreeGroup.add(beamMesh);
  group.add(spiritTreeGroup);

  // 5. Distant Northern Golden Bell Peak Silhouette (foreshadowing Chapter 7!)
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
  group.add(
    new THREE.Mesh(peakB.buildGeometry(), mats.origamiMat),
    new THREE.Mesh(peakGlowB.buildGeometry(), mats.glowStrongMat),
  );

  // 6. Surrounding Lakeside Origami Pine Ring & Glowing Flora
  const forestB = new OrigamiMeshBuilder();
  const floraB = new OrigamiMeshBuilder();
  const floraGlowB = new OrigamiMeshBuilder();
  const pinePal: PinePalette = {
    trunkBot: FE_PAL.barkDark,
    trunkTop: FE_PAL.barkMid,
    inner: FE_PAL.pineInner,
    outer: FE_PAL.pineOuter,
    notch: FE_PAL.pineNotch,
    apex: FE_PAL.pineTip,
  };

  for (let i = 0; i < 130; i++) {
    const ang = (i / 130) * Math.PI * 2 + rng.range(-0.04, 0.04);
    const rad = rng.range(21.5, 48);
    const tx = Math.cos(ang) * rad;
    const tz = LAKE_CENTER_Z + Math.sin(ang) * rad;
    // Keep southern arrival corridor & northern golden-peak sightline clear
    if (tz > 14 && Math.abs(tx) < 7.5) continue;
    if (tz < -24 && Math.abs(tx) < 10.5) continue;
    const ty = terrainHeight(tx, tz) - 0.16;
    addSlenderCurvedPine(forestB, floraGlowB, tx, ty, tz, rng.range(9, 19), rng.range(-0.06, 0.06), rng.range(-0.05, 0.05), pinePal, rng);
  }
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2;
    const rx = Math.cos(ang) * (LAKE_RADIUS + rng.range(-1.2, 1.8));
    const rz = LAKE_CENTER_Z + Math.sin(ang) * (LAKE_RADIUS + rng.range(-1.2, 1.8));
    if (Math.abs(rx) < 3.4 && rz > 8) continue;
    addBrookReedsCluster(floraB, floraGlowB, new THREE.Vector3(rx, Math.max(terrainHeight(rx, rz), LAKE_WATER_Y - 0.04), rz), 6, rng);
  }
  for (let i = 0; i < 16; i++) {
    const x = (i % 2 === 0 ? -1 : 1) * rng.range(2.6, 8.5);
    const z = rng.range(12, 23);
    addDroopingBellFlower(floraB, floraGlowB, new THREE.Vector3(x, terrainHeight(x, z) - 0.04, z), rng() * 6.28, rng.range(0.8, 1.25), i % 3 === 0);
  }
  for (let i = 0; i < 42; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = rng.range(18.5, 28);
    const fx = Math.cos(ang) * rad;
    const fz = LAKE_CENTER_Z + Math.sin(ang) * rad;
    const fy = terrainHeight(fx, fz);
    if (fy < LAKE_WATER_Y + 0.1) continue;
    addSerratedFernFrond(floraB, new THREE.Vector3(fx, fy - 0.03, fz), rng() * 6.28, rng.range(0.75, 1.3), rng.range(0.35, 0.6));
  }
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.2;
    const r = rng.range(5.5, 13.5);
    addWaterLily(floraB, floraGlowB, Math.cos(ang) * r, LAKE_WATER_Y, LAKE_CENTER_Z + Math.sin(ang) * r, rng.range(0.32, 0.52), rng() * 6.28);
  }

  const forestMesh = new THREE.Mesh(forestB.buildGeometry(), mats.origamiMat);
  forestMesh.castShadow = true;
  group.add(
    forestMesh,
    new THREE.Mesh(floraB.buildGeometry(), mats.origamiDoubleMat),
    new THREE.Mesh(floraGlowB.buildGeometry(), mats.glowStrongMat),
  );

  // 7. Stepping Stones: 2 permanent shore stones + 6 submerged stones raised on Echo!
  const shoreStonesB = new OrigamiMeshBuilder();
  const shoreCoords: Array<[number, number]> = [
    [0, 12.2],
    [0.3, 9.8],
  ];
  for (const [sx, sz] of shoreCoords) {
    shoreStonesB.addBoxPrism(new THREE.Vector3(sx, LAKE_WATER_Y - 0.14, sz), 1.7, 0.34, 1.45, hexRgb(0x14224a), hexRgb(0x3a70a8), 0, 0, sx * 0.4);
    colliders.push(rt.registerCollider([sx - 0.9, -0.5, sz - 0.8], [sx + 0.9, LAKE_WATER_Y + 0.22, sz + 0.8], { surface: 'stone', tag: 'prologue-stone' }));
  }
  group.add(new THREE.Mesh(shoreStonesB.buildGeometry(), mats.origamiDoubleMat));

  // 6 submerged puzzle stones bridging z = 7.2 -> z = -12.5
  const risingCoords: Array<[number, number]> = [
    [-0.3, 7.1],
    [0.35, 4.1],
    [-0.25, 1.1],
    [0.2, -2.0],
    [-0.3, -5.2],
    [0.15, -8.4],
    [-0.1, -11.6],
  ];

  let stonesRaised = false;
  for (let i = 0; i < risingCoords.length; i++) {
    const [sx, sz] = risingCoords[i];
    const sb = new OrigamiMeshBuilder();
    sb.addBoxPrism(new THREE.Vector3(0, 0, 0), 1.9, 0.42, 1.65, hexRgb(0x17315e), hexRgb(0x64d8ff), 0, 0, i * 0.35);
    const rimB = new OrigamiMeshBuilder();
    rimB.addBoxPrism(new THREE.Vector3(0, 0.41, 0), 1.45, 0.05, 1.25, FE_PAL.glowCyan, FE_PAL.glowPearl, 0, 0, i * 0.35);

    const stoneGroup = new THREE.Group();
    stoneGroup.add(
      new THREE.Mesh(sb.buildGeometry(), mats.origamiDoubleMat),
      new THREE.Mesh(rimB.buildGeometry(), mats.glowStrongMat),
    );
    const restY = LAKE_WATER_Y - 0.62;
    const raisedY = LAKE_WATER_Y - 0.14;
    stoneGroup.position.set(sx, restY, sz);
    group.add(stoneGroup);

    const entId = `prologue-stone-${i}`;
    createdEntityIds.push(entId);
    ecs.add({
      id: entId,
      tag: 'prologue',
      risingStone: {
        index: i,
        mesh: stoneGroup,
        restY,
        raisedY,
        raised: false,
        halfW: 1.0,
        halfD: 0.9,
      },
    });
  }

  // 8. Spawn 32-Fish `yuka` Boids Silhouette of "You" beneath the Spirit Tree
  const treeFlockPos = new THREE.Vector3(TREE_POS.x, treeBaseY + 2.3, TREE_POS.z + 3.4);
  flock.spawnFlock(treeFlockPos, 32, 2.4);

  // 9. Edith Finch 3D World-Space Floating Poems
  const poemSpecs = [
    {
      id: 'p0-1',
      zh: '我不知道是第几次做这样的梦',
      en: 'I no longer know how many times I have dreamed this',
      pos: new THREE.Vector3(0, 2.6, 17.6),
      r: 9.5,
      tint: 0xfff1c9,
    },
    {
      id: 'p0-2',
      zh: '夜晚，星空，在森林中央',
      en: 'Night. Starlight. In the heart of the forest.',
      pos: new THREE.Vector3(0, 2.3, 11.4),
      r: 7.5,
      tint: 0xb7f4ff,
    },
    {
      id: 'p0-3',
      zh: '轻唤一声，白光鱼会为你浮起前路',
      en: 'Call softly — the white light-fish will raise the path',
      pos: new THREE.Vector3(0, 1.85, 8.2),
      r: 6.2,
      tint: 0x6ef2ff,
    },
    {
      id: 'p0-4',
      zh: '你会出现，告诉我，我该出发。',
      en: 'You appear, and tell me it is time to depart.',
      pos: new THREE.Vector3(0, 2.5, -4.5),
      r: 7.5,
      tint: 0xffe9b0,
    },
  ];
  for (const ps of poemSpecs) {
    createdEntityIds.push(ps.id);
    ecs.add({
      id: ps.id,
      tag: 'prologue',
      poem: {
        id: ps.id,
        zh: ps.zh,
        en: ps.en,
        position: ps.pos,
        triggerRadius: ps.r,
        fadeDistance: ps.r + 5.5,
        tintHex: ps.tint,
        revealed: false,
        dissolved: false,
        readTimer: 0,
      },
    });
  }

  // 10. Dynamic Point Lights
  mats.setGlowLight(0, new THREE.Vector3(TREE_POS.x, treeBaseY + 3.8, TREE_POS.z + 2.5), 0xfff0b0, 2.5);
  mats.setGlowLight(1, new THREE.Vector3(TREE_POS.x, treeBaseY + 12.5, TREE_POS.z), 0x4af2ff, 2.6);
  mats.setGlowLight(2, new THREE.Vector3(0, 1.8, 12.0), 0x38e8ff, 1.35);
  mats.setGlowLight(3, new THREE.Vector3(0, 1.4, -2.0), 0x48e8ff, 1.35);
  mats.setGlowLight(4, new THREE.Vector3(GOLDEN_PEAK_POS.x, 22, GOLDEN_PEAK_POS.z), 0xf5c451, 2.2);
  mats.setGlowLight(5, new THREE.Vector3(0, -100, 0), 0x000000, 0);
  mats.setGlowLight(6, new THREE.Vector3(0, -100, 0), 0x000000, 0);
  mats.setGlowLight(7, new THREE.Vector3(0, -100, 0), 0x000000, 0);

  // 11. Walkable Colliders (shore + lake bed + sanctuary islet + perimeter)
  const step = 2.4;
  for (let x = -22; x <= 22; x += step) {
    for (let z = -29; z <= 27; z += step) {
      const h = terrainHeight(x, z);
      colliders.push(
        rt.registerCollider([x - step * 0.5, -1, z - step * 0.5], [x + step * 0.5, h, z + step * 0.5], {
          surface: h < LAKE_WATER_Y + 0.05 ? 'water' : 'moss',
          tag: 'prologue-ground',
        }),
      );
    }
  }
  // Gentle invisible water barrier BEFORE stones are raised so player learns Echo to cross!
  let lakeBarrier: CollisionBox | null = rt.registerCollider([-18, -0.5, 7.6], [18, 6.0, 8.6], {
    playerOnly: true,
    noNav: true,
    tag: 'prologue-lake-gate',
  });
  colliders.push(lakeBarrier);

  // Perimeter keep-in
  colliders.push(rt.registerCollider([-24, 0, -31], [-22.5, 16, 29], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([22.5, 0, -31], [24, 16, 29], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([-24, 0, -31], [24, 16, -29.5], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([-24, 0, 27.5], [24, 16, 29], { playerOnly: true, noNav: true }));

  // 12. Trigger Zone at the Spirit Tree -> Dispersal & Seamless Transition to Chapter 1!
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
          mats.addRipple(st.mesh.position.x, st.mesh.position.z, 1.25);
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
      if (!stonesRaised && origin.z < 16.5) {
        raiseSteppingStones();
      }
    },

    onPulse(_active): void {
      // Prologue focuses on Echo; Pulse still softly resonates heartbeat beneath the dream lake
    },

    update(_dt, elapsed, _playerPos): void {
      beamMesh.rotation.y = elapsed * 0.08;
    },

    dispose(): void {
      rt.setWaterMirror(null, null);
      flock.clear();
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
