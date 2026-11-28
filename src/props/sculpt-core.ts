/**
 * Sculpted prop primitives, organic deformation helpers, vertex grime baking, and SculptBuilder (Kn).
 * 雕刻级道具基元：曲面光滑/反转、软立方体、放样管道与顶点污渍烘焙器。
 */

import * as THREE from 'three';
import { Dc, Ii, ot } from '../core/geometry.js';
import { il } from '../core/rng.js';
import type { DecalHandle, GameContext, Rng } from '../core/types.js';
import type { PropCollider, Vec2Tuple, Vec3Tuple } from './builder-core.js';
import { PROP_SIZES } from './registry.js';

export const At = Math.PI;
export const tt = Math.PI / 2;
export const zi = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));

export function Za(ix: number, iy: number, iz: number): number {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function gn(x: number, y = 0, z = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  return lerp(
    lerp(lerp(Za(ix, iy, iz), Za(ix + 1, iy, iz), fx), lerp(Za(ix, iy + 1, iz), Za(ix + 1, iy + 1, iz), fx), fy),
    lerp(
      lerp(Za(ix, iy, iz + 1), Za(ix + 1, iy, iz + 1), fx),
      lerp(Za(ix, iy + 1, iz + 1), Za(ix + 1, iy + 1, iz + 1), fx),
      fy,
    ),
    fz,
  );
}

export function Mf(
  pos: number[],
  norm: number[] | null,
  uv: number[],
  indices?: number[] | null,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  if (norm) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(norm), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  if (indices) geo.setIndex(indices);
  if (!norm) geo.computeVertexNormals();
  return geo;
}

export function us(profile: Vec2Tuple[], segs = 16): THREE.BufferGeometry {
  const count = profile.length;
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  const nr: number[] = [];
  const ny: number[] = [];
  const arc: number[] = [];
  let maxR = 0;
  let totalArc = 0;

  for (let i = 0; i < count; i++) {
    let dr = 0;
    let dy = 0;
    if (i > 0) {
      const pr = profile[i][0] - profile[i - 1][0];
      const py = profile[i][1] - profile[i - 1][1];
      const d = Math.hypot(pr, py);
      if (d > 1e-6) {
        dr += pr / d;
        dy += py / d;
        totalArc += d;
      }
    }
    if (i < count - 1) {
      const qr = profile[i + 1][0] - profile[i][0];
      const qy = profile[i + 1][1] - profile[i][1];
      const d = Math.hypot(qr, qy);
      if (d > 1e-6) {
        dr += qr / d;
        dy += qy / d;
      }
    }
    const len = Math.hypot(dr, dy) || 1;
    nr.push(dy / len);
    ny.push(-dr / len);
    arc.push(totalArc);
    maxR = Math.max(maxR, profile[i][0]);
  }

  for (let i = 0; i < count; i++) {
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * At * 2;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      pos.push(profile[i][0] * c, profile[i][1], profile[i][0] * sn);
      norm.push(nr[i] * c, ny[i], nr[i] * sn);
      uv.push((s / segs) * At * 2 * maxR, arc[i]);
    }
  }

  for (let i = 0; i < count - 1; i++) {
    if (Math.hypot(profile[i + 1][0] - profile[i][0], profile[i + 1][1] - profile[i][1]) < 1e-6) continue;
    for (let s = 0; s < segs; s++) {
      const a = i * (segs + 1) + s;
      const b = a + segs + 1;
      const c = b + 1;
      const d = a + 1;
      if (profile[i][0] > 1e-6) indices.push(a, b, d);
      if (profile[i + 1][0] > 1e-6) indices.push(b, c, d);
    }
  }
  return Mf(pos, norm, uv, indices);
}

