/**
 * Procedural weapon CAD primitives, multi-ring glove/arm loft builder, rain/wear shader patch, and spring kinematics.
 * 程序化武器 CAD 基础体、多环战术手套/手臂放样内核、雨滴磨损 Shader 补丁与弹簧阻尼运动学。
 */

import * as THREE from 'three';
import { Ii, Wi } from '../core/geometry.js';
import { Fo } from '../core/rng.js';

export type Vec2Tuple = [number, number];
export type Vec3Tuple = [number, number, number];
export type Vec2Input = readonly number[];
export type Vec3Input = readonly number[];
export type NormalFilter = (nx: number, ny: number, nz: number) => boolean;
export type LatheColorFn = (r: number, y: number, baseColor: Vec3Input) => Vec3Input;

export interface SpringState {
  x: number;
  v: number;
  k: number;
  c: number;
}

export interface FingerSpec {
  base: Vec3Tuple;
  len: Vec3Tuple;
  rad: [number, number, number, number];
}

export interface FingerLoftOptions {
  base: THREE.Vector3;
  qs: THREE.Quaternion[];
  len: Vec3Tuple;
  rad: [number, number, number, number];
  pads?: Vec3Tuple;
  patchJ?: number;
  bump?: Vec3Tuple;
  tipW?: number;
  tipH?: number;
  saddle?: number;
  rootBack?: number;
  rootK?: number;
  rootAo?: number;
}

export interface GloveArmOptions {
  mirror?: boolean;
  fingers: Array<[number, number, number, number] | null>;
  indexPoses?: Array<[number, number, number, number]>;
  thumb: Vec3Tuple[];
  forearm: Vec3Tuple;
  sleeve?: number;
  debugParts?: Array<[string, THREE.BufferGeometry]> | null;
}

export interface GloveArmGeometries {
  fabric: THREE.BufferGeometry;
  rubber: null;
  index: THREE.BufferGeometry[] | null;
  knuckle: Vec3Tuple;
}

const gi = THREE.Vector3;
const fm = THREE.Quaternion;

export const im = (x: number, y: number, z: number): number => {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
};

export const cC = (nx: number, ny: number, nz: number): boolean =>
  Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) < 0.95;

export const b_ = (_nx: number, _ny: number, nz: number): boolean => {
  const az = Math.abs(nz);
  return az > 0.15 && az < 0.95;
};

export function sm(
  geo: THREE.BufferGeometry,
  color: Vec3Input,
  wear = 0,
  normalFilter: NormalFilter | null = null
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let shade = 0.9 + 0.2 * im(Math.round(x * 70), Math.round(y * 70), Math.round(z * 70));
    if (wear > 0 && normalFilter && normalFilter(nrm.getX(i), nrm.getY(i), nrm.getZ(i))) {
      const n = im(Math.round(x * 300), Math.round(y * 300), Math.round(z * 300));
      const d = Math.max(0, n - 0.84) / 0.16;
      shade *= 1 + wear * 1.6 * d * d;
    }
    colors[i * 3] = color[0] * shade;
    colors[i * 3 + 1] = color[1] * shade;
    colors[i * 3 + 2] = color[2] * shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

const y_ = new THREE.Euler();
const uC = new THREE.Matrix4();

export function Rt(
  w: number,
  h: number,
  d: number,
  bevel: number,
  x: number,
  y: number,
  z: number,
  color: Vec3Input,
  wear = 0,
  rot: Vec3Input | null = null
): THREE.BufferGeometry {
  const geo = Wi(w, h, d, bevel);
  sm(geo, color, wear, cC);
  if (rot) {
    y_.set(rot[0], rot[1], rot[2]);
    geo.applyMatrix4(uC.makeRotationFromEuler(y_));
  }
  geo.translate(x, y, -z);
  return geo;
}

export function hC(points: readonly Vec2Input[], holes?: ReadonlyArray<readonly Vec2Input[]> | null): THREE.Shape {
  const shape = new THREE.Shape();
  points.forEach((pt, idx) => (idx ? shape.lineTo(pt[0], pt[1]) : shape.moveTo(pt[0], pt[1])));
  shape.closePath();
  if (holes) {
    for (const hole of holes) {
      shape.holes.push(new THREE.Path(hole.map((pt) => new THREE.Vector2(pt[0], pt[1]))));
    }
  }
  return shape;
}

export function __(
  points: readonly Vec2Input[],
  depth: number,
  bevel: number,
  holes?: ReadonlyArray<readonly Vec2Input[]> | null
): THREE.ExtrudeGeometry {
  return new THREE.ExtrudeGeometry(hC(points, holes), {
    depth: Math.max(1e-4, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 6,
  });
}

export function M_(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const minZ = geo.boundingBox!.min.z;
  const maxZ = geo.boundingBox!.max.z;
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const nz = nrm.getZ(i);
    const az = Math.abs(nz);
    if (az < 0.15 || az > 0.95) continue;
    const pz = pos.getZ(i);
    if (Math.abs(pz - minZ) < 1e-6 || Math.abs(pz - maxZ) < 1e-6) {
      nrm.setXYZ(i, 0, 0, Math.sign(nz));
    } else {
      const len = Math.hypot(nrm.getX(i), nrm.getY(i)) || 1;
      nrm.setXYZ(i, nrm.getX(i) / len, nrm.getY(i) / len, 0);
    }
  }
  return geo;
}

export function xr(
  points: readonly Vec2Input[],
  xMin: number,
  xMax: number,
  bevel: number,
  color: Vec3Input,
  wear = 0,
  holes: ReadonlyArray<readonly Vec2Input[]> | null = null
): THREE.ExtrudeGeometry {
  const geo = __(points, xMax - xMin, bevel, holes);
  sm(geo, color, wear, b_);
  M_(geo);
  geo.translate(0, 0, xMin + bevel);
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function qo(
  points: readonly Vec2Input[],
  zMin: number,
  zMax: number,
  bevel: number,
  color: Vec3Input,
  wear = 0,
  holes: ReadonlyArray<readonly Vec2Input[]> | null = null
): THREE.ExtrudeGeometry {
  const geo = __(points, zMax - zMin, bevel, holes);
  sm(geo, color, wear, b_);
  M_(geo);
  geo.translate(0, 0, -zMax + bevel);
  return geo;
}

export function Cn(
  profile: readonly Vec2Input[],
  segs: number,
  color: Vec3Input,
  wear = 0,
  cx = 0,
  cy = 0,
  colorFn: LatheColorFn | null = null
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vertBase = 0;

  for (let p = 0; p < profile.length - 1; p++) {
    const [r0, y0] = profile[p];
    const [r1, y1] = profile[p + 1];
    const dr = r1 - r0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dr, dy);
    if (segLen < 1e-7) continue;
    const nr = dy / segLen;
    const ny = -dr / segLen;
    const chamfer = Math.abs(nr) > 0.25 && Math.abs(ny) > 0.25;

    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let h = 0; h < 2; h++) {
        const rr = h ? r1 : r0;
        const yy = h ? y1 : y0;
        const px = cx + rr * ca;
        const py = cy + rr * sa;
        const pz = -yy;
        positions.push(px, py, pz);
        normals.push(nr * ca, nr * sa, -ny);
        let shade = 0.9 + 0.2 * im(Math.round(yy * 150), Math.round(a * 3), p);
        if (chamfer && wear > 0) {
          const n = im(s * 7.1, p * 3.3, yy * 100);
          const d = Math.max(0, n - 0.84) / 0.16;
          shade *= 1 + wear * 1.6 * d * d;
        }
        const col = colorFn ? colorFn(rr, yy, color) : color;
        colors.push(col[0] * shade, col[1] * shade, col[2] * shade);
      }
    }
    for (let s = 0; s < segs; s++) {
      const v0 = vertBase + s * 2;
      const v1 = v0 + 2;
      const v2 = v0 + 1;
      const v3 = v0 + 3;
      indices.push(v0, v2, v1, v1, v2, v3);
    }
    vertBase += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geo.setIndex(indices);
  return geo;
}

