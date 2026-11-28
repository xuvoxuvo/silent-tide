/**
 * Modular destructible ore/rock blocks, 3-state shared materials, falling stalactites,
 * magnetic ore pickups, and crystal-shard proc projectiles.
 * 可破坏矿层集群：3 档复用材质、碰撞盒实时注销、钟乳石坠落、磁吸矿块与弹射晶刺。
 */

import * as THREE from 'three';
import { bevelBox } from '../../../engine/core/geometry.js';
import type { CollisionBox, GameContext } from '../../../engine/core/types.js';

export type VeinBlockKind = 'rock' | 'gold' | 'crystal' | 'stalactite';

export interface MineBlockSpec {
  x: number;
  y: number;
  z: number;
  w?: number;
  h?: number;
  d?: number;
  kind: VeinBlockKind;
  hp?: number;
}

export interface VeinBlock {
  id: number;
  kind: VeinBlockKind;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  hp: number;
  maxHp: number;
  tier: number;
  alive: boolean;
  mesh: THREE.Mesh;
  box: CollisionBox;
}

export interface RefractBeamSegment {
  from: THREE.Vector3;
  to: THREE.Vector3;
}

export interface FallingHazard {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vy: number;
  life: number;
}

export interface OrePickup {
  kind: VeinBlockKind;
  value: number;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
}

export interface HomingShard {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
}

export interface VeinFieldStats {
  totalBlocks: number;
  brokenBlocks: number;
  remainingBlocks: number;
  oreCollected: number;
  crystalBroken: number;
  goldBroken: number;
  stalactitesDropped: number;
  shardsFired: number;
}

export interface HitBlockOptions {
  noProc?: boolean;
  shardCount?: number;
  chainRadius?: number;
}

const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

const SURFACE_BY_KIND: Record<VeinBlockKind, string> = {
  rock: 'concrete',
  gold: 'metal',
  crystal: 'glass',
  stalactite: 'concrete',
};

export interface VeinFieldController {
  root: THREE.Group;
  blocks: VeinBlock[];
  stats: VeinFieldStats;
  getRelicStacks: (id: string) => number;
  setRelicProvider: (fn: (id: string) => number) => void;
  addBlock: (spec: MineBlockSpec) => VeinBlock;
  findByBox: (box: CollisionBox | null | undefined) => VeinBlock | null;
  hitByBox: (
    box: CollisionBox | null | undefined,
    dmg: number,
    hitPoint: THREE.Vector3,
    dir: THREE.Vector3,
    opts?: HitBlockOptions
  ) => boolean;
  blastSphere: (center: THREE.Vector3, radius: number, baseDmg: number) => number;
  carveBeam: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    hitPoint: THREE.Vector3,
    hitBox: CollisionBox | null | undefined,
    dt: number,
    dmgPerSec: number
  ) => RefractBeamSegment[];
  spawnOreBurst: (pos: THREE.Vector3, kind: VeinBlockKind, count: number) => void;
  spawnCrystalShards: (pos: THREE.Vector3, count: number) => void;
  update: (dt: number) => void;
  reset: () => void;
}

