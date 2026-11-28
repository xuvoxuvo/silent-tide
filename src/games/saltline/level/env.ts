/**
 * Level construction context, material/geometry shortcuts, decal-label texture atlas packer, and shared prop-group helpers.
 * 关卡构建上下文（坐标放置、几何体工具、碰撞注册、标签纹理图集打包与围场/堆垛辅助）。
 */

import * as THREE from 'three';
import {
  bevelBox,
  latheCyl,
  makeMesh,
  tubePath,
  worldUvBox,
} from '../../../engine/core/geometry.js';
import type { GameContext, MaterialOptions } from '../../../engine/core/types.js';

const NO_AUTO_COLLIDER_PROPS = new Set(['traffic_cone', 'jerry_can']);

const CONTAINER_PROP: Record<number | string, string> = {
  20: 'container20',
  40: 'container40',
  hc: 'container40hc',
};
const CONTAINER_HEIGHT: Record<string, number> = {
  container20: 2.59,
  container40: 2.59,
  container40hc: 2.9,
};
const CONTAINER_LENGTH: Record<string, number> = {
  container20: 6.06,
  container40: 12.19,
  container40hc: 12.19,
};

export interface PlacedProp {
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface LevelEnv {
  G: GameContext;
  THREE: typeof THREE;
  staticRoot: THREE.Group;
  dynRoot: THREE.Group;
  metalRects: Array<[number, number, number, number]>;
  updaters: Array<(dt: number) => void>;
  placed: PlacedProp[];
  rng: () => number;
  rnd: (min: number, max: number) => number;
  M: (name: string, opts?: MaterialOptions) => THREE.MeshStandardMaterial;
  MI: (name: string, opts?: MaterialOptions) => THREE.MeshStandardMaterial;
  add: (geo: THREE.BufferGeometry, mat: string | THREE.Material, opts?: { p?: [number, number, number]; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D }) => THREE.Mesh;
  box: (mat: string | THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, opts?: { bevel?: number; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D }) => THREE.Mesh;
  slab: (mat: string | THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, opts?: { bevel?: number; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D }) => THREE.Mesh;
  cyl: (mat: string | THREE.Material, radius: number, height: number, x: number, y: number, z: number, opts?: { rTop?: number; seg?: number; open?: boolean; axis?: 'x' | 'y' | 'z'; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D }) => THREE.Mesh;
  tube: (mat: string | THREE.Material, pts: Array<[number, number, number]>, radius?: number, opts?: { radial?: number; tension?: number; cast?: boolean; recv?: boolean }) => THREE.Mesh;
  rod: (mat: string | THREE.Material, a: [number, number, number], b: [number, number, number], radius?: number, opts?: { seg?: number; cast?: boolean; recv?: boolean }) => THREE.Mesh;
  ibeam: (mat: string | THREE.Material, axis: 'x' | 'y' | 'z', length: number, x: number, y: number, z: number, opts?: { depth?: number; width?: number; tf?: number; tw?: number; depthAxis?: 'x' | 'y' | 'z' | null; r?: [number, number, number] | null }) => THREE.Group;
  quad: (mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, dir?: 'z+' | 'z-' | 'x+' | 'x-' | 'y+', rotZ?: number) => THREE.Mesh;
  decal: (name: string, w: number, x: number, y: number, z: number, dir?: 'z+' | 'z-' | 'x+' | 'x-' | 'y+', rotZ?: number) => THREE.Mesh | null;
  label: (text: string, h: number, x: number, y: number, z: number, dir?: 'z+' | 'z-' | 'x+' | 'x-' | 'y+', opts?: Record<string, unknown>) => THREE.Mesh | null;
  col: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, surface?: string, opts?: Record<string, unknown>) => unknown;
  place: (name: string, x: number, z: number, yaw?: number, props?: Record<string, unknown>, y?: number, opts?: { dynamic?: boolean; noCol?: boolean; colOpts?: Record<string, unknown> }) => THREE.Object3D;
  stairs: (x: number, z: number, yaw?: number, y?: number, opts?: Record<string, unknown>) => THREE.Object3D;
  catwalk: (x: number, z: number, yaw?: number, y?: number, opts?: Record<string, unknown>, rails?: [boolean, boolean]) => THREE.Object3D;
  stack: (x: number, z: number, tiers: Array<[number | string, string, { dx?: number; dz?: number; flip?: boolean; wear?: number; doors?: number; reefer?: boolean }?]>, yaw?: number, jitter?: number) => { top: number; objs: THREE.Object3D[] };
  isMetal: (x: number, z: number) => boolean;
}

