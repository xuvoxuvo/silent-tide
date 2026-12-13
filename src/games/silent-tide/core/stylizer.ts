/**
 * Unified External Geometry Stylizer & Ecosystem Adapters:
 *  1. `stylizeLoadedMesh()` — converts any `.glb` or procedural Three.js geometry into our crisp
 *     Ori × Fe flat-faceted origami shader format (`aColor`, `aSway`, per-triangle flat normals).
 *  2. `buildEzTreeOrigami()` — uses `@dgreenheck/ez-tree` to generate organic multi-level branching
 *     tree trunks & limbs, then stylizes them with Ori × Fe shaders + origami/luminous canopy!
 *  3. `attachMeshBVH()` — builds accelerated `three-mesh-bvh` spatial trees on complex meshes for
 *     fast raycasting and terrain/structure queries across all 8 chapters.
 *
 * 统一风格化资产管线适配器：打通 GLTF/.glb、@dgreenheck/ez-tree 有机分叉树与 three-mesh-bvh 空间加速。
 */

import { Tree } from '@dgreenheck/ez-tree';
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { hexRgb, lerpRgb, type OrigamiMeshBuilder, type RgbTriple } from '../../fe/geo/fe-geo.js';

/**
 * Adds a crisp 8-face origami diamond / octahedron shard to an OrigamiMeshBuilder.
 */
export function addDiamondFacet(
  b: OrigamiMeshBuilder,
  center: THREE.Vector3,
  radius: number,
  halfH: number,
  colBot: RgbTriple,
  colTop: RgbTriple,
  sway = 0,
): void {
  const top = new THREE.Vector3(center.x, center.y + halfH, center.z);
  const bot = new THREE.Vector3(center.x, center.y - halfH, center.z);
  const ring = [
    new THREE.Vector3(center.x + radius, center.y, center.z),
    new THREE.Vector3(center.x, center.y, center.z + radius),
    new THREE.Vector3(center.x - radius, center.y, center.z),
    new THREE.Vector3(center.x, center.y, center.z - radius),
  ];
  const colMid = lerpRgb(colBot, colTop, 0.5);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    b.addTri(ring[i], ring[n], top, colMid, colMid, colTop, sway, sway, sway);
    b.addTri(ring[n], ring[i], bot, colMid, colMid, colBot, sway, sway, sway * 0.5);
  }
}

let bvhPatched = false;

export function ensureBVHRaycast(): void {
  if (bvhPatched) return;
  bvhPatched = true;
  THREE.Mesh.prototype.raycast = acceleratedRaycast;
}

export function attachMeshBVH(mesh: THREE.Mesh): MeshBVH {
  ensureBVHRaycast();
  const geo = mesh.geometry as THREE.BufferGeometry & { boundsTree?: MeshBVH };
  if (!geo.boundsTree) {
    geo.boundsTree = new MeshBVH(geo);
  }
  return geo.boundsTree;
}

export interface StylizeOptions {
  baseColor: RgbTriple;
  tipColor: RgbTriple;
  swayTip?: number;
  flatNormals?: boolean;
  castShadow?: boolean;
}

/**
 * Converts a raw BufferGeometry into non-indexed flat origami facets with vertical gradient `aColor` and `aSway`.
 */
export function bakeOrigamiAttributes(
  sourceGeo: THREE.BufferGeometry,
  opts: StylizeOptions,
): THREE.BufferGeometry {
  const geo = opts.flatNormals !== false && sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  if (opts.flatNormals !== false) {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  const bb = geo.boundingBox ?? new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
  const minY = bb.min.y;
  const spanY = Math.max(0.001, bb.max.y - minY);

  const pos = geo.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const sway = new Float32Array(count);
  const swayMax = opts.swayTip ?? 0;

  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - minY) / spanY));
    const c = lerpRgb(opts.baseColor, opts.tipColor, t);
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
    sway[i] = swayMax * t * t;
  }

  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
  return geo;
}

/**
 * Traverses any loaded GLTF scene or Three.js Object3D and replaces every mesh material with our Ori × Fe shader.
 */
export function stylizeLoadedMesh(
  root: THREE.Object3D,
  material: THREE.ShaderMaterial,
  opts: StylizeOptions,
): THREE.Object3D {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry = bakeOrigamiAttributes(obj.geometry, opts);
    obj.material = material;
    obj.castShadow = opts.castShadow ?? true;
    obj.receiveShadow = false;
  });
  return root;
}

export interface EzTreeOrigamiSpec {
  seed: number;
  preset?: 'Oak Small' | 'Oak Medium' | 'Aspen Small' | 'Ash Small' | 'Pine Small';
  scale?: number;
  levels?: number;
  baseHex: number;
  tipHex: number;
  swayTip?: number;
  material: THREE.ShaderMaterial;
  withBvh?: boolean;
}

/**
 * Generates an organic multi-branch tree skeleton via `@dgreenheck/ez-tree`, discards realistic billboard leaves,
 * and stylizes the branching trunk/limb mesh into our Ori × Fe flat-faceted origami shader language.
 */
export function buildEzTreeOrigami(spec: EzTreeOrigamiSpec): {
  mesh: THREE.Mesh;
  branchTips: THREE.Vector3[];
} {
  const tree = new Tree();
  if (spec.preset) {
    tree.loadPreset(spec.preset);
  }
  tree.options.seed = spec.seed;
  tree.options.branch.levels = spec.levels ?? 2;
  // Keep vertex budget crisp & low-poly friendly for flat-faceted origami look
  tree.options.branch.sections[0] = Math.min(tree.options.branch.sections[0] ?? 8, 7);
  tree.options.branch.segments[0] = Math.min(tree.options.branch.segments[0] ?? 8, 6);
  tree.options.branch.sections[1] = Math.min(tree.options.branch.sections[1] ?? 6, 5);
  tree.options.branch.segments[1] = Math.min(tree.options.branch.segments[1] ?? 6, 5);
  tree.options.leaves.count = 0; // We attach stylized origami/luminous canopy clusters instead of realistic billboards
  tree.generate();

  const rawGeo = tree.branchesMesh.geometry;
  const scale = spec.scale ?? 0.42;
  rawGeo.scale(scale, scale, scale);

  const styledGeo = bakeOrigamiAttributes(rawGeo, {
    baseColor: hexRgb(spec.baseHex),
    tipColor: hexRgb(spec.tipHex),
    swayTip: spec.swayTip ?? 0.08,
    flatNormals: true,
  });

  // Sample upper canopy tip anchor points from generated geometry for attaching luminous lanterns / origami crowns
  styledGeo.computeBoundingBox();
  const bb = styledGeo.boundingBox!;
  const tipThreshY = bb.min.y + (bb.max.y - bb.min.y) * 0.62;
  const pos = styledGeo.attributes.position;
  const tips: THREE.Vector3[] = [];
  const stride = Math.max(1, Math.floor(pos.count / 90));
  for (let i = 0; i < pos.count; i += stride) {
    const py = pos.getY(i);
    if (py >= tipThreshY) {
      const candidate = new THREE.Vector3(pos.getX(i), py, pos.getZ(i));
      let tooClose = false;
      for (const existing of tips) {
        if (existing.distanceToSquared(candidate) < 2.1 * 2.1) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) tips.push(candidate);
      if (tips.length >= 22) break;
    }
  }

  const mesh = new THREE.Mesh(styledGeo, spec.material);
  mesh.castShadow = true;
  if (spec.withBvh) {
    attachMeshBVH(mesh);
  }
  return { mesh, branchTips: tips };
}
