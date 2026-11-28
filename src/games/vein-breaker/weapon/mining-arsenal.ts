/**
 * 3-Weapon Differentiated Mining Arsenal:
 *  [1] PULSE JACKHAMMER (rapid hitscan chipping + core exposure)
 *  [2] SEISMIC CANNON (sphere crater collapse + stalactite drops + blast impulse)
 *  [3] PLASMA CUTTER (continuous molten carving beam + 3-way crystal refraction rays)
 *
 * 三把差异化采矿武器视图模型与实弹/激光系统（1 凿岩机 / 2 震荡重炮 / 3 聚能切割钻束，R 主动散热）。
 */

import * as THREE from 'three';
import { LAYER_VIEW } from '../../../engine/core/config.js';
import { bevelBox } from '../../../engine/core/geometry.js';
import type { GameContext, ShowcaseResult, WeaponModule } from '../../../engine/core/types.js';
import { createSpring, stepSpring } from '../../../engine/procedural/cad-core.js';
import type { QuarryCavernLevel } from '../level/quarry-cavern.js';
import type { RefractBeamSegment } from '../mining/vein-field.js';

export interface MiningWeaponSpec {
  id: 'jackhammer' | 'cannon' | 'plasma';
  name: string;
  cooldown: number;
  heatPerShot: number;
  range: number;
}

export const MINING_WEAPONS: readonly MiningWeaponSpec[] = [
  { id: 'jackhammer', name: 'PULSE JACKHAMMER', cooldown: 0.1, heatPerShot: 0.06, range: 70 },
  { id: 'cannon', name: 'SEISMIC CANNON', cooldown: 1.05, heatPerShot: 0.28, range: 26 },
  { id: 'plasma', name: 'PLASMA CUTTER', cooldown: 0.0, heatPerShot: 0.22, range: 34 },
];

export interface MiningArsenalModule extends WeaponModule {
  activeIndex: number;
  heat: number;
  overheated: boolean;
  selectWeapon: (index: number) => void;
  cool: (amount: number) => void;
  setRelicProvider: (fn: (id: string) => number) => void;
}

const tmpOrigin = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpEnd = new THREE.Vector3();
const tmpMuzzleWorld = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpUp = new THREE.Vector3(0, 1, 0);
const tmpQuat = new THREE.Quaternion();

function setMeshOnLayerView(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    child.layers.set(LAYER_VIEW);
  });
}

