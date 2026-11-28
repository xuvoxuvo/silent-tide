/**
 * Custom PCSS (Percentage-Closer Soft Shadows) ShaderChunk injection for directional sun light.
 * 自定义 PCSS 软阴影 ShaderChunk 注入（16 taps + 8 blocker search taps）。
 */

import * as THREE from 'three';
import { SUN } from '../core/config.js';
import type { ShadowFrustum } from '../core/types.js';
import pcssTemplate from './shaders/shadow-pcss.chunk.glsl?raw';

export const SHADOW_MARKER = '// SALTLINE_SHADOW';
let originalShadowChunk: string | null = null;

/** Fit the directional shadow orthographic frustum tightly around gameplay + caster bounds. */
export function fitSunShadowFrustum(
  sunLight: THREE.DirectionalLight,
  recvMin: THREE.Vector3,
  recvMax: THREE.Vector3,
  casterMin: THREE.Vector3,
  casterMax: THREE.Vector3
): ShadowFrustum {
  const dir = SUN.dir.clone().normalize();
  const center = recvMin.clone().add(recvMax).multiplyScalar(0.5);

  sunLight.target.position.copy(center);
  sunLight.position.copy(center).addScaledVector(dir, 200);
  sunLight.updateMatrixWorld(true);
  sunLight.target.updateMatrixWorld(true);

  const lightView = new THREE.Matrix4().lookAt(sunLight.position, center, new THREE.Vector3(0, 1, 0));
  lightView.setPosition(sunLight.position);
  lightView.invert();

  const corner = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const visitCorners = (
    bMin: THREE.Vector3,
    bMax: THREE.Vector3,
    cb: (v: THREE.Vector3) => void
  ): void => {
    for (let i = 0; i < 8; i++) {
      corner
        .set(i & 1 ? bMax.x : bMin.x, i & 2 ? bMax.y : bMin.y, i & 4 ? bMax.z : bMin.z)
        .applyMatrix4(lightView);
      cb(corner);
    }
  };

  visitCorners(recvMin, recvMax, (p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, -p.z);
    maxZ = Math.max(maxZ, -p.z);
  });

  visitCorners(casterMin, casterMax, (p) => {
    minZ = Math.min(minZ, -p.z);
  });

  const cam = sunLight.shadow.camera;
  const pad = 1;
  cam.left = minX - pad;
  cam.right = maxX + pad;
  cam.bottom = minY - pad;
  cam.top = maxY + pad;
  cam.near = Math.max(1, minZ - 4);
  cam.far = maxZ + 4;
  cam.updateProjectionMatrix();

  return {
    width: cam.right - cam.left,
    height: cam.top - cam.bottom,
    depth: cam.far - cam.near,
  };
}

/** Patch Three.js r180 shadowmap_pars_fragment with Vogel-disk PCSS + receiver-plane depth bias. */
export function patchPCSS(
  frustum: ShadowFrustum,
  opts: { taps?: number; searchTaps?: number } = {}
): boolean {
  const { taps = 16, searchTaps = 8 } = opts;
  const current = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (originalShadowChunk === null) originalShadowChunk = current;

  const src = originalShadowChunk;
  const fnStart = src.indexOf('float getShadow(');
  const cubeStart = src.indexOf('vec2 cubeToUV');
  let fnEnd = src.lastIndexOf('// cubeToUV()', cubeStart);
  if (fnEnd < fnStart) fnEnd = cubeStart;

  if (fnStart < 0 || cubeStart < 0 || cubeStart < fnStart) {
    console.warn('[render] soft shadows: unexpected Three shader chunk layout, keeping stock PCF');
    return false;
  }

  const pcssChunk = pcssTemplate
    .replaceAll('/*__SHADOW_MARKER__*/', SHADOW_MARKER)
    .replaceAll('/*__FRUSTUM_W__*/', frustum.width.toFixed(3))
    .replaceAll('/*__FRUSTUM_H__*/', frustum.height.toFixed(3))
    .replaceAll('/*__FRUSTUM_D__*/', frustum.depth.toFixed(3))
    .replaceAll('/*__SEARCH_TAPS__*/', String(searchTaps))
    .replaceAll('/*__TAPS__*/', String(taps));

  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, fnStart) + pcssChunk + src.slice(fnEnd);
  return true;
}

export function restoreShadowChunk(): void {
  if (originalShadowChunk !== null) {
    THREE.ShaderChunk.shadowmap_pars_fragment = originalShadowChunk;
  }
}

export {
  fitSunShadowFrustum as Gy,
  patchPCSS as qy,
  restoreShadowChunk as Xy,
  SHADOW_MARKER as Yy,
};
