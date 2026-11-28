/**
 * Crystal-Corrupted Mining Machines (Extensible Archetype Registry):
 *  - `drill_hound`: 4-legged hydraulic drill rusher with dorsal crystal weakpoint
 *  - `saw_gull`: hovering surveyor drone with ventral crystal core & red telegraph
 *
 * 晶蚀机械混合体敌人系统：基于 engine/procedural/rig-core 构造可绑定骨骼，区分普通装甲与背/胸青晶弱点（2.2x 暴击）。
 */

import * as THREE from 'three';
import { bevelBox } from '../../../engine/core/geometry.js';
import type { EnemiesModule, EnemyInstance, EnemyRaycastHit, GameContext, ShowcaseResult } from '../../../engine/core/types.js';
import { iu as RigBuilder, pm as bindRig, type BoundRig } from '../../../engine/procedural/rig-core.js';
import type { QuarryCavernLevel } from '../level/quarry-cavern.js';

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
  drillSpin: THREE.Object3D | null;
  weakOffset: THREE.Vector3;
  weakRadius: number;
  bodyRadius: number;
  passive: boolean;
  hoverY: number;
  t: number;
}

const tmpDir = new THREE.Vector3();
const tmpToPlayer = new THREE.Vector3();
const tmpWeakWorld = new THREE.Vector3();
const tmpBodyWorld = new THREE.Vector3();
const tmpNext = new THREE.Vector3();

