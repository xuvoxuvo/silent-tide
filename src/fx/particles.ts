/**
 * Instanced billboard/streak particle batches, CPU simulation pools, tracers, debris chunks, shell casings, and dynamic decals.
 * 实例化粒子合批渲染器、CPU 模拟池（粒子、曳光弹、3D 碎屑、弹壳、动态弹孔贴花）。
 */

import * as THREE from 'three';
import type { GameContext } from '../core/types.js';
import { createDecalAtlas, DECAL_TILE_MAP } from './textures.js';
import type { DecalAtlas } from './textures.js';

export const PARTICLE_VERTEX_SHADER = `
attribute vec4 aPos;    // xyz centre, w size (m)
attribute vec4 aAxis;   // mode 1: stretch axis (length = streak length); mode 2: plane normal; w = roll (rad)
attribute vec4 aCol;    // rgb (HDR), a
attribute vec4 aMisc;   // x atlas frame, y mode (0 billboard, 1 velocity-stretched, 2 surface-aligned), z age 0..1, w sun visibility
uniform vec2 uAtlas;
uniform float uPx;      // world size of one pixel at distance 1
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vOff;
varying vec3 vToCam;
varying vec3 vInfo;     // view z, age, shade
varying float vSoftD;
varying vec3 vT;
varying vec3 vB;
void main() {
  vec2 c = position.xy;
  vec3 center = aPos.xyz; float size = aPos.w; float mode = aMisc.y;
  vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 toCam = cameraPosition - center; float dist = length(toCam); toCam /= max(dist, 1e-4);
  float sn = sin(aAxis.w), cs = cos(aAxis.w);
  vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
  vec3 off; float comp = 1.0;
  if (mode < 0.5) {
    off = (camR * rc.x + camU * rc.y) * size;
    vT = camR * cs + camU * sn; vB = camU * cs - camR * sn;
  } else if (mode < 1.5) {
    float len = length(aAxis.xyz); vec3 d = aAxis.xyz / max(len, 1e-5);
    vec3 side = cross(d, toCam); float sl = length(side); side = sl > 1e-3 ? side / sl : camR;
    float w = max(size, dist * uPx * 1.4); comp = size / w;
    if (aMisc.w > 1.5) w = min(w, dist * uPx * aMisc.w);
    off = d * (c.x * max(len, w)) + side * (c.y * w);
    vT = d; vB = side;
  } else {
    vec3 n = normalize(aAxis.xyz);
    vec3 t = normalize(abs(n.y) > 0.9 ? cross(n, vec3(1.0, 0.0, 0.0)) : cross(vec3(0.0, 1.0, 0.0), n));
    vec3 b = cross(n, t);
    off = (t * rc.x + b * rc.y) * size;
    vT = t * cs + b * sn; vB = b * cs - t * sn;
  }
  vec4 mv = viewMatrix * vec4(center + off, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = floor(aMisc.x + 0.5);
  float col = mod(f, uAtlas.x), row = floor(f / uAtlas.x);
  vUv = (vec2(col, row) + c + 0.5) / uAtlas;
  vCol = vec4(aCol.rgb * comp, aCol.a);
  vOff = off / max(size, 1e-4);
  vToCam = toCam;
  vInfo = vec3(mv.z, aMisc.z, aMisc.w);
  vSoftD = clamp(size * 0.4, 0.04, 0.7);
}`;

const SOFT_DEPTH_GLSL = `
uniform sampler2D uTex;
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform vec2 uNearFar;
uniform float uSoft;
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vOff;
varying vec3 vToCam;
varying vec3 vInfo;
varying float vSoftD;
varying vec3 vT;
varying vec3 vB;
float softFade() {
  float s = 1.0;
  if (uSoft > 0.5) {
    float d = texture2D(uDepth, gl_FragCoord.xy / uRes).x;
    float zs = (uNearFar.x * uNearFar.y) / ((uNearFar.y - uNearFar.x) * d - uNearFar.y);
    s = clamp((vInfo.x - zs) / vSoftD, 0.0, 1.0);
  }
  return s;
}`;

export const LIT_PARTICLE_FRAGMENT_SHADER =
  SOFT_DEPTH_GLSL +
  `
uniform vec3 uSun, uSunDir, uAmbLo, uAmbHi;
void main() {
  vec4 t = texture2D(uTex, vUv);
  float er = vInfo.y * 0.45;
  float a = smoothstep(er, er + (vInfo.z > 1.5 ? 0.38 : 0.6), t.a) * vCol.a;
  a *= softFade() * smoothstep(0.2, 0.9, -vInfo.x);
  if (a < 0.004) discard;
  vec3 V = normalize(vToCam);
  vec3 q = vOff * 2.0; float r2 = min(dot(q, q), 1.0);
  vec3 Ns = q + V * (sqrt(1.0 - r2) * 0.9 + 0.05);
  vec2 tn = t.rg * 2.0 - 1.0;
  vec3 Nb = vT * tn.x + vB * tn.y + V * sqrt(max(1.0 - dot(tn, tn), 0.0));
  vec3 N = normalize(Ns * 0.55 + Nb);
  float wrap = clamp((dot(N, uSunDir) + 0.45) / 1.45, 0.0, 1.0);
  float back = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 5.0);
  float thin = 1.0 - t.b * smoothstep(0.0, 0.5, a);
  float hot = step(1.5, vInfo.z), shade = vInfo.z - 2.0 * hot;
  vec3 sun = uSun * (wrap * wrap * 0.85 + back * (0.15 + 1.3 * thin)) * shade;
  vec3 amb = mix(uAmbLo, uAmbHi, N.y * 0.5 + 0.5) * (1.0 - 0.35 * t.b);
  vec3 col = vCol.rgb * (amb + sun);
  if (hot > 0.5) {
    float lump = clamp(dot(tn, vec2(0.6, 0.8)) * 0.6 + 0.5, 0.0, 1.0);
    float core = t.b * t.b * smoothstep(0.15, 0.9, t.a);
    vec3 fire = vCol.rgb * (0.10 + 1.7 * core) * (0.45 + 1.1 * lump);
    col = vec3(0.045, 0.042, 0.04) * (amb + sun) + fire;
  }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
}`;

