/**
 * Procedural Origami Low-Poly Mesh Builder with exact per-triangle flat normals,
 * per-vertex gradient colors (`aColor`), and wind sway weights (`aSway`).
 * 程序化折纸低模几何构建器：输出非索引三角面、逐面精确法线、顶点梯度色彩（aColor）与风摆权重（aSway）。
 */

import * as THREE from 'three';

const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _n = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _alt = new THREE.Vector3(1, 0, 0);
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _tmpCol = new THREE.Color();

export type RgbTriple = [number, number, number];

export function hexRgb(hex: number, mult = 1): RgbTriple {
  _tmpCol.setHex(hex);
  return [_tmpCol.r * mult, _tmpCol.g * mult, _tmpCol.b * mult];
}

export function lerpRgb(a: RgbTriple, b: RgbTriple, t: number): RgbTriple {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export class OrigamiMeshBuilder {
  private pos: number[] = [];
  private norm: number[] = [];
  private col: number[] = [];
  private sway: number[] = [];

  get triCount(): number {
    return this.pos.length / 9;
  }

  addTri(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    colA: RgbTriple,
    colB: RgbTriple = colA,
    colC: RgbTriple = colA,
    swayA = 0,
    swayB = swayA,
    swayC = swayA,
  ): void {
    _ab.subVectors(b, a);
    _ac.subVectors(c, a);
    _n.crossVectors(_ab, _ac);
    const lenSq = _n.lengthSq();
    if (lenSq < 1e-12) return;
    _n.multiplyScalar(1 / Math.sqrt(lenSq));

    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.norm.push(_n.x, _n.y, _n.z, _n.x, _n.y, _n.z, _n.x, _n.y, _n.z);
    this.col.push(colA[0], colA[1], colA[2], colB[0], colB[1], colB[2], colC[0], colC[1], colC[2]);
    this.sway.push(swayA, swayB, swayC);
  }

  addQuad(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    colA: RgbTriple,
    colB: RgbTriple = colA,
    colC: RgbTriple = colA,
    colD: RgbTriple = colA,
    swayA = 0,
    swayB = swayA,
    swayC = swayA,
    swayD = swayA,
  ): void {
    this.addTri(a, b, c, colA, colB, colC, swayA, swayB, swayC);
    this.addTri(a, c, d, colA, colC, colD, swayA, swayC, swayD);
  }

  addTaperedPrism(opts: {
    start: THREE.Vector3;
    end: THREE.Vector3;
    r0: number;
    r1: number;
    sides?: number;
    col0: RgbTriple;
    col1: RgbTriple;
    sway0?: number;
    sway1?: number;
    twist?: number;
    capTop?: boolean;
    rng?: () => number;
    jitter?: number;
  }): void {
    const sides = opts.sides ?? 6;
    const sway0 = opts.sway0 ?? 0;
    const sway1 = opts.sway1 ?? 0;
    const twist = opts.twist ?? 0;
    const jitter = opts.jitter ?? 0;

    _w.subVectors(opts.end, opts.start);
    if (_w.lengthSq() < 1e-8) return;
    _w.normalize();

    const ref = Math.abs(_w.y) > 0.92 ? _alt : _up;
    _u.crossVectors(ref, _w).normalize();
    _v.crossVectors(_w, _u).normalize();

    const botRing: THREE.Vector3[] = [];
    const topRing: THREE.Vector3[] = [];
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = a0 + twist;
      const j0 = jitter && opts.rng ? 1 + (opts.rng() - 0.5) * jitter : 1;
      const j1 = jitter && opts.rng ? 1 + (opts.rng() - 0.5) * jitter : 1;

      botRing.push(
        new THREE.Vector3(
          opts.start.x + (_u.x * Math.cos(a0) + _v.x * Math.sin(a0)) * opts.r0 * j0,
          opts.start.y + (_u.y * Math.cos(a0) + _v.y * Math.sin(a0)) * opts.r0 * j0,
          opts.start.z + (_u.z * Math.cos(a0) + _v.z * Math.sin(a0)) * opts.r0 * j0,
        ),
      );
      topRing.push(
        new THREE.Vector3(
          opts.end.x + (_u.x * Math.cos(a1) + _v.x * Math.sin(a1)) * opts.r1 * j1,
          opts.end.y + (_u.y * Math.cos(a1) + _v.y * Math.sin(a1)) * opts.r1 * j1,
          opts.end.z + (_u.z * Math.cos(a1) + _v.z * Math.sin(a1)) * opts.r1 * j1,
        ),
      );
    }

    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      this.addQuad(
        botRing[i],
        botRing[n],
        topRing[n],
        topRing[i],
        opts.col0,
        opts.col0,
        opts.col1,
        opts.col1,
        sway0,
        sway0,
        sway1,
        sway1,
      );
    }

    if (opts.capTop && opts.r1 > 0.01) {
      for (let i = 1; i < sides - 1; i++) {
        this.addTri(topRing[0], topRing[i], topRing[i + 1], opts.col1, opts.col1, opts.col1, sway1, sway1, sway1);
      }
    }
  }

  /**
   * Notched star-faceted origami pine bough tier — distinct Fe paper-fold silhouette.
   */
  addOrigamiCrownTier(opts: {
    center: THREE.Vector3;
    radius: number;
    height: number;
    points?: number;
    notch?: number;
    droop?: number;
    colApex: RgbTriple;
    colOuter: RgbTriple;
    colNotch: RgbTriple;
    colInner: RgbTriple;
    swayBase?: number;
    swayTip?: number;
    tiltX?: number;
    tiltZ?: number;
    yaw?: number;
    rng?: () => number;
  }): void {
    const pts = opts.points ?? 7;
    const notch = opts.notch ?? 0.56;
    const droop = opts.droop ?? 0.28;
    const swayBase = opts.swayBase ?? 0;
    const swayTip = opts.swayTip ?? 0.25;
    const tiltX = opts.tiltX ?? 0;
    const tiltZ = opts.tiltZ ?? 0;
    const yaw = opts.yaw ?? 0;

    const tiltOff = (dx: number, dz: number): number => dx * tiltX + dz * tiltZ;
    const apex = new THREE.Vector3(opts.center.x, opts.center.y + opts.height, opts.center.z);
    const hub = new THREE.Vector3(opts.center.x, opts.center.y + opts.height * 0.22, opts.center.z);

    const ring: THREE.Vector3[] = [];
    const ringColors: RgbTriple[] = [];
    const ringSway: number[] = [];
    const total = pts * 2;
    for (let i = 0; i < total; i++) {
      const isOuter = i % 2 === 0;
      const angle = (i / total) * Math.PI * 2 + yaw;
      const rJitter = opts.rng ? 0.86 + opts.rng() * 0.28 : 1;
      const rad = opts.radius * (isOuter ? 1 : notch) * rJitter;
      const dx = Math.cos(angle) * rad;
      const dz = Math.sin(angle) * rad;
      const yDrop = (isOuter ? -droop : droop * 0.12) + tiltOff(dx, dz);
      ring.push(new THREE.Vector3(opts.center.x + dx, opts.center.y + yDrop, opts.center.z + dz));
      ringColors.push(isOuter ? opts.colOuter : opts.colNotch);
      ringSway.push(isOuter ? swayTip : swayTip * 0.55);
    }

    for (let i = 0; i < total; i++) {
      const n = (i + 1) % total;
      // Outer upper folded facet
      this.addTri(apex, ring[n], ring[i], opts.colApex, ringColors[n], ringColors[i], swayBase, ringSway[n], ringSway[i]);
      // Underside recessed indigo facet
      this.addTri(hub, ring[i], ring[n], opts.colInner, ringColors[i], ringColors[n], swayBase * 0.6, ringSway[i], ringSway[n]);
    }
  }

  addCrystalShard(opts: {
    base: THREE.Vector3;
    dir: THREE.Vector3;
    length: number;
    radius: number;
    sides?: number;
    colBase: RgbTriple;
    colTip: RgbTriple;
    sway?: number;
  }): void {
    const sides = opts.sides ?? 5;
    const sway = opts.sway ?? 0;
    _w.copy(opts.dir).normalize();
    const ref = Math.abs(_w.y) > 0.92 ? _alt : _up;
    _u.crossVectors(ref, _w).normalize();
    _v.crossVectors(_w, _u).normalize();

    const tip = opts.base.clone().addScaledVector(_w, opts.length);
    const mid = opts.base.clone().addScaledVector(_w, opts.length * 0.42);
    const baseRing: THREE.Vector3[] = [];
    const midRing: THREE.Vector3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      baseRing.push(
        new THREE.Vector3(
          opts.base.x + (_u.x * c + _v.x * s) * opts.radius,
          opts.base.y + (_u.y * c + _v.y * s) * opts.radius,
          opts.base.z + (_u.z * c + _v.z * s) * opts.radius,
        ),
      );
      midRing.push(
        new THREE.Vector3(
          mid.x + (_u.x * c + _v.x * s) * opts.radius * 0.88,
          mid.y + (_u.y * c + _v.y * s) * opts.radius * 0.88,
          mid.z + (_u.z * c + _v.z * s) * opts.radius * 0.88,
        ),
      );
    }

    const colMid = lerpRgb(opts.colBase, opts.colTip, 0.55);
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      this.addQuad(baseRing[i], baseRing[n], midRing[n], midRing[i], opts.colBase, opts.colBase, colMid, colMid, sway * 0.2, sway * 0.2, sway * 0.6, sway * 0.6);
      this.addTri(midRing[i], midRing[n], tip, colMid, colMid, opts.colTip, sway * 0.6, sway * 0.6, sway);
    }
  }

  addRockFacet(opts: {
    center: THREE.Vector3;
    rx: number;
    ry: number;
    rz: number;
    detail?: number;
    colBottom: RgbTriple;
    colTop: RgbTriple;
    rng: () => number;
  }): void {
    const geo = new THREE.IcosahedronGeometry(1, opts.detail ?? 1);
    const pAttr = geo.attributes.position;
    const verts: THREE.Vector3[] = [];
    const jitter = new Map<string, number>();

    for (let i = 0; i < pAttr.count; i++) {
      const vx = pAttr.getX(i);
      const vy = pAttr.getY(i);
      const vz = pAttr.getZ(i);
      const key = `${vx.toFixed(3)},${vy.toFixed(3)},${vz.toFixed(3)}`;
      let scale = jitter.get(key);
      if (scale === undefined) {
        scale = 0.78 + opts.rng() * 0.42;
        jitter.set(key, scale);
      }
      verts.push(
        new THREE.Vector3(
          opts.center.x + vx * opts.rx * scale,
          opts.center.y + vy * opts.ry * scale,
          opts.center.z + vz * opts.rz * scale,
        ),
      );
    }

    const idx = geo.index;
    const triTotal = idx ? idx.count / 3 : verts.length / 3;
    for (let t = 0; t < triTotal; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const a = verts[i0];
      const b = verts[i1];
      const c = verts[i2];
      const avgY = (a.y + b.y + c.y) / 3;
      const hT = Math.max(0, Math.min(1, (avgY - (opts.center.y - opts.ry)) / Math.max(0.1, opts.ry * 2)));
      const col = lerpRgb(opts.colBottom, opts.colTop, hT);
      this.addTri(a, b, c, col, col, col, 0, 0, 0);
    }
    geo.dispose();
  }

  addBoxPrism(
    center: THREE.Vector3,
    w: number,
    h: number,
    d: number,
    colBot: RgbTriple,
    colTop: RgbTriple,
    swayBot = 0,
    swayTop = 0,
    yaw = 0,
  ): void {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const pt = (lx: number, ly: number, lz: number): THREE.Vector3 =>
      new THREE.Vector3(center.x + lx * cos - lz * sin, center.y + ly, center.z + lx * sin + lz * cos);

    const b0 = pt(-hw, 0, -hd);
    const b1 = pt(hw, 0, -hd);
    const b2 = pt(hw, 0, hd);
    const b3 = pt(-hw, 0, hd);
    const t0 = pt(-hw, h, -hd);
    const t1 = pt(hw, h, -hd);
    const t2 = pt(hw, h, hd);
    const t3 = pt(-hw, h, hd);

    this.addQuad(b0, b1, t1, t0, colBot, colBot, colTop, colTop, swayBot, swayBot, swayTop, swayTop);
    this.addQuad(b1, b2, t2, t1, colBot, colBot, colTop, colTop, swayBot, swayBot, swayTop, swayTop);
    this.addQuad(b2, b3, t3, t2, colBot, colBot, colTop, colTop, swayBot, swayBot, swayTop, swayTop);
    this.addQuad(b3, b0, t0, t3, colBot, colBot, colTop, colTop, swayBot, swayBot, swayTop, swayTop);
    this.addQuad(t0, t1, t2, t3, colTop, colTop, colTop, colTop, swayTop, swayTop, swayTop, swayTop);
  }

  /**
   * Builds a curved origami fern leaf or blade strip along world space.
   */
  addBlade(
    base: THREE.Vector3,
    yaw: number,
    len: number,
    width: number,
    arch: number,
    colBase: RgbTriple,
    colTip: RgbTriple,
    sway: number,
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    const h1 = arch * 0.68;
    const h2 = arch * 0.92;
    const d1 = len * 0.52;

    _p0.set(base.x - rx * width * 0.5, base.y, base.z - rz * width * 0.5);
    _p1.set(base.x + rx * width * 0.5, base.y, base.z + rz * width * 0.5);
    _p2.set(base.x + dx * d1 - rx * width * 0.32, base.y + h1, base.z + dz * d1 - rz * width * 0.32);
    _p3.set(base.x + dx * d1 + rx * width * 0.32, base.y + h1, base.z + dz * d1 + rz * width * 0.32);
    const tip = new THREE.Vector3(base.x + dx * len, base.y + h2, base.z + dz * len);
    const colMid = lerpRgb(colBase, colTip, 0.55);

    this.addQuad(_p0, _p1, _p3, _p2, colBase, colBase, colMid, colMid, 0, 0, sway * 0.45, sway * 0.45);
    this.addTri(_p2, _p3, tip, colMid, colMid, colTip, sway * 0.45, sway * 0.45, sway);
  }

  buildGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    geo.setAttribute('aColor', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}
