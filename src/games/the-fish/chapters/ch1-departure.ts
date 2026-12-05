/**
 * Chapter 1 · 起点 (Departure) — Quiet Fish-Tail Village of 《The Fish · 黄金之钟》.
 *  - Dramatic mood & palette shift from Prologue: pale slate-blue morning mist, dying amber cottage
 *    windows, fan-shaped stone village lanes, dry plaza fountain with faded fish emblem
 *  - 6 sculpted low-poly origami cottages + `@dgreenheck/ez-tree` gnarled misty trees + `three-mesh-bvh`
 *  - 5 silent bowed grey origami villagers who ignore Echo and emit floating 3D whispers ("别再说那条鱼了")
 *  - Locked iron-chained north main village gate
 *  - Core puzzle「听见别人听不见的门」:
 *      1. Hold Right Click / Q (`沉息 · 听鱼`) -> 3 glowing silver-blue fish veins illuminate through the
 *         eastern back alley past the old well, over a `2.2m` jumpable broken wall, to a hidden vine-covered
 *         ancient rune arch!
 *      2. Cross the broken wall & cast `轻唤` at the rune arch -> vines dissolve via `gsap`, runes ignite
 *         cyan-gold, and stepping beyond completes Chapter 1!
 *
 * 第一章 · 起点：褪色晨雾村落、静默村民低语、村口紧闭石闸、沉息显脉与枯藤古拱门解谜。
 */

import gsap from 'gsap';
import * as THREE from 'three';
import type { CollisionBox } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../../fe/geo/fe-geo.js';
import { FE_PAL } from '../../fe/props/fe-props-lib.js';
import { addDiamondFacet, attachMeshBVH, buildEzTreeOrigami } from '../core/stylizer.js';
import type { ChapterInstance, ChapterRuntime } from './types.js';

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const ARCH_POS = new THREE.Vector3(13.2, 0, -15.5);
const GATE_POS = new THREE.Vector3(0, 0, -14.5);

function addOrigamiCottage(
  bodyB: OrigamiMeshBuilder,
  glowB: OrigamiMeshBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  yaw: number,
): void {
  const wallBot = hexRgb(0x1f2842);
  const wallTop = hexRgb(0x364466);
  const roofBot = hexRgb(0x141b33);
  const roofTop = hexRgb(0x283557);
  const dimAmber = hexRgb(0xb87e3c, 0.72);

  // Main cottage block
  bodyB.addBoxPrism(new THREE.Vector3(x, y, z), w, h, d, wallBot, wallTop, 0, 0, yaw);

  // Pitched origami gable roof
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const toWorld = (lx: number, ly: number, lz: number) =>
    new THREE.Vector3(x + lx * cos - lz * sin, y + ly, z + lx * sin + lz * cos);

  const hw = w * 0.58;
  const hd = d * 0.56;
  const rh = h * 0.62;
  const pFL = toWorld(-hw, h - 0.08, hd);
  const pFR = toWorld(hw, h - 0.08, hd);
  const pBL = toWorld(-hw, h - 0.08, -hd);
  const pBR = toWorld(hw, h - 0.08, -hd);
  const ridgeF = toWorld(0, h + rh, hd * 0.92);
  const ridgeB = toWorld(0, h + rh, -hd * 0.92);

  bodyB.addQuad(pFL, ridgeF, ridgeB, pBL, roofBot, roofTop, roofTop, roofBot);
  bodyB.addQuad(pFR, pBR, ridgeB, ridgeF, roofBot, roofBot, roofTop, roofTop);
  bodyB.addTri(pFL, pFR, ridgeF, wallTop, wallTop, roofTop);
  bodyB.addTri(pBR, pBL, ridgeB, wallTop, wallTop, roofTop);

  // Subtle fading warm amber window panes + recessed wooden front door + chimney
  const winL = toWorld(-w * 0.25, h * 0.48, d * 0.51);
  const winR = toWorld(w * 0.25, h * 0.48, d * 0.51);
  const doorPos = toWorld(0, 0, d * 0.51);
  const chimneyPos = toWorld(w * 0.26, h + rh * 0.35, -d * 0.12);
  bodyB.addBoxPrism(doorPos, 0.95, 1.85, 0.14, hexRgb(0x13192b), hexRgb(0x212c47), 0, 0, yaw);
  bodyB.addBoxPrism(chimneyPos, 0.62, 1.45, 0.62, hexRgb(0x1b2338), hexRgb(0x3a4869), 0, 0, yaw);
  glowB.addBoxPrism(winL, 0.58, 0.72, 0.1, dimAmber, dimAmber, 0, 0, yaw);
  glowB.addBoxPrism(winR, 0.58, 0.72, 0.1, dimAmber, dimAmber, 0, 0, yaw);
}

