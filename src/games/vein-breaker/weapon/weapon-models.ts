/**
 * High-craft CAD mining weapons + dual gloved arms built with engine/procedural/cad-core.
 * 高工艺程序化武器视图模型（1 脉冲凿岩机 / 2 液压震荡重炮 / 3 聚能切割钻束 + Vv 战术手套手臂）。
 */

import * as THREE from 'three';
import { LAYER_VIEW } from '../../../engine/core/config.js';
import { Ii } from '../../../engine/core/geometry.js';
import type { GameContext } from '../../../engine/core/types.js';
import {
  Bf,
  Cn,
  Dv,
  Fi,
  Rt,
  Vv,
  type Vec2Input,
  type Vec3Tuple,
  fC,
  i0,
  qo,
  xr,
} from '../../../engine/procedural/cad-core.js';

export interface WeaponRig {
  group: THREE.Group;
  movingPart: THREE.Object3D;
  spinPart: THREE.Object3D | null;
  armsGroup: THREE.Group;
  heatMat: THREE.MeshBasicMaterial;
  muzzleLocal: THREE.Vector3;
  baseColorHex: number;
  hotColorHex: number;
}

const GLOVE_R_WRIST = i0(-0.22, 0, 0).multiply(i0(0, 0, -Math.PI / 2));
const GLOVE_L_WRIST = i0(0, 0, Math.PI / 2).multiply(i0(0.08, 0, 0));

function toHandDir(wristQ: THREE.Quaternion, v: Vec3Tuple, mirror = false): Vec3Tuple {
  const d = new THREE.Vector3(v[0], v[1], v[2]).applyQuaternion(wristQ.clone().invert()).normalize();
  if (mirror) d.x = -d.x;
  return [d.x, d.y, d.z];
}