function sphereHit(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDist: number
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

function buildDrillHoundRig(mats: Record<string, THREE.Material>): { rig: BoundRig; drill: THREE.Object3D | null } {
  const rb = new RigBuilder();
  rb.bone('root', null, 0, 0.55, 0);
  rb.bone('head', 'root', 0, 0.05, 0.65);
  rb.bone('crystal', 'root', 0, 0.42, -0.1);
  rb.bone('legFL', 'root', -0.35, -0.1, 0.35);
  rb.bone('legFR', 'root', 0.35, -0.1, 0.35);
  rb.bone('legBL', 'root', -0.35, -0.1, -0.35);
  rb.bone('legBR', 'root', 0.35, -0.1, -0.35);

  rb.add('shell', 'root', bevelBox(0.68, 0.42, 1.05, 0.03), [1, 0.85, 0.25]);
  rb.add('metal', 'head', new THREE.ConeGeometry(0.18, 0.55, 6).rotateX(Math.PI / 2), [0.6, 0.65, 0.7]);
  rb.add('glow', 'crystal', bevelBox(0.32, 0.48, 0.32, 0.05), [1, 1, 1], false);
  for (const leg of ['legFL', 'legFR', 'legBL', 'legBR']) {
    rb.add('metal', leg, bevelBox(0.14, 0.48, 0.16, 0.02), [0.45, 0.5, 0.56]);
  }

  const def = rb.build();
  const rig = bindRig(def, mats, { radius: 1.4, center: [0, 0.6, 0] });
  return { rig, drill: rig.bones.head || null };
}

function buildSawGullRig(mats: Record<string, THREE.Material>): BoundRig {
  const rb = new RigBuilder();
  rb.bone('root', null, 0, 0, 0);
  rb.bone('wingL', 'root', -0.58, 0.08, 0);
  rb.bone('wingR', 'root', 0.58, 0.08, 0);
  rb.bone('core', 'root', 0, -0.22, 0.15);

  rb.add('shell', 'root', bevelBox(0.75, 0.28, 0.58, 0.03), [0.85, 0.5, 0.2]);
  rb.add('metal', 'wingL', bevelBox(0.65, 0.08, 0.35, 0.01), [0.65, 0.7, 0.75]);
  rb.add('metal', 'wingR', bevelBox(0.65, 0.08, 0.35, 0.01), [0.65, 0.7, 0.75]);
  rb.add('glow', 'core', new THREE.OctahedronGeometry(0.24, 0), [1, 1, 1], false);

  const def = rb.build();
  return bindRig(def, mats, { radius: 1.2, center: [0, 0, 0] });
}

export function createCrystalMachines(ctx: GameContext): EnemiesModule {
  const root = new THREE.Group();
  root.name = 'crystal-machines';
  ctx.scene.add(root);

  const matShell = ctx.mats.get('paint_yellow', { vertexColors: true });
  const matMetal = ctx.mats.get('gunmetal', { vertexColors: true });
  const matGlow = ctx.mats.emissive(0x22d3ee, 8.5);
  const matAlertGlow = ctx.mats.emissive(0xfb7185, 11);

  const list: InternalCrystalMachine[] = [];
  let nextId = 1;

  function spawn(typeRaw: string, pos: THREE.Vector3, opts: Record<string, any> = {}): EnemyInstance | null {
    const type: EnemyKind = typeRaw === 'saw_gull' || typeRaw === 'gull' ? 'saw_gull' : 'drill_hound';
    const elite = !!opts.elite;
    const scale = elite ? 1.45 : 1.0;

    const mats: Record<string, THREE.Material> = {
      shell: matShell,
      metal: matMetal,
      glow: elite ? matAlertGlow : matGlow,
    };

    let rig: BoundRig;
    let drillSpin: THREE.Object3D | null = null;
    if (type === 'drill_hound') {
      const built = buildDrillHoundRig(mats);
      rig = built.rig;
      drillSpin = built.drill;
    } else {
      rig = buildSawGullRig(mats);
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
      drillSpin,
      weakOffset: new THREE.Vector3(0, (type === 'drill_hound' ? 0.96 : -0.22) * scale, (type === 'drill_hound' ? -0.1 : 0.15) * scale),
      weakRadius: (type === 'drill_hound' ? 0.42 : 0.36) * scale,
      bodyRadius: 0.72 * scale,
      passive: !!opts.passive,
      hoverY,
      t: Math.random() * 10,
      damage(amount: number, point: THREE.Vector3, _dir: THREE.Vector3, part: string): boolean {
        if (!unit.alive) return false;
        unit.hp -= amount;
        unit.flashT = 0.1;
        ctx.fx.sparks?.(point, tmpDir.set(0, 1, 0), {
          count: part === 'weak' ? 12 : 6,
          color: part === 'weak' ? 0x67e8f9 : 0xffb347,
        });
        if (unit.hp <= 0) {
          unit.alive = false;
          unit.hp = 0;
          root.remove(unit.rig.group);
          ctx.fx.explosion?.(unit.pos.clone().setY(unit.pos.y + 0.7), { radius: elite ? 2.4 : 1.5, color: 0x22d3ee });
          const vein = (ctx.level as QuarryCavernLevel | undefined)?.veinField;
          vein?.spawnOreBurst(unit.pos.clone().setY(unit.pos.y + 0.6), elite ? 'crystal' : 'gold', elite ? 5 : 2);
          ctx.events.emit('enemy:killed', { enemy: unit, elite });
          ctx.audio.play(type === 'saw_gull' ? 'gull_die' : 'hound_die', { pos: unit.pos });
          return true;
        }
        return false;
      },
    };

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
      if (e.drillSpin) e.drillSpin.rotation.z += dt * 16;

      if (e.type === 'drill_hound') {
        const legSwing = Math.sin(e.t * 9) * 0.35;
        if (e.rig.bones.legFL) e.rig.bones.legFL.rotation.x = legSwing;
        if (e.rig.bones.legBR) e.rig.bones.legBR.rotation.x = legSwing;
        if (e.rig.bones.legFR) e.rig.bones.legFR.rotation.x = -legSwing;
        if (e.rig.bones.legBL) e.rig.bones.legBL.rotation.x = -legSwing;
      } else {
        e.pos.y = e.hoverY + Math.sin(e.t * 2.4) * 0.32;
        if (e.rig.bones.wingL) e.rig.bones.wingL.rotation.z = Math.sin(e.t * 5) * 0.14;
        if (e.rig.bones.wingR) e.rig.bones.wingR.rotation.z = -Math.sin(e.t * 5) * 0.14;
      }

      if (e.passive || !player || !player.alive) continue;

      tmpToPlayer.copy(player.pos).sub(e.pos);
      const horizDist = Math.hypot(tmpToPlayer.x, tmpToPlayer.z);
      if (horizDist > 0.05) {
        const yaw = Math.atan2(tmpToPlayer.x, tmpToPlayer.z);
        e.rig.group.rotation.y = yaw;
      }

      if (e.type === 'drill_hound') {
        if (horizDist > 1.9) {
          tmpDir.set(tmpToPlayer.x, 0, tmpToPlayer.z).normalize();
          tmpNext.copy(e.pos).addScaledVector(tmpDir, e.speed * dt);
          // Basic cliff avoidance / wall slide via physics raycast forward
          if (ctx.physics.lineOfSight(e.pos.clone().setY(0.7), tmpNext.clone().setY(0.7))) {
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
        // Saw Gull keeps mid-range aerial orbit and fires telegraphed plasma bolts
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
  enemies.spawn('saw_gull', new THREE.Vector3(1.5, 2.4, 0), { passive: true });
  enemies.spawn('drill_hound', new THREE.Vector3(0, 0, -2.5), { passive: true, elite: true });
  return {
    cam: [2.6, 2.0, 5.2],
    target: [0, 1.0, -0.5],
    update(dt: number) {
      enemies.update(dt);
    },
  };
}
