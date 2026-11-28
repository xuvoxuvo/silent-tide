/**
 * Wet asphalt/concrete apron shader (puddles, oil stains, expansion joints, raindrop ripples) and planar puddle reflector.
 * 湿沥青与水洼表面着色器 + 实时斜裁面平面反射器（按粗糙度驱动 mip 模糊）。
 */

import * as THREE from 'three';
import type { GameContext } from '../core/types.js';
import { MARK_RECT, MASK_RECT } from './heightfield.js';

export interface GroundTextures {
  mask: THREE.DataTexture;
  detail: THREE.DataTexture;
  detailN: THREE.DataTexture;
  marks: THREE.CanvasTexture;
  black: THREE.DataTexture;
}

const APRON_PARS = `
uniform float uTime, uRain, uWetG, uReflOn, uReflLod, uMarkRes, uMaskRes;
uniform sampler2D uMask, uMarks, uDetail, uDetailN, uRefl;
uniform vec3 uMaskRect; uniform vec4 uMarkRect; uniform mat4 uReflMatrix; uniform vec2 uReflScale;
varying vec3 vGWorld;
float gRough; vec2 gNxz; float gPuddle; float gWet; float gFilm; float gSoak;
vec3 gHash3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float gH1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gVN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gH1(i), gH1(i + vec2(1.0, 0.0)), f.x), mix(gH1(i + vec2(0.0, 1.0)), gH1(i + vec2(1.0, 1.0)), f.x), f.y); }
vec4 gBicubic(sampler2D t, vec2 uv, float res){
  vec2 p = uv * res - 0.5; vec2 i = floor(p); vec2 f = p - i; vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0, w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (i + w1 / g0 - 0.5) / res, h1 = (i + w3 / g1 + 1.5) / res;
  return (textureLod(t, vec2(h0.x, h0.y), 0.0) * g0.x + textureLod(t, vec2(h1.x, h0.y), 0.0) * g1.x) * g0.y
   + (textureLod(t, vec2(h0.x, h1.y), 0.0) * g0.x + textureLod(t, vec2(h1.x, h1.y), 0.0) * g1.x) * g1.y;
}
vec2 gRipple(vec2 p, float t, float cell, float seed){
  vec2 q = p / cell + seed * 17.3; vec2 id = floor(q); vec2 f = fract(q);
  vec3 h0 = gHash3(id + seed);
  float tt = t * (0.5 + 0.55 * h0.x) + h0.y * 9.0;
  float cyc = floor(tt), life = fract(tt);
  vec3 h = gHash3(id + seed + cyc * 7.31);
  vec3 hc = gHash3(id.yx + cyc * 3.71 + seed * 5.0);
  float on = step(h.z, 0.16 + 0.5 * uRain);
  float rmax = mix(0.1, 0.36, h.x * h.x);
  vec2 c = mix(vec2(rmax + 0.05), vec2(0.95 - rmax), hc.xy);
  vec2 dv = (f - c) * cell; float d = length(dv);
  float r = life * rmax * cell;
  float w = 0.005 + 0.02 * life;
  float x = (d - r) / w;
  float ring = x * exp(-x * x) * 2.3;
  float amp = 1.0 - life; amp = amp * amp * on * mix(0.3, 1.0, h.y) * smoothstep(0.0, 0.06, life);
  return (dv / max(d, 1e-4)) * ring * amp;
}
`;