function makePart(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

function mergeGroup(geos: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh {
  const valid = geos.filter(Boolean);
  return makePart(Ii(valid), mat);
}

/** Build right trigger hand + left forend cradle hand using Vv tactile loft builder. */
function buildArmsPair(
  gloveMat: THREE.Material,
  rGrip: Vec3Tuple,
  lForend: Vec3Tuple,
): THREE.Group {
  const arms = new THREE.Group();

  const rArm = Vv({
    mirror: false,
    fingers: [null, [0.64, 1.7, 0.8, 0], [0.7, 1.68, 0.8, -0.03], [0.76, 1.64, 0.8, -0.09]],
    indexPoses: [[0.14, 0.22, 0.14, 0.04]],
    thumb: [
      toHandDir(GLOVE_R_WRIST, [-0.85, 0.05, -0.5]),
      toHandDir(GLOVE_R_WRIST, [-0.6, -0.05, -0.8]),
      toHandDir(GLOVE_R_WRIST, [-0.05, -0.2, -0.97]),
    ],
    forearm: toHandDir(GLOVE_R_WRIST, [0.27, -0.44, 0.86]),
    sleeve: 0.34,
  });
  const rGroup = new THREE.Group();
  rGroup.quaternion.copy(GLOVE_R_WRIST);
  rGroup.position.set(rGrip[0], rGrip[1], rGrip[2]).sub(new THREE.Vector3(0.006, -0.031, -0.085).applyQuaternion(GLOVE_R_WRIST));
  rGroup.add(makePart(rArm.fabric, gloveMat));
  if (rArm.index?.[0]) rGroup.add(makePart(rArm.index[0], gloveMat));
  arms.add(rGroup);

  const lArm = Vv({
    mirror: true,
    fingers: [
      [1.25, 1.4, 0.75, 0.02],
      [1.28, 1.44, 0.75, 0],
      [1.28, 1.44, 0.75, -0.02],
      [1.31, 1.44, 0.75, -0.05],
    ],
    thumb: [
      toHandDir(GLOVE_L_WRIST, [0, 0.25, -0.97], true),
      toHandDir(GLOVE_L_WRIST, [0.05, 0.1, -0.99], true),
      toHandDir(GLOVE_L_WRIST, [0, 0, -1], true),
    ],
    forearm: toHandDir(GLOVE_L_WRIST, [-0.52, -0.34, 0.78], true),
    sleeve: 0.34,
  });
  const lGroup = new THREE.Group();
  lGroup.quaternion.copy(GLOVE_L_WRIST);
  lGroup.position.set(lForend[0], lForend[1], lForend[2]).sub(new THREE.Vector3(0, -0.015, -0.055).applyQuaternion(GLOVE_L_WRIST));
  lGroup.add(makePart(lArm.fabric, gloveMat));
  arms.add(lGroup);

  return arms;
}

export function buildMiningWeaponRigs(ctx: GameContext, layerView = true): WeaponRig[] {
  const matOpts = { triplanar: true, vertexColors: true, scale: 2 };
  const matGunmetal = ctx.mats.get('gunmetal', matOpts);
  const matBlack = ctx.mats.get('anodized_black', matOpts);
  const matYellow = ctx.mats.get('paint_yellow', matOpts);
  const matOrange = ctx.mats.get('paint_orange', matOpts);
  const matBrass = ctx.mats.get('brass', { triplanar: true, vertexColors: true, scale: 3 });
  const matGlove = ctx.mats.get('glove_fabric', { triplanar: true, vertexColors: true, scale: 3 });

  Bf(matGunmetal, 1);
  Bf(matBlack, 0);
  Bf(matYellow, 2);
  Bf(matOrange, 2);

  const cDark: Vec3Tuple = [1.05, 1.08, 1.12];
  const cWear: Vec3Tuple = [1.25, 1.28, 1.35];
  const cPaint: Vec3Tuple = [1.35, 1.3, 1.2];
  const cBrass: Vec3Tuple = [1.35, 1.22, 0.95];

  // =========================================================================
  // [1] PULSE JACKHAMMER — CNC vented receiver + reciprocating chisel striker
  // =========================================================================
  const g1 = new THREE.Group();
  const g1Black: THREE.BufferGeometry[] = [];
  const g1Yellow: THREE.BufferGeometry[] = [];
  const g1Brass: THREE.BufferGeometry[] = [];

  const jhProfile: Vec2Input[] = [
    [-0.14, -0.028],
    [0.14, -0.028],
    [0.14, 0.036],
    [0.125, 0.048],
    [-0.12, 0.048],
    [-0.14, 0.032],
  ];
  g1Black.push(
    xr(jhProfile, 0, 0.025, 0.002, cDark, 6, [fC(-0.02, -0.015, 0.08, 0.016, 0.004)]),
    xr(jhProfile, -0.025, 0, 0.002, cDark, 6, [Dv(0.04, 0.008, 0.14, 0.01, 4)]),
    qo([[-0.012, 0.046], [0.012, 0.046], [0.015, 0.056], [-0.015, 0.056]], -0.11, 0.14, 0.001, cDark, 4),
    xr(
      [[-0.13, -0.026], [-0.065, -0.026], [-0.055, -0.06], [-0.075, -0.118], [-0.12, -0.112], [-0.135, -0.06]],
      -0.018,
      0.018,
      0.003,
      cDark,
      3,
    ),
    Rt(0.016, 0.04, 0.07, 0.002, 0, -0.052, -0.028, cDark, 3),
  );
  for (let i = 0; i < 16; i++) {
    const z = -0.095 + i * 0.014;
    g1Black.push(qo([[-0.014, 0.054], [0.014, 0.054], [0.012, 0.062], [-0.012, 0.062]], z, z + 0.006, 0.001, cDark, 4));
  }

  // Upper hazard yellow cowling with milled side windows (+z = forward)
  g1Yellow.push(
    xr(
      [[-0.08, 0.02], [0.18, 0.018], [0.2, 0.045], [0.16, 0.055], [-0.08, 0.052]],
      -0.032,
      -0.018,
      0.002,
      cPaint,
      4,
      [fC(0.01, 0.026, 0.14, 0.044, 0.003)],
    ),
    xr(
      [[-0.08, 0.02], [0.18, 0.018], [0.2, 0.045], [0.16, 0.055], [-0.08, 0.052]],
      0.018,
      0.032,
      0.002,
      cPaint,
      4,
      [fC(0.01, 0.026, 0.14, 0.044, 0.003)],
    ),
    Rt(0.062, 0.016, 0.24, 0.002, 0, 0.048, 0.05, cPaint, 4),
  );

  g1Brass.push(
    Cn([[0, 0], [0.018, 0], [0.022, 0.006], [0.022, 0.055], [0.016, 0.062], [0, 0.062]], 14, cBrass, 5, 0, 0.012),
    Fi(0.006, 0.066, 0, 0.015, 0.02, cBrass, 10, 4),
    Fi(0.006, 0.066, 0, -0.01, 0.07, cBrass, 10, 4),
  );

  // Reciprocating front chisel striker + collar
  const striker1 = new THREE.Group();
  striker1.position.set(0, 0.014, -0.22);
  const g1Striker: THREE.BufferGeometry[] = [
    Cn(
      [
        [0, -0.02],
        [0.024, -0.02],
        [0.024, 0.04],
        [0.016, 0.05],
        [0.016, 0.16],
        [0.022, 0.168],
        [0.022, 0.195],
        [0.01, 0.22],
        [0.004, 0.255],
        [0, 0.258],
      ],
      12,
      cWear,
      7,
    ),
    Rt(0.052, 0.012, 0.16, 0.002, 0, -0.028, 0.08, cWear, 5),
  ];
  striker1.add(mergeGroup(g1Striker, matGunmetal));

  const jhHeatMat = ctx.mats.emissive(0xffb347, 7).clone();
  for (let i = 0; i < 4; i++) {
    const fin = makePart(Rt(0.07, 0.014, 0.024, 0.002, 0, 0.036, 0.03 + i * 0.036, cPaint), jhHeatMat);
    g1.add(fin);
  }
  const g1Chassis = [
    Rt(0.042, 0.062, 0.34, 0.003, 0, 0.008, 0.08, cWear, 6),
    Cn([[0, 0.16], [0.024, 0.16], [0.028, 0.17], [0.028, 0.24], [0, 0.24]], 14, cWear, 6),
  ];
  g1.add(
    mergeGroup(g1Black, matBlack),
    mergeGroup(g1Chassis, matGunmetal),
    mergeGroup(g1Yellow, matYellow),
    mergeGroup(g1Brass, matBrass),
    striker1,
  );
  const arms1 = buildArmsPair(matGlove, [0.0, -0.072, 0.095], [-0.015, -0.05, -0.145]);
  g1.add(arms1);

  // =========================================================================
  // [2] SEISMIC CANNON — Heavy dual-cylinder cannon with orange blast shroud
  // =========================================================================
  const g2 = new THREE.Group();
  const g2Gun: THREE.BufferGeometry[] = [
    Rt(0.118, 0.108, 0.44, 0.005, 0, -0.012, 0.02, cWear, 7),
    xr(
      [[-0.12, -0.03], [-0.05, -0.03], [-0.05, -0.12], [-0.11, -0.115]],
      -0.02,
      0.02,
      0.003,
      cDark,
      4,
    ),
  ];
  const g2Orange: THREE.BufferGeometry[] = [
    xr(
      [[-0.08, 0.01], [0.24, 0.01], [0.26, 0.058], [0.21, 0.078], [-0.08, 0.074]],
      -0.074,
      -0.056,
      0.003,
      cPaint,
      5,
      [fC(0.02, 0.024, 0.17, 0.056, 0.004)],
    ),
    xr(
      [[-0.08, 0.01], [0.24, 0.01], [0.26, 0.058], [0.21, 0.078], [-0.08, 0.074]],
      0.056,
      0.074,
      0.003,
      cPaint,
      5,
      [fC(0.02, 0.024, 0.17, 0.056, 0.004)],
    ),
    Rt(0.144, 0.026, 0.34, 0.004, 0, 0.068, 0.085, cPaint, 5),
  ];
  const g2Black: THREE.BufferGeometry[] = [
    Rt(0.095, 0.03, 0.24, 0.003, 0, -0.058, 0.14, cDark, 5),
    Fi(0.012, 0.156, 0, 0.028, 0.06, cDark, 12, 4),
    Fi(0.012, 0.156, 0, 0.028, 0.18, cDark, 12, 4),
  ];
  const g2Brass: THREE.BufferGeometry[] = [
    Cn([[0, 0.02], [0.022, 0.02], [0.022, 0.15], [0, 0.15]], 12, cBrass, 5, -0.072, 0.005),
    Cn([[0, 0.02], [0.022, 0.02], [0.022, 0.15], [0, 0.15]], 12, cBrass, 5, 0.072, 0.005),
    Cn([[0, 0.06], [0.026, 0.06], [0.026, 0.19], [0, 0.19]], 14, cBrass, 5, 0, -0.062),
  ];

  const cannonBarrel = new THREE.Group();
  cannonBarrel.position.set(0, 0.015, -0.25);
  const g2Bore = [
    Cn(
      [
        [0.026, 0],
        [0.048, 0],
        [0.048, 0.11],
        [0.056, 0.118],
        [0.056, 0.175],
        [0.042, 0.185],
        [0.042, 0.22],
        [0.032, 0.22],
        [0.032, 0.01],
      ],
      16,
      cDark,
      7,
    ),
  ];
  cannonBarrel.add(mergeGroup(g2Bore, matBlack));

  const scHeatMat = ctx.mats.emissive(0xf97316, 8).clone();
  g2.add(
    mergeGroup(g2Gun, matGunmetal),
    mergeGroup(g2Orange, matOrange),
    mergeGroup(g2Black, matBlack),
    mergeGroup(g2Brass, matBrass),
    cannonBarrel,
    makePart(Rt(0.105, 0.026, 0.18, 0.003, 0, -0.04, 0.20, cPaint), scHeatMat),
  );
  const arms2 = buildArmsPair(matGlove, [0.0, -0.074, 0.085], [-0.032, -0.062, -0.155]);
  g2.add(arms2);

  // =========================================================================
  // [3] PLASMA CUTTER — Dual magnetic focusing rails + spinning crystal core
  // =========================================================================
  const g3 = new THREE.Group();
  const g3Black: THREE.BufferGeometry[] = [
    Rt(0.086, 0.074, 0.36, 0.004, 0, 0, 0.01, cDark, 6),
    xr([[-0.12, -0.03], [-0.06, -0.03], [-0.06, -0.11], [-0.11, -0.11]], -0.018, 0.018, 0.003, cDark, 4),
  ];
  const g3Yellow: THREE.BufferGeometry[] = [
    Rt(0.098, 0.028, 0.18, 0.003, 0, 0.042, -0.04, cPaint, 5),
    Rt(0.098, 0.02, 0.14, 0.002, 0, -0.034, 0.1, cPaint, 5),
  ];
  const g3Brass: THREE.BufferGeometry[] = [
    Rt(0.018, 0.022, 0.32, 0.002, -0.048, 0.016, 0.24, cBrass, 6),
    Rt(0.018, 0.022, 0.32, 0.002, 0.048, 0.016, 0.24, cBrass, 6),
    Fi(0.028, 0.032, 0, 0.012, 0.37, cBrass, 14, 6),
  ];

  const plasmaSpin = new THREE.Group();
  plasmaSpin.position.set(0, 0.014, -0.23);
  const pcHeatMat = ctx.mats.emissive(0x22d3ee, 9).clone();
  const coreGeo = new THREE.OctahedronGeometry(0.026, 0);
  coreGeo.scale(0.85, 0.85, 2.8);
  plasmaSpin.add(makePart(coreGeo, pcHeatMat));
  const collar = Cn(
    [[0.028, -0.05], [0.038, -0.05], [0.038, 0.05], [0.028, 0.05], [0.028, -0.05]],
    6,
    cWear,
    6,
  );
  plasmaSpin.add(makePart(collar, matGunmetal));

  g3.add(
    mergeGroup(g3Black, matBlack),
    mergeGroup(g3Yellow, matYellow),
    mergeGroup(g3Brass, matBrass),
    plasmaSpin,
    makePart(Rt(0.01, 0.014, 0.34, 0.001, -0.034, 0.016, 0.24, cPaint), pcHeatMat),
    makePart(Rt(0.01, 0.014, 0.34, 0.001, 0.034, 0.016, 0.24, cPaint), pcHeatMat),
    makePart(new THREE.CylinderGeometry(0.02, 0.024, 0.04, 12).rotateX(Math.PI / 2).translate(0, 0.014, -0.4), pcHeatMat),
  );
  const arms3 = buildArmsPair(matGlove, [0.0, -0.068, 0.09], [-0.018, -0.052, -0.15]);
  g3.add(arms3);

  const rigs: WeaponRig[] = [
    {
      group: g1,
      movingPart: striker1,
      spinPart: null,
      armsGroup: arms1,
      heatMat: jhHeatMat,
      muzzleLocal: new THREE.Vector3(0, 0.014, -0.48),
      baseColorHex: 0xffb347,
      hotColorHex: 0xff3b1f,
    },
    {
      group: g2,
      movingPart: cannonBarrel,
      spinPart: null,
      armsGroup: arms2,
      heatMat: scHeatMat,
      muzzleLocal: new THREE.Vector3(0, 0.015, -0.49),
      baseColorHex: 0xf97316,
      hotColorHex: 0xff2200,
    },
    {
      group: g3,
      movingPart: plasmaSpin,
      spinPart: plasmaSpin,
      armsGroup: arms3,
      heatMat: pcHeatMat,
      muzzleLocal: new THREE.Vector3(0, 0.014, -0.43),
      baseColorHex: 0x22d3ee,
      hotColorHex: 0xfbbf24,
    },
  ];

  if (layerView) {
    for (const r of rigs) {
      r.group.traverse((child) => child.layers.set(LAYER_VIEW));
    }
  }
  return rigs;
}
