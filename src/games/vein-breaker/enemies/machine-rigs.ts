/**
 * Procedural multi-joint armored rigs for Vein Breaker's Crystal-Corrupted Mining Machines.
 * Built with engine/procedural/rig-core (RigBuilder + 3-DOF IK leg geometry + volumetric searchlight).
 *
 * 晶蚀矿机高精度多关节骨骼与零件装配：四足液压钻地兽（3-DOF 腿部 + 五簇爆发青晶）与双涵道旋翼勘探蜂（探照灯锥）。
 */

import * as THREE from 'three';
import {
  Ce,
  Ro,
  Si,
  Ur,
  ds,
  ft,
  iu as RigBuilder,
  pm as bindRig,
  su,
  va,
  type BoundRig,
} from '../../../engine/procedural/rig-core.js';

export interface HoundLegDef {
  side: readonly number[];
  fore: readonly number[];
  hipX: number;
  hipY: number;
  hipZ: number;
  footX: number;
  footZ: number;
  l0: number;
  L1: number;
  L2: number;
  stand: number;
}

export const HOUND_LEG: HoundLegDef = {
  side: [-1, 1, -1, 1],
  fore: [1, 1, -1, -1],
  hipX: 0.22,
  hipY: -0.02,
  hipZ: 0.34,
  footX: 0.38,
  footZ: 0.44,
  l0: 0.12,
  L1: 0.38,
  L2: 0.44,
  stand: 0.62,
};

function makeCrystalSpike(r: number, h: number, tiltX: number, tiltZ: number, ox: number, oy: number, oz: number): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(r, h, 5, 1);
  cone.translate(0, h * 0.42, 0);
  cone.rotateX(tiltX);
  cone.rotateZ(tiltZ);
  cone.translate(ox, oy, oz);
  return cone;
}

