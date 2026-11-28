/**
 * Shared procedural geometry batching, weathering vertex-color noise, railing builders, and blinking navigation-lamp shader.
 * 远景通用几何合批器、风化顶点色噪声、护栏生成器与闪烁航标灯着色器。
 */

import * as THREE from 'three';
import {
  bevelBox,
  colorGeo as paintVertexNoise,
  latheCyl as makeCylinder,
  mergeCleanGeos as mergeByMaterial,
  mergeGeometries,
  worldUvBox as makeBox,
} from '../core/geometry.js';
import type { GameContext, MaterialOptions } from '../core/types.js';

export type Vec3Like = THREE.Vector3 | [number, number, number];
export type RgbTriple = [number, number, number];

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const toVec3 = (p: Vec3Like): THREE.Vector3 =>
  Array.isArray(p) ? new THREE.Vector3(p[0], p[1], p[2]) : p;

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const UNIT_SCALE = new THREE.Vector3(1, 1, 1);
const tmpQuat = new THREE.Quaternion();
const tmpMat4 = new THREE.Matrix4();

function hashInt3(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function noise3D(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  let fx = x - xi;
  let fy = y - yi;
  let fz = z - zi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  return lerp(
    lerp(
      lerp(hashInt3(xi, yi, zi), hashInt3(xi + 1, yi, zi), fx),
      lerp(hashInt3(xi, yi + 1, zi), hashInt3(xi + 1, yi + 1, zi), fx),
      fy,
    ),
    lerp(
      lerp(hashInt3(xi, yi, zi + 1), hashInt3(xi + 1, yi, zi + 1), fx),
      lerp(hashInt3(xi, yi + 1, zi + 1), hashInt3(xi + 1, yi + 1, zi + 1), fx),
      fy,
    ),
    fz,
  );
}

export function makeLcg(seed: number): () => number {
  let s = seed >>> 0;
  return (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const colorTmp: RgbTriple = [1, 1, 1];
const WHITE_RGB: RgbTriple = [1, 1, 1];

export function weatherRgb(x: number, y: number, z: number, base: RgbTriple = WHITE_RGB, amount = 1): RgbTriple {
  const n1 = noise3D(x * 0.31 + 11.3, y * 0.23 + 5.1, z * 0.31 + 3.7);
  const n2 = noise3D(x * 1.7 + 40.2, 9.5, z * 1.7 + 17.9);
  const shade = 1 - amount * (0.3 - 0.36 * n1);
  let r = base[0] * shade;
  let g = base[1] * shade;
  let b = base[2] * shade;
  if (n2 > 0.68) {
    const rust = Math.min(1, (n2 - 0.68) / 0.3) * 0.6 * amount * (0.35 + 0.65 * noise3D(x * 0.9, y * 0.45, z * 0.9));
    r *= 1 + 0.45 * rust;
    g *= 1 - 0.3 * rust;
    b *= 1 - 0.6 * rust;
  }
  colorTmp[0] = r;
  colorTmp[1] = g;
  colorTmp[2] = b;
  return colorTmp;
}

const paintedMaterials = new WeakSet<THREE.Material>();

export function getPaintedMat(ctx: GameContext, name: string, opts: MaterialOptions = {}): THREE.MeshStandardMaterial {
  const mat = ctx.mats.get(name, { vertexColors: true, ...opts });
  paintedMaterials.add(mat);
  return mat;
}

/** Collects geometries grouped by material and merges each group into a single static draw call. */
export class MaterialBatcher {
  private buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  tris = 0;
  remap: ((mat: THREE.Material, tint?: RgbTriple) => [THREE.Material, RgbTriple | undefined] | null) | null = null;
  dz = 0;
  minSize = 0;

  add(mat: THREE.Material, geo: THREE.BufferGeometry | THREE.BufferGeometry[] | null | undefined, tint?: RgbTriple): void {
    if (!geo) return;
    if (Array.isArray(geo)) {
      for (const item of geo) this.add(mat, item, tint);
      return;
    }
    let useMat = mat;
    let useTint = tint;
    if (this.remap) {
      const remapped = this.remap(useMat, useTint);
      if (!remapped) return;
      if (this.minSize) {
        geo.computeBoundingBox();
        const bb = geo.boundingBox!;
        if (Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) < this.minSize) return;
      }
      useMat = remapped[0];
      useTint = remapped[1];
      if (this.dz) geo.translate(0, 0, this.dz);
    }

    if (paintedMaterials.has(useMat) && !geo.attributes.color) {
      paintVertexNoise(geo, (x, y, z) => weatherRgb(x, y, z, useTint || WHITE_RGB));
    }

    let bucket = this.buckets.get(useMat.uuid);
    if (!bucket) {
      bucket = { mat: useMat, geos: [] };
      this.buckets.set(useMat.uuid, bucket);
    }
    bucket.geos.push(geo);
    this.tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  }

  build({ cast = true, recv = true }: { cast?: boolean; recv?: boolean } = {}): THREE.Group {
    const group = new THREE.Group();
    for (const bucket of this.buckets.values()) {
      const merged = mergeByMaterial(bucket.geos);
      const mesh = new THREE.Mesh(merged, bucket.mat);
      const unlit =
        (bucket.mat as THREE.MeshBasicMaterial).isMeshBasicMaterial || bucket.mat.transparent;
      mesh.castShadow = cast && !unlit;
      mesh.receiveShadow = recv && !unlit;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

export function boxRange(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  bevel = 0,
): THREE.BufferGeometry {
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);
  const d = Math.abs(z1 - z0);
  const geo = bevel > 0 ? bevelBox(w, h, d, bevel) : makeBox(w, h, d);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
}

export function cylAt(
  rt: number,
  rb: number,
  h: number,
  axis: 'x' | 'y' | 'z',
  x: number,
  y: number,
  z: number,
  seg = 12,
  openEnded = false,
): THREE.BufferGeometry {
  const geo = makeCylinder(rt, rb, h, seg, openEnded);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  geo.translate(x, y, z);
  return geo;
}

export function strutBetween(
  aIn: Vec3Like,
  bIn: Vec3Like,
  radius = 0.03,
  seg = 5,
  closed = false,
): THREE.BufferGeometry | null {
  const a = toVec3(aIn);
  const b = toVec3(bIn);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-5) return null;
  const geo = makeCylinder(radius, radius, len, seg, !closed);
  tmpQuat.setFromUnitVectors(UP_AXIS, dir.multiplyScalar(1 / len));
  tmpMat4.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), tmpQuat, UNIT_SCALE);
  geo.applyMatrix4(tmpMat4);
  return geo;
}

export function beamBetween(
  aIn: Vec3Like,
  bIn: Vec3Like,
  w = 0.3,
  d = 0.3,
  bevel = 0,
): THREE.BufferGeometry {
  const a = toVec3(aIn);
  const b = toVec3(bIn);
  const yAxis = new THREE.Vector3().subVectors(b, a);
  const len = yAxis.length();
  yAxis.multiplyScalar(1 / len);
  const xAxis = new THREE.Vector3().crossVectors(yAxis, UP_AXIS);
  if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0);
  else xAxis.normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
  const geo = bevel > 0 ? bevelBox(w, len, d, bevel) : makeBox(w, len, d);
  tmpMat4.makeBasis(xAxis, yAxis, zAxis).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  geo.applyMatrix4(tmpMat4);
  return geo;
}

