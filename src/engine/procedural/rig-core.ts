/**
 * Reusable procedural skeletal rig builder, SkinnedMesh binder, 3-DOF leg IK solver & analytical hitboxes.
 * 可复用程序化骨骼构建器、SkinnedMesh 蒙皮绑定、3-DOF 腿部 IK 求解器与解析射线碰撞体。
 */

import * as THREE from 'three';
import { Dc, Wi, ot, sa } from '../core/geometry.js';
import type { AudioLoopHandle, EnemyInstance, GameContext } from '../core/types.js';

export type Vec3Tuple = [number, number, number];
export type Vec3Input = readonly number[];

export interface RigBoneDef {
  name: string;
  parent: number;
  local: Vec3Tuple;
  world: Vec3Tuple;
  i: number;
}

export interface RigExtraBuildResult {
  geometry: THREE.BufferGeometry;
  slots: string[];
  bones: RigBoneDef[];
  tris: number;
}

export interface RigBuildResult {
  geometry: THREE.BufferGeometry;
  slots: string[];
  bones: RigBoneDef[];
  tris: number;
  extra?: RigExtraBuildResult;
}

export interface BoundRig {
  group: THREE.Group;
  mesh: THREE.SkinnedMesh;
  bones: Record<string, THREE.Bone>;
  skeleton: THREE.Skeleton;
  extraMesh: THREE.SkinnedMesh | null;
}

export interface LegIKOut {
  abd: number;
  hip: number;
  knee: number;
  reach: number;
}

export interface Spring1D {
  x: number;
  v: number;
}

export interface EnemyMaterials {
  shell: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  lensBase: THREE.MeshBasicMaterial;
  disc: THREE.MeshBasicMaterial;
  cone: THREE.ShaderMaterial;
}

export interface RayHitAccum {
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  enemy: InternalEnemyInstance | null;
  part: string;
}

export interface InternalEnemyInstance extends EnemyInstance {
  id: number;
  type: string;
  active: boolean;
  hp: number;
  passive: boolean;
  hasToken: boolean;
  mode: string;
  modeT: number;
  seeT: number;
  noSeeT: number;
  senseT: number;
  exposure: number;
  los: boolean;
  home: THREE.Vector3;
  lastKnown: THREE.Vector3;
  sensor: THREE.Vector3;
  fwd: THREE.Vector3;
  yaw: number;
  gy?: number;
  gp?: number;
  sink?: number;
  loop?: AudioLoopHandle | null;
  _activate(pos: THREE.Vector3, opts?: Record<string, any>): void;
  _deactivate(): void;
  _raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, hit: RayHitAccum): boolean;
  _update(dt: number): void;
}

export interface EnemyManagerHandle {
  G: GameContext;
  rng: () => number;
  list: InternalEnemyInstance[];
  t: number;
  playerSpeed: number;
  tokens: number;
  tokenT: number;
  lastType: string;
  wantT: Record<string, number>;
  mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry;
  requestToken(enemy: InternalEnemyInstance): boolean;
  releaseToken(enemy: InternalEnemyInstance): void;
  think(enemy: InternalEnemyInstance, dt: number, spotDelay: number): void;
  rally(center: THREE.Vector3, radius: number, target: THREE.Vector3, source: InternalEnemyInstance): void;
  provoke(enemy: InternalEnemyInstance): void;
  fireBolt(pos: THREE.Vector3, dir: THREE.Vector3, source?: InternalEnemyInstance): void;
  addWreck(enemy: InternalEnemyInstance): void;
  retire(enemy: InternalEnemyInstance): void;
}

export class iu {
  bones: RigBoneDef[] = [];
  index: Record<string, number> = {};
  slots: Record<string, THREE.BufferGeometry[]> = {};
  order: string[] = [];

