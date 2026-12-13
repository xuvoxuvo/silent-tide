/**
 * Chapter 1 · 起点 (Departure) — 100% Finished Craft Edition.
 *  - Pale slate-blue Nordic morning mist village with rich multi-part architecture:
 *      • 6 sculpted timber-frame cottages (stone plinths, porch steps/canopies, mullioned glowing windows,
 *        flowerboxes, stone chimneys emitting drifting smoke) + player's home porch behind spawn
 *      • 320+ individual faceted cobblestone pavers arranged in a fish-tail fan lane
 *      • Multi-tiered octagonal Dry Fish Fountain (interactive phantom-water shimmer & memory on Echo!)
 *      • Roofed stone & timber Back-Alley Well (interactive deep underground Echo & rising blue wisps!)
 *      • Fortified twin-tower North Main Gate with wrought-iron portcullis & criss-cross chains
 *      • Wooden handcart, oak barrel clusters, split-rail garden fences, 8 overhanging iron street lanterns
 *      • Crumbling 5-segment Nordic keystone Rune Stone Archway (`addRuneStoneArchway`) veiled in vines
 *  - 5 sculpted hooded bowed villagers with slow breathing sway & downward-trickling golden life-sand motes
 *  - 8 `@dgreenheck/ez-tree` misty village trees + 40 outer ridge pines + 120 tactile ferns/shrubs/rocks
 *  - 6 perched rooftop crows/birds flushing into sky flight on Echo + 8 warm lantern moths + 5 mist curtains
 *  - Dual-layer shimmering Pulse Veins + ground rune guide glyphs leading over the 2.2m broken wall to the Arch!
 *
 * 第一章 · 起点（100% 正式成品版）。
 */

import gsap from 'gsap';
import * as THREE from 'three';
import type { CollisionBox } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../../fe/geo/fe-geo.js';
import {
  addBerryShrub,
  addDroopingBellFlower,
  addFallenTwigAndLeaves,
  addRuneStoneArchway,
  addSerratedFernFrond,
  addSlenderCurvedPine,
  FE_PAL,
  type PinePalette,
} from '../../fe/props/fe-props-lib.js';
import { addDiamondFacet, attachMeshBVH, buildEzTreeOrigami } from '../core/stylizer.js';
import {
  addBarrelCluster,
  addDryFishFountain,
  addLockedIronGate,
  addNordicCottage,
  addRoofedVillageWell,
  addTimberFence,
  addVillageStreetLantern,
  addWoodenCart,
  buildSculptedVillagerMesh,
  VILLAGE_PAL,
} from '../props/village-props.js';
import type { ChapterInstance, ChapterRuntime } from './types.js';

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const ARCH_POS = new THREE.Vector3(13.2, 0, -15.5);
const GATE_POS = new THREE.Vector3(0, 0, -14.5);
const FOUNTAIN_POS = new THREE.Vector3(0, 0, 4.2);
const WELL_POS = new THREE.Vector3(12.8, 0, -1.5);

