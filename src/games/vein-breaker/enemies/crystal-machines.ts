/**
 * Crystal-Corrupted Mining Machines controller:
 *  - `drill_hound`: 3-DOF IK quadruped gait, spinning auger drill, dorsal crystal weakpoint
 *  - `saw_gull`: twin-rotor aerial drone, searchlight telegraph cone, ventral crystal weakpoint
 *
 * 晶蚀矿机敌人管理器：3-DOF 逆运动学四足步伐、探照灯预警锥、正常 HDR 死亡爆炸与矿石掉落。
 */

import * as THREE from 'three';
import type {
  EnemiesModule,
  EnemyInstance,
  EnemyRaycastHit,
  GameContext,
  ShowcaseResult,
} from '../../../engine/core/types.js';
import { type BoundRig, q_ } from '../../../engine/procedural/rig-core.js';
import type { QuarryCavernLevel } from '../level/quarry-cavern.js';
import CONE_FRAG_RAW from '../shaders/searchlight-cone.frag.glsl?raw';
import CONE_VERT_RAW from '../shaders/searchlight-cone.vert.glsl?raw';
import { HOUND_LEG, buildCrystalDrillHoundRig, buildCrystalSawGullRig } from './machine-rigs.js';

type EnemyKind = 'drill_hound' | 'saw_gull';

