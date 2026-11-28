/**
 * 8-wave Gerstner ocean shader, quay seawall skirt, and sea-level height sampler.
 * Gerstner 海浪着色器、码头海堤立面与实时海面高度查询。
 */

import * as THREE from 'three';
import { SKY, SUN, WORLD } from '../core/config.js';
import type { GameContext } from '../core/types.js';
import type { GroundTextures } from './asphalt.js';

type WaveEntry = [number, number, number, number, number?, number?];

const PRIMARY_WAVES: WaveEntry[] = [
  [-0.92, 0.39, 9.5, 0.06],
  [-0.75, -0.66, 5.7, 0.04],
  [-0.99, 0.12, 3.3, 0.026],
  [-0.5, 0.87, 2, 0.016],
];

const SECONDARY_WAVES: WaveEntry[] = [
  [-0.8, 0.6, 1.31, 0.02],
  [-0.95, -0.31, 0.83, 0.014],
  [-0.35, -0.94, 0.57, 0.01],
  [-0.6, 0.8, 0.39, 0.007],
  [-1, 0.05, 0.27, 0.005],
  [0.3, 0.95, 0.47, 0.006],
  [-0.86, -0.51, 0.21, 0.0035],
];

for (const w of PRIMARY_WAVES.concat(SECONDARY_WAVES)) {
  const len = Math.hypot(w[0], w[1]);
  w[0] /= len;
  w[1] /= len;
  w[4] = (2 * Math.PI) / w[2];
  w[5] = Math.sqrt(9.81 * w[4]);
}

const fglsl = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : n.toFixed(5));

export function sampleSeaHeight(x: number, z: number, time: number): number {
  const ampScale = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 30, z), 50, 220);
  let y = 0;
  for (const w of PRIMARY_WAVES) {
    y += w[3] * Math.sin(w[4]! * (w[0] * x + w[1] * z) - w[5]! * time);
  }
  return WORLD.seaY + y * ampScale;
}

const SEA_DISP_GLSL = PRIMARY_WAVES.map(
  (w) =>
    `  { float ph = ${fglsl(w[4]!)} * dot(vec2(${fglsl(w[0])}, ${fglsl(w[1])}), swp.xz) - ${fglsl(w[5]!)} * uTime; sdisp.y += ${fglsl(w[3])} * sin(ph); sdisp.xz += vec2(${fglsl(w[0])}, ${fglsl(w[1])}) * (${fglsl(w[3] * 0.6)} * cos(ph)); }`
).join('\n');

const SEA_SLOPE_A_GLSL = PRIMARY_WAVES.map(
  (w) =>
    `  slopeA += vec2(${fglsl(w[0])}, ${fglsl(w[1])}) * (${fglsl(w[3] * w[4]!)} * cos(${fglsl(w[4]!)} * dot(vec2(${fglsl(w[0])}, ${fglsl(w[1])}), sxz) - ${fglsl(w[5]!)} * uTime));`
).join('\n');

const SEA_SLOPE_B_GLSL = SECONDARY_WAVES.map(
  (w) =>
    `  slopeB += vec2(${fglsl(w[0])}, ${fglsl(w[1])}) * (${fglsl(w[3] * w[4]!)} * cos(${fglsl(w[4]!)} * dot(vec2(${fglsl(w[0])}, ${fglsl(w[1])}), sxz) - ${fglsl(w[5]!)} * uTime));`
).join('\n');

const SEA_PARS = `
uniform float uTime; uniform sampler2D uDetail, uDetailN; uniform vec3 uHazeA, uHazeB, uSunDirW;
varying vec3 vGWorld; varying float vSAmp;
float gRough; vec2 gNxz; float gOcc; float gSDist; float gSpark;
`;

const SEA_MAP_FRAG = `
{
  vec2 sxz = vGWorld.xz;
  float sd = length(cameraPosition - vGWorld); gSDist = sd;
  vec2 slopeA = vec2(0.0), slopeB = vec2(0.0);
${SEA_SLOPE_A_GLSL}
${SEA_SLOPE_B_GLSL}
  float nearB = 1.0 - smoothstep(25.0, 110.0, sd);
  vec2 t1 = texture2D(uDetailN, sxz * 0.113 + uTime * vec2(-0.021, 0.009)).ba - 0.5;
  vec2 t2 = texture2D(uDetailN, sxz * 0.031 + uTime * vec2(-0.007, -0.004)).ba - 0.5;
  vec2 t3 = texture2D(uDetailN, sxz.yx * 0.39 + uTime * vec2(0.031, -0.027)).ba - 0.5;
  gNxz = slopeA * vSAmp + slopeB * nearB + t1 * 0.2 + t2 * 0.24 + t3 * 0.1 * nearB;
  float dq = sxz.x - 30.0;
  vec2 hq = abs(sxz - vec2(41.0, -34.5)) - vec2(4.0, 21.5);
  float dh = length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0) - 4.0;
  float de = min(dq, dh);
  vec4 fn = texture2D(uDetail, sxz * 0.41 + uTime * vec2(-0.012, 0.007));
  vec4 fn2 = texture2D(uDetail, sxz * 0.093 + uTime * vec2(0.004, 0.003));
  float band = 1.0 - smoothstep(0.0, 0.2 + fn2.g * fn2.g * 2.2, de);
  float foam = clamp(band * smoothstep(0.5, 0.68, fn.a * 0.55 + fn.r * 0.25 + fn2.g * 0.3 + band * 0.2), 0.0, 1.0) * step(-0.3, de);
  float scum = (1.0 - smoothstep(0.0, 5.0, de)) * smoothstep(0.4, 0.7, fn2.g);
  vec3 alb = vec3(0.0045, 0.013, 0.017);
  alb = mix(alb, vec3(0.03, 0.04, 0.034), scum * 0.6);
  alb = mix(alb, vec3(0.3, 0.32, 0.3), foam * 0.7);
  diffuseColor.rgb *= alb;
  vec4 fn3 = texture2D(uDetail, sxz * 0.0123 + uTime * vec2(0.0016, 0.0011));
  float gust = smoothstep(0.38, 0.62, fn2.g * 0.45 + fn3.g * 0.75 - 0.1);
  float swell = sin(dot(sxz, vec2(-0.118, 0.05)) - uTime * 0.55 + fn3.a * 5.0) * 0.5 + 0.5;
  gNxz = gNxz * mix(0.4, 1.35, gust) + vec2(-0.92, 0.39) * (swell - 0.5) * 0.07;
  gSpark = mix(0.55, 1.0, swell) * mix(1.0, 0.6, gust);
  diffuseColor.rgb *= mix(1.0, 0.6, gust);
  gRough = mix(mix(0.1, 0.32, smoothstep(12.0, 380.0, sd)) * mix(0.62, 1.5, gust), 0.65, max(foam, scum * 0.3));
  gNxz *= 1.0 - foam * 0.6;
  gOcc = mix(0.3, 1.0, smoothstep(0.0, 8.0, de)) * mix(0.8, 1.05, swell);
}
`;