export function buildChapter1Departure(rt: ChapterRuntime): ChapterInstance {
  const { ctx, mats, ecs, bus, machine, simplex, flock, tactile } = rt;
  const rng = ctx.rng.fork();
  const group = new THREE.Group();
  group.name = 'chapter-1-departure';
  const colliders: CollisionBox[] = [];
  const createdEntityIds: string[] = [];

  // 1. Pale Cold Slate-Blue Morning Mist Palette
  mats.skyMat.visible = true;
  (mats.origamiMat.uniforms.uFogNearColor.value as THREE.Color).setRGB(0.11, 0.145, 0.235);
  (mats.origamiMat.uniforms.uFogMidColor.value as THREE.Color).setRGB(0.22, 0.275, 0.4);
  (mats.origamiMat.uniforms.uFogFarColor.value as THREE.Color).setRGB(0.32, 0.37, 0.51);
  (mats.origamiMat.uniforms.uFogCyanColor.value as THREE.Color).setRGB(0.34, 0.55, 0.72);
  mats.setThreat(0);
  rt.setWaterMirror(null, null);

  const terrainHeight = (x: number, z: number): number => {
    const gentleSlope = smoothstep(-24, 28, z) * 1.15;
    const n1 = simplex.fbm2(x * 0.045 + 7.2, z * 0.045 + 3.8, 3) * 0.55;
    let h = 0.65 + gentleSlope + n1 * 0.45;

    const roadMask = 1 - smoothstep(4.5, 11.5, Math.abs(x));
    const plazaMask = 1 - smoothstep(5.5, 11.5, Math.hypot(x, z - 4.2));
    const alleyMask = 1 - smoothstep(3.2, 7.0, Math.abs(x - 13.0)) * smoothstep(-18, 6, z);
    const flatBlend = Math.max(roadMask * 0.62, plazaMask * 0.88, alleyMask * 0.55);
    h = h * (1 - flatBlend) + (0.85 + smoothstep(-16, 24, z) * 0.7) * flatBlend;

    const radial = Math.hypot(x * 0.85, (z + 2) * 0.75);
    const hillWall = smoothstep(23, 54, radial);
    const ridge = simplex.ridge2(x * 0.05 + 1.5, z * 0.05 - 9.2, 3);
    h += hillWall * (5.5 + ridge * 11.5);

    return Math.max(0.2, h);
  };

  // 2. Village Terrain Mesh + BVH
  const terrainB = new OrigamiMeshBuilder();
  const colStone = hexRgb(0x1e2942);
  const colGrass = hexRgb(0x18233a);
  const colMistHill = hexRgb(0x2c3b5c);

  const xs: number[] = [];
  const zs: number[] = [];
  for (let x = -78; x <= 78; x += Math.abs(x) < 26 ? 2.0 : 4.8) xs.push(x);
  for (let z = -72; z <= 58; z += z > -28 && z < 32 ? 2.0 : 4.8) zs.push(z);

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
      const isRoad = (Math.abs(x) < 4.5 && z > -15 && z < 23) || (Math.abs(x - 13.0) < 2.6 && z > -17 && z < 3);
      cGrid[iz][ix] = isRoad ? colStone : lerpRgb(colGrass, colMistHill, Math.min(1, Math.max(0, (y - 1.2) / 7.5)));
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

  // 3. Sculpted Nordic Village Architecture & Furniture
  const villageBodyB = new OrigamiMeshBuilder();
  const villageGlowB = new OrigamiMeshBuilder();
  const roofBirdPerches: THREE.Vector3[] = [];
  const lanternBulbs: THREE.Vector3[] = [];

  // 6 Multi-Part Timber-Frame Cottages + Player's Own Home Behind Spawn
  const cottages: Array<[number, number, number, number, number, number]> = [
    [-9.2, 16.8, 5.6, 3.6, 4.8, 0.35],
    [9.4, 16.0, 5.4, 3.5, 4.6, -0.38],
    [-10.6, 5.6, 6.0, 3.9, 5.0, 0.55],
    [9.2, 4.4, 5.4, 3.6, 4.5, -0.58],
    [-9.8, -5.6, 5.8, 3.8, 4.7, 0.25],
    [6.0, -5.2, 5.0, 3.5, 4.3, -0.28],
    [0, 26.8, 6.2, 3.8, 4.8, Math.PI], // Player's home right behind spawn porch!
  ];
  for (let i = 0; i < cottages.length; i++) {
    const [cx, cz, w, h, d, yaw] = cottages[i];
    const cy = terrainHeight(cx, cz) - 0.14;
    const res = addNordicCottage(villageBodyB, villageGlowB, cx, cy, cz, w, h, d, yaw, rng);
    lanternBulbs.push(res.porchLightPos);

    // Slow drifting warm morning chimney smoke emitter on active houses
    if (i < 5) {
      tactile.addEmitter({
        pos: res.chimneyTop,
        vy: 0.72,
        spread: 0.35,
        r: 0.58,
        g: 0.68,
        b: 0.86,
        size: 1.9,
        rate: 2.2,
      });
    }
    if (i < 4) {
      roofBirdPerches.push(new THREE.Vector3(cx, cy + h + 2.4, cz));
    }

    colliders.push(
      rt.registerCollider([cx - w * 0.5, cy, cz - d * 0.5], [cx + w * 0.5, cy + h + 2.2, cz + d * 0.5], {
        surface: 'wood',
        tag: 'ch1-cottage',
      }),
    );
  }

  // 320+ Individual Faceted Cobblestone Flagstones arranged in a Fish-Tail Fan Village Lane + Eastern Alley
  const addPaver = (px: number, pz: number, rw: number, rd: number, yaw: number) => {
    const py = terrainHeight(px, pz);
    villageBodyB.addBoxPrism(new THREE.Vector3(px, py - 0.04, pz), rw, 0.09, rd, VILLAGE_PAL.cobbleDark, VILLAGE_PAL.cobbleTop, 0, 0, yaw);
  };
  for (let i = 0; i < 190; i++) {
    const t = i / 189;
    const pz = 22.0 - t * 35.0;
    const fanW = 2.6 + Math.sin(t * Math.PI) * 2.2;
    const px = rng.range(-fanW, fanW);
    if (Math.hypot(px, pz - FOUNTAIN_POS.z) < 3.3) continue;
    addPaver(px, pz, rng.range(0.55, 1.15), rng.range(0.45, 0.95), rng.range(-0.35, 0.35));
  }
  // Ring of flagstones around plaza fountain + eastern back alley leading to well & broken wall
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const r = rng.range(3.5, 5.4);
    addPaver(Math.cos(a) * r, FOUNTAIN_POS.z + Math.sin(a) * r, rng.range(0.65, 1.1), rng.range(0.5, 0.85), -a);
  }
  for (let i = 0; i < 88; i++) {
    const t = i / 87;
    const px = t < 0.35 ? 4.8 + (t / 0.35) * 8.2 : 13.0 + rng.range(-1.4, 1.4);
    const pz = t < 0.35 ? 2.8 - (t / 0.35) * 3.2 : -0.4 - ((t - 0.35) / 0.65) * 14.5;
    if (Math.hypot(px - WELL_POS.x, pz - WELL_POS.z) < 1.6) continue;
    addPaver(px, pz, rng.range(0.5, 0.95), rng.range(0.45, 0.85), rng.range(-0.4, 0.4));
  }

  // Multi-Tiered Dry Plaza Fountain with Inlaid Ancient Fish Emblem + Interactive Phantom Water Surface!
  const plazaY = terrainHeight(FOUNTAIN_POS.x, FOUNTAIN_POS.z);
  addDryFishFountain(villageBodyB, villageGlowB, FOUNTAIN_POS.x, plazaY, FOUNTAIN_POS.z);
  colliders.push(rt.registerCollider([-2.6, plazaY, 1.6], [2.6, plazaY + 1.1, 6.8], { surface: 'stone', tag: 'ch1-fountain' }));

  const phantomWaterMat = new THREE.MeshBasicMaterial({
    color: 0x5cf2ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const phantomWaterMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.18, 0.04, 16), phantomWaterMat);
  phantomWaterMesh.position.set(FOUNTAIN_POS.x, plazaY + 0.72, FOUNTAIN_POS.z);
  group.add(phantomWaterMesh);

  // Roofed Stone & Timber Back-Alley Well
  const wellY = terrainHeight(WELL_POS.x, WELL_POS.z);
  addRoofedVillageWell(villageBodyB, villageGlowB, WELL_POS.x, wellY, WELL_POS.z, 0.32);
  colliders.push(rt.registerCollider([11.6, wellY, -2.7], [14.0, wellY + 1.3, -0.3], { surface: 'stone', tag: 'ch1-well' }));

  // Fortified Twin-Tower Locked North Main Village Gate
  const gateY = terrainHeight(GATE_POS.x, GATE_POS.z);
  addLockedIronGate(villageBodyB, villageGlowB, GATE_POS.x, gateY, GATE_POS.z);
  roofBirdPerches.push(new THREE.Vector3(-4.4, gateY + 7.2, GATE_POS.z), new THREE.Vector3(4.4, gateY + 7.2, GATE_POS.z));
  colliders.push(rt.registerCollider([-20, gateY - 1, -15.6], [9.8, gateY + 6.8, -13.4], { surface: 'stone', tag: 'ch1-locked-gate' }));

  // Rustic Village Street Furniture: Wooden Handcart, Oak Barrels, Split-Rail Fences & 8 Overhanging Street Lanterns
  addWoodenCart(villageBodyB, -5.8, terrainHeight(-5.8, 10.6), 10.6, 0.42);
  addBarrelCluster(villageBodyB, 5.6, terrainHeight(5.6, 12.6), 12.6, 3, rng);
  addBarrelCluster(villageBodyB, -6.4, terrainHeight(-6.4, -1.8), -1.8, 3, rng);
  addBarrelCluster(villageBodyB, 9.2, terrainHeight(9.2, -3.2), -3.2, 2, rng);
  addBarrelCluster(villageBodyB, 14.8, terrainHeight(14.8, 1.2), 1.2, 3, rng);

  // Garden Split-Rail Timber Fences framing village yards
  addTimberFence(villageBodyB, new THREE.Vector3(-6.2, terrainHeight(-6.2, 19.8), 19.8), new THREE.Vector3(-6.2, terrainHeight(-6.2, 13.4), 13.4), 5);
  addTimberFence(villageBodyB, new THREE.Vector3(6.4, terrainHeight(6.4, 19.4), 19.4), new THREE.Vector3(6.4, terrainHeight(6.4, 13.0), 13.0), 5);
  addTimberFence(villageBodyB, new THREE.Vector3(-7.0, terrainHeight(-7.0, 2.2), 2.2), new THREE.Vector3(-7.0, terrainHeight(-7.0, -2.2), -2.2), 4);
  addTimberFence(villageBodyB, new THREE.Vector3(16.0, terrainHeight(16.0, 2.0), 2.0), new THREE.Vector3(16.0, terrainHeight(16.0, -5.0), -5.0), 5);

  // 8 Overhanging Iron-Arm Village Street Lanterns
  const lanternCoords: Array<[number, number, number]> = [
    [-4.8, 17.5, Math.PI * 0.5],
    [4.8, 16.8, -Math.PI * 0.5],
    [-5.4, 8.8, Math.PI * 0.5],
    [5.4, 8.2, -Math.PI * 0.5],
    [-5.2, -1.2, Math.PI * 0.5],
    [5.2, -9.2, -Math.PI * 0.5],
    [-5.0, -10.0, Math.PI * 0.5],
    [10.8, -3.6, Math.PI * 0.5],
  ];
  for (const [lx, lz, lyaw] of lanternCoords) {
    lanternBulbs.push(addVillageStreetLantern(villageBodyB, villageGlowB, lx, terrainHeight(lx, lz), lz, lyaw));
  }

  // Jumpable 2.2m Broken Alley Stone Wall with Weathered Mossy Rubble Steps (calibrated to SAFE_GAP!)
  const wallY = terrainHeight(13.2, -7.2);
  villageBodyB.addBoxPrism(new THREE.Vector3(13.2, wallY - 0.05, -5.8), 2.8, 0.58, 1.35, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, 0.06);
  villageBodyB.addBoxPrism(new THREE.Vector3(13.2, wallY - 0.05, -8.5), 2.9, 0.56, 1.4, VILLAGE_PAL.plinthDark, VILLAGE_PAL.plinthLight, 0, 0, -0.07);
  villageBodyB.addBoxPrism(new THREE.Vector3(13.2, wallY - 0.05, -7.15), 3.8, 0.78, 0.6, VILLAGE_PAL.plinthDark, VILLAGE_PAL.roofFrost, 0, 0, 0);
  villageBodyB.addRockFacet({ center: new THREE.Vector3(11.3, wallY + 0.42, -7.15), rx: 0.75, ry: 0.52, rz: 0.55, detail: 1, colBottom: VILLAGE_PAL.plinthDark, colTop: FE_PAL.mossJade, rng });
  villageBodyB.addRockFacet({ center: new THREE.Vector3(15.1, wallY + 0.48, -7.15), rx: 0.8, ry: 0.58, rz: 0.6, detail: 1, colBottom: VILLAGE_PAL.plinthDark, colTop: FE_PAL.mossJade, rng });
  colliders.push(rt.registerCollider([11.8, wallY - 0.5, -6.5], [14.6, wallY + 0.6, -5.1], { surface: 'stone', tag: 'ch1-jump-takeoff' }));
  colliders.push(rt.registerCollider([11.8, wallY - 0.5, -9.2], [14.6, wallY + 0.58, -7.8], { surface: 'stone', tag: 'ch1-jump-land' }));
  colliders.push(rt.registerCollider([11.3, wallY - 0.5, -7.45], [15.1, wallY + 0.78, -6.85], { surface: 'stone', tag: 'ch1-broken-wall' }));

  const villageMesh = new THREE.Mesh(villageBodyB.buildGeometry(), mats.origamiDoubleMat);
  villageMesh.castShadow = true;
  attachMeshBVH(villageMesh);
  group.add(villageMesh, new THREE.Mesh(villageGlowB.buildGeometry(), mats.glowMat));

  // 4. Sculpted Crumbling 5-Segment Nordic Keystone Rune Arch (`addRuneStoneArchway`) + Hanging Withered Vines
  const archY = terrainHeight(ARCH_POS.x, ARCH_POS.z);
  const archSolidB = new OrigamiMeshBuilder();
  const archRuneB = new OrigamiMeshBuilder();
  addRuneStoneArchway(archSolidB, archRuneB, new THREE.Vector3(ARCH_POS.x, archY, ARCH_POS.z), 0, rng);
  const archSolidMesh = new THREE.Mesh(archSolidB.buildGeometry(), mats.origamiMat);
  archSolidMesh.castShadow = true;
  group.add(archSolidMesh);

  const archGlowMesh = new THREE.Mesh(archRuneB.buildGeometry(), mats.glowStrongMat);
  archGlowMesh.visible = false;
  group.add(archGlowMesh);

  // Hanging tangled withered vines veiling the hidden arch until Echo awakens it
  const vineB = new OrigamiMeshBuilder();
  for (let i = -4; i <= 4; i++) {
    const vx = ARCH_POS.x + i * 0.36;
    const topY = archY + 3.9 - Math.abs(i) * 0.14;
    vineB.addTaperedPrism({
      start: new THREE.Vector3(vx, topY, ARCH_POS.z + 0.12),
      end: new THREE.Vector3(vx + Math.sin(i * 1.4) * 0.25, archY + 0.12, ARCH_POS.z - 0.1),
      r0: 0.13,
      r1: 0.06,
      sides: 4,
      col0: hexRgb(0x1f2d38),
      col1: hexRgb(0x314a56),
      sway1: 0.16,
    });
  }
  const vineMesh = new THREE.Mesh(vineB.buildGeometry(), mats.origamiMat);
  group.add(vineMesh);

  let archBarrier: CollisionBox | null = rt.registerCollider(
    [ARCH_POS.x - 2.1, archY, ARCH_POS.z - 0.65],
    [ARCH_POS.x + 2.1, archY + 4.4, ARCH_POS.z + 0.65],
    { surface: 'wood', tag: 'ch1-vine-barrier' },
  );
  colliders.push(archBarrier);

  // 5. 8 `@dgreenheck/ez-tree` Gnarled Misty Village Trees + Multi-Tier Origami Crowns + 48 Outer Silhouette Pines
  const treeCanopyB = new OrigamiMeshBuilder();
  const outerPineB = new OrigamiMeshBuilder();
  const treeSpots: Array<[number, number, number, number]> = [
    [-15.2, 12.2, 101, 0.3],
    [15.6, 11.4, 202, 0.28],
    [-16.2, -2.5, 303, 0.32],
    [18.2, -9.8, 404, 0.3],
    [7.4, -21.0, 505, 0.34],
    [-7.8, -22.5, 606, 0.33],
    [17.8, -18.5, 707, 0.32],
    [-14.5, 22.0, 808, 0.28],
  ];
  for (const [tx, tz, seed, sc] of treeSpots) {
    const ty = terrainHeight(tx, tz) - 0.15;
    const ez = buildEzTreeOrigami({
      seed,
      preset: 'Aspen Small',
      scale: sc,
      levels: 2,
      baseHex: 0x192238,
      tipHex: 0x4b5f87,
      swayTip: 0.07,
      material: mats.origamiMat,
    });
    ez.mesh.position.set(tx, ty, tz);
    group.add(ez.mesh);
    for (let k = 0; k < ez.branchTips.length; k += 2) {
      const tip = ez.branchTips[k];
      treeCanopyB.addOrigamiCrownTier({
        center: new THREE.Vector3(tx + tip.x, ty + tip.y, tz + tip.z),
        radius: 1.45 + (k % 3) * 0.38,
        height: 1.25,
        points: 5,
        notch: 0.72,
        droop: 0.2,
        colApex: hexRgb(0x566e98),
        colOuter: hexRgb(0x384c73),
        colNotch: hexRgb(0x233252),
        colInner: hexRgb(0x19243d),
        swayBase: 0.06,
        swayTip: 0.14,
      });
    }
  }
  const mistPinePal: PinePalette = {
    trunkBot: hexRgb(0x131a2e),
    trunkTop: hexRgb(0x283554),
    inner: hexRgb(0x1c2845),
    outer: hexRgb(0x2f4369),
    notch: hexRgb(0x202e4d),
    apex: hexRgb(0x4b638f),
  };
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + rng.range(-0.04, 0.04);
    const rad = rng.range(24, 52);
    const px = Math.cos(a) * rad;
    const pz = Math.sin(a) * rad - 4;
    if (pz < -18 && Math.abs(px - ARCH_POS.x) < 5.5) continue;
    addSlenderCurvedPine(outerPineB, null, px, terrainHeight(px, pz) - 0.18, pz, rng.range(10, 20), rng.range(-0.04, 0.04), rng.range(-0.04, 0.04), mistPinePal, rng);
  }
  group.add(new THREE.Mesh(treeCanopyB.buildGeometry(), mats.origamiDoubleMat), new THREE.Mesh(outerPineB.buildGeometry(), mats.origamiMat));

  // 6. Dense Tactile Roadside Flora (115 Ferns, Wild Shrubs, Arch Bell-Flowers, Fallen Leaves & Moss Rocks)
  const floraB = new OrigamiMeshBuilder();
  const floraGlowB = new OrigamiMeshBuilder();
  for (let i = 0; i < 95; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const fx = i < 20 ? ARCH_POS.x + rng.range(-4.5, 4.5) : side * rng.range(4.6, 17.5);
    const fz = i < 20 ? ARCH_POS.z + rng.range(-3.2, 4.5) : rng.range(-13.5, 22.0);
    if (Math.hypot(fx - WELL_POS.x, fz - WELL_POS.z) < 2.2) continue;
    const fy = terrainHeight(fx, fz);
    tactile.addFloraSpot({ x: fx, y: fy, z: fz, radius: 0.9, r: 0.36, g: 0.72, b: 0.96 });
    const fronds = 2 + (i % 3);
    for (let f = 0; f < fronds; f++) {
      addSerratedFernFrond(floraB, new THREE.Vector3(fx, fy - 0.03, fz), (f / fronds) * 6.28 + rng() * 0.5, rng.range(0.55, 1.05), rng.range(0.28, 0.52));
    }
  }
  for (let i = 0; i < 16; i++) {
    const bx = i < 8 ? ARCH_POS.x + rng.range(-4.2, 4.2) : (i % 2 === 0 ? -1 : 1) * rng.range(5.5, 13.5);
    const bz = i < 8 ? ARCH_POS.z + rng.range(-2.5, 3.5) : rng.range(-10, 18);
    const by = terrainHeight(bx, bz);
    tactile.addFloraSpot({ x: bx, y: by, z: bz, radius: 0.95, r: 0.42, g: 0.95, b: 1.18 });
    addBerryShrub(floraB, floraGlowB, new THREE.Vector3(bx, by - 0.04, bz), rng.range(0.55, 0.92), rng);
  }
  // Glowing fairy bell-flowers whispering around the hidden Ancient Rune Arch!
  for (const [bx, bz, isMag] of [
    [ARCH_POS.x - 2.8, ARCH_POS.z + 1.5, false],
    [ARCH_POS.x + 2.7, ARCH_POS.z + 1.2, true],
    [ARCH_POS.x - 2.5, ARCH_POS.z - 1.6, false],
    [ARCH_POS.x + 2.9, ARCH_POS.z - 1.4, false],
    [WELL_POS.x - 1.5, WELL_POS.z + 1.1, false],
  ] as Array<[number, number, boolean]>) {
    const by = terrainHeight(bx, bz);
    addDroopingBellFlower(floraB, floraGlowB, new THREE.Vector3(bx, by - 0.04, bz), rng() * 6.28, 1.0, isMag);
  }
  for (let i = 0; i < 36; i++) {
    const fx = rng.range(-15, 16);
    const fz = rng.range(-14, 21);
    addFallenTwigAndLeaves(floraB, floraGlowB, new THREE.Vector3(fx, terrainHeight(fx, fz), fz), rng() * 6.28);
  }
  group.add(new THREE.Mesh(floraB.buildGeometry(), mats.origamiDoubleMat), new THREE.Mesh(floraGlowB.buildGeometry(), mats.glowStrongMat));

  // 7. Dual-Layer Shimmering Silver-Blue & Gold Hidden Fish Veins + Ground Guide Glyphs (Pulse Only!)
  const veinPaths: THREE.Vector3[][] = [
    [
      new THREE.Vector3(0, plazaY + 0.24, 4.2),
      new THREE.Vector3(4.5, terrainHeight(4.5, 2.2) + 0.24, 2.2),
      new THREE.Vector3(10.5, terrainHeight(10.5, 0.2) + 0.24, 0.2),
      new THREE.Vector3(13.2, terrainHeight(13.2, -3.5) + 0.26, -3.5),
      new THREE.Vector3(13.2, wallY + 0.98, -7.2),
      new THREE.Vector3(13.2, terrainHeight(13.2, -11.5) + 0.26, -11.5),
      new THREE.Vector3(ARCH_POS.x, archY + 1.4, ARCH_POS.z + 0.6),
    ],
    [
      new THREE.Vector3(0, terrainHeight(0, 18.0) + 0.22, 18.0),
      new THREE.Vector3(2.8, terrainHeight(2.8, 11.0) + 0.22, 11.0),
      new THREE.Vector3(6.8, terrainHeight(6.8, 7.6) + 0.22, 7.6),
      new THREE.Vector3(12.8, wellY + 0.45, -1.5),
    ],
    [
      new THREE.Vector3(0, plazaY + 1.9, 4.2),
      new THREE.Vector3(7.4, terrainHeight(7.4, -0.5) + 3.6, -0.5),
      new THREE.Vector3(12.6, wallY + 2.8, -7.2),
      new THREE.Vector3(ARCH_POS.x, archY + 3.6, ARCH_POS.z),
    ],
  ];
  veinPaths.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    // Core bright spirit ribbon + soft outer halo tube
    for (const [rad, op, col] of [
      [idx === 0 ? 0.11 : 0.075, 0.96, idx === 2 ? 0xffe8a6 : 0x8ef8ff],
      [idx === 0 ? 0.26 : 0.18, 0.34, idx === 2 ? 0xf5c451 : 0x38d8ff],
    ] as Array<[number, number, number]>) {
      const tubeGeo = new THREE.TubeGeometry(curve, 54, rad, 6, false);
      const veinMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const veinMesh = new THREE.Mesh(tubeGeo, veinMat);
      veinMesh.visible = false;
      veinMesh.renderOrder = 5;
      group.add(veinMesh);
      const entId = `ch1-vein-${idx}-${rad}`;
      createdEntityIds.push(entId);
      ecs.add({ id: entId, tag: 'ch1', pulseVein: { mesh: veinMesh, baseOpacity: op, phaseOffset: idx * 1.1 } });
    }
  });

  // 8. Five Sculpted Hooded Bowed Villagers with Gentle Breathing Sway & Sinking Life-Sand Motes!
  const villagerMeshes: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  const villagerSpecs = [
    { id: 'v1', x: -3.8, z: 12.6, yaw: 0.95, staff: true, zh: '“别再说那条鱼了……”', en: '“Stop talking about that fish…”' },
    { id: 'v2', x: 4.1, z: 10.2, yaw: -1.15, staff: false, zh: '“你只是太想她了。”', en: '“You simply miss her too much.”' },
    { id: 'v3', x: -4.4, z: 2.8, yaw: 1.35, staff: false, zh: '“村门已经封死了，回去吧。”', en: '“The gate is sealed. Go home.”' },
    { id: 'v4', x: 4.0, z: -1.8, yaw: -0.85, staff: true, zh: '“外面的森林早已死去。”', en: '“The forest outside is already dead.”' },
    { id: 'v5', x: -2.2, z: -9.8, yaw: 0.45, staff: false, zh: '“大家都在沉睡，只有你醒着吗？”', en: '“Everyone sleeps — why must you wake?”' },
  ];
  for (let i = 0; i < villagerSpecs.length; i++) {
    const vs = villagerSpecs[i];
    const vy = terrainHeight(vs.x, vs.z);
    const vPos = new THREE.Vector3(vs.x, vy, vs.z);
    const vMesh = buildSculptedVillagerMesh(mats, vs.staff);
    vMesh.position.copy(vPos);
    vMesh.rotation.y = vs.yaw;
    group.add(vMesh);
    villagerMeshes.push({ mesh: vMesh, baseY: vy, phase: i * 1.4 });

    // Poetic detail from Design Bible: fading life-light slowly trickles downward into the earth like sand!
    tactile.addEmitter({
      pos: vPos.clone().add(new THREE.Vector3(0, 0.95, 0)),
      vy: -0.45,
      spread: 0.55,
      r: 0.85,
      g: 0.78,
      b: 0.58,
      size: 0.85,
      rate: 2.4,
    });

    const entId = `ch1-villager-${vs.id}`;
    createdEntityIds.push(entId);
    ecs.add({
      id: entId,
      tag: 'ch1',
      villager: { id: vs.id, position: vPos, mesh: vMesh, whisperZh: vs.zh, whisperEn: vs.en, whispered: false },
    });
  }

  // 9. Silky Soft Morning Mist Curtains + Scene-Anchored Ecological Particles + Lantern Moths + Rooftop Birds
  const softMistMat = mats.mistMat.clone();
  softMistMat.uniforms = { uTime: mats.mistMat.uniforms.uTime, uOpacity: { value: 0.032 } };
  for (const [mx, my, mz, r] of [
    [0, 3.2, 10, 15],
    [-8, 3.4, -2, 14],
    [12, 3.2, -8, 13],
    [0, 3.6, -16, 17],
  ] as Array<[number, number, number, number]>) {
    const mGeo = new THREE.CylinderGeometry(r, r * 1.15, 7.2, 18, 1, true);
    const mCol = new Float32Array(mGeo.attributes.position.count * 3);
    for (let k = 0; k < mGeo.attributes.position.count; k++) {
      mCol[k * 3] = 0.36;
      mCol[k * 3 + 1] = 0.52;
      mCol[k * 3 + 2] = 0.76;
    }
    mGeo.setAttribute('aColor', new THREE.BufferAttribute(mCol, 3));
    const mm = new THREE.Mesh(mGeo, softMistMat);
    mm.position.set(mx, my, mz);
    group.add(mm);
  }

  const ch1Spores: Array<[number, number, number, [number, number, number], number]> = [];
  // Warm dust halos around street lanterns & porch lamps
  for (const lb of lanternBulbs) {
    for (let i = 0; i < 16; i++) {
      ch1Spores.push([lb.x + rng.range(-1.2, 1.2), lb.y + rng.range(-0.6, 0.9), lb.z + rng.range(-1.2, 1.2), VILLAGE_PAL.amberWarm, rng.range(0.55, 1.1)]);
    }
  }
  // Ancient rune dust swirling softly around the hidden arch & old well
  for (let i = 0; i < 140; i++) {
    const a = rng() * 6.28;
    const r = rng.range(0.4, 3.6);
    ch1Spores.push([ARCH_POS.x + Math.cos(a) * r, archY + rng.range(0.4, 4.4), ARCH_POS.z + Math.sin(a) * r, i % 3 === 0 ? FE_PAL.glowGold : FE_PAL.glowCyan, rng.range(0.65, 1.35)]);
  }
  for (let i = 0; i < 65; i++) {
    const a = rng() * 6.28;
    const r = rng.range(0.3, 2.2);
    ch1Spores.push([WELL_POS.x + Math.cos(a) * r, wellY + rng.range(0.4, 2.6), WELL_POS.z + Math.sin(a) * r, FE_PAL.glowCyan, rng.range(0.55, 1.1)]);
  }
  tactile.setAmbientSpores(ch1Spores);
  tactile.spawnMoths(lanternBulbs.slice(0, 8), true);
  tactile.spawnBirds(roofBirdPerches, new THREE.Vector3(0, 0, 2), true);

  // 10. Edith Finch 3D Floating Narrative Poems (offset cleanly from upper-center chapter card!)
  const poems = [
    {
      id: 'c1-p1',
      zh: '我的朋友都说我病了，\n但是我知道我没病，他们才是真的病了。',
      en: 'My friends all say I am ill.\nYet I know it is they who are ill.',
      pos: new THREE.Vector3(0, terrainHeight(0, 15.2) + 2.35, 15.2),
      r: 8.5,
      tint: 0xe4eeff,
    },
    {
      id: 'c1-p2',
      zh: '我决心要踏出旅途的第一步。',
      en: 'I resolved to take the first step of my journey.',
      pos: new THREE.Vector3(2.8, plazaY + 2.35, 7.6),
      r: 7.5,
      tint: 0xffe8b8,
    },
    {
      id: 'c1-p3',
      zh: '正门被铁链封死……\n长按 右键 / Q「沉息」，聆听别人听不见的脉搏。',
      en: 'The main gate is chained shut…\nHold Right Click / Q to Listen for what others cannot hear.',
      pos: new THREE.Vector3(0, gateY + 2.5, -10.2),
      r: 7.5,
      tint: 0x7ef3ff,
      persist: true,
    },
    {
      id: 'c1-p4',
      zh: '脉络穿过东侧后巷与断墙，\n指向枯藤掩盖的古老石拱门。',
      en: 'The veins wind through the eastern alley and broken wall,\nto an ancient arch veiled in vines.',
      pos: new THREE.Vector3(12.2, wellY + 2.45, -2.6),
      r: 7.0,
      tint: 0x7ef3ff,
      requiresPulse: true,
    },
  ];
  for (const p of poems) {
    createdEntityIds.push(p.id);
    ecs.add({
      id: p.id,
      tag: 'ch1',
      poem: { id: p.id, zh: p.zh, en: p.en, position: p.pos, triggerRadius: p.r, fadeDistance: p.r + 5.5, tintHex: p.tint, requiresPulse: p.requiresPulse, persist: p.persist, revealed: false, dissolved: false, readTimer: 0 },
    });
  }

  // 11. Interactive State & Exit Trigger
  let veinsDiscovered = false;
  let archOpened = false;
  let chapterDone = false;
  let fountainMemoryDone = false;
  let wellEchoDone = false;
  let gateChecked = false;

  const exitTriggerId = 'ch1-exit-trigger';
  createdEntityIds.push(exitTriggerId);
  ecs.add({
    id: exitTriggerId,
    tag: 'ch1',
    triggerZone: {
      id: exitTriggerId,
      position: new THREE.Vector3(ARCH_POS.x, archY, ARCH_POS.z - 3.6),
      radius: 3.8,
      once: true,
      triggered: false,
      onEnter: () => {
        if (!archOpened || chapterDone) return;
        chapterDone = true;
        ctx.audio?.play?.('sing', { gain: 1.0, pitch: 1.18 });
        bus.emit('puzzle:progress', { chapter: 'ch1_departure', step: 'ch1Complete' });
        bus.emit('chapter:completed', { chapter: 'ch1_departure' });
      },
    },
  });

  // 12. Warm Amber Village Point Lights + Subtle Arch Glow
  mats.setGlowLight(0, new THREE.Vector3(-4.8, terrainHeight(-4.8, 17.5) + 2.9, 17.5), 0xf0ad58, 1.35);
  mats.setGlowLight(1, new THREE.Vector3(4.8, terrainHeight(4.8, 16.8) + 2.9, 16.8), 0xf0ad58, 1.35);
  mats.setGlowLight(2, new THREE.Vector3(0, plazaY + 1.8, 4.2), 0x62d8ff, 0.95);
  mats.setGlowLight(3, new THREE.Vector3(ARCH_POS.x, archY + 2.6, ARCH_POS.z), 0x38e8ff, 0.45);
  mats.setGlowLight(4, new THREE.Vector3(-5.2, terrainHeight(-5.2, -1.2) + 2.9, -1.2), 0xf0ad58, 1.1);
  mats.setGlowLight(5, new THREE.Vector3(10.8, terrainHeight(10.8, -3.6) + 2.9, -3.6), 0xf0ad58, 1.15);
  mats.setGlowLight(6, new THREE.Vector3(0, gateY + 3.2, GATE_POS.z + 1.5), 0xf0ad58, 1.0);
  mats.setGlowLight(7, new THREE.Vector3(WELL_POS.x, wellY + 1.4, WELL_POS.z), 0x38e8ff, 0.75);

  // 13. Walkable Ground & Perimeter Colliders
  const step = 2.4;
  for (let x = -18; x <= 20; x += step) {
    for (let z = -24; z <= 25; z += step) {
      const h = terrainHeight(x, z);
      colliders.push(rt.registerCollider([x - step * 0.5, -1, z - step * 0.5], [x + step * 0.5, h, z + step * 0.5], { surface: Math.abs(x) < 4.5 ? 'stone' : 'moss', tag: 'ch1-ground' }));
    }
  }
  colliders.push(rt.registerCollider([-20, 0, -26], [-18.6, 16, 27], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([19.8, 0, -26], [21.2, 16, 27], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([-20, 0, -26], [21.2, 16, -24.6], { playerOnly: true, noNav: true }));
  colliders.push(rt.registerCollider([-20, 0, 25.4], [21.2, 16, 27], { playerOnly: true, noNav: true }));

  const startY = terrainHeight(0, 21.5);

  return {
    id: 'ch1_departure',
    index: 1,
    titleZh: '第一章 · 起点',
    titleEn: 'Chapter 1 · Departure',
    subtitleZh: '“我决心要踏出旅途的第一步。”',
    subtitleEn: '“I resolved to take the first step of my journey.”',
    group,
    playerStart: { pos: new THREE.Vector3(0, startY, 21.5), yaw: 0 },
    cinematicCam: { pos: new THREE.Vector3(0, startY + 2.0, 20.5), look: new THREE.Vector3(0, plazaY + 2.4, -6) },
    waterY: null,
    terrainHeight,
    groundSurfaceAt: (x, z) => ((Math.abs(x) < 4.5 && z > -15) || Math.abs(x - 13.0) < 2.4 ? 'stone' : 'moss'),
    getGuideTarget: () => new THREE.Vector3(ARCH_POS.x, archY + 2.0, ARCH_POS.z),

    onEcho(origin, dir): void {
      flock.spawnEchoFish(origin, dir, veinsDiscovered ? new THREE.Vector3(ARCH_POS.x, archY + 1.8, ARCH_POS.z) : null);

      // 1) Interactive Village Lantern Sparks
      for (const lb of lanternBulbs) {
        if (origin.distanceTo(lb) < 12) {
          tactile.burst(lb.x, lb.y, lb.z, 6, 1.0, 0.85, 0.48, 0.9, 0.8, 0.4, 1.0);
        }
      }

      // 2) Interactive Dry Fish Fountain Memory!
      if (origin.distanceTo(new THREE.Vector3(FOUNTAIN_POS.x, plazaY, FOUNTAIN_POS.z)) < 7.5) {
        gsap.killTweensOf(phantomWaterMat);
        gsap.fromTo(phantomWaterMat, { opacity: 0.85 }, { opacity: 0, duration: 3.6, ease: 'power2.out' });
        tactile.burst(FOUNTAIN_POS.x, plazaY + 0.85, FOUNTAIN_POS.z, 26, 0.45, 0.96, 1.25, 2.2, 2.0, 2.4, 1.2);
        ctx.audio?.play?.('echo', { gain: 0.78, pitch: 1.15 });
        if (!fountainMemoryDone) {
          fountainMemoryDone = true;
          bus.emit('puzzle:progress', {
            chapter: 'ch1_departure',
            step: 'fountainMemory',
            detail:
              ctx.i18n.locale === 'zh-CN'
                ? '干涸的池底泛起一瞬幻影水波——人们早已遗忘了广场中央的乘鱼古徽。'
                : 'Phantom water ripples across the dry basin — the village has forgotten the ancient fish crest.',
          });
        }
      }

      // 3) Interactive Back-Alley Well Underground Echo!
      if (origin.distanceTo(new THREE.Vector3(WELL_POS.x, wellY, WELL_POS.z)) < 6.5) {
        tactile.burst(WELL_POS.x, wellY + 1.0, WELL_POS.z, 28, 0.4, 0.95, 1.3, 1.0, 3.2, 0.15, 1.35);
        ctx.audio?.play?.('echo', { gain: 0.82, pitch: 0.72 });
        if (!wellEchoDone) {
          wellEchoDone = true;
          bus.emit('puzzle:progress', {
            chapter: 'ch1_departure',
            step: 'wellEcho',
            detail:
              ctx.i18n.locale === 'zh-CN'
                ? '古井深处传来悠长水鸣——一条微弱的脉络正从井底流向北侧断墙。'
                : 'A deep watery resonance answers from below — a faint vein flows north toward the broken wall.',
          });
        }
      }

      // 4) Interactive Locked North Main Gate Chain Clank
      if (origin.distanceTo(new THREE.Vector3(GATE_POS.x, gateY, GATE_POS.z)) < 7.5) {
        tactile.burst(GATE_POS.x, gateY + 2.4, GATE_POS.z + 0.6, 12, 0.7, 0.75, 0.85, 1.2, 0.4, 3.5, 0.9);
        ctx.audio?.play?.('step_stone', { gain: 0.95, pitch: 0.6 });
        if (!gateChecked) {
          gateChecked = true;
          bus.emit('puzzle:progress', {
            chapter: 'ch1_departure',
            step: 'gateLocked',
            detail:
              ctx.i18n.locale === 'zh-CN'
                ? '生锈的铁链纹丝不动——长按 右键 / Q「沉息」寻找另一条隐秘的出路。'
                : 'The rusted chains will not budge — hold Right Click / Q to Listen for another way out.',
          });
        }
      }

      // 5) Silent Villagers' Floating Whispers
      for (const ent of ecs.with('villager')) {
        const v = ent.villager;
        if (!v.whispered && origin.distanceTo(v.position) < 8.0) {
          v.whispered = true;
          const wid = `ch1-whisper-${v.id}`;
          createdEntityIds.push(wid);
          ecs.add({
            id: wid,
            tag: 'ch1',
            poem: { id: wid, zh: v.whisperZh, en: v.whisperEn, position: v.position.clone().add(new THREE.Vector3(0, 2.2, 0)), triggerRadius: 12, fadeDistance: 12, fontSize: 0.19, tintHex: 0xb6c5e6, revealed: false, dissolved: false, readTimer: 0 },
          });
        }
      }

      // 6) Ancient Vine-Covered Rune Stone Arch Awakening!
      if (!archOpened && origin.distanceTo(new THREE.Vector3(ARCH_POS.x, archY, ARCH_POS.z)) < 8.5) {
        archOpened = true;
        machine.send({ type: 'LIGHT_VILLAGE_ARCH' });
        archGlowMesh.visible = true;
        mats.setGlowLight(3, new THREE.Vector3(ARCH_POS.x, archY + 2.8, ARCH_POS.z), 0x38e8ff, 3.2);
        mats.triggerPulse(new THREE.Vector3(ARCH_POS.x, archY + 2.0, ARCH_POS.z));
        tactile.burst(ARCH_POS.x, archY + 2.2, ARCH_POS.z, 44, 0.48, 0.98, 1.3, 3.2, 2.4, 0.35, 1.4);
        ctx.audio?.play?.('echo', { gain: 0.9, pitch: 1.5 });
        bus.emit('puzzle:progress', { chapter: 'ch1_departure', step: 'archOpened' });

        gsap.to(vineMesh.position, { y: 4.5, duration: 1.6, ease: 'power2.inOut', onComplete: () => { vineMesh.visible = false; } });
        gsap.to(vineMesh.scale, { x: 0.08, y: 0.08, z: 0.08, duration: 1.6, ease: 'power2.in' });

        if (archBarrier) {
          rt.removeCollider(archBarrier);
          archBarrier = null;
        }
      }
    },

    onPulse(active): void {
      if (active && !veinsDiscovered) {
        veinsDiscovered = true;
        machine.send({ type: 'REVEAL_VILLAGE_VEINS' });
        mats.setGlowLight(3, new THREE.Vector3(ARCH_POS.x, archY + 2.6, ARCH_POS.z), 0x38e8ff, 2.0);
        bus.emit('puzzle:progress', { chapter: 'ch1_departure', step: 'veinsRevealed' });
      }
    },

    update(_dt, elapsed, _playerPos): void {
      // Gentle melancholic breathing sway on the 5 silent villagers
      for (const vm of villagerMeshes) {
        vm.mesh.position.y = vm.baseY + Math.sin(elapsed * 1.15 + vm.phase) * 0.018;
        vm.mesh.rotation.z = Math.sin(elapsed * 0.85 + vm.phase) * 0.025;
      }
    },

    dispose(): void {
      flock.clear();
      gsap.killTweensOf(phantomWaterMat);
      gsap.killTweensOf(vineMesh.position);
      gsap.killTweensOf(vineMesh.scale);
      for (const b of colliders) rt.removeCollider(b);
      colliders.length = 0;
      for (const id of createdEntityIds) {
        const ent = ecs.entities.find((e) => e.id === id);
        if (ent) ecs.remove(ent);
      }
      ctx.scene.remove(group);
    },
  };
}
