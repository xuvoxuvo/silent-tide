/**
 * Ori x Fe hero landmarks & interactive living entities:
 *  - 30m Ori-inspired Silver-Cyan Luminous Spirit Tree (S-curve gnarled branches, glowing translucent foliage,
 *    44 draped beaded lantern-vines, golden-white Spirit Heart, 4 diagonal volumetric moonbeams)
 *  - Ancient Crumbling Nordic Rune Stone Archway (with reactive glowing runes awakened by singing!)
 *  - 12 Interactive Unfolding Spirit Flower Buds (bloom open smoothly when hit by resonance wave!)
 *  - 8 Resonance Totem Monoliths (sequential harmonic glow + chime on sing!)
 *  - 3 Animated Silent Ones (smooth player-tracking crimson cyclops gaze!) + Obsidian Snare Cage + Golden Stag Wisp
 *  - 6 Circling + 5 Perched Origami Spirit Birds (perched birds dramatically flush into flight on sing/approach!)
 *
 * 《Ori × Fe》核心地标与动态活物模块。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder, type RgbTriple } from '../geo/fe-geo.js';
import type { FeMaterialSystem } from '../materials/fe-materials.js';
import { addCorruptedTotemRuin, addRuneStoneArchway, FE_PAL } from '../props/fe-props-lib.js';
import { feTerrainHeight } from './fe-terrain.js';

export interface AnimatedBird {
  pivot: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  perched: boolean;
  perchPos: THREE.Vector3;
  flushT: number;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  speed: number;
  phase: number;
}

export interface AnimatedSentinel {
  group: THREE.Group;
  headGroup: THREE.Group;
  pos: THREE.Vector3;
  baseY: number;
  baseYaw: number;
  phase: number;
}

export interface InteractiveBud {
  pos: THREE.Vector3;
  petals: THREE.Group[];
  bloom: number;
  targetBloom: number;
  glowTimer: number;
  mat: THREE.ShaderMaterial;
}

export interface InteractiveRuneNode {
  pos: THREE.Vector3;
  mat: THREE.ShaderMaterial;
  energy: number;
  isArch?: boolean;
}

export interface FeLandmarksHandle {
  group: THREE.Group;
  archPos: THREE.Vector3;
  sentinelCenter: THREE.Vector3;
  buds: InteractiveBud[];
  runeNodes: InteractiveRuneNode[];
  birds: AnimatedBird[];
  flushBirdsNear(origin: THREE.Vector3, radius: number): number;
  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void;
}

export function buildFeLandmarks(ctx: GameContext, mats: FeMaterialSystem): FeLandmarksHandle {
  const group = new THREE.Group();
  group.name = 'fe-landmarks';
  const rng = ctx.rng.fork();

  const solidB = new OrigamiMeshBuilder();
  const glowB = new OrigamiMeshBuilder();
  const glowStrongB = new OrigamiMeshBuilder();

  // =====================================================================
  // 1. Ori-Inspired 30m Luminous Silver-Cyan Spirit Tree at (0, y, -32)
  // =====================================================================
  const treeX = 0;
  const treeZ = -32;
  const treeY = feTerrainHeight(treeX, treeZ);
  const treeBase = new THREE.Vector3(treeX, treeY - 0.35, treeZ);

  const spiritBarkBase: RgbTriple = hexRgb(0x1b264e);
  const spiritBarkMid: RgbTriple = hexRgb(0x476fa0);
  const spiritBarkSilver: RgbTriple = hexRgb(0x88c8ea);
  const spiritLeafInner: RgbTriple = hexRgb(0x1f5682);
  const spiritLeafOuter: RgbTriple = hexRgb(0x52c6e8);
  const spiritLeafPearl: RgbTriple = hexRgb(0xb8f4ff);

  // Sweeping luminous buttress roots gripping sanctuary stones
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.18;
    const mid = new THREE.Vector3(treeBase.x + Math.cos(ang) * 2.4, treeBase.y + 3.4, treeBase.z + Math.sin(ang) * 2.4);
    const foot = new THREE.Vector3(
      treeBase.x + Math.cos(ang) * 6.4,
      feTerrainHeight(treeBase.x + Math.cos(ang) * 6.4, treeBase.z + Math.sin(ang) * 6.4) - 0.35,
      treeBase.z + Math.sin(ang) * 6.4,
    );
    solidB.addTaperedPrism({ start: foot, end: mid, r0: 0.92, r1: 0.68, sides: 6, col0: spiritBarkBase, col1: spiritBarkMid, twist: 0.25, rng, jitter: 0.12 });
    solidB.addTaperedPrism({
      start: mid,
      end: new THREE.Vector3(treeBase.x + Math.cos(ang) * 0.72, treeBase.y + 7.2, treeBase.z + Math.sin(ang) * 0.72),
      r0: 0.68,
      r1: 1.0,
      sides: 6,
      col0: spiritBarkMid,
      col1: spiritBarkSilver,
    });
  }

  // Graceful spiraling pale silver-blue trunk rising 24m
  const trunkPts = [
    new THREE.Vector3(treeBase.x, treeBase.y, treeBase.z),
    new THREE.Vector3(treeBase.x - 0.65, treeBase.y + 5.8, treeBase.z + 0.45),
    new THREE.Vector3(treeBase.x + 0.75, treeBase.y + 12.2, treeBase.z - 0.35),
    new THREE.Vector3(treeBase.x - 0.25, treeBase.y + 18.2, treeBase.z + 0.15),
    new THREE.Vector3(treeBase.x, treeBase.y + 23.8, treeBase.z),
  ];
  const trunkR = [2.25, 1.68, 1.24, 0.82, 0.34];
  for (let s = 0; s < trunkPts.length - 1; s++) {
    solidB.addTaperedPrism({
      start: trunkPts[s],
      end: trunkPts[s + 1],
      r0: trunkR[s],
      r1: trunkR[s + 1],
      sides: 8,
      col0: lerpRgb(spiritBarkBase, spiritBarkMid, s / 4),
      col1: lerpRgb(spiritBarkMid, spiritBarkSilver, (s + 1) / 4),
      twist: 0.32,
      rng,
      jitter: 0.08,
    });
  }

  // 9 sweeping S-curve reaching limbs + translucent luminous foliage + 44 beaded hanging lantern-vines
  for (let b = 0; b < 9; b++) {
    const ang = (b / 9) * Math.PI * 2 + 0.22;
    const hStart = treeBase.y + 11.4 + (b % 3) * 2.4;
    const reach = 10.2 + (b % 3) * 2.2;
    const p0 = new THREE.Vector3(treeBase.x + Math.cos(ang) * 0.75, hStart, treeBase.z + Math.sin(ang) * 0.75);
    const p1 = new THREE.Vector3(treeBase.x + Math.cos(ang - 0.18) * reach * 0.45, hStart + 2.4, treeBase.z + Math.sin(ang - 0.18) * reach * 0.45);
    const p2 = new THREE.Vector3(treeBase.x + Math.cos(ang + 0.12) * reach * 0.82, hStart + 5.1, treeBase.z + Math.sin(ang + 0.12) * reach * 0.82);
    const p3 = new THREE.Vector3(treeBase.x + Math.cos(ang) * reach, hStart + 7.4 + (b % 2) * 1.2, treeBase.z + Math.sin(ang) * reach);

    solidB.addTaperedPrism({ start: p0, end: p1, r0: 0.62, r1: 0.42, sides: 6, col0: spiritBarkMid, col1: spiritBarkSilver, sway0: 0.04, sway1: 0.1 });
    solidB.addTaperedPrism({ start: p1, end: p2, r0: 0.42, r1: 0.24, sides: 5, col0: spiritBarkSilver, col1: spiritBarkSilver, sway0: 0.1, sway1: 0.18 });
    solidB.addTaperedPrism({ start: p2, end: p3, r0: 0.24, r1: 0.08, sides: 5, col0: spiritBarkSilver, col1: spiritLeafPearl, sway0: 0.18, sway1: 0.26, capTop: true });

    // Layered glowing cyan-pearl foliage cushions along branches
    for (const [pt, rad, ht] of [[p1, 4.4, 2.8], [p2, 4.0, 2.6], [p3, 3.1, 2.2]] as Array<[THREE.Vector3, number, number]>) {
      solidB.addOrigamiCrownTier({
        center: pt.clone().add(new THREE.Vector3(0, 0.35, 0)),
        radius: rad,
        height: ht,
        points: 7,
        notch: 0.58,
        droop: 0.65,
        colApex: spiritLeafPearl,
        colOuter: spiritLeafOuter,
        colNotch: spiritBarkMid,
        colInner: spiritLeafInner,
        swayBase: 0.08,
        swayTip: 0.26,
        yaw: ang + rng(),
        rng,
      });
    }

    // 5 beaded luminous lantern-vines per branch (45 total)
    for (let v = 0; v < 5; v++) {
      const anchor = v < 2 ? p1.clone().lerp(p2, 0.45 + v * 0.3) : p2.clone().lerp(p3, (v - 2) * 0.42);
      const vx = anchor.x + (rng() - 0.5) * 1.8;
      const vz = anchor.z + (rng() - 0.5) * 1.8;
      const vyTop = anchor.y - 0.15;
      const dropLen = 2.8 + rng() * 4.4;
      const tipPos = new THREE.Vector3(vx, vyTop - dropLen, vz);
      const podCol = v % 4 === 0 ? FE_PAL.glowMagenta : v % 3 === 0 ? FE_PAL.glowGold : FE_PAL.glowCyan;

      glowB.addTaperedPrism({
        start: new THREE.Vector3(vx, vyTop, vz),
        end: tipPos,
        r0: 0.036,
        r1: 0.022,
        sides: 4,
        col0: spiritLeafOuter,
        col1: podCol,
        sway0: 0.1,
        sway1: 0.44,
      });
      // Beaded dewdrop nodes along the vine + glowing lantern bud at bottom
      for (let bead = 1; bead <= 3; bead++) {
        const by = vyTop - (dropLen * bead) / 3.2;
        glowStrongB.addCrystalShard({
          base: new THREE.Vector3(vx, by + 0.12, vz),
          dir: new THREE.Vector3(0, -1, 0),
          length: bead === 3 ? 0.52 : 0.26,
          radius: bead === 3 ? 0.16 : 0.09,
          sides: 5,
          colBase: podCol,
          colTip: FE_PAL.glowPearl,
          sway: 0.18 + bead * 0.1,
        });
      }
    }
  }

  // Radiant crown summit tiers
  for (let t = 0; t < 4; t++) {
    solidB.addOrigamiCrownTier({
      center: new THREE.Vector3(treeBase.x, treeBase.y + 18.8 + t * 2.5, treeBase.z),
      radius: 8.8 - t * 1.8,
      height: 4.2 - t * 0.4,
      points: 8,
      notch: 0.56,
      droop: 0.78 - t * 0.12,
      colApex: spiritLeafPearl,
      colOuter: spiritLeafOuter,
      colNotch: spiritBarkMid,
      colInner: spiritLeafInner,
      swayBase: 0.12,
      swayTip: 0.28,
      yaw: t * 0.55,
      rng,
    });
  }

  // White-gold Ori Spirit Heart glowing inside trunk sanctuary hollow
  const heartPos = new THREE.Vector3(treeBase.x, treeBase.y + 3.6, treeBase.z + 1.55);
  glowStrongB.addCrystalShard({
    base: heartPos.clone().add(new THREE.Vector3(0, -0.8, 0)),
    dir: new THREE.Vector3(0, 1, 0.12),
    length: 1.75,
    radius: 0.46,
    sides: 6,
    colBase: FE_PAL.glowGold,
    colTip: [1.5, 1.5, 1.35],
  });

  // 4 diagonal Ori volumetric moonbeam shafts slicing through the Spirit Tree canopy
  const beamSpecs: Array<[number, number, number, number, number, number]> = [
    [-3.2, treeBase.y - 0.5, treeZ + 4.2, 2.4, 5.4, 0.18],
    [1.6, treeBase.y - 0.5, treeZ + 1.4, 2.8, 6.2, 0.22],
    [4.4, treeBase.y - 0.5, treeZ + 6.0, 1.9, 4.4, 0.15],
    [0.5, feTerrainHeight(0.5, -14) - 0.4, -14, 1.8, 4.2, 0.14],
  ];
  for (const [bx, by, bz, rTop, rBot] of beamSpecs) {
    const beamGeo = new THREE.CylinderGeometry(rTop, rBot, 34, 18, 1, true);
    const bCount = beamGeo.attributes.position.count;
    const bCol = new Float32Array(bCount * 3);
    for (let k = 0; k < bCount; k++) {
      bCol[k * 3] = 0.44;
      bCol[k * 3 + 1] = 0.84;
      bCol[k * 3 + 2] = 1.18;
    }
    beamGeo.setAttribute('aColor', new THREE.BufferAttribute(bCol, 3));
    const beamMesh = new THREE.Mesh(beamGeo, mats.beamMat);
    beamMesh.position.set(bx, by + 16, bz);
    beamMesh.rotation.z = -0.18;
    beamMesh.rotation.x = 0.22;
    group.add(beamMesh);
  }

  // =====================================================================
  // 2. Ancient Crumbling Nordic Rune Stone Archway (right brook bank)
  // =====================================================================
  const runeNodes: InteractiveRuneNode[] = [];
  const archPos = new THREE.Vector3(5.6, feTerrainHeight(5.6, 5.2), 5.2);
  const archRuneB = new OrigamiMeshBuilder();
  addRuneStoneArchway(solidB, archRuneB, archPos, -0.38, rng);
  const archRuneMat = mats.makeCustomGlowMat(1.45, 2.1, false);
  const archRuneMesh = new THREE.Mesh(archRuneB.buildGeometry(), archRuneMat);
  archRuneMesh.name = 'fe-arch-runes';
  group.add(archRuneMesh);
  runeNodes.push({ pos: archPos.clone().add(new THREE.Vector3(0, 2.5, 0)), mat: archRuneMat, energy: 0, isArch: true });

  // =====================================================================
  // 3. 8 Nordic Resonance Totem Monoliths (each lights up sequentially on sing!)
  // =====================================================================
  const totemSpots: Array<[number, number, number]> = [
    [-4.8, 20.5, 0.2],
    [5.2, 18.2, -0.35],
    [-6.6, 11.5, 0.45],
    [6.4, 9.2, -0.25],
    [-6.8, -14.2, 0.3],
    [8.2, -4.5, -0.4],
    [-7.2, -21.0, 0.25],
    [7.2, -21.2, -0.25],
  ];
  for (let i = 0; i < totemSpots.length; i++) {
    const [tx, tz, yaw] = totemSpots[i];
    const ty = feTerrainHeight(tx, tz) - 0.12;
    const h = 2.35 + (i % 3) * 0.5;
    const tilt = new THREE.Vector3(Math.sin(i * 1.7) * 0.12, h, Math.cos(i * 2.1) * 0.12);
    solidB.addTaperedPrism({
      start: new THREE.Vector3(tx, ty, tz),
      end: new THREE.Vector3(tx + tilt.x, ty + tilt.y, tz + tilt.z),
      r0: 0.44,
      r1: 0.25,
      sides: 5,
      col0: FE_PAL.slateDark,
      col1: FE_PAL.slateLight,
      twist: yaw * 0.3,
      capTop: true,
    });
    const runeB = new OrigamiMeshBuilder();
    const runeCol = i % 2 === 0 ? FE_PAL.glowCyan : FE_PAL.glowGold;
    runeB.addCrystalShard({
      base: new THREE.Vector3(tx + tilt.x * 0.45, ty + h * 0.4, tz + tilt.z * 0.45 + 0.32),
      dir: new THREE.Vector3(0, 1, 0),
      length: h * 0.45,
      radius: 0.08,
      sides: 4,
      colBase: runeCol,
      colTip: FE_PAL.glowPearl,
    });
    const rMat = mats.makeCustomGlowMat(1.25, 1.8 + (i % 3) * 0.3, false);
    group.add(new THREE.Mesh(runeB.buildGeometry(), rMat));
    runeNodes.push({ pos: new THREE.Vector3(tx, ty + 1.4, tz), mat: rMat, energy: 0 });
  }

  // =====================================================================
  // 4. 12 Interactive Unfolding Spirit Flower Buds (bloom open on sing!)
  // =====================================================================
  const buds: InteractiveBud[] = [];
  const budCoords: Array<[number, number, boolean]> = [
    [-2.4, 21.5, false],
    [2.5, 20.8, true],
    [-3.1, 14.2, true],
    [4.8, 10.6, false],
    [3.9, 6.8, false],
    [6.6, 3.2, true],
    [-2.8, 3.5, false],
    [2.2, -1.8, true],
    [-3.6, -7.8, false],
    [4.2, -12.5, true],
    [-4.2, -23.5, false],
    [4.4, -24.2, true],
  ];

  const makePetalGeo = (colBase: RgbTriple, colTip: RgbTriple): THREE.BufferGeometry => {
    const pb = new OrigamiMeshBuilder();
    pb.addCrystalShard({
      base: new THREE.Vector3(0, 0, 0),
      dir: new THREE.Vector3(0, 1, 0),
      length: 0.46,
      radius: 0.13,
      sides: 4,
      colBase,
      colTip,
      sway: 0.1,
    });
    return pb.buildGeometry();
  };
  const cyanPetalGeo = makePetalGeo(FE_PAL.glowCyan, FE_PAL.glowPearl);
  const magPetalGeo = makePetalGeo(FE_PAL.glowMagenta, hexRgb(0xff96e8));
  const budStemGeoBuilder = () => {
    const sb = new OrigamiMeshBuilder();
    sb.addTaperedPrism({
      start: new THREE.Vector3(0, -0.05, 0),
      end: new THREE.Vector3(0, 0.72, 0),
      r0: 0.055,
      r1: 0.036,
      sides: 4,
      col0: FE_PAL.fernBase,
      col1: FE_PAL.fernTip,
      sway0: 0,
      sway1: 0.15,
    });
    return sb.buildGeometry();
  };
  const budStemGeo = budStemGeoBuilder();

  for (const [bx, bz, isMag] of budCoords) {
    const by = feTerrainHeight(bx, bz);
    const budRoot = new THREE.Group();
    budRoot.position.set(bx, by, bz);
    budRoot.add(new THREE.Mesh(budStemGeo, mats.origamiMat));

    const crown = new THREE.Group();
    crown.position.set(0, 0.7, 0);
    budRoot.add(crown);

    const pMat = mats.makeCustomGlowMat(1.4, 2.2, false);
    const pGeo = isMag ? magPetalGeo : cyanPetalGeo;
    const petals: THREE.Group[] = [];
    for (let p = 0; p < 5; p++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (p / 5) * Math.PI * 2;
      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.rotation.x = 0.24; // starts partially closed bud; unfolds to ~0.95 on sing!
      pivot.add(mesh);
      crown.add(pivot);
      petals.push(pivot);
    }
    group.add(budRoot);
    buds.push({ pos: new THREE.Vector3(bx, by + 0.7, bz), petals, bloom: 0.18, targetBloom: 0.18, glowTimer: 0, mat: pMat });
  }

  // =====================================================================
  // 5. "The Silent Ones" Watchpost (player-tracking gaze!) + Crystal Cage
  // =====================================================================
  const sentinels: AnimatedSentinel[] = [];
  const cloakDark = hexRgb(0x09071a);
  const cloakRim = hexRgb(0x1b163e);
  const hornCol = hexRgb(0x2d2458);

  const buildSilentOne = (x: number, z: number, yaw: number, phase: number): void => {
    const sy = feTerrainHeight(x, z);
    const root = new THREE.Group();
    root.position.set(x, sy, z);
    root.rotation.y = yaw;

    const bodyB = new OrigamiMeshBuilder();
    bodyB.addTaperedPrism({ start: new THREE.Vector3(0, 0.25, 0), end: new THREE.Vector3(0, 2.4, 0), r0: 0.72, r1: 0.34, sides: 5, col0: cloakDark, col1: cloakRim, twist: 0.25 });
    bodyB.addOrigamiCrownTier({
      center: new THREE.Vector3(0, 1.88, 0),
      radius: 1.05,
      height: 0.85,
      points: 4,
      notch: 0.55,
      droop: 0.45,
      colApex: cloakRim,
      colOuter: cloakDark,
      colNotch: cloakDark,
      colInner: cloakDark,
      yaw: 0.4,
    });
    bodyB.addBlade(new THREE.Vector3(-0.62, 2.25, 0), -1.35, 1.38, 0.42, -1.28, cloakRim, cloakDark, 0.08);
    bodyB.addBlade(new THREE.Vector3(0.62, 2.25, 0), 1.35, 1.38, 0.42, -1.28, cloakRim, cloakDark, 0.08);

    const bodyMesh = new THREE.Mesh(bodyB.buildGeometry(), mats.origamiDoubleMat);
    bodyMesh.castShadow = true;
    root.add(bodyMesh);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.6, 0);
    const headB = new OrigamiMeshBuilder();
    headB.addCrystalShard({ base: new THREE.Vector3(0, -0.1, 0), dir: new THREE.Vector3(0, 1, -0.15), length: 0.94, radius: 0.36, sides: 5, colBase: cloakDark, colTip: hornCol });
    headB.addCrystalShard({ base: new THREE.Vector3(-0.18, 0.35, 0), dir: new THREE.Vector3(-0.45, 0.85, -0.25), length: 0.88, radius: 0.11, sides: 4, colBase: cloakRim, colTip: FE_PAL.glowCrimson });
    headB.addCrystalShard({ base: new THREE.Vector3(0.18, 0.35, 0), dir: new THREE.Vector3(0.45, 0.85, -0.25), length: 0.88, radius: 0.11, sides: 4, colBase: cloakRim, colTip: FE_PAL.glowCrimson });
    headGroup.add(new THREE.Mesh(headB.buildGeometry(), mats.origamiMat));

    const eyeB = new OrigamiMeshBuilder();
    eyeB.addCrystalShard({ base: new THREE.Vector3(0, 0.15, 0.28), dir: new THREE.Vector3(0, 0, 1), length: 0.24, radius: 0.15, sides: 6, colBase: FE_PAL.glowCrimson, colTip: FE_PAL.glowGold });
    headGroup.add(new THREE.Mesh(eyeB.buildGeometry(), mats.glowStrongMat));

    root.add(headGroup);
    group.add(root);
    sentinels.push({ group: root, headGroup, pos: new THREE.Vector3(x, sy, z), baseY: sy, baseYaw: yaw, phase });
  };

  buildSilentOne(-14.6, -7.2, 0.85, 0.0);
  buildSilentOne(-17.4, -10.5, 0.55, 2.1);
  buildSilentOne(15.4, -15.5, -2.25, 4.2);

  // Corrupted shattered monolith ruins flanking watchpost (clear of camera sightline)
  addCorruptedTotemRuin(solidB, glowStrongB, new THREE.Vector3(-12.2, feTerrainHeight(-12.2, -3.2), -3.2), 1.35);
  addCorruptedTotemRuin(solidB, glowStrongB, new THREE.Vector3(-15.5, feTerrainHeight(-15.5, -3.2), -3.2), -0.7);

  // Obsidian Crimson Crystal Snare Cage at (-11.8, y, -6.4) + Trapped Golden Stag Wisp
  const cagePos = new THREE.Vector3(-11.8, feTerrainHeight(-11.8, -6.4), -6.4);
  solidB.addRockFacet({ center: new THREE.Vector3(cagePos.x, cagePos.y - 0.1, cagePos.z), rx: 2.1, ry: 0.36, rz: 2.1, detail: 1, colBottom: cloakDark, colTop: cloakRim, rng });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    solidB.addCrystalShard({
      base: new THREE.Vector3(cagePos.x + Math.cos(a) * 1.48, cagePos.y + 0.08, cagePos.z + Math.sin(a) * 1.48),
      dir: new THREE.Vector3(-Math.cos(a) * 0.42, 0.92, -Math.sin(a) * 0.42).normalize(),
      length: 2.55 + (i % 2) * 0.35,
      radius: 0.19,
      sides: 5,
      colBase: cloakDark,
      colTip: FE_PAL.glowCrimson,
    });
  }

  const wispGroup = new THREE.Group();
  wispGroup.position.set(cagePos.x, cagePos.y + 1.25, cagePos.z);
  const wispB = new OrigamiMeshBuilder();
  wispB.addCrystalShard({ base: new THREE.Vector3(0, -0.38, 0), dir: new THREE.Vector3(0, 1, 0), length: 0.78, radius: 0.25, sides: 6, colBase: FE_PAL.glowGold, colTip: [1.5, 1.42, 0.95] });
  wispB.addCrystalShard({ base: new THREE.Vector3(-0.12, 0.18, 0), dir: new THREE.Vector3(-0.6, 0.9, 0), length: 0.56, radius: 0.07, sides: 4, colBase: FE_PAL.glowGold, colTip: FE_PAL.glowCyan });
  wispB.addCrystalShard({ base: new THREE.Vector3(0.12, 0.18, 0), dir: new THREE.Vector3(0.6, 0.9, 0), length: 0.56, radius: 0.07, sides: 4, colBase: FE_PAL.glowGold, colTip: FE_PAL.glowCyan });
  wispGroup.add(new THREE.Mesh(wispB.buildGeometry(), mats.glowStrongMat));
  group.add(wispGroup);

  // =====================================================================
  // 6. 6 Circling + 5 Perched Flushable Origami Spirit Birds
  // =====================================================================
  const birds: AnimatedBird[] = [];
  const birdBodyCol = hexRgb(0x286298);
  const wingGeoBuilder = (sign: -1 | 1): THREE.BufferGeometry => {
    const wb = new OrigamiMeshBuilder();
    const tipC = lerpRgb(FE_PAL.glowCyan, FE_PAL.glowPearl, 0.35);
    wb.addQuad(
      new THREE.Vector3(0, 0, 0.18),
      new THREE.Vector3(0, 0, -0.2),
      new THREE.Vector3(sign * 0.48, 0.03, -0.18),
      new THREE.Vector3(sign * 0.55, 0.08, 0.08),
      birdBodyCol,
      birdBodyCol,
      tipC,
      tipC,
    );
    wb.addTri(
      new THREE.Vector3(sign * 0.55, 0.08, 0.08),
      new THREE.Vector3(sign * 0.48, 0.03, -0.18),
      new THREE.Vector3(sign * 1.15, 0.14, -0.32),
      tipC,
      tipC,
      FE_PAL.glowPearl,
    );
    return wb.buildGeometry();
  };
  const leftWingGeo = wingGeoBuilder(-1);
  const rightWingGeo = wingGeoBuilder(1);
  const birdBodyB = new OrigamiMeshBuilder();
  birdBodyB.addCrystalShard({ base: new THREE.Vector3(0, 0, -0.35), dir: new THREE.Vector3(0, 0, 1), length: 0.95, radius: 0.14, sides: 4, colBase: birdBodyCol, colTip: FE_PAL.glowPearl });
  const birdBodyGeo = birdBodyB.buildGeometry();

  const perchSpots: THREE.Vector3[] = [
    archPos.clone().add(new THREE.Vector3(0.15, 4.95, 0)),
    archPos.clone().add(new THREE.Vector3(-1.1, 4.25, 0.1)),
    new THREE.Vector3(-4.2, feTerrainHeight(-4.2, 14.5) + 0.85, 14.5),
    new THREE.Vector3(3.2, feTerrainHeight(3.2, 1.2) + 0.75, 1.2),
    new THREE.Vector3(-2.6, feTerrainHeight(-2.6, -12.0) + 0.9, -12.0),
  ];

  for (let i = 0; i < 11; i++) {
    const pivot = new THREE.Group();
    pivot.add(new THREE.Mesh(birdBodyGeo, mats.origamiDoubleMat));
    const lw = new THREE.Mesh(leftWingGeo, mats.origamiDoubleMat);
    const rw = new THREE.Mesh(rightWingGeo, mats.origamiDoubleMat);
    pivot.add(lw, rw);
    group.add(pivot);
    const perched = i >= 6;
    const pSpot = perched ? perchSpots[i - 6] : new THREE.Vector3();
    birds.push({
      pivot,
      leftWing: lw,
      rightWing: rw,
      perched,
      perchPos: pSpot,
      flushT: perched ? 0 : 1,
      centerX: i < 6 ? 0 : pSpot.x * 0.5,
      centerZ: i < 6 ? -24 : pSpot.z - 8,
      radiusX: 7.5 + (i % 4) * 3.0,
      radiusZ: 6.5 + ((i + 1) % 3) * 3.2,
      baseY: (i < 6 ? 15.0 : 9.8) + (i % 4) * 1.7,
      speed: (0.29 + (i % 5) * 0.05) * (i % 2 === 0 ? 1 : -1),
      phase: (i / 11) * Math.PI * 2,
    });
  }

  const solidMesh = new THREE.Mesh(solidB.buildGeometry(), mats.origamiMat);
  solidMesh.castShadow = true;
  group.add(
    solidMesh,
    new THREE.Mesh(glowB.buildGeometry(), mats.glowMat),
    new THREE.Mesh(glowStrongB.buildGeometry(), mats.glowStrongMat),
  );

  return {
    group,
    archPos,
    sentinelCenter: new THREE.Vector3(-13.5, cagePos.y, -7.2),
    buds,
    runeNodes,
    birds,

    flushBirdsNear(origin: THREE.Vector3, radius: number): number {
      let flushed = 0;
      for (const b of birds) {
        if (b.perched && b.perchPos.distanceTo(origin) <= radius) {
          b.perched = false;
          b.flushT = 0.01;
          flushed++;
        }
      }
      return flushed;
    },

    update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
      // Animate Silent Ones hover & smooth player-tracking cyclops gaze within 16m
      for (const s of sentinels) {
        s.group.position.y = s.baseY + Math.sin(elapsed * 1.3 + s.phase) * 0.14;
        const dx = playerPos.x - s.pos.x;
        const dz = playerPos.z - s.pos.z;
        const dist = Math.hypot(dx, dz);
        let desiredLocalYaw = Math.sin(elapsed * 0.65 + s.phase) * 0.36;
        if (dist < 16) {
          const worldAngle = Math.atan2(dx, dz);
          let rel = worldAngle - s.baseYaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          desiredLocalYaw = Math.max(-1.15, Math.min(1.15, rel));
        }
        s.headGroup.rotation.y += (desiredLocalYaw - s.headGroup.rotation.y) * Math.min(1, dt * 3.2);
      }

      // Trapped Golden Spirit Wisp rotation & proximity pulse
      const nearCage = Math.max(0, 1 - playerPos.distanceTo(cagePos) / 14);
      wispGroup.position.y = cagePos.y + 1.28 + Math.sin(elapsed * (2.1 + nearCage * 2.5)) * 0.18;
      wispGroup.rotation.y = elapsed * (0.85 + nearCage * 1.4);

      // Animate interactive unfolding Spirit Flower Buds
      for (const bud of buds) {
        if (bud.glowTimer > 0) {
          bud.glowTimer = Math.max(0, bud.glowTimer - dt);
          bud.targetBloom = bud.glowTimer > 0 ? 1.0 : 0.18;
        }
        bud.bloom += (bud.targetBloom - bud.bloom) * Math.min(1, dt * 3.8);
        const angle = 0.22 + bud.bloom * 0.78;
        for (const p of bud.petals) {
          (p.children[0] as THREE.Mesh).rotation.x = angle;
        }
        bud.mat.uniforms.uIntensity.value = 1.35 + bud.bloom * 1.55;
      }

      // Animate Nordic Rune Arch & Totems awakening energy decay
      for (const rn of runeNodes) {
        if (rn.energy > 0) {
          rn.energy = Math.max(0, rn.energy - dt * 0.14);
        }
        rn.mat.uniforms.uIntensity.value = (rn.isArch ? 1.45 : 1.25) + rn.energy * 2.15;
      }

      // Animate perched & soaring Origami Spirit Birds
      for (const b of birds) {
        if (b.perched) {
          if (playerPos.distanceTo(b.perchPos) < 5.5) {
            b.perched = false;
            b.flushT = 0.01;
          } else {
            b.pivot.position.copy(b.perchPos);
            b.pivot.rotation.y = Math.sin(elapsed * 0.7 + b.phase) * 0.45;
            b.leftWing.rotation.z = -0.38;
            b.rightWing.rotation.z = 0.38;
            continue;
          }
        }
        b.flushT = Math.min(1, b.flushT + dt * 0.55);
        const a = elapsed * b.speed + b.phase;
        const tx = b.centerX + Math.cos(a) * b.radiusX;
        const tz = b.centerZ + Math.sin(a) * b.radiusZ;
        const ty = b.baseY + Math.sin(a * 2.0) * 1.1;
        const ease = b.flushT * b.flushT * (3 - 2 * b.flushT);
        b.pivot.position.set(
          THREE.MathUtils.lerp(b.perchPos.x, tx, ease),
          THREE.MathUtils.lerp(b.perchPos.y, ty, ease) + Math.sin(ease * Math.PI) * 1.8,
          THREE.MathUtils.lerp(b.perchPos.z, tz, ease),
        );
        const dx = -Math.sin(a) * b.radiusX * b.speed;
        const dz = Math.cos(a) * b.radiusZ * b.speed;
        b.pivot.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin(elapsed * (b.flushT < 0.9 ? 11.5 : 5.8) + b.phase * 3.0) * 0.58;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }
    },
  };
}