/** Build the procedural level helper environment bound to the static and dynamic scene roots. */
export function createLevelEnv(ctx: GameContext): LevelEnv {
  const staticRoot = new THREE.Group();
  staticRoot.name = 'level-static';
  const dynRoot = new THREE.Group();
  dynRoot.name = 'level-dynamic';

  const metalRects: Array<[number, number, number, number]> = [];
  const updaters: Array<(dt: number) => void> = [];
  const placed: PlacedProp[] = [];
  const rng = ctx.rng?.fork ? ctx.rng.fork() : Math.random;
  const rnd = (min: number, max: number) => min + (max - min) * rng();

  const M = (name: string, opts?: MaterialOptions) => ctx.mats.get(name, opts);
  const MI = (name: string, opts?: MaterialOptions) => ctx.mats.get(name, { interior: true, ...opts });
  const resolveMat = (mat: string | THREE.Material): THREE.Material => (typeof mat === 'string' ? M(mat) : mat);

  function add(
    geo: THREE.BufferGeometry,
    mat: string | THREE.Material,
    opts: { p?: [number, number, number]; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D } = {},
  ): THREE.Mesh {
    const mesh = makeMesh(geo, resolveMat(mat), { cast: opts.cast !== false, recv: opts.recv !== false });
    if (opts.p) mesh.position.set(opts.p[0], opts.p[1], opts.p[2]);
    if (opts.r) mesh.rotation.set(opts.r[0] || 0, opts.r[1] || 0, opts.r[2] || 0);
    (opts.parent || staticRoot).add(mesh);
    return mesh;
  }

  function box(
    mat: string | THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    opts: { bevel?: number; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D } = {},
  ): THREE.Mesh {
    const geo = opts.bevel ? bevelBox(w, h, d, opts.bevel) : worldUvBox(w, h, d);
    return add(geo, mat, { ...opts, p: [x, y, z] });
  }

  function slab(
    mat: string | THREE.Material,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    opts: { bevel?: number; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D } = {},
  ): THREE.Mesh {
    return box(mat, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, opts);
  }

  function cyl(
    mat: string | THREE.Material,
    radius: number,
    height: number,
    x: number,
    y: number,
    z: number,
    opts: { rTop?: number; seg?: number; open?: boolean; axis?: 'x' | 'y' | 'z'; r?: [number, number, number]; cast?: boolean; recv?: boolean; parent?: THREE.Object3D } = {},
  ): THREE.Mesh {
    const geo = latheCyl(opts.rTop ?? radius, radius, height, opts.seg || 12, !!opts.open);
    const rot: [number, number, number] =
      opts.axis === 'x' ? [0, 0, Math.PI / 2] : opts.axis === 'z' ? [Math.PI / 2, 0, 0] : opts.r || [0, 0, 0];
    return add(geo, mat, { ...opts, p: [x, y, z], r: rot });
  }

  function tube(
    mat: string | THREE.Material,
    pts: Array<[number, number, number]>,
    radius = 0.03,
    opts: { radial?: number; tension?: number; cast?: boolean; recv?: boolean } = {},
  ): THREE.Mesh {
    return add(tubePath(pts, radius, opts.radial || 6, false, opts.tension ?? 0.5), mat, opts);
  }

  function rod(
    mat: string | THREE.Material,
    a: [number, number, number],
    b: [number, number, number],
    radius = 0.015,
    opts: { seg?: number; cast?: boolean; recv?: boolean } = {},
  ): THREE.Mesh {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const geo = latheCyl(radius, radius, len, opts.seg || 6);
    const mesh = add(geo, mat, opts);
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
    return mesh;
  }

  function ibeam(
    mat: string | THREE.Material,
    axis: 'x' | 'y' | 'z',
    length: number,
    x: number,
    y: number,
    z: number,
    {
      depth = 0.4,
      width = 0.2,
      tf = 0.02,
      tw = 0.012,
      depthAxis = null,
      r = null,
    }: { depth?: number; width?: number; tf?: number; tw?: number; depthAxis?: 'x' | 'y' | 'z' | null; r?: [number, number, number] | null } = {},
  ): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    if (r) group.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0);
    const dAxis: 'x' | 'y' | 'z' = depthAxis || (axis === 'y' ? 'z' : 'y');
    const wAxis = (['x', 'y', 'z'] as const).find((k) => k !== axis && k !== dAxis)!;
    const dims = (aLen: number, dLen: number, wLen: number): [number, number, number] => {
      const m = { x: 0, y: 0, z: 0 };
      m[axis] = aLen;
      m[dAxis] = dLen;
      m[wAxis] = wLen;
      return [m.x, m.y, m.z];
    };
    const offset = (dPos: number): [number, number, number] => {
      const m = { x: 0, y: 0, z: 0 };
      m[dAxis] = dPos;
      return [m.x, m.y, m.z];
    };
    const resolvedMat = resolveMat(mat);
    for (const side of [-1, 1]) {
      const [sx, sy, sz] = dims(length, tf, width);
      add(worldUvBox(sx, sy, sz), resolvedMat, { parent: group, p: offset(side * (depth / 2 - tf / 2)) });
    }
    const [wx, wy, wz] = dims(length, depth - 2 * tf, tw);
    add(worldUvBox(wx, wy, wz), resolvedMat, { parent: group });
    staticRoot.add(group);
    return group;
  }

  function quad(
    mat: THREE.Material,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    dir: 'z+' | 'z-' | 'x+' | 'x-' | 'y+' = 'z+',
    rotZ = 0,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    if (dir === 'z-') mesh.rotation.y = Math.PI;
    else if (dir === 'x+') mesh.rotation.y = Math.PI / 2;
    else if (dir === 'x-') mesh.rotation.y = -Math.PI / 2;
    else if (dir === 'y+') {
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rotZ;
    }
    staticRoot.add(mesh);
    return mesh;
  }

  function decal(
    name: string,
    w: number,
    x: number,
    y: number,
    z: number,
    dir: 'z+' | 'z-' | 'x+' | 'x-' | 'y+' = 'z+',
    rotZ = 0,
  ): THREE.Mesh | null {
    try {
      const entry = ctx.mats.decal(name);
      if (!entry?.material) return null;
      return quad(entry.material, w, w / (entry.aspect || 1), x, y, z, dir, rotZ);
    } catch {
      return null;
    }
  }

  function label(
    text: string,
    h: number,
    x: number,
    y: number,
    z: number,
    dir: 'z+' | 'z-' | 'x+' | 'x-' | 'y+' = 'z+',
    opts?: Record<string, unknown>,
  ): THREE.Mesh | null {
    try {
      const entry = ctx.mats.label(text, opts || {});
      if (!entry?.material) return null;
      return quad(entry.material, h * (entry.aspect || 4), h, x, y, z, dir);
    } catch {
      return null;
    }
  }

  function col(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    surface = 'concrete',
    opts: Record<string, unknown> = {},
  ): unknown {
    return ctx.physics.addBox([x0, y0, z0], [x1, y1, z1], { surface, ...opts });
  }

  const tmpBox = new THREE.Box3();
  interface PropColliderDef {
    min: [number, number, number];
    max: [number, number, number];
    surface?: string;
  }

  function registerPropColliders(obj: THREE.Object3D, yaw: number, opts: { colOpts?: Record<string, unknown> } = {}): void {
    const defs = (obj.userData.colliders || []) as PropColliderDef[];
    const angled = Math.abs(Math.sin(2 * yaw)) > 0.2;
    for (const def of defs) {
      let slices: PropColliderDef[] = [def];
      if (angled) {
        const dx = def.max[0] - def.min[0];
        const dz = def.max[2] - def.min[2];
        const axis = dx >= dz ? 0 : 2;
        const longSpan = Math.max(dx, dz);
        const shortSpan = Math.max(0.25, Math.min(dx, dz));
        const parts = Math.min(10, Math.max(1, Math.round(longSpan / shortSpan)));
        if (parts > 1) {
          slices = [];
          for (let i = 0; i < parts; i++) {
            const min = def.min.slice() as [number, number, number];
            const max = def.max.slice() as [number, number, number];
            min[axis] = def.min[axis] + (longSpan * i) / parts;
            max[axis] = def.min[axis] + (longSpan * (i + 1)) / parts;
            slices.push({ min, max, surface: def.surface });
          }
        }
      }
      for (const s of slices) {
        tmpBox.min.set(s.min[0], s.min[1], s.min[2]);
        tmpBox.max.set(s.max[0], s.max[1], s.max[2]);
        tmpBox.applyMatrix4(obj.matrixWorld);
        if (tmpBox.max.y - tmpBox.min.y < 0.2 && tmpBox.max.y < 0.3) continue;
        if (angled) {
          const sx = (tmpBox.max.x - tmpBox.min.x) * 0.07;
          const sz = (tmpBox.max.z - tmpBox.min.z) * 0.07;
          tmpBox.min.x += sx;
          tmpBox.max.x -= sx;
          tmpBox.min.z += sz;
          tmpBox.max.z -= sz;
        }
        ctx.physics.addBox(tmpBox.min, tmpBox.max, {
          surface: s.surface || def.surface || 'metal',
          ...(opts.colOpts || {}),
        });
      }
    }
  }

  function place(
    name: string,
    x: number,
    z: number,
    yaw = 0,
    props: Record<string, unknown> = {},
    y = 0,
    opts: { dynamic?: boolean; noCol?: boolean; colOpts?: Record<string, unknown> } = {},
  ): THREE.Object3D {
    const obj = ctx.props.build(name, props);
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    (opts.dynamic ? dynRoot : staticRoot).add(obj);
    obj.updateMatrixWorld(true);
    if (!opts.noCol && !NO_AUTO_COLLIDER_PROPS.has(name)) registerPropColliders(obj, yaw, opts);
    if (typeof obj.userData.update === 'function') {
      const fn = obj.userData.update as (dt: number) => void;
      updaters.push((dt) => fn(dt));
    }
    placed.push({ name, x, y, z, yaw });
    return obj;
  }

  function stairs(x: number, z: number, yaw = 0, y = 0, opts: Record<string, unknown> = {}): THREE.Object3D {
    const obj = place('stairs_metal', x, z, yaw, opts, y);
    const alongX = Math.abs(Math.cos(yaw)) > 0.5;
    metalRects.push(alongX ? [x - 1.5, z - 0.5, x + 1.5, z + 0.5] : [x - 0.5, z - 1.5, x + 0.5, z + 1.5]);
    return obj;
  }

  function catwalk(
    x: number,
    z: number,
    yaw = 0,
    y = 0,
    opts: Record<string, unknown> = {},
    rails: [boolean, boolean] = [true, true],
  ): THREE.Object3D {
    const railMode = rails[0] && rails[1] ? 'both' : rails[0] ? 'left' : rails[1] ? 'right' : 'none';
    const obj = place('catwalk', x, z, yaw, { ...opts, rails: railMode }, y);
    const alongX = Math.abs(Math.cos(yaw)) > 0.5;
    const hw = alongX ? 1.5 : 0.6;
    const hd = alongX ? 0.6 : 1.5;
    metalRects.push([x - hw, z - hd, x + hw, z + hd]);
    return obj;
  }

  function stack(
    x: number,
    z: number,
    tiers: Array<[number | string, string, { dx?: number; dz?: number; flip?: boolean; wear?: number; doors?: number; reefer?: boolean }?]>,
    yaw = 0,
    jitter = 1,
  ): { top: number; objs: THREE.Object3D[] } {
    let top = 0;
    const objs: THREE.Object3D[] = [];
    for (let i = 0; i < tiers.length; i++) {
      const [sizeKey, color, over = {}] = tiers[i];
      const propName = CONTAINER_PROP[sizeKey];
      const dx = (over.dx || 0) + (i ? rnd(-0.05, 0.05) * jitter : 0);
      const dz = (over.dz || 0) + (i ? rnd(-0.04, 0.04) * jitter : 0);
      const rotY = yaw + rnd(-1, 1) * 0.022 * jitter * (i ? 0.6 : 1) + (over.flip ? Math.PI : 0);
      const obj = place(
        propName,
        x + dx,
        z + dz,
        rotY,
        { color, seed: Math.floor(rnd(1, 99999)), wear: over.wear ?? rnd(0.2, 0.85), doors: over.doors || 0 },
        top,
      );
      const len = CONTAINER_LENGTH[propName];
      const ht = CONTAINER_HEIGHT[propName];
      const alongX = Math.abs(Math.cos(yaw)) > 0.5;
      const hx = (alongX ? len : 2.44) / 2;
      const hz = (alongX ? 2.44 : len) / 2;
      metalRects.push([x + dx - hx, z + dz - hz, x + dx + hx, z + dz + hz]);

      if (over.reefer) {
        const off = -(len / 2 + 0.2);
        const cs = Math.cos(rotY);
        const sn = Math.sin(rotY);
        place('reefer_unit', x + dx + off * cs, z + dz - off * sn, rotY, { seed: i + 3 }, top + 0.14);
      }
      objs.push(obj);
      top += ht;
    }
    return { top, objs };
  }

  function isMetal(x: number, z: number): boolean {
    for (const r of metalRects) {
      if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return true;
    }
    return false;
  }

  return {
    G: ctx,
    THREE,
    staticRoot,
    dynRoot,
    metalRects,
    updaters,
    placed,
    rng,
    rnd,
    M,
    MI,
    add,
    box,
    slab,
    cyl,
    tube,
    rod,
    ibeam,
    quad,
    decal,
    label,
    col,
    place,
    stairs,
    catwalk,
    stack,
    isMetal,
  };
}