const APRON_MAP_FRAG = `
{
  vec2 gxz = vGWorld.xz;
  float gDist = length(cameraPosition - vGWorld);
  vec2 muv = (gxz - uMaskRect.xy) * uMaskRect.z;
  float mIn = smoothstep(0.0, 0.05, min(min(muv.x, 1.0 - muv.x), min(muv.y, 1.0 - muv.y)));
  vec4 mk = mix(vec4(0.66, 0.5, 0.0, 0.5), gBicubic(uMask, muv, uMaskRes), mIn);
  vec4 d1 = texture2D(uDetail, gxz * 0.21);
  vec4 d2 = texture2D(uDetail, gxz * 1.37 + 0.37);
  vec4 n1 = texture2D(uDetailN, gxz * 1.37 + 0.37);
  vec4 n0 = texture2D(uDetailN, gxz * 0.21);
  float grain = d2.r;
  vec2 sj = gxz / 6.0;
  vec2 sf = (0.5 - abs(fract(sj) - 0.5)) * 6.0;
  float jd = min(sf.x, sf.y) + (d1.a - 0.5) * 0.035;
  float jaa = fwidth(jd) + 1e-5;
  float tarW = 0.022 + 0.03 * d1.g;
  float tar = (1.0 - smoothstep(tarW - jaa, tarW + jaa, jd)) * clamp(tarW / jaa, 0.0, 1.0);
  float groove = (1.0 - smoothstep(0.004, 0.012 + jaa, jd)) * clamp(0.02 / jaa, 0.0, 1.0);
  vec2 sid = floor(sj);
  float sh = fract(sin(dot(sid, vec2(127.1, 311.7))) * 43758.5453);
  float sh2 = fract(sh * 7.31 + 0.13);
  float crArea = smoothstep(0.6, 0.76, mk.a * 0.7 + sh * 0.45);
  float cfw = fwidth(d1.b) * 1.5 + 0.004;
  float crack = smoothstep(0.955 - cfw, 0.975, d1.b) * crArea;
  float seal = smoothstep(0.915 - cfw, 0.94, d1.b) * crArea * step(0.72, sh2);
  float conc = smoothstep(15.6, 16.6, gxz.x + (d1.g - 0.5) * 0.6);
  vec3 alb = mix(vec3(0.125, 0.125, 0.13), vec3(0.22, 0.215, 0.2), conc);
  alb *= (0.8 + 0.4 * sh2) * (0.8 + 0.4 * d1.g) * (0.62 + 0.76 * grain);
  alb += vec3(0.11, 0.105, 0.095) * smoothstep(0.58, 0.78, d2.a) * (1.0 - conc * 0.6);
  float polish = smoothstep(0.38, 0.72, mk.a);
  alb *= mix(1.0, 0.78, polish);
  alb = mix(alb, vec3(0.018, 0.018, 0.02), max(max(tar, seal * 0.4) * 0.94, crack * 0.9));
  alb *= 1.0 - 0.62 * mk.b;
  vec2 kuv = (gxz - uMarkRect.xy) * uMarkRect.zw;
  float kIn = step(0.0, kuv.x) * step(kuv.x, 1.0) * step(0.0, kuv.y) * step(kuv.y, 1.0);
  vec3 mp = texture2D(uMarks, kuv).rgb;
  float kpx = max(fwidth(kuv.x), fwidth(kuv.y)) * uMarkRes;
  if (kpx < 1.0) mp = mix(gBicubic(uMarks, kuv, uMarkRes).rgb, mp, smoothstep(0.5, 1.0, kpx));
  mp *= kIn;
  float kw = clamp(kpx * 0.5, 0.16, 0.5);
  float chipN = 0.5;
  if (max(mp.r, mp.g) > 0.02) {
    float cf2 = 1.0 - smoothstep(6.0, 18.0, gDist), cf3 = 1.0 - smoothstep(2.5, 7.0, gDist);
    chipN = gVN(gxz * 17.0) * 0.45 + mix(0.5, gVN(gxz * 57.0 + 11.0), cf2) * 0.33 + mix(0.5, gVN(gxz * 181.0 + 5.0), cf3) * 0.22;
  }
  float chip = chipN * 0.62 + d1.a * 0.38;
  float wear = clamp(mk.a * 1.25 - 0.22 + mp.b * 0.6, 0.0, 1.0);
  float wt = mix(0.24, 0.55, wear);
  float keep = smoothstep(wt - 0.045, wt + 0.045, chip) * (1.0 - max(tar, crack));
  float eN = (chipN - 0.5) * 0.55 * (1.0 - kw * 2.0);
  float pY = smoothstep(0.5 - kw, 0.5 + kw, mp.r + eN) * keep;
  float pW = smoothstep(0.5 - kw, 0.5 + kw, mp.g + eN) * keep;
  alb *= 1.0 - 0.6 * mp.b * (1.0 - 0.5 * conc);
  float fade = 0.72 + 0.28 * d1.g;
  alb = mix(alb, vec3(0.52, 0.34, 0.035) * fade, pY * 0.94);
  alb = mix(alb, vec3(0.47, 0.47, 0.44) * fade, pW * 0.94);
  float paint = max(pY, pW);
  float sf2 = 1.0 - smoothstep(25.0, 60.0, gDist), sf3 = 1.0 - smoothstep(8.0, 22.0, gDist);
  float sn1 = gVN(gxz * 2.5 + 3.0), sn2 = mix(0.5, gVN(gxz * 6.7 + 17.0), sf2), sn3 = mix(0.5, gVN(gxz * 20.0 + 9.0), sf3);
  float sn = sn1 * 0.5 + sn2 * 0.3 + sn3 * 0.2;
  float depth = 0.5 - mk.r + (sn - 0.5) * 0.11 + (d1.g - 0.5) * 0.03 + (grain - 0.5) * 0.012 + groove * 0.04 + crack * 0.02 - paint * 0.01;
  float puddle = smoothstep(0.0, 0.035, depth) * uWetG;
  float deep = smoothstep(0.0, 0.22, depth);
  float bandW = 0.05 + 0.15 * sn1 * sn1 + 0.05 * d1.g;
  float soak = smoothstep(-bandW, 0.0, depth) * uWetG;
  float fringe = smoothstep(-0.65, -0.02, depth);
  float dryP = 1.0 - smoothstep(0.2, 0.42, mk.g + fringe * 0.55 + (d1.g - 0.5) * 0.25 + (sn - 0.5) * 0.12);
  float damp = (1.0 - dryP) * uWetG;
  float wet = clamp(damp * 0.7 + soak * 0.3, 0.0, 1.0);
  float film = clamp(soak * (1.0 - smoothstep(0.35, 0.95, grain + (1.0 - soak) * 0.6)) + groove * 0.5, 0.0, 1.0) * (1.0 - paint * 0.4);
  alb *= mix(0.95, mix(0.7, 0.54, 1.0 - paint), damp);
  alb *= mix(1.0, 0.5, soak);
  alb = mix(alb, alb * mix(0.85, 0.4, deep) + vec3(0.004, 0.006, 0.0065) * deep, puddle);
  diffuseColor.rgb *= alb;
  float rough = mix(0.74, 0.42, damp) + (grain - 0.5) * 0.24 + (d1.g - 0.5) * 0.16 + conc * 0.03 - paint * 0.05;
  rough -= polish * 0.07 + mk.b * 0.16 + max(tar, seal) * 0.1;
  rough = mix(rough, 0.2 + (grain - 0.5) * 0.14, soak * 0.9);
  rough = mix(rough, 0.13, film * 0.8);
  rough += smoothstep(10.0, 80.0, gDist) * 0.04;
  rough = mix(clamp(rough, 0.1, 1.0), 0.055, puddle);
  vec2 nxz = (n1.rg - 0.5) * mix(2.1, 0.7, max(film, soak * 0.6)) + (n0.ba - 0.5) * 0.3;
  nxz *= 1.0 - puddle;
  float wsum = puddle + film * 0.2;
  vec2 wv = texture2D(uDetailN, gxz * 0.13 + uTime * vec2(0.031, 0.017)).ba - 0.5;
  vec2 wv2 = texture2D(uDetailN, gxz.yx * 0.31 - uTime * vec2(0.043, 0.027)).ba - 0.5;
  if (wsum > 0.004) {
    float rf = 1.0 - smoothstep(10.0, 34.0, gDist);
    vec2 rip = vec2(0.0);
    if (rf > 0.0) {
      vec2 gp2 = vec2(0.8 * gxz.x - 0.6 * gxz.y, 0.6 * gxz.x + 0.8 * gxz.y);
      vec2 r2 = gRipple(gp2, uTime * 0.87, 1.31, 2.0);
      rip = gRipple(gxz, uTime, 0.83, 1.0) + vec2(0.8 * r2.x + 0.6 * r2.y, -0.6 * r2.x + 0.8 * r2.y) * 0.9 + gRipple(gxz.yx, uTime * 1.13, 0.57, 3.0).yx * 0.6;
      rip *= rf * (0.3 + 0.7 * uRain) * 0.3 * smoothstep(0.0, 0.08, depth);
    }
    nxz += (rip + (wv * 0.03 + wv2 * 0.018) * (0.4 + 0.6 * deep)) * wsum;
    rough += (1.0 - rf) * 0.03 * puddle * uRain;
  }
  gSoak = soak;
  gRough = rough; gNxz = nxz; gPuddle = puddle; gWet = wet; gFilm = film;
}
`;