function buildWeaponViewmodels(ctx: GameContext): THREE.Group[] {
  const matDark = ctx.mats.get('gunmetal');
  const matBlack = ctx.mats.get('anodized_black');
  const matYellow = ctx.mats.get('paint_yellow');
  const matOrange = ctx.mats.get('paint_orange');
  const matAmberGlow = ctx.mats.emissive(0xffb347, 7);
  const matCyanGlow = ctx.mats.emissive(0x22d3ee, 9);

  const addPart = (
    parent: THREE.Group,
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number
  ): THREE.Mesh => {
    const m = new THREE.Mesh(bevelBox(w, h, d, 0.008), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // [1] Pulse Jackhammer (sleek industrial yellow/gunmetal drill rifle with venting ribs & grip)
  const g1 = new THREE.Group();
  addPart(g1, matBlack, 0.075, 0.09, 0.46, 0, 0, 0);
  addPart(g1, matYellow, 0.088, 0.048, 0.3, 0, 0.036, -0.04);
  addPart(g1, matDark, 0.044, 0.044, 0.28, 0, 0.014, -0.34);
  addPart(g1, matBlack, 0.054, 0.095, 0.048, 0, -0.078, 0.1);
  for (let r = 0; r < 4; r++) addPart(g1, matAmberGlow, 0.094, 0.018, 0.024, 0, 0.045, -0.06 - r * 0.055);
  addPart(g1, matCyanGlow, 0.024, 0.024, 0.04, 0, 0.014, -0.49);
  setMeshOnLayerView(g1);

  // [2] Seismic Cannon (bulky wide-bore twin-piston orange cannon with blast shroud)
  const g2 = new THREE.Group();
  addPart(g2, matDark, 0.132, 0.125, 0.48, 0, -0.01, -0.02);
  addPart(g2, matOrange, 0.15, 0.064, 0.36, 0, 0.042, -0.08);
  addPart(g2, matBlack, 0.086, 0.086, 0.24, 0, 0.014, -0.34);
  addPart(g2, matDark, 0.04, 0.04, 0.28, -0.072, 0.01, -0.22);
  addPart(g2, matDark, 0.04, 0.04, 0.28, 0.072, 0.01, -0.22);
  addPart(g2, matAmberGlow, 0.098, 0.028, 0.18, 0, -0.042, -0.27);
  setMeshOnLayerView(g2);

  // [3] Plasma Cutter (dual cyan capacitor rails + industrial emitter head)
  const g3 = new THREE.Group();
  addPart(g3, matDark, 0.094, 0.082, 0.44, 0, 0, 0);
  addPart(g3, matYellow, 0.104, 0.026, 0.16, 0, 0.042, 0.04);
  addPart(g3, matCyanGlow, 0.022, 0.026, 0.34, -0.045, 0.02, -0.24);
  addPart(g3, matCyanGlow, 0.022, 0.026, 0.34, 0.045, 0.02, -0.24);
  addPart(g3, matBlack, 0.056, 0.056, 0.2, 0, 0.01, -0.31);
  addPart(g3, matCyanGlow, 0.04, 0.04, 0.03, 0, 0.01, -0.42);
  setMeshOnLayerView(g3);

  return [g1, g2, g3];
}

export function createMiningArsenal(ctx: GameContext): MiningArsenalModule {
  const viewRoot = new THREE.Group();
  viewRoot.name = 'mining-arsenal';
  ctx.scene.add(viewRoot);

  const models = buildWeaponViewmodels(ctx);
  for (let i = 0; i < models.length; i++) {
    models[i].visible = i === 0;
    viewRoot.add(models[i]);
  }

  // World-space laser beams (primary + up to 3 crystal-refracted segments)
  const beamGroup = new THREE.Group();
  beamGroup.name = 'plasma-beams';
  ctx.scene.add(beamGroup);

  const beamGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 8);
  const beamMat = ctx.mats.emissive(0x38bdf8, 12);
  const refractMat = ctx.mats.emissive(0xa5f3fc, 14);
  const primaryBeamMesh = new THREE.Mesh(beamGeo, beamMat);
  primaryBeamMesh.visible = false;
  beamGroup.add(primaryBeamMesh);

  const refractMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(beamGeo, refractMat);
    rm.visible = false;
    refractMeshes.push(rm);
    beamGroup.add(rm);
  }

  function orientCylinderBetween(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, thickness: number): void {
    const len = a.distanceTo(b);
    if (len < 0.05) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    tmpMid.addVectors(a, b).multiplyScalar(0.5);
    mesh.position.copy(tmpMid);
    tmpDir.subVectors(b, a).normalize();
    tmpQuat.setFromUnitVectors(tmpUp, tmpDir);
    mesh.quaternion.copy(tmpQuat);
    mesh.scale.set(thickness, len, thickness);
  }

  const recoilSpring = createSpring(240, 22);
  const bobSpring = createSpring(160, 18);

  let activeIndex = 0;
  let cooldownTimer = 0;
  let heat = 0;
  let overheated = false;
  let bobPhase = 0;
  let visible = true;
  let relicProvider: (id: string) => number = () => 0;

  function selectWeapon(idx: number): void {
    const next = ((idx % MINING_WEAPONS.length) + MINING_WEAPONS.length) % MINING_WEAPONS.length;
    if (next === activeIndex) return;
    activeIndex = next;
    for (let i = 0; i < models.length; i++) models[i].visible = i === activeIndex;
    recoilSpring.x = 0.045;
    ctx.events.emit('ui:click', {});
  }

  function hideBeams(): void {
    primaryBeamMesh.visible = false;
    for (const m of refractMeshes) m.visible = false;
  }

  function getVeinField() {
    return (ctx.level as QuarryCavernLevel | undefined)?.veinField || null;
  }

  function fireJackhammer(origin: THREE.Vector3, dir: THREE.Vector3): void {
    const spec = MINING_WEAPONS[0];
    cooldownTimer = spec.cooldown;
    heat = Math.min(1, heat + spec.heatPerShot);
    recoilSpring.v += 1.6;
    ctx.player.addRecoil(0.011, (Math.random() - 0.5) * 0.008);
    ctx.events.emit('weapon:fire', { weapon: spec.id });

    const overdriveMult = heat > 0.6 ? 1 + relicProvider('thermal_overdrive') * 0.45 : 1;
    const hit = ctx.combat.playerShot(origin, dir, { damage: 20 * overdriveMult, range: spec.range });
    const vein = getVeinField();

    if (hit && !hit.enemy && hit.box && vein) {
      vein.hitByBox(hit.box, 26 * overdriveMult, hit.point, dir);
    }

    tmpMuzzleWorld.set(0.2, -0.14, -0.5).applyMatrix4(ctx.camera.matrixWorld);
    tmpEnd.copy(hit ? hit.point : origin.clone().addScaledVector(dir, spec.range));
    ctx.fx.tracer?.(tmpMuzzleWorld, tmpEnd, { color: 0xfde68a });
  }

  function fireSeismicCannon(origin: THREE.Vector3, dir: THREE.Vector3): void {
    const spec = MINING_WEAPONS[1];
    cooldownTimer = spec.cooldown;
    heat = Math.min(1, heat + spec.heatPerShot);
    recoilSpring.v += 4.2;
    ctx.player.addRecoil(0.048, (Math.random() - 0.5) * 0.014);
    ctx.player.addShake(0.45);
    ctx.events.emit('weapon:fire', { weapon: spec.id });
    ctx.audio.play('seismic_boom', { gain: 0.9 });

    const hit = ctx.physics.raycast(origin, dir, spec.range);
    const blastCenter = hit ? hit.point : tmpEnd.copy(origin).addScaledVector(dir, spec.range);

    const vein = getVeinField();
    if (vein) vein.blastSphere(blastCenter, 2.85, 95);
    ctx.combat.explode(blastCenter, 4.4, 85, 'player');
  }

  function stepPlasmaBeam(origin: THREE.Vector3, dir: THREE.Vector3, dt: number): void {
    const spec = MINING_WEAPONS[2];
    heat = Math.min(1, heat + spec.heatPerShot * dt);
    recoilSpring.x = Math.max(recoilSpring.x, 0.012);

    const worldHit = ctx.physics.raycast(origin, dir, spec.range);
    const enemyHit = ctx.enemies.raycast(origin, dir, worldHit ? worldHit.dist : spec.range);

    tmpMuzzleWorld.set(0.22, -0.16, -0.5).applyMatrix4(ctx.camera.matrixWorld);
    const overdriveMult = heat > 0.6 ? 1 + relicProvider('thermal_overdrive') * 0.45 : 1;
    const beamDps = (56 + heat * 24) * overdriveMult;

    if (enemyHit) {
      orientCylinderBetween(primaryBeamMesh, tmpMuzzleWorld, enemyHit.point, 1.0 + heat * 0.7);
      enemyHit.enemy.damage(beamDps * dt, enemyHit.point, dir, enemyHit.part);
      ctx.fx.sparks?.(enemyHit.point, dir.clone().negate(), { count: 2, color: 0x38bdf8 });
      for (const m of refractMeshes) m.visible = false;
      return;
    }

    const endPos = worldHit ? worldHit.point : tmpEnd.copy(origin).addScaledVector(dir, spec.range);
    orientCylinderBetween(primaryBeamMesh, tmpMuzzleWorld, endPos, 1.0 + heat * 0.7);

    const vein = getVeinField();
    let refracts: RefractBeamSegment[] = [];
    if (worldHit && vein) {
      refracts = vein.carveBeam(origin, dir, worldHit.point, worldHit.box, dt, beamDps);
      if (Math.random() < 0.35) {
        ctx.fx.sparks?.(worldHit.point, worldHit.normal, { count: 2, color: 0xfb7185 });
      }
    }

    for (let i = 0; i < refractMeshes.length; i++) {
      if (i < refracts.length) {
        orientCylinderBetween(refractMeshes[i], refracts[i].from, refracts[i].to, 0.85);
      } else {
        refractMeshes[i].visible = false;
      }
    }
  }

  function update(dt: number): void {
    viewRoot.visible = visible && ctx.game.state !== 'title';

    if (ctx.input.pressed('weapon1')) selectWeapon(0);
    else if (ctx.input.pressed('weapon2')) selectWeapon(1);
    else if (ctx.input.pressed('weapon3')) selectWeapon(2);
    else if (ctx.input.pressed('alt')) selectWeapon(activeIndex + 1);

    // Active heat vent on [R]
    if (ctx.input.pressed('reload') && heat > 0.08) {
      heat = Math.max(0, heat - 0.45);
      overheated = false;
      ctx.events.emit('weapon:reload', { phase: 'bolt' });
    }

    cooldownTimer = Math.max(0, cooldownTimer - dt);
    const isFiring = ctx.input.fire && !overheated && ctx.game.state === 'playing';

    if (isFiring) {
      tmpOrigin.copy(ctx.camera.position);
      ctx.camera.getWorldDirection(tmpDir);

      if (activeIndex === 0 && cooldownTimer <= 0) {
        hideBeams();
        fireJackhammer(tmpOrigin, tmpDir);
      } else if (activeIndex === 1 && cooldownTimer <= 0) {
        hideBeams();
        fireSeismicCannon(tmpOrigin, tmpDir);
      } else if (activeIndex === 2) {
        stepPlasmaBeam(tmpOrigin, tmpDir, dt);
      }
    } else {
      hideBeams();
      const coolRate = overheated ? 0.55 : 0.28;
      heat = Math.max(0, heat - coolRate * dt);
    }

    if (heat >= 0.995) {
      overheated = true;
      hideBeams();
    } else if (overheated && heat <= 0.22) {
      overheated = false;
    }

    // Viewmodel transform synced with player eye camera
    const kickZ = stepSpring(recoilSpring, 0, dt);
    if (ctx.player.speed > 0.4 && ctx.player.onGround) bobPhase += dt * (ctx.player.sprinting ? 11 : 8);
    const bobOffset = stepSpring(bobSpring, Math.sin(bobPhase) * 0.008 * Math.min(1, ctx.player.speed / 4), dt);

    viewRoot.position.copy(ctx.camera.position);
    viewRoot.quaternion.copy(ctx.camera.quaternion);
    const activeGroup = models[activeIndex];
    activeGroup.position.set(0.24, -0.22 + bobOffset, -0.44 + Math.min(0.14, kickZ * 0.06));
  }

  function reset(): void {
    activeIndex = 0;
    for (let i = 0; i < models.length; i++) models[i].visible = i === 0;
    cooldownTimer = 0;
    heat = 0;
    overheated = false;
    recoilSpring.x = 0;
    recoilSpring.v = 0;
    hideBeams();
  }

  // Deterministic QA weapon switcher
  (window as any).__vbSelectWeapon = (idx: number) => selectWeapon(idx);

  return {
    get activeIndex() {
      return activeIndex;
    },
    get heat() {
      return heat;
    },
    get overheated() {
      return overheated;
    },
    get ammo() {
      return Math.max(0, Math.round((1 - heat) * 100));
    },
    magSize: 100,
    reserve: 999,
    get state() {
      return overheated ? 'reloading' : 'ready';
    },
    get name() {
      return MINING_WEAPONS[activeIndex].name;
    },
    ads: 0,
    spread: 0.01,
    selectWeapon,
    cool: (amount: number) => {
      heat = Math.max(0, heat - amount);
      if (heat < 0.25) overheated = false;
    },
    setRelicProvider: (fn) => {
      relicProvider = fn;
    },
    setVisible: (v: boolean) => {
      visible = v;
    },
    setWetness: () => {},
    reset,
    update,
  };
}

export function showcaseMiningArsenal(ctx: GameContext): ShowcaseResult {
  const models = buildWeaponViewmodels(ctx);
  for (let i = 0; i < models.length; i++) {
    models[i].traverse((c) => c.layers.set(0));
    models[i].position.set((i - 1) * 0.48, 1.35, 2.7);
    models[i].rotation.y = 0.65;
    ctx.scene.add(models[i]);
  }
  return { cam: [0, 1.45, 3.8], target: [0, 1.35, 2.7] };
}
