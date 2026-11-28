/**
 * Instanced GPU/CPU particles (muzzle flashes, tracers, bullet impacts, explosions, debris, shells, persistent emitters).
 * 实例化粒子特效管理器：枪口焰、曳光弹、材质命中反馈、爆炸、3D 碎屑、弹壳、持续发射器与弹孔贴花。
 */

import * as THREE from 'three';
import { SKY, SUN } from '../core/config.js';
import { bevelBox } from '../core/geometry.js';
import type { FxModule, GameContext, ShowcaseResult } from '../core/types.js';
import {
  ADD_ATLAS_COLS,
  ADD_ATLAS_ROWS,
  ADD_FRAME_DROP,
  ADD_FRAME_FIRE_LOBE,
  ADD_FRAME_GLOW,
  ADD_FRAME_MUZZLE_STREAK,
  ADD_FRAME_RING,
  ADD_FRAME_SPARK,
  ADD_FRAME_STARBURST_A,
  LIT_ATLAS_COLS,
  LIT_ATLAS_ROWS,
  createAdditiveParticleAtlas,
  createLitParticleAtlas,
} from './textures.js';
import {
  DebrisPool,
  DecalPool,
  FLAG_BOUNCE,
  FLAG_DIE_GROUND,
  ParticlePool,
  ShellPool,
  TracerPool,
  createParticleBatch,
} from './particles.js';

const LIT_CAP = 1400;
const ADD_CAP = 3200;

const rnd = Math.random;
const randRange = (min: number, max: number): number => min + (max - min) * Math.random();

const tmpNormal = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpRefl = new THREE.Vector3();
const tmpConeVec = new THREE.Vector3();
const tmpRayPos = new THREE.Vector3();
const tmpImpactPos = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const tmpColor = new THREE.Color();
const rgbBuf: [number, number, number] = [1, 1, 1];

type ColorInput = number | string | THREE.Color | [number, number, number] | null | undefined;

function resolveRgb(color: ColorInput, defR: number, defG: number, defB: number): [number, number, number] {
  if (color == null) {
    rgbBuf[0] = defR;
    rgbBuf[1] = defG;
    rgbBuf[2] = defB;
  } else if (Array.isArray(color)) {
    rgbBuf[0] = color[0];
    rgbBuf[1] = color[1];
    rgbBuf[2] = color[2];
  } else if ((color as THREE.Color).isColor) {
    const c = color as THREE.Color;
    rgbBuf[0] = c.r;
    rgbBuf[1] = c.g;
    rgbBuf[2] = c.b;
  } else {
    tmpColor.set(color);
    rgbBuf[0] = tmpColor.r;
    rgbBuf[1] = tmpColor.g;
    rgbBuf[2] = tmpColor.b;
  }
  return rgbBuf;
}

function sampleCone(axis: THREE.Vector3, spread: number, out: THREE.Vector3): THREE.Vector3 {
  const rx = rnd() * 2 - 1;
  const ry = rnd() * 2 - 1;
  const rz = rnd() * 2 - 1;
  const len = Math.hypot(rx, ry, rz) || 1;
  const k = (spread * Math.cbrt(rnd())) / len;
  out.set(axis.x + rx * k, axis.y + ry * k, axis.z + rz * k);
  const outLen = out.length();
  if (outLen < 1e-4) out.copy(axis);
  else out.multiplyScalar(1 / outLen);
  return out;
}

export interface PersistentEmitter {
  active: boolean;
  kind: string;
  pos: THREE.Vector3;
  acc: number;
  acc2: number;
  ttl: number;
  scale: number;
  shade: number;
  t: number;
  light: { light: THREE.PointLight; release: () => void } | null;
  drop: number;
  stop: () => void;
  setPos: (p: THREE.Vector3) => void;
}