export const ADDITIVE_PARTICLE_FRAGMENT_SHADER =
  SOFT_DEPTH_GLSL +
  `
void main() {
  float t = texture2D(uTex, vUv).r;
  float k = t * vCol.a * softFade();
  if (k < 0.002) discard;
  gl_FragColor = vec4(vCol.rgb * k, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const drawingSizeTmp = new THREE.Vector2();

export interface ParticleBatchOptions {
  lit: boolean;
  tex: THREE.DataTexture;
  cols: number;
  rows: number;
  renderOrder: number;
  sun?: THREE.Vector3;
  sunDir?: THREE.Vector3;
  ambLo?: THREE.Vector3;
  ambHi?: THREE.Vector3;
}

export interface ParticleBatch {
  mesh: THREE.Mesh;
  cap: number;
  n: number;
  P: Float32Array;
  A: Float32Array;
  C: Float32Array;
  M: Float32Array;
  begin: () => void;
  push: (
    x: number,
    y: number,
    z: number,
    size: number,
    ax: number,
    ay: number,
    az: number,
    roll: number,
    r: number,
    g: number,
    b: number,
    a: number,
    frame: number,
    mode: number,
    age: number,
    miscW: number,
  ) => boolean;
  end: () => void;
}

/** Create one instanced billboard/streak GPU batch backed by 4 DynamicDraw vec4 buffers. */
export function createParticleBatch(
  ctx: GameContext,
  cap: number,
  opts: ParticleBatchOptions,
): ParticleBatch {
  const { lit, tex, cols, rows, renderOrder, sun, sunDir, ambLo, ambHi } = opts;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3]);

  const makeAttr = (name: string): THREE.InstancedBufferAttribute => {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, attr);
    return attr;
  };

  const aPos = makeAttr('aPos');
  const aAxis = makeAttr('aAxis');
  const aCol = makeAttr('aCol');
  const aMisc = makeAttr('aMisc');
  geo.instanceCount = 0;

  const uniforms: Record<string, THREE.IUniform> = {
    uTex: { value: tex },
    uAtlas: { value: new THREE.Vector2(cols, rows) },
    uPx: { value: 0.001 },
    uDepth: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uNearFar: { value: new THREE.Vector2(0.08, 900) },
    uSoft: { value: 0 },
  };
  if (lit) {
    Object.assign(uniforms, {
      uSun: { value: sun },
      uSunDir: { value: sunDir },
      uAmbLo: { value: ambLo },
      uAmbHi: { value: ambHi },
    });
  }

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PARTICLE_VERTEX_SHADER,
    fragmentShader: lit ? LIT_PARTICLE_FRAGMENT_SHADER : ADDITIVE_PARTICLE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    fog: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: lit ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  mat.name = lit ? 'fx_lit' : 'fx_add';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.name = mat.name;

  mesh.onBeforeRender = (renderer, _scene, camera) => {
    const rt = renderer.getRenderTarget();
    let rtHeight: number;
    if (rt) {
      rtHeight = rt.height;
    } else {
      renderer.getDrawingBufferSize(drawingSizeTmp);
      rtHeight = drawingSizeTmp.y;
    }
    const proj = camera.projectionMatrix.elements;
    uniforms.uPx.value = 2 / (Math.max(proj[5], 0.001) * Math.max(rtHeight, 1));

    const r = ctx.render;
    const depth = r?.depthTexture as THREE.Texture & { image?: { width?: number; height?: number } } | undefined;
    if (depth && depth.image && camera === ctx.camera && r?.depthTextureIsLive !== true && ctx.params?.fxsoft !== '0') {
      uniforms.uDepth.value = depth;
      uniforms.uSoft.value = 1;
      if (r.resolution && r.resolution.x > 0) {
        uniforms.uRes.value.set(r.resolution.x, r.resolution.y);
      } else {
        uniforms.uRes.value.set(depth.image.width || 1, depth.image.height || 1);
      }
      const persp = camera as THREE.PerspectiveCamera;
      uniforms.uNearFar.value.set(persp.near, persp.far);
    } else {
      uniforms.uDepth.value = null;
      uniforms.uSoft.value = 0;
    }
  };

  const P = aPos.array as Float32Array;
  const A = aAxis.array as Float32Array;
  const C = aCol.array as Float32Array;
  const M = aMisc.array as Float32Array;
  const attrs = [aPos, aAxis, aCol, aMisc];

  const batch: ParticleBatch = {
    mesh,
    cap,
    n: 0,
    P,
    A,
    C,
    M,
    begin() {
      batch.n = 0;
    },
    push(x, y, z, size, ax, ay, az, roll, r, g, b, a, frame, mode, age, miscW) {
      const idx = batch.n;
      if (idx >= cap) return false;
      const off = idx * 4;
      P[off] = x;
      P[off + 1] = y;
      P[off + 2] = z;
      P[off + 3] = size;
      A[off] = ax;
      A[off + 1] = ay;
      A[off + 2] = az;
      A[off + 3] = roll;
      C[off] = r;
      C[off + 1] = g;
      C[off + 2] = b;
      C[off + 3] = a;
      M[off] = frame;
      M[off + 1] = mode;
      M[off + 2] = age;
      M[off + 3] = miscW;
      batch.n = idx + 1;
      return true;
    },
    end() {
      const count = batch.n;
      geo.instanceCount = count;
      mesh.visible = count > 0;
      if (!count) return;
      for (let i = 0; i < 4; i++) {
        const attr = attrs[i];
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, count * 4);
        attr.needsUpdate = true;
      }
    },
  };
  return batch;
}

export const FLAG_BOUNCE = 1;
export const FLAG_DIE_GROUND = 2;
export const FLAG_STICK_GROUND = 4;

/** Structure-of-Arrays CPU particle pool with optional back-to-front depth sort for lit smoke. */
export class ParticlePool {
  readonly cap: number;
  readonly sorted: boolean;
  n = 0;
  freeTop: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  age: Float32Array;
  life: Float32Array;
  s0: Float32Array;
  s1: Float32Array;
  sk: Float32Array;
  rot: Float32Array;
  rotv: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  a: Float32Array;
  drag: Float32Array;
  grav: Float32Array;
  wind: Float32Array;
  turb: Float32Array;
  seed: Float32Array;
  fin: Float32Array;
  fout: Float32Array;
  stretch: Float32Array;
  shade: Float32Array;
  key: Float32Array;
  gy: Float32Array;
  frame: Uint8Array;
  mode: Uint8Array;
  flags: Uint8Array;
  ramp: Uint8Array;
  order: Uint16Array;
  free: Uint16Array;

  constructor(cap: number, sorted: boolean) {
    this.cap = cap;
    this.sorted = sorted;
    this.freeTop = cap;
    const f32 = () => new Float32Array(cap);
    this.px = f32();
    this.py = f32();
    this.pz = f32();
    this.vx = f32();
    this.vy = f32();
    this.vz = f32();
    this.age = f32();
    this.life = f32();
    this.s0 = f32();
    this.s1 = f32();
    this.sk = f32();
    this.rot = f32();
    this.rotv = f32();
    this.r = f32();
    this.g = f32();
    this.b = f32();
    this.a = f32();
    this.drag = f32();
    this.grav = f32();
    this.wind = f32();
    this.turb = f32();
    this.seed = f32();
    this.fin = f32();
    this.fout = f32();
    this.stretch = f32();
    this.shade = f32();
    this.key = f32();
    this.gy = f32();
    this.frame = new Uint8Array(cap);
    this.mode = new Uint8Array(cap);
    this.flags = new Uint8Array(cap);
    this.ramp = new Uint8Array(cap);
    this.order = new Uint16Array(cap);
    this.free = new Uint16Array(cap);
    for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i;
  }

  clear(): void {
    this.n = 0;
    this.freeTop = this.cap;
    for (let i = 0; i < this.cap; i++) this.free[i] = this.cap - 1 - i;
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    s0: number,
    s1: number,
  ): number {
    if (this.freeTop === 0) return -1;
    const idx = this.free[--this.freeTop];
    this.order[this.n++] = idx;
    this.px[idx] = x;
    this.py[idx] = y;
    this.pz[idx] = z;
    this.vx[idx] = vx;
    this.vy[idx] = vy;
    this.vz[idx] = vz;
    this.age[idx] = -1;
    this.life[idx] = life;
    this.s0[idx] = s0;
    this.s1[idx] = s1;
    this.sk[idx] = 2;
    this.rot[idx] = 0;
    this.rotv[idx] = 0;
    this.r[idx] = 1;
    this.g[idx] = 1;
    this.b[idx] = 1;
    this.a[idx] = 1;
    this.drag[idx] = 0;
    this.grav[idx] = 0;
    this.wind[idx] = 0;
    this.turb[idx] = 0;
    this.seed[idx] = Math.random() * 100;
    this.fin[idx] = 0;
    this.fout[idx] = 0.5;
    this.stretch[idx] = 0.02;
    this.shade[idx] = 1;
    this.key[idx] = 0;
    this.gy[idx] = 0;
    this.frame[idx] = 0;
    this.mode[idx] = 0;
    this.flags[idx] = 0;
    this.ramp[idx] = 0;
    return idx;
  }

  update(dt: number, batch: ParticleBatch, camPos: THREE.Vector3, wind: THREE.Vector3, time: number): void {
    const { px, py, pz, vx, vy, vz, age, life, order, flags } = this;
    const cx = camPos.x;
    const cy = camPos.y;
    const cz = camPos.z;
    let alive = 0;
    const total = this.n;

    for (let i = 0; i < total; i++) {
      const idx = order[i];
      if (age[idx] < 0) {
        age[idx] = 0;
      } else {
        age[idx] += dt;
        if (age[idx] >= life[idx]) {
          this.free[this.freeTop++] = idx;
          continue;
        }
        const dragK = 1 - Math.exp(-this.drag[idx] * dt);
        const w = this.wind[idx];
        vx[idx] += (wind.x * w - vx[idx]) * dragK;
        vy[idx] += (wind.y * w - vy[idx]) * dragK;
        vz[idx] += (wind.z * w - vz[idx]) * dragK;
        vy[idx] -= this.grav[idx] * dt;

        const turb = this.turb[idx];
        if (turb > 0) {
          const sd = this.seed[idx];
          vx[idx] += Math.sin(py[idx] * 2.3 + sd + time * 1.7) * turb * dt;
          vz[idx] += Math.cos(px[idx] * 1.9 + sd * 1.3 + time * 1.3) * turb * dt;
          vy[idx] += Math.sin(pz[idx] * 2.1 + sd * 0.7 + time * 2.1) * turb * 0.4 * dt;
        }

        px[idx] += vx[idx] * dt;
        py[idx] += vy[idx] * dt;
        pz[idx] += vz[idx] * dt;
        this.rot[idx] += this.rotv[idx] * dt;

        const fl = flags[idx];
        const floorY = this.gy[idx] + 0.012;
        if (fl && py[idx] < floorY) {
          if (fl & FLAG_DIE_GROUND) {
            this.free[this.freeTop++] = idx;
            continue;
          }
          if (fl & FLAG_BOUNCE) {
            py[idx] = floorY;
            if (vy[idx] < 0) {
              vy[idx] = -vy[idx] * (0.25 + (this.seed[idx] % 1) * 0.3);
              vx[idx] *= 0.65;
              vz[idx] *= 0.65;
            }
          } else if (fl & FLAG_STICK_GROUND) {
            py[idx] = floorY;
            vx[idx] = vy[idx] = vz[idx] = 0;
          }
        }
      }

      if (this.sorted) {
        const dx = px[idx] - cx;
        const dy = py[idx] - cy;
        const dz = pz[idx] - cz;
        this.key[idx] = dx * dx + dy * dy + dz * dz;
      }
      order[alive++] = idx;
    }

    this.n = alive;
    if (this.sorted && alive > 1) {
      const key = this.key;
      for (let i = 1; i < alive; i++) {
        const cur = order[i];
        const dist = key[cur];
        let j = i - 1;
        while (j >= 0 && key[order[j]] < dist) {
          order[j + 1] = order[j];
          j--;
        }
        order[j + 1] = cur;
      }
    }

    for (let i = 0; i < alive; i++) {
      const idx = order[i];
      const u = age[idx] / life[idx];
      const invU = 1 - u;
      const scaleT = 1 - Math.pow(invU, this.sk[idx]);
      const size = this.s0[idx] + (this.s1[idx] - this.s0[idx]) * scaleT;

      let alpha = this.a[idx];
      const fin = this.fin[idx];
      const fout = this.fout[idx];
      if (fin > 0 && u < fin) alpha *= u / fin;
      if (u > fout) {
        const f = 1 - (u - fout) / (1 - fout);
        alpha *= f * f * (3 - 2 * f);
      }

      let r = this.r[idx];
      let g = this.g[idx];
      let b = this.b[idx];
      const ramp = this.ramp[idx];
      if (ramp === 1) {
        r *= Math.pow(invU, 0.5);
        g *= Math.pow(invU, 1.4);
        b *= Math.pow(invU, 3);
      } else if (ramp === 2) {
        const q = 1 - Math.pow(u, 1.6);
        const k = q * Math.sqrt(q);
        r *= k;
        g *= (0.22 + 0.78 * Math.pow(q, 1.3)) * k;
        b *= (0.04 + 0.96 * Math.pow(q, 3.5)) * k;
      } else if (ramp === 3) {
        const flicker = 0.55 + 0.45 * Math.sin(time * 17 + this.seed[idx] * 9);
        r *= flicker;
        g *= flicker * (0.6 + 0.4 * invU);
        b *= flicker * invU;
      }

      const mode = this.mode[idx];
      let ax = 0;
      let ay = 1;
      let az = 0;
      if (mode === 1) {
        const st = this.stretch[idx];
        ax = vx[idx] * st;
        ay = vy[idx] * st;
        az = vz[idx] * st;
      }

      if (
        !batch.push(
          px[idx],
          py[idx],
          pz[idx],
          size,
          ax,
          ay,
          az,
          this.rot[idx],
          r,
          g,
          b,
          alpha,
          this.frame[idx],
          mode,
          u,
          this.shade[idx],
        )
      ) {
        break;
      }
    }
  }
}

/** High-speed ballistic tracer streak pool rendered via the additive particle batch. */
export class TracerPool {
  readonly cap: number;
  n = 0;
  fx: Float32Array;
  fy: Float32Array;
  fz: Float32Array;
  dx: Float32Array;
  dy: Float32Array;
  dz: Float32Array;
  dist: Float32Array;
  speed: Float32Array;
  trav: Float32Array;
  len: Float32Array;
  width: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  frames: Uint8Array;

  constructor(cap = 48) {
    this.cap = cap;
    const f32 = () => new Float32Array(cap);
    this.fx = f32();
    this.fy = f32();
    this.fz = f32();
    this.dx = f32();
    this.dy = f32();
    this.dz = f32();
    this.dist = f32();
    this.speed = f32();
    this.trav = f32();
    this.len = f32();
    this.width = f32();
    this.r = f32();
    this.g = f32();
    this.b = f32();
    this.frames = new Uint8Array(cap);
  }

  clear(): void {
    this.n = 0;
  }

  add(from: THREE.Vector3, to: THREE.Vector3, r: number, g: number, b: number, speed: number, width: number): void {
    let idx = this.n;
    if (idx >= this.cap) idx = 0;
    else this.n++;

    const vx = to.x - from.x;
    const vy = to.y - from.y;
    const vz = to.z - from.z;
    const dist = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (dist < 0.001) {
      if (idx === this.n - 1) this.n--;
      return;
    }

    this.fx[idx] = from.x;
    this.fy[idx] = from.y;
    this.fz[idx] = from.z;
    this.dx[idx] = vx / dist;
    this.dy[idx] = vy / dist;
    this.dz[idx] = vz / dist;
    this.dist[idx] = dist;
    this.speed[idx] = speed;
    this.trav[idx] = 0;
    this.len[idx] = Math.min(Math.max(speed * 0.022, 2), 7);
    this.width[idx] = width;
    this.r[idx] = r;
    this.g[idx] = g;
    this.b[idx] = b;
    this.frames[idx] = 0;
  }

  private swapOut(dst: number, src: number): void {
    this.fx[dst] = this.fx[src];
    this.fy[dst] = this.fy[src];
    this.fz[dst] = this.fz[src];
    this.dx[dst] = this.dx[src];
    this.dy[dst] = this.dy[src];
    this.dz[dst] = this.dz[src];
    this.dist[dst] = this.dist[src];
    this.speed[dst] = this.speed[src];
    this.trav[dst] = this.trav[src];
    this.len[dst] = this.len[src];
    this.width[dst] = this.width[src];
    this.r[dst] = this.r[src];
    this.g[dst] = this.g[src];
    this.b[dst] = this.b[src];
    this.frames[dst] = this.frames[src];
  }

  update(dt: number, batch: ParticleBatch, streakFrame: number, glowFrame: number): void {
    let count = this.n;
    for (let i = 0; i < count; i++) {
      const speed = this.speed[i];
      const dist = this.dist[i];
      const len = this.len[i];
      if (this.frames[i] === 0) {
        this.trav[i] = Math.min(dist, speed * Math.max(dt, 0.008) * (0.35 + Math.random() * 0.4));
      } else {
        this.trav[i] += speed * dt;
      }

      let head = Math.min(this.trav[i], dist);
      let tail = Math.max(0, this.trav[i] - len);
      if (tail >= dist) {
        if (this.frames[i] >= 2) {
          count--;
          if (i !== count) this.swapOut(i, count);
          i--;
          continue;
        }
        tail = Math.max(0, dist - len * 0.5);
        head = dist;
      }

      this.frames[i] = Math.min(250, this.frames[i] + 1);
      const mid = (head + tail) * 0.5;
      const segLen = Math.max(head - tail, 0.05);
      const dx = this.dx[i];
      const dy = this.dy[i];
      const dz = this.dz[i];
      const w = this.width[i];
      const mx = this.fx[i] + dx * mid;
      const my = this.fy[i] + dy * mid;
      const mz = this.fz[i] + dz * mid;
      const r = this.r[i];
      const g = this.g[i];
      const b = this.b[i];

      batch.push(mx, my, mz, w, dx * segLen, dy * segLen, dz * segLen, 0, r, g, b, 1, streakFrame, 1, 0, 5);
      batch.push(
        mx,
        my,
        mz,
        w * 6,
        dx * segLen * 1.05,
        dy * segLen * 1.05,
        dz * segLen * 1.05,
        0,
        r * 0.04,
        g * 0.032,
        b * 0.028,
        1,
        streakFrame,
        1,
        0,
        28,
      );
      batch.push(
        this.fx[i] + dx * head,
        this.fy[i] + dy * head,
        this.fz[i] + dz * head,
        w * 5,
        0,
        1,
        0,
        0,
        r * 0.2,
        g * 0.16,
        b * 0.12,
        1,
        glowFrame,
        0,
        0,
        1,
      );
    }
    this.n = count;
  }
}

const mat4Tmp = new THREE.Matrix4();
const quatTmp = new THREE.Quaternion();
const vecPosTmp = new THREE.Vector3();
const vecScaleTmp = new THREE.Vector3();
const axisTmp = new THREE.Vector3();

function createDebrisGeometry(): THREE.BufferGeometry {
  let geo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2);
  const pos = geo.attributes.position;
  let seed = 1234.5;
  const rnd = (): number => {
    seed = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    seed -= Math.floor(seed);
    return seed;
  };
  const cache = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let v = cache.get(key);
    if (!v) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const shrink = Math.abs(x) > 0.49 && Math.abs(z) > 0.49 ? 0.72 + rnd() * 0.2 : 1;
      x = x * shrink + (rnd() - 0.5) * 0.14;
      z = z * shrink + (rnd() - 0.5) * 0.14;
      y = y * (0.8 + rnd() * 0.3) + (rnd() - 0.5) * 0.1;
      v = [x, y, z];
      cache.set(key, v);
    }
    pos.setXYZ(i, v[0], v[1], v[2]);
  }
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  return geo;
}

/** Instanced 3D ballistic rock/wood/metal chunk debris pool with ground bounce. */
export class DebrisPool {
  readonly G: GameContext;
  readonly cap: number;
  readonly mesh: THREE.InstancedMesh;
  next = 0;
  live = 0;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  ax: Float32Array;
  ay: Float32Array;
  az: Float32Array;
  ang: Float32Array;
  spin: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  age: Float32Array;
  life: Float32Array;
  floor: Float32Array;
  state: Uint8Array;

  constructor(ctx: GameContext, cap = 256) {
    this.G = ctx;
    this.cap = cap;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.05,
    });
    mat.name = 'fx_debris';

    const mesh = (this.mesh = new THREE.InstancedMesh(createDebrisGeometry(), mat, cap));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.name = 'fx_debris';

    const f32 = () => new Float32Array(cap);
    this.px = f32();
    this.py = f32();
    this.pz = f32();
    this.vx = f32();
    this.vy = f32();
    this.vz = f32();
    this.ax = f32();
    this.ay = f32();
    this.az = f32();
    this.ang = f32();
    this.spin = f32();
    this.sx = f32();
    this.sy = f32();
    this.sz = f32();
    this.age = f32();
    this.life = f32();
    this.floor = f32();
    this.state = new Uint8Array(cap);

    mat4Tmp.makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++) mat4Tmp.toArray(mesh.instanceMatrix.array, i * 16);
    mesh.visible = false;
  }

  clear(): void {
    this.state.fill(0);
    mat4Tmp.makeScale(0, 0, 0);
    for (let i = 0; i < this.cap; i++) mat4Tmp.toArray(this.mesh.instanceMatrix.array, i * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.live = 0;
    this.mesh.visible = false;
  }

  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    sx: number,
    sy: number,
    sz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    floorY: number,
  ): void {
    const idx = this.next;
    this.next = (idx + 1) % this.cap;
    this.px[idx] = x;
    this.py[idx] = y;
    this.pz[idx] = z;
    this.vx[idx] = vx;
    this.vy[idx] = vy;
    this.vz[idx] = vz;
    const ax = Math.random() - 0.5;
    const ay = Math.random() - 0.5;
    const az = Math.random() - 0.5;
    const len = Math.hypot(ax, ay, az) || 1;
    this.ax[idx] = ax / len;
    this.ay[idx] = ay / len;
    this.az[idx] = az / len;
    this.ang[idx] = Math.random() * 6.28;
    this.spin[idx] = (Math.random() - 0.5) * 50;
    this.sx[idx] = sx;
    this.sy[idx] = sy;
    this.sz[idx] = sz;
    this.age[idx] = 0;
    this.life[idx] = life;
    this.floor[idx] = floorY;
    this.state[idx] = 1;
    const colArr = this.mesh.instanceColor!.array as Float32Array;
    colArr[idx * 3] = r;
    colArr[idx * 3 + 1] = g;
    colArr[idx * 3 + 2] = b;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    const state = this.state;
    const mats = this.mesh.instanceMatrix.array as Float32Array;
    let live = 0;
    let dirty = false;

    for (let i = 0; i < this.cap; i++) {
      const st = state[i];
      if (!st) continue;
      this.age[i] += dt;
      const rem = this.life[i] - this.age[i];
      if (rem <= 0) {
        state[i] = 0;
        mat4Tmp.makeScale(0, 0, 0);
        mat4Tmp.toArray(mats, i * 16);
        dirty = true;
        continue;
      }
      live++;
      if (st === 2 && rem > 0.5) continue;
      if (st === 1) {
        this.vy[i] -= 9.81 * dt;
        this.px[i] += this.vx[i] * dt;
        this.py[i] += this.vy[i] * dt;
        this.pz[i] += this.vz[i] * dt;
        this.ang[i] += this.spin[i] * dt;
        const floorY = this.floor[i] + Math.min(this.sx[i], this.sy[i], this.sz[i]) * 0.5;
        if (this.py[i] < floorY && this.vy[i] < 0) {
          this.py[i] = floorY;
          if (this.vy[i] > -1.2) {
            state[i] = 2;
            this.vx[i] = this.vy[i] = this.vz[i] = 0;
          } else {
            this.vy[i] = -this.vy[i] * 0.32;
            this.vx[i] *= 0.55;
            this.vz[i] *= 0.55;
            this.spin[i] *= 0.5;
          }
        }
      }
      const scale = rem < 0.5 ? rem / 0.5 : 1;
      axisTmp.set(this.ax[i], this.ay[i], this.az[i]);
      quatTmp.setFromAxisAngle(axisTmp, this.ang[i]);
      vecPosTmp.set(this.px[i], this.py[i], this.pz[i]);
      vecScaleTmp.set(this.sx[i] * scale, this.sy[i] * scale, this.sz[i] * scale);
      mat4Tmp.compose(vecPosTmp, quatTmp, vecScaleTmp);
      mat4Tmp.toArray(mats, i * 16);
      dirty = true;
    }

    this.live = live;
    this.mesh.visible = live > 0;
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const shellBouncePayload = { pos: new THREE.Vector3(), surface: 'concrete' };
const shellRayDown = new THREE.Vector3(0, -1, 0);
const shellRayOrigin = new THREE.Vector3();
const shellQuatTmp = new THREE.Quaternion();
const shellEulerTmp = new THREE.Euler();

function createShellGeometry(): THREE.LatheGeometry {
  const profile: Array<[number, number]> = [
    [0, 0],
    [0.006076, 0],
    [0.0062, 0.0012],
    [0.005083999999999999, 0.0022],
    [0.005083999999999999, 0.0034],
    [0.006013999999999999, 0.0046],
    [0.005889999999999999, 0.036399999999999995],
    [0.004092, 0.0416],
    [0.003968, 0.052],
    [0.003224, 0.052],
    [0.0031, 0.044719999999999996],
  ];
  const geo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y - 0.052 / 2)),
    10,
  );
  geo.computeVertexNormals();
  return geo;
}

/** Instanced brass shell casing pool emitting `shell:bounce` audio events on ground hits. */
export class ShellPool {
  readonly G: GameContext;
  readonly cap: number;
  readonly mesh: THREE.InstancedMesh;
  next = 0;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  qx: Float32Array;
  qy: Float32Array;
  qz: Float32Array;
  qw: Float32Array;
  wx: Float32Array;
  wy: Float32Array;
  wz: Float32Array;
  age: Float32Array;
  rest: Float32Array;
  floor: Float32Array;
  state: Uint8Array;
  bounces: Uint8Array;
  surface: string[];

  constructor(ctx: GameContext, cap = 60) {
    this.G = ctx;
    this.cap = cap;
    let mat: THREE.Material | null = null;
    try {
      mat = ctx.mats.get('brass');
    } catch {
      mat = null;
    }
    if (!mat || !(mat as THREE.Material).isMaterial) {
      mat = new THREE.MeshStandardMaterial({ color: 0xb08d3c, roughness: 0.3, metalness: 1 });
    }

    const mesh = (this.mesh = new THREE.InstancedMesh(createShellGeometry(), mat, cap));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.name = 'fx_shells';

    const f32 = () => new Float32Array(cap);
    this.px = f32();
    this.py = f32();
    this.pz = f32();
    this.vx = f32();
    this.vy = f32();
    this.vz = f32();
    this.qx = f32();
    this.qy = f32();
    this.qz = f32();
    this.qw = f32().fill(1);
    this.wx = f32();
    this.wy = f32();
    this.wz = f32();
    this.age = f32();
    this.rest = f32();
    this.floor = f32();
    this.state = new Uint8Array(cap);
    this.bounces = new Uint8Array(cap);
    mat4Tmp.makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++) mat4Tmp.toArray(mesh.instanceMatrix.array, i * 16);
    mesh.visible = false;
    this.surface = new Array(cap).fill('concrete');
  }

  clear(): void {
    this.state.fill(0);
    mat4Tmp.makeScale(0, 0, 0);
    for (let i = 0; i < this.cap; i++) mat4Tmp.toArray(this.mesh.instanceMatrix.array, i * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = false;
  }

  private sampleFloorAt(idx: number): void {
    const physics = this.G.physics;
    this.floor[idx] = 0;
    this.surface[idx] = 'concrete';
    if (physics?.raycast) {
      shellRayOrigin.set(this.px[idx], this.py[idx] + 0.25, this.pz[idx]);
      const hit = physics.raycast(shellRayOrigin, shellRayDown, 6);
      if (hit) {
        this.floor[idx] = hit.point.y;
        this.surface[idx] = hit.surface || 'concrete';
      } else {
        this.floor[idx] = -50;
      }
    }
  }

  add(pos: THREE.Vector3, vel: THREE.Vector3): void {
    const idx = this.next;
    this.next = (idx + 1) % this.cap;
    this.px[idx] = pos.x;
    this.py[idx] = pos.y;
    this.pz[idx] = pos.z;
    this.vx[idx] = vel.x;
    this.vy[idx] = vel.y;
    this.vz[idx] = vel.z;
    shellEulerTmp.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    quatTmp.setFromEuler(shellEulerTmp);
    this.qx[idx] = quatTmp.x;
    this.qy[idx] = quatTmp.y;
    this.qz[idx] = quatTmp.z;
    this.qw[idx] = quatTmp.w;
    this.wx[idx] = (Math.random() - 0.5) * 40;
    this.wy[idx] = (Math.random() - 0.5) * 20;
    this.wz[idx] = (Math.random() - 0.5) * 40;
    this.age[idx] = 0;
    this.rest[idx] = 0;
    this.state[idx] = 1;
    this.bounces[idx] = 0;
    this.sampleFloorAt(idx);
  }

  update(dt: number): void {
    const state = this.state;
    const mats = this.mesh.instanceMatrix.array as Float32Array;
    let live = 0;
    let dirty = false;

    for (let i = 0; i < this.cap; i++) {
      const st = state[i];
      if (!st) continue;
      live++;
      this.age[i] += dt;
      let scale = 1;

      if (st === 1) {
        this.vy[i] -= 9.81 * dt;
        this.px[i] += this.vx[i] * dt;
        this.py[i] += this.vy[i] * dt;
        this.pz[i] += this.vz[i] * dt;

        const wx = this.wx[i];
        const wy = this.wy[i];
        const wz = this.wz[i];
        const qx = this.qx[i];
        const qy = this.qy[i];
        const qz = this.qz[i];
        const qw = this.qw[i];
        const h = 0.5 * dt;
        const nqx = qx + h * (wx * qw + wy * qz - wz * qy);
        const nqy = qy + h * (wy * qw + wz * qx - wx * qz);
        const nqz = qz + h * (wz * qw + wx * qy - wy * qx);
        const nqw = qw - h * (wx * qx + wy * qy + wz * qz);
        const inv = 1 / (Math.hypot(nqx, nqy, nqz, nqw) || 1);
        this.qx[i] = nqx * inv;
        this.qy[i] = nqy * inv;
        this.qz[i] = nqz * inv;
        this.qw[i] = nqw * inv;

        const floorY = this.floor[i] + 0.0065;
        if (this.py[i] < floorY && this.vy[i] < 0) {
          this.py[i] = floorY;
          const b = this.bounces[i]++;
          if (b < 2) {
            shellBouncePayload.pos.set(this.px[i], this.py[i], this.pz[i]);
            shellBouncePayload.surface = this.surface[i];
            this.G.events.emit('shell:bounce', shellBouncePayload);
          }
          if (this.vy[i] > -0.9 || b >= 4) {
            state[i] = 2;
            this.vx[i] = this.vy[i] = this.vz[i] = 0;
            shellEulerTmp.set(Math.PI / 2, 0, Math.random() * 6.28, 'ZXY');
            quatTmp.setFromEuler(shellEulerTmp);
            this.qx[i] = quatTmp.x;
            this.qy[i] = quatTmp.y;
            this.qz[i] = quatTmp.z;
            this.qw[i] = quatTmp.w;
          } else {
            this.vy[i] = -this.vy[i] * (0.32 + Math.random() * 0.16);
            this.vx[i] = this.vx[i] * 0.6 + (Math.random() - 0.5) * 0.6;
            this.vz[i] = this.vz[i] * 0.6 + (Math.random() - 0.5) * 0.6;
            this.wx[i] = (Math.random() - 0.5) * 50;
            this.wy[i] = (Math.random() - 0.5) * 30;
            this.wz[i] = (Math.random() - 0.5) * 50;
            if (b === 0) this.sampleFloorAt(i);
          }
        }
        if (this.age[i] > 8) state[i] = 2;
      } else {
        this.rest[i] += dt;
        if (this.rest[i] < 4 && this.rest[i] > dt * 1.5) continue;
        if (this.rest[i] >= 4.7) {
          state[i] = 0;
          mat4Tmp.makeScale(0, 0, 0);
          mat4Tmp.toArray(mats, i * 16);
          dirty = true;
          continue;
        }
        if (this.rest[i] >= 4) scale = 1 - (this.rest[i] - 4) / 0.7;
      }

      shellQuatTmp.set(this.qx[i], this.qy[i], this.qz[i], this.qw[i]);
      vecPosTmp.set(this.px[i], this.py[i], this.pz[i]);
      vecScaleTmp.set(scale, scale, scale);
      mat4Tmp.compose(vecPosTmp, shellQuatTmp, vecScaleTmp);
      mat4Tmp.toArray(mats, i * 16);
      dirty = true;
    }

    this.mesh.visible = live > 0;
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export const DECAL_DEFAULT_SIZE: Record<string, number> = {
  bullet_metal: 0.25,
  bullet_concrete: 0.34,
  bullet_wood: 0.24,
  scorch: 2.4,
  soot: 0.3,
  bullet_glass: 0.3,
};

const DECAL_FIFO_FADE_SLOTS = 14;

/** Single-draw ring-buffered decal pool with polygon offset & oldest-slot fade-out. */
export class DecalPool {
  readonly cap: number;
  readonly atlas: DecalAtlas;
  readonly mesh: THREE.Mesh;
  next = 0;
  count = 0;
  pos: THREE.BufferAttribute;
  nor: THREE.BufferAttribute;
  uv: THREE.BufferAttribute;
  col: THREE.BufferAttribute;
  baseA: Float32Array;
  uvs: Record<string, Array<[number, number, number, number]>>;

  constructor(_ctx: GameContext, cap = 160) {
    this.cap = cap;
    const atlas = (this.atlas = createDecalAtlas(256));
    const geo = new THREE.BufferGeometry();

    this.pos = new THREE.BufferAttribute(new Float32Array(cap * 12), 3);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(cap * 12), 3);
    this.nor.setUsage(THREE.DynamicDrawUsage);
    this.uv = new THREE.BufferAttribute(new Float32Array(cap * 8), 2);
    this.uv.setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(cap * 16), 4);
    this.col.setUsage(THREE.DynamicDrawUsage);
    this.baseA = new Float32Array(cap);

    geo.setAttribute('position', this.pos);
    geo.setAttribute('normal', this.nor);
    geo.setAttribute('uv', this.uv);
    geo.setAttribute('color', this.col);

    const indices = new Uint16Array(cap * 6);
    for (let i = 0; i < cap; i++) {
      const v = i * 4;
      const idx = i * 6;
      indices[idx] = v;
      indices[idx + 1] = v + 1;
      indices[idx + 2] = v + 2;
      indices[idx + 3] = v;
      indices[idx + 4] = v + 2;
      indices[idx + 5] = v + 3;
    }
    geo.setIndex(new THREE.BufferAttribute(indices, 1));

    const mat = new THREE.MeshStandardMaterial({
      map: atlas.map,
      roughnessMap: atlas.orm,
      metalnessMap: atlas.orm,
      roughness: 1,
      metalness: 1,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    if (atlas.nrm) {
      mat.normalMap = atlas.nrm;
      mat.normalScale = new THREE.Vector2(1, 1);
    }
    mat.name = 'fx_decals';

    const mesh = (this.mesh = new THREE.Mesh(geo, mat));
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = -5;
    mesh.matrixAutoUpdate = false;
    mesh.name = 'fx_decals';
    mesh.visible = false;

    this.uvs = {};
    for (const key in DECAL_TILE_MAP) {
      this.uvs[key] = DECAL_TILE_MAP[key].map((tile) => atlas.uv(tile));
    }
  }

  clear(): void {
    (this.col.array as Float32Array).fill(0);
    (this.pos.array as Float32Array).fill(0);
    this.col.needsUpdate = this.pos.needsUpdate = true;
    this.next = 0;
    this.count = 0;
    this.mesh.visible = false;
  }

  add(pos: THREE.Vector3, normal: THREE.Vector3, kind: string, size?: number, tint = 1, alpha = 1): void {
    const variants = this.uvs[kind] || this.uvs.bullet_concrete;
    const uvRect = variants[(Math.random() * variants.length) | 0];
    const halfSize = (size || DECAL_DEFAULT_SIZE[kind] || 0.25) * (0.85 + Math.random() * 0.3) * 0.5;
    const slot = this.next;
    this.next = (slot + 1) % this.cap;
    if (this.count < this.cap) this.count++;

    let nx = normal.x;
    let ny = normal.y;
    let nz = normal.z;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    let tx: number;
    let ty: number;
    let tz: number;
    if (Math.abs(ny) > 0.9) {
      tx = 1;
      ty = 0;
      tz = 0;
    } else {
      tx = -nz;
      ty = 0;
      tz = nx;
    }
    const dot = tx * nx + ty * ny + tz * nz;
    tx -= nx * dot;
    ty -= ny * dot;
    tz -= nz * dot;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    const bx = ny * tz - nz * ty;
    const by = nz * tx - nx * tz;
    const bz = nx * ty - ny * tx;

    const rot = kind === 'bullet_wood' ? (Math.random() - 0.5) * 0.3 : Math.random() * 6.283;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const ux = (tx * cs + bx * sn) * halfSize;
    const uy = (ty * cs + by * sn) * halfSize;
    const uz = (tz * cs + bz * sn) * halfSize;
    const vx = (bx * cs - tx * sn) * halfSize;
    const vy = (by * cs - ty * sn) * halfSize;
    const vz = (bz * cs - tz * sn) * halfSize;

    const lift = 0.004 + (slot % 7) * 0.0003;
    const px = pos.x + nx * lift;
    const py = pos.y + ny * lift;
    const pz = pos.z + nz * lift;

    const posArr = this.pos.array as Float32Array;
    const norArr = this.nor.array as Float32Array;
    const uvArr = this.uv.array as Float32Array;
    const colArr = this.col.array as Float32Array;

    let base = slot * 12;
    posArr[base] = px - ux - vx;
    posArr[base + 1] = py - uy - vy;
    posArr[base + 2] = pz - uz - vz;
    posArr[base + 3] = px + ux - vx;
    posArr[base + 4] = py + uy - vy;
    posArr[base + 5] = pz + uz - vz;
    posArr[base + 6] = px + ux + vx;
    posArr[base + 7] = py + uy + vy;
    posArr[base + 8] = pz + uz + vz;
    posArr[base + 9] = px - ux + vx;
    posArr[base + 10] = py - uy + vy;
    posArr[base + 11] = pz - uz + vz;
    for (let i = 0; i < 4; i++) {
      norArr[base + i * 3] = nx;
      norArr[base + i * 3 + 1] = ny;
      norArr[base + i * 3 + 2] = nz;
    }

    base = slot * 8;
    uvArr[base] = uvRect[0];
    uvArr[base + 1] = uvRect[1];
    uvArr[base + 2] = uvRect[2];
    uvArr[base + 3] = uvRect[1];
    uvArr[base + 4] = uvRect[2];
    uvArr[base + 5] = uvRect[3];
    uvArr[base + 6] = uvRect[0];
    uvArr[base + 7] = uvRect[3];

    base = slot * 16;
    this.baseA[slot] = alpha;
    for (let i = 0; i < 4; i++) {
      colArr[base + i * 4] = tint;
      colArr[base + i * 4 + 1] = tint;
      colArr[base + i * 4 + 2] = tint;
      colArr[base + i * 4 + 3] = alpha;
    }

    if (this.count >= this.cap) {
      for (let i = 0; i < DECAL_FIFO_FADE_SLOTS; i++) {
        const oldSlot = (this.next + i) % this.cap;
        const fadedA = (this.baseA[oldSlot] * (i + 1)) / (DECAL_FIFO_FADE_SLOTS + 1);
        const cBase = oldSlot * 16;
        colArr[cBase + 3] = colArr[cBase + 7] = colArr[cBase + 11] = colArr[cBase + 15] = fadedA;
      }
    }

    this.pos.needsUpdate = this.nor.needsUpdate = this.uv.needsUpdate = this.col.needsUpdate = true;
    this.mesh.visible = true;
  }
}
