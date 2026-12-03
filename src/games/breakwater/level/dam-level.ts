/**
 * Compact 3-Act tidal dam & indoor Turbine Control Hall level (`68m x 44m` sculpted architecture).
 * 断潮 09 三幕紧凑立体巨坝关卡：南侧暴雨坝面 → 暖光全景窗涡轮中控厅 → 北端撤离栈桥与接应快艇。
 */

import * as THREE from 'three';
import { bevelBox, makeMesh, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { GameContext, LevelModule, ObjectiveSpec, ShowcaseResult } from '../../../engine/core/types.js';
import { getBwDict } from '../config/i18n.js';

export interface DamLevelModule extends LevelModule {
  valvePos: THREE.Vector3;
  consolePos: THREE.Vector3;
  boatPos: THREE.Vector3;
  setAlarmMode: (mode: 'normal' | 'seal' | 'flood') => void;
}

export function createDamLevel(ctx: GameContext): DamLevelModule {
  const root = new THREE.Group();
  root.name = 'breakwater-dam-level';
  ctx.scene.add(root);

  const staticGroup = new THREE.Group();
  root.add(staticGroup);

  const matConcrete = ctx.mats.get('concrete_dirty', { triplanar: true });
  const matConcreteWall = ctx.mats.get('concrete', { triplanar: true });
  const matSteel = ctx.mats.get('steel_dark', { triplanar: true });
  const matGalv = ctx.mats.get('steel_galv', { triplanar: true });
  const matYellow = ctx.mats.get('paint_yellow', { triplanar: true });
  const matGlass = ctx.mats.get('glass_dirty');
  matGlass.opacity = 0.34;

  const alarmStrips: THREE.MeshBasicMaterial[] = [];
  const alarmPointLights: THREE.PointLight[] = [];

  function addBox(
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
    const m = makeMesh(bevelBox(w, h, d, 0.04), mat, {
      cast: opts.cast !== false,
      recv: true,
    });
    m.position.set(x, y, z);
    staticGroup.add(m);
    if (opts.collider !== false) {
      ctx.physics.addBox([x - w * 0.5, y - h * 0.5, z - d * 0.5], [x + w * 0.5, y + h * 0.5, z + d * 0.5], {
        surface,
      });
    }
  }

  function placeProp(name: string, x: number, y: number, z: number, ry = 0, collider = true): THREE.Object3D {
    const obj = ctx.props.build(name);
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    root.add(obj);
    if (collider) {
      const sz = ctx.props.sizeOf?.(name) || [1, 1, 1];
      const hw = Math.abs(Math.sin(ry)) > 0.5 ? sz[2] * 0.5 : sz[0] * 0.5;
      const hd = Math.abs(Math.sin(ry)) > 0.5 ? sz[0] * 0.5 : sz[2] * 0.5;
      ctx.physics.addBox([x - hw, y, z - hd], [x + hw, y + sz[1], z + hd], {
        surface: String(sz[4] || 'metal'),
      });
    }
    return obj;
  }

  // =========================================================================
  // ACT 1: SOUTH STORM DAM APRON (z: +30 -> +6, x: -14.8 .. +14.8)
  // =========================================================================
  // South seawall landing edge & flanking seawall barriers overlooking stormy surf
  addBox(0, 0.55, 30.6, 29.6, 1.1, 1.0, matConcreteWall, 'concrete');
  for (const sz of [27, 23, 19, 15, 11]) {
    placeProp('seawall_barrier', -14.4, 0, sz, Math.PI / 2);
    placeProp('seawall_barrier', 14.4, 0, sz, Math.PI / 2);
  }
  placeProp('pipe_bridge', 0, 0, 21.5, 0, false);
  placeProp('pipe_bridge', 0, 0, 12.0, 0, false);

  // Outdoor tactical cover, fuel canisters & arc boxes
  placeProp('cable_spool', -4.2, 0, 22.0, 0.4);
  placeProp('cable_spool', -5.4, 0, 21.2, 1.1);
  addBox(4.8, 0.6, 19.0, 3.2, 1.2, 0.85, matConcreteWall, 'concrete');
  addBox(-4.4, 0.6, 13.5, 3.4, 1.2, 0.85, matConcreteWall, 'concrete');
  placeProp('gas_canister', 3.4, 0, 18.6, 0.2);
  placeProp('gas_canister', 4.1, 0, 18.3, -0.5);
  placeProp('arc_box', -2.8, 0, 13.8, 0);
  placeProp('gas_canister', -1.8, 0, 13.8, 0.6);

  // Exterior sodium floodlight towers with real warm amber pools reflecting in deck puddles
  for (const [fx, fz, ry] of [
    [-11.8, 22.5, 0.5],
    [11.8, 15.0, -0.6],
    [-11.8, -14.5, 0.7],
    [11.8, -23.0, -0.6],
  ]) {
    placeProp('floodlight_tower', fx, 0, fz, ry);
    const l = new THREE.PointLight(0xffb454, 18, 24, 1.25);
    l.position.set(fx * 0.82, 7.8, fz);
    root.add(l);
  }

  // Valve-01 beside South Blast Door
  const valvePos = new THREE.Vector3(3.7, 0, 7.8);
  placeProp('flood_valve', valvePos.x, 0, valvePos.z, 0);
  placeProp('warning_beacon', -3.7, 2.2, 6.6, 0, false);

  // =========================================================================
  // ACT 2: INDOOR TURBINE CONTROL HALL (x: -11..+11, z: -10..+6, y: 0..7.2)
  // =========================================================================
  // South Facade & Blast Doorway (opening x in [-2.2, +2.2])
  addBox(-6.6, 3.6, 6.0, 8.8, 7.2, 0.8, matConcreteWall, 'concrete');
  addBox(6.6, 3.6, 6.0, 8.8, 7.2, 0.8, matConcreteWall, 'concrete');
  addBox(0, 5.4, 6.0, 4.4, 3.6, 0.8, matConcreteWall, 'concrete');
  placeProp('blast_door', 0, 0, 6.0, 0, false);

  // North Facade & Panoramic Storm Observation Window (opening x in [-2.2, +2.2])
  addBox(-6.6, 1.7, -10.0, 8.8, 3.4, 0.8, matConcreteWall, 'concrete');
  addBox(6.6, 1.7, -10.0, 8.8, 3.4, 0.8, matConcreteWall, 'concrete');
  addBox(0, 5.2, -10.0, 4.4, 3.8, 0.8, matConcreteWall, 'concrete');
  addBox(-6.6, 6.65, -10.0, 8.8, 1.1, 0.8, matConcreteWall, 'concrete');
  addBox(6.6, 6.65, -10.0, 8.8, 1.1, 0.8, matConcreteWall, 'concrete');
  placeProp('blast_door', 0, 0, -10.0, 0, false);

  // West Wall: lower concrete wainscot + panoramic glass window looking out at stormy sea!
  addBox(-11.0, 1.45, -2.0, 0.8, 2.9, 16.0, matConcreteWall, 'concrete');
  addBox(-11.0, 6.65, -2.0, 0.8, 1.1, 16.0, matConcreteWall, 'concrete');
  for (const wz of [-6.5, -2.0, 2.5]) {
    addBox(-11.0, 4.5, wz, 0.45, 3.3, 0.45, matSteel, 'metal');
  }
  const westWindow = makeMesh(new THREE.BoxGeometry(0.14, 3.2, 15.2), matGlass, { cast: false, recv: false });
  westWindow.position.set(-11.0, 4.5, -2.0);
  root.add(westWindow);

  // North upper observation windows flanking North lintel
  for (const wx of [-6.6, 6.6]) {
    const nw = makeMesh(new THREE.BoxGeometry(8.2, 2.7, 0.14), matGlass, { cast: false, recv: false });
    nw.position.set(wx, 4.75, -10.0);
    root.add(nw);
    addBox(wx, 4.75, -10.0, 0.35, 2.7, 0.35, matSteel, 'metal', { collider: false });
  }

  // East Wall & Solid Storm Roof Slab sealing off outdoor rain inside interiorBoxes[0]
  addBox(11.0, 3.6, -2.0, 0.8, 7.2, 16.0, matConcreteWall, 'concrete');
  addBox(0, 7.25, -2.0, 22.8, 0.7, 16.8, matConcrete, 'concrete');

  // Heavy indoor hydraulic turbines + arc box
  placeProp('turbine_unit', -6.2, 0, -1.6, 0);
  placeProp('turbine_unit', 6.2, 0, -1.6, 0);
  placeProp('arc_box', -3.2, 0, 1.6, Math.PI * 0.15);

  // Walkable stepped steel staircase on East side climbing from y=0 to Upper Mezzanine (y=2.8)
  for (let s = 0; s < 8; s++) {
    const stepH = (s + 1) * 0.35;
    addBox(8.6, stepH * 0.5, 3.6 - s * 0.95, 2.4, stepH, 0.98, matGalv, 'metal');
  }
  // Upper Mezzanine Balcony Deck (y=2.8, z: -9.4..-4.8, x: -5..+9.8)
  addBox(2.4, 2.65, -7.1, 14.8, 0.3, 4.6, matSteel, 'metal');
  addBox(-5.0, 3.3, -7.1, 0.25, 1.0, 4.6, matYellow, 'metal');
  addBox(0.5, 3.3, -4.85, 11.2, 1.0, 0.2, matYellow, 'metal');

  // Dual Command Console upstairs overlooking both the turbines and North stormy spillway!
  const consolePos = new THREE.Vector3(0, 2.8, -7.4);
  placeProp('dual_console', consolePos.x, consolePos.y, consolePos.z, 0);

  // Warm tungsten interior lights (tracked for Act 3 alarm color shift)
  for (const [lx, ly, lz] of [
    [-4.5, 5.6, -1.5],
    [4.5, 5.6, -1.5],
    [0, 5.8, -7.2],
  ]) {
    const pt = new THREE.PointLight(0xffad52, 22, 22, 1.25);
    pt.position.set(lx, ly, lz);
    root.add(pt);
    alarmPointLights.push(pt);
  }
  for (const sx of [-7.5, 7.5]) {
    const stripMat = ctx.mats.emissive(0xffad52, 10).clone();
    alarmStrips.push(stripMat);
    const strip = makeMesh(bevelBox(0.28, 0.2, 10.0, 0.01), stripMat, { cast: false, recv: false });
    strip.position.set(sx, 6.75, -2.0);
    root.add(strip);
  }

  // =========================================================================
  // ACT 3: NORTH SPILLWAY & EXTRACTION PIER (z: -10 -> -34)
  // =========================================================================
  for (const sz of [-14, -18, -22, -26, -30]) {
    placeProp('seawall_barrier', -14.4, 0, sz, Math.PI / 2);
    placeProp('seawall_barrier', 14.4, 0, sz, Math.PI / 2);
  }
  // Spillway concrete buttresses guarding North Pier
  addBox(-8.0, 2.2, -19.5, 4.2, 4.4, 2.6, matConcreteWall, 'concrete');
  addBox(8.0, 2.2, -19.5, 4.2, 4.4, 2.6, matConcreteWall, 'concrete');
  placeProp('pipe_bridge', 0, 0, -24.0, 0, false);
  placeProp('gas_canister', -3.2, 0, -17.5, 0.1);
  placeProp('gas_canister', 3.4, 0, -18.2, -0.3);
  placeProp('arc_box', -4.2, 0, -24.5, 0.4);
  placeProp('cable_spool', 4.5, 0, -27.5, 0.2);

  // North pier safety rim & moored Rescue Boat bobbing on the storm waves
  addBox(-10.5, 0.55, -34.4, 8.6, 1.1, 1.0, matConcreteWall, 'concrete');
  addBox(10.5, 0.55, -34.4, 8.6, 1.1, 1.0, matConcreteWall, 'concrete');
  const boatPos = new THREE.Vector3(0, 0, -33.2);
  const rescueBoat = placeProp('rescue_boat', 0, -1.1, -37.2, Math.PI * 0.5, false);
  const extractLight = new THREE.PointLight(0x34d399, 20, 20, 1.2);
  extractLight.position.set(0, 2.4, -36.0);
  root.add(extractLight);

  const merged = mergeStaticGroup(staticGroup, { castShadow: true, receiveShadow: true });
  root.remove(staticGroup);
  root.add(merged);

  const interiorBoxes = [
    {
      min: new THREE.Vector3(-10.8, 0, -9.8),
      max: new THREE.Vector3(10.8, 7.1, 5.8),
    },
  ];

  const dLvl = getBwDict(ctx.i18n.locale).level;
  const objectives: ObjectiveSpec[] = [
    { id: 'valve', label: dLvl.objValve, pos: valvePos.clone().setY(1.6) },
    { id: 'console', label: dLvl.objConsole, pos: consolePos.clone().setY(4.2) },
    { id: 'extract', label: dLvl.objExtract, pos: boatPos.clone().setY(1.8) },
  ];

  return {
    root,
    playerStart: { pos: new THREE.Vector3(0, 0, 26.5), yaw: 0 },
    objectives,
    enemySpawns: [],
    zones: [],
    interiorBoxes,
    cinematicPath: [
      { pos: [-11.5, 3.6, 26], look: [4, 5.0, -4] },
      { pos: [12.0, 6.2, -16], look: [0, 3.2, 4] },
    ],
    extraction: { pos: boatPos.clone(), radius: 4.5 },
    groundSurfaceAt: (x, z) => {
      if (Math.abs(x) < 15 && z > -35 && z < 31) return 'concrete';
      return 'water';
    },
    valvePos,
    consolePos,
    boatPos,
    setAlarmMode(mode) {
      const hex = mode === 'seal' ? 0x22d3ee : mode === 'flood' ? 0xff453a : 0xffad52;
      for (const pl of alarmPointLights) pl.color.setHex(hex);
      for (const sm of alarmStrips) sm.color.setHex(hex).multiplyScalar(10);
    },
    update(dt: number) {
      const t = ctx.time?.t ?? 0;
      rescueBoat.position.y = -1.1 + Math.sin(t * 2.1 + dt * 0) * 0.18;
      rescueBoat.rotation.z = Math.sin(t * 1.6) * 0.035;
      rescueBoat.rotation.x = Math.cos(t * 1.9) * 0.025;
    },
  };
}

export function showcaseDamLevel(ctx: GameContext): ShowcaseResult {
  const lvl = createDamLevel(ctx);
  ctx.level = lvl;
  ctx.physics.build();
  return {
    cam: [0, 2.4, 24],
    target: [0, 2.6, -10],
    update: (dt: number) => lvl.update(dt),
  };
}