export function Ge(w: number, h: number, d: number, bevel = 0.008, align: 'center' | 'bottom' = 'center'): THREE.BufferGeometry {
  const half: Vec3Tuple = [w / 2, h / 2, d / 2];
  bevel = Math.min(bevel, half[0] * 0.9, half[1] * 0.9, half[2] * 0.9);
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let corner = 0; corner < 8; corner++) {
    for (let axis = 0; axis < 3; axis++) {
      const signs: Vec3Tuple = [corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1];
      const pt = [0, 1, 2].map((a) => signs[a] * (half[a] - (a !== axis ? bevel : 0)));
      pos.push(pt[0], pt[1], pt[2]);
      norm.push(axis === 0 ? signs[0] : 0, axis === 1 ? signs[1] : 0, axis === 2 ? signs[2] : 0);
      if (axis === 0) uv.push(pt[2], pt[1]);
      else if (axis === 1) uv.push(pt[0], pt[2]);
      else uv.push(pt[0], pt[1]);
    }
  }

  const vid = (c: number, axis: number): number => c * 3 + axis;
  const pushTri = (a: number, b: number, c: number, nx: number, ny: number, nz: number): void => {
    const ux = pos[b * 3] - pos[a * 3];
    const uy = pos[b * 3 + 1] - pos[a * 3 + 1];
    const uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3];
    const vy = pos[c * 3 + 1] - pos[a * 3 + 1];
    const vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };

  for (let p = 0; p < 3; p++) {
    const u = (p + 1) % 3;
    const v = (p + 2) % 3;
    for (const side of [0, 1]) {
      const ring = (
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ] as [number, number][]
      ).map(([bu, bv]) => (side << p) | (bu << u) | (bv << v));
      const n: [number, number, number] = [0, 0, 0];
      n[p] = side ? 1 : -1;
      pushTri(vid(ring[0], p), vid(ring[1], p), vid(ring[2], p), ...n);
      pushTri(vid(ring[0], p), vid(ring[2], p), vid(ring[3], p), ...n);
    }
    for (const bu of [0, 1]) {
      for (const bv of [0, 1]) {
        const c0 = (bu << u) | (bv << v);
        const c1 = c0 | (1 << p);
        const n: [number, number, number] = [0, 0, 0];
        n[u] = bu ? 1 : -1;
        n[v] = bv ? 1 : -1;
        pushTri(vid(c0, u), vid(c1, u), vid(c1, v), ...n);
        pushTri(vid(c0, u), vid(c1, v), vid(c0, v), ...n);
      }
    }
  }
  for (let c = 0; c < 8; c++) {
    pushTri(vid(c, 0), vid(c, 1), vid(c, 2), c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1);
  }
  const geo = Mf(pos, norm, uv, idx);
  if (align === 'bottom') geo.translate(0, h / 2, 0);
  return geo;
}

export function eo(
  w: number,
  h: number,
  d: number,
  r = 0.03,
  sx = 3,
  sy = 3,
  sz = 3,
  align: 'center' | 'bottom' = 'center',
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  r = Math.min(r, hw * 0.95, hh * 0.95, hd * 0.95);
  const shrink = (coord: number, half: number, segs: number): number => {
    if (Math.abs(coord) > half - 1e-6 || segs < 3) return coord;
    const step = (2 * half) / segs;
    return (coord * (half - r)) / (half - step);
  };
  const tmp = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let x = shrink(pos.getX(i), hw, sx);
    let y = shrink(pos.getY(i), hh, sy);
    let z = shrink(pos.getZ(i), hd, sz);
    const cx = zi(x, -(hw - r), hw - r);
    const cy = zi(y, -(hh - r), hh - r);
    const cz = zi(z, -(hd - r), hd - r);
    tmp.set(x - cx, y - cy, z - cz);
    const edgeCount =
      (Math.abs(x) > hw - 1e-5 ? 1 : 0) + (Math.abs(y) > hh - 1e-5 ? 1 : 0) + (Math.abs(z) > hd - 1e-5 ? 1 : 0);
    if (edgeCount >= 2 && tmp.lengthSq() > 1e-12) {
      tmp.normalize();
      x = cx + tmp.x * r;
      y = cy + tmp.y * r;
      z = cz + tmp.z * r;
      norm.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    pos.setXYZ(i, x, y, z);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, z, y);
    else if (ay >= ax && ay >= az) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }
  if (align === 'bottom') geo.translate(0, h / 2, 0);
  return geo;
}

