/**
 * Upgraded Ori x Fe Nordic Bioluminescent Origami Forest level assembler:
 *  - Real PCSS moonlight shadow frustum calibrated to valley (`syncShadow` every frame)
 *  - 26 distinct sculpted origami props (slender curved pines, twisted overhanging pines, fallen hollow log bridge,
 *    crumbling Nordic rune stone arch, drooping fairy bell-flowers, serrated multi-leaflet ferns, glowing brook reeds
 *    & cattails, berry shrubs, floating water lilies, shelf fungi, deadwood snags, fallen twigs, 5-layer ridges)
 *  - 6 living environmental interactions via `createFeInteractions`
 *
 * 《Ori × Fe》高阶北欧荧光折纸森林关卡总装器。
 */

import * as THREE from 'three';
import type { GameContext, LevelModule } from '../../../engine/core/types.js';
import { hexRgb, OrigamiMeshBuilder } from '../geo/fe-geo.js';
import { createFeMaterialSystem, type FeMaterialSystem } from '../materials/fe-materials.js';
import {
  addBerryShrub,
  addBrookReedsCluster,
  addDeadwoodSnag,
  addDroopingBellFlower,
  addFallenLogBridge,
  addFallenTwigAndLeaves,
  addSerratedFernFrond,
  addSlenderCurvedPine,
  addTwistedOverhangingPine,
  addWaterLily,
  FE_PAL,
  type PinePalette,
} from '../props/fe-props-lib.js';
import { createFeInteractions, type FeInteractionsHandle, type FloraClusterSpot } from './fe-interact.js';
import { buildFeLandmarks, type FeLandmarksHandle } from './fe-landmarks.js';
import { brookCenterX, brookHalfWidth, buildFeTerrain, feTerrainHeight, WATER_Y } from './fe-terrain.js';
import { buildFeWildlife, type FeWildlifeHandle } from './fe-wildlife.js';

export interface FeLevelModule extends LevelModule {
  materials: FeMaterialSystem;
  landmarks: FeLandmarksHandle;
  interactions: FeInteractionsHandle;
  wildlife: FeWildlifeHandle;
  triggerSing(origin: THREE.Vector3): void;
}

const CAMERA_KEEP_CLEAR: ReadonlyArray<[number, number, number]> = [
  [0, 24, 4.4],
  [0, 26, 4.4],
  [3.4, 13.5, 3.8],
  [-6.2, -1.0, 3.8],
  [4.5, -12, 4.2],
  [5.6, 5.2, 4.5], // Rune Stone Archway
];

function distToSegmentSq2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return dx * dx + dz * dz;
}

function isForestClearZone(x: number, z: number): boolean {
  if (distToSegmentSq2D(x, z, 0, 29, 0, -29) < 7.4 * 7.4) return true;
  if (distToSegmentSq2D(x, z, 3.4, 13.5, -2.5, 2.0) < 3.6 * 3.6) return true;
  if (distToSegmentSq2D(x, z, -6.2, -1.0, -14.0, -7.4) < 4.0 * 4.0) return true;
  if (distToSegmentSq2D(x, z, 4.5, -12, 0, -32) < 4.5 * 4.5) return true;
  if (Math.hypot(x, z + 32) < 11.2) return true;
  if (Math.hypot(x + 12.8, z + 6.8) < 5.8) return true;
  if (z > -20 && z < 17 && Math.abs(x - brookCenterX(z)) < 4.3) return true;
  for (const [cx, cz, cr] of CAMERA_KEEP_CLEAR) {
    if (Math.hypot(x - cx, z - cz) < cr) return true;
  }
  return false;
}

