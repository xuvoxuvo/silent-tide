/**
 * Direction C dual-act level:
 *  - Act A (Outdoors): Stormy Hexagonal Basalt Quarry + Floodlight Masts + Supply Pod & Drill Beacon
 *  - Breach Wall: ~100 fine-grained sculpted sub-voxels sealing x = 6.5 with glowing cyan crystal seam
 *  - Act B (Cavern): Flooded subterranean crystal cavern (interiorBoxes[0]) + minecart rails + stalactites
 *
 * 方向 C 双幕关卡：玄武岩六角柱露天采石场 + 高密度可凿穿青晶矿壁 + 地下涌水矿窟与钟乳石。
 */

import * as THREE from 'three';
import { bevelBox, makeMesh, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { GameContext, LevelModule, ObjectiveSpec, ShowcaseResult } from '../../../engine/core/types.js';
import { getVbDict } from '../config/i18n.js';
import { createVeinField, type VeinFieldController } from '../mining/vein-field.js';

export interface QuarryCavernLevel extends LevelModule {
  veinField: VeinFieldController;
  supplyPodPos: THREE.Vector3;
  beaconPos: THREE.Vector3;
}

export function createQuarryCavern(ctx: GameContext): QuarryCavernLevel {
  const root = new THREE.Group();
  root.name = 'quarry-cavern';
  ctx.scene.add(root);

  const staticGroup = new THREE.Group();
  root.add(staticGroup);

  const matDark = ctx.mats.get('steel_dark', { triplanar: true });
  const matConcrete = ctx.mats.get('concrete_dirty', { triplanar: true });
  const matGalv = ctx.mats.get('steel_galv', { triplanar: true });
  const matWood = ctx.mats.get('wood_dark', { triplanar: true });
  const matYellow = ctx.mats.get('paint_yellow');
  const matCyanGlow = ctx.mats.emissive(0x22d3ee, 7.5);
  const matAmberGlow = ctx.mats.emissive(0xffb347, 12);

  function addSolidBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    surface = 'concrete',
    opts: { cast?: boolean; collider?: boolean } = {},
  ): void {
    const mesh = makeMesh(bevelBox(w, h, d, 0.04), mat, {
      cast: opts.cast !== false,
      recv: true,
    });
    mesh.position.set(x, y, z);
    staticGroup.add(mesh);
    if (opts.collider !== false) {
      ctx.physics.addBox([x - w * 0.5, y - h * 0.5, z - d * 0.5], [x + w * 0.5, y + h * 0.5, z + d * 0.5], {
        surface,
      });
    }
  }

  function addHexColumn(x: number, z: number, radius: number, height: number, yaw = 0): void {
    const col = makeMesh(new THREE.CylinderGeometry(radius * 0.94, radius, height, 6), matDark, {
      cast: true,
      recv: true,
    });
    col.position.set(x, height * 0.5, z);
    col.rotation.y = yaw;
    staticGroup.add(col);
  }

  // ---- ACT A: Stepped Hexagonal Basalt Quarry Cliffs & Industrial Pad ----
  addSolidBox(-30, 4.5, 0, 2, 9, 52, matDark, 'concrete');
  addSolidBox(0, 4.5, -26, 60, 9, 2, matDark, 'concrete');
  addSolidBox(0, 4.5, 26, 60, 9, 2, matDark, 'concrete');

  // Sculpted hexagonal basalt column terraces around perimeter and quarry overlook
  for (let i = 0; i < 16; i++) {
    const t = -22 + i * 2.9;
    const hN = 5.5 + ((i * 7) % 5) * 1.1;
    const hS = 5.2 + ((i * 5) % 4) * 1.25;
    addHexColumn(t, -23.5 - (i % 2) * 1.1, 1.45, hN, i * 0.35);
    addHexColumn(t, 23.5 + (i % 2) * 1.1, 1.45, hS, i * 0.4);
  }
  for (let i = 0; i < 11; i++) {
    const z = -19 + i * 3.8;
    addHexColumn(-27.8, z, 1.7, 7 + (i % 3) * 1.4, i * 0.25);
  }

  // Stepped quarry work terraces & metal bulkhead
  addSolidBox(-18, 0.4, -14, 10, 0.8, 6, matDark, 'concrete');
  addSolidBox(-18, 0.85, -18, 8, 1.7, 5, matConcrete, 'concrete');
  addSolidBox(-14, 0.45, 16, 12, 0.9, 6, matDark, 'concrete');
  addSolidBox(-2, 0.35, 12, 5, 0.7, 4, matConcrete, 'concrete');
  addSolidBox(-8, 1.4, -16, 4.5, 2.8, 4.5, matYellow, 'metal');

  for (const [cx, cz] of [
    [-16, -4.5],
    [-14.8, -5.2],
    [-11.5, 11.0],
  ]) {
    const crate = ctx.props.build('ore_crate');
    crate.position.set(cx, 0, cz);
    root.add(crate);
    ctx.physics.addBox([cx - 0.6, 0, cz - 0.5], [cx + 0.6, 1.1, cz + 0.5], { surface: 'metal' });
  }

  for (const [mx, mz] of [
    [-18, -5],
    [-4, -10],
    [-4, 10],
  ]) {
    const mast = ctx.props.build('light_mast');
    mast.position.set(mx, 0, mz);
    root.add(mast);
    ctx.physics.addBox([mx - 0.35, 0, mz - 0.35], [mx + 0.35, 10, mz + 0.35], { surface: 'metal' });
  }

  const supplyPodPos = new THREE.Vector3(-12, 0, -6);
  {
    const pod = ctx.props.build('supply_pod');
    pod.position.copy(supplyPodPos);
    root.add(pod);
    ctx.physics.addBox(
      [supplyPodPos.x - 0.7, 0, supplyPodPos.z - 0.7],
      [supplyPodPos.x + 0.7, 2.25, supplyPodPos.z + 0.7],
      { surface: 'metal' },
    );
  }

  const beaconPos = new THREE.Vector3(-10, 0, 8);
  {
    const beacon = ctx.props.build('drill_beacon');
    beacon.position.copy(beaconPos);
    root.add(beacon);
    ctx.physics.addBox(
      [beaconPos.x - 0.9, 0, beaconPos.z - 0.9],
      [beaconPos.x + 0.9, 3.6, beaconPos.z + 0.9],
      { surface: 'metal' },
    );
  }

  // ---- ACT B: Subterranean Crystal Cavern (x in [7, 27], y in [0, 7.6], z in [-12, 12]) ----
  addSolidBox(27.5, 4.0, 0, 2, 8.2, 26, matDark, 'concrete');
  addSolidBox(17, 4.0, -13, 21, 8.2, 2, matDark, 'concrete');
  addSolidBox(17, 4.0, 13, 21, 8.2, 2, matDark, 'concrete');
  addSolidBox(17, 7.8, 0, 22, 1.2, 28, matDark, 'concrete');

  // Structural basalt breach shoulders framing the 8.8m wide destructible breach seam
  addSolidBox(6.5, 4.0, -15, 2.2, 8.2, 19.6, matDark, 'concrete');
  addSolidBox(6.5, 4.0, 15, 2.2, 8.2, 19.6, matDark, 'concrete');
  addSolidBox(6.5, 6.6, 0, 2.2, 2.8, 12.2, matDark, 'concrete');
  for (let i = 0; i < 6; i++) {
    addHexColumn(5.6, -5.6 - i * 1.35, 0.95, 7.4 - i * 0.25, i * 0.5);
    addHexColumn(5.6, 5.6 + i * 1.35, 0.95, 7.4 - i * 0.25, i * 0.5);
  }

  // Steel support arches + weathered minecart rails & wooden sleepers
  for (const ax of [10.5, 16.5, 22.5]) {
    const arch = ctx.props.build('mine_arch');
    arch.position.set(ax, 0, 0);
    arch.rotation.y = Math.PI / 2;
    root.add(arch);
  }
  addSolidBox(12.5, 0.08, -1.1, 26, 0.14, 0.14, matGalv, 'metal', { collider: false });
  addSolidBox(12.5, 0.08, 1.1, 26, 0.14, 0.14, matGalv, 'metal', { collider: false });
  for (let rx = 0; rx <= 25; rx += 1.4) {
    addSolidBox(rx, 0.04, 0, 0.24, 0.08, 2.75, matWood, 'wood', { collider: false, cast: false });
  }

  const cavLight1 = new THREE.PointLight(0xffb347, 22, 24, 1.3);
  cavLight1.position.set(12, 5.2, 0);
  root.add(cavLight1);

  const cavLight2 = new THREE.PointLight(0x38bdf8, 20, 24, 1.3);
  cavLight2.position.set(22, 4.4, -2);
  root.add(cavLight2);

  const merged = mergeStaticGroup(staticGroup, { castShadow: true, receiveShadow: true });
  root.remove(staticGroup);
  root.add(merged);

  // ---- FINE-GRAINED DESTRUCTIBLE SUB-VOXEL VEIN FIELD (~215 sculpted sub-voxels) ----
  const veinField = createVeinField(ctx);

  // 1) Breach Crystal Seam Wall (x = 6.5, 14 columns x 7 rows = 98 sculpted 0.62m sub-voxels)
  // Diagonal crystal rift + gold inclusions — blast arbitrary craters & carve tunnels!
  for (let row = 0; row < 7; row++) {
    for (let col = -6; col <= 7; col++) {
      const bz = -0.3 + col * 0.62;
      const by = 0.42 + row * 0.62;
      const diag = Math.abs(col * 0.6 - (row - 3));
      const isCrystal = diag <= 1.25 || (Math.abs(col) <= 1 && row >= 1 && row <= 3);
      const isGold = !isCrystal && ((col + row * 3) % 7 === 0);
      veinField.addBlock({
        x: 6.5 + (isCrystal ? -0.06 : 0.04),
        y: by,
        z: bz,
        w: 0.64,
        h: 0.62,
        d: 0.64,
        kind: isCrystal ? 'crystal' : isGold ? 'gold' : 'rock',
        hp: isCrystal ? 46 : isGold ? 48 : 30,
      });
    }
  }

  // 2) Outdoor Craggy Quarry Outcrops (clusters of 0.56m sculpted sub-voxels near spawn)
  const addOutcropCluster = (
    cx: number,
    cz: number,
    radiusCells: number,
    maxH: number,
    accent: 'gold' | 'crystal',
  ): void => {
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      for (let dz = -radiusCells; dz <= radiusCells; dz++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > radiusCells * radiusCells + 1) continue;
        const stack = Math.max(1, maxH - Math.floor(Math.sqrt(d2)));
        for (let y = 0; y < stack; y++) {
          const isTopAccent = y === stack - 1 && (Math.abs(dx + dz) % 2 === 0);
          veinField.addBlock({
            x: cx + dx * 0.58,
            y: 0.34 + y * 0.56,
            z: cz + dz * 0.58,
            w: 0.58,
            h: 0.58,
            d: 0.58,
            kind: isTopAccent ? accent : y === 0 && (dx % 2 === 0) ? 'rock' : accent === 'crystal' && d2 <= 1 ? 'crystal' : 'rock',
          });
        }
      }
    }
  };
  addOutcropCluster(-6.8, 2.2, 2, 3, 'crystal');
  addOutcropCluster(-7.2, -3.8, 2, 2, 'gold');
  addOutcropCluster(0.2, 6.2, 2, 3, 'crystal');

  // 3) High-density Cavern Crystal & Gold Clusters (~60 fine voxels inside x in [12..25])
  addOutcropCluster(14.0, -6.2, 2, 3, 'crystal');
  addOutcropCluster(17.5, 6.2, 2, 3, 'gold');
  addOutcropCluster(23.5, -2.5, 2, 4, 'crystal');

  // 4) Hanging overhead cavern stalactites (8 fluted spires knocked down by Seismic Cannon)
  for (const [sx, sz] of [
    [11.5, -1.8],
    [13.8, 1.4],
    [16.0, -2.8],
    [17.8, 2.6],
    [20.2, -2.2],
    [21.6, 1.5],
    [23.5, -0.5],
    [24.4, 3.2],
  ]) {
    veinField.addBlock({ x: sx, y: 6.1, z: sz, w: 0.85, h: 2.0, d: 0.85, kind: 'stalactite', hp: 28 });
  }

  const seamStrip = new THREE.Mesh(bevelBox(0.28, 0.1, 8.2, 0.02), matCyanGlow);
  seamStrip.position.set(4.5, 0.05, 0);
  root.add(seamStrip);

  const interiorBoxes = [
    {
      min: new THREE.Vector3(7.0, 0, -12),
      max: new THREE.Vector3(27.0, 7.6, 12),
    },
  ];

  const beaconOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), matAmberGlow);
  beaconOrb.position.set(beaconPos.x, 3.35, beaconPos.z);
  root.add(beaconOrb);

  const dGame = getVbDict(ctx.i18n.locale).game;
  const objectives: ObjectiveSpec[] = [
    { id: 'pod', label: dGame.podObjectiveLabel, pos: supplyPodPos.clone().setY(1.4) },
    { id: 'cavern', label: dGame.seamObjectiveLabel, pos: new THREE.Vector3(6.5, 1.8, 0) },
    { id: 'beacon', label: dGame.beaconObjectiveLabel, pos: beaconPos.clone().setY(2.2) },
  ];

  return {
    root,
    playerStart: { pos: new THREE.Vector3(-13.5, 0, 2.5), yaw: -Math.PI / 2 },
    objectives,
    enemySpawns: [
      { type: 'drill_hound', pos: new THREE.Vector3(-2, 0, -3) },
      { type: 'saw_gull', pos: new THREE.Vector3(-1, 3.2, 5) },
      { type: 'drill_hound', pos: new THREE.Vector3(16, 0, 0) },
      { type: 'saw_gull', pos: new THREE.Vector3(19, 3.6, -4) },
    ],
    zones: [],
    interiorBoxes,
    cinematicPath: [
      { pos: [-16, 3.2, 6], look: [6.5, 2.0, 0] },
      { pos: [2, 2.4, 2], look: [16, 2.0, 0] },
    ],
    extraction: { pos: beaconPos.clone(), radius: 4.0 },
    groundSurfaceAt: (x) => (Math.abs(x) < 30 ? 'concrete' : 'water'),
    veinField,
    supplyPodPos,
    beaconPos,
    update(dt: number) {
      beaconOrb.rotation.y += dt * 1.4;
      veinField.update(dt);
    },
  };
}

export function showcaseQuarryCavern(ctx: GameContext): ShowcaseResult {
  const lvl = createQuarryCavern(ctx);
  ctx.level = lvl;
  ctx.physics.build();
  return {
    cam: [-12, 3.8, 9],
    target: [6.5, 2.0, 0],
    update(dt: number) {
      lvl.update(dt);
    },
  };
}