export function buildCrystalDrillHoundRig(
  mats: Record<string, THREE.Material>,
  elite: boolean,
): { rig: BoundRig; auger: THREE.Object3D | null; crystal: THREE.Object3D | null } {
  const rb = new RigBuilder();
  const cArmor: [number, number, number] = elite ? [0.95, 0.42, 0.16] : [0.98, 0.78, 0.2];
  const cDark: [number, number, number] = [0.28, 0.3, 0.34];
  const cSteel: [number, number, number] = [0.68, 0.72, 0.78];
  const cBrass: [number, number, number] = [0.96, 0.78, 0.38];
  const cGlow: [number, number, number] = elite ? [1.2, 0.45, 0.35] : [0.35, 1.0, 1.25];

  rb.bone('root', null, 0, 0, 0);
  rb.bone('body', 'root', 0, HOUND_LEG.stand, 0);
  rb.bone('head', 'body', 0, 0.04, 0.48);
  rb.bone('auger', 'head', 0, -0.02, 0.22);
  rb.bone('crystal', 'body', 0, 0.24, -0.06);

  // Heavy articulated mining chassis
  rb.add('metal', 'body', Ce(ft(0.46, 0.22, 0.86, 0.025), 0, -0.03, 0), cDark);
  rb.add('shell', 'body', Ce(ft(0.52, 0.16, 0.72, 0.03), 0, 0.11, -0.02), cArmor);
  rb.add('shell', 'body', Ce(ft(0.42, 0.12, 0.28, 0.02), 0, 0.16, 0.26), cArmor);
  // Hydraulic pistons + rear radiator louvers
  for (const s of [-1, 1]) {
    rb.add('metal', 'body', su([s * 0.23, -0.06, -0.32], [s * 0.26, 0.09, 0.28], 0.024, 0.024, 8), cBrass);
    rb.add('shell', 'body', Ce(ft(0.08, 0.14, 0.56, 0.015), s * 0.28, 0.05, 0), cArmor);
    rb.add('metal', 'body', Ce(Ro(0.06, 0.06, 0.09, 10), s * 0.23, -0.02, 0.34), cDark);
    rb.add('metal', 'body', Ce(Ro(0.06, 0.06, 0.09, 10), s * 0.23, -0.02, -0.34), cDark);
  }
  for (let i = 0; i < 4; i++) {
    rb.add('metal', 'body', Ce(ft(0.32, 0.018, 0.04, 0.004), 0, 0.14 - i * 0.035, -0.44), cDark);
  }
  // Dual glowing hydraulic eyes
  for (const s of [-1, 1]) {
    rb.add('metal', 'head', Ce(ft(0.14, 0.11, 0.16, 0.015), s * 0.11, 0.06, -0.02), cDark);
    rb.add('glow', 'head', Ce(Ur(0.032, 8, 6), s * 0.11, 0.07, 0.07), cGlow, false);
  }

  // Spinning multi-stage fluted mining auger chuck
  rb.add('metal', 'auger', Ce(Si(0.09, 0.17, 0.24, 10), 0, 0, 0.12), cBrass);
  rb.add('metal', 'auger', Ce(Si(0.02, 0.11, 0.32, 8), 0, 0, 0.38), cSteel);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rb.add('metal', 'auger', Ce(ft(0.035, 0.14, 0.26, 0.006), Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.18, 0.25, 0, a), cDark);
  }

  // Dorsal corrupted 5-spike jagged crystal burst weakpoint
  rb.add('glow', 'crystal', makeCrystalSpike(0.14, 0.44, -0.18, 0.06, 0, 0, 0), cGlow, false);
  rb.add('glow', 'crystal', makeCrystalSpike(0.1, 0.34, 0.35, -0.32, 0.12, -0.04, 0.08), cGlow, false);
  rb.add('glow', 'crystal', makeCrystalSpike(0.1, 0.32, -0.32, 0.38, -0.12, -0.04, -0.06), cGlow, false);
  rb.add('glow', 'crystal', makeCrystalSpike(0.085, 0.26, 0.26, 0.42, -0.1, -0.05, 0.12), cGlow, false);
  rb.add('glow', 'crystal', makeCrystalSpike(0.08, 0.28, -0.45, -0.25, 0.1, -0.05, -0.12), cGlow, false);

  // 4 articulated 3-DOF IK legs (hip abduction -> thigh -> shin/claw)
  for (let i = 0; i < 4; i++) {
    const side = HOUND_LEG.side[i];
    const fore = HOUND_LEG.fore[i];
    const hipName = `hip${i}`;
    const thighName = `thigh${i}`;
    const shinName = `shin${i}`;
    rb.bone(hipName, 'body', side * HOUND_LEG.hipX, HOUND_LEG.hipY, fore * HOUND_LEG.hipZ);
    rb.bone(thighName, hipName, side * HOUND_LEG.l0, 0, 0);
    rb.bone(shinName, thighName, 0, -HOUND_LEG.L1, 0);

    rb.add('metal', hipName, Ce(ft(0.11, 0.09, 0.11, 0.015), side * HOUND_LEG.l0 * 0.5, 0, 0), cDark);
    rb.add('shell', thighName, Ce(ft(0.09, HOUND_LEG.L1 * 0.92, 0.12, 0.018), 0, -HOUND_LEG.L1 * 0.48, 0), cArmor);
    rb.add('metal', shinName, Ce(ds(0.05, 0.032, HOUND_LEG.L2 * 0.92, 8), 0, -HOUND_LEG.L2 * 0.46, 0), cSteel);
    rb.add('metal', shinName, Ce(ft(0.095, 0.05, 0.14, 0.01), 0, -HOUND_LEG.L2 + 0.025, 0.025), cDark);
  }

  const def = rb.build(['shell', 'metal', 'glow']);
  const rig = bindRig(def, mats, { radius: 1.5, center: [0, 0.65, 0] });
  return { rig, auger: rig.bones.auger || null, crystal: rig.bones.crystal || null };
}

