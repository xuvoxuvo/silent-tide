/**
 * Shared Ori x Fe stylized shader material bus:
 *  - Real planar reflection texture & matrix (`tRefl`, `uReflMatrix`, `uReflOn`) for mirror brook
 *  - 12 active physical water ripple waves (`uRipples[12]`) + continuous wading wake (`uInWater`)
 *  - 10 glowing bioluminescent moss footprints (`uFootprints[10]`)
 *  - Real 4-tap moonlight shadow map sampling (`tShadow`, `uShadowMatrix`)
 *  - Elastic player foliage bending & touch glow (`uPlayerPos`, `uPlayerVel`)
 *
 * 《Ori × Fe》共享着色器材质总线（含真实平面镜面反射、12 组物理水波、10 组发光足迹与弹性拨草）。
 */

import * as THREE from 'three';
import beamFrag from '../shaders/fe-beam.frag.glsl?raw';
import beamVert from '../shaders/fe-beam.vert.glsl?raw';
import glowFrag from '../shaders/fe-glow.frag.glsl?raw';
import glowVert from '../shaders/fe-glow.vert.glsl?raw';
import origamiFrag from '../shaders/fe-origami.frag.glsl?raw';
import origamiVert from '../shaders/fe-origami.vert.glsl?raw';
import skyFrag from '../shaders/fe-sky.frag.glsl?raw';
import skyVert from '../shaders/fe-sky.vert.glsl?raw';
import sporesFrag from '../shaders/fe-spores.frag.glsl?raw';
import sporesVert from '../shaders/fe-spores.vert.glsl?raw';
import waterFrag from '../shaders/fe-water.frag.glsl?raw';
import waterVert from '../shaders/fe-water.vert.glsl?raw';

export interface FeMaterialSystem {
  skyMat: THREE.ShaderMaterial;
  origamiMat: THREE.ShaderMaterial;
  origamiDoubleMat: THREE.ShaderMaterial;
  glowMat: THREE.ShaderMaterial;
  glowStrongMat: THREE.ShaderMaterial;
  glowAdditiveMat: THREE.ShaderMaterial;
  waterMat: THREE.ShaderMaterial;
  beamMat: THREE.ShaderMaterial;
  mistMat: THREE.ShaderMaterial;
  sporeMat: THREE.ShaderMaterial;
  makeCustomGlowMat(intensity: number, pulseSpeed?: number, additive?: boolean): THREE.ShaderMaterial;
  setGlowLight(index: number, pos: THREE.Vector3, hex: number, power?: number): void;
  setPlayerState(pos: THREE.Vector3, vel: THREE.Vector3, inWater?: number): void;
  setThreat(mix: number): void;
  setReflection(tex: THREE.Texture | null, matrix: THREE.Matrix4 | null, active: boolean): void;
  syncShadow(sun: THREE.DirectionalLight): void;
  addRipple(x: number, z: number, strength?: number): void;
  addFootprint(x: number, z: number, strength?: number): void;
  triggerPulse(origin: THREE.Vector3): void;
  update(dt: number, elapsed: number): void;
  readonly moonDir: THREE.Vector3;
}