export function tubePolyline(pts: Vec3Like[], radius = 0.03, seg = 5): THREE.BufferGeometry[] {
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const s = strutBetween(pts[i], pts[i + 1], radius, seg);
    if (s) geos.push(s);
  }
  return geos;
}

export function catenaryPoints(aIn: Vec3Like, bIn: Vec3Like, sag = 1, steps = 10): THREE.Vector3[] {
  const a = toVec3(aIn);
  const b = toVec3(bIn);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= sag * 4 * t * (1 - t);
    out.push(p);
  }
  return out;
}

export function planeAt(
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  if (rotX) geo.rotateX(rotX);
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
  return geo;
}

export interface RailingOpts {
  h?: number;
  post?: number;
  r?: number;
  tint?: RgbTriple;
  mid?: boolean;
}

export function addRailing(
  batch: { add: (mat: THREE.Material, geo: THREE.BufferGeometry | null, tint?: RgbTriple) => void },
  mat: THREE.Material,
  ptsIn: Vec3Like[],
  { h = 1.1, post = 2.2, r = 0.022, tint, mid = true }: RailingOpts = {},
): void {
  const pts = ptsIn.map(toVec3);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dist = a.distanceTo(b);
    const count = Math.max(1, Math.round(dist / post));
    for (let j = i === 0 ? 0 : 1; j <= count; j++) {
      const p = new THREE.Vector3().lerpVectors(a, b, j / count);
      batch.add(mat, strutBetween(p, v3(p.x, p.y + h, p.z), r, 4), tint);
    }
    batch.add(mat, strutBetween(v3(a.x, a.y + h, a.z), v3(b.x, b.y + h, b.z), r * 1.15, 5), tint);
    if (mid) {
      batch.add(mat, strutBetween(v3(a.x, a.y + h * 0.5, a.z), v3(b.x, b.y + h * 0.5, b.z), r * 0.9, 4), tint);
    }
  }
}

export interface BlinkingBeaconBatch {
  uTime: { value: number };
  mat: THREE.MeshBasicMaterial;
  add: (geo: THREE.BufferGeometry | null | undefined, color: RgbTriple, period?: number, phase?: number, duty?: number) => void;
  build: () => THREE.Mesh | null;
}

/** Single-draw merged GPU blinking hazard beacon batch using vertex attributes for period/phase/duty. */
export function createBeaconBatch(): BlinkingBeaconBatch {
  const uTime = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      `attribute vec3 blink;\nuniform float uTime;\nvarying float vBlink;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n float bph = fract(uTime / max(blink.x, 0.001) + blink.y);\n vBlink = blink.x <= 0.0 ? 1.0 : mix(0.02, 1.0, smoothstep(0.0, 0.06, bph) * (1.0 - smoothstep(blink.z, blink.z + 0.12, bph)));`,
      );
    shader.fragmentShader =
      `varying float vBlink;\n` +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= vBlink;`);
  };
  mat.customProgramCacheKey = () => 'saltline-blink';

  const geos: THREE.BufferGeometry[] = [];
  return {
    uTime,
    mat,
    add(geo, color, period = 0, phase = 0, duty = 0.5) {
      if (!geo) return;
      const g = geo.index ? geo.toNonIndexed() : geo;
      const count = g.attributes.position.count;
      const colArr = new Float32Array(count * 3);
      const blinkArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colArr[i * 3] = color[0];
        colArr[i * 3 + 1] = color[1];
        colArr[i * 3 + 2] = color[2];
        blinkArr[i * 3] = period;
        blinkArr[i * 3 + 1] = phase;
        blinkArr[i * 3 + 2] = duty;
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', g.attributes.position);
      out.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      out.setAttribute('blink', new THREE.BufferAttribute(blinkArr, 3));
      geos.push(out);
    },
    build() {
      if (!geos.length) return null;
      const mesh = new THREE.Mesh(mergeGeometries(geos.splice(0), false)!, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      return mesh;
    },
  };
}

export function beaconBulb(x: number, y: number, z: number, radius = 0.12): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(radius, 0);
  g.translate(x, y, z);
  return g;
}