const ATLAS_PAD = 4;

/** Pack all stencil label decals into one CanvasTexture atlas so dozens of static labels share a single draw call. */
export function packLabelAtlas(
  root: THREE.Object3D,
  { scale = 0.5, maxW = 2048 }: { scale?: number; maxW?: number } = {},
): { count: number; material: THREE.Material | null; size?: [number, number]; update: (dt: number) => void } {
  const noop = { count: 0, material: null, update() {} };
  if (typeof document === 'undefined') return noop;

  const byMat = new Map<THREE.MeshStandardMaterial, THREE.Mesh[]>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial & { map?: { image?: { width?: number; height?: number } } };
    if (!mat || mat.name !== 'label' || !mat.map?.image?.width) return;
    let cur: THREE.Object3D | null = mesh;
    let skip = false;
    while (cur) {
      if (cur.userData?.noMerge) {
        skip = true;
        break;
      }
      cur = cur.parent;
    }
    if (!skip) {
      let arr = byMat.get(mat);
      if (!arr) {
        arr = [];
        byMat.set(mat, arr);
      }
      arr.push(mesh);
    }
  });
  if (byMat.size < 2) return noop;

  interface AtlasEntry {
    m: THREE.MeshStandardMaterial;
    img: HTMLCanvasElement;
    w: number;
    h: number;
    x: number;
    y: number;
    version: number;
  }

  const entries: AtlasEntry[] = [...byMat.keys()].map((m) => {
    const img = m.map!.image as HTMLCanvasElement;
    return {
      m,
      img,
      w: Math.max(4, Math.ceil(img.width * scale)),
      h: Math.max(4, Math.ceil(img.height * scale)),
      x: 0,
      y: 0,
      version: 0,
    };
  });
  entries.sort((a, b) => b.h - a.h || b.w - a.w);

  let cx = 0;
  let cy = 0;
  let rowH = 0;
  for (const e of entries) {
    const cap = Math.min(e.w, maxW - 2 * ATLAS_PAD);
    if (cap < e.w) {
      e.h = Math.max(4, Math.round((e.h * cap) / e.w));
      e.w = cap;
    }
    if (cx + e.w + 2 * ATLAS_PAD > maxW) {
      cx = 0;
      cy += rowH;
      rowH = 0;
    }
    e.x = cx + ATLAS_PAD;
    e.y = cy + ATLAS_PAD;
    cx += e.w + 2 * ATLAS_PAD;
    rowH = Math.max(rowH, e.h + 2 * ATLAS_PAD);
  }

  const width = maxW;
  const height = THREE.MathUtils.ceilPowerOfTwo(Math.max(16, cy + rowH));
  if (height > 4096) return noop;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx2d = canvas.getContext('2d')!;
  const repaint = () => {
    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.globalAlpha = 1;
    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.clearRect(0, 0, width, height);
    for (const e of entries) {
      ctx2d.drawImage(e.img, e.x - ATLAS_PAD, e.y - ATLAS_PAD, e.w + 2 * ATLAS_PAD, e.h + 2 * ATLAS_PAD);
      ctx2d.clearRect(e.x, e.y, e.w, e.h);
      ctx2d.drawImage(e.img, e.x, e.y, e.w, e.h);
      e.version = e.m.map!.version;
    }
  };
  repaint();

  const sampleMat = entries[0].m;
  const atlasTex = new THREE.CanvasTexture(canvas);
  atlasTex.colorSpace = sampleMat.map!.colorSpace;
  atlasTex.anisotropy = sampleMat.map!.anisotropy;
  atlasTex.generateMipmaps = true;
  atlasTex.minFilter = THREE.LinearMipmapLinearFilter;

  const atlasMat = sampleMat.clone();
  atlasMat.map = atlasTex;
  atlasMat.name = 'label_atlas';

  const uvGeos = new Map<string, THREE.BufferGeometry>();
  for (const e of entries) {
    const u0 = e.x / width;
    const u1 = (e.x + e.w) / width;
    const v1 = 1 - e.y / height;
    const v0 = 1 - (e.y + e.h) / height;
    for (const mesh of byMat.get(e.m)!) {
      const cacheKey = mesh.geometry.uuid + '|' + e.m.uuid;
      let geo = uvGeos.get(cacheKey);
      if (!geo) {
        geo = mesh.geometry.clone();
        const uv = geo.attributes.uv;
        if (uv) {
          for (let i = 0; i < uv.count; i++) {
            uv.setXY(
              i,
              u0 + THREE.MathUtils.clamp(uv.getX(i), 0, 1) * (u1 - u0),
              v0 + THREE.MathUtils.clamp(uv.getY(i), 0, 1) * (v1 - v0),
            );
          }
          uv.needsUpdate = true;
        }
        uvGeos.set(cacheKey, geo);
      }
      mesh.geometry = geo;
      mesh.material = atlasMat;
    }
  }

  let fontCheckElapsed = 0;
  return {
    count: entries.length,
    material: atlasMat,
    size: [width, height],
    update(dt: number) {
      if (fontCheckElapsed > 8) return;
      fontCheckElapsed += dt;
      for (const e of entries) {
        if (e.m.map!.version !== e.version) {
          repaint();
          atlasTex.needsUpdate = true;
          break;
        }
      }
    },
  };
}