export function createFeMaterialSystem(pixelRatio: number): FeMaterialSystem {
  const moonDir = new THREE.Vector3(0.24, 0.42, -0.87).normalize();

  const glowPos: THREE.Vector3[] = Array.from({ length: 8 }, () => new THREE.Vector3(0, -100, 0));
  const glowCol: THREE.Vector3[] = Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, 0));
  const ripples: THREE.Vector4[] = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 10, 0));
  const footprints: THREE.Vector4[] = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 10, 0));
  let rippleCursor = 0;
  let footprintCursor = 0;

  const shared = {
    uTime: { value: 0 },
    uMoonDir: { value: moonDir },
    uPlayerPos: { value: new THREE.Vector3(0, 2, 26) },
    uPlayerVel: { value: new THREE.Vector3(0, 0, 0) },
    uInWater: { value: 0 },
    uGlowPos: { value: glowPos },
    uGlowCol: { value: glowCol },
    uRipples: { value: ripples },
    uFootprints: { value: footprints },
    uPulseOrigin: { value: new THREE.Vector3(0, 1, 20) },
    uPulseRadius: { value: 0 },
    uPulseStrength: { value: 0 },
    uAttractStrength: { value: 0 },
    uSkyPulse: { value: 0 },
    uThreatMix: { value: 0 },
    tShadow: { value: null as THREE.Texture | null },
    uShadowMatrix: { value: new THREE.Matrix4() },
    uHasShadow: { value: 0 },
    tRefl: { value: null as THREE.Texture | null },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflOn: { value: 0 },
    uFogNearColor: { value: new THREE.Color(0.042, 0.034, 0.145) },
    uFogMidColor: { value: new THREE.Color(0.165, 0.078, 0.325) },
    uFogFarColor: { value: new THREE.Color(0.365, 0.145, 0.485) },
    uFogCyanColor: { value: new THREE.Color(0.135, 0.485, 0.695) },
    uMistColor: { value: new THREE.Color(0.125, 0.345, 0.565) },
  };

  const skyMat = new THREE.ShaderMaterial({
    name: 'fe-sky',
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    uniforms: {
      uTime: shared.uTime,
      uSkyPulse: shared.uSkyPulse,
      uMoonDir: shared.uMoonDir,
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    fog: false,
    toneMapped: false,
  });

  const makeOrigamiMat = (doubleSide: boolean): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      name: doubleSide ? 'fe-origami-double' : 'fe-origami',
      vertexShader: origamiVert,
      fragmentShader: origamiFrag,
      uniforms: { ...shared },
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      fog: false,
      toneMapped: false,
    });

  const makeCustomGlowMat = (intensity: number, pulseSpeed = 1.9, additive = false): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      name: `fe-glow-${intensity}`,
      vertexShader: glowVert,
      fragmentShader: glowFrag,
      uniforms: {
        uTime: shared.uTime,
        uPlayerPos: shared.uPlayerPos,
        uPlayerVel: shared.uPlayerVel,
        uIntensity: { value: intensity },
        uPulseSpeed: { value: pulseSpeed },
        uMoonDir: shared.uMoonDir,
        uPulseOrigin: shared.uPulseOrigin,
        uPulseRadius: shared.uPulseRadius,
        uPulseStrength: shared.uPulseStrength,
        uFogMidColor: shared.uFogMidColor,
        uFogFarColor: shared.uFogFarColor,
        uFogCyanColor: shared.uFogCyanColor,
      },
      side: THREE.DoubleSide,
      transparent: additive,
      depthWrite: !additive,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
      toneMapped: false,
    });

  const waterMat = new THREE.ShaderMaterial({
    name: 'fe-water',
    vertexShader: waterVert,
    fragmentShader: waterFrag,
    uniforms: { ...shared },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });

  const makeBeamMat = (opacity: number): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      name: `fe-beam-${opacity}`,
      vertexShader: beamVert,
      fragmentShader: beamFrag,
      uniforms: {
        uTime: shared.uTime,
        uOpacity: { value: opacity },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    });

  const sporeMat = new THREE.ShaderMaterial({
    name: 'fe-spores',
    vertexShader: sporesVert,
    fragmentShader: sporesFrag,
    uniforms: {
      uTime: shared.uTime,
      uPixelRatio: { value: Math.min(pixelRatio || 1, 2) },
      uPlayerPos: shared.uPlayerPos,
      uAttractStrength: shared.uAttractStrength,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });

  let pulseAge = -1;
  const PULSE_DURATION = 2.8;
  const PULSE_SPEED = 24;
  let attractAge = -1;
  const ATTRACT_DURATION = 4.2;

  return {
    skyMat,
    origamiMat: makeOrigamiMat(false),
    origamiDoubleMat: makeOrigamiMat(true),
    glowMat: makeCustomGlowMat(1.75, 1.9, false),
    glowStrongMat: makeCustomGlowMat(2.25, 2.5, false),
    glowAdditiveMat: makeCustomGlowMat(0.95, 1.4, true),
    waterMat,
    beamMat: makeBeamMat(0.15),
    mistMat: makeBeamMat(0.08),
    sporeMat,
    moonDir,
    makeCustomGlowMat,

    setGlowLight(index: number, pos: THREE.Vector3, hex: number, power = 1): void {
      if (index < 0 || index >= 8) return;
      glowPos[index].copy(pos);
      const c = new THREE.Color(hex);
      glowCol[index].set(c.r * power, c.g * power, c.b * power);
    },

    setPlayerState(pos: THREE.Vector3, vel: THREE.Vector3, inWater = 0): void {
      shared.uPlayerPos.value.copy(pos);
      shared.uPlayerVel.value.copy(vel);
      shared.uInWater.value = inWater;
    },

    setThreat(mix: number): void {
      shared.uThreatMix.value = Math.max(0, Math.min(1, mix));
    },

    setReflection(tex: THREE.Texture | null, matrix: THREE.Matrix4 | null, active: boolean): void {
      shared.tRefl.value = tex;
      if (matrix) shared.uReflMatrix.value.copy(matrix);
      shared.uReflOn.value = active && tex ? 1 : 0;
    },

    syncShadow(sun: THREE.DirectionalLight): void {
      const tex = sun.shadow?.map ? sun.shadow.map.texture : null;
      shared.tShadow.value = tex;
      shared.uHasShadow.value = tex ? 1 : 0;
      if (tex) shared.uShadowMatrix.value.copy(sun.shadow.matrix);
    },

    addRipple(x: number, z: number, strength = 1): void {
      ripples[rippleCursor].set(x, z, 0, Math.max(0.25, Math.min(1.6, strength)));
      rippleCursor = (rippleCursor + 1) % ripples.length;
    },

    addFootprint(x: number, z: number, strength = 1): void {
      footprints[footprintCursor].set(x, z, 0, Math.max(0.2, Math.min(1.5, strength)));
      footprintCursor = (footprintCursor + 1) % footprints.length;
    },

    triggerPulse(origin: THREE.Vector3): void {
      shared.uPulseOrigin.value.copy(origin);
      shared.uPulseRadius.value = 0.5;
      shared.uPulseStrength.value = 1.0;
      shared.uSkyPulse.value = 1.0;
      pulseAge = 0;
      attractAge = 0;
    },

    update(dt: number, elapsed: number): void {
      shared.uTime.value = elapsed;

      for (const rp of ripples) {
        if (rp.w > 0.001) {
          rp.z += dt;
          rp.w = Math.max(0, rp.w - dt * 0.34);
        }
      }
      for (const fp of footprints) {
        if (fp.w > 0.001) {
          fp.z += dt;
          fp.w = Math.max(0, fp.w - dt * 0.24);
        }
      }

      if (pulseAge >= 0) {
        pulseAge += dt;
        if (pulseAge >= PULSE_DURATION) {
          pulseAge = -1;
          shared.uPulseStrength.value = 0;
          shared.uSkyPulse.value = 0;
        } else {
          const u = pulseAge / PULSE_DURATION;
          shared.uPulseRadius.value = 0.5 + pulseAge * PULSE_SPEED;
          shared.uPulseStrength.value = (1 - u) * (1 - u);
          shared.uSkyPulse.value = Math.pow(1 - u, 1.5);
        }
      }

      if (attractAge >= 0) {
        attractAge += dt;
        if (attractAge >= ATTRACT_DURATION) {
          attractAge = -1;
          shared.uAttractStrength.value = 0;
        } else {
          const u = attractAge / ATTRACT_DURATION;
          shared.uAttractStrength.value = Math.sin(u * Math.PI);
        }
      }
    },
  };
}