  bone(name: string, parentName: string | null, x = 0, y = 0, z = 0): RigBoneDef {
    const parentBone = parentName ? this.bones[this.index[parentName]] : null;
    if (parentName && !parentBone) throw new Error('rig: unknown parent bone ' + parentName);
    const def: RigBoneDef = {
      name,
      parent: parentBone ? parentBone.i : -1,
      local: [x, y, z],
      world: [x + (parentBone ? parentBone.world[0] : 0), y + (parentBone ? parentBone.world[1] : 0), z + (parentBone ? parentBone.world[2] : 0)],
      i: this.bones.length,
    };
    this.index[name] = def.i;
    this.bones.push(def);
    return def;
  }

  add(slot: string, boneName: string, geo: THREE.BufferGeometry, color: Vec3Input = [1, 1, 1], skyShade = true): this {
    const bone = this.bones[this.index[boneName]];
    if (!bone) throw new Error('rig: unknown bone ' + boneName);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') geo.deleteAttribute(key);
    }
    const count = geo.attributes.position.count;
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    geo.translate(bone.world[0], bone.world[1], bone.world[2]);
    const colors = new Float32Array(count * 3);
    const skinIdx = new Uint16Array(count * 4);
    const skinWt = new Float32Array(count * 4);
    const nrm = geo.attributes.normal;
    for (let i = 0; i < count; i++) {
      const shade = skyShade ? 0.74 + 0.26 * (nrm.getY(i) * 0.5 + 0.5) : 1;
      colors[i * 3] = color[0] * shade;
      colors[i * 3 + 1] = color[1] * shade;
      colors[i * 3 + 2] = color[2] * shade;
      skinIdx[i * 4] = bone.i;
      skinWt[i * 4] = 1;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdx, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWt, 4));
    if (!this.slots[slot]) {
      this.slots[slot] = [];
      this.order.push(slot);
    }
    this.slots[slot].push(geo);
    return this;
  }

  build(slotOrder?: string[]): RigBuildResult {
    const slots = (slotOrder || this.order).filter((s) => this.slots[s] && this.slots[s].length);
    const mergedBySlot = slots.map((s) => {
      const parts = this.slots[s];
      const normParts = parts.some((g) => !g.index) ? parts.map((g) => (g.index ? g.toNonIndexed() : g)) : parts;
      const merged = sa(normParts, false)!;
      return merged.index ? merged.toNonIndexed() : merged;
    });
    const combined = sa(mergedBySlot, true)!;
    combined.computeBoundingSphere();
    combined.computeBoundingBox();
    return {
      geometry: combined,
      slots,
      bones: this.bones,
      tris: combined.attributes.position.count / 3,
    };
  }
}

export interface BindRigOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  radius?: number;
  center?: Vec3Tuple;
  extra?: { def: RigExtraBuildResult; radius?: number } | null;
}

export function pm(
  rigDef: RigBuildResult | RigExtraBuildResult,
  materials: Record<string, THREE.Material>,
  { castShadow = true, receiveShadow = true, radius = 1.5, center = [0, 0.5, 0], extra = null }: BindRigOptions = {}
): BoundRig {
  const boneObjs = rigDef.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    bone.position.set(b.local[0], b.local[1], b.local[2]);
    return bone;
  });
  rigDef.bones.forEach((b, idx) => {
    if (b.parent >= 0) boneObjs[b.parent].add(boneObjs[idx]);
  });

  const group = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(rigDef.geometry, rigDef.slots.map((s) => materials[s]));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);

  rigDef.bones.forEach((b, idx) => {
    if (b.parent < 0) mesh.add(boneObjs[idx]);
  });
  group.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(boneObjs);
  mesh.bind(skeleton);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(center[0], center[1], center[2]), radius);
  mesh.boundingBox = new THREE.Box3(
    new THREE.Vector3(center[0] - radius, center[1] - radius, center[2] - radius),
    new THREE.Vector3(center[0] + radius, center[1] + radius, center[2] + radius)
  );

  const bonesMap: Record<string, THREE.Bone> = {};
  boneObjs.forEach((b) => {
    bonesMap[b.name] = b;
  });

  const out: BoundRig = {
    group,
    mesh,
    bones: bonesMap,
    skeleton,
    extraMesh: null,
  };

  if (extra) {
    const extraMesh = new THREE.SkinnedMesh(extra.def.geometry, extra.def.slots.map((s) => materials[s]));
    extraMesh.castShadow = false;
    extraMesh.receiveShadow = false;
    extraMesh.renderOrder = 5;
    group.add(extraMesh);
    extraMesh.updateMatrixWorld(true);
    extraMesh.bind(skeleton, mesh.bindMatrix);
    const eRadius = extra.radius || radius;
    extraMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(center[0], center[1], center[2]), eRadius);
    extraMesh.boundingBox = new THREE.Box3().setFromCenterAndSize(
      extraMesh.boundingSphere.center,
      new THREE.Vector3(1, 1, 1).multiplyScalar(2 * eRadius)
    );
    out.extraMesh = extraMesh;
  }

  return out;
}

