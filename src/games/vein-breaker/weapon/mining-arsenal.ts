/**
 * 3-Weapon Differentiated Mining Arsenal:
 *  [1] PULSE JACKHAMMER (rapid hitscan chipping + reciprocating chisel piston)
 *  [2] SEISMIC CANNON (sphere crater collapse + stalactite drops + HDR blast explosion)
 *  [3] PLASMA CUTTER (continuous molten carving beam + 3-way crystal refraction rays)
 *
 * 三把差异化采矿武器视图模型与实弹/激光系统（1 凿岩机 / 2 震荡重炮 / 3 聚能切割钻束，R 主动散热）。
 */

import * as THREE from 'three';
import type { GameContext, ShowcaseResult, WeaponModule } from '../../../engine/core/types.js';
import { createSpring, stepSpring } from '../../../engine/procedural/cad-core.js';
import type { QuarryCavernLevel } from '../level/quarry-cavern.js';
import type { RefractBeamSegment } from '../mining/vein-field.js';
import { buildMiningWeaponRigs } from './weapon-models.js';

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
const tmpBaseCol = new THREE.Color();
const tmpHotCol = new THREE.Color();

export function createMiningArsenal(ctx: GameContext): MiningArsenalModule {
  const viewRoot = new THREE.Group();
  viewRoot.name = 'mining-arsenal';
  ctx.scene.add(viewRoot);

  const rigs = buildMiningWeaponRigs(ctx, true);
  for (let i = 0; i < rigs.length; i++) {
    rigs[i].group.visible = i === 0;
    viewRoot.add(rigs[i].group);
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
  const strikerSpring = createSpring(380, 18);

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
    for (let i = 0; i < rigs.length; i++) rigs[i].group.visible = i === activeIndex;
    recoilSpring.x = 0.045;
    strikerSpring.x = 0;
    ctx.events.emit('ui:click', {});
  }

  function hideBeams(): void {
    primaryBeamMesh.visible = false;
    for (const m of refractMeshes) m.visible = false;
  }

  function getVeinField() {
    return (ctx.level as QuarryCavernLevel | undefined)?.veinField || null;
  }

  function computeMuzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    const rig = rigs[activeIndex];
    rig.group.updateMatrixWorld();
    return out.copy(rig.muzzleLocal).applyMatrix4(rig.group.matrixWorld);
  }

  function fireJackhammer(origin: THREE.Vector3, dir: THREE.Vector3): void {
    const spec = MINING_WEAPONS[0];
    cooldownTimer = spec.cooldown;
    heat = Math.min(1, heat + spec.heatPerShot);
    recoilSpring.v += 1.65;
    strikerSpring.v -= 2.4;
    ctx.player.addRecoil(0.011, (Math.random() - 0.5) * 0.008);
    ctx.events.emit('weapon:fire', { weapon: spec.id });

    const overdriveMult = heat > 0.6 ? 1 + relicProvider('thermal_overdrive') * 0.45 : 1;
    const hit = ctx.combat.playerShot(origin, dir, { damage: 22 * overdriveMult, range: spec.range });
    const vein = getVeinField();

    if (hit && !hit.enemy && hit.box && vein) {
      vein.hitByBox(hit.box, 30 * overdriveMult, hit.point, dir);
    } else if (hit && !hit.enemy) {
      ctx.fx.sparks(hit.point, hit.normal, 5);
    }

    computeMuzzleWorld(tmpMuzzleWorld);
    tmpEnd.copy(hit ? hit.point : tmpEnd.copy(origin).addScaledVector(dir, spec.range));
    ctx.fx.muzzleFlash?.(tmpMuzzleWorld, dir, { scale: 0.75, color: 0xfde68a });
    ctx.fx.tracer?.(tmpMuzzleWorld, tmpEnd, { color: 0xfde68a });
  }

  function fireSeismicCannon(origin: THREE.Vector3, dir: THREE.Vector3): void {
    const spec = MINING_WEAPONS[1];
    cooldownTimer = spec.cooldown;
    heat = Math.min(1, heat + spec.heatPerShot);
    recoilSpring.v += 4.5;
    strikerSpring.v += 2.2;
    ctx.player.addRecoil(0.048, (Math.random() - 0.5) * 0.014);
    ctx.player.addShake(0.45);
    ctx.events.emit('weapon:fire', { weapon: spec.id });
    ctx.audio.play('seismic_boom', { gain: 0.9 });

    const hit = ctx.physics.raycast(origin, dir, spec.range);
    const blastCenter = hit ? hit.point : tmpEnd.copy(origin).addScaledVector(dir, spec.range);

    computeMuzzleWorld(tmpMuzzleWorld);
    ctx.fx.muzzleFlash?.(tmpMuzzleWorld, dir, { scale: 1.4, color: 0xff8c22 });
    ctx.fx.tracer?.(tmpMuzzleWorld, blastCenter, { color: 0xfb923c, width: 2.2 });

    const vein = getVeinField();
    if (vein) vein.blastSphere(blastCenter, 2.75, 95);
    else ctx.fx.explosion(blastCenter, 1.35);
    ctx.combat.explode(blastCenter, 4.4, 85, 'player');
  }

  function stepPlasmaBeam(origin: THREE.Vector3, dir: THREE.Vector3, dt: number): void {
    const spec = MINING_WEAPONS[2];
    heat = Math.min(1, heat + spec.heatPerShot * dt);
    recoilSpring.x = Math.max(recoilSpring.x, 0.012);

    const worldHit = ctx.physics.raycast(origin, dir, spec.range);
    const enemyHit = ctx.enemies.raycast(origin, dir, worldHit ? worldHit.dist : spec.range);

    computeMuzzleWorld(tmpMuzzleWorld);
    const overdriveMult = heat > 0.6 ? 1 + relicProvider('thermal_overdrive') * 0.45 : 1;
    const beamDps = (62 + heat * 26) * overdriveMult;

    if (enemyHit) {
      orientCylinderBetween(primaryBeamMesh, tmpMuzzleWorld, enemyHit.point, 1.0 + heat * 0.7);
      enemyHit.enemy.damage(beamDps * dt, enemyHit.point, dir, enemyHit.part);
      if (Math.random() < 0.45) ctx.fx.sparks(enemyHit.point, dir.clone().negate(), 3);
      for (const m of refractMeshes) m.visible = false;
      return;
    }

    const endPos = worldHit ? worldHit.point : tmpEnd.copy(origin).addScaledVector(dir, spec.range);
    orientCylinderBetween(primaryBeamMesh, tmpMuzzleWorld, endPos, 1.0 + heat * 0.7);

    const vein = getVeinField();
    let refracts: RefractBeamSegment[] = [];
    if (worldHit && vein) {
      refracts = vein.carveBeam(origin, dir, worldHit.point, worldHit.box, dt, beamDps);
      if (Math.random() < 0.4) {
        ctx.fx.sparks(worldHit.point, worldHit.normal, 3);
        ctx.render.lightPool?.flash?.(worldHit.point, 0x38bdf8, 6, 4, 0.06);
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

    // Viewmodel kinematics + per-weapon moving mechanics & emissive heat glow
    const kickZ = stepSpring(recoilSpring, 0, dt);
    const strikeZ = stepSpring(strikerSpring, 0, dt);
    if (ctx.player.speed > 0.4 && ctx.player.onGround) bobPhase += dt * (ctx.player.sprinting ? 11 : 8);
    const bobOffset = stepSpring(bobSpring, Math.sin(bobPhase) * 0.008 * Math.min(1, ctx.player.speed / 4), dt);

    viewRoot.position.copy(ctx.camera.position);
    viewRoot.quaternion.copy(ctx.camera.quaternion);
    const activeRig = rigs[activeIndex];
    const sprintDrop = ctx.player.sprinting ? -0.05 : 0;
    activeRig.group.position.set(0.21, -0.21 + bobOffset + sprintDrop, -0.37 + Math.min(0.14, kickZ * 0.06));
    activeRig.group.rotation.x = Math.min(0.16, kickZ * 0.08) + (ctx.player.sprinting ? -0.22 : 0);

    if (activeIndex === 0) {
      activeRig.movingPart.position.z = -0.22 + Math.max(-0.07, Math.min(0.05, strikeZ * 0.04));
    } else if (activeIndex === 1) {
      activeRig.movingPart.position.z = -0.25 + Math.max(-0.02, Math.min(0.08, strikeZ * 0.045));
    } else if (activeRig.spinPart) {
      activeRig.spinPart.rotation.z += dt * (isFiring ? 16 : 2.5 + heat * 10);
    }

    tmpBaseCol.setHex(activeRig.baseColorHex);
    tmpHotCol.setHex(activeRig.hotColorHex);
    activeRig.heatMat.color.copy(tmpBaseCol).lerp(tmpHotCol, heat * 0.85).multiplyScalar(6.5 + heat * 6.5);
  }

  function reset(): void {
    activeIndex = 0;
    for (let i = 0; i < rigs.length; i++) rigs[i].group.visible = i === 0;
    cooldownTimer = 0;
    heat = 0;
    overheated = false;
    recoilSpring.x = 0;
    recoilSpring.v = 0;
    strikerSpring.x = 0;
    strikerSpring.v = 0;
    hideBeams();
  }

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
  const fillLight = new THREE.PointLight(0xfff1dc, 14, 12, 1.2);
  fillLight.position.set(1.4, 2.3, 4.1);
  ctx.scene.add(fillLight);

  const rigs = buildMiningWeaponRigs(ctx, false);
  for (let i = 0; i < rigs.length; i++) {
    rigs[i].armsGroup.visible = false;
    rigs[i].group.position.set((i - 1) * 0.8, 1.38, 2.6);
    rigs[i].group.rotation.y = Math.PI * 0.38;
    rigs[i].group.scale.setScalar(1.3);
    ctx.scene.add(rigs[i].group);
  }
  return {
    cam: [0, 1.62, 4.4],
    target: [0, 1.38, 2.6],
    update(dt: number) {
      if (rigs[2].spinPart) rigs[2].spinPart.rotation.z += dt * 4.5;
    },
  };
}
