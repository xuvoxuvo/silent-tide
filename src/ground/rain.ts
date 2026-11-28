/**
 * GPU-animated instanced rain streaks, shed roof-eave drips, and puddle splash crowns.
 * GPU 实例化雨丝、屋檐自由落体滴水与水洼水花皇冠系统。
 */

import * as THREE from 'three';
import { SKY, SUN } from '../core/config.js';
import type { GameContext } from '../core/types.js';
import { MASK_RECT } from './heightfield.js';

const RAIN_COMMON_GLSL = `
uniform vec3 uBoxMin[4]; uniform vec3 uBoxMax[4];
bool wInside(vec3 p){
  for (int i = 0; i < 4; i++) { if (all(greaterThan(p, uBoxMin[i])) && all(lessThan(p, uBoxMax[i]))) return true; }
  return false;
}
float wPhase(float c){ float g = 0.72; return (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
`;

const RAIN_VERT = `
uniform float uTime, uRain, uPix, uDrip; uniform vec3 uVel, uBox, uSunDir, uSunCol, uAmb;
attribute vec4 aSeed;
varying vec3 vCol; varying float vA; varying vec2 vUv;
${RAIN_COMMON_GLSL}
uniform vec4 uSky[8];
bool wSky(vec3 p){
  for (int i = 0; i < 8; i++) { if (abs(p.x - uSky[i].x) < uSky[i].z && abs(p.z - uSky[i].y) < uSky[i].w) return true; }
  return false;
}
void main(){
  vUv = position.xy;
  float sp = 0.82 + 0.36 * aSeed.w;
  vec3 vel = uVel * sp;
  vec3 p; float len; float kill = 0.0;
  if (aSeed.w < 0.0) {
    float T = 1.19; float t = fract(uTime / T * (0.9 + 0.2 * aSeed.y) + aSeed.z) * T;
    p = vec3(mix(-16.0, 12.0, aSeed.x), 7.0 - 4.9 * t * t, -10.72 + 0.05 * sin(aSeed.x * 911.0));
    vel = vec3(0.0, -9.81 * t - 0.3, 0.0); len = 0.022 * length(vel) + 0.03;
    kill = 1.0 - uDrip;
    if (fract(aSeed.x * 37.7) > 0.55 + 0.45 * uRain) kill = 1.0;
  } else {
    p = aSeed.xyz * uBox + vel * uTime;
    p = mod(p - cameraPosition + 0.5 * uBox, uBox) - 0.5 * uBox + cameraPosition;
    len = 0.03 * length(vel);
    if (fract(aSeed.w * 7.13 + aSeed.x) > uRain) kill = 1.0;
    if (wInside(p) && !wSky(p)) kill = 1.0;
  }
  if (p.y < (p.x > 30.0 ? -1.6 : 0.0)) kill = 1.0;
  vec3 dir = normalize(vel);
  vec3 toP = p - cameraPosition; float dist = length(toP);
  vec3 side = normalize(cross(dir, toP));
  float w0 = 0.005 + 0.004 * fract(aSeed.w * 3.7);
  float w = max(w0, dist * uPix * 0.75);
  vec3 wp = p + dir * (len * (position.y - 0.5)) + side * (w * position.x);
  float a = (w0 / w) * smoothstep(0.7, 2.6, dist) * (1.0 - smoothstep(0.38, 0.5, dist / uBox.x));
  float c = dot(toP / max(dist, 1e-3), uSunDir);
  vCol = uAmb + uSunCol * wPhase(c);
  vA = a * (0.55 + 0.45 * fract(aSeed.w * 13.3));
  gl_Position = kill > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const RAIN_FRAG = `
varying vec3 vCol; varying float vA; varying vec2 vUv;
void main(){
  float x = 1.0 - abs(vUv.x) * 2.0;
  float e = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  gl_FragColor = vec4(vCol, vA * x * e);
}`;

const SPLASH_VERT = `
uniform float uTime, uRain; uniform vec3 uSunDir, uSunCol, uAmb, uMaskRect; uniform sampler2D uMask;
attribute vec4 aSeed;
varying vec3 vCol; varying float vA; varying vec2 vUv; varying float vLife;
${RAIN_COMMON_GLSL}
vec2 sHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
void main(){
  vUv = position.xy;
  float period = 0.26 + 0.14 * aSeed.z;
  float tt = uTime / period + aSeed.w * 10.0; float cyc = floor(tt); float life = fract(tt);
  vec2 r = sHash(aSeed.xy * 91.7 + cyc * 0.371);
  vec2 rr = r - 0.5; rr *= 0.35 + 1.3 * abs(rr);
  vec2 snap = floor(cameraPosition.xz / 4.0) * 4.0;
  vec3 p = vec3(snap.x + rr.x * 30.0, 0.0, snap.y + rr.y * 30.0);
  float kill = 0.0;
  vec2 muv = (p.xz - uMaskRect.xy) * uMaskRect.z;
  float inM = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);
  float pud = step(textureLod(uMask, muv, 0.0).r, 0.49) * inM;
  float k = fract(aSeed.w * 5.3 + cyc * 0.17);
  if (pud < 0.5 && k > 0.3) kill = 1.0;
  if (k > 0.2 + 0.8 * uRain) kill = 1.0;
  if (p.x > 29.7 || wInside(p + vec3(0.0, 0.2, 0.0))) kill = 1.0;
  float sz = mix(0.04, 0.08, aSeed.z) * mix(0.65, 1.0, pud);
  float wd = sz * (0.7 + 1.5 * life), ht = sz * (0.4 + 1.3 * sin(life * 3.14159));
  vec3 toP = p - cameraPosition; float dist = length(toP);
  vec3 side = normalize(vec3(toP.z, 0.0, -toP.x));
  vec3 wp = p + side * (wd * position.x * 2.0) + vec3(0.0, ht * position.y + 0.004, 0.0);
  float c = dot(toP / max(dist, 1e-3), uSunDir);
  vCol = uAmb * 1.4 + uSunCol * wPhase(c) * 0.8;
  vA = (1.0 - life) * (1.0 - smoothstep(11.0, 15.0, dist)) * mix(0.5, 1.0, pud);
  vLife = life;
  gl_Position = kill > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const SPLASH_FRAG = `
varying vec3 vCol; varying float vA; varying vec2 vUv; varying float vLife;
void main(){
  float x = vUv.x * 2.0, y = vUv.y;
  float dome = smoothstep(1.0, 0.25, length(vec2(x * 1.15, y * 1.5)));
  float crown = dome * (0.35 + 0.65 * smoothstep(0.25, 0.75, length(vec2(x, y * 1.4))));
  float core = smoothstep(0.5, 0.0, length(vec2(x * 1.6, (y - 0.25) * 1.6))) * (1.0 - vLife);
  float dots = smoothstep(0.16, 0.05, length(vec2(abs(x) - 0.75, y - 0.82))) + smoothstep(0.14, 0.04, length(vec2(x - 0.2, y - 0.93)));
  float a = clamp(crown * 0.5 + core * 0.8 + dots * 0.0, 0.0, 1.0) * vA * 0.6;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol, a);
}`;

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