const APRON_REFL_FRAG = `
{
  vec3 gV = normalize(cameraPosition - vGWorld);
  vec4 rc = uReflMatrix * vec4(vGWorld.x, 0.0, vGWorld.z, 1.0);
  vec2 ruv = rc.xy / max(rc.w, 1e-4);
  vec2 gf = normalize(-gV.xz + vec2(1e-5)); vec2 gs = vec2(-gf.y, gf.x);
  float sinE = clamp(gV.y, 0.03, 1.0);
  float dk = (gPuddle + gFilm * 0.15 + 0.03) / (1.0 + length(cameraPosition - vGWorld) * 0.07);
  vec2 tilt = vec2(dot(gNxz, gs) * sinE, dot(gNxz, gf)) * dk;
  tilt = clamp(tilt, vec2(-0.12), vec2(0.12));
  ruv += tilt * uReflScale;
  float r = material.roughness;
  float graz = pow(1.0 - clamp(gV.y, 0.0, 1.0), 5.0);
  float lodP = clamp(r * 9.5 - 0.45, 0.0, 6.5) + 0.9;
  float lodD = clamp(3.0 + r * 6.5 - 3.4 * graz, 2.0, 7.5);
  float lod = mix(mix(lodD, min(lodD, 2.6 + r * 5.0), gSoak), lodP, gPuddle) + uReflLod;
  vec2 st = vec2(0.0, r * 0.11 + (1.0 - gPuddle) * 0.05);
  vec2 lo = vec2(0.002), hi = vec2(0.998);
  vec3 pr = textureLod(uRefl, clamp(ruv, lo, hi), lod).rgb * 0.5
      + textureLod(uRefl, clamp(ruv + st, lo, hi), lod + 0.6).rgb * 0.25
      + textureLod(uRefl, clamp(ruv - st * 0.6, lo, hi), lod + 0.6).rgb * 0.25;
  pr = min(pr, vec3(48.0));
  float pw = mix(1.0 - smoothstep(0.55, 0.9, r), 1.0, max(gPuddle, gSoak)) * uReflOn;
  radiance = mix(radiance, pr, pw);
}
`;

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
