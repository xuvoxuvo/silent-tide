/**
 * Wet asphalt/concrete apron shader (puddles, oil stains, expansion joints, raindrop ripples) and planar puddle reflector.
 * 湿沥青与水洼表面着色器 + 实时斜裁面平面反射器（按粗糙度驱动 mip 模糊）。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import { MARK_RECT, MASK_RECT } from './heightfield.js';
import APRON_REFL_FRAG_RAW from '../shaders/apron-refl.chunk.glsl?raw';
import APRON_MAP_FRAG_RAW from '../shaders/apron-map.chunk.glsl?raw';
import APRON_PARS_RAW from '../shaders/apron-pars.chunk.glsl?raw';

export interface GroundTextures {
  mask: THREE.DataTexture;
  detail: THREE.DataTexture;
  detailN: THREE.DataTexture;
  marks: THREE.CanvasTexture;
  black: THREE.DataTexture;
}

const APRON_PARS = APRON_PARS_RAW;

const APRON_MAP_FRAG = APRON_MAP_FRAG_RAW;

const APRON_REFL_FRAG = APRON_REFL_FRAG_RAW;

export function createApronMesh(ctx: GameContext, tex: GroundTextures) {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uRain: { value: 0.6 },
    uWetG: ctx.mats?.uniforms?.wet || { value: 1 },
    uReflOn: { value: 0 },
    uReflLod: { value: 0 },
    uMarkRes: { value: tex.marks.image.width },
    uMaskRes: { value: tex.mask.image.width },
    uMask: { value: tex.mask },
    uMarks: { value: tex.marks },
    uDetail: { value: tex.detail },
    uDetailN: { value: tex.detailN },
    uRefl: { value: tex.black },
    uMaskRect: { value: new THREE.Vector3(MASK_RECT.x0, MASK_RECT.z0, 1 / MASK_RECT.size) },
    uMarkRect: { value: new THREE.Vector4(MARK_RECT.x0, MARK_RECT.z0, 1 / MARK_RECT.w, 1 / MARK_RECT.h) },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflScale: { value: new THREE.Vector2(0.5, 0.5) },
  };

  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  material.name = 'apron_wet';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `varying vec3 vGWorld;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n  vGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n` + APRON_PARS)
      .replace('#include <map_fragment>', APRON_MAP_FRAG)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n  normal = normalize(mat3(viewMatrix) * normalize(vec3(-gNxz.x, 1.0, -gNxz.y)));`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>\n  material.specularColor = mix(material.specularColor, vec3(0.075), max(gPuddle, gSoak * 0.5));`
      )
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n` + APRON_REFL_FRAG)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(40.0));`
      );
  };
  material.customProgramCacheKey = () => 'saltline-apron-3';

  const geo = new THREE.PlaneGeometry(190, 320, 1, 1).rotateX(-Math.PI / 2).translate(-65, 0, 0);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'apron';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return { mesh, material, uniforms };
}

export function createPlanarReflector(
  ctx: GameContext,
  uniforms: Record<string, THREE.IUniform>,
  hideList: THREE.Object3D[]
) {
  const reflCam = new THREE.PerspectiveCamera();
  reflCam.layers.set(0);
  reflCam.matrixAutoUpdate = true;

  const target = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
  });
  target.texture.name = 'planarReflection';

  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const rotMat = new THREE.Matrix4();
  const bufSize = new THREE.Vector2();
  const clipPlane = new THREE.Plane();
  const clipVec = new THREE.Vector4();
  const cornerVec = new THREE.Vector4();
  const texBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const savedVis: boolean[] = [];

  const api = {
    target,
    camera: reflCam,
    enabled: true,
    active: false,
    pass(renderer: THREE.WebGLRenderer, _scene: THREE.Scene, mainCam: THREE.PerspectiveCamera) {
      const scale = ctx.quality.planar || 0;
      if (!api.enabled || scale <= 0) {
        uniforms.uReflOn.value = 0;
        api.active = false;
        return;
      }
      camPos.setFromMatrixPosition(mainCam.matrixWorld);
      if (camPos.y < 0.03) {
        uniforms.uReflOn.value = 0;
        api.active = false;
        return;
      }

      const renderRes = ctx.render?.resolution;
      if (renderRes && renderRes.x > 8) bufSize.copy(renderRes);
      else renderer.getDrawingBufferSize(bufSize);

      const w = Math.max(64, Math.round((bufSize.x * scale) / 16) * 16);
      const h = Math.max(32, Math.round((bufSize.y * scale) / 8) * 8);
      if (target.width !== w || target.height !== h) target.setSize(w, h);

      rotMat.extractRotation(mainCam.matrixWorld);
      lookPos.set(0, 0, -1).applyMatrix4(rotMat).add(camPos);
      reflCam.position.set(camPos.x, -camPos.y, camPos.z);
      reflCam.up.set(0, 1, 0).applyMatrix4(rotMat);
      reflCam.up.y = -reflCam.up.y;
      lookPos.y = -lookPos.y;
      reflCam.lookAt(lookPos);
      reflCam.near = mainCam.near;
      reflCam.far = mainCam.far;
      reflCam.updateMatrixWorld(true);
      reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
      reflCam.projectionMatrix.copy(mainCam.projectionMatrix);

      uniforms.uReflMatrix.value.copy(texBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);

      // Oblique near-plane clipping at y = -0.01 so underwater geometry cannot leak
      clipPlane.normal.set(0, 1, 0);
      clipPlane.constant = 0.01;
      clipPlane.applyMatrix4(reflCam.matrixWorldInverse);
      clipVec.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);

      const m = reflCam.projectionMatrix.elements;
      cornerVec.x = (Math.sign(clipVec.x) + m[8]) / m[0];
      cornerVec.y = (Math.sign(clipVec.y) + m[9]) / m[5];
      cornerVec.z = -1;
      cornerVec.w = (1 + m[10]) / m[14];
      clipVec.multiplyScalar(2 / clipVec.dot(cornerVec));
      m[2] = clipVec.x;
      m[6] = clipVec.y;
      m[10] = clipVec.z + 1;
      m[14] = clipVec.w;
      reflCam.projectionMatrixInverse.copy(reflCam.projectionMatrix).invert();

      const mainProj = mainCam.projectionMatrix.elements;
      uniforms.uReflScale.value.set(mainProj[0] * 0.5, mainProj[5] * 0.5);
      uniforms.uReflLod.value = Math.log2(Math.max(h, 1) / 270);

      for (let i = 0; i < hideList.length; i++) {
        savedVis[i] = hideList[i].visible;
        hideList[i].visible = false;
      }
      try {
        ctx.render.renderWorld(reflCam, target);
      } finally {
        for (let i = 0; i < hideList.length; i++) hideList[i].visible = savedVis[i];
      }
      uniforms.uRefl.value = target.texture;
      uniforms.uReflOn.value = 1;
      api.active = true;
    },
  };
  return api;
}
