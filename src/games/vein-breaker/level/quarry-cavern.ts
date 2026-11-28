/**
 * Direction C dual-act level: Stormy Basalt Quarry Apron <-> Breachable Cliff <-> Subterranean Crystal Cavern.
 * 方向 C 双幕关卡：暴雨露天玄武岩矿台 ↔ 可破壁发光山体 ↔ 地下暖琥珀涌水晶窟（interiorBoxes[0]）。
 */

import * as THREE from 'three';
import { bevelBox, makeMesh, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { GameContext, LevelModule, ObjectiveSpec, ShowcaseResult } from '../../../engine/core/types.js';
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
    opts: { cast?: boolean; collider?: boolean } = {}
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

  // ---- A-ACT: Outdoor Quarry Terraces, Catwalk & Industrial Floodlights ----
  // Perimeter quarry rock walls (solid boundary)
  addSolidBox(-30, 4.5, 0, 2, 9, 52, matDark, 'concrete');
  addSolidBox(0, 4.5, -26, 60, 9, 2, matDark, 'concrete');
  addSolidBox(0, 4.5, 26, 60, 9, 2, matDark, 'concrete');

  // Stepped dark basalt mining terraces & gantry catwalk
  addSolidBox(-18, 0.4, -14, 10, 0.8, 6, matDark, 'concrete');
  addSolidBox(-18, 0.85, -18, 8, 1.7, 5, matDark, 'concrete');
  addSolidBox(-14, 0.45, 16, 12, 0.9, 6, matDark, 'concrete');
  addSolidBox(-2, 0.35, 12, 5, 0.7, 4, matConcrete, 'concrete');
  addSolidBox(-8, 1.4, -16, 4.5, 2.8, 4.5, matYellow, 'metal');

  // Industrial light masts outdoors
  const masts: Array<[number, number]> = [
    [-18, -5],
    [-4, -10],
    [-4, 10],
  ];
  for (const [mx, mz] of masts) {
    const mast = ctx.props.build('light_mast');
    mast.position.set(mx, 0, mz);
    root.add(mast);
    ctx.physics.addBox([mx - 0.3, 0, mz - 0.3], [mx + 0.3, 10, mz + 0.3], { surface: 'metal' });
  }

  // Supply Pod terminal (outdoor safe zone, [E] opens 3-choice upgrade)
  const supplyPodPos = new THREE.Vector3(-12, 0, -6);
  {
    const pod = ctx.props.build('supply_pod');
    pod.position.copy(supplyPodPos);
    root.add(pod);
    ctx.physics.addBox(
      [supplyPodPos.x - 0.7, 0, supplyPodPos.z - 0.7],
      [supplyPodPos.x + 0.7, 2.2, supplyPodPos.z + 0.7],
      { surface: 'metal' }
    );
  }

  // Resonant Drill Beacon (outdoor extraction climax, [E] activates finale)
  const beaconPos = new THREE.Vector3(-10, 0, 8);
  {
    const beacon = ctx.props.build('drill_beacon');
    beacon.position.copy(beaconPos);
    root.add(beacon);
    ctx.physics.addBox(
      [beaconPos.x - 0.9, 0, beaconPos.z - 0.9],
      [beaconPos.x + 0.9, 3.6, beaconPos.z + 0.9],
      { surface: 'metal' }
    );
  }

  // ---- B-ACT: Subterranean Crystal Cavern (x in [7, 27], y in [0, 7.5], z in [-12, 12]) ----
  // Cavern outer rock shell (back, sides, roof) with breach opening along x = 6.5 (z in [-11, 11])
  addSolidBox(27.5, 4.0, 0, 2, 8.2, 26, matDark, 'concrete'); // Back wall
  addSolidBox(17, 4.0, -13, 21, 8.2, 2, matDark, 'concrete'); // North cavern wall
  addSolidBox(17, 4.0, 13, 21, 8.2, 2, matDark, 'concrete'); // South cavern wall
  addSolidBox(17, 7.8, 0, 22, 1.2, 28, matDark, 'concrete'); // Cavern ceiling blocking storm sky

  // Structural cliff framing left & right of breach aperture (leaves 9.6m wide breachable seam!)
  addSolidBox(6.5, 4.0, -15, 2.2, 8.2, 18, matDark, 'concrete');
  addSolidBox(6.5, 4.0, 15, 2.2, 8.2, 18, matDark, 'concrete');
  addSolidBox(6.5, 6.9, 0, 2.2, 2.2, 12.2, matDark, 'concrete'); // Top lintel above breach seam

  // Steel support arches & rusted minecart rails inside cavern
  for (const ax of [10.5, 16.5, 22.5]) {
    const arch = ctx.props.build('mine_arch');
    arch.position.set(ax, 0, 0);
    arch.rotation.y = Math.PI / 2;
    root.add(arch);
  }
  addSolidBox(16.5, 0.08, -1.2, 20, 0.14, 0.16, matGalv, 'metal', { collider: false });
  addSolidBox(16.5, 0.08, 1.2, 20, 0.14, 0.16, matGalv, 'metal', { collider: false });

  // Warm amber hanging point lights inside cavern + cyan crystal fill light (ensures bright, high-contrast readability)
  const cavLight1 = new THREE.PointLight(0xffb347, 18, 22, 1.4);
  cavLight1.position.set(12, 5.2, 0);
  root.add(cavLight1);

  const cavLight2 = new THREE.PointLight(0x38bdf8, 16, 22, 1.4);
  cavLight2.position.set(22, 4.4, -2);
  root.add(cavLight2);

  // Merge all static architectural parts cleanly
  const merged = mergeStaticGroup(staticGroup, { castShadow: true, receiveShadow: true });
  root.remove(staticGroup);
  root.add(merged);

  // ---- DESTRUCTIBLE VEIN FIELD (Breach Seam Wall + Outdoor Outcrops + Cavern Crystal & Gold Clusters + Stalactites) ----
  const veinField = createVeinField(ctx);

  // 1) Breach Wall Sealing Entrance (x = 6.5, z = -4.5 .. 4.5, y = 0.7 .. 5.2)
  // Includes glowing cyan crystal seam center so player immediately knows "blast right here!"
  for (let row = 0; row < 4; row++) {
    for (let col = -3; col <= 3; col++) {
      const bz = col * 1.35;
      const by = 0.75 + row * 1.3;
      const isCrystalCore = Math.abs(col) <= 1 && row === 1;
      const isGoldPocket = Math.abs(col) === 2 && row === 2;
      veinField.addBlock({
        x: 6.5,
        y: by,
        z: bz,
        w: 1.35,
        h: 1.3,
        d: 1.35,
        kind: isCrystalCore ? 'crystal' : isGoldPocket ? 'gold' : 'rock',
        hp: isCrystalCore ? 55 : 42,
      });
    }
  }

  // 2) Outdoor Quarry Outcrops (accessible immediately from spawn for warm-up & early ore!)
  const outcrops: Array<[number, number, number, 'rock' | 'gold' | 'crystal']> = [
    [-7, 0.7, 2, 'gold'],
    [-7, 1.9, 2, 'crystal'],
    [-5.8, 0.7, 2.3, 'rock'],
    [-8, 0.7, -3.5, 'rock'],
    [-7, 0.7, -4.2, 'gold'],
    [-1, 0.7, 6.5, 'crystal'],
    [0.2, 0.7, 6.2, 'gold'],
    [0.2, 1.9, 6.2, 'rock'],
  ];
  for (const [ox, oy, oz, okind] of outcrops) {
    veinField.addBlock({ x: ox, y: oy, z: oz, w: 1.2, h: 1.2, d: 1.2, kind: okind });
  }

  // 3) High-density Crystal Prism & Gold Veins inside Cavern + Overhead Hanging Stalactites
  const cavernVeins: Array<[number, number, number, 'rock' | 'gold' | 'crystal']> = [
    [13, 0.8, -5.5, 'crystal'],
    [13, 2.0, -5.5, 'crystal'],
    [14.2, 0.8, -5.8, 'gold'],
    [16, 0.8, 6.0, 'gold'],
    [16, 2.0, 6.0, 'crystal'],
    [17.2, 0.8, 5.7, 'gold'],
    [22, 0.8, -4.0, 'crystal'],
    [22, 2.0, -4.0, 'crystal'],
    [22, 3.2, -4.0, 'gold'],
    [23.5, 0.8, 3.5, 'crystal'],
    [23.5, 2.0, 3.5, 'gold'],
    [24.5, 0.8, 0.0, 'crystal'],
    [24.5, 2.1, 0.0, 'crystal'],
  ];
  for (const [cx, cy, cz, ckind] of cavernVeins) {
    veinField.addBlock({ x: cx, y: cy, z: cz, w: 1.25, h: 1.25, d: 1.25, kind: ckind });
  }

  // Hanging ceiling stalactites inside cavern (dropped onto patrolling enemies by Seismic Cannon!)
  for (const [sx, sz] of [
    [13, -1],
    [17, 2.5],
    [20, -2.5],
    [23, 1],
  ]) {
    veinField.addBlock({ x: sx, y: 6.1, z: sz, w: 1.1, h: 2.1, d: 1.1, kind: 'stalactite', hp: 30 });
  }

  // Guide glow beacon crystal strip at breach seam floor
  const seamStrip = new THREE.Mesh(bevelBox(0.3, 0.12, 8.0, 0.02), matCyanGlow);
  seamStrip.position.set(4.5, 0.06, 0);
  root.add(seamStrip);

  const interiorBoxes = [
    {
      min: new THREE.Vector3(7.0, 0, -12),
      max: new THREE.Vector3(27.0, 7.6, 12),
    },
  ];

  // Beacon indicator light
  const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), matAmberGlow);
  beaconOrb.position.set(beaconPos.x, 3.3, beaconPos.z);
  root.add(beaconOrb);

  const objectives: ObjectiveSpec[] = [
    { id: 'pod', label: 'Supply Pod [E]', pos: supplyPodPos.clone().setY(1.4) },
    { id: 'cavern', label: 'Breach Seam', pos: new THREE.Vector3(6.5, 1.8, 0) },
    { id: 'beacon', label: 'Drill Beacon [E]', pos: beaconPos.clone().setY(2.2) },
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
