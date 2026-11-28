/**
 * Fine-grained sculpted instanced sub-voxel vein field with molten crater rim heating,
 * stalactite drops, magnetic ore pickups, crystal refraction, and proper HDR FX calls.
 * 精细雕刻实例化体素矿层：4 批复用 InstancedMesh、坑壁熔融余热、钟乳石坠落、磁吸矿石与折射晶刺。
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
  seed?: number;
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
  heat: number;
  flash: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  instIdx: number;
  alive: boolean;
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
    opts?: HitBlockOptions,
  ) => boolean;
  blastSphere: (center: THREE.Vector3, radius: number, baseDmg: number) => number;
  carveBeam: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    hitPoint: THREE.Vector3,
    hitBox: CollisionBox | null | undefined,
    dt: number,
    dmgPerSec: number,
  ) => RefractBeamSegment[];
  spawnOreBurst: (pos: THREE.Vector3, kind: VeinBlockKind, count: number) => void;
  spawnCrystalShards: (pos: THREE.Vector3, count: number) => void;
  update: (dt: number) => void;
  reset: () => void;
}

const MAX_INSTANCES = 1024;
const SURFACE_BY_KIND: Record<VeinBlockKind, string> = {
  rock: 'concrete',
  gold: 'metal',
  crystal: 'glass',
  stalactite: 'concrete',
};

const UP = new THREE.Vector3(0, 1, 0);
const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpHitNorm = new THREE.Vector3();
const tmpPos = new THREE.Vector3();
const tmpScale = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();
const tmpMat4 = new THREE.Matrix4();
const tmpCol = new THREE.Color();
const tmpBaseCol = new THREE.Color();
const tmpHotCol = new THREE.Color(0xff7a1a);
const tmpFlashCol = new THREE.Color(0xffffff);

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Build fractured basalt sub-voxel geometry normalized to ~1m bounds. */
function buildSculptedRockGeo(): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(0.62, 1).toNonIndexed();
  const pos = base.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const qx = Math.round(vx * 18);
    const qy = Math.round(vy * 18);
    const qz = Math.round(vz * 18);
    const n = hash3(qx, qy, qz);
    // Snap outward subtly toward chunky prism planes + chiseled ridges
    const s = 0.86 + n * 0.24;
    const flatY = Math.max(-0.52, Math.min(0.52, vy * s * 1.08));
    pos.setXYZ(i, vx * s * 1.05, flatY, vz * s * 1.05);
  }
  base.computeVertexNormals();
  return base;
}

/** Build gold-bearing ore chunk: faceted rock nodule with crystalline metallic shoulders. */
function buildSculptedGoldGeo(): THREE.BufferGeometry {
  const base = new THREE.DodecahedronGeometry(0.58, 1).toNonIndexed();
  const pos = base.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = hash3(Math.round(vx * 20), Math.round(vy * 20), Math.round(vz * 20));
    const ridge = n > 0.65 ? 1.24 : 0.88 + n * 0.18;
    pos.setXYZ(i, vx * ridge, vy * (0.94 + n * 0.15), vz * ridge);
  }
  base.computeVertexNormals();
  return base;
}

