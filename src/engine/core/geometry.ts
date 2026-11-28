/**
 * Procedural geometry builders, vertex-color merging, bevel boxes, lathes, tubes, and static batching helpers.
 * 程序化几何体工具：多几何体合并、米制 UV 盒、倒角盒、车削柱体、管线、着色与静态合批。
 */

import * as THREE from 'three';

/** Merge compatible BufferGeometries into a single draw call (optional multi-material groups). */
export function mergeGeometries(geometries: THREE.BufferGeometry[], useGroups = false): THREE.BufferGeometry | null {
  const isIndexed = geometries[0].index !== null;
  const attrNames = new Set(Object.keys(geometries[0].attributes));
  const morphNames = new Set(Object.keys(geometries[0].morphAttributes));
  const attributes: Record<string, Array<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>> = {};
  const morphAttributes: Record<string, Array<Array<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>>> = {};
  const morphTargetsRelative = geometries[0].morphTargetsRelative;

  const merged = new THREE.BufferGeometry();
  let offset = 0;

  for (let i = 0; i < geometries.length; ++i) {
    const geo = geometries[i];
    let attrCount = 0;

    if (isIndexed !== (geo.index !== null)) {
      console.error(`mergeGeometries failed at index ${i}: mismatched index presence`);
      return null;
    }

    for (const name in geo.attributes) {
      if (!attrNames.has(name)) {
        console.error(`mergeGeometries failed at index ${i}: missing attribute "${name}"`);
        return null;
      }
      (attributes[name] ??= []).push(geo.attributes[name] as THREE.BufferAttribute);
      attrCount++;
    }

    if (attrCount !== attrNames.size) {
      console.error(`mergeGeometries failed at index ${i}: attribute count mismatch`);
      return null;
    }

    if (morphTargetsRelative !== geo.morphTargetsRelative) {
      console.error(`mergeGeometries failed at index ${i}: morphTargetsRelative mismatch`);
      return null;
    }

    for (const name in geo.morphAttributes) {
      if (!morphNames.has(name)) {
        console.error(`mergeGeometries failed at index ${i}: morphAttribute "${name}" mismatch`);
        return null;
      }
      (morphAttributes[name] ??= []).push(
        (geo.morphAttributes as Record<string, Array<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>>)[name]
      );
    }

    if (useGroups) {
      let count = 0;
      if (isIndexed) count = geo.index!.count;
      else if (geo.attributes.position !== undefined) count = geo.attributes.position.count;
      else return null;
      merged.addGroup(offset, count, i);
      offset += count;
    }
  }

  if (isIndexed) {
    let indexOffset = 0;
    const mergedIndex: number[] = [];
    for (let i = 0; i < geometries.length; ++i) {
      const idx = geometries[i].index!;
      for (let j = 0; j < idx.count; ++j) mergedIndex.push(idx.getX(j) + indexOffset);
      indexOffset += geometries[i].attributes.position.count;
    }
    merged.setIndex(mergedIndex);
  }

  for (const name in attributes) {
    const attr = mergeAttributes(attributes[name]);
    if (!attr) return null;
    (merged.attributes as any)[name] = attr;
  }

  for (const name in morphAttributes) {
    const len = morphAttributes[name][0].length;
    if (len === 0) break;
    merged.morphAttributes = merged.morphAttributes || {};
    (merged.morphAttributes as any)[name] = [];
    for (let i = 0; i < len; ++i) {
      const list: Array<THREE.BufferAttribute | THREE.InterleavedBufferAttribute> = [];
      for (let j = 0; j < morphAttributes[name].length; ++j) list.push(morphAttributes[name][j][i]);
      const attr = mergeAttributes(list);
      if (!attr) return null;
      (merged.morphAttributes as any)[name].push(attr);
    }
  }

  return merged;
}

export function mergeAttributes(
  attributes: Array<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>
): THREE.BufferAttribute | null {
  let ArrayCtor: any;
  let itemSize: number | undefined;
  let normalized: boolean | undefined;
  let gpuType: THREE.AttributeGPUType | -1 = -1;
  let arrayLength = 0;

  for (let i = 0; i < attributes.length; ++i) {
    const attr = attributes[i] as THREE.BufferAttribute;
    if (ArrayCtor === undefined) ArrayCtor = attr.array.constructor;
    if (ArrayCtor !== attr.array.constructor) return null;
    if (itemSize === undefined) itemSize = attr.itemSize;
    if (itemSize !== attr.itemSize) return null;
    if (normalized === undefined) normalized = attr.normalized;
    if (normalized !== attr.normalized) return null;
    if (gpuType === -1) gpuType = attr.gpuType;
    if (gpuType !== attr.gpuType) return null;
    arrayLength += attr.count * itemSize;
  }

  const array = new ArrayCtor(arrayLength);
  const merged = new THREE.BufferAttribute(array, itemSize!, normalized);
  let offset = 0;

  for (let i = 0; i < attributes.length; ++i) {
    const attr = attributes[i] as any;
    if (attr.isInterleavedBufferAttribute) {
      const vertexOffset = offset / itemSize!;
      for (let j = 0; j < attr.count; j++) {
        for (let k = 0; k < itemSize!; k++) {
          merged.setComponent(j + vertexOffset, k, attr.getComponent(j, k));
        }
      }
    } else {
      array.set(attr.array, offset);
    }
    offset += attr.count * itemSize!;
  }

  if (gpuType !== -1) merged.gpuType = gpuType;
  return merged;
}

