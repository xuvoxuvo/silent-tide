/**
 * GPU-animated instanced rain streaks, shed roof-eave drips, and puddle splash crowns.
 * GPU 实例化雨丝、屋檐自由落体滴水与水洼水花皇冠系统。
 */

import * as THREE from 'three';
import { SKY, SUN } from '../../../engine/core/config.js';
import type { GameContext } from '../../../engine/core/types.js';
import { MASK_RECT } from './heightfield.js';
import RAIN_COMMON_RAW from '../shaders/rain-common.chunk.glsl?raw';
import RAIN_VERT_RAW from '../shaders/rain.vert.glsl?raw';
import RAIN_FRAG_RAW from '../shaders/rain.frag.glsl?raw';
import SPLASH_VERT_RAW from '../shaders/splash.vert.glsl?raw';
import SPLASH_FRAG_RAW from '../shaders/splash.frag.glsl?raw';

const RAIN_COMMON_GLSL = RAIN_COMMON_RAW;

const RAIN_VERT = RAIN_VERT_RAW.replace('/*__RAIN_COMMON__*/', RAIN_COMMON_GLSL);

const RAIN_FRAG = RAIN_FRAG_RAW;

const SPLASH_VERT = SPLASH_VERT_RAW.replace('/*__RAIN_COMMON__*/', RAIN_COMMON_GLSL);

const SPLASH_FRAG = SPLASH_FRAG_RAW;

function buildInstancedQuad(count: number, dripCount: number, rand: () => number): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3)
  );
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  const seeds = new Float32Array((count + dripCount) * 4);
  for (let i = 0; i < (count + dripCount) * 4; i++) seeds[i] = rand();
  for (let i = count; i < count + dripCount; i++) seeds[i * 4 + 3] = -1;
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = count + dripCount;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return geo;
}

export function createRainSystem(ctx: GameContext, maskTex: THREE.Texture) {
  const rand = ctx.rng?.fork ? ctx.rng.fork() : Math.random;
  const density = Math.max(0.15, ctx.quality.rain || 0.5);
  const rainCount = Math.round(9000 * density);
  const dripCount = 260;
  const splashCount = Math.round(900 * density);

  const boxMin = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const boxMax = [0, 1, 2, 3].map(() => new THREE.Vector3());

  const sharedUniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uRain: { value: 0.6 },
    uBoxMin: { value: boxMin },
    uBoxMax: { value: boxMax },
    uSunDir: { value: SUN.dir.clone() },
    uSunCol: { value: SUN.color.clone().multiplyScalar(1.9) },
    uAmb: { value: SKY.fog.clone().multiplyScalar(0.15) },
  };

  const skylights = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector4(0, 0, -1, -1));
  const rainUniforms: Record<string, THREE.IUniform> = {
    ...sharedUniforms,
    uSky: { value: skylights },
    uPix: { value: 0.002 },
    uDrip: { value: 0 },
    uVel: { value: new THREE.Vector3(-2.6, -9.4, 1.1) },
    uBox: { value: new THREE.Vector3(26, 15, 26) },
  };

  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    vertexShader: RAIN_VERT,
    fragmentShader: RAIN_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const rain = new THREE.Mesh(buildInstancedQuad(rainCount, dripCount, rand), rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 900;
  rain.name = 'rain';
  rain.matrixAutoUpdate = false;
  rain.castShadow = rain.receiveShadow = false;

  const splashUniforms: Record<string, THREE.IUniform> = {
    ...sharedUniforms,
    uMask: { value: maskTex },
    uMaskRect: { value: new THREE.Vector3(MASK_RECT.x0, MASK_RECT.z0, 1 / MASK_RECT.size) },
  };

  const splashMat = new THREE.ShaderMaterial({
    uniforms: splashUniforms,
    vertexShader: SPLASH_VERT,
    fragmentShader: SPLASH_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const splash = new THREE.Mesh(buildInstancedQuad(splashCount, 0, rand), splashMat);
  splash.frustumCulled = false;
  splash.renderOrder = 890;
  splash.name = 'rainSplash';
  splash.matrixAutoUpdate = false;

  let curRain = 0.6;
  let targetRain = 0.6;
  let nextThunder = 22 + rand() * 25;
  let elapsed = 0;
  const bufSize = new THREE.Vector2();

  return {
    rain,
    splash,
    wind: rainUniforms.uVel.value as THREE.Vector3,
    setRain(v: number) {
      targetRain = Math.min(1, Math.max(0, v));
    },
    get rainLevel() {
      return curRain;
    },
    update(dt: number) {
      elapsed += dt;
      curRain += (targetRain - curRain) * Math.min(1, dt * 0.8);
      sharedUniforms.uTime.value = elapsed;
      sharedUniforms.uRain.value = curRain;
      rain.visible = splash.visible = curRain > 0.01;

      const cam = ctx.camera;
      if (cam) {
        const res = ctx.render?.resolution;
        if (res && res.x > 8) bufSize.copy(res);
        else ctx.renderer.getDrawingBufferSize(bufSize);
        rainUniforms.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, bufSize.y);
      }

      const boxes = ctx.level?.interiorBoxes || [];
      for (let i = 0; i < 4; i++) {
        const b = boxes[i];
        if (b?.min && b?.max) {
          boxMin[i].set(b.min.x - 0.15, b.min.y - 1, b.min.z - 0.15);
          boxMax[i].set(b.max.x + 0.15, b.max.y + 0.3, b.max.z + 0.15);
        } else {
          boxMin[i].set(0, 0, 0);
          boxMax[i].set(0, 0, 0);
        }
      }
      rainUniforms.uDrip.value = boxes.length ? 1 : 0;

      const holes: any[] = ctx.level?.skylights || [];
      for (let i = 0; i < 8; i++) {
        const h = holes[i];
        if (h && h.w > 0) skylights[i].set(h.x, h.z, h.w * 0.5, (h.d || h.w) * 0.5);
        else skylights[i].set(0, 0, -1, -1);
      }

      nextThunder -= dt;
      if (nextThunder <= 0) {
        nextThunder = 30 + rand() * 30;
        ctx.events.emit('thunder', { intensity: 0.3 + 0.7 * rand() });
      }
    },
  };
}
