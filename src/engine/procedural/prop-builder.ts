/**
 * Shared procedural mesh primitives, lofting, corrugation profiles, MeshBuilder, and decal/label caches.
 * 道具几何基元（倒角盒、放样曲面、波纹板、圆角矩形、MeshBuilder 批处理与贴花缓存）。
 */

import * as THREE from 'three';
import { $e, Fn, Ii, Lc, ot } from '../core/geometry.js';
import type { DecalHandle, GameContext } from '../core/types.js';

export type Vec3Tuple = number[];
export type Vec2Tuple = number[];
export type MatKey = THREE.Material | string | Record<string, any>;

export interface PropCollider {
  min: number[];
  max: number[];
  surface?: string;
  bulletOnly?: boolean;
}

export interface MergedPart {
  mat: MatKey;
  geo: THREE.BufferGeometry;
  cast: boolean;
}

export function $a(seed: number): () => number {
  let state = ((seed | 0) * 2654435761) | 0;
  return () => {
    state = (state + 1831565813) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function h1(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function ri(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = h1(ix, iy);
  const b = h1(ix + 1, iy);
  const c = h1(ix, iy + 1);
  const d = h1(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const RA = (x: number): number => Math.max(0, Math.min(1, x));

export const mn = (edge0: number, edge1: number, x: number): number => {
  const t = RA((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const Ir = (a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function p3(
  w: number,
  h: number,
  d: number,
  bevel = 0.01,
  align: 'center' | 'bottom' = 'center',
): THREE.BufferGeometry {
  bevel = Math.max(5e-4, Math.min(bevel, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const pos = new Float32Array(72);
  const norm = new Float32Array(72);
  const uv = new Float32Array(48);
  const vid = (sx: number, sy: number, sz: number, face: number): number =>
    ((sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0)) * 3 + face;

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pts: Vec3Tuple[] = [
          [sx * hw, sy * (hh - bevel), sz * (hd - bevel)],
          [sx * (hw - bevel), sy * hh, sz * (hd - bevel)],
          [sx * (hw - bevel), sy * (hh - bevel), sz * hd],
        ];
        const nrms: Vec3Tuple[] = [
          [sx, 0, 0],
          [0, sy, 0],
          [0, 0, sz],
        ];
        for (let f = 0; f < 3; f++) {
          const idx = vid(sx, sy, sz, f);
          pos.set(pts[f], idx * 3);
          norm.set(nrms[f], idx * 3);
          if (f === 0) {
            uv[idx * 2] = pts[f][2];
            uv[idx * 2 + 1] = pts[f][1];
          } else if (f === 1) {
            uv[idx * 2] = pts[f][0];
            uv[idx * 2 + 1] = pts[f][2];
          } else {
            uv[idx * 2] = pts[f][0];
            uv[idx * 2 + 1] = pts[f][1];
          }
        }
      }
    }
  }

  const indices: number[] = [];
  const tri = (a: number, b: number, c: number): void => {
    const ax = pos[a * 3];
    const ay = pos[a * 3 + 1];
    const az = pos[a * 3 + 2];
    const ux = pos[b * 3] - ax;
    const uy = pos[b * 3 + 1] - ay;
    const uz = pos[b * 3 + 2] - az;
    const vx = pos[c * 3] - ax;
    const vy = pos[c * 3 + 1] - ay;
    const vz = pos[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const cx = ax + (ux + vx) / 3;
    const cy = ay + (uy + vy) / 3;
    const cz = az + (uz + vz) / 3;
    if (nx * cx + ny * cy + nz * cz >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  };
  const quad = (a: number, b: number, c: number, dd: number): void => {
    tri(a, b, c);
    tri(a, c, dd);
  };
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const s of [-1, 1]) {
    const xFace = corners.map(([u, v]) => vid(s, u, v, 0));
    const yFace = corners.map(([u, v]) => vid(u, s, v, 1));
    const zFace = corners.map(([u, v]) => vid(u, v, s, 2));
    quad(xFace[0], xFace[1], xFace[2], xFace[3]);
    quad(yFace[0], yFace[1], yFace[2], yFace[3]);
    quad(zFace[0], zFace[1], zFace[2], zFace[3]);
  }
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      quad(vid(-1, u, v, 1), vid(1, u, v, 1), vid(1, u, v, 2), vid(-1, u, v, 2));
      quad(vid(u, -1, v, 0), vid(u, 1, v, 0), vid(u, 1, v, 2), vid(u, -1, v, 2));
      quad(vid(u, v, -1, 0), vid(u, v, 1, 0), vid(u, v, 1, 1), vid(u, v, -1, 1));
    }
  }
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        tri(vid(sx, sy, sz, 0), vid(sx, sy, sz, 1), vid(sx, sy, sz, 2));
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indices);
  if (align === 'bottom') geo.translate(0, h / 2, 0);
  return geo;
}

function fixWinding(
  pos: number[],
  uv: number[],
  start: number,
  end: number,
  center: Vec3Tuple,
  inward: boolean,
): void {
  let signedVol = 0;
  for (let i = start; i < end; i += 9) {
    const ux = pos[i + 3] - pos[i];
    const uy = pos[i + 4] - pos[i + 1];
    const uz = pos[i + 5] - pos[i + 2];
    const vx = pos[i + 6] - pos[i];
    const vy = pos[i + 7] - pos[i + 1];
    const vz = pos[i + 8] - pos[i + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    signedVol +=
      nx * ((pos[i] + pos[i + 3] + pos[i + 6]) / 3 - center[0]) +
      ny * ((pos[i + 1] + pos[i + 4] + pos[i + 7]) / 3 - center[1]) +
      nz * ((pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3 - center[2]);
  }
  if ((signedVol < 0) !== !!inward) {
    for (let i = start; i < end; i += 9) {
      for (let k = 0; k < 3; k++) {
        const tmp = pos[i + 3 + k];
        pos[i + 3 + k] = pos[i + 6 + k];
        pos[i + 6 + k] = tmp;
      }
      const uvIdx = (i / 3) * 2;
      for (let k = 0; k < 2; k++) {
        const tmp = uv[uvIdx + 2 + k];
        uv[uvIdx + 2 + k] = uv[uvIdx + 4 + k];
        uv[uvIdx + 4 + k] = tmp;
      }
    }
  }
}

export interface LoftOptions {
  closed?: boolean;
  center?: Vec3Tuple | null;
  inward?: boolean;
  caps?: boolean;
}

export function la(
  profile: Vec2Tuple[],
  slices: number[],
  evalPt: (u: number, v: number, z: number, sliceIdx: number) => Vec3Tuple,
  { closed = false, center = null, inward = false, caps = false }: LoftOptions = {},
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const len = profile.length;
  const segs = closed ? len : len - 1;
  const arcLen = [0];

  for (let i = 0; i < segs; i++) {
    const a = profile[i];
    const b = profile[(i + 1) % len];
    arcLen.push(arcLen[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }

  for (let s = 0; s < slices.length - 1; s++) {
    const s0 = slices[s];
    const s1 = slices[s + 1];
    for (let i = 0; i < segs; i++) {
      const a = profile[i];
      const b = profile[(i + 1) % len];
      const p00 = evalPt(a[0], a[1], s0, s);
      const p10 = evalPt(b[0], b[1], s0, s);
      const p11 = evalPt(b[0], b[1], s1, s + 1);
      const p01 = evalPt(a[0], a[1], s1, s + 1);
      pos.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
      uv.push(arcLen[i], s0, arcLen[i + 1], s0, arcLen[i + 1], s1, arcLen[i], s0, arcLen[i + 1], s1, arcLen[i], s1);
    }
  }

  const wallEnd = pos.length;
  let computedCenter: [number, number, number] | null = null;
  const getCenter = (): Vec3Tuple => {
    if (center) return center;
    if (!computedCenter) {
      computedCenter = [0, 0, 0];
      for (let i = 0; i < wallEnd; i += 3) {
        computedCenter[0] += pos[i];
        computedCenter[1] += pos[i + 1];
        computedCenter[2] += pos[i + 2];
      }
      const inv = 3 / wallEnd;
      computedCenter[0] *= inv;
      computedCenter[1] *= inv;
      computedCenter[2] *= inv;
    }
    return computedCenter;
  };

  fixWinding(pos, uv, 0, wallEnd, getCenter(), inward);

  if (caps && closed) {
    let meanX = 0;
    let meanY = 0;
    for (const pt of profile) {
      meanX += pt[0];
      meanY += pt[1];
    }
    meanX /= len;
    meanY /= len;

    for (const sliceIdx of [0, slices.length - 1]) {
      const capStart = pos.length;
      const zVal = slices[sliceIdx];
      const mid = evalPt(meanX, meanY, zVal, sliceIdx);
      for (let i = 0; i < len; i++) {
        const a = profile[i];
        const b = profile[(i + 1) % len];
        pos.push(...mid, ...evalPt(a[0], a[1], zVal, sliceIdx), ...evalPt(b[0], b[1], zVal, sliceIdx));
        uv.push(meanX, meanY, a[0], a[1], b[0], b[1]);
      }
      fixWinding(pos, uv, capStart, pos.length, getCenter(), inward);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.computeVertexNormals();
  return geo;
}

function corrugateSample(x: number, pitch: number, depth: number, flatTop: number, slope: number): number {
  let m = x % pitch;
  if (m < 0) m += pitch;
  const valley = pitch - flatTop - 2 * slope;
  if (m <= flatTop) return 0;
  if (m < flatTop + slope) return (-depth * (m - flatTop)) / slope;
  if (m <= flatTop + slope + valley) return -depth;
  return -depth * (1 - (m - flatTop - slope - valley) / slope);
}

export function Uc(
  x0: number,
  x1: number,
  pitch: number,
  depth: number,
  flatTop: number,
  slope: number,
  origin = x0,
): Vec2Tuple[] {
  const valley = pitch - flatTop - 2 * slope;
  const offsets = [0, flatTop, flatTop + slope, flatTop + slope + valley];
  const xs = [x0];
  const kMin = Math.floor((x0 - origin) / pitch) - 1;
  const kMax = Math.ceil((x1 - origin) / pitch) + 1;
  for (let k = kMin; k <= kMax; k++) {
    for (const off of offsets) {
      const x = origin + k * pitch + off;
      if (x > x0 + 1e-4 && x < x1 - 1e-4) xs.push(x);
    }
  }
  xs.push(x1);
  return xs.map((x) => [x, corrugateSample(x - origin, pitch, depth, flatTop, slope)]);
}

export function pr(w: number, h: number, segs = 5): THREE.BufferGeometry {
  const ring: Vec2Tuple[] = [];
  const r = Math.min(w, h) / 2;
  const ox = w / 2 - r;
  const oy = h / 2 - r;
  for (let q = 0; q < 4; q++) {
    for (let s = 0; s <= segs; s++) {
      const ang = ((q + s / segs) * Math.PI) / 2;
      ring.push([Math.cos(ang) * r + (q === 0 || q === 3 ? ox : -ox), Math.sin(ang) * r + (q < 2 ? oy : -oy)]);
    }
  }
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    pos.push(0, 0, 0, a[0], a[1], 0, b[0], b[1], 0);
    uv.push(0.5, 0.5, a[0] / w + 0.5, a[1] / h + 0.5, b[0] / w + 0.5, b[1] / h + 0.5);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.computeVertexNormals();
  return geo;
}

export function cn(w: number, h: number): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(w, h);
}

export function Nc(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return geo;
}

export function PA(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo;
  out.computeVertexNormals();
  return out;
}

export function mr(
  radius: number,
  wSegs = 10,
  hSegs = 6,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI,
): THREE.SphereGeometry {
  return new THREE.SphereGeometry(radius, wSegs, hSegs, 0, phiLength, thetaStart, thetaLength);
}

export function g1(points: Vec2Tuple[], segs = 16): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map((p) => new THREE.Vector2(p[0], p[1])),
    segs,
  );
}

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _mat = new THREE.Matrix4();
const _vec = new THREE.Vector3();
const _unitScale = new THREE.Vector3(1, 1, 1);

export function je(
  geo: THREE.BufferGeometry,
  x = 0,
  y = 0,
  z = 0,
  rot: Vec3Tuple | null = null,
): THREE.BufferGeometry {
  if (rot) {
    _euler.set(rot[0], rot[1], rot[2]);
    _quat.setFromEuler(_euler);
  } else {
    _quat.identity();
  }
  _vec.set(x, y, z);
  _mat.compose(_vec, _quat, _unitScale);
  geo.applyMatrix4(_mat);
  return geo;
}

export function _o(x = 0, y = 0, z = 0, rot: Vec3Tuple | null = null): THREE.Matrix4 {
  if (rot) {
    _euler.set(rot[0], rot[1], rot[2]);
    _quat.setFromEuler(_euler);
  } else {
    _quat.identity();
  }
  _vec.set(x, y, z);
  return new THREE.Matrix4().compose(_vec, _quat, _unitScale);
}

interface MeshBucket {
  mat: MatKey;
  geos: THREE.BufferGeometry[];
  cast: boolean;
}

export interface BuilderBoxOpts {
  r?: number;
  rot?: Vec3Tuple | null;
  col?: any;
}

export interface BuilderCylOpts {
  seg?: number;
  open?: boolean;
  flat?: boolean;
  rot?: Vec3Tuple | null;
  col?: any;
}

export interface BuilderTubeOpts {
  seg?: number;
  tension?: number;
  col?: any;
}

export interface BuilderBarOpts {
  r2?: number;
  seg?: number;
  caps?: boolean;
  col?: any;
}

export interface BuilderBeamOpts {
  r?: number;
  twist?: number;
  col?: any;
}

export class jn {
  G: GameContext;
  buckets: Map<MatKey, MeshBucket>;
  stack: (THREE.Matrix4 | null)[];
  m: THREE.Matrix4 | null;
  defCol: Map<MatKey, any>;

  constructor(ctx: GameContext) {
    this.G = ctx;
    this.buckets = new Map();
    this.stack = [];
    this.m = null;
    this.defCol = new Map();
  }

  M(name: string, opts?: Record<string, any>): THREE.MeshStandardMaterial {
    return this.G.mats.get(name, opts);
  }

  push(mat4: THREE.Matrix4): this {
    this.stack.push(this.m);
    this.m = this.m ? this.m.clone().multiply(mat4) : mat4.clone();
    return this;
  }

  pop(): this {
    this.m = this.stack.pop() ?? null;
    return this;
  }

  add(mat: MatKey, geo: THREE.BufferGeometry, col?: any, noCast?: boolean): THREE.BufferGeometry {
    if (this.m) geo.applyMatrix4(this.m);
    const color = col || this.defCol.get(mat);
    if (color) Lc(geo, color);
    let bucket = this.buckets.get(mat);
    if (!bucket) {
      bucket = { mat, geos: [], cast: !noCast };
      this.buckets.set(mat, bucket);
    }
    bucket.geos.push(geo);
    return geo;
  }

  box(
    mat: MatKey,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    opts: BuilderBoxOpts = {},
  ): THREE.BufferGeometry {
    const geo =
      opts.r === 0 ? $e(w, h, d) : p3(w, h, d, opts.r || Math.min(0.012, Math.min(w, h, d) * 0.25));
    return this.add(mat, je(geo, x, y, z, opts.rot ?? null), opts.col);
  }

  cyl(
    mat: MatKey,
    rTop: number,
    rBot: number,
    height: number,
    x: number,
    y: number,
    z: number,
    opts: BuilderCylOpts = {},
  ): THREE.BufferGeometry {
    let geo: THREE.BufferGeometry = ot(rTop, rBot, height, opts.seg || 12, !!opts.open);
    if (opts.flat) geo = PA(geo);
    return this.add(mat, je(geo, x, y, z, opts.rot ?? null), opts.col);
  }

  tube(
    mat: MatKey,
    pts: readonly (THREE.Vector3 | Vec3Tuple)[],
    radius: number,
    opts: BuilderTubeOpts = {},
  ): THREE.BufferGeometry {
    return this.add(
      mat,
      Fn(pts as any, radius, opts.seg || 6, false, opts.tension === undefined ? 0.5 : opts.tension),
      opts.col,
    );
  }

  bar(
    mat: MatKey,
    a: Vec3Tuple,
    b: Vec3Tuple,
    radius: number,
    opts: BuilderBarOpts = {},
  ): THREE.BufferGeometry {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    const geo = ot(opts.r2 === undefined ? radius : opts.r2, radius, len, opts.seg || 6, !opts.caps);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    geo.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
        quat,
        _unitScale,
      ),
    );
    return this.add(mat, geo, opts.col);
  }

  beam(
    mat: MatKey,
    a: Vec3Tuple,
    b: Vec3Tuple,
    w: number,
    d: number,
    opts: BuilderBeamOpts = {},
  ): THREE.BufferGeometry {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    const geo = opts.r === 0 ? $e(w, len, d) : p3(w, len, d, opts.r || Math.min(w, d) * 0.2);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    if (opts.twist) quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), opts.twist));
    geo.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
        quat,
        _unitScale,
      ),
    );
    return this.add(mat, geo, opts.col);
  }

  decal(
    handle: DecalHandle,
    height: number,
    x: number,
    y: number,
    z: number,
    rot: Vec3Tuple | null,
    width?: number,
  ): THREE.BufferGeometry {
    return this.add(handle.material, je(cn(width || height * handle.aspect, height), x, y, z, rot), null, true);
  }

  parts(): MergedPart[] {
    const list: MergedPart[] = [];
    for (const bucket of this.buckets.values()) {
      list.push({
        mat: bucket.mat,
        geo: Ii(bucket.geos),
        cast: bucket.cast,
      });
    }
    return list;
  }

  group(materialOverrides?: Map<any, THREE.Material>): THREE.Group {
    return Zg(this.parts(), materialOverrides);
  }
}

export function Zg(parts: MergedPart[], materialOverrides?: Map<any, THREE.Material>): THREE.Group {
  const group = new THREE.Group();
  for (const part of parts) {
    const mat = ((materialOverrides && materialOverrides.get(part.mat)) || part.mat) as THREE.Material;
    const mesh = new THREE.Mesh(part.geo, mat);
    mesh.castShadow = part.cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function qi<T extends THREE.Object3D>(
  obj: T,
  name: string,
  size: Vec3Tuple,
  colliders: PropCollider[],
): T {
  obj.userData.size = size;
  obj.userData.colliders = colliders;
  obj.name = name;
  return obj;
}

const labelDecalCache = new WeakMap<object, Map<string, DecalHandle>>();

export function Mi(ctx: GameContext, text: string, opts?: Record<string, any>): DecalHandle {
  let cache = labelDecalCache.get(ctx.mats);
  if (!cache) {
    cache = new Map();
    labelDecalCache.set(ctx.mats, cache);
  }
  const key = 'L|' + text + '|' + JSON.stringify(opts || {});
  if (!cache.has(key)) {
    let handle: DecalHandle | null = null;
    try {
      handle = ctx.mats.label(text, opts || {});
    } catch {
      handle = null;
    }
    cache.set(
      key,
      handle && handle.material
        ? handle
        : {
            material: ctx.mats.get('paint_white'),
            aspect: Math.max(1, text.length * 0.6),
          },
    );
  }
  return cache.get(key)!;
}

export function Jn(ctx: GameContext, name: string): DecalHandle {
  let cache = labelDecalCache.get(ctx.mats);
  if (!cache) {
    cache = new Map();
    labelDecalCache.set(ctx.mats, cache);
  }
  const key = 'D|' + name;
  if (!cache.has(key)) {
    let handle: DecalHandle | null = null;
    try {
      handle = ctx.mats.decal(name);
    } catch {
      handle = null;
    }
    cache.set(
      key,
      handle && handle.material
        ? handle
        : {
            material: ctx.mats.get('paint_white'),
            aspect: 1,
          },
    );
  }
  return cache.get(key)!;
}
