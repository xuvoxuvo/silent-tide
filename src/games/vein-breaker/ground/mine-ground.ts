/**
 * High-craft wet basalt quarry ground with procedural puddles, ripple normals,
 * real planar reflection WebGLRenderTarget pre-pass, and GPU storm rain culled inside cavern.
 * 高工艺湿润玄武岩地面与水洼实时平面反射 + 洞内自动遮蔽 GPU 暴雨粒子。
 */

import * as THREE from 'three';
import { SKY, SUN, WORLD } from '../../../engine/core/config.js';
import { bevelBox, makeMesh } from '../../../engine/core/geometry.js';
import type { GameContext, GroundModule, ShowcaseResult } from '../../../engine/core/types.js';
import FLOOR_MAP_RAW from '../shaders/mine-floor-map.chunk.glsl?raw';
import FLOOR_PARS_RAW from '../shaders/mine-floor-pars.chunk.glsl?raw';
import FLOOR_REFL_RAW from '../shaders/mine-floor-refl.chunk.glsl?raw';
import RAIN_FRAG_RAW from '../shaders/mine-rain.frag.glsl?raw';
import RAIN_VERT_RAW from '../shaders/mine-rain.vert.glsl?raw';

function buildRainQuadGeo(count: number, rand: () => number): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3),
  );
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seeds[i] = rand();
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return geo;
}