interface InternalCrystalMachine extends EnemyInstance {
  id: number;
  type: EnemyKind;
  elite: boolean;
  hp: number;
  maxHp: number;
  speed: number;
  attackCd: number;
  telegraphT: number;
  flashT: number;
  rig: BoundRig;
  augerSpin: THREE.Object3D | null;
  rotorL: THREE.Object3D | null;
  rotorR: THREE.Object3D | null;
  searchCone: THREE.Object3D | null;
  weakOffset: THREE.Vector3;
  weakRadius: number;
  bodyRadius: number;
  passive: boolean;
  hoverY: number;
  t: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpDir = new THREE.Vector3();
const tmpToPlayer = new THREE.Vector3();
const tmpWeakWorld = new THREE.Vector3();
const tmpBodyWorld = new THREE.Vector3();
const tmpNext = new THREE.Vector3();
const tmpLosA = new THREE.Vector3();
const tmpLosB = new THREE.Vector3();
const tmpDeathPos = new THREE.Vector3();
const tmpIkOut = { abd: 0, hip: 0, knee: 0, reach: 0 };

function sphereHit(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDist: number,
): number {
  const ox = origin.x - center.x;
  const oy = origin.y - center.y;
  const oz = origin.z - center.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t >= 0 && t <= maxDist ? t : -1;
}

export function createCrystalMachines(ctx: GameContext): EnemiesModule {
  const root = new THREE.Group();
  root.name = 'crystal-machines';
  ctx.scene.add(root);

  const matShell = ctx.mats.get('armor_orange', { vertexColors: true, triplanar: true, scale: 2 });
  const matMetal = ctx.mats.get('gunmetal', { vertexColors: true, triplanar: true, scale: 2 });
  const matGlow = ctx.mats.emissive(0x22d3ee, 8.5);
  const matAlertGlow = ctx.mats.emissive(0xfb7185, 11);
  const matCone = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x38bdf8) },
      uOpacity: { value: 0.32 },
    },
    vertexShader: CONE_VERT_RAW,
    fragmentShader: CONE_FRAG_RAW,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    fog: false,
  });

  const list: InternalCrystalMachine[] = [];
  let nextId = 1;

  function stepHoundIK(e: InternalCrystalMachine, movingSpeed: number): void {
    const b = e.rig.bones;
    const cycle = e.t * (movingSpeed > 0.2 ? 9.5 : 1.8);
    if (b.body) b.body.position.y = HOUND_LEG.stand + Math.sin(cycle * 2) * (movingSpeed > 0.2 ? 0.045 : 0.012);
    for (let i = 0; i < 4; i++) {
      const side = HOUND_LEG.side[i];
      const fore = HOUND_LEG.fore[i];
      const phase = cycle + (i === 0 || i === 3 ? 0 : Math.PI);
      const strideZ = movingSpeed > 0.2 ? Math.sin(phase) * 0.22 : 0;
      const liftY = movingSpeed > 0.2 ? Math.max(0, Math.cos(phase)) * 0.14 : 0;
      const footLocalX = side * HOUND_LEG.footX;
      const footLocalY = -HOUND_LEG.stand + liftY;
      const footLocalZ = fore * HOUND_LEG.footZ + strideZ;
      q_(
        tmpIkOut,
        footLocalX - side * HOUND_LEG.hipX,
        footLocalY - HOUND_LEG.hipY,
        footLocalZ - fore * HOUND_LEG.hipZ,
        side,
        HOUND_LEG.l0,
        HOUND_LEG.L1,
        HOUND_LEG.L2,
      );
      const hip = b[`hip${i}`];
      const thigh = b[`thigh${i}`];
      const shin = b[`shin${i}`];
      if (hip) hip.rotation.z = tmpIkOut.abd;
      if (thigh) thigh.rotation.x = tmpIkOut.hip;
      if (shin) shin.rotation.x = tmpIkOut.knee;
    }
  }

  function spawn(typeRaw: string, pos: THREE.Vector3, opts: Record<string, any> = {}): EnemyInstance | null {
    const type: EnemyKind = typeRaw === 'saw_gull' || typeRaw === 'gull' ? 'saw_gull' : 'drill_hound';
    const elite = !!opts.elite;
    const scale = elite ? 1.45 : 1.0;

    const mats: Record<string, THREE.Material> = {
      shell: matShell,
      metal: matMetal,
      glow: elite ? matAlertGlow : matGlow,
      cone: matCone,
    };

    let rig: BoundRig;
    let augerSpin: THREE.Object3D | null = null;
    let rotorL: THREE.Object3D | null = null;
    let rotorR: THREE.Object3D | null = null;
    let searchCone: THREE.Object3D | null = null;

    if (type === 'drill_hound') {
      const built = buildCrystalDrillHoundRig(mats, elite);
      rig = built.rig;
      augerSpin = built.auger;
    } else {
      const built = buildCrystalSawGullRig(mats, elite);
      rig = built.rig;
      rotorL = built.rotorL;
      rotorR = built.rotorR;
      searchCone = built.cone;
    }

    rig.group.scale.setScalar(scale);
    rig.group.position.copy(pos);
    root.add(rig.group);

    const maxHp = (type === 'drill_hound' ? 95 : 62) * (elite ? 2.6 : 1);
    const hoverY = type === 'saw_gull' ? Math.max(2.4, pos.y) : 0;

    const unit: InternalCrystalMachine = {
      id: nextId++,
      type,
      elite,
      alive: true,
      pos: rig.group.position,
      hp: maxHp,
      maxHp,
      speed: type === 'drill_hound' ? (elite ? 5.2 : 4.5) : 3.6,
      attackCd: 1.0 + Math.random() * 0.6,
      telegraphT: 0,
      flashT: 0,
      rig,
      augerSpin,
      rotorL,
      rotorR,
      searchCone,
      weakOffset: new THREE.Vector3(0, (type === 'drill_hound' ? 0.92 : -0.26) * scale, (type === 'drill_hound' ? -0.06 : 0.1) * scale),
      weakRadius: (type === 'drill_hound' ? 0.44 : 0.36) * scale,
      bodyRadius: 0.72 * scale,
      passive: !!opts.passive,
      hoverY,
      t: Math.random() * 10,
      damage(amount: number, point: THREE.Vector3, _dir: THREE.Vector3, part: string): boolean {
        if (!unit.alive) return false;
        unit.hp -= amount;
        unit.flashT = 0.12;
        ctx.fx.sparks(point, UP, part === 'weak' ? 14 : 7);
        ctx.fx.debris(point, {
          color: part === 'weak' ? 0x67e8f9 : 0xfb923c,
          count: part === 'weak' ? 6 : 3,
          size: 0.08,
          speed: 5.5,
          normal: UP,
        });
        if (unit.hp <= 0) {
          unit.alive = false;
          unit.hp = 0;
          root.remove(unit.rig.group);
          tmpDeathPos.copy(unit.pos).setY(unit.pos.y + (type === 'saw_gull' ? 0 : 0.72));
          ctx.fx.explosion(tmpDeathPos, elite ? 1.55 : 0.95);
          ctx.fx.debris(tmpDeathPos, {
            color: 0x38bdf8,
            count: elite ? 16 : 10,
            size: 0.12,
            speed: 7.5,
            normal: UP,
            spread: 1.0,
          });
          ctx.fx.sparks(tmpDeathPos, UP, elite ? 20 : 12);
          ctx.fx.dust(tmpDeathPos, UP, elite ? 1.5 : 1.05, 0.35, 0.78, 0.95);
          ctx.render.lightPool?.flash?.(tmpDeathPos, 0x22d3ee, elite ? 24 : 15, 12, 0.25);
          const vein = (ctx.level as QuarryCavernLevel | undefined)?.veinField;
          vein?.spawnOreBurst(tmpDeathPos.clone(), elite ? 'crystal' : 'gold', elite ? 5 : 2);
          ctx.events.emit('enemy:killed', { enemy: unit, elite });
          ctx.audio.play(type === 'saw_gull' ? 'gull_die' : 'hound_die', { pos: unit.pos });
          return true;
        }
        return false;
      },
    };

    if (type === 'drill_hound') stepHoundIK(unit, 0);
    list.push(unit);
    ctx.events.emit('enemy:spawn', { enemy: unit });
    return unit;
  }

  function raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 200): EnemyRaycastHit | null {
    let bestDist = maxDist;
    let bestHit: EnemyRaycastHit | null = null;

    for (const e of list) {
      if (!e.alive) continue;

      tmpWeakWorld.copy(e.weakOffset).applyQuaternion(e.rig.group.quaternion).add(e.pos);
      const tWeak = sphereHit(origin, dir, tmpWeakWorld, e.weakRadius, bestDist);
      if (tWeak >= 0) {
        bestDist = tWeak;
        const pt = origin.clone().addScaledVector(dir, tWeak);
        bestHit = {
          enemy: e,
          part: 'weak',
          dist: tWeak,
          point: pt,
          normal: pt.clone().sub(tmpWeakWorld).normalize(),
        };
      }

      tmpBodyWorld.copy(e.pos).add(tmpDir.set(0, e.type === 'drill_hound' ? 0.55 : 0, 0));
      const tBody = sphereHit(origin, dir, tmpBodyWorld, e.bodyRadius, bestDist);
      if (tBody >= 0) {
        bestDist = tBody;
        const pt = origin.clone().addScaledVector(dir, tBody);
        bestHit = {
          enemy: e,
          part: 'body',
          dist: tBody,
          point: pt,
          normal: pt.clone().sub(tmpBodyWorld).normalize(),
        };
      }
    }
    return bestHit;
  }

  function update(dt: number): void {
    const player = ctx.player;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e.alive) {
        list.splice(i, 1);
        continue;
      }

      e.t += dt;
      if (e.flashT > 0) e.flashT = Math.max(0, e.flashT - dt);
      if (e.augerSpin) e.augerSpin.rotation.z += dt * 18;
      if (e.rotorL) e.rotorL.rotation.y += dt * 28;
      if (e.rotorR) e.rotorR.rotation.y -= dt * 28;

      if (e.type === 'drill_hound') {
        const moveVel = e.passive ? 0 : e.speed;
        stepHoundIK(e, moveVel);
      } else {
        e.pos.y = e.hoverY + Math.sin(e.t * 2.4) * 0.28;
        if (e.searchCone) {
          const pulse = e.passive ? 0.85 + Math.sin(e.t * 3) * 0.1 : e.attackCd < 0.45 ? 1.25 : 0.9;
          e.searchCone.scale.set(pulse, pulse, 1);
        }
      }

      if (e.passive || !player || !player.alive) continue;

      tmpToPlayer.copy(player.pos).sub(e.pos);
      const horizDist = Math.hypot(tmpToPlayer.x, tmpToPlayer.z);
      if (horizDist > 0.05) {
        e.rig.group.rotation.y = Math.atan2(tmpToPlayer.x, tmpToPlayer.z);
      }

      if (e.type === 'drill_hound') {
        if (horizDist > 1.9) {
          tmpDir.set(tmpToPlayer.x, 0, tmpToPlayer.z).normalize();
          tmpNext.copy(e.pos).addScaledVector(tmpDir, e.speed * dt);
          tmpLosA.copy(e.pos).setY(0.7);
          tmpLosB.copy(tmpNext).setY(0.7);
          if (ctx.physics.lineOfSight(tmpLosA, tmpLosB)) {
            e.pos.x = tmpNext.x;
            e.pos.z = tmpNext.z;
          }
        } else {
          e.attackCd -= dt;
          if (e.attackCd <= 0) {
            e.attackCd = 1.15;
            player.damage(e.elite ? 18 : 11, e.pos);
            ctx.audio.play('hound_fire', { pos: e.pos });
          }
        }
      } else {
        if (horizDist > 12) {
          tmpDir.set(tmpToPlayer.x, 0, tmpToPlayer.z).normalize();
          e.pos.addScaledVector(tmpDir, e.speed * dt);
        } else {
          tmpDir.set(-tmpToPlayer.z, 0, tmpToPlayer.x).normalize();
          e.pos.addScaledVector(tmpDir, e.speed * 0.65 * dt);
        }
        e.attackCd -= dt;
        if (e.attackCd <= 0 && horizDist < 28) {
          e.attackCd = 1.85;
          tmpWeakWorld.copy(e.pos);
          tmpDir.copy(player.eye).sub(tmpWeakWorld).normalize();
          ctx.combat.enemyShot(tmpWeakWorld, tmpDir, { damage: 8, range: 38 });
          ctx.audio.play('gull_fire', { pos: e.pos });
        }
      }
    }
  }

  function clear(): void {
    for (const e of list) root.remove(e.rig.group);
    list.length = 0;
  }

  return {
    list,
    spawn,
    raycast,
    aliveCount: () => list.filter((e) => e.alive).length,
    clear,
    alert: () => {},
    update,
  };
}

export function showcaseCrystalMachines(ctx: GameContext): ShowcaseResult {
  const enemies = createCrystalMachines(ctx);
  ctx.enemies = enemies;
  enemies.spawn('drill_hound', new THREE.Vector3(-1.4, 0, 0), { passive: true });
  enemies.spawn('saw_gull', new THREE.Vector3(1.5, 2.35, 0), { passive: true });
  enemies.spawn('drill_hound', new THREE.Vector3(0, 0, -2.5), { passive: true, elite: true });
  return {
    cam: [2.4, 1.85, 4.9],
    target: [0, 0.95, -0.5],
    update(dt: number) {
      enemies.update(dt);
    },
  };
}