export function to(
  geo: THREE.BufferGeometry,
  fn: (v: THREE.Vector3, index: number) => void,
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    fn(v, i);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

export function gr(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const idx = geo.index;
  const count = pos.count;
  const accum = new Map<string, [number, number, number]>();
  const hashOf = (i: number): string =>
    Math.round(pos.getX(i) * 2000) + ',' + Math.round(pos.getY(i) * 2000) + ',' + Math.round(pos.getZ(i) * 2000);
  const keys = new Array<string>(count);
  for (let i = 0; i < count; i++) keys[i] = hashOf(i);

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const triCount = idx ? idx.count : count;
  for (let i = 0; i < triCount; i += 3) {
    const a = idx ? idx.getX(i) : i;
    const b = idx ? idx.getX(i + 1) : i + 1;
    const c = idx ? idx.getX(i + 2) : i + 2;
    v0.fromBufferAttribute(pos, a);
    v1.fromBufferAttribute(pos, b);
    v2.fromBufferAttribute(pos, c);
    v1.sub(v0);
    v2.sub(v0);
    v1.cross(v2);
    for (const vert of [a, b, c]) {
      let sum = accum.get(keys[vert]);
      if (!sum) {
        sum = [0, 0, 0];
        accum.set(keys[vert], sum);
      }
      sum[0] += v1.x;
      sum[1] += v1.y;
      sum[2] += v1.z;
    }
  }

  const norms = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const sum = accum.get(keys[i]) || [0, 1, 0];
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    norms[i * 3] = sum[0] / len;
    norms[i * 3 + 1] = sum[1] / len;
    norms[i * 3 + 2] = sum[2] / len;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
  return geo;
}

export function M1(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index) {
    const arr = geo.index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
  } else {
    for (const key of Object.keys(geo.attributes)) {
      const attr = geo.attributes[key];
      const itemSize = attr.itemSize;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < attr.count; i += 3) {
        for (let k = 0; k < itemSize; k++) {
          const tmp = arr[(i + 1) * itemSize + k];
          arr[(i + 1) * itemSize + k] = arr[(i + 2) * itemSize + k];
          arr[(i + 2) * itemSize + k] = tmp;
        }
      }
    }
  }
  const nArr = geo.attributes.normal.array as Float32Array;
  for (let i = 0; i < nArr.length; i++) nArr[i] = -nArr[i];
  return geo;
}

export function ev(geo: THREE.BufferGeometry, groupIdx: number): THREE.BufferGeometry {
  const grp = geo.groups[groupIdx];
  if (!grp || !geo.index) return geo;
  const arr = Array.from(geo.index.array);
  arr.splice(grp.start, grp.count);
  geo.setIndex(arr);
  for (const g of geo.groups) {
    if (g.start > grp.start) g.start -= grp.count;
  }
  grp.count = 0;
  return geo;
}

const _vnQuat = new THREE.Quaternion();
const _vnUp = new THREE.Vector3(0, 1, 0);
const _vnDir = new THREE.Vector3();
const _vnMat = new THREE.Matrix4();

export function vn(
  a: Vec3Tuple,
  b: Vec3Tuple,
  rBottom = 0.02,
  segs = 6,
  open = false,
  rTop = rBottom,
): THREE.BufferGeometry {
  _vnDir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _vnDir.length();
  _vnDir.normalize();
  const geo = ot(rTop, rBottom, len, segs, !open);
  _vnQuat.setFromUnitVectors(_vnUp, _vnDir);
  _vnMat.compose(
    new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
    _vnQuat,
    new THREE.Vector3(1, 1, 1),
  );
  geo.applyMatrix4(_vnMat);
  return geo;
}