/** Initialize the 5-draw-call GPU/CPU particle, tracer, debris, shell, and decal runtime. */
export async function createFx(ctx: GameContext): Promise<FxModule & Record<string, unknown>> {
  const scene = ctx.scene || ctx.render?.scene;
  const wind = new THREE.Vector3(-0.8, 0, 0.3);
  const sunCol = new THREE.Vector3(SUN.color.r, SUN.color.g, SUN.color.b).multiplyScalar((SUN.intensity / Math.PI) * 0.9);
  const ambHi = new THREE.Vector3(
    SKY.zenith.r * 0.6 + SKY.horizonAway.r * 0.5 + SKY.fog.r * 0.25,
    SKY.zenith.g * 0.6 + SKY.horizonAway.g * 0.5 + SKY.fog.g * 0.25,
    SKY.zenith.b * 0.6 + SKY.horizonAway.b * 0.5 + SKY.fog.b * 0.25,
  );
  const ambLo = new THREE.Vector3(
    SKY.horizonAway.r * 0.3 + SKY.fog.r * 0.14,
    SKY.horizonAway.g * 0.3 + SKY.fog.g * 0.14,
    SKY.horizonAway.b * 0.3 + SKY.fog.b * 0.14,
  );

  const litBatch = createParticleBatch(ctx, LIT_CAP, {
    lit: true,
    tex: createLitParticleAtlas(128),
    cols: LIT_ATLAS_COLS,
    rows: LIT_ATLAS_ROWS,
    renderOrder: 10,
    sun: sunCol,
    sunDir: SUN.dir.clone().normalize(),
    ambLo,
    ambHi,
  });
  const addBatch = createParticleBatch(ctx, ADD_CAP, {
    lit: false,
    tex: createAdditiveParticleAtlas(128),
    cols: ADD_ATLAS_COLS,
    rows: ADD_ATLAS_ROWS,
    renderOrder: 20,
  });

  const litPool = new ParticlePool(LIT_CAP, true);
  const addPool = new ParticlePool(ADD_CAP - 160, false);
  const tracers = new TracerPool(48);
  const debrisPool = new DebrisPool(ctx, 256);
  const shells = new ShellPool(ctx, 60);
  const decals = new DecalPool(ctx, 160);

  const root = new THREE.Group();
  root.name = 'fx';
  root.add(decals.mesh, debrisPool.mesh, shells.mesh, litBatch.mesh, addBatch.mesh);
  scene.add(root);

  let elapsed = 0;
  let lastImpactLightTime = -1;
  let lastTracerSmokeTime = -1;
  const lightPool = () => ctx.render?.lightPool;
  const flashLight = (pos: THREE.Vector3, color: number, intensity: number, distance: number, duration: number): void => {
    const pool = lightPool();
    if (pool) pool.flash(pos, color, intensity, distance, duration);
  };

  function sunVisibilityAt(pos: THREE.Vector3, offsetDir: THREE.Vector3 | null): number {
    const physics = ctx.physics;
    if (!physics?.raycast) return 1;
    tmpRayPos.copy(pos);
    if (offsetDir) tmpRayPos.addScaledVector(offsetDir, 0.08);
    tmpRayPos.y += 0.03;
    let hit = null;
    try {
      hit = physics.raycast(tmpRayPos, SUN.dir, 90);
    } catch {
      hit = null;
    }
    return hit ? 0.2 : 1;
  }

  function floorBelow(pos: THREE.Vector3): number {
    const physics = ctx.physics;
    if (!physics?.raycast) return 0;
    tmpRayPos.copy(pos);
    tmpRayPos.y += 0.1;
    let hit = null;
    try {
      hit = physics.raycast(tmpRayPos, DOWN, 12);
    } catch {
      hit = null;
    }
    return hit ? hit.point.y : -50;
  }

  function emitSmokePuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    s0: number,
    s1: number,
    r: number,
    g: number,
    b: number,
    a: number,
    shade: number,
    drag: number,
    rise: number,
    windAmt: number,
    frame: number,
  ): number {
    const idx = litPool.emit(x, y, z, vx, vy, vz, life, s0, s1);
    if (idx < 0) return -1;
    litPool.r[idx] = r;
    litPool.g[idx] = g;
    litPool.b[idx] = b;
    litPool.a[idx] = a;
    litPool.shade[idx] = shade;
    litPool.drag[idx] = drag;
    litPool.grav[idx] = -rise;
    litPool.wind[idx] = windAmt;
    litPool.turb[idx] = 0.5;
    litPool.rot[idx] = rnd() * 6.283;
    litPool.rotv[idx] = (rnd() - 0.5) * 1.2;
    litPool.frame[idx] = frame < 0 ? (rnd() * 6) | 0 : frame;
    litPool.fin[idx] = 0.06;
    litPool.fout[idx] = 0.3;
    litPool.sk[idx] = 2.5;
    return idx;
  }

  function emitSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    r: number,
    g: number,
    b: number,
    flags: number,
  ): number {
    const idx = addPool.emit(x, y, z, vx, vy, vz, life, size, size * 0.5);
    if (idx < 0) return -1;
    addPool.mode[idx] = 1;
    addPool.frame[idx] = ADD_FRAME_SPARK;
    addPool.stretch[idx] = 0.03;
    addPool.grav[idx] = 9.81;
    addPool.drag[idx] = 0.9;
    addPool.ramp[idx] = 1;
    addPool.r[idx] = r * 0.6;
    addPool.g[idx] = g * 0.6;
    addPool.b[idx] = b * 0.6;
    addPool.fout[idx] = 0.55;
    addPool.flags[idx] = flags;
    addPool.sk[idx] = 1;
    return idx;
  }

  function emitSparkBurst(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    spread: number,
    minLife: number,
    maxLife: number,
    r: number,
    g: number,
    b: number,
    flags: number,
  ): void {
    for (let i = 0; i < count; i++) {
      sampleCone(normal, spread, tmpConeVec);
      const speed = randRange(minSpeed, maxSpeed) * (0.35 + 0.65 * rnd());
      emitSpark(
        pos.x,
        pos.y,
        pos.z,
        tmpConeVec.x * speed,
        tmpConeVec.y * speed,
        tmpConeVec.z * speed,
        randRange(minLife, maxLife),
        randRange(0.01, 0.02),
        r * randRange(0.6, 1.2),
        g * randRange(0.6, 1.2),
        b,
        flags,
      );
    }
  }

  function emitFlashSprite(
    x: number,
    y: number,
    z: number,
    life: number,
    s0: number,
    s1: number,
    r: number,
    g: number,
    b: number,
    frame: number,
  ): number {
    const idx = addPool.emit(x, y, z, 0, 0, 0, life, s0, s1);
    if (idx < 0) return -1;
    addPool.frame[idx] = frame;
    addPool.r[idx] = r;
    addPool.g[idx] = g;
    addPool.b[idx] = b;
    addPool.fout[idx] = 0.2;
    addPool.rot[idx] = rnd() * 6.283;
    addPool.sk[idx] = 1.5;
    return idx;
  }

  function emitGroundRing(
    x: number,
    y: number,
    z: number,
    life: number,
    s0: number,
    s1: number,
    r: number,
    g: number,
    b: number,
  ): number {
    const idx = addPool.emit(x, y, z, 0, 0, 0, life, s0, s1);
    if (idx < 0) return -1;
    addPool.mode[idx] = 2;
    addPool.frame[idx] = ADD_FRAME_RING;
    addPool.r[idx] = r;
    addPool.g[idx] = g;
    addPool.b[idx] = b;
    addPool.fout[idx] = 0.15;
    addPool.fin[idx] = 0.08;
    addPool.sk[idx] = 2.2;
    addPool.rot[idx] = rnd() * 6.283;
    return idx;
  }

  function emitDebrisBurst(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    sx0: number,
    sx1: number,
    sy0: number,
    sy1: number,
    sz0: number,
    sz1: number,
    r: number,
    g: number,
    b: number,
    spread: number,
    floorY: number,
  ): void {
    for (let i = 0; i < count; i++) {
      sampleCone(normal, spread, tmpConeVec);
      const speed = randRange(minSpeed, maxSpeed);
      const shadeJitter = randRange(0.8, 1.15);
      debrisPool.add(
        pos.x + tmpConeVec.x * 0.02,
        pos.y + tmpConeVec.y * 0.02,
        pos.z + tmpConeVec.z * 0.02,
        tmpConeVec.x * speed,
        tmpConeVec.y * speed + 0.8,
        tmpConeVec.z * speed,
        randRange(sx0, sx1),
        randRange(sy0, sy1),
        randRange(sz0, sz1),
        r * shadeJitter,
        g * shadeJitter,
        b * shadeJitter,
        randRange(3.5, 6),
        floorY,
      );
    }
  }

  function sparks(pos: THREE.Vector3, normal?: THREE.Vector3, count = 12): void {
    tmpDir.copy(normal || UP);
    if (tmpDir.lengthSq() < 1e-6) tmpDir.copy(UP);
    tmpDir.normalize();
    emitSparkBurst(pos, tmpDir, count, 5, 18, 0.6, 0.15, 0.5, 36, 22, 9, FLAG_BOUNCE);
    emitFlashSprite(pos.x, pos.y, pos.z, 0.05, 0.2, 0.35, 10, 6.5, 3, ADD_FRAME_GLOW);
  }

  function smoke(
    pos: THREE.Vector3,
    opts: { size?: number; life?: number; rise?: number; color?: ColorInput; vel?: THREE.Vector3; count?: number; alpha?: number } = {},
  ): void {
    const size = opts.size || 1;
    const life = opts.life || 2.5;
    const rise = opts.rise === undefined ? 0.6 : opts.rise;
    const col = resolveRgb(opts.color, 0.32, 0.32, 0.33);
    const vel = opts.vel;
    const shade = sunVisibilityAt(pos, null);
    const count = opts.count || 3;
    for (let i = 0; i < count; i++) {
      emitSmokePuff(
        pos.x + (rnd() - 0.5) * 0.2 * size,
        pos.y + (rnd() - 0.5) * 0.2 * size,
        pos.z + (rnd() - 0.5) * 0.2 * size,
        (vel ? vel.x : 0) + (rnd() - 0.5) * 0.4,
        (vel ? vel.y : 0) + rnd() * 0.3,
        (vel ? vel.z : 0) + (rnd() - 0.5) * 0.4,
        life * randRange(0.75, 1.2),
        size * 0.3,
        size * randRange(1, 1.5),
        col[0],
        col[1],
        col[2],
        opts.alpha || 0.4,
        shade,
        1.2,
        rise,
        1,
        -1,
      );
    }
  }

  function dust(pos: THREE.Vector3, normal?: THREE.Vector3, scale = 1, r = 0.5, g = 0.48, b = 0.45): number {
    tmpNormal.copy(normal || UP);
    if (tmpNormal.lengthSq() < 1e-6) tmpNormal.copy(UP);
    tmpNormal.normalize();
    const shade = sunVisibilityAt(pos, tmpNormal);
    for (let i = 0; i < 8; i++) {
      sampleCone(tmpNormal, 0.5, tmpConeVec);
      const speed = randRange(1, 4.5) * scale;
      const tone = randRange(0.85, 1.1);
      emitSmokePuff(
        pos.x + tmpNormal.x * 0.03,
        pos.y + tmpNormal.y * 0.03,
        pos.z + tmpNormal.z * 0.03,
        tmpConeVec.x * speed,
        tmpConeVec.y * speed,
        tmpConeVec.z * speed,
        randRange(0.5, 1.1),
        0.08 * scale,
        randRange(0.35, 0.7) * scale,
        r * tone,
        g * tone,
        b * tone,
        0.9,
        shade,
        3.5,
        0.15,
        0.6,
        i < 3 ? 7 : -1,
      );
    }
    for (let i = 0; i < 2; i++) {
      emitSmokePuff(
        pos.x + tmpNormal.x * 0.15,
        pos.y + tmpNormal.y * 0.15,
        pos.z + tmpNormal.z * 0.15,
        tmpNormal.x * 0.5 + (rnd() - 0.5) * 0.3,
        tmpNormal.y * 0.5 + 0.1,
        tmpNormal.z * 0.5 + (rnd() - 0.5) * 0.3,
        randRange(2.2, 3.6),
        0.25 * scale,
        randRange(0.9, 1.5) * scale,
        r,
        g,
        b,
        0.28,
        shade,
        1.5,
        0.1,
        1,
        -1,
      );
    }
    return shade;
  }

  function debris(
    pos: THREE.Vector3,
    opts: { color?: ColorInput; mat?: string | THREE.MeshStandardMaterial; size?: number; speed?: number; count?: number; normal?: THREE.Vector3; spread?: number } = {},
  ): void {
    let col: [number, number, number];
    if (opts.color !== undefined) {
      col = resolveRgb(opts.color, 0.4, 0.4, 0.4);
    } else if (opts.mat) {
      let matObj: THREE.MeshStandardMaterial | null = null;
      try {
        matObj = (typeof opts.mat === 'string' ? ctx.mats.get(opts.mat) : opts.mat) as THREE.MeshStandardMaterial;
      } catch {
        matObj = null;
      }
      col = resolveRgb(matObj?.color ?? null, 0.4, 0.4, 0.4);
    } else {
      col = resolveRgb(null, 0.4, 0.39, 0.37);
    }
    const r = col[0];
    const g = col[1];
    const b = col[2];
    const size = opts.size || 0.06;
    const speed = opts.speed || 5;
    tmpNormal.copy(opts.normal || UP).normalize();
    emitDebrisBurst(
      pos,
      tmpNormal,
      Math.min(opts.count || 6, 40),
      speed * 0.4,
      speed * 1.3,
      size * 0.4,
      size * 1.2,
      size * 0.3,
      size * 0.9,
      size * 0.4,
      size * 1.2,
      r,
      g,
      b,
      opts.spread || 1,
      floorBelow(pos),
    );
  }

  function splash(pos: THREE.Vector3, scale = 1): void {
    const shade = sunVisibilityAt(pos, UP);
    const y = pos.y;
    for (let i = 0; i < 5; i++) {
      const puffSize = randRange(0.35, 0.6) * scale;
      const idx = emitSmokePuff(
        pos.x + (rnd() - 0.5) * 0.08 * scale,
        y + 0.1 * scale,
        pos.z + (rnd() - 0.5) * 0.08 * scale,
        (rnd() - 0.5) * 0.5,
        randRange(1.6, 2.8) * Math.sqrt(scale),
        (rnd() - 0.5) * 0.5,
        randRange(0.4, 0.65),
        puffSize * 0.3,
        puffSize,
        0.72,
        0.78,
        0.84,
        0.95,
        shade,
        0.5,
        -7,
        0,
        6,
      );
      if (idx >= 0) {
        litPool.rot[idx] = (rnd() - 0.5) * 0.3;
        litPool.rotv[idx] = 0;
        litPool.turb[idx] = 0;
        litPool.sk[idx] = 3;
        litPool.fout[idx] = 0.4;
      }
    }
    for (let i = 0; i < 2; i++) {
      emitSmokePuff(
        pos.x,
        y + 0.15 * scale,
        pos.z,
        (rnd() - 0.5) * 0.6,
        0.5,
        (rnd() - 0.5) * 0.6,
        randRange(0.7, 1.1),
        0.2 * scale,
        0.7 * scale,
        0.7,
        0.75,
        0.8,
        0.14,
        shade,
        2,
        0,
        0.8,
        -1,
      );
    }

    const dr = 1.9 * shade + 0.35;
    const dg = 1.5 * shade + 0.45;
    const db = 1.05 * shade + 0.55;
    const dropCount = Math.round(14 * Math.min(scale, 1.6));
    for (let i = 0; i < dropCount; i++) {
      sampleCone(UP, 0.75, tmpConeVec);
      const speed = randRange(1.5, 4.8) * Math.sqrt(scale);
      const idx = addPool.emit(
        pos.x,
        y + 0.03,
        pos.z,
        tmpConeVec.x * speed,
        Math.abs(tmpConeVec.y) * speed,
        tmpConeVec.z * speed,
        randRange(0.5, 1),
        randRange(0.012, 0.024),
        0.01,
      );
      if (idx >= 0) {
        addPool.mode[idx] = 1;
        addPool.frame[idx] = ADD_FRAME_DROP;
        addPool.stretch[idx] = 0.012;
        addPool.grav[idx] = 9.81;
        addPool.drag[idx] = 0.4;
        addPool.r[idx] = dr;
        addPool.g[idx] = dg;
        addPool.b[idx] = db;
        addPool.fout[idx] = 0.7;
        addPool.flags[idx] = FLAG_DIE_GROUND;
        addPool.sk[idx] = 1;
        addPool.gy[idx] = y;
      }
    }

    emitGroundRing(pos.x, y + 0.012, pos.z, 0.9, 0.12 * scale, 1.5 * scale, 0.3 * shade + 0.08, 0.27 * shade + 0.09, 0.22 * shade + 0.1);
    const outer = emitGroundRing(
      pos.x,
      y + 0.012,
      pos.z,
      1.3,
      0.05 * scale,
      1 * scale,
      0.2 * shade + 0.05,
      0.18 * shade + 0.06,
      0.15 * shade + 0.07,
    );
    if (outer >= 0) addPool.fin[outer] = 0.35;
  }

  const impactWork = { p: new THREE.Vector3() };

  function impact(
    pos: THREE.Vector3,
    normal?: THREE.Vector3,
    surface?: string,
    dir?: THREE.Vector3,
    enemy?: unknown,
  ): void {
    tmpNormal.copy(normal || UP);
    if (tmpNormal.lengthSq() < 1e-6) tmpNormal.copy(UP);
    tmpNormal.normalize();
    if (dir && dir.lengthSq() > 1e-6) tmpDir.copy(dir).normalize();
    else tmpDir.copy(tmpNormal).negate();
    tmpRefl.copy(tmpDir).addScaledVector(tmpNormal, -2 * tmpDir.dot(tmpNormal)).normalize();

    const hitPos = impactWork.p.copy(pos);
    let matSurface = surface;
    if (enemy) matSurface = 'enemy';
    if (matSurface !== 'enemy' && matSurface !== 'water' && tmpNormal.y > 0.7 && ctx.ground?.isPuddle) {
      try {
        if (ctx.ground.isPuddle(hitPos.x, hitPos.z) && hitPos.y < 0.08) matSurface = 'water';
      } catch {
        // ignore ground stub errors
      }
    }

    const far = (ctx.camera ? ctx.camera.position : tmpRayPos.set(0, 0, 0)).distanceToSquared(hitPos) > 3025;
    const lod = far ? 0.5 : 1;
    const nx = tmpNormal.x;
    const ny = tmpNormal.y;
    const nz = tmpNormal.z;

    switch (matSurface) {
      case 'metal': {
        tmpConeVec.copy(tmpRefl).addScaledVector(tmpNormal, 0.6).normalize();
        tmpDir.copy(tmpConeVec);
        emitSparkBurst(hitPos, tmpDir, Math.round(18 * lod), 6, 24, 0.55, 0.1, 0.38, 40, 25, 10.5, 0);
        emitSparkBurst(hitPos, tmpDir, 2 + ((rnd() * 2) | 0), 9, 18, 0.9, 0.7, 1.3, 32, 18, 7, FLAG_BOUNCE);
        emitFlashSprite(hitPos.x + nx * 0.03, hitPos.y + ny * 0.03, hitPos.z + nz * 0.03, 0.05, 0.25, 0.45, 16, 11, 5.5, ADD_FRAME_GLOW);
        emitFlashSprite(
          hitPos.x + nx * 0.04,
          hitPos.y + ny * 0.04,
          hitPos.z + nz * 0.04,
          0.04,
          0.35,
          0.5,
          9,
          6,
          2.6,
          ADD_FRAME_STARBURST_A + ((rnd() * 2) | 0),
        );
        if (elapsed - lastImpactLightTime > 0.09) {
          lastImpactLightTime = elapsed;
          tmpRayPos.copy(hitPos).addScaledVector(tmpNormal, 0.12);
          flashLight(tmpRayPos, 0xffc070, 10, 5, 0.05);
        }
        const shade = sunVisibilityAt(hitPos, tmpNormal);
        for (let i = 0; i < 2; i++) {
          emitSmokePuff(
            hitPos.x + nx * 0.04,
            hitPos.y + ny * 0.04,
            hitPos.z + nz * 0.04,
            nx * 0.8 + (rnd() - 0.5) * 0.5,
            ny * 0.8 + 0.2,
            nz * 0.8 + (rnd() - 0.5) * 0.5,
            randRange(0.5, 0.9),
            0.06,
            randRange(0.3, 0.5),
            0.4,
            0.4,
            0.41,
            0.4,
            shade,
            2.5,
            0.3,
            0.8,
            -1,
          );
        }
        if (!far) emitDebrisBurst(hitPos, tmpNormal, 2, 1.5, 4, 0.012, 0.03, 0.003, 0.005, 0.01, 0.025, 0.2, 0.21, 0.23, 0.8, floorBelow(hitPos));
        decals.add(hitPos, tmpNormal, 'bullet_metal');
        break;
      }
      case 'wood': {
        const shade = dust(hitPos, tmpNormal, 0.75, 0.5, 0.42, 0.32);
        emitDebrisBurst(hitPos, tmpNormal, far ? 3 : 7, 2, 6, 0.004, 0.009, 0.03, 0.1, 0.004, 0.012, 0.62, 0.5, 0.33, 0.7, floorBelow(hitPos));
        if (shade > 0.5 && rnd() < 0.3) emitFlashSprite(hitPos.x, hitPos.y, hitPos.z, 0.04, 0.1, 0.2, 3, 2, 1, ADD_FRAME_GLOW);
        decals.add(hitPos, tmpNormal, 'bullet_wood');
        break;
      }
      case 'water': {
        splash(hitPos, 1);
        break;
      }
      case 'rubber':
      case 'dirt': {
        const shade = sunVisibilityAt(hitPos, tmpNormal);
        const isDirt = matSurface === 'dirt';
        const r = isDirt ? 0.3 : 0.14;
        const g = isDirt ? 0.25 : 0.14;
        const b = isDirt ? 0.19 : 0.14;
        for (let i = 0; i < 5; i++) {
          sampleCone(tmpNormal, 0.6, tmpConeVec);
          const speed = randRange(0.6, 2.6);
          emitSmokePuff(
            hitPos.x + nx * 0.03,
            hitPos.y + ny * 0.03,
            hitPos.z + nz * 0.03,
            tmpConeVec.x * speed,
            tmpConeVec.y * speed,
            tmpConeVec.z * speed,
            randRange(0.5, 1),
            0.07,
            randRange(0.3, 0.55),
            r,
            g,
            b,
            0.85,
            shade,
            3.5,
            0.1,
            0.6,
            i < 2 ? 7 : -1,
          );
        }
        emitDebrisBurst(hitPos, tmpNormal, 3, 1.5, 4, 0.01, 0.03, 0.008, 0.02, 0.01, 0.03, r * 0.8, g * 0.8, b * 0.8, 0.7, floorBelow(hitPos));
        decals.add(hitPos, tmpNormal, 'soot', 0.2, 1, 0.8);
        break;
      }
      case 'glass': {
        for (let i = 0; i < 12; i++) {
          sampleCone(tmpNormal, 0.9, tmpConeVec);
          const speed = randRange(1.5, 6);
          const idx = addPool.emit(
            hitPos.x,
            hitPos.y,
            hitPos.z,
            tmpConeVec.x * speed,
            tmpConeVec.y * speed,
            tmpConeVec.z * speed,
            randRange(0.4, 0.9),
            randRange(0.012, 0.02),
            0.008,
          );
          if (idx >= 0) {
            addPool.mode[idx] = 1;
            addPool.frame[idx] = ADD_FRAME_DROP;
            addPool.stretch[idx] = 0.01;
            addPool.grav[idx] = 9.81;
            addPool.r[idx] = 2.6;
            addPool.g[idx] = 2.7;
            addPool.b[idx] = 2.8;
            addPool.flags[idx] = FLAG_DIE_GROUND;
            addPool.ramp[idx] = 3;
          }
        }
        emitDebrisBurst(hitPos, tmpNormal, 4, 1.5, 5, 0.01, 0.03, 0.002, 0.004, 0.01, 0.03, 0.62, 0.72, 0.74, 0.8, floorBelow(hitPos));
        emitSmokePuff(
          hitPos.x,
          hitPos.y,
          hitPos.z,
          nx * 0.6,
          ny * 0.6 + 0.2,
          nz * 0.6,
          0.6,
          0.08,
          0.4,
          0.75,
          0.8,
          0.82,
          0.2,
          sunVisibilityAt(hitPos, tmpNormal),
          2.5,
          0.2,
          0.8,
          -1,
        );
        decals.add(hitPos, tmpNormal, 'bullet_glass');
        break;
      }
      case 'enemy': {
        tmpConeVec.copy(tmpRefl).addScaledVector(tmpNormal, 0.8).normalize();
        tmpDir.copy(tmpConeVec);
        emitSparkBurst(hitPos, tmpDir, Math.round(13 * lod), 5, 20, 0.9, 0.12, 0.45, 42, 29, 14, 0);
        emitSparkBurst(hitPos, tmpDir, 2, 6, 12, 1, 0.6, 1.1, 32, 18, 7, FLAG_BOUNCE);
        emitFlashSprite(hitPos.x, hitPos.y, hitPos.z, 0.06, 0.3, 0.55, 18, 12, 6, ADD_FRAME_GLOW);
        emitFlashSprite(hitPos.x, hitPos.y, hitPos.z, 0.04, 0.3, 0.45, 8, 5, 2.4, ADD_FRAME_STARBURST_A + ((rnd() * 2) | 0));
        if (elapsed - lastImpactLightTime > 0.09) {
          lastImpactLightTime = elapsed;
          flashLight(hitPos, 0xffb060, 8, 4.5, 0.05);
        }
        const shade = sunVisibilityAt(hitPos, tmpNormal);
        for (let i = 0; i < 2; i++) {
          emitSmokePuff(
            hitPos.x,
            hitPos.y,
            hitPos.z,
            nx * 0.5 + (rnd() - 0.5) * 0.4,
            ny * 0.5 + 0.3,
            nz * 0.5 + (rnd() - 0.5) * 0.4,
            randRange(0.6, 1.1),
            0.06,
            randRange(0.3, 0.5),
            0.13,
            0.13,
            0.14,
            0.65,
            shade,
            2.2,
            0.5,
            0.9,
            -1,
          );
        }
        if (!far) {
          const hot = rnd() < 0.35;
          emitDebrisBurst(hitPos, tmpNormal, 3, 2, 6, 0.012, 0.035, 0.004, 0.008, 0.012, 0.03, 0.6, hot ? 0.2 : 0.62, hot ? 0.05 : 0.64, 0.8, floorBelow(hitPos));
        }
        break;
      }
      default: {
        dust(hitPos, tmpNormal, 1, 0.52, 0.5, 0.47);
        emitDebrisBurst(hitPos, tmpNormal, far ? 2 : 4, 1.5, 5.5, 0.012, 0.035, 0.008, 0.02, 0.012, 0.035, 0.42, 0.41, 0.39, 0.7, floorBelow(hitPos));
        tmpConeVec.copy(tmpRefl).addScaledVector(tmpNormal, 0.7).normalize();
        tmpDir.copy(tmpConeVec);
        for (let i = 0; i < 4; i++) {
          sampleCone(tmpDir, 0.5, tmpConeVec);
          const speed = randRange(3, 9);
          const idx = emitSmokePuff(
            hitPos.x,
            hitPos.y,
            hitPos.z,
            tmpConeVec.x * speed,
            tmpConeVec.y * speed,
            tmpConeVec.z * speed,
            randRange(0.25, 0.45),
            0.03,
            0.09,
            0.6,
            0.58,
            0.54,
            0.7,
            1,
            2,
            -6,
            0.2,
            7,
          );
          if (idx >= 0) litPool.turb[idx] = 0;
        }
        if (rnd() < 0.3) emitSparkBurst(hitPos, tmpDir, 3, 4, 10, 0.6, 0.08, 0.2, 26, 15, 6, 0);
        decals.add(hitPos, tmpNormal, 'bullet_concrete');
      }
    }
  }

  function tracer(
    from: THREE.Vector3,
    to: THREE.Vector3,
    opts: { color?: ColorInput; intensity?: number; speed?: number; width?: number; trail?: boolean } = {},
  ): void {
    const col = resolveRgb(opts.color, 1, 0.8, 0.46);
    const intensity = opts.intensity || 16;
    tracers.add(from, to, col[0] * intensity, col[1] * intensity, col[2] * intensity, opts.speed || 260, opts.width || 0.024);

    if (elapsed - lastTracerSmokeTime > 0.07 && opts.trail !== false) {
      lastTracerSmokeTime = elapsed;
      tmpConeVec.subVectors(to, from);
      const len = tmpConeVec.length();
      if (len > 2) {
        tmpConeVec.multiplyScalar(1 / len);
        const puffs = 5;
        const maxDist = Math.min(len, 7);
        const shade = sunVisibilityAt(from, null);
        for (let i = 0; i < puffs; i++) {
          const t = 0.6 + ((i + rnd()) / puffs) * (maxDist - 0.6);
          const idx = emitSmokePuff(
            from.x + tmpConeVec.x * t,
            from.y + tmpConeVec.y * t,
            from.z + tmpConeVec.z * t,
            tmpConeVec.x * 0.6,
            0.05,
            tmpConeVec.z * 0.6,
            randRange(0.45, 0.8),
            0.04,
            randRange(0.12, 0.2),
            0.6,
            0.6,
            0.62,
            0.1,
            shade,
            2,
            0.1,
            0.7,
            -1,
          );
          if (idx >= 0) litPool.fin[idx] = 0.25;
        }
      }
    }
  }

  function muzzleFlash(
    pos: THREE.Vector3,
    dir?: THREE.Vector3,
    opts: { scale?: number; color?: ColorInput } = {},
  ): void {
    const sc = opts.scale || 1;
    tmpDir.copy(dir || UP);
    if (tmpDir.lengthSq() < 1e-6) tmpDir.set(0, 0, -1);
    tmpDir.normalize();
    const col = resolveRgb(opts.color, 1, 0.68, 0.32);
    const x = pos.x;
    const y = pos.y;
    const z = pos.z;
    const r = col[0];
    const g = col[1];
    const b = col[2];

    emitFlashSprite(x + tmpDir.x * 0.1 * sc, y + tmpDir.y * 0.1 * sc, z + tmpDir.z * 0.1 * sc, 0.045, 0.75 * sc, 1.15 * sc, 34 * r, 34 * g, 34 * b, ADD_FRAME_STARBURST_A);
    emitFlashSprite(x + tmpDir.x * 0.14 * sc, y + tmpDir.y * 0.14 * sc, z + tmpDir.z * 0.14 * sc, 0.035, 0.5 * sc, 0.85 * sc, 22 * r, 22 * g, 22 * b, ADD_FRAME_STARBURST_A + 1);
    emitFlashSprite(x + tmpDir.x * 0.05 * sc, y + tmpDir.y * 0.05 * sc, z + tmpDir.z * 0.05 * sc, 0.045, 0.13 * sc, 0.2 * sc, 22, 22 * (g + 0.25), 22 * (b + 0.3), ADD_FRAME_GLOW);
    emitFlashSprite(x, y, z, 0.05, 0.8 * sc, 1.1 * sc, 0.4 * r, 0.4 * g, 0.4 * b, ADD_FRAME_GLOW);

    const streakIdx = addPool.emit(
      x + tmpDir.x * 0.4 * sc,
      y + tmpDir.y * 0.4 * sc,
      z + tmpDir.z * 0.4 * sc,
      -tmpDir.x,
      -tmpDir.y,
      -tmpDir.z,
      0.04,
      0.11 * sc,
      0.14 * sc,
    );
    if (streakIdx >= 0) {
      addPool.mode[streakIdx] = 1;
      addPool.frame[streakIdx] = ADD_FRAME_MUZZLE_STREAK;
      addPool.stretch[streakIdx] = 0.9 * sc;
      addPool.r[streakIdx] = 18 * r;
      addPool.g[streakIdx] = 18 * g;
      addPool.b[streakIdx] = 18 * b;
      addPool.fout[streakIdx] = 0.3;
    }

    for (let i = 0; i < 3; i++) {
      sampleCone(tmpDir, 0.25, tmpConeVec);
      const speed = randRange(8, 22);
      emitSpark(x, y, z, tmpConeVec.x * speed, tmpConeVec.y * speed, tmpConeVec.z * speed, randRange(0.08, 0.22), 0.012, 30, 18, 7, 0);
    }
    emitSmokePuff(x + tmpDir.x * 0.2, y + tmpDir.y * 0.2, z + tmpDir.z * 0.2, tmpDir.x * 1.5, tmpDir.y * 1.5 + 0.2, tmpDir.z * 1.5, randRange(0.5, 0.9), 0.08 * sc, 0.45 * sc, 0.5, 0.5, 0.52, 0.16, 1, 3, 0.3, 0.8, -1);
    tmpRayPos.copy(pos).addScaledVector(tmpDir, 0.25);
    flashLight(tmpRayPos, 0xffb060, 16 * sc, 7 * sc, 0.05);
  }

  function shell(pos: THREE.Vector3, vel: THREE.Vector3): void {
    shells.add(pos, vel);
  }

  const explosionPayload = { pos: new THREE.Vector3(), size: 1 };
  const emitters: PersistentEmitter[] = [];
  for (let i = 0; i < 24; i++) {
    const slot: PersistentEmitter = {
      active: false,
      kind: 'steam',
      pos: new THREE.Vector3(),
      acc: 0,
      acc2: 0,
      ttl: Infinity,
      scale: 1,
      shade: 1,
      t: 0,
      light: null,
      drop: -1,
      stop: () => {
        slot.active = false;
        if (slot.light) {
          slot.light.release();
          slot.light = null;
        }
      },
      setPos: (p: THREE.Vector3) => {
        slot.pos.copy(p);
      },
    };
    emitters.push(slot);
  }
  const noopEmitter: PersistentEmitter = {
    active: false,
    kind: 'steam',
    pos: new THREE.Vector3(),
    acc: 0,
    acc2: 0,
    ttl: 0,
    scale: 1,
    shade: 1,
    t: 0,
    light: null,
    drop: -1,
    stop() {},
    setPos() {},
  };

  function spawnEmitter(
    x: number,
    y: number,
    z: number,
    kind: string,
    ttl: number,
    scale: number,
    shade: number | undefined,
  ): PersistentEmitter {
    let slot: PersistentEmitter | null = null;
    for (let i = 0; i < emitters.length; i++) {
      if (!emitters[i].active) {
        slot = emitters[i];
        break;
      }
    }
    if (!slot) return noopEmitter;
    slot.active = true;
    slot.kind = kind;
    slot.pos.set(x, y, z);
    slot.acc = 0;
    slot.acc2 = 0;
    slot.ttl = ttl;
    slot.scale = scale;
    slot.t = 0;
    slot.drop = -1;
    slot.shade = shade === undefined ? sunVisibilityAt(slot.pos, null) : shade;
    if (kind === 'fire') {
      const pool = lightPool();
      slot.light = pool?.acquire ? pool.acquire() : null;
      if (slot.light) {
        slot.light.light.color.set(0xff8a30);
        slot.light.light.distance = 9;
        slot.light.light.position.set(x, y + 0.5, z);
      }
    }
    return slot;
  }

  function addEmitter(pos: THREE.Vector3, kind = 'steam', opts: { ttl?: number; scale?: number } = {}): PersistentEmitter {
    return spawnEmitter(pos.x, pos.y, pos.z, kind, opts.ttl || Infinity, opts.scale || 1, undefined);
  }

  function explosion(pos: THREE.Vector3, size = 1): void {
    const sc = Math.max(0.4, Math.min(size, 4));
    const x = pos.x;
    const y = pos.y;
    const z = pos.z;
    const rootSc = Math.sqrt(sc);
    const groundY = floorBelow(pos);
    const nearGround = y - groundY < 1.4 * sc;
    const shade = sunVisibilityAt(pos, UP);

    tmpRayPos.set(x, y + 0.4, z);
    flashLight(tmpRayPos, 0xffe2b0, 320 * sc, 10 + 9 * sc, 0.08);
    flashLight(tmpRayPos, 0xff8a30, 55 * sc, 8 + 6 * sc, 0.45);

    const coreY = y + 0.35 * sc;
    emitFlashSprite(x, coreY, z, 0.055, 1.5 * sc, 2.3 * sc, 16, 13.5, 9.5, ADD_FRAME_GLOW);
    emitFlashSprite(x, coreY, z, 0.05, 2.6 * sc, 4.2 * sc, 7, 5, 2.4, ADD_FRAME_STARBURST_A + ((rnd() * 2) | 0));
    emitFlashSprite(x, coreY, z, 0.3, 3.5 * sc, 5.5 * sc, 0.35, 0.2, 0.08, ADD_FRAME_GLOW);

    const fireLobes = Math.round(13 + 5 * sc);
    for (let i = 0; i < fireLobes; i++) {
      sampleCone(UP, 1.6, tmpConeVec);
      if (nearGround && tmpConeVec.y < -0.1) tmpConeVec.y = -tmpConeVec.y * 0.5;
      const speed = randRange(2.2, 7.5) * rootSc;
      const cJitter = randRange(0.7, 1.15);
      const idx = litPool.emit(
        x + tmpConeVec.x * 0.3 * sc,
        coreY + tmpConeVec.y * 0.3 * sc,
        z + tmpConeVec.z * 0.3 * sc,
        tmpConeVec.x * speed,
        tmpConeVec.y * speed + 1.4,
        tmpConeVec.z * speed,
        randRange(0.55, 1.05),
        0.85 * sc,
        randRange(1.8, 2.7) * sc,
      );
      if (idx >= 0) {
        litPool.frame[idx] = i % 4 === 0 ? 7 : (rnd() * 6) | 0;
        litPool.ramp[idx] = 2;
        litPool.r[idx] = 5.8 * cJitter;
        litPool.g[idx] = 2.4 * cJitter;
        litPool.b[idx] = 0.5 * cJitter;
        litPool.a[idx] = 0.96;
        litPool.shade[idx] = 2 + shade;
        litPool.drag[idx] = 4;
        litPool.grav[idx] = -2.6;
        litPool.wind[idx] = 0.6;
        litPool.turb[idx] = 1.5;
        litPool.rot[idx] = rnd() * 6.283;
        litPool.rotv[idx] = (rnd() - 0.5) * 2.5;
        litPool.sk[idx] = 3;
        litPool.fin[idx] = 0;
        litPool.fout[idx] = 0.6;
      }
    }

    for (let i = 0; i < 5; i++) {
      sampleCone(UP, 1.4, tmpConeVec);
      const speed = randRange(2, 5) * rootSc;
      const idx = addPool.emit(
        x + tmpConeVec.x * 0.3 * sc,
        coreY + tmpConeVec.y * 0.3 * sc,
        z + tmpConeVec.z * 0.3 * sc,
        tmpConeVec.x * speed,
        Math.abs(tmpConeVec.y) * speed + 1.2,
        tmpConeVec.z * speed,
        randRange(0.3, 0.55),
        0.6 * sc,
        randRange(1.2, 1.8) * sc,
      );
      if (idx >= 0) {
        addPool.frame[idx] = ADD_FRAME_FIRE_LOBE;
        addPool.ramp[idx] = 2;
        addPool.r[idx] = 2.4;
        addPool.g[idx] = 1.1;
        addPool.b[idx] = 0.3;
        addPool.drag[idx] = 4;
        addPool.grav[idx] = -2.5;
        addPool.rot[idx] = rnd() * 6.283;
        addPool.sk[idx] = 3;
        addPool.fout[idx] = 0.4;
      }
    }

    const smokeCount = Math.round(11 + 5 * sc);
    for (let i = 0; i < smokeCount; i++) {
      const outer = i % 2 === 0;
      sampleCone(UP, 1.4, tmpConeVec);
      if (nearGround && tmpConeVec.y < 0) tmpConeVec.y = -tmpConeVec.y * 0.4;
      const speed = (outer ? randRange(4.5, 9) : randRange(1.5, 5)) * rootSc;
      const gray = randRange(0.04, 0.1);
      const rOff = outer ? 0.75 : 0.3;
      const idx = emitSmokePuff(
        x + tmpConeVec.x * rOff * sc,
        coreY + tmpConeVec.y * rOff * sc,
        z + tmpConeVec.z * rOff * sc,
        tmpConeVec.x * speed,
        tmpConeVec.y * speed + 0.8,
        tmpConeVec.z * speed,
        randRange(2.8, 4.8),
        (outer ? 0.8 : 1.2) * sc,
        randRange(2.6, 4.2) * sc,
        gray,
        gray * 0.95,
        gray * 0.9,
        outer ? 0.7 : 0.8,
        shade,
        3.4,
        randRange(0.8, 1.7),
        1,
        i % 3 === 0 ? 7 : -1,
      );
      if (idx >= 0) {
        litPool.fin[idx] = outer ? 0.025 : 0.16;
        litPool.fout[idx] = 0.35;
        litPool.turb[idx] = 1.2;
      }
    }

    spawnEmitter(x, y + 0.3 * sc, z, 'smolder', 1.3 + 0.3 * sc, sc, shade);

    const sparkCount = Math.min(90, Math.round(34 * sc));
    for (let i = 0; i < sparkCount; i++) {
      sampleCone(UP, 1.5, tmpConeVec);
      if (nearGround && tmpConeVec.y < 0) tmpConeVec.y = -tmpConeVec.y;
      const speed = randRange(6, 26) * rootSc;
      const idx = emitSpark(
        x,
        y + 0.05,
        z,
        tmpConeVec.x * speed,
        tmpConeVec.y * speed,
        tmpConeVec.z * speed,
        randRange(0.5, 1.5),
        randRange(0.014, 0.028),
        40,
        23,
        8,
        FLAG_BOUNCE,
      );
      if (idx >= 0) {
        addPool.drag[idx] = 1.4;
        addPool.stretch[idx] = 0.035;
      }
    }

    for (let i = 0; i < 10 * sc; i++) {
      sampleCone(UP, 1.2, tmpConeVec);
      const speed = randRange(1, 5);
      const idx = addPool.emit(
        x,
        y + 0.3,
        z,
        tmpConeVec.x * speed,
        Math.abs(tmpConeVec.y) * speed + 1,
        tmpConeVec.z * speed,
        randRange(1.4, 3),
        0.035,
        0.02,
      );
      if (idx >= 0) {
        addPool.frame[idx] = ADD_FRAME_GLOW;
        addPool.ramp[idx] = 3;
        addPool.r[idx] = 9;
        addPool.g[idx] = 4;
        addPool.b[idx] = 1;
        addPool.drag[idx] = 1.2;
        addPool.grav[idx] = 0.6;
        addPool.turb[idx] = 3;
        addPool.wind[idx] = 1;
        addPool.fout[idx] = 0.5;
      }
    }

    if (nearGround) {
      const ringY = groundY + 0.015;
      emitGroundRing(x, ringY, z, 0.32, 0.6 * sc, 9 * sc, 1.6, 1.2, 0.75);
      const skirtCount = Math.round(12 + 3 * sc);
      for (let i = 0; i < skirtCount; i++) {
        const ang = ((i + rnd()) / skirtCount) * 6.283;
        const speed = randRange(5, 10) * rootSc;
        const gray = randRange(0.42, 0.55);
        const idx = emitSmokePuff(
          x + Math.cos(ang) * 0.4 * sc,
          ringY + 0.2,
          z + Math.sin(ang) * 0.4 * sc,
          Math.cos(ang) * speed,
          randRange(0.2, 0.9),
          Math.sin(ang) * speed,
          randRange(1.2, 2.2),
          0.4 * sc,
          randRange(1.2, 1.9) * sc,
          gray,
          gray * 0.96,
          gray * 0.9,
          0.26,
          shade,
          3,
          0.15,
          0.7,
          -1,
        );
        if (idx >= 0) litPool.fin[idx] = 0.1;
      }
      tmpImpactPos.set(x, groundY, z);
      decals.add(tmpImpactPos, UP, 'scorch', 2.3 * sc, 1, 0.92);
    }

    tmpImpactPos.set(x, Math.max(y, groundY + 0.1), z);
    emitDebrisBurst(tmpImpactPos, UP, Math.round(13 + 6 * sc), 4, 13 * rootSc, 0.04, 0.13, 0.025, 0.08, 0.04, 0.13, 0.07, 0.066, 0.062, 1.1, groundY);
    explosionPayload.pos.copy(pos);
    explosionPayload.size = size;
    ctx.events.emit('explosion', explosionPayload);
  }

  function stepEmitters(dt: number): void {
    for (let i = 0; i < emitters.length; i++) {
      const em = emitters[i];
      if (!em.active) continue;
      em.t += dt;
      if (em.t > em.ttl) {
        em.stop();
        continue;
      }
      const x = em.pos.x;
      const y = em.pos.y;
      const z = em.pos.z;
      const sc = em.scale;

      if (em.kind === 'steam') {
        em.acc += dt * 13;
        while (em.acc > 1) {
          em.acc -= 1;
          const idx = emitSmokePuff(
            x + (rnd() - 0.5) * 0.08,
            y,
            z + (rnd() - 0.5) * 0.08,
            (rnd() - 0.5) * 0.4,
            randRange(1.4, 2.4),
            (rnd() - 0.5) * 0.4,
            randRange(1.8, 3),
            0.12 * sc,
            randRange(0.8, 1.3) * sc,
            0.8,
            0.82,
            0.85,
            0.2,
            em.shade,
            1.3,
            0.5,
            1,
            -1,
          );
          if (idx >= 0) {
            litPool.fin[idx] = 0.12;
            litPool.turb[idx] = 0.9;
          }
        }
      } else if (em.kind === 'smolder') {
        em.acc += dt * 9 * (1 - em.t / em.ttl);
        while (em.acc > 1) {
          em.acc -= 1;
          const gray = randRange(0.05, 0.11);
          const idx = emitSmokePuff(
            x + (rnd() - 0.5) * 0.5 * sc,
            y,
            z + (rnd() - 0.5) * 0.5 * sc,
            (rnd() - 0.5) * 0.6,
            randRange(1.2, 2.4),
            (rnd() - 0.5) * 0.6,
            randRange(2.4, 3.8),
            0.5 * sc,
            randRange(1.6, 2.6) * sc,
            gray,
            gray,
            gray,
            0.6,
            em.shade,
            1,
            0.9,
            1,
            -1,
          );
          if (idx >= 0) {
            litPool.fin[idx] = 0.12;
            litPool.turb[idx] = 1;
          }
        }
      } else if (em.kind === 'embers') {
        em.acc += dt * 8;
        while (em.acc > 1) {
          em.acc -= 1;
          const idx = addPool.emit(
            x + (rnd() - 0.5) * 0.4 * sc,
            y,
            z + (rnd() - 0.5) * 0.4 * sc,
            (rnd() - 0.5) * 0.6,
            randRange(0.6, 1.8),
            (rnd() - 0.5) * 0.6,
            randRange(1.5, 3.2),
            randRange(0.02, 0.04),
            0.012,
          );
          if (idx >= 0) {
            addPool.frame[idx] = ADD_FRAME_GLOW;
            addPool.ramp[idx] = 3;
            addPool.r[idx] = 10;
            addPool.g[idx] = 4.2;
            addPool.b[idx] = 1;
            addPool.drag[idx] = 0.8;
            addPool.grav[idx] = -0.5;
            addPool.turb[idx] = 3.5;
            addPool.wind[idx] = 1;
            addPool.fout[idx] = 0.5;
          }
        }
      } else if (em.kind === 'fire') {
        em.acc += dt * 24;
        while (em.acc > 1) {
          em.acc -= 1;
          const idx = addPool.emit(
            x + (rnd() - 0.5) * 0.3 * sc,
            y + 0.1 * sc,
            z + (rnd() - 0.5) * 0.3 * sc,
            (rnd() - 0.5) * 0.5,
            randRange(1.2, 2.6) * sc,
            (rnd() - 0.5) * 0.5,
            randRange(0.35, 0.65),
            0.45 * sc,
            randRange(0.2, 0.35) * sc,
          );
          if (idx >= 0) {
            addPool.frame[idx] = ADD_FRAME_FIRE_LOBE;
            addPool.ramp[idx] = 2;
            addPool.r[idx] = 9;
            addPool.g[idx] = 5.5;
            addPool.b[idx] = 2.2;
            addPool.drag[idx] = 1;
            addPool.rot[idx] = rnd() * 6.283;
            addPool.rotv[idx] = (rnd() - 0.5) * 4;
            addPool.fin[idx] = 0.12;
            addPool.fout[idx] = 0.4;
            addPool.wind[idx] = 1;
            addPool.turb[idx] = 2;
          }
        }
        em.acc2 += dt * 4;
        while (em.acc2 > 1) {
          em.acc2 -= 1;
          const gray = randRange(0.05, 0.1);
          const sIdx = emitSmokePuff(
            x,
            y + 0.8 * sc,
            z,
            (rnd() - 0.5) * 0.4,
            randRange(1.2, 2),
            (rnd() - 0.5) * 0.4,
            randRange(2.2, 3.4),
            0.3 * sc,
            randRange(1.1, 1.8) * sc,
            gray,
            gray,
            gray,
            0.5,
            em.shade,
            0.9,
            0.8,
            1,
            -1,
          );
          if (sIdx >= 0) {
            litPool.fin[sIdx] = 0.2;
            litPool.turb[sIdx] = 1;
          }
          const eIdx = addPool.emit(
            x + (rnd() - 0.5) * 0.3,
            y + 0.3,
            z + (rnd() - 0.5) * 0.3,
            rnd() - 0.5,
            randRange(1.5, 3),
            rnd() - 0.5,
            randRange(1, 2.2),
            0.03,
            0.012,
          );
          if (eIdx >= 0) {
            addPool.frame[eIdx] = ADD_FRAME_GLOW;
            addPool.ramp[eIdx] = 3;
            addPool.r[eIdx] = 10;
            addPool.g[eIdx] = 4.2;
            addPool.b[eIdx] = 1;
            addPool.drag[eIdx] = 0.8;
            addPool.grav[eIdx] = -0.6;
            addPool.turb[eIdx] = 4;
            addPool.wind[eIdx] = 1;
          }
        }
        if (em.light) {
          em.light.light.intensity = (14 + 6 * Math.sin(em.t * 23) + 4 * Math.sin(em.t * 37.7)) * sc;
        }
      } else if (em.kind === 'drip') {
        em.acc += dt * 1.6;
        if (em.drop >= 0) {
          em.drop -= dt;
          if (em.drop < 0) {
            const sh = em.shade;
            emitGroundRing(x, 0.014, z, 0.8, 0.05, 0.55, 0.4 * sh + 0.14, 0.36 * sh + 0.16, 0.3 * sh + 0.18);
            for (let j = 0; j < 3; j++) {
              sampleCone(UP, 0.7, tmpConeVec);
              const idx = addPool.emit(
                x,
                0.03,
                z,
                tmpConeVec.x * 1.2,
                Math.abs(tmpConeVec.y) * 1.6,
                tmpConeVec.z * 1.2,
                0.35,
                0.012,
                0.008,
              );
              if (idx >= 0) {
                addPool.mode[idx] = 1;
                addPool.frame[idx] = ADD_FRAME_DROP;
                addPool.stretch[idx] = 0.012;
                addPool.grav[idx] = 9.81;
                addPool.r[idx] = 1.6 * sh + 0.3;
                addPool.g[idx] = 1.3 * sh + 0.4;
                addPool.b[idx] = 0.9 * sh + 0.5;
                addPool.flags[idx] = FLAG_DIE_GROUND;
              }
            }
          }
        }
        while (em.acc > 1) {
          em.acc -= 1 + rnd() * 0.6;
          const fallTime = Math.sqrt((2 * Math.max(y, 0.05)) / 9.81);
          const idx = addPool.emit(x, y, z, 0, -0.2, 0, fallTime + 0.05, 0.014, 0.014);
          if (idx >= 0) {
            addPool.mode[idx] = 1;
            addPool.frame[idx] = ADD_FRAME_DROP;
            addPool.stretch[idx] = 0.02;
            addPool.grav[idx] = 9.81;
            addPool.r[idx] = 1.4 * em.shade + 0.4;
            addPool.g[idx] = 1.2 * em.shade + 0.5;
            addPool.b[idx] = 0.9 * em.shade + 0.6;
            addPool.flags[idx] = FLAG_DIE_GROUND;
            addPool.fout[idx] = 0.98;
          }
          em.drop = fallTime;
        }
      }
    }
  }

  ctx.events.on('impact', (ev: unknown) => {
    const e = ev as { point?: THREE.Vector3; normal?: THREE.Vector3; surface?: string; dir?: THREE.Vector3; enemy?: unknown } | null;
    if (e?.point) impact(e.point, e.normal, e.surface, e.dir, e.enemy);
  });

  const isInPuddle = (x: number, z: number): boolean => {
    try {
      return !!ctx.ground?.isPuddle?.(x, z);
    } catch {
      return false;
    }
  };

  ctx.events.on('player:step', (ev: unknown) => {
    const e = ev as { pos?: THREE.Vector3; surface?: string; sprint?: boolean } | null;
    const pos = e?.pos || ctx.player?.pos;
    if (pos && (e?.surface === 'water' || isInPuddle(pos.x, pos.z))) {
      tmpImpactPos.set(pos.x, Math.max(0, pos.y), pos.z);
      splash(tmpImpactPos, e?.sprint ? 0.55 : 0.4);
    }
  });

  ctx.events.on('player:land', (ev: unknown) => {
    const e = ev as { surface?: string; speed?: number } | null;
    const pos = ctx.player?.pos;
    if (!pos) return;
    tmpImpactPos.set(pos.x, Math.max(0, pos.y), pos.z);
    if (e?.surface === 'water' || isInPuddle(pos.x, pos.z)) {
      splash(tmpImpactPos, 0.9);
    } else if (e && (e.speed ?? 0) > 5) {
      const shade = sunVisibilityAt(tmpImpactPos, UP);
      for (let i = 0; i < 6; i++) {
        const ang = rnd() * 6.283;
        emitSmokePuff(
          tmpImpactPos.x + Math.cos(ang) * 0.2,
          tmpImpactPos.y + 0.08,
          tmpImpactPos.z + Math.sin(ang) * 0.2,
          Math.cos(ang) * 1.6,
          0.3,
          Math.sin(ang) * 1.6,
          randRange(0.7, 1.2),
          0.15,
          randRange(0.5, 0.8),
          0.45,
          0.44,
          0.42,
          0.22,
          shade,
          3,
          0.1,
          0.8,
          -1,
        );
      }
    }
  });

  function update(dt: number): void {
    const clampedDt = dt > 0 ? dt : 0;
    elapsed += clampedDt;
    stepEmitters(clampedDt);
    const camPos = ctx.camera ? ctx.camera.position : tmpRayPos.set(0, 0, 0);
    litBatch.begin();
    litPool.update(clampedDt, litBatch, camPos, wind, elapsed);
    litBatch.end();
    addBatch.begin();
    addPool.update(clampedDt, addBatch, camPos, wind, elapsed);
    tracers.update(clampedDt, addBatch, ADD_FRAME_MUZZLE_STREAK, ADD_FRAME_GLOW);
    addBatch.end();
    debrisPool.update(clampedDt);
    shells.update(clampedDt);
  }

  function clear(): void {
    litPool.clear();
    addPool.clear();
    tracers.clear();
    debrisPool.clear();
    shells.clear();
    decals.clear();
    for (const em of emitters) {
      if (em.active) em.stop();
    }
    litBatch.begin();
    litBatch.end();
    addBatch.begin();
    addBatch.end();
  }

  return {
    update,
    clear,
    muzzleFlash,
    tracer,
    impact,
    sparks,
    smoke,
    dust,
    explosion,
    shell,
    splash,
    addEmitter,
    debris,
    decal(pos: THREE.Vector3, normal?: THREE.Vector3, kind = 'bullet_concrete', size?: number) {
      tmpNormal.copy(normal || UP);
      decals.add(pos, tmpNormal, kind, size);
    },
    wind,
    root,
    stats() {
      return {
        lit: litPool.n,
        add: addPool.n,
        tracers: tracers.n,
        debris: debrisPool.live,
        drawCalls: 5,
      };
    },
  };
}