const SEA_HAZE_FRAG = `
{
  vec3 sdir = normalize(vGWorld - cameraPosition);
  float toSun = pow(max(dot(normalize(sdir.xz + vec2(1e-5)), normalize(uSunDirW.xz)), 0.0), 3.0);
  vec3 hz = mix(uHazeA, uHazeB, toSun);
  outgoingLight = mix(outgoingLight, hz, smoothstep(220.0, 860.0, gSDist) * 0.8);
}
`;

function buildAxisSamples(start: number, end: number, step: number, growth: number, maxStep: number): number[] {
  const out = [start];
  let cur = start;
  let curStep = step;
  while (cur < end - 0.001) {
    cur = Math.min(end, cur + curStep);
    out.push(cur);
    curStep = Math.min(maxStep, curStep * growth);
  }
  return out;
}

export function createOceanMesh(_ctx: GameContext, tex: GroundTextures) {
  const seaY = WORLD.seaY;
  const xs = buildAxisSamples(27.5, 880, 0.75, 1.075, 120);
  const posZ = buildAxisSamples(48, 880, 0.9, 1.085, 120);
  const zs = posZ
    .map((v) => -v)
    .reverse()
    .concat(buildAxisSamples(-48 + 0.9, 48 - 0.9, 0.9, 1, 0.9), posZ.slice(0));

  const nx = xs.length;
  const nz = zs.length;
  const EXTRA_VERTS = 12;
  const positions = new Float32Array((nx * nz + EXTRA_VERTS) * 3);
  const indices: number[] = [];
  let ptr = 0;

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      positions[ptr++] = xs[ix];
      positions[ptr++] = seaY;
      positions[ptr++] = zs[iz];
    }
  }
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const addOuterQuad = (x0: number, z0: number, x1: number, z1: number): void => {
    const base = ptr / 3;
    for (const [qx, qz] of [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ]) {
      positions[ptr++] = qx;
      positions[ptr++] = seaY;
      positions[ptr++] = qz;
    }
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  };
  addOuterQuad(-880, -880, 27.5, -158);
  addOuterQuad(-880, 158, 27.5, 880);
  addOuterQuad(-880, -158, -158, 158);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, seaY, 0), 1300);

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uDetail: { value: tex.detail },
    uDetailN: { value: tex.detailN },
    uHazeA: { value: SKY.horizonAway.clone().multiplyScalar(0.85) },
    uHazeB: { value: SKY.horizon.clone().multiplyScalar(0.8) },
    uSunDirW: { value: SUN.dir.clone() },
  };

  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0 });
  material.name = 'sea';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `uniform float uTime; varying vec3 vGWorld; varying float vSAmp;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vec3 swp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vSAmp = 1.0 - smoothstep(50.0, 220.0, distance(swp.xz, vec2(30.0, 0.0)));
  vec3 sdisp = vec3(0.0);
${SEA_DISP_GLSL}
  transformed += sdisp * vSAmp;
  vGWorld = swp;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n` + SEA_PARS)
      .replace('#include <map_fragment>', SEA_MAP_FRAG)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n  normal = normalize(mat3(viewMatrix) * normalize(vec3(-gNxz.x, 1.0, -gNxz.y)));`
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>\n  radiance *= gOcc; iblIrradiance *= gOcc;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  {
    vec3 sv = normalize(vGWorld - cameraPosition);
    float az = max(dot(normalize(sv.xz + vec2(1e-5)), normalize(uSunDirW.xz)), 0.0);
    reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(40.0)) * gSpark * mix(0.3, 1.0, az * az * az);
  }`
      )
      .replace('#include <opaque_fragment>', SEA_HAZE_FRAG + '\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'saltline-sea-1';

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'sea';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;

  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x0b0d0e, roughness: 0.55, metalness: 0 });
  const skirt = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 4.4).rotateY(Math.PI / 2).translate(29.88, -2.18, 0),
    skirtMat
  );
  skirt.name = 'quaySkirt';
  skirt.receiveShadow = true;
  skirt.matrixAutoUpdate = false;

  return { mesh, skirt, uniforms, material };
}