export function Mo(
  polygon: Vec2Tuple[],
  depth: number,
  { soft = 0.6, caps = true }: { soft?: number; caps?: boolean } = {},
): THREE.BufferGeometry {
  const count = polygon.length;
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const hz = depth / 2;
  const edgeNormals: Vec2Tuple[] = [];
  let arc = 0;
  const arcs = [0];

  for (let i = 0; i < count; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    edgeNormals.push([dy / len, -dx / len]);
    arc += len;
    arcs.push(arc);
  }

  const blendNorm = (edgeIdx: number, otherIdx: number): Vec2Tuple => {
    const n1 = edgeNormals[edgeIdx];
    const n2 = edgeNormals[(otherIdx + count) % count];
    if (n1[0] * n2[0] + n1[1] * n2[1] > Math.cos(soft)) {
      const sx = n1[0] + n2[0];
      const sy = n1[1] + n2[1];
      const len = Math.hypot(sx, sy) || 1;
      return [sx / len, sy / len];
    }
    return n1;
  };

  for (let i = 0; i < count; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % count];
    const nA = blendNorm(i, i - 1);
    const nB = blendNorm(i, i + 1);
    const base = pos.length / 3;
    pos.push(a[0], a[1], hz, a[0], a[1], -hz, b[0], b[1], -hz, b[0], b[1], hz);
    norm.push(nA[0], nA[1], 0, nA[0], nA[1], 0, nB[0], nB[1], 0, nB[0], nB[1], 0);
    uv.push(arcs[i], hz, arcs[i], -hz, arcs[i + 1], -hz, arcs[i + 1], hz);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  if (caps) {
    const tris = THREE.ShapeUtils.triangulateShape(
      polygon.map((p) => new THREE.Vector2(p[0], p[1])),
      [],
    );
    for (const sign of [1, -1]) {
      const base = pos.length / 3;
      for (const p of polygon) {
        pos.push(p[0], p[1], sign * hz);
        norm.push(0, 0, sign);
        uv.push(p[0], p[1]);
      }
      for (const tri of tris) {
        if (sign > 0) idx.push(base + tri[0], base + tri[1], base + tri[2]);
        else idx.push(base + tri[0], base + tri[2], base + tri[1]);
      }
    }
  }
  return Mf(pos, norm, uv, idx);
}

export function vr(pts: Vec3Tuple[], halfWidth: Vec3Tuple, doubleSided = true): THREE.BufferGeometry {
  const count = pts.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let arc = 0;
  const width = Math.hypot(halfWidth[0], halfWidth[1], halfWidth[2]) * 2;

  for (let i = 0; i < count; i++) {
    if (i > 0) {
      arc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    }
    pos.push(
      pts[i][0] - halfWidth[0],
      pts[i][1] - halfWidth[1],
      pts[i][2] - halfWidth[2],
      pts[i][0] + halfWidth[0],
      pts[i][1] + halfWidth[1],
      pts[i][2] + halfWidth[2],
    );
    uv.push(arc, 0, arc, width);
  }
  for (let i = 0; i < count - 1; i++) {
    const b = i * 2;
    idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  const front = Mf(pos, null, uv, idx);
  if (!doubleSided) return front;

  const back = front.clone();
  const bIdx = back.index!.array as Uint16Array | Uint32Array;
  for (let i = 0; i < bIdx.length; i += 3) {
    const tmp = bIdx[i + 1];
    bIdx[i + 1] = bIdx[i + 2];
    bIdx[i + 2] = tmp;
  }
  const bNorm = back.attributes.normal.array as Float32Array;
  for (let i = 0; i < bNorm.length; i++) bNorm[i] = -bNorm[i];
  return Ii([front, back]);
}

export function _f(w: number, h: number): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(w, h);
}

export function UA(radius: number, arcLen: number, height: number, segs = 4): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const ang = ((i / segs - 0.5) * arcLen) / radius;
    const s = Math.sin(ang);
    const c = Math.cos(ang);
    pos.push(radius * s, -height / 2, radius * c, radius * s, height / 2, radius * c);
    norm.push(s, 0, c, s, 0, c);
    uv.push(i / segs, 0, i / segs, 1);
  }
  for (let i = 0; i < segs; i++) {
    const b = i * 2;
    idx.push(b, b + 2, b + 3, b, b + 3, b + 1);
  }
  return Mf(pos, norm, uv, idx);
}

export function ja(radius: number, tube: number, rSegs = 6, tSegs = 12, arc = At * 2): THREE.TorusGeometry {
  const geo = new THREE.TorusGeometry(radius, tube, rSegs, tSegs, arc);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * arc * radius, uv.getY(i) * 2 * At * tube);
  }
  return geo;
}

export function Y3(radius: number, wSegs = 8, hSegs = 6): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, wSegs, hSegs);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 2 * At * radius, uv.getY(i) * At * radius);
  }
  return geo;
}

export type VertexTint = number | Vec3Tuple | ((x: number, y: number, z: number) => number | Vec3Tuple);