export function createVeinField(ctx: GameContext): VeinFieldController {
  const root = new THREE.Group();
  root.name = 'vein-field';
  ctx.scene.add(root);

  // State-tiered pooled materials (never per-instance materials)
  const rockMats = [
    ctx.mats.get('steel_dark', { triplanar: true }),
    ctx.mats.get('concrete_dirty', { triplanar: true }),
    ctx.mats.get('steel_rust', { triplanar: true }),
  ];
  const goldMats = [
    ctx.mats.get('brass', { triplanar: true }),
    ctx.mats.get('paint_yellow', { triplanar: true }),
    ctx.mats.emissive(0xfbbf24, 3.2),
  ];
  const crystalMats = [
    ctx.mats.emissive(0x22d3ee, 4.5),
    ctx.mats.emissive(0x67e8f9, 7.5),
    ctx.mats.emissive(0xe0f2fe, 11.0),
  ];
  const stalactiteMats = [
    ctx.mats.get('concrete', { triplanar: true }),
    ctx.mats.get('concrete_dirty', { triplanar: true }),
    ctx.mats.get('steel_dark', { triplanar: true }),
  ];

  const oreGeoRock = bevelBox(0.2, 0.16, 0.2, 0.02);
  const oreGeoCrystal = bevelBox(0.14, 0.28, 0.14, 0.02);
  const oreMatRock = ctx.mats.get('concrete_dirty');
  const oreMatGold = ctx.mats.emissive(0xfbbf24, 5.5);
  const oreMatCrystal = ctx.mats.emissive(0x22d3ee, 8.5);
  const shardGeo = bevelBox(0.06, 0.06, 0.34, 0.01);
  const shardMat = ctx.mats.emissive(0x67e8f9, 10.5);

  const initialSpecs: MineBlockSpec[] = [];
  const blocks: VeinBlock[] = [];
  const blockByBox = new Map<CollisionBox, VeinBlock>();
  const falling: FallingHazard[] = [];
  const pickups: OrePickup[] = [];
  const shards: HomingShard[] = [];

  let nextId = 1;
  let relicProvider: (id: string) => number = () => 0;

  const stats: VeinFieldStats = {
    totalBlocks: 0,
    brokenBlocks: 0,
    remainingBlocks: 0,
    oreCollected: 0,
    crystalBroken: 0,
    goldBroken: 0,
    stalactitesDropped: 0,
    shardsFired: 0,
  };

  function matFor(kind: VeinBlockKind, tier: number): THREE.Material {
    const t = Math.max(0, Math.min(2, tier));
    if (kind === 'gold') return goldMats[t];
    if (kind === 'crystal') return crystalMats[t];
    if (kind === 'stalactite') return stalactiteMats[t];
    return rockMats[t];
  }

  function addBlock(spec: MineBlockSpec, record = true): VeinBlock {
    const w = spec.w ?? 1.1;
    const h = spec.h ?? 1.1;
    const d = spec.d ?? 1.1;
    const defaultHp =
      spec.kind === 'crystal' ? 75 : spec.kind === 'gold' ? 65 : spec.kind === 'stalactite' ? 35 : 50;
    const maxHp = spec.hp ?? defaultHp;
    const id = nextId++;

    const geo =
      spec.kind === 'stalactite'
        ? new THREE.ConeGeometry(w * 0.48, h, 7).rotateX(Math.PI)
        : spec.kind === 'crystal'
          ? bevelBox(w, h, d, 0.08)
          : bevelBox(w, h, d, 0.04);

    const mesh = new THREE.Mesh(geo, matFor(spec.kind, 0));
    mesh.position.set(spec.x, spec.y, spec.z);
    if (spec.kind === 'crystal') mesh.rotation.set((id % 3) * 0.14 - 0.14, (id % 5) * 0.25, ((id >> 1) % 3) * 0.12 - 0.12);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);

    const box = ctx.physics.addBox(
      [spec.x - w * 0.5, spec.y - h * 0.5, spec.z - d * 0.5],
      [spec.x + w * 0.5, spec.y + h * 0.5, spec.z + d * 0.5],
      {
        surface: SURFACE_BY_KIND[spec.kind],
        tag: `vb:blk:${id}`,
        noNav: false,
      }
    );

    const blk: VeinBlock = {
      id,
      kind: spec.kind,
      x: spec.x,
      y: spec.y,
      z: spec.z,
      w,
      h,
      d,
      hp: maxHp,
      maxHp,
      tier: 0,
      alive: true,
      mesh,
      box,
    };

    blocks.push(blk);
    blockByBox.set(box, blk);
    if (record) initialSpecs.push({ ...spec, hp: maxHp });
    stats.totalBlocks++;
    stats.remainingBlocks++;
    return blk;
  }

  function spawnOreBurst(pos: THREE.Vector3, kind: VeinBlockKind, count: number): void {
    const value = kind === 'crystal' ? 3 : kind === 'gold' ? 2 : 1;
    const geo = kind === 'crystal' ? oreGeoCrystal : oreGeoRock;
    const mat = kind === 'crystal' ? oreMatCrystal : kind === 'gold' ? oreMatGold : oreMatRock;
    for (let i = 0; i < count; i++) {
      if (pickups.length >= 64) {
        const old = pickups.shift()!;
        root.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      root.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 3.0;
      pickups.push({
        kind,
        value,
        mesh,
        pos: mesh.position,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.5 + Math.random() * 2.5, Math.sin(ang) * spd),
        age: 0,
      });
    }
  }

  function spawnCrystalShards(pos: THREE.Vector3, count: number): void {
    const aliveEnemies = ctx.enemies.list.filter((e) => e.alive);
    if (!aliveEnemies.length || count <= 0) return;
    for (let i = 0; i < count; i++) {
      if (shards.length >= 48) {
        const old = shards.shift()!;
        root.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(shardGeo, shardMat);
      mesh.position.copy(pos).add(tmpV1.set((Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4));
      root.add(mesh);
      const target = aliveEnemies[i % aliveEnemies.length];
      tmpDir.copy(target.pos).add(tmpV2.set(0, 0.9, 0)).sub(mesh.position).normalize();
      tmpDir.y += 0.35;
      tmpDir.normalize();
      shards.push({
        mesh,
        pos: mesh.position,
        vel: tmpDir.clone().multiplyScalar(15),
        life: 1.6,
        damage: 16,
      });
      stats.shardsFired++;
    }
  }

  function shatterBlock(blk: VeinBlock, hitPoint: THREE.Vector3, dir: THREE.Vector3, opts?: HitBlockOptions): void {
    if (!blk.alive) return;
    blk.alive = false;
    blk.hp = 0;
    blk.mesh.visible = false;
    ctx.physics.removeBox(blk.box);
    blockByBox.delete(blk.box);
    stats.brokenBlocks++;
    stats.remainingBlocks = Math.max(0, stats.remainingBlocks - 1);
    if (blk.kind === 'crystal') stats.crystalBroken++;
    if (blk.kind === 'gold') stats.goldBroken++;

    tmpV1.set(blk.x, blk.y, blk.z);
    if (blk.kind === 'stalactite') {
      stats.stalactitesDropped++;
      const dropMesh = new THREE.Mesh(blk.mesh.geometry, stalactiteMats[1]);
      dropMesh.position.copy(tmpV1);
      root.add(dropMesh);
      falling.push({ mesh: dropMesh, pos: dropMesh.position, vy: -2.5, life: 2.0 });
    } else {
      const oreCount = blk.kind === 'crystal' ? 3 : blk.kind === 'gold' ? 3 : 1;
      spawnOreBurst(tmpV1, blk.kind, oreCount);
    }

    const col = blk.kind === 'crystal' ? 0x22d3ee : blk.kind === 'gold' ? 0xfbbf24 : 0x64748b;
    ctx.fx.debris?.(hitPoint, tmpDir.copy(dir).negate(), { count: 7, color: col, size: 0.14 });
    ctx.fx.sparks?.(hitPoint, tmpDir.copy(dir).negate(), {
      count: blk.kind === 'rock' ? 6 : 12,
      color: blk.kind === 'crystal' ? 0x67e8f9 : 0xffb347,
    });
    ctx.events.emit('vb:blockBroken', { kind: blk.kind, pos: tmpV1.clone(), totalBroken: stats.brokenBlocks });

    if (!opts?.noProc) {
      const relicShards = relicProvider('shard_burst') * 2;
      const baseCrystalShards = blk.kind === 'crystal' ? 2 : 0;
      const totalShards = (opts?.shardCount ?? 0) + relicShards + baseCrystalShards;
      if (totalShards > 0) spawnCrystalShards(tmpV1, totalShards);

      const chainStacks = relicProvider('resonant_chain');
      const rChain = opts?.chainRadius ?? (chainStacks > 0 ? 2.2 : 0);
      if (rChain > 0) {
        for (const nb of blocks) {
          if (!nb.alive || nb === blk) continue;
          const dist = Math.hypot(nb.x - blk.x, nb.y - blk.y, nb.z - blk.z);
          if (dist <= rChain) {
            damageBlock(nb, 38 * Math.max(1, chainStacks), tmpV2.set(nb.x, nb.y, nb.z), dir, { noProc: true });
          }
        }
      }
    }
  }

  function damageBlock(
    blk: VeinBlock,
    dmg: number,
    hitPoint: THREE.Vector3,
    dir: THREE.Vector3,
    opts?: HitBlockOptions
  ): boolean {
    if (!blk.alive) return false;
    const mult = 1 + relicProvider('thermal_overdrive') * 0.45;
    blk.hp -= dmg * mult;
    if (blk.hp <= 0) {
      shatterBlock(blk, hitPoint, dir, opts);
      return true;
    }
    const ratio = blk.hp / blk.maxHp;
    const nextTier = ratio < 0.38 ? 2 : ratio < 0.72 ? 1 : 0;
    if (nextTier !== blk.tier) {
      blk.tier = nextTier;
      blk.mesh.material = matFor(blk.kind, nextTier);
    }
    ctx.fx.sparks?.(hitPoint, tmpDir.copy(dir).negate(), {
      count: 4,
      color: blk.kind === 'crystal' ? 0x67e8f9 : 0xfbbf24,
    });
    return false;
  }

  function hitByBox(
    box: CollisionBox | null | undefined,
    dmg: number,
    hitPoint: THREE.Vector3,
    dir: THREE.Vector3,
    opts?: HitBlockOptions
  ): boolean {
    if (!box) return false;
    const blk = blockByBox.get(box);
    if (!blk) return false;
    return damageBlock(blk, dmg, hitPoint, dir, opts);
  }

  function blastSphere(center: THREE.Vector3, radius: number, baseDmg: number): number {
    const chainStacks = relicProvider('resonant_chain');
    const effRadius = radius * (1 + chainStacks * 0.2);
    let broken = 0;

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (!blk.alive) continue;
      const dist = Math.hypot(blk.x - center.x, blk.y - center.y, blk.z - center.z);
      if (blk.kind === 'stalactite' && dist <= effRadius * 1.65) {
        tmpV1.set(blk.x, blk.y, blk.z);
        tmpDir.set(0, -1, 0);
        if (damageBlock(blk, blk.maxHp + 10, tmpV1, tmpDir, { noProc: true })) broken++;
        continue;
      }
      if (dist <= effRadius) {
        const falloff = 1 - (dist / effRadius) * 0.45;
        tmpV1.set(blk.x, blk.y, blk.z);
        tmpDir.copy(tmpV1).sub(center).normalize();
        if (damageBlock(blk, baseDmg * falloff, tmpV1, tmpDir, { chainRadius: chainStacks > 0 ? 2.2 : 0 })) broken++;
      }
    }

    ctx.fx.explosion?.(center, { radius: effRadius, color: 0xf59e0b });
    return broken;
  }

  function carveBeam(
    _origin: THREE.Vector3,
    dir: THREE.Vector3,
    hitPoint: THREE.Vector3,
    hitBox: CollisionBox | null | undefined,
    dt: number,
    dmgPerSec: number
  ): RefractBeamSegment[] {
    const segments: RefractBeamSegment[] = [];
    const hitBlk = hitBox ? blockByBox.get(hitBox) || null : null;

    if (hitBlk) {
      const isCrystal = hitBlk.kind === 'crystal';
      damageBlock(hitBlk, dmgPerSec * dt, hitPoint, dir);

      if (isCrystal) {
        // 3-way prism refraction onto nearby enemies or adjacent mineral blocks
        const targets: Array<{ pos: THREE.Vector3; enemyIdx: number; blockIdx: number }> = [];
        for (let i = 0; i < ctx.enemies.list.length && targets.length < 3; i++) {
          const e = ctx.enemies.list[i];
          if (!e.alive) continue;
          const ep = e.pos.clone().setY(e.pos.y + 0.85);
          if (ep.distanceTo(hitPoint) <= 18) targets.push({ pos: ep, enemyIdx: i, blockIdx: -1 });
        }
        for (let j = 0; j < blocks.length && targets.length < 3; j++) {
          const b = blocks[j];
          if (!b.alive || b === hitBlk) continue;
          const bp = new THREE.Vector3(b.x, b.y, b.z);
          if (bp.distanceTo(hitPoint) <= 6.5) targets.push({ pos: bp, enemyIdx: -1, blockIdx: j });
        }
        for (const tgt of targets) {
          segments.push({ from: hitPoint.clone(), to: tgt.pos });
          if (tgt.enemyIdx >= 0) {
            const enemy = ctx.enemies.list[tgt.enemyIdx];
            tmpDir.copy(tgt.pos).sub(hitPoint).normalize();
            enemy.damage(dmgPerSec * 0.72 * dt, tgt.pos, tmpDir, 'weak');
          } else if (tgt.blockIdx >= 0) {
            const b = blocks[tgt.blockIdx];
            tmpDir.copy(tgt.pos).sub(hitPoint).normalize();
            damageBlock(b, dmgPerSec * 0.65 * dt, tgt.pos, tmpDir, { noProc: true });
          }
        }
      }
    }

    return segments;
  }

  function update(dt: number): void {
    // 1) Falling stalactite impacts
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i];
      f.vy -= 22 * dt;
      f.pos.y += f.vy * dt;
      f.life -= dt;
      if (f.pos.y <= 0.35 || f.life <= 0) {
        ctx.fx.explosion?.(f.pos, { radius: 2.6, color: 0x94a3b8 });
        ctx.combat.explode(f.pos, 3.8, 85, 'stalactite');
        ctx.events.emit('impact', { point: f.pos.clone(), surface: 'concrete', from: 'player' });
        root.remove(f.mesh);
        falling.splice(i, 1);
      }
    }

    // 2) Magnetic ore pickups pull into player
    const player = ctx.player;
    const magnetRange = 6.5 + relicProvider('kinetic_orbit') * 2.5;
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.age += dt;
      p.mesh.rotation.y += dt * 3.5;
      p.mesh.rotation.x += dt * 2.1;

      if (player && player.alive) {
        tmpV1.copy(player.pos).setY(player.pos.y + 0.9);
        const dist = tmpV1.distanceTo(p.pos);
        if (dist < 1.05 && p.age > 0.12) {
          stats.oreCollected += p.value;
          ctx.events.emit('vb:ore', { amount: p.value, kind: p.kind, total: stats.oreCollected });
          if (relicProvider('kinetic_orbit') > 0) player.heal(3);
          root.remove(p.mesh);
          pickups.splice(i, 1);
          continue;
        }
        if (dist < magnetRange && p.age > 0.18) {
          tmpDir.copy(tmpV1).sub(p.pos).normalize();
          const pull = 12 + (1 - dist / magnetRange) * 14;
          p.vel.lerp(tmpDir.multiplyScalar(pull), Math.min(1, dt * 8));
        } else {
          p.vel.y -= 14 * dt;
        }
      } else {
        p.vel.y -= 14 * dt;
      }

      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.22) {
        p.pos.y = 0.22;
        p.vel.y = Math.max(0, -p.vel.y * 0.35);
        p.vel.x *= 0.84;
        p.vel.z *= 0.84;
      }
    }

    // 3) Homing crystal shard projectiles
    for (let i = shards.length - 1; i >= 0; i--) {
      const sh = shards[i];
      sh.life -= dt;
      let nearest: (typeof ctx.enemies.list)[number] | null = null;
      let bestDist = 18;
      for (const e of ctx.enemies.list) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(sh.pos);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }
      if (nearest) {
        tmpV1.copy(nearest.pos).setY(nearest.pos.y + 0.85);
        tmpDir.copy(tmpV1).sub(sh.pos).normalize().multiplyScalar(19);
        sh.vel.lerp(tmpDir, Math.min(1, dt * 7));
        if (bestDist < 0.95) {
          tmpDir.copy(sh.vel).normalize();
          nearest.damage(sh.damage, sh.pos.clone(), tmpDir, 'weak');
          ctx.fx.sparks?.(sh.pos, tmpDir.clone().negate(), { count: 6, color: 0x67e8f9 });
          root.remove(sh.mesh);
          shards.splice(i, 1);
          continue;
        }
      }
      sh.pos.addScaledVector(sh.vel, dt);
      sh.mesh.lookAt(tmpV2.copy(sh.pos).add(sh.vel));
      if (sh.life <= 0) {
        root.remove(sh.mesh);
        shards.splice(i, 1);
      }
    }
  }

  function reset(): void {
    for (const blk of blocks) {
      if (blk.alive) ctx.physics.removeBox(blk.box);
      root.remove(blk.mesh);
    }
    for (const f of falling) root.remove(f.mesh);
    for (const p of pickups) root.remove(p.mesh);
    for (const sh of shards) root.remove(sh.mesh);
    blocks.length = 0;
    blockByBox.clear();
    falling.length = 0;
    pickups.length = 0;
    shards.length = 0;

    stats.totalBlocks = 0;
    stats.brokenBlocks = 0;
    stats.remainingBlocks = 0;
    stats.oreCollected = 0;
    stats.crystalBroken = 0;
    stats.goldBroken = 0;
    stats.stalactitesDropped = 0;
    stats.shardsFired = 0;

    for (const spec of initialSpecs) addBlock(spec, false);
    ctx.physics.build();
  }

  return {
    root,
    blocks,
    stats,
    getRelicStacks: (id) => relicProvider(id),
    setRelicProvider: (fn) => {
      relicProvider = fn;
    },
    addBlock: (spec) => addBlock(spec, true),
    findByBox: (box) => (box ? blockByBox.get(box) || null : null),
    hitByBox,
    blastSphere,
    carveBeam,
    spawnOreBurst,
    spawnCrystalShards,
    update,
    reset,
  };
}