/** Build 3-spire hexagonal crystal cluster normalized around unit bounds. */
function buildCrystalClusterGeo(): THREE.BufferGeometry {
  const spires = [
    { rx: 0.34, h: 1.02, ox: 0, oz: 0, tiltX: 0.08, tiltZ: -0.06 },
    { rx: 0.22, h: 0.72, ox: 0.22, oz: 0.12, tiltX: 0.32, tiltZ: -0.28 },
    { rx: 0.2, h: 0.66, ox: -0.2, oz: -0.14, tiltX: -0.28, tiltZ: 0.26 },
  ];
  const positions: number[] = [];
  for (const sp of spires) {
    const cyl = new THREE.ConeGeometry(sp.rx, sp.h, 6, 1, false);
    cyl.rotateX(sp.tiltX);
    cyl.rotateZ(sp.tiltZ);
    cyl.translate(sp.ox, sp.h * 0.12 - 0.15, sp.oz);
    const ni = cyl.toNonIndexed();
    const p = ni.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    cyl.dispose();
    ni.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Build downward-tapering fluted cavern stalactite. */
function buildStalactiteGeo(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(0.46, 1.04, 7, 3).toNonIndexed();
  geo.rotateX(Math.PI);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.85 + hash3(Math.round(vx * 16), Math.round(vy * 16), Math.round(vz * 16)) * 0.28;
    pos.setXYZ(i, vx * n, vy, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createVeinField(ctx: GameContext): VeinFieldController {
  const root = new THREE.Group();
  root.name = 'vein-field';
  ctx.scene.add(root);

  const rockGeo = buildSculptedRockGeo();
  const goldGeo = buildSculptedGoldGeo();
  const crystalGeo = buildCrystalClusterGeo();
  const stalactiteGeo = buildStalactiteGeo();

  // 4 shared pooled PBR materials supporting per-instance HDR color/heat tinting
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x6b3a05,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.78,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.45,
    roughness: 0.16,
    metalness: 0.25,
  });
  const stalactiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.1,
  });

  function makeBatch(geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(geo, mat, MAX_INSTANCES);
    im.name = name;
    im.count = 0;
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.setColorAt(0, tmpFlashCol);
    root.add(im);
    return im;
  }

  const batches: Record<VeinBlockKind, THREE.InstancedMesh> = {
    rock: makeBatch(rockGeo, rockMat, 'vb-rock-inst'),
    gold: makeBatch(goldGeo, goldMat, 'vb-gold-inst'),
    crystal: makeBatch(crystalGeo, crystalMat, 'vb-crystal-inst'),
    stalactite: makeBatch(stalactiteGeo, stalactiteMat, 'vb-stalactite-inst'),
  };
  const counts: Record<VeinBlockKind, number> = { rock: 0, gold: 0, crystal: 0, stalactite: 0 };
  const byKind: Record<VeinBlockKind, VeinBlock[]> = { rock: [], gold: [], crystal: [], stalactite: [] };

  const oreGeoRock = bevelBox(0.18, 0.15, 0.18, 0.02);
  const oreGeoCrystal = bevelBox(0.12, 0.26, 0.12, 0.02);
  const oreMatRock = ctx.mats.get('concrete_dirty');
  const oreMatGold = ctx.mats.emissive(0xfbbf24, 5.5);
  const oreMatCrystal = ctx.mats.emissive(0x22d3ee, 8.5);
  const shardGeo = bevelBox(0.055, 0.055, 0.34, 0.01);
  const shardMat = ctx.mats.emissive(0x67e8f9, 10.5);

  const initialSpecs: MineBlockSpec[] = [];
  const blocks: VeinBlock[] = [];
  const blockByBox = new Map<CollisionBox, VeinBlock>();
  const falling: FallingHazard[] = [];
  const pickups: OrePickup[] = [];
  const shards: HomingShard[] = [];

  let nextId = 1;
  let dirtyVisual = false;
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

  function computeInstanceColor(blk: VeinBlock, out: THREE.Color): void {
    const ratio = blk.maxHp > 0 ? Math.max(0, blk.hp / blk.maxHp) : 1;
    const vJitter = 0.88 + hash3(blk.id, blk.x, blk.z) * 0.24;
    if (blk.kind === 'gold') {
      tmpBaseCol.setRGB(0.98 * vJitter, 0.72 * vJitter, 0.16);
    } else if (blk.kind === 'crystal') {
      const bright = 0.85 + (1 - ratio) * 0.45;
      tmpBaseCol.setRGB(0.18 * bright, 0.84 * bright, 1.05 * bright);
    } else if (blk.kind === 'stalactite') {
      tmpBaseCol.setRGB(0.36 * vJitter, 0.39 * vJitter, 0.45 * vJitter);
    } else {
      const dark = 0.7 + 0.3 * ratio;
      tmpBaseCol.setRGB(0.24 * vJitter * dark, 0.26 * vJitter * dark, 0.32 * vJitter * dark);
    }
    out.copy(tmpBaseCol);
    if (blk.heat > 0.01) {
      out.lerp(tmpHotCol, Math.min(0.85, blk.heat));
      if (blk.heat > 0.4) out.multiplyScalar(1 + (blk.heat - 0.4) * 0.75);
    }
    if (blk.flash > 0.01) {
      out.lerp(tmpFlashCol, Math.min(0.8, blk.flash));
    }
  }

  function syncBlockInstance(blk: VeinBlock): void {
    const im = batches[blk.kind];
    if (!blk.alive) {
      tmpPos.set(blk.x, blk.y - 40, blk.z);
      tmpQuat.identity();
      tmpScale.set(0.0001, 0.0001, 0.0001);
      tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
      im.setMatrixAt(blk.instIdx, tmpMat4);
      im.instanceMatrix.needsUpdate = true;
      return;
    }
    const punch = 1 - blk.flash * 0.09;
    tmpPos.set(blk.x, blk.y, blk.z);
    tmpEuler.set(blk.tiltX, blk.rotY, blk.tiltZ);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(blk.w * punch, blk.h * punch, blk.d * punch);
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
    im.setMatrixAt(blk.instIdx, tmpMat4);
    computeInstanceColor(blk, tmpCol);
    im.setColorAt(blk.instIdx, tmpCol);
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  function addBlock(spec: MineBlockSpec, record = true): VeinBlock {
    if (record) initialSpecs.push({ ...spec });

    const w = spec.w ?? 0.56;
    const h = spec.h ?? 0.56;
    const d = spec.d ?? 0.56;
    const defaultHp = spec.kind === 'stalactite' ? 28 : spec.kind === 'crystal' ? 46 : spec.kind === 'gold' ? 52 : 34;
    const hp = spec.hp ?? defaultHp;
    const slot = counts[spec.kind];
    if (slot >= MAX_INSTANCES) {
      throw new Error(`vein-field: exceeded ${MAX_INSTANCES} ${spec.kind} instances`);
    }
    counts[spec.kind] = slot + 1;

    const minX = spec.x - w * 0.5;
    const maxX = spec.x + w * 0.5;
    const minY = spec.y - h * 0.5;
    const maxY = spec.y + h * 0.5;
    const minZ = spec.z - d * 0.5;
    const maxZ = spec.z + d * 0.5;
    const id = nextId++;
    const box = ctx.physics.addBox(
      [minX, minY, minZ],
      [maxX, maxY, maxZ],
      { surface: SURFACE_BY_KIND[spec.kind], tag: `vb:blk:${id}` },
    );

    const h1 = hash3(spec.x * 3.1, spec.y * 5.7, spec.z * 7.3 + (spec.seed ?? id));
    const h2 = hash3(spec.z * 4.3, spec.x * 2.9, spec.y * 6.1);
    const crystalScale = spec.kind === 'crystal' ? 0.92 + h2 * 0.22 : 1.0;
    const tiltAmp = spec.kind === 'crystal' ? 0.72 : 0.24;
    const blk: VeinBlock = {
      id,
      kind: spec.kind,
      x: spec.x,
      y: spec.y,
      z: spec.z,
      w: w * crystalScale,
      h: h * crystalScale,
      d: d * crystalScale,
      hp,
      maxHp: hp,
      tier: 0,
      heat: 0,
      flash: 0,
      rotY: h1 * Math.PI * 2,
      tiltX: (h2 - 0.5) * tiltAmp,
      tiltZ: (h1 - 0.5) * tiltAmp,
      instIdx: slot,
      alive: true,
      box,
    };

    batches[spec.kind].count = counts[spec.kind];
    byKind[spec.kind].push(blk);
    syncBlockInstance(blk);

    blocks.push(blk);
    blockByBox.set(box, blk);
    stats.totalBlocks++;
    stats.remainingBlocks++;
    return blk;
  }

  function spawnOreBurst(pos: THREE.Vector3, kind: VeinBlockKind, count: number): void {
    const geo = kind === 'crystal' ? oreGeoCrystal : oreGeoRock;
    const mat = kind === 'crystal' ? oreMatCrystal : kind === 'gold' ? oreMatGold : oreMatRock;
    const val = kind === 'crystal' ? 10 : kind === 'gold' ? 7 : 2;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      m.castShadow = true;
      root.add(m);
      const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
      const spd = 2.2 + Math.random() * 2.8;
      pickups.push({
        kind,
        value: val,
        mesh: m,
        pos: m.position,
        vel: new THREE.Vector3(Math.cos(a) * spd, 3.6 + Math.random() * 2.6, Math.sin(a) * spd),
        age: 0,
      });
    }
  }

  function spawnCrystalShards(pos: THREE.Vector3, count: number): void {
    const n = Math.min(10, count);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      m.position.copy(pos);
      root.add(m);
      const a = (i / Math.max(1, n)) * Math.PI * 2;
      shards.push({
        mesh: m,
        pos: m.position,
        vel: new THREE.Vector3(Math.cos(a) * 11, 3 + Math.random() * 3, Math.sin(a) * 11),
        life: 2.2,
        damage: 24 + relicProvider('shard_burst') * 8,
      });
      stats.shardsFired++;
    }
  }

  function heatNeighbors(center: THREE.Vector3, radius: number, amount: number): void {
    for (let i = 0; i < blocks.length; i++) {
      const nb = blocks[i];
      if (!nb.alive) continue;
      const dist = Math.hypot(nb.x - center.x, nb.y - center.y, nb.z - center.z);
      if (dist <= radius) {
        const boost = amount * (1 - dist / (radius * 1.15));
        if (boost > 0.02) {
          nb.heat = Math.min(1, Math.max(nb.heat, boost));
          syncBlockInstance(nb);
        }
      }
    }
  }

  function shatterBlock(blk: VeinBlock, hitPoint: THREE.Vector3, dir: THREE.Vector3, opts?: HitBlockOptions): void {
    if (!blk.alive) return;
    blk.alive = false;
    blk.hp = 0;
    syncBlockInstance(blk);
    ctx.physics.removeBox(blk.box);
    blockByBox.delete(blk.box);
    stats.brokenBlocks++;
    stats.remainingBlocks = Math.max(0, stats.remainingBlocks - 1);
    if (blk.kind === 'crystal') stats.crystalBroken++;
    if (blk.kind === 'gold') stats.goldBroken++;

    tmpV1.set(blk.x, blk.y, blk.z);
    if (blk.kind === 'stalactite') {
      stats.stalactitesDropped++;
      const dropMesh = new THREE.Mesh(stalactiteGeo, stalactiteMat);
      dropMesh.scale.set(blk.w, blk.h, blk.d);
      dropMesh.position.copy(tmpV1);
      dropMesh.castShadow = true;
      root.add(dropMesh);
      falling.push({ mesh: dropMesh, pos: dropMesh.position, vy: -2.5, life: 2.0 });
    } else {
      const oreCount = blk.kind === 'crystal' ? 2 : blk.kind === 'gold' ? 2 : 1;
      spawnOreBurst(tmpV1, blk.kind, oreCount);
    }

    const col = blk.kind === 'crystal' ? 0x38bdf8 : blk.kind === 'gold' ? 0xfbbf24 : 0x64748b;
    tmpHitNorm.copy(dir).negate().normalize();
    ctx.fx.debris(hitPoint, {
      color: col,
      count: blk.kind === 'rock' ? 9 : 13,
      size: 0.11,
      speed: 6.5,
      normal: tmpHitNorm,
      spread: 0.85,
    });
    ctx.fx.sparks(hitPoint, tmpHitNorm, blk.kind === 'rock' ? 8 : 15);
    ctx.fx.dust(
      hitPoint,
      tmpHitNorm,
      blk.kind === 'rock' ? 0.72 : 0.9,
      blk.kind === 'crystal' ? 0.35 : 0.45,
      blk.kind === 'crystal' ? 0.85 : 0.42,
      blk.kind === 'crystal' ? 0.98 : 0.38,
    );
    ctx.render.lightPool?.flash?.(
      hitPoint,
      blk.kind === 'crystal' ? 0x38bdf8 : 0xffaa44,
      blk.kind === 'rock' ? 8 : 15,
      8,
      0.16,
    );

    heatNeighbors(tmpV1, Math.max(blk.w, blk.h, blk.d) * 2.1, 0.72);
    ctx.events.emit('vb:blockBroken', { kind: blk.kind, pos: tmpV1.clone(), totalBroken: stats.brokenBlocks });

    if (!opts?.noProc) {
      const relicShards = relicProvider('shard_burst') * 2;
      const baseCrystalShards = blk.kind === 'crystal' ? 2 : 0;
      const totalShards = (opts?.shardCount ?? 0) + relicShards + baseCrystalShards;
      if (totalShards > 0) spawnCrystalShards(tmpV1, totalShards);

      const chainStacks = relicProvider('resonant_chain');
      const rChain = opts?.chainRadius ?? (chainStacks > 0 ? 1.85 : 0);
      if (rChain > 0) {
        for (let i = 0; i < blocks.length; i++) {
          const nb = blocks[i];
          if (!nb.alive || nb === blk) continue;
          const dist = Math.hypot(nb.x - blk.x, nb.y - blk.y, nb.z - blk.z);
          if (dist <= rChain) {
            damageBlock(nb, 34 * Math.max(1, chainStacks), tmpV2.set(nb.x, nb.y, nb.z), dir, { noProc: true });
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
    opts?: HitBlockOptions,
  ): boolean {
    if (!blk.alive) return false;
    const mult = 1 + relicProvider('thermal_overdrive') * 0.45;
    blk.hp -= dmg * mult;
    if (blk.hp <= 0) {
      shatterBlock(blk, hitPoint, dir, opts);
      return true;
    }
    const ratio = blk.hp / blk.maxHp;
    blk.tier = ratio < 0.38 ? 2 : ratio < 0.72 ? 1 : 0;
    blk.heat = Math.min(1, blk.heat + 0.48);
    blk.flash = 1.0;
    dirtyVisual = true;
    syncBlockInstance(blk);

    tmpHitNorm.copy(dir).negate().normalize();
    ctx.fx.sparks(hitPoint, tmpHitNorm, 5);
    ctx.fx.debris(hitPoint, {
      color: blk.kind === 'crystal' ? 0x67e8f9 : blk.kind === 'gold' ? 0xfbbf24 : 0x64748b,
      count: 3,
      size: 0.08,
      speed: 4.5,
      normal: tmpHitNorm,
      spread: 0.7,
    });
    ctx.render.lightPool?.flash?.(hitPoint, blk.kind === 'crystal' ? 0x38bdf8 : 0xff9f43, 6, 5, 0.08);
    return false;
  }

  function hitByBox(
    box: CollisionBox | null | undefined,
    dmg: number,
    hitPoint: THREE.Vector3,
    dir: THREE.Vector3,
    opts?: HitBlockOptions,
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
      const cragJitter = 0.86 + hash3(blk.x * 2, blk.y * 2, blk.z * 2) * 0.28;
      if (dist <= effRadius * cragJitter) {
        const falloff = Math.max(0.25, 1 - (dist / (effRadius * 1.15)) * 0.55);
        tmpV1.set(blk.x, blk.y, blk.z);
        tmpDir.copy(tmpV1).sub(center);
        if (tmpDir.lengthSq() < 1e-6) tmpDir.set(0, 1, 0);
        else tmpDir.normalize();
        if (damageBlock(blk, baseDmg * falloff, tmpV1, tmpDir, { chainRadius: chainStacks > 0 ? 1.8 : 0 })) broken++;
      } else if (dist <= effRadius * 1.45) {
        blk.heat = Math.min(1, blk.heat + 0.78);
        dirtyVisual = true;
        syncBlockInstance(blk);
      }
    }

    const boomScale = Math.max(0.85, Math.min(2.2, effRadius * 0.45));
    ctx.fx.explosion(center, boomScale);
    ctx.fx.debris(center, { color: 0xf59e0b, count: 16, size: 0.14, speed: 8.5, normal: UP, spread: 1.0 });
    ctx.fx.dust(center, UP, 1.5, 0.48, 0.44, 0.4);
    ctx.render.lightPool?.flash?.(center, 0xff9233, 28, 16, 0.35);
    ctx.events.emit('vb:cameraShake', { trauma: 0.48 });
    return broken;
  }

  function carveBeam(
    _origin: THREE.Vector3,
    dir: THREE.Vector3,
    hitPoint: THREE.Vector3,
    hitBox: CollisionBox | null | undefined,
    dt: number,
    dmgPerSec: number,
  ): RefractBeamSegment[] {
    const segments: RefractBeamSegment[] = [];
    const hitBlk = hitBox ? blockByBox.get(hitBox) || null : null;

    if (hitBlk) {
      const isCrystal = hitBlk.kind === 'crystal';
      damageBlock(hitBlk, dmgPerSec * dt, hitPoint, dir);

      if (isCrystal) {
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
          if (bp.distanceTo(hitPoint) <= 4.5) targets.push({ pos: bp, enemyIdx: -1, blockIdx: j });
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
    // 0) Decay molten rim heat & punch flash across live voxels without GC
    if (dirtyVisual) {
      let anyWarm = false;
      for (let i = 0; i < blocks.length; i++) {
        const blk = blocks[i];
        if (!blk.alive || (blk.heat <= 0.005 && blk.flash <= 0.005)) continue;
        blk.heat = Math.max(0, blk.heat - dt * 0.55);
        blk.flash = Math.max(0, blk.flash - dt * 7.5);
        syncBlockInstance(blk);
        if (blk.heat > 0.005 || blk.flash > 0.005) anyWarm = true;
      }
      dirtyVisual = anyWarm;
    }

    // 1) Falling stalactite impacts
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i];
      f.vy -= 22 * dt;
      f.pos.y += f.vy * dt;
      f.life -= dt;
      if (f.pos.y <= 0.35 || f.life <= 0) {
        ctx.fx.explosion(f.pos, 1.3);
        ctx.fx.debris(f.pos, { color: 0x94a3b8, count: 14, size: 0.16, speed: 7.5, normal: UP, spread: 0.9 });
        ctx.fx.dust(f.pos, UP, 1.4, 0.45, 0.45, 0.48);
        ctx.render.lightPool?.flash?.(f.pos, 0xffaa44, 18, 12, 0.25);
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
          ctx.fx.sparks(sh.pos, tmpDir.clone().negate(), 6);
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
    }
    for (const f of falling) root.remove(f.mesh);
    for (const p of pickups) root.remove(p.mesh);
    for (const sh of shards) root.remove(sh.mesh);
    blocks.length = 0;
    blockByBox.clear();
    falling.length = 0;
    pickups.length = 0;
    shards.length = 0;
    counts.rock = 0;
    counts.gold = 0;
    counts.crystal = 0;
    counts.stalactite = 0;
    byKind.rock.length = 0;
    byKind.gold.length = 0;
    byKind.crystal.length = 0;
    byKind.stalactite.length = 0;
    for (const k of ['rock', 'gold', 'crystal', 'stalactite'] as VeinBlockKind[]) {
      batches[k].count = 0;
    }

    stats.totalBlocks = 0;
    stats.brokenBlocks = 0;
    stats.remainingBlocks = 0;
    stats.oreCollected = 0;
    stats.crystalBroken = 0;
    stats.goldBroken = 0;
    stats.stalactitesDropped = 0;
    stats.shardsFired = 0;
    dirtyVisual = false;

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