export function NA(geo: THREE.BufferGeometry, tint?: VertexTint | null): THREE.BufferGeometry {
  const count = geo.attributes.position.count;
  let colAttr = geo.attributes.color;
  if (!colAttr) {
    colAttr = new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3);
    geo.setAttribute('color', colAttr);
  }
  if (tint === 1 || tint == null) return geo;

  const arr = colAttr.array as Float32Array;
  if (typeof tint === 'function') {
    const pos = geo.attributes.position;
    for (let i = 0; i < count; i++) {
      const val = tint(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (typeof val === 'number') {
        arr[i * 3] *= val;
        arr[i * 3 + 1] *= val;
        arr[i * 3 + 2] *= val;
      } else {
        arr[i * 3] *= val[0];
        arr[i * 3 + 1] *= val[1];
        arr[i * 3 + 2] *= val[2];
      }
    }
    return geo;
  }

  const r = typeof tint === 'number' ? tint : tint[0];
  const g = typeof tint === 'number' ? tint : tint[1];
  const b = typeof tint === 'number' ? tint : tint[2];
  for (let i = 0; i < count; i++) {
    arr[i * 3] *= r;
    arr[i * 3 + 1] *= g;
    arr[i * 3 + 2] *= b;
  }
  return geo;
}

export const V3: Record<string, [string, number | Vec3Tuple]> = {
  red: ['paint_red', 1],
  blue: ['paint_blue', 1],
  green: ['paint_green', 1],
  yellow: ['paint_yellow', 1],
  orange: ['paint_orange', 1],
  white: ['paint_white', 1],
  grey: ['paint_grey', 1],
  teal: ['paint_teal', 1],
  rust: ['steel_rust', 1],
  black: ['paint_grey', [0.2, 0.2, 0.22]],
  olive: ['paint_green', [0.75, 0.8, 0.45]],
};

export function Ja(colorName: string, fallback = 'blue'): [string, number | Vec3Tuple] {
  return V3[colorName] || V3[fallback];
}

const _baQuat = new THREE.Quaternion();
const _baEuler = new THREE.Euler();
const _baPos = new THREE.Vector3();
const _baScale = new THREE.Vector3();

export interface TransformSpec {
  p?: Vec3Tuple;
  r?: Vec3Tuple;
  s?: number | Vec3Tuple;
}