export function q_(
  out: LegIKOut,
  dx: number,
  dy: number,
  dz: number,
  side: number,
  l0: number,
  L1: number,
  L2: number
): LegIKOut {
  const xy2 = dx * dx + dy * dy;
  const planar = Math.sqrt(Math.max(xy2 - l0 * l0, 1e-6));
  out.abd = Math.atan2(dy, dx) - Math.atan2(-planar, side * l0);
  if (out.abd > Math.PI) out.abd -= 2 * Math.PI;
  else if (out.abd < -Math.PI) out.abd += 2 * Math.PI;

  let dist = Math.hypot(planar, dz);
  const maxReach = (L1 + L2) * 0.995;
  const minReach = Math.abs(L1 - L2) + 0.03;
  out.reach = dist / (L1 + L2);
  if (dist > maxReach) dist = maxReach;
  else if (dist < minReach) dist = minReach;

  const pitch = Math.atan2(dz, planar);
  const c1 = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
  const c2 = (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2);
  const a1 = Math.acos(c1 < -1 ? -1 : c1 > 1 ? 1 : c1);
  const a2 = Math.acos(c2 < -1 ? -1 : c2 > 1 ? 1 : c2);
  out.hip = a1 - pitch;
  out.knee = -(Math.PI - a2);
  return out;
}

export const va = Math.PI / 2;

export const ft = (w: number, h: number, d: number, bevel = 0.008): THREE.BufferGeometry => Wi(w, h, d, bevel);

export const Ce = (
  geo: THREE.BufferGeometry,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  scale: number | [number, number, number] = 1
): THREE.BufferGeometry => Dc(geo, { p: [px, py, pz], r: [rx, ry, rz], s: scale });

export const ds = (rt: number, rb: number, h: number, segs = 12): THREE.BufferGeometry => ot(rt, rb, h, segs);
export const Ro = (rt: number, rb: number, h: number, segs = 12): THREE.BufferGeometry =>
  Dc(ot(rt, rb, h, segs), { r: [0, 0, -va] });
export const Si = (rt: number, rb: number, h: number, segs = 12): THREE.BufferGeometry =>
  Dc(ot(rt, rb, h, segs), { r: [va, 0, 0] });

const mm = new THREE.Vector3();
const gm = new THREE.Vector3();
const X_ = new THREE.Quaternion();
const DC = new THREE.Vector3(0, 1, 0);
const Y_ = new THREE.Matrix4();
const LC = new THREE.Vector3(1, 1, 1);

export function su(a: Vec3Input, b: Vec3Input, rb: number, rt = rb, segs = 8): THREE.BufferGeometry {
  mm.set(a[0], a[1], a[2]);
  gm.set(b[0], b[1], b[2]);
  const len = mm.distanceTo(gm);
  const geo = ot(rt, rb, len, segs);
  X_.setFromUnitVectors(DC, gm.clone().sub(mm).normalize());
  Y_.compose(mm.clone().add(gm).multiplyScalar(0.5), X_, LC);
  geo.applyMatrix4(Y_);
  return geo;
}