const _bevelDelta = new THREE.Vector3();

/** Box geometry with world-metric (1 unit = 1 meter) triplanar UVs so textures never stretch. */
export function worldUvBox(
  w: number,
  h: number,
  d: number,
  pivot: 'center' | 'bottom' = 'center'
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;

  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(nrm.getX(i));
    const ay = Math.abs(nrm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ax > 0.5) uv.setXY(i, z, y);
    else if (ay > 0.5) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }
  if (pivot === 'bottom') geo.translate(0, h / 2, 0);
  return geo;
}

/** Subdivided box with smooth rounded bevel normals (catches specular rim highlights like real machined edges). */
export function bevelBox(
  w: number,
  h: number,
  d: number,
  bevel = 0.02,
  pivot: 'center' | 'bottom' = 'center'
): THREE.BoxGeometry {
  const r = Math.min(bevel, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const geo = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const hx = w / 2;
  const hy = h / 2;
  const hz = d / 2;

  const snapEdge = (val: number, half: number): number => {
    const abs = Math.abs(val);
    const sign = Math.sign(val);
    return abs > half - 1e-5 ? sign * half : sign * (half - r);
  };

  for (let i = 0; i < pos.count; i++) {
    let x = snapEdge(pos.getX(i), hx);
    let y = snapEdge(pos.getY(i), hy);
    let z = snapEdge(pos.getZ(i), hz);

    const cx = Math.max(-(hx - r), Math.min(hx - r, x));
    const cy = Math.max(-(hy - r), Math.min(hy - r, y));
    const cz = Math.max(-(hz - r), Math.min(hz - r, z));

    _bevelDelta.set(x - cx, y - cy, z - cz);
    if (_bevelDelta.lengthSq() > 1e-10) {
      _bevelDelta.normalize();
      const nx = nrm.getX(i);
      const ny = nrm.getY(i);
      const nz = nrm.getZ(i);
      const cornerAxes =
        (Math.abs(x) > hx - 1e-5 ? 1 : 0) +
        (Math.abs(y) > hy - 1e-5 ? 1 : 0) +
        (Math.abs(z) > hz - 1e-5 ? 1 : 0);
      if (cornerAxes >= 2) {
        x = cx + _bevelDelta.x * r;
        y = cy + _bevelDelta.y * r;
        z = cz + _bevelDelta.z * r;
        nrm.setXYZ(i, _bevelDelta.x, _bevelDelta.y, _bevelDelta.z);
      } else {
        nrm.setXYZ(i, nx, ny, nz);
      }
    }

    pos.setXYZ(i, x, y, z);
    const ax = Math.abs(nrm.getX(i));
    const ay = Math.abs(nrm.getY(i));
    const az = Math.abs(nrm.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, z, y);
    else if (ay >= ax && ay >= az) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }

  if (pivot === 'bottom') geo.translate(0, h / 2, 0);
  return geo;
}

/** Cylinder with circumference-scaled UVs so procedural metal/paint scales uniformly. */
export function latheCyl(
  rTop: number,
  rBottom: number,
  height: number,
  radialSegments = 16,
  openEnded = false,
  pivot: 'center' | 'bottom' = 'center'
): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegments, 1, openEnded);
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const circ = Math.PI * (rTop + rBottom);

  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(nrm.getY(i)) > 0.9) uv.setXY(i, pos.getX(i), pos.getZ(i));
    else uv.setXY(i, uv.getX(i) * circ, pos.getY(i));
  }
  if (pivot === 'bottom') geo.translate(0, height / 2, 0);
  return geo;
}

/** Catmull-Rom cable/pipe geometry with metric UVs. */
export function tubePath(
  points: ReadonlyArray<THREE.Vector3 | readonly number[]>,
  radius = 0.03,
  radialSegments = 8,
  closed = false,
  tension = 0
): THREE.TubeGeometry {
  const vecs = points.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const curve = new THREE.CatmullRomCurve3(vecs, closed, 'catmullrom', tension);
  const len = curve.getLength();
  const tubularSegments = Math.max(2, Math.ceil(len / Math.max(0.08, radius * 3)));
  const geo = new THREE.TubeGeometry(curve, Math.min(tubularSegments, 400), radius, radialSegments, closed);
  const uv = geo.attributes.uv;

  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * len, uv.getY(i) * Math.PI * 2 * radius);
  }
  return geo;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