function addSilentVillager(
  group: THREE.Group,
  mats: ChapterRuntime['mats'],
  pos: THREE.Vector3,
  yaw: number,
): THREE.Group {
  const vg = new THREE.Group();
  const b = new OrigamiMeshBuilder();
  const cloakBot = hexRgb(0x1c2338);
  const cloakTop = hexRgb(0x465475);
  const headCol = hexRgb(0x617091);

  // Bowed origami cloak silhouette
  b.addTaperedPrism({
    start: new THREE.Vector3(0, 0, 0),
    end: new THREE.Vector3(0, 1.32, 0.06),
    r0: 0.42,
    r1: 0.2,
    sides: 5,
    col0: cloakBot,
    col1: cloakTop,
  });
  addDiamondFacet(b, new THREE.Vector3(0, 1.54, 0.14), 0.19, 0.23, headCol, cloakTop, 0);

  const mesh = new THREE.Mesh(b.buildGeometry(), mats.origamiMat);
  mesh.castShadow = true;
  vg.add(mesh);
  vg.position.copy(pos);
  vg.rotation.y = yaw;
  group.add(vg);
  return vg;
}

export function buildChapter1Departure(rt: ChapterRuntime): ChapterInstance {
  const { ctx, mats, ecs, bus, machine, simplex, flock } = rt;
  const rng = ctx.rng.fork();
  const group = new THREE.Group();
  group.name = 'chapter-1-departure';
  const colliders: CollisionBox[] = [];
  const createdEntityIds: string[] = [];

  // 1. Pale Cold Slate-Blue Morning Mist Palette (strong visual contrast from Prologue!)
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

    // Flatten central fish-tail plaza & main road
    const roadMask = 1 - smoothstep(4.5, 11.5, Math.abs(x));
    const plazaMask = 1 - smoothstep(5.0, 11.0, Math.hypot(x, z - 4));
    const flatBlend = Math.max(roadMask * 0.6, plazaMask * 0.85);
    h = h * (1 - flatBlend) + (0.85 + smoothstep(-16, 24, z) * 0.7) * flatBlend;

    // Outer village hills framing the morning mist valley
    const radial = Math.hypot(x * 0.85, (z + 2) * 0.75);
    const hillWall = smoothstep(23, 52, radial);
    const ridge = simplex.ridge2(x * 0.05 + 1.5, z * 0.05 - 9.2, 3);
    h += hillWall * (5.5 + ridge * 11.0);

    return Math.max(0.2, h);
  };

  // 2. Village Terrain Mesh + BVH
  const terrainB = new OrigamiMeshBuilder();
  const colStone = hexRgb(0x1f2a44);
  const colGrass = hexRgb(0x1a253d);
  const colMistHill = hexRgb(0x2d3b5c);

  const xs: number[] = [];
  const zs: number[] = [];
  for (let x = -72; x <= 72; x += Math.abs(x) < 26 ? 2.2 : 5.0) xs.push(x);
  for (let z = -66; z <= 56; z += z > -28 && z < 32 ? 2.2 : 5.0) zs.push(z);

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
      const isRoad = Math.abs(x) < 4.2 && z > -16 && z < 23;
      const c = isRoad
        ? colStone
        : lerpRgb(colGrass, colMistHill, Math.min(1, Math.max(0, (y - 1.2) / 7.5)));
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
  terrainMesh.name = 'ch1-village-terrain';
  attachMeshBVH(terrainMesh);
  group.add(terrainMesh);

  // 3. Village Architecture: 6 Origami Cottages, Dry Fish-Emblem Fountain, Old Well, Locked Main Gate & Broken Wall
  const villageBodyB = new OrigamiMeshBuilder();
  const villageGlowB = new OrigamiMeshBuilder();

  const cottages: Array<[number, number, number, number, number, number]> = [
    [-8.6, 17.5, 5.4, 3.6, 4.6, 0.14], // Player's home neighbor left
    [8.8, 16.5, 5.2, 3.5, 4.5, -0.18], // Home neighbor right
    [-10.2, 6.2, 6.0, 3.9, 5.0, 0.25], // Plaza west cottage
    [9.6, 4.8, 5.4, 3.6, 4.4, -0.3], // Plaza east cottage (alley behind it!)
    [-9.5, -5.5, 5.6, 3.8, 4.6, 0.12], // North-west cottage
    [5.8, -5.2, 5.0, 3.5, 4.2, -0.22], // North-east cottage flanking the secret alley
  ];
  for (const [cx, cz, w, h, d, yaw] of cottages) {
    const cy = terrainHeight(cx, cz) - 0.12;
    addOrigamiCottage(villageBodyB, villageGlowB, cx, cy, cz, w, h, d, yaw);
    colliders.push(
      rt.registerCollider([cx - w * 0.48, cy, cz - d * 0.48], [cx + w * 0.48, cy + h + 1.5, cz + d * 0.48], {
        surface: 'wood',
        tag: 'ch1-cottage',
      }),
    );
  }

  // Dry Plaza Fountain with Faded Ancient Fish Emblem at (0, h, 4.2)
  const plazaY = terrainHeight(0, 4.2);
  villageBodyB.addTaperedPrism({
    start: new THREE.Vector3(0, plazaY - 0.05, 4.2),
    end: new THREE.Vector3(0, plazaY + 0.55, 4.2),
    r0: 2.35,
    r1: 2.15,
    sides: 8,
    col0: hexRgb(0x24304d),
    col1: hexRgb(0x415278),
    capTop: true,
  });
  addDiamondFacet(villageGlowB, new THREE.Vector3(0, plazaY + 0.65, 4.2), 0.72, 0.08, hexRgb(0x6ad6ff, 0.7), hexRgb(0x9ff6ff, 0.8), 0);

  // Old Back-Alley Well at (12.8, h, -1.5)
  const wellY = terrainHeight(12.8, -1.5);
  villageBodyB.addTaperedPrism({
    start: new THREE.Vector3(12.8, wellY - 0.05, -1.5),
    end: new THREE.Vector3(12.8, wellY + 0.95, -1.5),
    r0: 1.05,
    r1: 0.95,
    sides: 7,
    col0: hexRgb(0x1f2a42),
    col1: hexRgb(0x3a4a6e),
  });
  colliders.push(rt.registerCollider([11.7, wellY, -2.6], [13.9, wellY + 1.1, -0.4], { surface: 'stone', tag: 'ch1-well' }));

  // Locked North Main Village Gate at GATE_POS (0, h, -14.5)
  const gateY = terrainHeight(GATE_POS.x, GATE_POS.z);
  villageBodyB.addBoxPrism(new THREE.Vector3(-4.2, gateY - 0.2, GATE_POS.z), 2.1, 6.2, 1.8, hexRgb(0x192136), hexRgb(0x3b496b), 0, 0, 0);
  villageBodyB.addBoxPrism(new THREE.Vector3(4.2, gateY - 0.2, GATE_POS.z), 2.1, 6.2, 1.8, hexRgb(0x192136), hexRgb(0x3b496b), 0, 0, 0);
  villageBodyB.addBoxPrism(new THREE.Vector3(0, gateY + 5.2, GATE_POS.z), 10.6, 1.3, 1.9, hexRgb(0x1d263e), hexRgb(0x425175), 0, 0, 0);
  // Heavy iron-chained closed gate doors
  villageBodyB.addBoxPrism(new THREE.Vector3(0, gateY, GATE_POS.z), 6.5, 5.2, 0.55, hexRgb(0x131724), hexRgb(0x283148), 0, 0, 0);
  // Perimeter village stone walls closing off the north except the broken wall + hidden arch
  villageBodyB.addBoxPrism(new THREE.Vector3(-12.5, gateY - 0.2, -14.5), 14.5, 3.2, 1.1, hexRgb(0x1b2338), hexRgb(0x364463), 0, 0, 0);
  villageBodyB.addBoxPrism(new THREE.Vector3(7.6, gateY - 0.2, -14.5), 4.6, 3.2, 1.1, hexRgb(0x1b2338), hexRgb(0x364463), 0, 0, 0);
  // Colliders for locked gate + walls
  colliders.push(rt.registerCollider([-20, gateY - 1, -15.4], [9.8, gateY + 6.5, -13.6], { surface: 'stone', tag: 'ch1-locked-gate' }));

  // Jumpable 2.2m Broken Alley Wall at (13.2, h, -7.2) — strictly calibrated to SAFE_GAP / jumpApex!
  const wallY = terrainHeight(13.2, -7.2);
  // Low waist-high rubble stepping ledge (0.62m) -> 2.2m gap -> landing stone across collapsed wall
  villageBodyB.addBoxPrism(new THREE.Vector3(13.2, wallY - 0.05, -5.8), 2.6, 0.62, 1.3, hexRgb(0x23304d), hexRgb(0x4b6391), 0, 0, 0.06);
  villageBodyB.addBoxPrism(new THREE.Vector3(13.2, wallY - 0.05, -8.5), 2.8, 0.58, 1.4, hexRgb(0x23304d), hexRgb(0x4b6391), 0, 0, -0.08);
  colliders.push(rt.registerCollider([11.8, wallY - 0.5, -6.5], [14.6, wallY + 0.62, -5.1], { surface: 'stone', tag: 'ch1-jump-takeoff' }));
  colliders.push(rt.registerCollider([11.8, wallY - 0.5, -9.2], [14.6, wallY + 0.58, -7.8], { surface: 'stone', tag: 'ch1-jump-land' }));
  // Low broken wall ridge right in the middle of the gap (0.82m tall — easily cleared by Space jumpApex 1.0m!)
  villageBodyB.addBoxPrism(new THREE.Vector3(13.2, wallY - 0.05, -7.15), 3.6, 0.78, 0.55, hexRgb(0x1b243b), hexRgb(0x394a6e), 0, 0, 0);
  colliders.push(rt.registerCollider([11.4, wallY - 0.5, -7.45], [15.0, wallY + 0.78, -6.85], { surface: 'stone', tag: 'ch1-broken-wall' }));

  // Village stone lamp posts lining the fish-tail lane (dim dying amber glow)
  const lampSpots: Array<[number, number]> = [
    [-4.6, 15.0],
    [4.6, 14.2],
    [-5.0, 5.2],
    [5.0, 3.8],
    [-4.8, -6.5],
    [11.2, -3.8],
  ];
  for (const [lx, lz] of lampSpots) {
    const ly = terrainHeight(lx, lz);
    villageBodyB.addBoxPrism(new THREE.Vector3(lx, ly - 0.05, lz), 0.28, 2.35, 0.28, hexRgb(0x192238), hexRgb(0x38496e), 0, 0, 0.2);
    villageGlowB.addBoxPrism(new THREE.Vector3(lx, ly + 2.3, lz), 0.36, 0.42, 0.36, hexRgb(0xd4944c, 0.85), hexRgb(0xffe1a8, 0.9), 0, 0, 0.2);
  }

  const villageMesh = new THREE.Mesh(villageBodyB.buildGeometry(), mats.origamiDoubleMat);
  villageMesh.castShadow = true;
  attachMeshBVH(villageMesh);
  group.add(villageMesh, new THREE.Mesh(villageGlowB.buildGeometry(), mats.glowMat));

  // 4. Organic Gnarled Misty Trees via `@dgreenheck/ez-tree` + Misty Origami Foliage Crowns
  const treeCanopyB = new OrigamiMeshBuilder();
  const treeSpots: Array<[number, number, number, number]> = [
    [-15.2, 12.0, 101, 0.28],
    [15.6, 11.2, 202, 0.27],
    [-16.0, -2.5, 303, 0.31],
    [18.2, -9.8, 404, 0.3],
    [7.2, -21.0, 505, 0.34],
    [-7.8, -22.5, 606, 0.33],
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
        radius: 1.35 + (k % 3) * 0.35,
        height: 1.15,
        points: 5,
        notch: 0.72,
        droop: 0.18,
        colApex: hexRgb(0x526991),
        colOuter: hexRgb(0x36496e),
        colNotch: hexRgb(0x23314f),
        colInner: hexRgb(0x1a243d),
        swayBase: 0.06,
        swayTip: 0.12,
      });
    }
  }
  group.add(new THREE.Mesh(treeCanopyB.buildGeometry(), mats.origamiDoubleMat));

  // 5. Hidden Ancient Vine-Covered Rune Stone Arch at ARCH_POS (13.2, h, -15.5)
  const archY = terrainHeight(ARCH_POS.x, ARCH_POS.z);
  const archBodyB = new OrigamiMeshBuilder();
  archBodyB.addBoxPrism(new THREE.Vector3(ARCH_POS.x - 2.0, archY - 0.1, ARCH_POS.z), 0.95, 4.4, 1.05, hexRgb(0x1b2644), hexRgb(0x41608e), 0, 0, 0);
  archBodyB.addBoxPrism(new THREE.Vector3(ARCH_POS.x + 2.0, archY - 0.1, ARCH_POS.z), 0.95, 4.4, 1.05, hexRgb(0x1b2644), hexRgb(0x41608e), 0, 0, 0);
  archBodyB.addBoxPrism(new THREE.Vector3(ARCH_POS.x, archY + 4.1, ARCH_POS.z), 5.4, 0.95, 1.15, hexRgb(0x213257), hexRgb(0x5282b8), 0, 0, 0);
  group.add(new THREE.Mesh(archBodyB.buildGeometry(), mats.origamiDoubleMat));

  const archGlowB = new OrigamiMeshBuilder();
  archGlowB.addBoxPrism(new THREE.Vector3(ARCH_POS.x - 1.5, archY + 1.8, ARCH_POS.z + 0.56), 0.18, 2.2, 0.08, FE_PAL.glowCyan, FE_PAL.glowPearl, 0, 0, 0);
  archGlowB.addBoxPrism(new THREE.Vector3(ARCH_POS.x + 1.5, archY + 1.8, ARCH_POS.z + 0.56), 0.18, 2.2, 0.08, FE_PAL.glowCyan, FE_PAL.glowPearl, 0, 0, 0);
  addDiamondFacet(archGlowB, new THREE.Vector3(ARCH_POS.x, archY + 4.55, ARCH_POS.z + 0.58), 0.36, 0.55, FE_PAL.glowGold, FE_PAL.glowCyan, 0);
  const archGlowMesh = new THREE.Mesh(archGlowB.buildGeometry(), mats.glowStrongMat);
  archGlowMesh.visible = false;
  group.add(archGlowMesh);

  // Withered vines veiling the hidden arch until illuminated by Echo
  const vineB = new OrigamiMeshBuilder();
  for (let i = -3; i <= 3; i++) {
    vineB.addTaperedPrism({
      start: new THREE.Vector3(ARCH_POS.x + i * 0.45, archY + 4.1, ARCH_POS.z + 0.1),
      end: new THREE.Vector3(ARCH_POS.x + i * 0.38 + Math.sin(i) * 0.2, archY + 0.15, ARCH_POS.z - 0.1),
      r0: 0.14,
      r1: 0.08,
      sides: 4,
      col0: hexRgb(0x1f2b36),
      col1: hexRgb(0x2d3f4d),
      sway1: 0.14,
    });
  }
  const vineMesh = new THREE.Mesh(vineB.buildGeometry(), mats.origamiMat);
  group.add(vineMesh);

  let archBarrier: CollisionBox | null = rt.registerCollider(
    [ARCH_POS.x - 2.2, archY, ARCH_POS.z - 0.6],
    [ARCH_POS.x + 2.2, archY + 4.5, ARCH_POS.z + 0.6],
    { surface: 'wood', tag: 'ch1-vine-barrier' },
  );
  colliders.push(archBarrier);

  // 6. Three Hidden Silver-Blue Fish Veins (visible ONLY during `沉息 · 听鱼` Pulse!)
  const veinPaths: THREE.Vector3[][] = [
    // Vein 1: Plaza Fountain -> Eastern Alley -> Old Well -> Broken Wall -> Hidden Arch
    [
      new THREE.Vector3(0, plazaY + 0.22, 4.2),
      new THREE.Vector3(4.5, terrainHeight(4.5, 2.2) + 0.22, 2.2),
      new THREE.Vector3(10.5, terrainHeight(10.5, 0.2) + 0.22, 0.2),
      new THREE.Vector3(13.2, terrainHeight(13.2, -3.5) + 0.24, -3.5),
      new THREE.Vector3(13.2, wallY + 0.95, -7.2),
      new THREE.Vector3(13.2, terrainHeight(13.2, -11.5) + 0.26, -11.5),
      new THREE.Vector3(ARCH_POS.x, archY + 1.2, ARCH_POS.z + 0.8),
    ],
    // Vein 2: Player's Porch -> Plaza -> East Alley branch
    [
      new THREE.Vector3(0, terrainHeight(0, 17.5) + 0.2, 17.5),
      new THREE.Vector3(2.8, terrainHeight(2.8, 11.0) + 0.2, 11.0),
      new THREE.Vector3(6.8, terrainHeight(6.8, 7.6) + 0.2, 7.6),
      new THREE.Vector3(13.2, wellY + 0.35, -1.5),
    ],
    // Vein 3: High floating spirit vein arching above the eastern cottage eaves straight to the Hidden Arch
    [
      new THREE.Vector3(0, plazaY + 1.8, 4.2),
      new THREE.Vector3(7.4, terrainHeight(7.4, -0.5) + 3.6, -0.5),
      new THREE.Vector3(12.6, wallY + 2.8, -7.2),
      new THREE.Vector3(ARCH_POS.x, archY + 3.4, ARCH_POS.z),
    ],
  ];

  veinPaths.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 48, idx === 0 ? 0.14 : 0.09, 6, false);
    const veinMat = new THREE.MeshBasicMaterial({
      color: idx === 2 ? 0xffe49e : 0x5cf0ff,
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

    const entId = `ch1-vein-${idx}`;
    createdEntityIds.push(entId);
    ecs.add({
      id: entId,
      tag: 'ch1',
      pulseVein: {
        mesh: veinMesh,
        baseOpacity: idx === 0 ? 0.92 : 0.72,
        phaseOffset: idx * 1.1,
      },
    });
  });

  // 7. Five Silent Grey Origami Villagers + Floating Whispers
  const villagerSpecs = [
    { id: 'v1', x: -3.8, z: 12.2, yaw: 0.9, zh: '“别再说那条鱼了……”', en: '“Stop talking about that fish…”' },
    { id: 'v2', x: 4.1, z: 9.8, yaw: -1.1, zh: '“你只是太想她了。”', en: '“You simply miss her too much.”' },
    { id: 'v3', x: -4.4, z: 2.6, yaw: 1.3, zh: '“村门已经封死了，回去吧。”', en: '“The gate is sealed. Go home.”' },
    { id: 'v4', x: 3.9, z: -1.8, yaw: -0.8, zh: '“外面的森林早已死去。”', en: '“The forest outside is already dead.”' },
    { id: 'v5', x: -2.2, z: -9.8, yaw: 0.4, zh: '“大家都在沉睡，只有你醒着吗？”', en: '“Everyone sleeps — why must you wake?”' },
  ];
  for (const vs of villagerSpecs) {
    const vy = terrainHeight(vs.x, vs.z);
    const vPos = new THREE.Vector3(vs.x, vy, vs.z);
    const vMesh = addSilentVillager(group, mats, vPos, vs.yaw);
    const entId = `ch1-villager-${vs.id}`;
    createdEntityIds.push(entId);
    ecs.add({
      id: entId,
      tag: 'ch1',
      villager: {
        id: vs.id,
        position: vPos,
        mesh: vMesh,
        whisperZh: vs.zh,
        whisperEn: vs.en,
        whispered: false,
      },
    });
  }

  // 8. Edith Finch 3D Floating Narrative Poems in the Village
  const poems = [
    {
      id: 'c1-p1',
      zh: '我的朋友都说我病了，\n但是我知道我没病，他们才是真的病了。',
      en: 'My friends all say I am ill.\nYet I know it is they who are ill.',
      pos: new THREE.Vector3(0, terrainHeight(0, 17.5) + 2.35, 17.5),
      r: 8.5,
      tint: 0xdfe9ff,
    },
    {
      id: 'c1-p2',
      zh: '我决心要踏出旅途的第一步。',
      en: 'I resolved to take the first step of my journey.',
      pos: new THREE.Vector3(0, plazaY + 2.45, 7.2),
      r: 7.5,
      tint: 0xffe8b8,
    },
    {
      id: 'c1-p3',
      zh: '正门被铁链封死……\n长按 右键 / Q「沉息」，聆听别人听不见的脉搏。',
      en: 'The main gate is chained shut…\nHold Right Click / Q to Listen for what others cannot hear.',
      pos: new THREE.Vector3(0, gateY + 2.6, -10.2),
      r: 7.5,
      tint: 0x7ef3ff,
      persist: true,
    },
    {
      id: 'c1-p4',
      zh: '脉络穿过东侧后巷与断墙，\n指向枯藤掩盖的古老石拱门。',
      en: 'The veins wind through the eastern alley and broken wall,\nto an ancient arch veiled in vines.',
      pos: new THREE.Vector3(12.2, wellY + 2.4, -2.5),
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
      poem: {
        id: p.id,
        zh: p.zh,
        en: p.en,
        position: p.pos,
        triggerRadius: p.r,
        fadeDistance: p.r + 5.5,
        tintHex: p.tint,
        requiresPulse: p.requiresPulse,
        persist: p.persist,
        revealed: false,
        dissolved: false,
        readTimer: 0,
      },
    });
  }

  // 9. Register Rune Arch Entity & Departure Completion Trigger
  let veinsDiscovered = false;
  let archOpened = false;
  let chapterDone = false;

  const archEntId = 'ch1-hidden-arch';
  createdEntityIds.push(archEntId);
  ecs.add({
    id: archEntId,
    tag: 'ch1',
    runeArch: {
      id: archEntId,
      position: new THREE.Vector3(ARCH_POS.x, archY, ARCH_POS.z),
      radius: 7.5,
      glowMesh: archGlowMesh,
      vineBarrierMesh: vineMesh,
      barrierCollider: archBarrier ?? undefined,
      lit: false,
      requiresPulseSeen: false,
    },
  });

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
        bus.emit('puzzle:progress', { chapter: 'ch1_departure', step: 'ch1Complete' });
        bus.emit('chapter:completed', { chapter: 'ch1_departure' });
      },
    },
  });

  // 10. Subtle Village Dynamic Point Lights (dim dying amber + faint arch cyan)
  mats.setGlowLight(0, new THREE.Vector3(-6.2, terrainHeight(-6.2, 16) + 2.2, 16), 0xd48e48, 0.85);
  mats.setGlowLight(1, new THREE.Vector3(6.6, terrainHeight(6.6, 5) + 2.2, 5), 0xd48e48, 0.8);
  mats.setGlowLight(2, new THREE.Vector3(0, plazaY + 1.4, 4.2), 0x58c8e8, 0.75);
  mats.setGlowLight(3, new THREE.Vector3(ARCH_POS.x, archY + 2.4, ARCH_POS.z), 0x38e8ff, 0.35);
  mats.setGlowLight(4, new THREE.Vector3(0, -100, 0), 0x000000, 0);
  mats.setGlowLight(5, new THREE.Vector3(0, -100, 0), 0x000000, 0);
  mats.setGlowLight(6, new THREE.Vector3(0, -100, 0), 0x000000, 0);
  mats.setGlowLight(7, new THREE.Vector3(0, -100, 0), 0x000000, 0);

  // 11. Walkable Colliders across village & beyond the hidden arch
  const step = 2.4;
  for (let x = -18; x <= 20; x += step) {
    for (let z = -24; z <= 25; z += step) {
      const h = terrainHeight(x, z);
      colliders.push(
        rt.registerCollider([x - step * 0.5, -1, z - step * 0.5], [x + step * 0.5, h, z + step * 0.5], {
          surface: Math.abs(x) < 4.5 ? 'stone' : 'moss',
          tag: 'ch1-ground',
        }),
      );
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
    cinematicCam: { pos: new THREE.Vector3(0, startY + 2.0, 21.0), look: new THREE.Vector3(0, plazaY + 2.5, -6) },
    waterY: null,
    terrainHeight,
    groundSurfaceAt: (x, _z) => (Math.abs(x) < 4.5 ? 'stone' : 'moss'),
    getGuideTarget: () => new THREE.Vector3(ARCH_POS.x, archY + 2.0, ARCH_POS.z),

    onEcho(origin, dir): void {
      flock.spawnEchoFish(origin, dir, veinsDiscovered ? new THREE.Vector3(ARCH_POS.x, archY + 1.8, ARCH_POS.z) : null);

      // Villagers stay silent but emit floating 3D whispers when called nearby
      for (const ent of ecs.with('villager')) {
        const v = ent.villager;
        if (!v.whispered && origin.distanceTo(v.position) < 8.0) {
          v.whispered = true;
          const wid = `ch1-whisper-${v.id}`;
          createdEntityIds.push(wid);
          ecs.add({
            id: wid,
            tag: 'ch1',
            poem: {
              id: wid,
              zh: v.whisperZh,
              en: v.whisperEn,
              position: v.position.clone().add(new THREE.Vector3(0, 2.25, 0)),
              triggerRadius: 12,
              fadeDistance: 12,
              fontSize: 0.28,
              tintHex: 0xaab7d4,
              revealed: false,
              dissolved: false,
              readTimer: 0,
            },
          });
        }
      }

      // Check Hidden Rune Arch awakening!
      if (!archOpened && origin.distanceTo(new THREE.Vector3(ARCH_POS.x, archY, ARCH_POS.z)) < 8.5) {
        archOpened = true;
        machine.send({ type: 'LIGHT_VILLAGE_ARCH' });
        archGlowMesh.visible = true;
        mats.setGlowLight(3, new THREE.Vector3(ARCH_POS.x, archY + 2.6, ARCH_POS.z), 0x38e8ff, 2.8);
        mats.triggerPulse(new THREE.Vector3(ARCH_POS.x, archY + 2.0, ARCH_POS.z));
        bus.emit('puzzle:progress', { chapter: 'ch1_departure', step: 'archOpened' });

        gsap.to(vineMesh.position, { y: 4.5, duration: 1.5, ease: 'power2.inOut', onComplete: () => { vineMesh.visible = false; } });
        gsap.to(vineMesh.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 1.5, ease: 'power2.in' });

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
        mats.setGlowLight(3, new THREE.Vector3(ARCH_POS.x, archY + 2.4, ARCH_POS.z), 0x38e8ff, 1.8);
        bus.emit('puzzle:progress', { chapter: 'ch1_departure', step: 'veinsRevealed' });
      }
    },

    update(_dt, _elapsed, _playerPos): void {
      // Nothing extra per-frame; pulse veins, poems, and flock update via shared ECS systems
    },

    dispose(): void {
      flock.clear();
      for (const b of colliders) rt.removeCollider(b);
      colliders.length = 0;
      for (const id of createdEntityIds) {
        const ent = ecs.entities.find((e) => e.id === id);
        if (ent) ecs.remove(ent);
      }
      gsap.killTweensOf(vineMesh.position);
      gsap.killTweensOf(vineMesh.scale);
      ctx.scene.remove(group);
    },
  };
}