/** Isolated FX gallery (?show=fx&fxshow=all|impact|explosion|tracer). */
export function showcase(ctx: GameContext): ShowcaseResult {
  const fx = ctx.fx!;
  const mode = ctx.params.fxshow || 'all';
  const group = new THREE.Group();

  const addPanel = (geo: THREE.BufferGeometry, matName: string, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, ctx.mats.get(matName));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  addPanel(bevelBox(2.6, 2.2, 0.3, 0.02), 'concrete', -3.2, 1.1, 0);
  addPanel(bevelBox(2.2, 2, 0.08, 0.01), 'paint_blue', 0, 1, 0);
  addPanel(bevelBox(1.2, 1.2, 1.2, 0.015), 'wood_pallet', 3.2, 0.6, 0);
  ctx.scene.add(group);

  ctx.physics.addBox([-4.5, 0, -0.15], [-1.9, 2.2, 0.15], { surface: 'concrete' });
  ctx.physics.addBox([-1.1, 0, -0.04], [1.1, 2, 0.04], { surface: 'metal' });
  ctx.physics.addBox([2.6, 0, -0.6], [3.8, 1.2, 0.6], { surface: 'wood' });

  const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const muzzleL = v3(-6.5, 1.5, 7);
  const muzzleR = v3(6.5, 1.4, 7);
  const tracerOrigin = v3(5.2, 1.3, 3.2);
  const shellOrigin = v3(-4.6, 1.35, 4.2);
  const aimPt = v3(0, 0, 0);
  const shotDir = v3(0, 0, 0);
  const tmpPt = v3(0, 0, 0);
  const impactPayload = {
    point: v3(0, 0, 0),
    normal: v3(0, 1, 0),
    surface: 'concrete',
    dir: v3(0, 0, 0),
    enemy: null as unknown,
    from: 'player',
  };

  let shotIdx = 0;
  let burstIdx = 0;
  let boomIdx = 0;
  let impactTimer = 0;
  let tracerTimer = 0.2;
  let shellTimer = 0;
  let boomTimer = mode === 'explosion' ? 0.6 : 3.4;
  let warmedUp = false;

  const showImpact = mode === 'all' || mode === 'impact';
  const showExplosion = mode === 'all' || mode === 'explosion';
  const showTracer = mode === 'all' || mode === 'tracer';
  const boomPeriod = mode === 'explosion' ? 2.4 : 3.5;

  if (mode === 'all' || mode === 'impact') {
    fx.addEmitter(v3(-6.2, 0.05, -1.5), 'steam');
    fx.addEmitter(v3(5.6, 0, 1.6), 'fire');
    fx.addEmitter(v3(0.4, 2.6, 1.6), 'drip');
  }

  function fireShowcaseShot(kind: number): void {
    const origin = burstIdx++ % 2 ? muzzleR : muzzleL;
    impactPayload.enemy = null;
    impactPayload.from = 'player';
    if (kind === 5) {
      impactPayload.point.set(-1.5 + rnd() * 0.3, 2.5 + rnd() * 0.3, 0.8);
      impactPayload.normal.copy(origin).sub(impactPayload.point).normalize();
      impactPayload.surface = 'enemy';
      impactPayload.enemy = {};
      impactPayload.dir.copy(impactPayload.point).sub(origin).normalize();
      fx.tracer(origin, impactPayload.point);
      ctx.events.emit('impact', impactPayload);
      return;
    }

    if (kind === 0) aimPt.set(-3.2 + (rnd() - 0.5) * 2, 0.4 + rnd() * 1.5, 0);
    else if (kind === 1 || kind === 7) aimPt.set((rnd() - 0.5) * 1.8, 0.3 + rnd() * 1.5, 0);
    else if (kind === 2) aimPt.set(3.2 + (rnd() - 0.5) * 0.9, 0.2 + rnd() * 0.9, 0.6);
    else if (kind === 3) aimPt.set(-1.6 + (rnd() - 0.5) * 1.2, 0, 2.2 + rnd());
    else if (kind === 4) aimPt.set(1.5 + (rnd() - 0.5) * 0.8, 0, 2.6 + rnd() * 0.8);
    else aimPt.set(3.4 + (rnd() - 0.5), 0, 2.4 + rnd() * 0.6);

    shotDir.copy(aimPt).sub(origin).normalize();
    const hit = ctx.physics.raycast(origin, shotDir, 100);
    if (hit) {
      impactPayload.point.copy(hit.point);
      impactPayload.normal.copy(hit.normal);
      impactPayload.dir.copy(shotDir);
      impactPayload.surface = kind === 4 ? 'water' : kind === 6 ? 'dirt' : hit.surface;
      fx.tracer(origin, impactPayload.point);
      ctx.events.emit('impact', impactPayload);
    }
  }

  const holdMode = ctx.params.fxhold;
  const holdPos = v3(0, 1.3, 3);
  const holdDir = v3(1, 0, 0);

  function stepShowcase(dt: number): void {
    if (holdMode === 'muzzle') {
      fx.muzzleFlash(holdPos, holdDir, { scale: 1 });
      holdPos.x = 2.5;
      holdDir.set(-0.5, 0, 0.86);
      fx.muzzleFlash(holdPos, holdDir, { scale: 1.6 });
      holdPos.x = 0;
      holdDir.set(1, 0, 0);
    }
    if (showImpact) {
      impactTimer -= dt;
      while (impactTimer <= 0) {
        impactTimer += mode === 'impact' ? 0.09 : 0.13;
        fireShowcaseShot(shotIdx++ % 8);
      }
    }
    if (showTracer) {
      tracerTimer -= dt;
      if (tracerTimer <= 0) {
        tracerTimer += mode === 'tracer' ? 0.16 : 0.45;
        tmpPt.set(-5 + rnd() * 3, 1.2 + rnd() * 0.8, 6 + rnd() * 2);
        shotDir.copy(tmpPt).sub(tracerOrigin).normalize();
        fx.muzzleFlash(tracerOrigin, shotDir, { scale: 1 });
        fx.tracer(tracerOrigin, tmpPt, { color: 0xff4a22, speed: 120 });
        if (mode === 'tracer') {
          tmpPt.set(6, 1 + rnd() * 1.5, -6 - rnd() * 6);
          aimPt.set(-7, 1.6, 6.5);
          fx.tracer(aimPt, tmpPt, { speed: 200 });
        }
      }
      shellTimer -= dt;
      if (shellTimer <= 0) {
        shellTimer += 0.22;
        tmpPt.set(1.6 + rnd() * 0.8, 1.6 + rnd() * 0.8, 0.4 + (rnd() - 0.5) * 0.8);
        fx.shell(shellOrigin, tmpPt);
      }
    }
    if (showExplosion) {
      boomTimer -= dt;
      if (boomTimer <= 0) {
        boomTimer += boomPeriod;
        const boomSize = +(ctx.params.fxsize || 0) || 1 + (boomIdx++ % 3);
        tmpPt.set(mode === 'explosion' ? 0 : 7, 0.25, mode === 'explosion' ? 3.5 : -3.5);
        fx.explosion(tmpPt, boomSize);
      }
    }
  }

  let frozen = false;
  const origUpdate = fx.update;
  fx.update = (dt: number) => {
    if (!frozen) origUpdate(dt);
  };

  const win = window as unknown as { __setShot?: (arg?: { fxage?: number | string; fxsize?: number | string } | null) => void };
  const prevSetShot = win.__setShot;
  if (prevSetShot) {
    win.__setShot = (arg) => {
      if (arg && arg.fxage !== undefined) {
        fx.clear();
        tmpPt.set(0, 0.25, 3.5);
        fx.explosion(tmpPt, Number(arg.fxsize || 1.2));
        const targetAge = Number(arg.fxage);
        for (let t = 0; t < targetAge - 1e-6; t += 1 / 60) origUpdate(1 / 60);
        origUpdate(0);
        frozen = true;
      }
      prevSetShot(arg);
    };
  }

  return {
    cam: mode === 'explosion' ? [0, 2, 12.5] : [0.3, 1.6, 7.2],
    target: mode === 'explosion' ? [0, 2.2, 3.5] : [0.2, 1, 0],
    update(dt: number) {
      if (!warmedUp) {
        warmedUp = true;
        const prewarm = +(ctx.params.fxt || 0);
        for (let t = 0; t < prewarm; t += 1 / 30) {
          stepShowcase(1 / 30);
          fx.update(1 / 30);
        }
      }
      if (!frozen) stepShowcase(dt);
    },
  };
}

export { createFx as Cf, showcase as JR };