export function transformGeo(
  geo: THREE.BufferGeometry,
  opts: { p?: readonly number[]; r?: readonly number[]; s?: number | readonly number[] } = {}
): THREE.BufferGeometry {
  const { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = opts;
  _euler.set(r[0], r[1], r[2]);
  _quat.setFromEuler(_euler);
  _pos.set(p[0], p[1], p[2]);
  if (typeof s === 'number') _scale.set(s, s, s);
  else _scale.set(s[0], s[1], s[2]);
  _mat4.compose(_pos, _quat, _scale);
  geo.applyMatrix4(_mat4);
  return geo;
}

export function colorGeo(
  geo: THREE.BufferGeometry,
  colorOrFn: readonly number[] | ((x: number, y: number, z: number) => readonly number[])
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const c =
      typeof colorOrFn === 'function' ? colorOrFn(pos.getX(i), pos.getY(i), pos.getZ(i)) : colorOrFn;
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Normalize attributes (uv, normal, optional vertex color) and merge multiple geometries into one. */
export function mergeCleanGeos(geos: Array<THREE.BufferGeometry | null | undefined>): THREE.BufferGeometry {
  const list = geos.filter((g): g is THREE.BufferGeometry => Boolean(g)).map((g) => {
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    return g;
  });
  if (!list.length) return new THREE.BufferGeometry();

  const hasColors = list.some((g) => g.attributes.color);
  const normalized = list.map((g) => {
    if (hasColors && !g.attributes.color) {
      const ones = new Float32Array(g.attributes.position.count * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(ones, 3));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        g.deleteAttribute(key);
      }
    }
    return g;
  });

  const allIndexed = normalized.every((g) => g.index);
  const noneIndexed = normalized.every((g) => !g.index);
  const compatible =
    allIndexed || noneIndexed ? normalized : normalized.map((g) => (g.index ? g.toNonIndexed() : g));

  return mergeGeometries(compatible, false) || new THREE.BufferGeometry();
}

/** Static batching: collapse a hierarchy of meshes by (material + shadow flags + layer mask) to slash draw calls. */
export function mergeStaticGroup(
  root: THREE.Object3D,
  opts: { castShadow?: boolean; receiveShadow?: boolean } = {}
): THREE.Group {
  const { castShadow = true, receiveShadow = true } = opts;
  root.updateMatrixWorld(true);

  const buckets = new Map<
    string,
    {
      mat: THREE.Material;
      geos: THREE.BufferGeometry[];
      cast: boolean;
      recv: boolean;
      layers: number;
    }
  >();
  const keepSeparate: THREE.Mesh[] = [];

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    let cur: THREE.Object3D | null = mesh;
    let noMerge = false;
    while (cur) {
      if (cur.userData && cur.userData.noMerge) {
        noMerge = true;
        break;
      }
      cur = cur.parent;
    }

    if (
      noMerge ||
      (mesh as THREE.SkinnedMesh).isSkinnedMesh ||
      (mesh as THREE.InstancedMesh).isInstancedMesh ||
      Array.isArray(mesh.material)
    ) {
      keepSeparate.push(mesh);
      return;
    }

    const key =
      mesh.material.uuid +
      (mesh.castShadow ? 'c' : 'n') +
      (mesh.receiveShadow ? 'r' : 'n') +
      ':' +
      mesh.layers.mask;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        mat: mesh.material,
        geos: [],
        cast: mesh.castShadow,
        recv: mesh.receiveShadow,
        layers: mesh.layers.mask,
      };
      buckets.set(key, bucket);
    }

    const baked = mesh.geometry.clone();
    baked.applyMatrix4(mesh.matrixWorld);
    bucket.geos.push(baked);
  });

  const result = new THREE.Group();
  for (const b of buckets.values()) {
    const mergedMesh = new THREE.Mesh(mergeCleanGeos(b.geos), b.mat);
    mergedMesh.castShadow = b.cast && castShadow;
    mergedMesh.receiveShadow = b.recv && receiveShadow;
    mergedMesh.layers.mask = b.layers;
    result.add(mergedMesh);
  }

  for (const mesh of keepSeparate) {
    mesh.updateMatrixWorld(true);
    const worldMat = mesh.matrixWorld.clone();
    result.add(mesh);
    mesh.matrix.copy(worldMat);
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
  }

  return result;
}

export function makeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material | THREE.Material[],
  opts: { cast?: boolean; recv?: boolean } = {}
): THREE.Mesh {
  const { cast = true, recv = true } = opts;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = cast;
  mesh.receiveShadow = recv;
  return mesh;
}

// Legacy symbol aliases preserved for untouched .js gameplay modules
export {
  mergeGeometries as sa,
  worldUvBox as $e,
  bevelBox as Wi,
  latheCyl as ot,
  tubePath as Fn,
  transformGeo as Dc,
  colorGeo as Lc,
  mergeCleanGeos as Ii,
  mergeStaticGroup as By,
  makeMesh as Qi,
};