export function createFeLevel(ctx: GameContext): FeLevelModule {
  const mats = createFeMaterialSystem(ctx.renderer.getPixelRatio());
  const rng = ctx.rng.fork();

  const enforcePostConfig = (): void => {
    ctx.quality.volSteps = 0;
  };
  enforcePostConfig();

  // Swap in custom Ori x Fe twilight aurora + shooting star sky dome
  ctx.render.sky.visible = false;
  const feSkyMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mats.skyMat);
  feSkyMesh.name = 'fe-sky-dome';
  feSkyMesh.frustumCulled = false;
  feSkyMesh.renderOrder = -999;
  feSkyMesh.matrixAutoUpdate = false;
  ctx.scene.add(feSkyMesh);

  // Align sun directional light & shadow frustum cleanly to mats.moonDir so real tree canopy shadows fall across the valley
  const sun = ctx.render.sun;
  sun.color.setHex(0x8ed4ff);
  sun.intensity = 1.65;
  sun.target.position.set(0, 0, -4);
  sun.position.copy(sun.target.position).addScaledVector(mats.moonDir, 68);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46;
  sun.shadow.camera.bottom = -46;
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 148;
  sun.shadow.camera.updateProjectionMatrix();
  sun.updateMatrixWorld(true);
  sun.target.updateMatrixWorld(true);

  ctx.scene.environmentIntensity = 0.18;
  Object.assign(ctx.render.tune, {
    bloom: 0.175,
    bloomMix: 0.72,
    streak: 0.045,
    streakThreshold: 1.48,
    flare: 0,
    dirt: 0.032,
    vignette: 0.34,
    grain: 0.012,
    key: 0.132,
    minExposure: 0.86,
    maxExposure: 1.55,
    agxMix: 0.36,
  });
  ctx.render.post.saturation = 1.16;

  const worldGroup = new THREE.Group();
  worldGroup.name = 'fe-world';
  ctx.scene.add(worldGroup);

  // 1. Valley Terrain, Submerged Pebbles, Translucent Brook & Stepping Stones
  const terrain = buildFeTerrain(ctx, mats);
  worldGroup.add(terrain.group);

  // 2. Hero Landmarks (Ori Spirit Tree, Rune Stone Arch, 12 Blooming Buds, Silent Ones, 11 Birds)
  const landmarks = buildFeLandmarks(ctx, mats);
  worldGroup.add(landmarks.group);

  // 3. Dense 4-Layer Origami Forest + Narrative Props (Fallen Log Bridge, Twisted Pines, Deadwood, Shelf Fungi)
  const nearForestB = new OrigamiMeshBuilder();
  const farForestB = new OrigamiMeshBuilder();
  const propGlowB = new OrigamiMeshBuilder();
  const pinePositions: THREE.Vector3[] = [];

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

  // Moss-draped fallen hollow log bridge spanning diagonally across the dark sapphire brook
  addFallenLogBridge(nearForestB, propGlowB, terrain.logBridgeStart, terrain.logBridgeEnd, rng);

  // Twisted overhanging pines gracefully framing the brook & arrival overlook
  addTwistedOverhangingPine(nearForestB, -6.4, feTerrainHeight(-6.4, 17.5), 17.5, 0.9, -0.3, 10.5, rng);
  addTwistedOverhangingPine(nearForestB, 7.6, feTerrainHeight(7.6, 13.5), 13.5, -0.85, -0.35, 9.8, rng);
  addTwistedOverhangingPine(nearForestB, -7.2, feTerrainHeight(-7.2, -11.5), -11.5, 0.85, 0.25, 11.2, rng);

  // Silvery deadwood snags adding organic age to the forest edges
  addDeadwoodSnag(nearForestB, -8.8, feTerrainHeight(-8.8, 12.2), 12.2, 4.6, 0.8);
  addDeadwoodSnag(nearForestB, 9.8, feTerrainHeight(9.8, -1.8), -1.8, 5.2, -1.2);
  addDeadwoodSnag(nearForestB, -10.5, feTerrainHeight(-10.5, -16.5), -16.5, 4.2, 2.1);

  // Hero framing slender curved pines on Arrival Ridge flanks
  const heroFrameTrees: Array<[number, number, number, number]> = [
    [-6.6, 21.8, 14.2, 0.06],
    [6.5, 21.2, 14.8, -0.05],
    [-9.5, 16.5, 17.6, 0.04],
    [9.4, 15.8, 17.0, -0.06],
    [-11.8, 9.5, 19.5, 0.05],
    [11.6, 8.8, 18.6, -0.04],
    [-13.6, 1.5, 16.2, 0.03],
    [13.8, -2.0, 18.0, -0.05],
    [-13.2, -18.5, 19.5, 0.04],
    [13.5, -19.5, 19.0, -0.04],
  ];
  for (const [tx, tz, th, cx] of heroFrameTrees) {
    const ty = feTerrainHeight(tx, tz) - 0.18;
    addSlenderCurvedPine(nearForestB, propGlowB, tx, ty, tz, th, cx, rng.range(-0.04, 0.04), nearPal, rng);
    pinePositions.push(new THREE.Vector3(tx, ty, tz));
  }

  // Valley Mid-Ground & Understory Slender Pines (~310 trees)
  let nearCount = 0;
  let attempts = 0;
  while (nearCount < 310 && attempts < 2900) {
    attempts++;
    const x = rng.range(-38, 38);
    const z = rng.range(-44, 38);
    if (isForestClearZone(x, z)) continue;
    const h = rng() < 0.24 ? rng.range(3.0, 5.6) : rng.range(8.5, 19.5);
    const ty = feTerrainHeight(x, z) - 0.18;
    addSlenderCurvedPine(nearForestB, propGlowB, x, ty, z, h, rng.range(-0.08, 0.08), rng.range(-0.07, 0.07), nearPal, rng);
    if (h > 7) pinePositions.push(new THREE.Vector3(x, ty, z));
    nearCount++;
  }

  // Distant 5-Layer Ridge Sawtooth Silhouette Pines (~360 trees on outer hills)
  let farCount = 0;
  let farAttempts = 0;
  while (farCount < 360 && farAttempts < 2600) {
    farAttempts++;
    const ang = rng.range(0, Math.PI * 2);
    const rad = rng.range(39, 104);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad - 8;
    if (z < -42 && Math.abs(x) < 14) continue;
    if (Math.abs(x) < 35 && z > -40 && z < 35) continue;
    const h = rng.range(12, 25);
    const ty = feTerrainHeight(x, z) - 0.22;
    addSlenderCurvedPine(farForestB, null, x, ty, z, h, rng.range(-0.04, 0.04), rng.range(-0.04, 0.04), farPal, rng, 1.12);
    farCount++;
  }

  // Layered Mossy Origami Boulders & Framing Ridge Ledges
  const rockBot = hexRgb(0x0c102e);
  const rockTop = hexRgb(0x214a6e);
  // Foreground ridge flanking boulders framing Arrival Ridge corners
  nearForestB.addRockFacet({ center: new THREE.Vector3(-4.4, feTerrainHeight(-4.4, 21.4) + 0.25, 21.4), rx: 1.55, ry: 0.72, rz: 1.15, detail: 1, colBottom: rockBot, colTop: FE_PAL.mossJade, rng });
  nearForestB.addRockFacet({ center: new THREE.Vector3(4.6, feTerrainHeight(4.6, 20.6) + 0.22, 20.6), rx: 1.45, ry: 0.68, rz: 1.1, detail: 1, colBottom: rockBot, colTop: FE_PAL.mossJade, rng });

  for (let i = 0; i < 42; i++) {
    const z = rng.range(-24, 22);
    const side = i % 2 === 0 ? -1 : 1;
    const bx = brookCenterX(z) + side * rng.range(2.8, 12.5);
    if (
      Math.hypot(bx, z - 25) < 3.8 ||
      Math.hypot(bx + 12.8, z + 6.8) < 3.4 ||
      distToSegmentSq2D(bx, z, -6.8, -2.2, -14.0, -7.4) < 3.2 * 3.2
    ) continue;
    const ry = rng.range(0.32, 0.92);
    nearForestB.addRockFacet({
      center: new THREE.Vector3(bx, feTerrainHeight(bx, z) + ry * 0.32, z),
      rx: rng.range(0.55, 1.4),
      ry,
      rz: rng.range(0.55, 1.4),
      detail: 1,
      colBottom: rockBot,
      colTop: i % 3 === 0 ? FE_PAL.mossJade : rockTop,
      rng,
    });
  }

  const nearForestMesh = new THREE.Mesh(nearForestB.buildGeometry(), mats.origamiMat);
  nearForestMesh.castShadow = true;
  worldGroup.add(
    nearForestMesh,
    new THREE.Mesh(farForestB.buildGeometry(), mats.origamiMat),
    new THREE.Mesh(propGlowB.buildGeometry(), mats.glowMat),
  );

  // 4. Lush Understory Flora: Serrated Ferns, Brook Reeds & Cattails, Berry Shrubs, Drooping Bell-Flowers, Water Lilies, Mushrooms, Twigs
  const floraBodyB = new OrigamiMeshBuilder();
  const floraGlowB = new OrigamiMeshBuilder();
  const floraStrongB = new OrigamiMeshBuilder();
  const floraSpots: FloraClusterSpot[] = [];

  // 150 clusters of multi-leaflet serrated origami ferns (600+ fronds!)
  for (let i = 0; i < 150; i++) {
    const z = rng.range(-30, 26);
    const x = i < 75 ? brookCenterX(z) + (i % 2 === 0 ? -1 : 1) * rng.range(2.4, 7.6) : rng.range(-21, 21);
    const y = feTerrainHeight(x, z);
    if (y < WATER_Y + 0.06) continue;
    floraSpots.push({ x, y, z, radius: 0.95, glowing: false, r: 0.25, g: 0.88, b: 1.05, cooldown: 0 });
    const fronds = 3 + (i % 3);
    for (let f = 0; f < fronds; f++) {
      addSerratedFernFrond(
        floraBodyB,
        new THREE.Vector3(x, y - 0.03, z),
        (f / fronds) * Math.PI * 2 + rng() * 0.5,
        rng.range(0.65, 1.25),
        rng.range(0.32, 0.62),
      );
    }
  }

  // 34 dense clusters of glowing Brook Reeds & Cattails hugging the water banks
  for (let i = 0; i < 34; i++) {
    const z = -15 + (i / 33) * 30;
    const side = i % 2 === 0 ? -1 : 1;
    const x = brookCenterX(z) + side * (brookHalfWidth(z) * rng.range(0.88, 1.22));
    const y = feTerrainHeight(x, z);
    floraSpots.push({ x, y: Math.max(y, WATER_Y), z, radius: 0.9, glowing: true, r: 0.35, g: 0.96, b: 1.15, cooldown: 0 });
    addBrookReedsCluster(floraBodyB, floraGlowB, new THREE.Vector3(x, Math.max(y, WATER_Y - 0.04), z), 7 + (i % 4), rng);
  }

  // 32 low Bioluminescent Berry Shrubs filling ground-to-canopy gaps around rocks, arch & roots
  for (let i = 0; i < 32; i++) {
    const z = rng.range(-26, 22);
    const side = i % 2 === 0 ? -1 : 1;
    const x = i < 16 ? brookCenterX(z) + side * rng.range(3.6, 8.8) : rng.range(-18, 18);
    if (Math.hypot(x, z - 25) < 4.0) continue;
    const y = feTerrainHeight(x, z);
    if (y < WATER_Y + 0.14) continue;
    const rad = rng.range(0.62, 1.15);
    floraSpots.push({ x, y, z, radius: rad + 0.25, glowing: true, r: 0.45, g: 0.96, b: 1.15, cooldown: 0 });
    addBerryShrub(floraBodyB, floraStrongB, new THREE.Vector3(x, y - 0.04, z), rad, rng);
  }

  // 28 Gracefully Drooping Fairy Bell-Flowers along ridge, brook & arch
  const bellPresets: Array<[number, number, boolean]> = [
    [-2.8, 21.8, false],
    [2.9, 21.4, true],
    [-1.9, 18.6, true],
    [3.2, 17.5, false],
    [-2.4, 11.4, false],
    [2.2, 10.6, true],
    [-1.4, 6.4, true],
    [4.4, 6.2, false],
    [6.8, 4.4, true],
    [-3.1, 2.2, false],
    [1.8, 0.6, true],
    [-2.4, -3.5, false],
    [3.2, -6.2, true],
    [-4.2, -11.0, false],
    [4.2, -15.5, true],
    [-4.5, -22.5, false],
  ];
  for (let i = 0; i < 28; i++) {
    const preset = bellPresets[i];
    const x = preset ? preset[0] : rng.range(-15, 15);
    const z = preset ? preset[1] : rng.range(-25, 20);
    if (Math.hypot(x + 6.8, z + 2.2) < 2.6 || Math.hypot(x - 3.4, z - 13.8) < 2.4) continue;
    const y = feTerrainHeight(x, z);
    if (y < WATER_Y + 0.1) continue;
    const isMag = preset ? preset[2] : i % 3 === 0;
    floraSpots.push({
      x,
      y,
      z,
      radius: 0.78,
      glowing: true,
      r: isMag ? 1.15 : 0.35,
      g: isMag ? 0.38 : 0.98,
      b: isMag ? 0.95 : 1.18,
      cooldown: 0,
    });
    addDroopingBellFlower(floraBodyB, floraStrongB, new THREE.Vector3(x, y - 0.04, z), rng() * Math.PI * 2, rng.range(0.75, 1.25), isMag);
  }

  // 16 Floating Glowing Water Lilies resting gently on quiet brook pools
  for (let i = 0; i < 16; i++) {
    const z = -15 + (i / 15) * 28 + rng.range(-0.5, 0.5);
    if (Math.abs(z - 8.0) < 1.6 || Math.abs(z - 1.5) < 1.1) continue;
    const x = brookCenterX(z) + rng.range(-1.4, 1.4);
    addWaterLily(floraBodyB, floraGlowB, x, WATER_Y, z, rng.range(0.28, 0.48), rng() * Math.PI * 2);
  }

  // 46 Bioluminescent Mushroom Clusters
  for (let i = 0; i < 46; i++) {
    const z = rng.range(-28, 24);
    const x = i < 18 ? brookCenterX(z) + (i % 2 === 0 ? -1 : 1) * rng.range(2.5, 4.8) : rng.range(-18, 18);
    const y = feTerrainHeight(x, z);
    if (y < WATER_Y + 0.08) continue;
    const count = 3 + (i % 3);
    for (let m = 0; m < count; m++) {
      const mx = x + rng.range(-0.42, 0.42);
      const mz = z + rng.range(-0.42, 0.42);
      const my = feTerrainHeight(mx, mz);
      const mh = rng.range(0.18, 0.44);
      const rad = rng.range(0.14, 0.3);
      const capPos = new THREE.Vector3(mx, my + mh, mz);
      const gillCol = (i + m) % 3 === 0 ? FE_PAL.glowGold : FE_PAL.glowCyan;
      floraGlowB.addTaperedPrism({ start: new THREE.Vector3(mx, my - 0.03, mz), end: capPos, r0: rad * 0.22, r1: rad * 0.16, sides: 4, col0: gillCol, col1: gillCol });
      floraBodyB.addOrigamiCrownTier({ center: capPos, radius: rad, height: rad * 0.62, points: 5, notch: 0.82, droop: rad * 0.14, colApex: FE_PAL.mushCapTop, colOuter: FE_PAL.mushCapTop, colNotch: FE_PAL.mushCapBot, colInner: gillCol });
    }
  }

  // 45 Scattered Fallen Twigs & Glowing Leaf Litter
  for (let i = 0; i < 45; i++) {
    const x = rng.range(-20, 20);
    const z = rng.range(-28, 24);
    const y = feTerrainHeight(x, z);
    if (y < WATER_Y + 0.12) continue;
    addFallenTwigAndLeaves(floraBodyB, floraGlowB, new THREE.Vector3(x, y, z), rng() * Math.PI * 2);
  }

  worldGroup.add(
    new THREE.Mesh(floraBodyB.buildGeometry(), mats.origamiDoubleMat),
    new THREE.Mesh(floraGlowB.buildGeometry(), mats.glowMat),
    new THREE.Mesh(floraStrongB.buildGeometry(), mats.glowStrongMat),
  );

  // 5. Scene-Anchored Ecological Particle Pockets (~1,050 motes with natural density contrast — no uniform box fog!)
  const sporePts: Array<[number, number, number, [number, number, number], number]> = [];
  const pushSpore = (x: number, y: number, z: number, c: [number, number, number], sz: number): void => {
    sporePts.push([x, y, z, c, sz]);
  };

  // Pocket A: Giant Spirit Tree Rising Spirit Stream & Lantern Cascade (340 motes)
  for (let i = 0; i < 340; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = i < 160 ? rng.range(1.2, 6.2) : rng.range(4.5, 13.5);
    const sx = Math.cos(ang) * rad;
    const sz = -32 + Math.sin(ang) * rad;
    const sy = feTerrainHeight(sx, sz) + (i < 160 ? rng.range(0.8, 17.5) : rng.range(6.0, 21.0));
    const c = i % 5 === 0 ? FE_PAL.glowGold : i % 6 === 0 ? FE_PAL.glowMagenta : i % 2 === 0 ? FE_PAL.glowPearl : FE_PAL.glowCyan;
    pushSpore(sx, sy, sz, c, rng.range(0.75, 1.65));
  }

  // Pocket B: Sapphire Brook Hovering Firefly Mist (220 motes clinging low over water & lilies)
  for (let i = 0; i < 220; i++) {
    const sz = rng.range(-16, 15);
    const sx = brookCenterX(sz) + rng.range(-3.2, 3.2);
    const sy = WATER_Y + rng.range(0.25, 1.85);
    const c = i % 4 === 0 ? FE_PAL.glowGold : i % 2 === 0 ? FE_PAL.glowPearl : FE_PAL.glowCyan;
    pushSpore(sx, sy, sz, c, rng.range(0.65, 1.35));
  }

  // Pocket C: Nordic Rune Stone Archway & Resonance Totem Magic Dust (160 motes)
  for (let i = 0; i < 160; i++) {
    const node = landmarks.runeNodes[i % landmarks.runeNodes.length];
    const ang = rng() * Math.PI * 2;
    const rad = node.isArch ? rng.range(0.4, 3.4) : rng.range(0.3, 1.9);
    const sx = node.pos.x + Math.cos(ang) * rad;
    const sz = node.pos.z + Math.sin(ang) * rad;
    const sy = node.pos.y + rng.range(-1.1, 2.2);
    pushSpore(sx, sy, sz, i % 3 === 0 ? FE_PAL.glowGold : FE_PAL.glowCyan, rng.range(0.65, 1.35));
  }

  // Pocket D: Bell-Flower & Glowing Shrub Pollen Halos (210 motes hovering directly above glowing flora!)
  const glowingFlora = floraSpots.filter((f) => f.glowing);
  for (let i = 0; i < 210 && glowingFlora.length > 0; i++) {
    const fl = glowingFlora[i % glowingFlora.length];
    const sx = fl.x + rng.range(-0.95, 0.95);
    const sz = fl.z + rng.range(-0.95, 0.95);
    const sy = fl.y + rng.range(0.4, 1.9);
    pushSpore(sx, sy, sz, [fl.r, fl.g, fl.b], rng.range(0.55, 1.15));
  }

  // Pocket E: Silent Ones Watchpost Crimson Embers & Dark Ash (120 motes ONLY around crystal snare & sentinels)
  for (let i = 0; i < 120; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = rng.range(0.4, 5.8);
    const sx = landmarks.sentinelCenter.x + Math.cos(ang) * rad;
    const sz = landmarks.sentinelCenter.z + Math.sin(ang) * rad;
    const sy = feTerrainHeight(sx, sz) + rng.range(0.3, 5.2);
    pushSpore(sx, sy, sz, i % 3 === 0 ? FE_PAL.glowGold : FE_PAL.glowCrimson, rng.range(0.7, 1.4));
  }

  const SPORE_COUNT = sporePts.length;
  const sPos = new Float32Array(SPORE_COUNT * 3);
  const sCol = new Float32Array(SPORE_COUNT * 3);
  const sPhase = new Float32Array(SPORE_COUNT);
  const sSize = new Float32Array(SPORE_COUNT);
  for (let i = 0; i < SPORE_COUNT; i++) {
    const [sx, sy, sz, c, szVal] = sporePts[i];
    sPos[i * 3] = sx;
    sPos[i * 3 + 1] = sy;
    sPos[i * 3 + 2] = sz;
    sCol[i * 3] = c[0];
    sCol[i * 3 + 1] = c[1];
    sCol[i * 3 + 2] = c[2];
    sPhase[i] = rng();
    sSize[i] = szVal;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sporeGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
  sporeGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  sporeGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  const spores = new THREE.Points(sporeGeo, mats.sporeMat);
  spores.name = 'fe-spores';
  spores.frustumCulled = false;
  worldGroup.add(spores);

  // 6. 5 Soft Drifting Valley Mist Curtains
  const mistSpots: Array<[number, number, number, number]> = [
    [0, 1.8, 10, 16],
    [-4, 1.7, -4, 18],
    [4, 2.1, -16, 20],
    [-12, 2.2, -9, 14],
    [0, 3.2, -28, 22],
  ];
  for (const [mx, my, mz, r] of mistSpots) {
    const mGeo = new THREE.CylinderGeometry(r, r * 1.15, 3.6, 20, 1, true);
    const mCol = new Float32Array(mGeo.attributes.position.count * 3);
    for (let k = 0; k < mGeo.attributes.position.count; k++) {
      mCol[k * 3] = 0.22;
      mCol[k * 3 + 1] = 0.58;
      mCol[k * 3 + 2] = 0.96;
    }
    mGeo.setAttribute('aColor', new THREE.BufferAttribute(mCol, 3));
    const mMesh = new THREE.Mesh(mGeo, mats.mistMat);
    mMesh.position.set(mx, my, mz);
    worldGroup.add(mMesh);
  }

  // 7. 8 Tuned Ori x Fe Dynamic Bioluminescent Point Lights
  mats.setGlowLight(0, new THREE.Vector3(0, feTerrainHeight(0, -32) + 4.4, -30.5), 0xffe07d, 2.4); // Spirit Tree golden-white heart
  mats.setGlowLight(1, new THREE.Vector3(0, feTerrainHeight(0, -32) + 13.5, -31), 0x4af2ff, 2.5); // Spirit Tree pearl-cyan canopy
  mats.setGlowLight(2, new THREE.Vector3(0.4, feTerrainHeight(0.4, 21) + 1.4, 21), 0x38d8ff, 1.25); // Arrival ridge cool cyan glow
  mats.setGlowLight(3, new THREE.Vector3(5.6, feTerrainHeight(5.6, 5.2) + 2.4, 5.2), 0x26f0ff, 1.85); // Nordic Rune Stone Archway
  mats.setGlowLight(4, new THREE.Vector3(-14.6, feTerrainHeight(-14.6, -7.2) + 2.8, -7.2), 0xff4218, 2.2); // Silent One watchpost crimson eye
  mats.setGlowLight(5, new THREE.Vector3(-11.8, feTerrainHeight(-11.8, -6.4) + 1.4, -6.4), 0xffcf46, 1.65); // Trapped golden Spirit Wisp
  mats.setGlowLight(6, new THREE.Vector3(brookCenterX(8), 1.3, 8), 0x26ecff, 1.4); // Fallen log bridge brook glow
  mats.setGlowLight(7, new THREE.Vector3(15.4, feTerrainHeight(15.4, -15.5) + 2.8, -15.5), 0xff481c, 1.5); // North-east sentinel eye

  // 8. Real Planar Mirror Reflection Pre-Pass for the Sapphire Brook (Spirit Tree, Arch, Pines, Moon & Aurora!)
  const reflCam = new THREE.PerspectiveCamera();
  reflCam.layers.set(0);
  const reflTarget = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
    depthBuffer: true,
    samples: 0,
  });
  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const rotMat = new THREE.Matrix4();
  const bufSize = new THREE.Vector2();
  const clipPlane = new THREE.Plane();
  const clipVec = new THREE.Vector4();
  const cornerVec = new THREE.Vector4();
  const reflMatrix = new THREE.Matrix4();
  const texBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  if (ctx.render?.addPrePass) {
    ctx.render.addPrePass((renderer, _scene, mainCam) => {
      const scale = Math.max(0.35, ctx.quality?.planar || 0.5);
      camPos.setFromMatrixPosition(mainCam.matrixWorld);
      if (camPos.y <= WATER_Y + 0.03) {
        mats.setReflection(null, null, false);
        return;
      }
      const res = ctx.render?.resolution;
      if (res && res.x > 8) bufSize.copy(res);
      else renderer.getDrawingBufferSize(bufSize);

      const w = Math.max(96, Math.round((bufSize.x * scale) / 16) * 16);
      const h = Math.max(54, Math.round((bufSize.y * scale) / 8) * 8);
      if (reflTarget.width !== w || reflTarget.height !== h) reflTarget.setSize(w, h);

      rotMat.extractRotation(mainCam.matrixWorld);
      lookPos.set(0, 0, -1).applyMatrix4(rotMat).add(camPos);
      reflCam.position.set(camPos.x, 2 * WATER_Y - camPos.y, camPos.z);
      reflCam.up.set(0, 1, 0).applyMatrix4(rotMat);
      reflCam.up.y = -reflCam.up.y;
      lookPos.y = 2 * WATER_Y - lookPos.y;
      reflCam.lookAt(lookPos);
      reflCam.near = mainCam.near;
      reflCam.far = mainCam.far;
      reflCam.updateMatrixWorld(true);
      reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
      reflCam.projectionMatrix.copy(mainCam.projectionMatrix);
      reflMatrix.copy(texBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);

      // Oblique near-plane clip at y = WATER_Y so submerged geometry doesn't leak into mirror reflection
      clipPlane.normal.set(0, 1, 0);
      clipPlane.constant = -WATER_Y + 0.01;
      clipPlane.applyMatrix4(reflCam.matrixWorldInverse);
      clipVec.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);
      const m = reflCam.projectionMatrix.elements;
      cornerVec.x = (Math.sign(clipVec.x) + m[8]) / m[0];
      cornerVec.y = (Math.sign(clipVec.y) + m[9]) / m[5];
      cornerVec.z = -1;
      cornerVec.w = (1 + m[10]) / m[14];
      clipVec.multiplyScalar(2 / clipVec.dot(cornerVec));
      m[2] = clipVec.x;
      m[6] = clipVec.y;
      m[10] = clipVec.z + 1;
      m[14] = clipVec.w;
      reflCam.projectionMatrixInverse.copy(reflCam.projectionMatrix).invert();

      const wasVis = terrain.waterMesh.visible;
      terrain.waterMesh.visible = false;
      try {
        ctx.render.renderWorld(reflCam, reflTarget);
      } finally {
        terrain.waterMesh.visible = wasVis;
      }
      mats.setReflection(reflTarget.texture, reflMatrix, true);
    });
  }

  // 9. Living Tactile Environmental Interactions System
  const interactions = createFeInteractions(
    ctx,
    mats,
    landmarks,
    pinePositions,
    floraSpots,
    terrain.steppingStones,
    terrain.logBridgeStart,
    terrain.logBridgeEnd,
  );
  worldGroup.add(interactions.group);

  // 10. Ambient Origami Wildlife (14 Brook Dragonflies, 12 Luminous Moths, 8 Underwater Spirit Fish)
  const mothAnchors: THREE.Vector3[] = [
    landmarks.archPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    new THREE.Vector3(-2.6, feTerrainHeight(-2.6, 21.0), 21.0),
    new THREE.Vector3(2.8, feTerrainHeight(2.8, 19.5), 19.5),
    new THREE.Vector3(2.2, feTerrainHeight(2.2, 10.6), 10.6),
    new THREE.Vector3(-2.4, feTerrainHeight(-2.4, 11.4), 11.4),
    new THREE.Vector3(0, feTerrainHeight(0, -27) + 1.5, -27),
  ];
  const wildlife = buildFeWildlife(ctx, mats, mothAnchors);
  worldGroup.add(wildlife.group);

  const playerStartPos = new THREE.Vector3(0, feTerrainHeight(0, 25), 25);
  const zeroVel = new THREE.Vector3();

  return {
    materials: mats,
    landmarks,
    interactions,
    wildlife,
    triggerSing(origin: THREE.Vector3): void {
      interactions.triggerSing(origin);
      wildlife.onSing(origin);
    },
    playerStart: { pos: playerStartPos, yaw: 0 },
    objectives: [],
    enemySpawns: [],
    zones: [],
    interiorBoxes: [],
    cinematicPath: [
      { pos: [0, 3.8, 24], look: [0, 5.2, -24] },
      { pos: [3.4, 1.6, 13.5], look: [-2.5, 0.9, 2.0] },
      { pos: [-6.2, 2.2, -1.0], look: [-14.0, 2.2, -7.4] },
      { pos: [4.5, 2.2, -12], look: [0, 12.5, -32] },
    ],
    extraction: { pos: new THREE.Vector3(0, feTerrainHeight(0, -30), -30), radius: 3 },
    groundSurfaceAt: (x: number, z: number) =>
      z > -19 && z < 16.5 && Math.abs(x - brookCenterX(z)) < brookHalfWidth(z) ? 'water' : 'moss',
    update(dt: number): void {
      enforcePostConfig();
      const t = ctx.time.t;
      mats.syncShadow(ctx.render.sun);
      mats.update(dt, t);
      const pPos = ctx.player?.pos || playerStartPos;
      const pVel = ctx.player?.vel || zeroVel;
      const onGround = ctx.player?.onGround ?? true;
      landmarks.update(dt, t, pPos);
      interactions.update(dt, t, pPos, pVel, onGround);
      wildlife.update(dt, t, pPos);
    },
  };
}

export async function showcaseFeLevel(ctx: GameContext) {
  createFeLevel(ctx);
  return {
    cam: [0, 3.8, 24] as [number, number, number],
    target: [0, 5.2, -24] as [number, number, number],
  };
}