export function createMineGround(ctx: GameContext): GroundModule {
  const root = new THREE.Group();
  root.name = 'mine-ground';
  ctx.scene.add(root);

  const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blackTex.needsUpdate = true;

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uRain: { value: 0.72 },
    uWetG: ctx.mats?.uniforms?.wet || { value: 1 },
    uReflOn: { value: 0 },
    uReflLod: { value: 0 },
    uRefl: { value: blackTex },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflScale: { value: new THREE.Vector2(0.5, 0.5) },
  };

  const floorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0.05 });
  floorMat.name = 'vb_quarry_floor';
  floorMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `varying vec3 vVbWorld;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n  vVbWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n` + FLOOR_PARS_RAW)
      .replace('#include <map_fragment>', FLOOR_MAP_RAW)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vbRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n  normal = normalize(mat3(viewMatrix) * normalize(vec3(-vbNxz.x, 1.0, -vbNxz.y)));`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>\n  material.specularColor = mix(material.specularColor, vec3(0.08), max(vbPuddle, vbWet * 0.45));`,
      )
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n` + FLOOR_REFL_RAW)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(36.0));`,
      );
  };
  floorMat.customProgramCacheKey = () => 'vb-quarry-floor-1';

  const apron = makeMesh(new THREE.PlaneGeometry(140, 120, 1, 1).rotateX(-Math.PI / 2), floorMat, {
    cast: false,
    recv: true,
  });
  apron.position.set(0, WORLD.groundY, 0);
  apron.name = 'vb-floor';
  apron.matrixAutoUpdate = false;
  apron.updateMatrix();
  root.add(apron);

  // Sea backdrop beyond cliff edge
  const seaMat = ctx.mats.get('water_dark');
  const sea = makeMesh(new THREE.PlaneGeometry(240, 260).rotateX(-Math.PI / 2), seaMat, {
    cast: false,
    recv: false,
  });
  sea.position.set(-80, WORLD.seaY, 0);
  root.add(sea);

  // Planar reflection WebGLRenderTarget pre-pass
  const reflCam = new THREE.PerspectiveCamera();
  reflCam.layers.set(0);
  const reflTarget = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: true,
    samples: 0,
  });
  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const rotMat = new THREE.Matrix4();
  const bufSize = new THREE.Vector2();
  const clipPlane = new THREE.Plane();
  const clipVec = new THREE.Vector4();
  const cornerVec = new THREE.Vector4();
  const texBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  if (ctx.render?.addPrePass) {
    ctx.render.addPrePass((renderer, _scene, mainCam) => {
      const scale = ctx.quality?.planar || 0.35;
      if (scale <= 0) {
        uniforms.uReflOn.value = 0;
        return;
      }
      camPos.setFromMatrixPosition(mainCam.matrixWorld);
      if (camPos.y < 0.03) {
        uniforms.uReflOn.value = 0;
        return;
      }
      const res = ctx.render?.resolution;
      if (res && res.x > 8) bufSize.copy(res);
      else renderer.getDrawingBufferSize(bufSize);

      const w = Math.max(64, Math.round((bufSize.x * scale) / 16) * 16);
      const h = Math.max(32, Math.round((bufSize.y * scale) / 8) * 8);
      if (reflTarget.width !== w || reflTarget.height !== h) reflTarget.setSize(w, h);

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

      const wasVis = apron.visible;
      apron.visible = false;
      try {
        ctx.render.renderWorld(reflCam, reflTarget);
      } finally {
        apron.visible = wasVis;
      }
      uniforms.uRefl.value = reflTarget.texture;
      uniforms.uReflOn.value = 1;
    });
  }

  // GPU Storm Rain system culled cleanly inside cavern interiorBoxes
  const rand = ctx.rng?.fork ? ctx.rng.fork() : Math.random;
  const rainCount = Math.round(7500 * Math.max(0.25, ctx.quality?.rain || 0.55));
  const boxMin = [0, 1, 2, 3].map(() => new THREE.Vector3(999, 999, 999));
  const boxMax = [0, 1, 2, 3].map(() => new THREE.Vector3(-999, -999, -999));
  const rainUniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uRain: { value: 0.72 },
    uPix: { value: 0.002 },
    uVel: { value: new THREE.Vector3(-2.4, -9.6, 1.0) },
    uBox: { value: new THREE.Vector3(26, 15, 26) },
    uSunDir: { value: SUN.dir.clone() },
    uSunCol: { value: SUN.color.clone().multiplyScalar(1.9) },
    uAmb: { value: SKY.fog.clone().multiplyScalar(0.18) },
    uBoxMin: { value: boxMin },
    uBoxMax: { value: boxMax },
  };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    vertexShader: RAIN_VERT_RAW,
    fragmentShader: RAIN_FRAG_RAW,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const rainMesh = new THREE.Mesh(buildRainQuadGeo(rainCount, rand), rainMat);
  rainMesh.name = 'vb-storm-rain';
  rainMesh.frustumCulled = false;
  rainMesh.renderOrder = 900;
  root.add(rainMesh);

  return {
    root,
    isPuddle: (x, z) => (x > 7 && x < 25 && Math.abs(z) < 11) || (Math.hypot(x + 8, z - 2) < 6),
    wetnessAt: (x, z) => {
      const box = ctx.level?.interiorBoxes?.[0];
      if (box && x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z) return 0.35;
      return 1.0;
    },
    update(dt: number) {
      const t = ctx.time?.t ?? 0;
      uniforms.uTime.value = t;
      rainUniforms.uTime.value = t;
      rainUniforms.uPix.value = 2 / Math.max(400, ctx.render?.resolution?.y || 720);
      const boxes = ctx.level?.interiorBoxes || [];
      for (let i = 0; i < 4; i++) {
        if (boxes[i]) {
          boxMin[i].copy(boxes[i].min);
          boxMax[i].copy(boxes[i].max);
        } else {
          boxMin[i].set(999, 999, 999);
          boxMax[i].set(-999, -999, -999);
        }
      }
      const inside =
        boxes[0] &&
        ctx.camera.position.x > boxes[0].min.x &&
        ctx.camera.position.x < boxes[0].max.x &&
        Math.abs(ctx.camera.position.z) < 11;
      if (!inside && ctx.mats.uniforms.wet) {
        ctx.mats.uniforms.wet.value = 0.96 + 0.04 * Math.sin(t * 1.4 + dt * 0);
      }
    },
  };
}

export function showcaseMineGround(ctx: GameContext): ShowcaseResult {
  const rock = makeMesh(bevelBox(3, 1.5, 3, 0.06, 'bottom'), ctx.mats.get('steel_dark'));
  rock.position.set(0, 0, -4);
  ctx.scene.add(rock);
  return { cam: [-10, 2.6, 8], target: [8, 0.6, 0] };
}