export function Fi(
  radius: number,
  width: number,
  x: number,
  y: number,
  z: number,
  color: Vec3Input,
  segs = 12,
  wear = 0
): THREE.BufferGeometry {
  const chamfer = Math.min(radius * 0.25, width * 0.25);
  const halfW = width / 2;
  const geo = Cn(
    [
      [0, -halfW],
      [radius - chamfer, -halfW],
      [radius, -halfW + chamfer],
      [radius, halfW - chamfer],
      [radius - chamfer, halfW],
      [0, halfW],
    ],
    segs,
    color,
    wear
  );
  geo.rotateY(Math.PI / 2);
  geo.translate(x, y, -z);
  return geo;
}

export function Dv(cx: number, cy: number, width: number, height: number, segs = 4): Vec2Tuple[] {
  const pts: Vec2Tuple[] = [];
  const r = height / 2;
  const halfStraight = width / 2 - r;
  for (let i = 0; i <= segs; i++) {
    const a = -Math.PI / 2 + (i / segs) * Math.PI;
    pts.push([cx + halfStraight + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI / 2 + (i / segs) * Math.PI;
    pts.push([cx - halfStraight + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

export const fC = (x0: number, y0: number, x1: number, y1: number, c: number): Vec2Tuple[] => [
  [x0 + c, y0],
  [x1 - c, y0],
  [x1, y0 + c],
  [x1, y1 - c],
  [x1 - c, y1],
  [x0 + c, y1],
  [x0, y1 - c],
  [x0, y0 + c],
];

export const Kc = (geo: THREE.BufferGeometry): number =>
  (geo.index ? geo.index.count : geo.attributes.position.count) / 3;

const ti = THREE.Vector3;
const vl = THREE.Quaternion;
const rm = THREE.Matrix4;
const Bv: Vec3Tuple = [31, 21.5, 12.5];
const Fv: Vec3Tuple = [5.6, 5.3, 5];
const Lv: Vec3Tuple = [3.2, 3.1, 3];
const am: Vec3Tuple = [12.5, 10, 7.6];
const lm: Vec3Tuple = [16, 11, 6.6];
const dC: Vec3Tuple = [3, 2.6, 2.2];
const kf: Vec3Tuple = [36, 27, 16];
const gl: Vec3Tuple = [20, 14, 8.4];
const Df: Vec3Tuple = [4.8, 4.5, 4.2];
const pC: Vec3Tuple = [30, 9.5, 2.2];
const E_: Vec3Tuple = [5, 6.9, 9];
const mC: Vec3Tuple = [30, 9.5, 2.2];
const gC: Vec3Tuple = [26, 26, 25];

const um = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const xl = (e0: number, e1: number, x: number): number => {
  const t = um((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const Ff = (x: number, p: number): number => Math.sign(x) * Math.pow(Math.abs(x), p);
const vC = (x: number): number => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const Xo = new ti();
const S_ = new ti(0, 0, -1);

export class yl {
  N: number;
  P: number[] = [];
  C: number[] = [];
  weld: number[] = [];

  constructor(ringSegments: number) {
    this.N = ringSegments;
  }

  v(pt: THREE.Vector3, color: Vec3Tuple, shade = 1): void {
    this.P.push(pt.x, pt.y, pt.z);
    this.C.push(color[0] * shade, color[1] * shade, color[2] * shade);
  }

  rings(): number {
    return this.P.length / 3 / this.N;
  }

  collapse(): void {
    this.weld.push(this.rings() - 1);
  }

  geo(flipWinding = false): THREE.BufferGeometry {
    const N = this.N;
    const rings = this.rings();
    const indices: number[] = [];
    for (let a = 0; a < rings - 1; a++) {
      for (let b = 0; b < N; b++) {
        const c = a * N + b;
        const u = a * N + ((b + 1) % N);
        const h = c + N;
        const f = u + N;
        if (flipWinding) indices.push(c, u, h, u, f, h);
        else indices.push(c, h, u, u, h, f);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.P.length / 3) * 2), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    for (const r of this.weld) {
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let f = 0; f < N; f++) {
        sx += nrm.getX(r * N + f);
        sy += nrm.getY(r * N + f);
        sz += nrm.getZ(r * N + f);
      }
      const len = Math.hypot(sx, sy, sz) || 1;
      for (let f = 0; f < N; f++) nrm.setXYZ(r * N + f, sx / len, sy / len, sz / len);
    }
    return geo;
  }
}

export function I_(
  xs: number[],
  zs: number[],
  evalFn: (u: number, v: number, outPos: THREE.Vector3) => Vec3Tuple
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const nx = xs.length;
  const nz = zs.length;
  for (let c = 0; c < nz; c++) {
    for (let u = 0; u < nx; u++) {
      const col = evalFn(xs[u], zs[c], Xo);
      positions.push(Xo.x, Xo.y, Xo.z);
      colors.push(col[0], col[1], col[2]);
    }
  }
  for (let c = 0; c < nz - 1; c++) {
    for (let u = 0; u < nx - 1; u++) {
      const h = c * nx + u;
      const f = h + 1;
      const p = h + nx;
      const d = p + 1;
      indices.push(h, f, p, f, d, p);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const Uv = [-1, -0.9, -0.5, 0, 0.5, 0.9, 1];
const cm = (v: number): number => (Math.abs(v) > 0.95 ? -1 : Math.abs(v) > 0.8 ? 0.82 : 1);

function Lf(
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  lift: number,
  color: Vec3Tuple | ((u: number, v: number) => Vec3Tuple),
  heightFn: (x: number, z: number) => number,
  xform: ((pt: THREE.Vector3) => void) | null = null,
  flip = false,
  uSteps: number[] = Uv,
  vSteps: number[] = Uv
): THREE.BufferGeometry {
  return I_(uSteps, vSteps, (u, v, pt) => {
    const x = cx + u * hx;
    const z = cz + (flip ? v : -v) * hz;
    const edge = Math.min(cm(u), cm(v));
    const y = heightFn(x, z) + (edge < 0 ? -0.0022 : lift * edge);
    pt.set(x, flip ? -y : y, z);
    if (xform) xform(pt);
    const col = typeof color === 'function' ? color(u, v) : color;
    const shade = edge < 0 ? 0.5 : edge < 1 ? 0.8 : 1;
    return [col[0] * shade, col[1] * shade, col[2] * shade];
  });
}

const om: FingerSpec[] = [
  { base: [-0.031, 0, -0.094], len: [0.044, 0.026, 0.022], rad: [0.0096, 0.009, 0.0083, 0.0076] },
  { base: [-0.0105, 0.001, -0.099], len: [0.049, 0.03, 0.023], rad: [0.0097, 0.0091, 0.0084, 0.0077] },
  { base: [0.0105, 0, -0.095], len: [0.045, 0.028, 0.022], rad: [0.0094, 0.0088, 0.0081, 0.0074] },
  { base: [0.03, -0.002, -0.086], len: [0.035, 0.021, 0.02], rad: [0.0084, 0.0078, 0.0072, 0.0066] },
];

const Nv = [12, 34, 44, 68, 90, 112, 136, 146, 168, 192, 220, 245, 270, 295, 320, 348].map(
  (deg) => (deg * Math.PI) / 180
);
const T_ = Nv.length;
const A_ = 0.0012;
const R_ = [0.14, 0.22, 0.27, 0.73, 0.78, 0.88];
const xC: Vec3Tuple = [0.1, 0.17, 0.1];

interface RingStyleOpts {
  a: number;
  b: number;
  kD?: number;
  kP?: number;
  ao?: number;
  aoP?: number;
  pad?: number | boolean;
  edge?: number | boolean;
  patch?: boolean;
  saddle?: number | boolean;
  stitch?: number;
  wx?: number;
  wy?: number;
}

function z_(opts: FingerLoftOptions): THREE.BufferGeometry {
  const loft = new yl(T_);
  const { base, qs, len, rad } = opts;
  const pads = opts.pads || [1, 1, 0];
  const patchJ = opts.patchJ ?? 1;
  const bump = opts.bump || xC;
  const tipW = opts.tipW || 1;
  const tipH = opts.tipH || 1;
  const joints: THREE.Vector3[] = [];
  const dirs: THREE.Vector3[] = [];
  const cur = base.clone();

  for (let m = 0; m < 3; m++) {
    joints.push(cur.clone());
    dirs.push(S_.clone().applyQuaternion(qs[m + 1]));
    cur.addScaledVector(dirs[m], len[m]);
  }
  const d0 = S_.clone().applyQuaternion(qs[0]);
  const prevDir = (m: number): THREE.Vector3 => (m ? dirs[m - 1] : d0);
  const bisectors = [0, 1, 2].map((m) => new ti().addVectors(prevDir(m), dirs[m]).normalize());
  const signedDist = (p: THREE.Vector3, j: number): number =>
    (p.x - joints[j].x) * bisectors[j].x +
    (p.y - joints[j].y) * bisectors[j].y +
    (p.z - joints[j].z) * bisectors[j].z;
  const clipA = (p: THREE.Vector3, j: number): void => {
    const w = signedDist(p, j);
    if (w > 0) p.addScaledVector(prevDir(j), -w / prevDir(j).dot(bisectors[j]));
  };
  const clipB = (p: THREE.Vector3, j: number): void => {
    const w = signedDist(p, j);
    if (w < 0) p.addScaledVector(dirs[j], -w / dirs[j].dot(bisectors[j]));
  };

  const pt = new ti();
  const qInterp = new vl();

  const emitRing = (q: THREE.Quaternion, center: THREE.Vector3, r: number, st: RingStyleOpts): void => {
    const kD = st.kD || 1;
    const kP = st.kP || 1;
    const ao = st.ao || 1;
    for (let qi = 0; qi < T_; qi++) {
      const ca = Math.cos(Nv[qi]);
      const sa = Math.sin(Nv[qi]);
      const dorsal = qi >= 1 && qi <= 7;
      const dorsalCore = qi >= 2 && qi <= 6;
      let rx = r * ca;
      let ry = sa > 0 ? r * 0.96 * sa * (dorsalCore ? kD : 1 + (kD - 1) * 0.4) : r * 0.98 * sa * kP;
      if (st.pad && dorsalCore) {
        rx += ca * A_;
        ry += sa * A_;
      }
      rx *= st.wx || 1;
      ry *= st.wy || 1;
      pt.set(rx, ry, 0).applyQuaternion(q).add(center);
      if (st.a >= 0) clipA(pt, st.a);
      if (st.b >= 0) clipB(pt, st.b);
      let col = dorsal ? Bv : qi >= 10 && qi <= 14 ? am : lm;
      let shade = ao;
      if (st.pad && dorsalCore) {
        col = Fv;
      } else if (st.patch && dorsalCore) {
        col = lm;
        shade *= 0.9;
      }
      if ((st.pad && dorsal && !dorsalCore) || (st.edge && dorsal)) col = dC;
      if (st.saddle && qi >= 8) {
        col = am;
        shade *= 0.9;
      }
      if (st.stitch && dorsal) {
        col = kf;
        shade *= 0.8;
      }
      if (qi === 0 || qi === 8 || qi === 9 || qi === 15) shade *= 0.72;
      if (qi >= 9) shade *= st.aoP || 1;
      loft.v(pt, col, shade);
    }
  };

  emitRing(qs[0], Xo.copy(joints[0]).addScaledVector(d0, -(opts.rootBack || 0.012) - 0.002), 1e-5, {
    a: 0,
    b: -1,
    ao: opts.rootAo || 0.5,
  });
  loft.collapse();
  emitRing(qs[0], Xo.copy(joints[0]).addScaledVector(d0, -(opts.rootBack || 0.012)), rad[0] * (opts.rootK || 1), {
    a: 0,
    b: -1,
    ao: opts.rootAo || 0.5,
    saddle: opts.saddle,
  });

  for (let m = 0; m < 3; m++) {
    for (let e = 0; e < 4; e++) {
      const w = e / 3;
      qInterp.slerpQuaternions(qs[m], qs[m + 1], w);
      emitRing(qInterp, Xo.copy(joints[m]).addScaledVector(e < 2 ? prevDir(m) : dirs[m], (e - 1.5) * 4e-4), rad[m], {
        a: w < 0.5 ? m : -1,
        b: w < 0.5 ? -1 : m,
        kD: 1 + bump[m] * (e === 0 || e === 3 ? 0.55 : 1),
        patch: m === patchJ,
        saddle: Boolean(opts.saddle && m < 2),
        wx: m === 2 ? 1 + (tipW - 1) * 0.5 : 1,
        wy: m === 2 ? 1 + (tipH - 1) * 0.5 : 1,
        ao: m === 0 && !opts.rootAo ? 0.62 + 0.1 * e : 1,
        aoP: e === 1 || e === 2 ? 0.55 : 0.8,
      });
    }
    if (m < 2) {
      for (let e = 0; e < R_.length; e++) {
        const w = R_[e];
        const s = (rad[m] + (rad[m + 1] - rad[m]) * w) * (1 - 0.06 * Math.sin(Math.PI * w));
        emitRing(qs[m + 1], Xo.copy(joints[m]).addScaledVector(dirs[m], len[m] * w), s, {
          a: m + 1,
          b: m,
          pad: pads[m] && (e === 2 || e === 3),
          edge: pads[m] && (e === 1 || e === 4),
          saddle: Boolean(opts.saddle && m === 0),
          ao: m === 0 && !opts.rootAo ? 0.86 + 0.14 * xl(0, 0.5, w) : 1,
        });
      }
    } else {
      const endR = rad[3];
      const tipStart = len[2] - endR;
      emitRing(qs[3], Xo.copy(joints[2]).addScaledVector(dirs[2], len[2] * 0.2), rad[2] * 0.97, {
        a: -1,
        b: 2,
        stitch: 1,
        wx: tipW,
        wy: tipH,
      });
      emitRing(qs[3], Xo.copy(joints[2]).addScaledVector(dirs[2], len[2] * 0.42), (rad[2] + endR) * 0.5, {
        a: -1,
        b: 2,
        kP: 1.08,
        wx: tipW,
        wy: tipH,
      });
      for (const ang of [0, 0.6, 1.05, 1.36]) {
        emitRing(
          qs[3],
          Xo.copy(joints[2]).addScaledVector(dirs[2], tipStart + endR * 1.08 * Math.sin(ang)),
          endR * Math.cos(ang),
          { a: -1, b: -1, kP: 1.06, wx: tipW, wy: tipH }
        );
      }
      emitRing(qs[3], Xo.copy(joints[2]).addScaledVector(dirs[2], tipStart + endR * 1.08), 1e-5, { a: -1, b: -1 });
      loft.collapse();
    }
  }
  return loft.geo();
}

const yC = (ang: number): THREE.Quaternion => new vl().setFromAxisAngle(new ti(0, 1, 0), ang);
const bC = (ang: number): THREE.Quaternion => new vl().setFromAxisAngle(new ti(1, 0, 0), ang);

function C_(spec: FingerSpec, pose: [number, number, number, number]): THREE.BufferGeometry {
  const qs: THREE.Quaternion[] = [yC(pose[3] || 0)];
  for (let n = 0; n < 3; n++) qs.push(qs[n].clone().multiply(bC(-pose[n])));
  return z_({
    base: new ti(spec.base[0], spec.base[1], spec.base[2]),
    qs,
    len: spec.len,
    rad: spec.rad,
  });
}

function _C(dir: THREE.Vector3, upHint: THREE.Vector3): THREE.Quaternion {
  const f = dir.clone().negate();
  const r = new ti().crossVectors(upHint, f);
  if (r.lengthSq() < 1e-6) r.set(1, 0, 0);
  r.normalize();
  const u = new ti().crossVectors(f, r);
  return new vl().setFromRotationMatrix(new rm().makeBasis(r, u, f));
}

function MC(thumbDirs: Vec3Tuple[]): THREE.BufferGeometry {
  const dirs = thumbDirs.map((o) => new ti(o[0], o[1], o[2]).normalize());
  const up = new ti(-0.72, 0.69, 0);
  const qs: THREE.Quaternion[] = [];
  const span = dirs[2].clone().sub(dirs[0]);
  if (span.length() > 0.12) up.multiplyScalar(0.25).addScaledVector(span.normalize(), -1);
  for (let o = 0; o < 3; o++) qs.push(_C(dirs[o], up));
  qs.unshift(qs[0].clone());
  return z_({
    base: new ti(-0.028, -0.007, -0.014),
    qs,
    len: [0.044, 0.031, 0.026],
    rad: [0.0165, 0.0118, 0.011, 0.01],
    pads: [0, 1, 0],
    patchJ: 2,
    bump: [0, 0.2, 0.2],
    tipW: 1.12,
    tipH: 0.86,
    saddle: 1,
    rootBack: 0.01,
    rootK: 0.72,
    rootAo: 0.9,
  });
}

const Qc = 0.006;
const D_ = (x: number): number => -0.0975 + 0.0125 * Math.pow((x + 0.008) / 0.04, 2);
const Ov = (x: number): number => D_(x) + 0.006;
const Hv = (t: number): number => 0.029 + 0.014 * xl(0.05, 0.85, t);
const L_ = (t: number): number => 0.0185 - 0.0065 * xl(0.1, 1, t);
const k_ = (t: number): number => 0.0185 + 0.003 * Math.sin(Math.PI * um(t * 1.6)) - 0.0055 * xl(0.3, 1, t);

function kv(x: number, z: number): number {
  const t = um((Qc - z) / (Qc - Ov(x)));
  const u = Math.min(0.999, Math.abs(x / Hv(t)));
  return L_(t) * Math.pow(1 - Math.pow(u, 2.5), 0.4);
}

function wC(x: number, z: number): number {
  const t = um((Qc - z) / (Qc - Ov(x)));
  const w = Hv(t);
  const u = Math.min(0.999, Math.abs(x / w));
  return k_(t) * Math.pow(1 - Math.pow(u, 2.5), 0.4) * (1 + 0.14 * Math.max(0, x / w) * Math.sin(Math.PI * t));
}

function EC(): THREE.BufferGeometry {
  const loft = new yl(24);
  const pt = new ti();
  const rings: Array<[number, number, number, number]> = [
    [0, 0, 1, 1],
    [0.1, 0, 1, 1],
    [0.22, 0, 1, 1],
    [0.36, 0, 1, 1],
    [0.5, 0, 1, 1],
    [0.64, 0, 1, 1],
    [0.77, 0, 1, 1],
    [0.89, 0, 1, 1],
    [1, 0, 1, 1],
    [1, -0.005, 0.8, 1],
    [1, -0.009, 0.45, 0.985],
    [1, -0.0105, 0.04, 0.97],
  ];
  for (const [s, zOff, rScale, wScale] of rings) {
    const hw = Hv(s) * wScale;
    const hTop = L_(s) * rScale;
    const hBot = k_(s) * rScale;
    for (let h = 0; h < 24; h++) {
      const ang = ((h + 0.5) / 24) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const x = hw * Ff(ca, 0.8);
      const y =
        sa >= 0
          ? hTop * Ff(sa, 0.8)
          : hBot * Ff(sa, 0.8) * (1 + 0.14 * Math.max(0, x / hw) * Math.sin(Math.PI * s));
      pt.set(x, y, Qc + (Ov(x) - Qc) * s + zOff);
      let col = sa > 0.3 ? Bv : sa < -0.3 ? am : lm;
      let shade = 1;
      if (s === 0.1 && sa > 0.3) {
        col = kf;
        shade = 0.75;
      }
      if (zOff < 0) {
        col = lm;
        shade = 0.7 + zOff * 30;
      }
      if (sa < -0.3) shade *= 0.82 + 0.18 * Math.abs(ca);
      loft.v(pt, col, shade);
    }
  }
  return loft.geo();
}

function SC(thumbDir: THREE.Vector3): THREE.BufferGeometry {
  const loft = new yl(12);
  const pt = new ti();
  const s = new ti();
  const o = new ti();
  const r = new ti();
  const a = new ti();
  const ref = new ti(thumbDir.x, thumbDir.y, thumbDir.z - 1).normalize();
  const steps = [-0.12, 0, 0.2, 0.4, 0.6, 0.78, 0.9];
  for (let d = 0; d < steps.length; d++) {
    const v = steps[d];
    const cap = d === 0 || d === steps.length - 1;
    s.set(-0.028, -0.007, -0.014).addScaledVector(thumbDir, 0.044 * v);
    o.set(-0.03, -0.003, -0.022 - 0.06 * v);
    r.subVectors(s, o);
    const halfSpan = r.length() * 0.5 + 0.005;
    r.normalize();
    a.crossVectors(r, ref).normalize();
    const ry = cap ? 1e-5 : 0.0085 * (1 - 0.55 * v);
    const rx = cap ? 1e-5 : halfSpan * (1 - 0.3 * v * v);
    for (let m = 0; m < 12; m++) {
      const ang = ((m + 0.5) / 12) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pt.copy(s).add(o).multiplyScalar(0.5).addScaledVector(r, ca * rx).addScaledVector(a, sa * ry);
      const under = a.y * sa < 0;
      loft.v(pt, under ? am : Bv, under ? 0.85 : 0.92);
    }
    if (cap) loft.collapse();
  }
  const geo = loft.geo();
  const pos = geo.attributes.position;
  const idx = geo.index!.array as Uint16Array | Uint32Array;
  let signedVol = 0;
  for (let d = 0; d < idx.length; d += 3) {
    s.fromBufferAttribute(pos, idx[d]);
    o.fromBufferAttribute(pos, idx[d + 1]);
    pt.fromBufferAttribute(pos, idx[d + 2]);
    signedVol += s.dot(o.cross(pt));
  }
  if (signedVol < 0) {
    for (let d = 0; d < idx.length; d += 3) {
      const tmp = idx[d + 1];
      idx[d + 1] = idx[d + 2];
      idx[d + 2] = tmp;
    }
    geo.computeVertexNormals();
  }
  return geo;
}

export function P_(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.scale(-1, 1, 1);
  if (!geo.index) {
    const count = geo.attributes.position.count;
    const seq = new Uint32Array(count);
    for (let s = 0; s < count; s++) seq[s] = s;
    geo.setIndex(new THREE.BufferAttribute(seq, 1));
  }
  const arr = geo.index!.array as Uint16Array | Uint32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const tmp = arr[i + 1];
    arr[i + 1] = arr[i + 2];
    arr[i + 2] = tmp;
  }
  return geo;
}

export function Vv(opts: GloveArmOptions): GloveArmGeometries {
  const parts: THREE.BufferGeometry[] = [];
  const debugParts = opts.debugParts || null;
  const pushPart = (label: string, geo: THREE.BufferGeometry): THREE.BufferGeometry => {
    parts.push(geo);
    if (debugParts) debugParts.push([label, geo]);
    return geo;
  };

  pushPart('palm', EC());
  {
    const us: number[] = [];
    for (let v = 0; v <= 30; v++) us.push(-1 + v / 15);
    pushPart(
      'guard',
      I_(us, [-1, -0.9, -0.5, 0, 0.5, 0.9, 1], (u, v, pt) => {
        const x = -5e-4 + u * 0.0405;
        const z = D_(x) + 0.0045 - v * 0.011;
        const edge = Math.min(cm(u), cm(v));
        let ridge = 0;
        for (let m = 0; m < 4; m++) {
          const d = (x - om[m].base[0]) / 0.0058;
          ridge += (m === 3 ? 0.8 : 1) * Math.exp(-d * d);
        }
        ridge = Math.min(1, ridge) * (1 - 0.55 * v * v);
        pt.set(x, kv(x, z) + (edge < 0 ? (v > 0.95 ? -0.008 : -0.003) : (0.0016 + 0.006 * ridge) * edge), z);
        const shade = edge < 0 ? 0.6 : 0.85 + 1.3 * ridge;
        return [Lv[0] * shade, Lv[1] * shade, Lv[2] * shade];
      })
    );
  }
  for (let d = 0; d < 3; d++) {
    pushPart('bar', Lf(0.001, -0.034 - d * 0.015, 0.023 + d * 0.0025, 0.0052, 0.0019, Fv, kv));
  }
  pushPart(
    'seam',
    Lf(0, -0.0225, 0.027, 0.0013, 9e-4, kf.map((d) => d * 0.8) as Vec3Tuple, kv, null, false, Uv, [-1, 0, 1].map((d) => d * 0.9))
  );
  pushPart('heelPad', Lf(0.013, -0.03, 0.0135, 0.017, 0.0017, Fv, wC, null, true));

  const indexGeos: THREE.BufferGeometry[] = [];
  for (let d = 0; d < 4; d++) {
    if (d === 0 && opts.indexPoses) {
      for (const pose of opts.indexPoses) indexGeos.push(C_(om[0], pose));
      continue;
    }
    pushPart('finger' + d, C_(om[d], opts.fingers[d]!));
  }
  pushPart('thumb', MC(opts.thumb));
  pushPart('web', SC(new ti(opts.thumb[0][0], opts.thumb[0][1], opts.thumb[0][2]).normalize()));

  const forearmDir = new ti(opts.forearm[0], opts.forearm[1], opts.forearm[2]).normalize();
  const sleeveLen = opts.sleeve || 0.36;
  const pivotZ = 0.022;
  const forearmQuat = new vl().setFromUnitVectors(new ti(0, 0, 1), forearmDir);
  const identQuat = new vl();
  const slerpQuat = new vl();
  const bendWrist = (pt: THREE.Vector3): THREE.Vector3 => {
    slerpQuat.slerpQuaternions(identQuat, forearmQuat, xl(0.002, 0.042, pt.z));
    pt.z -= pivotZ;
    pt.applyQuaternion(slerpQuat);
    pt.z += pivotZ;
    return pt;
  };

  {
    const cuffLoft = new yl(24);
    const pt = new ti();
    const cuffRings: Array<[number, number, Vec3Tuple, number]> = [
      [-0.0085, -0.0015, Df, 0.6],
      [-0.009, 0.0022, Df, 1.3],
      [-0.006, 0.0026, Df, 1.3],
      [-0.0052, 0.002, gl, 0.75],
      [0.004, 0.0014, gl, 1],
      [0.011, 0.0016, gl, 0.7],
      [0.0122, 0.003, Df, 1.2],
      [0.0305, 0.0032, Df, 1.2],
      [0.0317, 0.0018, gl, 0.7],
      [0.04, 0.002, gl, 1],
      [0.054, 0.0024, gl, 1],
      [0.058, 0.0026, kf, 0.7],
      [0.058, -0.004, gl, 0.4],
    ];
    for (const [z, dr, col, shade] of cuffRings) {
      for (let h = 0; h < 24; h++) {
        const ang = ((h + 0.5) / 24) * Math.PI * 2;
        const sa = Math.sin(ang);
        cuffLoft.v(
          bendWrist(
            pt.set((0.0296 + dr) * Ff(Math.cos(ang), 0.8), (sa >= 0 ? 0.0185 + dr : 0.0204 + dr) * Ff(sa, 0.8), z)
          ),
          col,
          shade
        );
      }
    }
    pushPart('cuff', cuffLoft.geo(true));
  }

  pushPart(
    'strapTab',
    Lf(
      0.009,
      0.0215,
      0.0135,
      0.0076,
      0.0017,
      (u) => (u > 0.55 ? (kf.map((v) => v * 0.75) as Vec3Tuple) : [9, 9, 9.6]),
      (x) => 0.0217 * Math.pow(1 - Math.pow(Math.min(0.999, Math.abs(x / 0.0328)), 2.5), 0.4),
      bendWrist
    )
  );
  pushPart('pullTab', Lf(0.003, 0.004, 0.0065, 0.0115, 0.0022, pC, () => 0.022, bendWrist, true));

  {
    const anglesDeg: number[] = [];
    for (let z = 0; z < 24; z++) {
      anglesDeg.push(z * 15);
      if (z === 4 || z === 16) anglesDeg.push(z * 15 + 11.5);
      if (z === 5 || z === 17) anglesDeg.push(z * 15 + 3.5);
    }
    anglesDeg.sort((a, b) => a - b);
    const nSegs = anglesDeg.length;
    const seamA = anglesDeg.indexOf(75);
    const seamB = anglesDeg.indexOf(255);
    const sleeveLoft = new yl(nSegs);
    const pt = new ti();
    const zEnd = 0.04 + sleeveLen;
    const sleeveRings: Array<[number, number]> = [
      [0.0415, 0],
      [0.04, 1],
      [0.044, 2],
      [0.049, 3],
      [0.055, 3],
      [0.061, 3],
      [0.0655, 4],
      [0.0685, 5],
    ];
    const patchZs = [0.1415, 0.143, 0.157, 0.1582, 0.1662, 0.1674, 0.181, 0.1825];
    const zList = patchZs.slice();
    const zSteps = Math.ceil((zEnd - 0.074) / 0.0052);
    for (let i = 0; i <= zSteps; i++) {
      const zi = 0.074 + ((zEnd - 0.074) * i) / zSteps;
      if (!patchZs.some((pz) => Math.abs(pz - zi) < 0.0016)) zList.push(zi);
    }
    zList.sort((a, b) => a - b);
    for (const zi of zList) sleeveRings.push([zi, 6]);

    let wIdx = 0;
    for (const [z, kind] of sleeveRings) {
      for (let oi = 0; oi < nSegs; oi++) {
        const ang = (anglesDeg[oi] * Math.PI) / 180;
        let rad = 0;
        let shade = 1;
        let col = E_;
        if (kind === 0) {
          rad = 0.0292;
          shade = 0.4;
        } else if (kind === 1) {
          rad = 0.0372;
          shade = 1.15;
        } else if (kind === 2) {
          rad = 0.0377;
          shade = 1.1;
        } else if (kind === 3) {
          const rib = Math.cos(ang * 12);
          rad = 0.0368 + 0.0012 * rib;
          shade = 0.62 + 0.26 * rib;
        } else if (kind === 4) {
          rad = 0.0356;
          shade = 0.55;
        } else if (kind === 5) {
          rad = 0.038;
          shade = 0.9;
        } else {
          const frac = (z - 0.0685) / (zEnd - 0.0685);
          const g1 = 0.0048 * Math.exp(-Math.pow((frac - 0.13) / 0.11, 2));
          const g2 = 0.0048 * xl(0.62, 0.85, frac);
          const f1 =
            Math.pow(
              Math.abs(Math.sin((Math.PI * z) / 0.027 + 1.7 * Math.sin(ang + 0.5) + 0.8 * Math.sin(2 * ang + 1.3))),
              0.6
            ) *
              2 -
            1.25;
          const f2 =
            Math.pow(Math.abs(Math.sin((Math.PI * z) / 0.034 + 1.9 * Math.sin(ang - 0.8) + 0.7 * Math.sin(2 * ang))), 0.6) *
              2 -
            1.25;
          const wr = Math.sin(z * 40 + 2 * Math.sin(ang * 2 + 1)) + 0.6 * Math.sin(3 * ang + z * 25);
          rad =
            0.0405 +
            0.012 * Math.pow(frac, 0.85) +
            0.0025 * Math.exp(-Math.pow((z - 0.082) / 0.012, 2)) +
            g1 * f1 +
            g2 * f2 +
            0.0016 * wr;
          shade = 0.78 + 0.26 * xl(-1.1, 0.5, (g1 * f1 + g2 * f2) / (g1 + g2 + 8e-4)) + 0.04 * wr;
          const rnd = vC(wIdx);
          if (z > 0.1575 && z < 0.167) {
            col = gC;
            shade *= 0.85 + 0.25 * rnd;
          } else if (z > 0.1425 && z < 0.1815) {
            col = mC;
            shade *= 0.78 + 0.3 * rnd;
          }
        }
        if (kind > 0) {
          if (oi === seamA || oi === seamB) {
            rad += 0.0019;
            shade *= 1.3;
          } else if (Math.abs(oi - seamA) === 1 || Math.abs(oi - seamB) === 1) {
            shade *= 0.52;
          }
        }
        pt.set(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.84, z);
        sleeveLoft.v(pt, col, shade);
        wIdx++;
      }
    }
    for (let z = 0; z < nSegs; z++) sleeveLoft.v(pt.set(0, 0, zEnd + 0.006), E_, 0.3);
    sleeveLoft.collapse();
    const sleeveGeo = sleeveLoft.geo(true);
    sleeveGeo.applyMatrix4(
      new rm()
        .makeTranslation(0, 0, pivotZ)
        .multiply(new rm().makeRotationFromQuaternion(forearmQuat))
        .multiply(new rm().makeTranslation(0, 0, -pivotZ))
    );
    pushPart('sleeve', sleeveGeo);
  }

  const out: GloveArmGeometries = {
    fabric: Ii(parts),
    rubber: null,
    index: indexGeos.length ? indexGeos : null,
    knuckle: om[0].base.slice() as Vec3Tuple,
  };
  if (opts.mirror) {
    P_(out.fabric);
    if (out.index) out.index.forEach(P_);
    out.knuckle[0] *= -1;
  }
  return out;
}

export const Wv = { value: 1 };

const AC = `
varying vec3 vObjP; varying vec3 vWNrm; varying vec3 vONrm; uniform float uKind; uniform float uRain;
float dh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh3(i), dh3(i + vec3(1,0,0)), f.x), mix(dh3(i + vec3(0,1,0)), dh3(i + vec3(1,1,0)), f.x), f.y),
         mix(mix(dh3(i + vec3(0,0,1)), dh3(i + vec3(1,0,1)), f.x), mix(dh3(i + vec3(0,1,1)), dh3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 dh2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
vec2 dDrops(vec2 uv, float cell, float seed){ vec2 g = uv / cell, i = floor(g), f = fract(g); float best = 0.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = vec2(float(a), float(b)); vec2 r = dh2(i + o + seed);
float keep = step(0.70, fract(r.x * 7.31 + r.y * 3.17)); vec2 c = o + 0.2 + 0.6 * r; float rad = (0.16 + 0.22 * fract(r.x * 13.7)) * keep;
float d = length(f - c); best = max(best, sqrt(max(rad * rad - d * d, 0.0))); }
  return vec2(best * cell, step(1e-6, best)); }
vec3 dBump(vec3 N, float h){ vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx); float det = dot(dpdx, r1); vec3 g = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - g); }
`;

const RC = `
vec3 dP = vObjP; vec3 dAn = abs(vONrm);
vec2 dUV = (dAn.y > dAn.x && dAn.y > dAn.z) ? dP.xz : (dAn.x > dAn.z ? dP.zy : dP.xy);
float dSm = dn3(dP * 36.0), dSm2 = dn3(dP * 150.0 + 7.0), dFine = dn3(dP * 2400.0);
float dHt = 0.0, dR = 0.0;
if (uKind < 0.5) {
  float scuff = smoothstep(0.70, 0.9, dn3(dP * vec3(420.0, 420.0, 26.0) + 3.0));
  float smudge = smoothstep(0.55, 0.8, dn3(dP * 55.0 + 11.0));
  dR = (dSm - 0.5) * 0.20 + (dSm2 - 0.5) * 0.10 + (dFine - 0.5) * 0.08 + scuff * 0.18 - smudge * 0.12;
  dHt = dFine * 0.000010 - scuff * 0.000015;
} else if (uKind < 1.5) {
  float ring = sin(dP.z * 5200.0) * 0.5 + 0.5, streak = dn3(vec3(dP.z * 950.0, 1.0, 2.0));
  dR = (streak - 0.5) * 0.26 + (dSm - 0.5) * 0.14 + (dFine - 0.5) * 0.10;
  dHt = ring * 0.000014 + dFine * 0.000010;
} else {
  float st = dn3(dP * 1500.0) * 0.6 + dn3(dP * 3100.0 + 5.0) * 0.4;
  dR = (dSm - 0.5) * 0.18 + (st - 0.5) * 0.14 - smoothstep(0.6, 0.85, dSm2) * 0.10;
  dHt = st * 0.000075;
}
float dUp = smoothstep(0.30, 0.75, vWNrm.y) * uRain;
vec2 dD1 = dDrops(dUV, 0.0046, 3.0), dD2 = dDrops(dUV + 0.31, 0.0023, 9.0);
float dDrop = max(dD1.y, dD2.y) * dUp, dDropH = max(dD1.x, dD2.x) * dUp;
float dWet = dUp * (0.5 + 0.5 * smoothstep(0.3, 0.7, dSm));
roughnessFactor = clamp(roughnessFactor + dR, 0.10, 1.0);
roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.5, dWet);
roughnessFactor = mix(roughnessFactor, 0.10, dDrop);
diffuseColor.rgb *= 1.0 - 0.18 * dWet;
`;

const CC = `
normal = dBump(normal, dHt + dDropH * 0.32);
`;

export function Bf(mat: THREE.MeshStandardMaterial, kind: number): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uKind = { value: kind };
    shader.uniforms.uRain = Wv;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjP; varying vec3 vWNrm; varying vec3 vONrm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvObjP = position; vONrm = normal; vWNrm = normalize(mat3(modelMatrix) * normal);'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + AC)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + RC)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + CC);
  };
  mat.customProgramCacheKey = () => 'pac9-detail-' + kind;
  return mat;
}

export const Yo = (x: number): number => {
  const t = Fo(x);
  return t * t * t * (t * (6 * t - 15) + 10);
};

export const pa = (k: number, c: number): SpringState => ({ x: 0, v: 0, k, c });

export function ma(s: SpringState, target: number, dt: number): number {
  const steps = dt > 0.012 ? Math.ceil(dt / 0.008) : 1;
  const h = dt / steps;
  for (let o = 0; o < steps; o++) {
    s.v += ((target - s.x) * s.k - s.v * s.c) * h;
    s.x += s.v * h;
  }
  return s.x;
}

export const i0 = (rx: number, ry: number, rz: number, order: THREE.EulerOrder = 'XYZ'): THREE.Quaternion =>
  new fm().setFromEuler(new THREE.Euler(rx, ry, rz, order));

export {
  sm as tintBoxGeo,
  Rt as makeChamferPart,
  xr as extrudeX,
  qo as extrudeZ,
  Cn as lathePart,
  Fi as ribFin,
  Dv as slotProfile,
  fC as chamferRect,
  Kc as triCount,
  Vv as buildGlovedArm,
  Wv as weaponRainUniform,
  Bf as patchWeaponSurfaceRain,
  Yo as quinticEase,
  pa as createSpring,
  ma as stepSpring,
  i0 as eulerQuat,
};