export function buildCrystalSawGullRig(
  mats: Record<string, THREE.Material>,
  elite: boolean,
): { rig: BoundRig; rotorL: THREE.Object3D | null; rotorR: THREE.Object3D | null; cone: THREE.Object3D | null } {
  const rb = new RigBuilder();
  const cArmor: [number, number, number] = elite ? [0.95, 0.42, 0.16] : [0.96, 0.72, 0.18];
  const cDark: [number, number, number] = [0.28, 0.3, 0.35];
  const cSteel: [number, number, number] = [0.68, 0.72, 0.78];
  const cGlow: [number, number, number] = elite ? [1.2, 0.45, 0.35] : [0.32, 1.0, 1.25];

  rb.bone('root', null, 0, 0, 0);
  rb.bone('hull', 'root', 0, 0, 0);
  rb.bone('armL', 'hull', -0.44, 0.05, 0.02);
  rb.bone('armR', 'hull', 0.44, 0.05, 0.02);
  rb.bone('rotorL', 'armL', 0, 0.04, 0);
  rb.bone('rotorR', 'armR', 0, 0.04, 0);
  rb.bone('crystalCore', 'hull', 0, -0.24, 0.1);
  rb.bone('searchCone', 'hull', 0, 0.02, 0.4);

  // Armored surveyor fuselage + forward visor cowl
  rb.add('shell', 'hull', Ce(ft(0.56, 0.24, 0.68, 0.04), 0, 0.02, 0), cArmor);
  rb.add('metal', 'hull', Ce(ft(0.42, 0.16, 0.76, 0.02), 0, -0.04, 0.04), cDark);
  rb.add('metal', 'hull', Ce(ft(0.24, 0.12, 0.2, 0.02), 0, 0.02, 0.38), cDark);
  rb.add('glow', 'hull', Ce(Si(0.06, 0.06, 0.03, 12), 0, 0.02, 0.49), [1.3, 0.3, 0.2], false);
  // Wing outriggers & annular ducted fan shrouds
  for (const [s, arm] of [[-1, 'armL'], [1, 'armR']] as const) {
    rb.add('metal', 'hull', su([s * 0.2, 0.03, 0.02], [s * 0.44, 0.05, 0.02], 0.035, 0.03, 8), cSteel);
    rb.add('metal', arm, Ce(new THREE.TorusGeometry(0.24, 0.028, 8, 20), 0, 0.03, 0, va, 0, 0), cDark);
    rb.add('shell', arm, Ce(ft(0.06, 0.08, 0.14, 0.01), s * 0.24, 0.03, 0), cArmor);
  }
  for (const rName of ['rotorL', 'rotorR']) {
    rb.add('metal', rName, Ce(ds(0.035, 0.04, 0.06, 10), 0, 0, 0), cSteel);
    rb.add('metal', rName, Ce(ft(0.4, 0.01, 0.055, 0.002), 0, 0.01, 0, 0.2, 0, 0), cDark);
    rb.add('metal', rName, Ce(ft(0.055, 0.01, 0.4, 0.002), 0, 0.01, 0, 0, 0, -0.2), cDark);
  }

  // Hanging corrupted crystal core (3 spikes)
  rb.add('glow', 'crystalCore', makeCrystalSpike(0.11, 0.38, Math.PI, 0.1, 0, 0.05, 0), cGlow, false);
  rb.add('glow', 'crystalCore', makeCrystalSpike(0.075, 0.26, Math.PI - 0.35, -0.3, 0.09, 0.05, 0.04), cGlow, false);
  rb.add('glow', 'crystalCore', makeCrystalSpike(0.075, 0.25, Math.PI + 0.32, 0.32, -0.09, 0.05, -0.04), cGlow, false);

  // Volumetric searchlight cone telegraph pitched downward toward the floor
  const coneGeo = new THREE.ConeGeometry(0.62, 4.0, 20, 1, true);
  coneGeo.translate(0, -2.0, 0);
  coneGeo.rotateX(-Math.PI * 0.34);
  rb.add('cone', 'searchCone', coneGeo, [1, 1, 1], false);

  const def = rb.build(['shell', 'metal', 'glow', 'cone']);
  const rig = bindRig(def, mats, { radius: 1.35, center: [0, 0, 0] });
  return {
    rig,
    rotorL: rig.bones.rotorL || null,
    rotorR: rig.bones.rotorR || null,
    cone: rig.bones.searchCone || null,
  };
}