export const Ur = (r: number, wSegs = 14, hSegs = 10, sx = 1, sy = 1, sz = 1): THREE.SphereGeometry => {
  const geo = new THREE.SphereGeometry(r, wSegs, hSegs);
  geo.scale(sx, sy, sz);
  return geo;
};

export const $_ = (x: number, y: number, z: number): THREE.BufferGeometry => Ce(Ro(0.0075, 0.0075, 0.006, 6), x, y, z);
export const Yv = (x: number, y: number, z: number): THREE.BufferGeometry => Ce(ds(0.0075, 0.0075, 0.006, 6), x, y, z);
export const kC = (x: number, y: number, z: number): THREE.BufferGeometry => Ce(Si(0.0075, 0.0075, 0.006, 6), x, y, z);

export function sM(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDist: number,
  hit: RayHitAccum
): boolean {
  const ox = origin.x - center.x;
  const oy = origin.y - center.y;
  const oz = origin.z - center.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return false;
  const t = -b - Math.sqrt(disc);
  if (t < 0 || t > maxDist || t >= hit.dist) return false;
  hit.dist = t;
  hit.point.copy(origin).addScaledVector(dir, t);
  hit.normal.copy(hit.point).sub(center).normalize();
  return true;
}

const au = new THREE.Vector3();
const Jv = new THREE.Vector3();
const tM = new THREE.Vector3();

export function nM(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  radius: number,
  maxDist: number,
  hit: RayHitAccum
): boolean {
  au.copy(p1).sub(p0);
  Jv.copy(origin).sub(p0);
  const a = au.dot(au);
  const b = au.dot(dir);
  const c = au.dot(Jv);
  const e = dir.dot(Jv);
  const denom = a - b * b;
  let s = denom > 1e-8 ? (c - b * e) / denom : 0;
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  tM.copy(p0).addScaledVector(au, s);
  return sM(origin, dir, tM, radius, maxDist, hit);
}

const o0 = new THREE.Vector3();
const r0 = new THREE.Vector3();
const a0 = new THREE.Vector3();

export function HC(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): number {
  o0.copy(b).sub(a);
  r0.copy(d).sub(c);
  a0.copy(a).sub(c);
  const s = o0.dot(o0);
  const o = r0.dot(r0);
  const r = r0.dot(a0);
  let t1: number;
  let t2: number;
  if (s <= 1e-9 && o <= 1e-9) return a0.dot(a0);
  if (s <= 1e-9) {
    t1 = 0;
    t2 = Math.min(1, Math.max(0, r / o));
  } else {
    const f = o0.dot(a0);
    if (o <= 1e-9) {
      t2 = 0;
      t1 = Math.min(1, Math.max(0, -f / s));
    } else {
      const p = o0.dot(r0);
      const denom = s * o - p * p;
      t1 = denom > 1e-9 ? Math.min(1, Math.max(0, (p * r - f * o) / denom)) : 0;
      t2 = (p * t1 + r) / o;
      if (t2 < 0) {
        t2 = 0;
        t1 = Math.min(1, Math.max(0, -f / s));
      } else if (t2 > 1) {
        t2 = 1;
        t1 = Math.min(1, Math.max(0, (p - f) / s));
      }
    }
  }
  const dx = a0.x + o0.x * t1 - r0.x * t2;
  const dy = a0.y + o0.y * t1 - r0.y * t2;
  const dz = a0.z + o0.z * t1 - r0.z * t2;
  return dx * dx + dy * dy + dz * dz;
}

export function xa(s: Spring1D, target: number, k: number, c: number, dt: number): number {
  s.v += ((target - s.x) * k - s.v * c) * dt;
  s.x += s.v * dt;
  return s.x;
}

export {
  iu as RigBuilder,
  pm as bindRig,
  q_ as solveLegIK,
  su as strutGeo,
  Ur as sphereGeo,
  sM as raySphere,
  nM as rayCapsule,
  HC as segDistSq,
  xa as stepSpring1D,
};
