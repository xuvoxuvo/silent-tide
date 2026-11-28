/**
 * Procedural volumetric sky shader (SALTLINE_SKY), 2D noise texture, and PMREM environment builder.
 * 程序化天空着色器（云层、太阳光晕、云隙闪电）与 PMREM 环境贴图生成器。
 */

import * as THREE from 'three';
import { SKY, SUN } from '../core/config.js';
import type { SkyDomeHandle } from '../core/types.js';
import skyFragRaw from './shaders/sky.frag.glsl?raw';
import skyVertRaw from './shaders/sky.vert.glsl?raw';
import horizonChunk from './shaders/horizon.chunk.glsl?raw';
import noiseChunk from './shaders/noise.chunk.glsl?raw';

export const NOISE_GLSL = noiseChunk;

export const HORIZON_GLSL = horizonChunk;

export function createNoiseTexture(): THREE.DataTexture {
  const data = new Uint8Array(256 * 256 * 4);
  let state = 2654435769;
  const rand = (): number => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
  for (let i = 0; i < 256 * 256; i++) {
    data[i * 4] = rand() * 256;
    data[i * 4 + 1] = rand() * 256;
    data[i * 4 + 2] = rand() * 256;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, 256, 256, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const SKY_FRAGMENT_SHADER = skyFragRaw
  .replace('/*__NOISE__*/', NOISE_GLSL)
  .replace('/*__HORIZON__*/', HORIZON_GLSL);

export const SKY_VERTEX_SHADER = skyVertRaw;

export function createSkyUniforms(noiseTex: THREE.Texture): Record<string, THREE.IUniform> {
  return {
    tNoise: { value: noiseTex },
    uTime: { value: 0 },
    uEnv: { value: 0 },
    uFlash: { value: 0 },
    uFlashDir: { value: new THREE.Vector3(-0.5, 0.5, -0.7).normalize() },
    uSunDir: { value: SUN.dir.clone() },
    uZen: { value: SKY.zenith.clone() },
    uHor: { value: SKY.horizon.clone() },
    uHorAway: { value: SKY.horizonAway.clone() },
    uSunCol: { value: SUN.color.clone() },
  };
}

export function createSkyDome(noiseTex: THREE.Texture): SkyDomeHandle {
  const material = new THREE.ShaderMaterial({
    name: 'saltline-sky',
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: false,
    uniforms: createSkyUniforms(noiseTex),
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  });
  const geometry = new THREE.BoxGeometry(2, 2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  return { mesh, material, geometry };
}

export function buildSkyPmrem(renderer: THREE.WebGLRenderer, sky: SkyDomeHandle): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMat = sky.material.clone();
  envMat.uniforms.tNoise.value = sky.material.uniforms.tNoise.value;
  envMat.uniforms.uEnv.value = 1;

  const envScene = new THREE.Scene();
  const envMesh = new THREE.Mesh(sky.geometry, envMat);
  envMesh.frustumCulled = false;
  envScene.add(envMesh);

  const rt = pmrem.fromScene(envScene, 0, 0.1, 100);
  envMat.dispose();
  pmrem.dispose();
  return rt;
}

export {
  createSkyDome as Hy,
  HORIZON_GLSL as Ng,
  createNoiseTexture as Oy,
  NOISE_GLSL as Ug,
  buildSkyPmrem as Vy,
};
