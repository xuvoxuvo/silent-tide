/**
 * Multi-pass HDR post-processing pipeline orchestrator.
 * 多通道 HDR 后处理管线调度器：Half-Res Depth -> SSAO -> Volumetric Fog -> Composite -> Motion Blur -> 6-Mip Bloom -> Eye Adapt -> Tonemap/Grade -> FXAA。
 */

import * as THREE from 'three';
import { SKY, SUN } from '../core/config.js';
import type { GameContext, PostAdaptStats, PostPipeline, PostState, PostTune } from '../core/types.js';
import {
  ANAMORPHIC_STREAK_FRAG,
  BILATERAL_BLUR_FRAG,
  BLOOM_DOWN_FRAG,
  BLOOM_UP_FRAG,
  COMPOSITE_FRAG,
  DEPTH_COPY_FRAG,
  DEPTH_HALF_FRAG,
  EYE_ADAPT_FRAG,
  FINAL_FXAA_FRAG,
  FULLSCREEN_VERT,
  LENS_DIRT_FRAG,
  MOTION_BLUR_FRAG,
  POST_MARKER,
  SSAO_FRAG,
  TONEMAP_GRADE_FRAG,
  VOLUMETRIC_FOG_FRAG,
} from './post-glsl.js';

export const DEFAULT_ENV_INTENSITY = 2;
export const INTERIOR_ENV_INTENSITY = 1;

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  ctx: GameContext,
  { noiseTex }: { noiseTex: THREE.Texture }
): PostPipeline {
  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

  const quad = new THREE.Mesh(fsGeo, null as unknown as THREE.Material);
  quad.frustumCulled = false;
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const materials: THREE.ShaderMaterial[] = [];
  const makePass = (
    tag: string,
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
    extra: Partial<THREE.ShaderMaterialParameters> = {}
  ): THREE.ShaderMaterial => {
    const mat = new THREE.ShaderMaterial({
      name: 'post-' + tag,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: `${POST_MARKER} ${tag}\n${fragmentShader}`,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
      ...extra,
    });
    materials.push(mat);
    return mat;
  };

  function runPass(mat: THREE.Material, target: THREE.WebGLRenderTarget | null): void {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quad, fsCam);
  }

  const HALF = THREE.HalfFloatType;
  const UBYTE = THREE.UnsignedByteType;
  const LIN = THREE.LinearFilter;
  const NEAR = THREE.NearestFilter;

  const makeRT = (
    type: THREE.TextureDataType = HALF,
    filter: THREE.MagnificationTextureFilter = LIN,
    extra: Record<string, any> = {}
  ): THREE.WebGLRenderTarget => {
    const rt = new THREE.WebGLRenderTarget(4, 4, {
      type,
      format: THREE.RGBAFormat,
      minFilter: filter,
      magFilter: filter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
      ...extra,
    });
    rt.texture.generateMipmaps = false;
    return rt;
  };

  const getQuality = () => ctx.quality;
  const makeSkyUniforms = (): Record<string, THREE.IUniform> => ({
    uSunDir: { value: SUN.dir.clone() },
    uZen: { value: SKY.zenith.clone() },
    uHor: { value: SKY.horizon.clone() },
    uHorAway: { value: SKY.horizonAway.clone() },
    uSunCol: { value: SUN.color.clone() },
  });

  const TUNE: PostTune = {
    volSunScale: 0.85,
    volAmbient: 0.2,
    volSigma: 0.0034,
    volMaxDist: 170,
    volFarHaze: 0.42,
    volInteriorDust: 6,
    aoRadius: 0.9,
    aoIntensity: 1.6,
    bloom: 0.065,
    bloomMix: 0.62,
    dirt: 0.1,
    streak: 0.03,
    streakThreshold: 2.2,
    flare: 0.16,
    key: 0.12,
    minExposure: 0.6,
    maxExposure: 2,
    adaptTau: 1.5,
    agxMix: 0.25,
    ca: 0.0013,
    vignette: 0.3,
    grain: 0.02,
    sharpen: 0.3,
    lookPower: 1.18,
    lookSat: 1.22,
    grade: 1,
  };
  const aoStrength = 0.95;

  let hasColorBufferFloat = false;
  try {
    hasColorBufferFloat = Boolean(renderer.extensions.has('EXT_color_buffer_float'));
  } catch {
    hasColorBufferFloat = false;
  }

  const BLOOM_MIPS = 6;
  const rt = {
    scene: makeRT(HALF, LIN),
    motion: makeRT(HALF, LIN),
    ldr: makeRT(UBYTE, LIN),
    depthHalf: hasColorBufferFloat ? makeRT(THREE.FloatType, NEAR, { format: THREE.RedFormat }) : makeRT(HALF, NEAR),
    aoA: makeRT(UBYTE, NEAR),
    aoB: makeRT(UBYTE, NEAR),
    volA: makeRT(HALF, NEAR),
    volB: makeRT(HALF, NEAR),
    down: [] as THREE.WebGLRenderTarget[],
    up: [] as THREE.WebGLRenderTarget[],
    streakA: makeRT(HALF, LIN),
    streakB: makeRT(HALF, LIN),
    adapt: [makeRT(HALF, NEAR), makeRT(HALF, NEAR)],
    dirt: makeRT(UBYTE, LIN),
    depthCopy: null as THREE.WebGLRenderTarget | null,
  };

  for (let i = 0; i < BLOOM_MIPS; i++) rt.down.push(makeRT(HALF, LIN));
  for (let i = 0; i < BLOOM_MIPS - 1; i++) rt.up.push(makeRT(HALF, LIN));
  rt.adapt[0].setSize(1, 1);
  rt.adapt[1].setSize(1, 1);
  rt.dirt.setSize(512, 288);

  let adaptIdx = 0;
  let adaptFrames = 0;
  let hasPrevMatrix = false;
  const size = { w: 4, h: 4, hw: 2, hh: 2 };

  const exposureUniforms: Record<string, THREE.IUniform> = {
    tAdapt: { value: null },
    uExposure: { value: 1 },
    uKey: { value: TUNE.key },
    uMinE: { value: TUNE.minExposure },
    uMaxE: { value: TUNE.maxExposure },
    uAuto: { value: 1 },
  };

  const depthCopyMat = makePass('depthcopy', DEPTH_COPY_FRAG, { tDepth: { value: null } }, {
    depthTest: true,
    depthWrite: true,
    depthFunc: THREE.AlwaysDepth,
    colorWrite: false,
  });

  const depthHalfMat = makePass('depthhalf', DEPTH_HALF_FRAG, {
    tDepth: { value: null },
    uNear: { value: 0.08 },
    uFar: { value: 900 },
  });

  const aoMat = makePass(
    'ao',
    SSAO_FRAG,
    {
      tDepthHalf: { value: rt.depthHalf.texture },
      uTanHalf: { value: new THREE.Vector2() },
      uTexel: { value: new THREE.Vector2() },
      uRadius: { value: TUNE.aoRadius },
      uIntensity: { value: TUNE.aoIntensity },
      uAspect: { value: 1 },
    },
    { defines: { AO_TAPS: 12 } }
  );

  const volMat = makePass(
    'vol',
    VOLUMETRIC_FOG_FRAG,
    {
      tDepthHalf: { value: rt.depthHalf.texture },
      tShadow: { value: null },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uSunRad: { value: new THREE.Vector3() },
      uAmb: { value: new THREE.Vector3() },
      uTanHalf: { value: new THREE.Vector2() },
      uHasShadow: { value: 0 },
      uMaxDist: { value: TUNE.volMaxDist },
      uSigma: { value: TUNE.volSigma },
      uFarZ: { value: 900 },
      uFarHaze: { value: TUNE.volFarHaze },
      uFlicker: { value: 0 },
      uBoxDust: { value: 0 },
      uBoxMin: { value: new THREE.Vector3(1e6, 1e6, 1e6) },
      uBoxMax: { value: new THREE.Vector3(-1e6, -1e6, -1e6) },
      ...makeSkyUniforms(),
    },
    { defines: { VOL_STEPS: 16 } }
  );

  const blurAoMat = makePass(
    'blur-ao',
    BILATERAL_BLUR_FRAG,
    { tSrc: { value: null }, tDepthHalf: { value: rt.depthHalf.texture }, uDir: { value: new THREE.Vector2() } },
    { defines: { BLUR_TOL: '0.04' } }
  );

  const blurVolMat = makePass(
    'blur-vol',
    BILATERAL_BLUR_FRAG,
    { tSrc: { value: null }, tDepthHalf: { value: rt.depthHalf.texture }, uDir: { value: new THREE.Vector2() } },
    { defines: { BLUR_TOL: '0.30' } }
  );

  const compositeMat = makePass('composite', COMPOSITE_FRAG, {
    tColor: { value: null },
    tDepth: { value: null },
    tDepthHalf: { value: rt.depthHalf.texture },
    tAO: { value: rt.aoA.texture },
    tVol: { value: rt.volA.texture },
    uHalfRes: { value: new THREE.Vector2() },
    uNear: { value: 0.08 },
    uFar: { value: 900 },
    uAoOn: { value: 1 },
    uVolOn: { value: 1 },
    uAoStrength: { value: aoStrength },
    ...exposureUniforms,
  });

  const motionMat = makePass('motion', MOTION_BLUR_FRAG, {
    tColor: { value: rt.scene.texture },
    tDepth: { value: null },
    uInvViewProj: { value: new THREE.Matrix4() },
    uPrevViewProj: { value: new THREE.Matrix4() },
    uShutter: { value: 0.5 },
    uRes: { value: new THREE.Vector2() },
  });

  const bloomDownMat = makePass('down', BLOOM_DOWN_FRAG, {
    tSrc: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uFirst: { value: 0 },
  });

  const bloomUpMat = makePass('up', BLOOM_UP_FRAG, {
    tLow: { value: null },
    tHigh: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uMix: { value: TUNE.bloomMix },
  });

  const streakMat = makePass('streak', ANAMORPHIC_STREAK_FRAG, {
    tSrc: { value: null },
    uDir: { value: new THREE.Vector2() },
    uThreshold: { value: 0 },
    ...exposureUniforms,
  });

  const adaptMat = makePass('adapt', EYE_ADAPT_FRAG, {
    tPrev: { value: null },
    tLum: { value: null },
    tDepth: { value: null },
    uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
    uSunOn: { value: 0 },
    uRate: { value: 1 },
    uVisRate: { value: 1 },
    uAspect: { value: 1 },
  });

  const dirtMat = makePass('dirt', LENS_DIRT_FRAG, {
    tNoise: { value: noiseTex },
    uAspect: { value: 16 / 9 },
  });

  const gradeMat = makePass(
    'grade',
    TONEMAP_GRADE_FRAG,
    {
      tScene: { value: null },
      tBloom: { value: rt.up[0].texture },
      tBlur: { value: rt.down[1].texture },
      tStreak: { value: rt.streakB.texture },
      tDirt: { value: rt.dirt.texture },
      ...exposureUniforms,
      uSunCol: { value: SUN.color.clone() },
      uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uBloom: { value: TUNE.bloom },
      uDirt: { value: TUNE.dirt },
      uStreak: { value: TUNE.streak },
      uFlare: { value: TUNE.flare },
      uCA: { value: TUNE.ca },
      uVignette: { value: TUNE.vignette },
      uDamage: { value: 0 },
      uLowHealth: { value: 0 },
      uAds: { value: 0 },
      uFlash: { value: 0 },
      uFade: { value: 0 },
      uSaturation: { value: 1 },
      uSunOn: { value: 0 },
      uThunder: { value: 0 },
      uAgxMix: { value: TUNE.agxMix },
    },
    { defines: { LOOK_POWER: TUNE.lookPower.toFixed(3), LOOK_SAT: TUNE.lookSat.toFixed(3) } }
  );

  const finalMat = makePass('final', FINAL_FXAA_FRAG, {
    tSrc: { value: rt.ldr.texture },
    uTexel: { value: new THREE.Vector2() },
    uTime: { value: 0 },
    uGrain: { value: TUNE.grain },
    uSharpen: { value: TUNE.sharpen },
    uFxaa: { value: 1 },
  });

  const curViewProj = new THREE.Matrix4();
  const prevViewProj = new THREE.Matrix4();
  const invViewProj = new THREE.Matrix4();
  const sunScreen = new THREE.Vector3();
  const camWorldDir = new THREE.Vector3();
  let dirtGenerated = false;

  function applyQuality(): void {
    const q = getQuality();
    const volSteps = Math.max(6, q.volSteps | 0);
    const aoTaps = q.name === 'test' || q.name === 'low' ? 8 : q.name === 'ultra' ? 16 : 12;
    if (volMat.defines.VOL_STEPS !== volSteps) {
      volMat.defines.VOL_STEPS = volSteps;
      volMat.needsUpdate = true;
    }
    if (aoMat.defines.AO_TAPS !== aoTaps) {
      aoMat.defines.AO_TAPS = aoTaps;
      aoMat.needsUpdate = true;
    }
  }

  function resize(width: number, height: number): void {
    const w = Math.max(8, width | 0);
    const h = Math.max(8, height | 0);
    size.w = w;
    size.h = h;
    size.hw = Math.max(4, Math.ceil(w / 2));
    size.hh = Math.max(4, Math.ceil(h / 2));

    rt.scene.setSize(w, h);
    rt.motion.setSize(w, h);
    rt.ldr.setSize(w, h);

    if (rt.depthCopy) {
      rt.depthCopy.setSize(w, h);
      const img = rt.depthCopy.depthTexture!.image as { width: number; height: number };
      if (img.width !== w || img.height !== h) {
        img.width = w;
        img.height = h;
        rt.depthCopy.depthTexture!.needsUpdate = true;
      }
    }

    for (const target of [rt.depthHalf, rt.aoA, rt.aoB, rt.volA, rt.volB]) {
      target.setSize(size.hw, size.hh);
    }

    let mw = size.hw;
    let mh = size.hh;
    for (let i = 0; i < BLOOM_MIPS; i++) {
      rt.down[i].setSize(mw, mh);
      if (i < BLOOM_MIPS - 1) rt.up[i].setSize(mw, mh);
      mw = Math.max(2, mw >> 1);
      mh = Math.max(2, mh >> 1);
    }

    rt.streakA.setSize(rt.down[2].width, rt.down[2].height);
    rt.streakB.setSize(rt.down[2].width, rt.down[2].height);
    hasPrevMatrix = false;
    applyQuality();
  }

  function ensureDepthCopy(): THREE.DepthTexture | null {
    if (!rt.depthCopy) {
      const depthTex = new THREE.DepthTexture(size.w, size.h);
      depthTex.type = THREE.UnsignedIntType;
      depthTex.minFilter = depthTex.magFilter = NEAR;
      rt.depthCopy = new THREE.WebGLRenderTarget(size.w, size.h, {
        type: UBYTE,
        format: THREE.RGBAFormat,
        minFilter: NEAR,
        magFilter: NEAR,
        depthBuffer: true,
        stencilBuffer: false,
        depthTexture: depthTex,
        generateMipmaps: false,
      });
      renderer.setRenderTarget(rt.depthCopy);
      renderer.setClearColor(0, 1);
      renderer.clear(true, true, false);
      renderer.setRenderTarget(null);
    }
    return rt.depthCopy.depthTexture;
  }

  function copyDepth(depthTex: THREE.DepthTexture): void {
    if (rt.depthCopy) {
      depthCopyMat.uniforms.tDepth.value = depthTex;
      runPass(depthCopyMat, rt.depthCopy);
    }
  }

  const sat01 = (v: number): number => (v > 0 ? (v < 1 ? v : 1) : 0);

  function run({
    hdr,
    camera,
    sun,
    dt,
    post,
    exposure,
    time,
    fast,
    thunder,
  }: {
    hdr: THREE.WebGLRenderTarget;
    camera: THREE.PerspectiveCamera;
    sun: THREE.DirectionalLight;
    dt: number;
    post: PostState;
    exposure: number;
    time: number;
    fast: boolean;
    thunder: number;
  }): void {
    const q = getQuality();
    const proj = camera.projectionMatrix.elements;
    const tanHalfX = 1 / proj[0];
    const tanHalfY = 1 / proj[5];
    const aspect = tanHalfX / tanHalfY;
    const hdrDepth = hdr.depthTexture!;

    exposureUniforms.tAdapt.value = rt.adapt[adaptIdx].texture;
    exposureUniforms.uExposure.value = exposure;
    exposureUniforms.uAuto.value = api.autoExposure ? 1 : 0;
    exposureUniforms.uKey.value = TUNE.key;
    exposureUniforms.uMinE.value = TUNE.minExposure;
    exposureUniforms.uMaxE.value = TUNE.maxExposure;

    if (!dirtGenerated) {
      dirtMat.uniforms.uAspect.value = 16 / 9;
      runPass(dirtMat, rt.dirt);
      dirtGenerated = true;
    }

    // Pass 1: Linearize half-res depth
    depthHalfMat.uniforms.tDepth.value = hdrDepth;
    depthHalfMat.uniforms.uNear.value = camera.near;
    depthHalfMat.uniforms.uFar.value = camera.far;
    runPass(depthHalfMat, rt.depthHalf);

    const tx = 1 / size.hw;
    const ty = 1 / size.hh;
    const aoOn = Boolean(q.ao);

    // Pass 2: Half-res SSAO + separable bilateral filter
    if (aoOn) {
      aoMat.uniforms.uTanHalf.value.set(tanHalfX, tanHalfY);
      aoMat.uniforms.uTexel.value.set(tx, ty);
      aoMat.uniforms.uAspect.value = aspect;
      runPass(aoMat, rt.aoA);

      blurAoMat.uniforms.tSrc.value = rt.aoA.texture;
      blurAoMat.uniforms.uDir.value.set(tx, 0);
      runPass(blurAoMat, rt.aoB);
      blurAoMat.uniforms.tSrc.value = rt.aoB.texture;
      blurAoMat.uniforms.uDir.value.set(0, ty);
      runPass(blurAoMat, rt.aoA);
    }

    // Pass 3: Half-res Volumetric Fog + bilateral blur
    const volOn = (q.volSteps | 0) > 0;
    if (volOn) {
      const u = volMat.uniforms;
      const box = ctx.level?.interiorBoxes?.[0];
      if (box) {
        u.uBoxMin.value.copy(box.min);
        u.uBoxMax.value.copy(box.max);
        u.uBoxDust.value = TUNE.volInteriorDust;
      } else {
        u.uBoxDust.value = 0;
      }
      const shadowTex = sun.shadow?.map ? sun.shadow.map.texture : null;
      u.tShadow.value = shadowTex;
      u.uHasShadow.value = shadowTex ? 1 : 0;
      if (shadowTex) u.uShadowMatrix.value.copy(sun.shadow.matrix);
      u.uCamWorld.value.copy(camera.matrixWorld);
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      u.uTanHalf.value.set(tanHalfX, tanHalfY);
      u.uFarZ.value = camera.far;

      const sunScale = sun.intensity * TUNE.volSunScale;
      u.uSunRad.value.set(sun.color.r * sunScale, sun.color.g * sunScale, sun.color.b * sunScale);
      const ambScale = TUNE.volAmbient * (1 + thunder * 1.5);
      u.uAmb.value.set(SKY.fog.r * ambScale, SKY.fog.g * ambScale, SKY.fog.b * ambScale);

      runPass(volMat, rt.volA);
      blurVolMat.uniforms.tSrc.value = rt.volA.texture;
      blurVolMat.uniforms.uDir.value.set(tx, 0);
      runPass(blurVolMat, rt.volB);
      blurVolMat.uniforms.tSrc.value = rt.volB.texture;
      blurVolMat.uniforms.uDir.value.set(0, ty);
      runPass(blurVolMat, rt.volA);
    }

    // Pass 4: Composite AO + Volumetric Fog back into HDR
    {
      const u = compositeMat.uniforms;
      u.tColor.value = hdr.texture;
      u.tDepth.value = hdrDepth;
      u.uHalfRes.value.set(size.hw, size.hh);
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uAoOn.value = aoOn ? 1 : 0;
      u.uVolOn.value = volOn ? 1 : 0;
      runPass(compositeMat, rt.scene);
    }

    // Pass 5: Camera reprojection Motion Blur
    let colorTex = rt.scene.texture;
    curViewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (q.motionBlur && hasPrevMatrix && dt > 0) {
      const u = motionMat.uniforms;
      u.tDepth.value = hdrDepth;
      u.uInvViewProj.value.copy(invViewProj.copy(curViewProj).invert());
      u.uPrevViewProj.value.copy(prevViewProj);
      u.uShutter.value = Math.min(0.5, 1 / 190 / Math.max(dt, 0.001));
      u.uRes.value.set(size.w, size.h);
      runPass(motionMat, rt.motion);
      colorTex = rt.motion.texture;
    }
    prevViewProj.copy(curViewProj);
    hasPrevMatrix = true;

    // Pass 6: 6-mip Karis Bloom + Horizontal Anamorphic Streak
    if (q.bloom) {
      let srcTex = colorTex;
      let sw = size.w;
      let sh = size.h;
      for (let i = 0; i < BLOOM_MIPS; i++) {
        bloomDownMat.uniforms.tSrc.value = srcTex;
        bloomDownMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
        bloomDownMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
        runPass(bloomDownMat, rt.down[i]);
        srcTex = rt.down[i].texture;
        sw = rt.down[i].width;
        sh = rt.down[i].height;
      }
      let lowRT = rt.down[BLOOM_MIPS - 1];
      for (let i = BLOOM_MIPS - 2; i >= 0; i--) {
        bloomUpMat.uniforms.tLow.value = lowRT.texture;
        bloomUpMat.uniforms.tHigh.value = rt.down[i].texture;
        bloomUpMat.uniforms.uTexel.value.set(1 / lowRT.width, 1 / lowRT.height);
        runPass(bloomUpMat, rt.up[i]);
        lowRT = rt.up[i];
      }
      const stTexel = 1 / rt.streakA.width;
      streakMat.uniforms.tSrc.value = rt.down[2].texture;
      streakMat.uniforms.uDir.value.set(stTexel * 1.5, 0);
      streakMat.uniforms.uThreshold.value = TUNE.streakThreshold;
      runPass(streakMat, rt.streakA);

      streakMat.uniforms.tSrc.value = rt.streakA.texture;
      streakMat.uniforms.uDir.value.set(stTexel * 5, 0);
      streakMat.uniforms.uThreshold.value = 0;
      runPass(streakMat, rt.streakB);
    }

    // Sun screen projection for flare & occlusion metering
    sunScreen.copy(SUN.dir).multiplyScalar(500).add(camWorldDir.setFromMatrixPosition(camera.matrixWorld)).project(camera);
    camera.getWorldDirection(camWorldDir);
    const inFront = camWorldDir.dot(SUN.dir) > 0.05;
    const edgeDist = Math.max(Math.abs(sunScreen.x), Math.abs(sunScreen.y));
    const sunOn = inFront ? 1 - Math.min(1, Math.max(0, (edgeDist - 1) / 0.3)) : 0;
    const sunUvX = sunScreen.x * 0.5 + 0.5;
    const sunUvY = sunScreen.y * 0.5 + 0.5;

    // Pass 7: 1x1 Temporal Eye Adaptation
    {
      const u = adaptMat.uniforms;
      const prevAdapt = rt.adapt[adaptIdx];
      const nextAdapt = rt.adapt[1 - adaptIdx];
      u.tPrev.value = prevAdapt.texture;
      u.tLum.value = q.bloom ? rt.down[BLOOM_MIPS - 1].texture : colorTex;
      u.tDepth.value = hdrDepth;
      u.uSunUv.value.set(sunUvX, sunUvY);
      u.uSunOn.value = sunOn;
      u.uAspect.value = aspect;
      const snap = adaptFrames < 2 || fast;
      u.uRate.value = snap ? (adaptFrames < 2 ? 1 : 0.6) : 1 - Math.exp(-dt / TUNE.adaptTau);
      u.uVisRate.value = snap ? 1 : 1 - Math.exp(-dt / 0.12);
      runPass(adaptMat, nextAdapt);
      adaptIdx = 1 - adaptIdx;
      adaptFrames++;
    }

    // Pass 8: Tonemap (ACES + AgX) + Color Grade + Vignette + CA + Lens Flare -> LDR
    {
      const u = gradeMat.uniforms;
      u.tScene.value = colorTex;
      exposureUniforms.tAdapt.value = rt.adapt[adaptIdx].texture;
      u.uSunUv.value.set(sunUvX, sunUvY);
      u.uSunOn.value = sunOn;
      u.uAspect.value = aspect;
      u.uTime.value = time;
      u.uBloom.value = q.bloom ? TUNE.bloom : 0;
      u.uDirt.value = q.bloom ? TUNE.dirt : 0;
      u.uStreak.value = q.bloom ? TUNE.streak : 0;
      u.uFlare.value = TUNE.flare;
      u.uAgxMix.value = TUNE.agxMix;
      u.uCA.value = TUNE.ca;
      u.uVignette.value = TUNE.vignette;
      u.uDamage.value = sat01(post.damage);
      u.uLowHealth.value = sat01(post.lowHealth);
      u.uAds.value = sat01(post.ads);
      u.uFlash.value = sat01(post.flash);
      u.uFade.value = sat01(post.fade);
      u.uSaturation.value = Number.isFinite(post.saturation) ? post.saturation : 1;
      runPass(gradeMat, rt.ldr);
    }

    // Pass 9: FXAA + Unsharp Mask + Film Grain + Dither -> Screen
    {
      const u = finalMat.uniforms;
      u.uTexel.value.set(1 / size.w, 1 / size.h);
      u.uTime.value = time;
      u.uGrain.value = TUNE.grain;
      u.uSharpen.value = TUNE.sharpen;
      runPass(finalMat, null);
    }
  }

  function dispose(): void {
    for (const mat of materials) mat.dispose();
    const targets: THREE.WebGLRenderTarget[] = [
      rt.scene,
      rt.motion,
      rt.ldr,
      rt.depthHalf,
      rt.aoA,
      rt.aoB,
      rt.volA,
      rt.volB,
      rt.streakA,
      rt.streakB,
      rt.dirt,
      ...rt.down,
      ...rt.up,
      ...rt.adapt,
    ];
    if (rt.depthCopy) targets.push(rt.depthCopy);
    for (const t of targets) t.dispose();
  }

  const pixelBuf = new Uint16Array(4);
  function readAdapt(): PostAdaptStats | null {
    try {
      renderer.readRenderTargetPixels(rt.adapt[adaptIdx], 0, 0, 1, 1, pixelBuf);
      const lum = THREE.DataUtils.fromHalfFloat(pixelBuf[0]);
      const auto = Math.min(TUNE.maxExposure, Math.max(TUNE.minExposure, Math.pow(TUNE.key / Math.max(lum, 1e-4), 0.85)));
      return {
        lum: +lum.toFixed(4),
        auto: +auto.toFixed(3),
        sunVis: +THREE.DataUtils.fromHalfFloat(pixelBuf[1]).toFixed(2),
      };
    } catch {
      return null;
    }
  }

  const api: PostPipeline = {
    readAdapt,
    run,
    resize,
    copyDepth,
    ensureDepthCopy,
    applyQuality,
    dispose,
    materials,
    rt,
    size,
    TUNE,
    autoExposure: true,
    pass: runPass,
    quad,
    fsCam,
  };

  return api;
}

export {
  POST_MARKER as Bg,
  DEFAULT_ENV_INTENSITY as Jy,
  INTERIOR_ENV_INTENSITY as Ky,
  createPostPipeline as jy,
};