export function BA({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: TransformSpec = {}): THREE.Matrix4 {
  _baEuler.set(r[0], r[1], r[2]);
  _baQuat.setFromEuler(_baEuler);
  _baPos.set(p[0], p[1], p[2]);
  if (typeof s === 'number') _baScale.set(s, s, s);
  else _baScale.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(_baPos, _baQuat, _baScale);
}

interface SculptBucket {
  mat: THREE.Material;
  geos: THREE.BufferGeometry[];
  raw: boolean;
  cast: boolean;
}

export interface SculptFinishOpts {
  size?: Vec3Tuple;
  colliders?: PropCollider[];
  grime?: number;
  surface?: string;
}

export class Kn {
  G: GameContext;
  name: string;
  seed: number;
  rng: Rng;
  b: Map<string, SculptBucket>;
  stack: THREE.Matrix4[];

  constructor(ctx: GameContext, name: string, seed = 1) {
    this.G = ctx;
    this.name = name;
    this.seed = Math.abs(seed | 0);
    this.rng = il((this.seed + 1) * 7919 + name.length * 131);
    this.b = new Map();
    this.stack = [new THREE.Matrix4()];
  }

  push(xform: TransformSpec): this {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(BA(xform)));
    return this;
  }

  pop(): this {
    this.stack.pop();
    return this;
  }

  mat(name: string | Record<string, any>, opts?: Record<string, any>): THREE.MeshStandardMaterial {
    if (typeof name !== 'string') return this.G.mats.get('tarp', { vertexColors: true, ...name });
    return this.G.mats.get(name, { vertexColors: true, ...(opts || {}) });
  }

  add(
    matOrName: string | THREE.Material,
    geo: THREE.BufferGeometry,
    xform?: TransformSpec | null,
    tint: VertexTint = 1,
    { raw = false, cast = true }: { raw?: boolean; cast?: boolean } = {},
  ): this {
    const mat = typeof matOrName === 'string' ? this.mat(matOrName) : matOrName;
    if (xform) Dc(geo, xform);
    geo.applyMatrix4(this.stack[this.stack.length - 1]);
    if (!raw) NA(geo, tint);
    const key = mat.uuid + (cast ? 'c' : 'n');
    let bucket = this.b.get(key);
    if (!bucket) {
      bucket = { mat, geos: [], raw, cast };
      this.b.set(key, bucket);
    }
    bucket.geos.push(geo);
    return this;
  }

  decal(handle: DecalHandle, w: number, xform?: TransformSpec | null, h?: number): this {
    return this.add(handle.material, _f(w, h || w / (handle.aspect || 1)), xform, 1, {
      raw: true,
      cast: false,
    });
  }

  label(text: string, style: Record<string, any>, maxW: number, maxH: number, xform?: TransformSpec | null): this {
    const handle = this.G.mats.label(text, style);
    const w = Math.min(maxW, maxH * (handle.aspect || 1));
    return this.add(handle.material, _f(w, w / (handle.aspect || 1)), xform, 1, {
      raw: true,
      cast: false,
    });
  }

  cdecal(
    handle: DecalHandle,
    radius: number,
    arcLen: number,
    xform?: TransformSpec | null,
    height?: number,
  ): this {
    return this.add(handle.material, UA(radius, arcLen, height || arcLen / (handle.aspect || 1)), xform, 1, {
      raw: true,
      cast: false,
    });
  }

  finish({ size, colliders, grime = 1, surface }: SculptFinishOpts = {}): THREE.Group {
    const group = new THREE.Group();
    const seedOffset = this.seed * 3.71;

    for (const bucket of this.b.values()) {
      const merged = Ii(bucket.geos);
      if (!bucket.raw && grime > 0 && merged.attributes.color) {
        const pos = merged.attributes.position;
        const norm = merged.attributes.normal;
        const col = merged.attributes.color.array as Float32Array;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const ny = norm.getY(i);
          const lowFreq = gn(x * 1.9 + seedOffset, y * 1.9, z * 1.9 + 5.3);
          const highFreq = gn(x * 9 + 2.1, y * 9 + seedOffset, z * 9);
          let factor =
            (0.82 + 0.18 * lowFreq) * (0.92 + 0.08 * highFreq) * (0.76 + 0.24 * zi(ny * 0.6 + 0.62, 0, 1));
          const baseSplash = zi(1 - y / 0.2, 0, 1);
          factor *= 1 - 0.42 * baseSplash * baseSplash * (0.55 + 0.45 * highFreq);
          factor = 1 + (factor - 1) * grime;
          col[i * 3] *= factor;
          col[i * 3 + 1] *= factor * (1 - 0.05 * baseSplash * grime);
          col[i * 3 + 2] *= factor * (1 - 0.12 * baseSplash * grime);
        }
      }
      const mesh = new THREE.Mesh(merged, bucket.mat);
      mesh.castShadow = bucket.cast;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const spec = PROP_SIZES[this.name] || [1, 1, 1, '', 'metal'];
    const resolvedSize = size || ([spec[0], spec[1], spec[2]] as Vec3Tuple);
    group.userData.size = resolvedSize;
    group.userData.colliders = colliders || [
      {
        min: [-resolvedSize[0] / 2, 0, -resolvedSize[2] / 2],
        max: [resolvedSize[0] / 2, resolvedSize[1], resolvedSize[2] / 2],
        surface: surface || spec[4],
      },
    ];
    return group;
  }
}

const variantCache = new Map<string, THREE.Group>();

export function wf(key: string, builder: () => THREE.Group): THREE.Group {
  let cached = variantCache.get(key);
  if (!cached) {
    cached = builder();
    variantCache.set(key, cached);
  }
  return cached.clone(true);
}

export const j3 = (edge0: number, edge1: number, x: number): number => {
  const t = zi((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function $3(w: number, h: number, ox = 0, oy = 0): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) + ox, pos.getY(i) + oy);
  return geo;
}

export const w1: Record<string, Vec3Tuple> = {
  pz: [0, 0, 0],
  nz: [0, At, 0],
  px: [0, tt, 0],
  nx: [0, -tt, 0],
};
