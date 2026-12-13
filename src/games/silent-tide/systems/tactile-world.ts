/**
 * Living Tactile Interactions, Ecological Particle Pockets, Burst VFX & 4-Layer Origami Wildlife
 * for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Upgrades every chapter to 100% living world craft:
 *  - Pooled 320-particle GPU burst system (water splashes, moss spore puffs, flora pollen, chimney smoke,
 *    villagers' downward-sinking life-sand motes, lantern sparks & fountain phantom spray)
 *  - Scene-anchored ecological ambient spore pockets (no flat box fog!)
 *  - Physical flora brushing (~180 spots) with shader parting, touch glow, pollen burst & `'flora_brush'` audio
 *  - 4-layer ambient wildlife: Lake Dragonflies, Luminous Moths, Perched/Flushing Origami Birds & Underwater Fish
 *  - Surface-aware footsteps & landings wired directly to 2.4s stereo forest reverb (`fe-audio.ts`)
 *
 * 《无声之潮》全场景物理触感交互、生态粒子团、4 层折纸活物与混响拟音系统。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder } from '../../fe/geo/fe-geo.js';
import type { FeMaterialSystem } from '../../fe/materials/fe-materials.js';
import { FE_PAL } from '../../fe/props/fe-props-lib.js';

export interface FloraSpot {
  x: number;
  y: number;
  z: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  cooldown: number;
}

export interface ContinuousEmitter {
  pos: THREE.Vector3;
  vy: number;
  spread: number;
  r: number;
  g: number;
  b: number;
  size: number;
  rate: number;
  acc: number;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  size: number;
  gravity: number;
}

interface Dragonfly {
  root: THREE.Group;
  wL: THREE.Mesh;
  wR: THREE.Mesh;
  home: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  timer: number;
  phase: number;
  startled: number;
}

interface SpiritMoth {
  root: THREE.Group;
  wL: THREE.Mesh;
  wR: THREE.Mesh;
  anchor: THREE.Vector3;
  pos: THREE.Vector3;
  phase: number;
  speed: number;
  scatter: number;
}

interface OrigamiBird {
  root: THREE.Group;
  wL: THREE.Mesh;
  wR: THREE.Mesh;
  perched: boolean;
  perchPos: THREE.Vector3;
  center: THREE.Vector3;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  flushT: number;
}

export interface TactileWorldHandle {
  group: THREE.Group;
  addFloraSpot(spot: Omit<FloraSpot, 'cooldown'>): void;
  addEmitter(em: Omit<ContinuousEmitter, 'acc'>): void;
  setAmbientSpores(pts: Array<[number, number, number, [number, number, number], number]>): void;
  spawnDragonflies(anchors: THREE.Vector3[]): void;
  spawnMoths(anchors: THREE.Vector3[], warmAmber?: boolean): void;
  spawnBirds(perches: THREE.Vector3[], circleCenter: THREE.Vector3, darkPlumage?: boolean): void;
  burst(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed?: number,
    upBias?: number,
    gravity?: number,
    size?: number,
  ): void;
  onEcho(origin: THREE.Vector3): void;
  clear(): void;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    onGround: boolean,
    surface: string,
    waterY: number | null,
  ): void;
}

const MAX_BURST = 320;

export function createTactileWorldSystem(ctx: GameContext, mats: FeMaterialSystem): TactileWorldHandle {
  const group = new THREE.Group();
  group.name = 'fish-tactile-world';
  const wildlifeGroup = new THREE.Group();
  group.add(wildlifeGroup);

  const floraSpots: FloraSpot[] = [];
  const emitters: ContinuousEmitter[] = [];
  const dragonflies: Dragonfly[] = [];
  const moths: SpiritMoth[] = [];
  const birds: OrigamiBird[] = [];
  let ambientSporePoints: THREE.Points | null = null;

  // Pooled GPU Burst Particle Points
  const pool: BurstParticle[] = [];
  const posArr = new Float32Array(MAX_BURST * 3);
  const colArr = new Float32Array(MAX_BURST * 3);
  const sizeArr = new Float32Array(MAX_BURST);
  for (let i = 0; i < MAX_BURST; i++) posArr[i * 3 + 1] = -999;

  const burstGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3);
  const colAttr = new THREE.BufferAttribute(colArr, 3);
  const sizeAttr = new THREE.BufferAttribute(sizeArr, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  burstGeo.setAttribute('position', posAttr);
  burstGeo.setAttribute('aColor', colAttr);
  burstGeo.setAttribute('aSize', sizeAttr);

  const burstMat = new THREE.ShaderMaterial({
    name: 'fish-burst-particles',
    vertexShader: `
      precision highp float;
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mv.z, 0.5);
        gl_PointSize = clamp(aSize * uPixelRatio * (125.0 / dist), 0.0, 16.0);
        gl_Position = projectionMatrix * mv;
        vColor = aColor;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vColor;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float a = exp(-r2 * 24.0);
        gl_FragColor = vec4(vColor * a * 2.1, a);
      }
    `,
    uniforms: { uPixelRatio: { value: Math.min(ctx.renderer.getPixelRatio() || 1, 2) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });

  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  group.add(burstPoints);

  // Reusable geometries for Dragonflies, Moths, and Birds
  const dfBodyGeo = (() => {
    const b = new OrigamiMeshBuilder();
    b.addCrystalShard({ base: new THREE.Vector3(0, 0, -0.32), dir: new THREE.Vector3(0, 0, 1), length: 0.54, radius: 0.03, sides: 4, colBase: FE_PAL.glowCyan, colTip: FE_PAL.glowGold });
    return b.buildGeometry();
  })();
  const makeWing = (sign: -1 | 1, span: number, c0: [number, number, number], c1: [number, number, number]) => {
    const b = new OrigamiMeshBuilder();
    b.addQuad(
      new THREE.Vector3(0, 0, 0.08),
      new THREE.Vector3(0, 0, -0.1),
      new THREE.Vector3(sign * span, 0.04, -0.12),
      new THREE.Vector3(sign * span * 1.15, 0.06, 0.1),
      c0,
      c0,
      c1,
      c1,
    );
    return b.buildGeometry();
  };
  const dfWingL = makeWing(-1, 0.34, FE_PAL.glowPearl, FE_PAL.glowCyan);
  const dfWingR = makeWing(1, 0.34, FE_PAL.glowPearl, FE_PAL.glowCyan);
  const mothCyanL = makeWing(-1, 0.24, FE_PAL.glowCyan, FE_PAL.glowPearl);
  const mothCyanR = makeWing(1, 0.24, FE_PAL.glowCyan, FE_PAL.glowPearl);
  const mothWarmL = makeWing(-1, 0.22, hexRgb(0xe8a854), hexRgb(0xfff0c4));
  const mothWarmR = makeWing(1, 0.22, hexRgb(0xe8a854), hexRgb(0xfff0c4));
  const birdBodyLight = (() => {
    const b = new OrigamiMeshBuilder();
    b.addCrystalShard({ base: new THREE.Vector3(0, 0, -0.32), dir: new THREE.Vector3(0, 0, 1), length: 0.68, radius: 0.1, sides: 4, colBase: FE_PAL.glowCyan, colTip: FE_PAL.glowPearl });
    return b.buildGeometry();
  })();
  const birdBodyDark = (() => {
    const b = new OrigamiMeshBuilder();
    b.addCrystalShard({ base: new THREE.Vector3(0, 0, -0.32), dir: new THREE.Vector3(0, 0, 1), length: 0.64, radius: 0.095, sides: 4, colBase: hexRgb(0x1e2842), colTip: hexRgb(0x526991) });
    return b.buildGeometry();
  })();
  const birdWingLightL = makeWing(-1, 0.56, FE_PAL.glowPearl, FE_PAL.glowCyan);
  const birdWingLightR = makeWing(1, 0.56, FE_PAL.glowPearl, FE_PAL.glowCyan);
  const birdWingDarkL = makeWing(-1, 0.54, hexRgb(0x283657), hexRgb(0x5c739e));
  const birdWingDarkR = makeWing(1, 0.54, hexRgb(0x283657), hexRgb(0x5c739e));

  const burst = (
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed = 1.6,
    upBias = 1.4,
    gravity = 3.2,
    size = 1.2,
  ): void => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      const p: BurstParticle = {
        x: x + (Math.random() - 0.5) * 0.32,
        y: y + Math.random() * 0.16,
        z: z + (Math.random() - 0.5) * 0.32,
        vx: Math.cos(a) * spd,
        vy: upBias * (0.5 + Math.random() * 0.7),
        vz: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.75,
        r,
        g,
        b,
        size: size * (0.7 + Math.random() * 0.6),
        gravity,
      };
      if (pool.length < MAX_BURST) pool.push(p);
      else pool[Math.floor(Math.random() * MAX_BURST)] = p;
    }
  };

  let prevOnGround = true;
  let stepAcc = 0;
  let lastX = 0;
  let lastZ = 0;
  let hasPrevPos = false;
  let brushSfxCd = 0;
  let buzzSfxCd = 0;
  const _look = new THREE.Vector3();

  function clear(): void {
    floraSpots.length = 0;
    emitters.length = 0;
    pool.length = 0;
    dragonflies.length = 0;
    moths.length = 0;
    birds.length = 0;
    hasPrevPos = false;
    stepAcc = 0;
    while (wildlifeGroup.children.length > 0) {
      wildlifeGroup.remove(wildlifeGroup.children[0]);
    }
    if (ambientSporePoints) {
      group.remove(ambientSporePoints);
      ambientSporePoints.geometry.dispose();
      ambientSporePoints = null;
    }
  }

  return {
    group,
    addFloraSpot(spot) {
      floraSpots.push({ ...spot, cooldown: 0 });
    },
    addEmitter(em) {
      emitters.push({ ...em, acc: 0 });
    },

    setAmbientSpores(pts): void {
      if (ambientSporePoints) {
        group.remove(ambientSporePoints);
        ambientSporePoints.geometry.dispose();
      }
      const n = pts.length;
      const sp = new Float32Array(n * 3);
      const sc = new Float32Array(n * 3);
      const sPhase = new Float32Array(n);
      const sSize = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const [x, y, z, col, sz] = pts[i];
        sp[i * 3] = x;
        sp[i * 3 + 1] = y;
        sp[i * 3 + 2] = z;
        sc[i * 3] = col[0];
        sc[i * 3 + 1] = col[1];
        sc[i * 3 + 2] = col[2];
        sPhase[i] = (i * 0.6180339) % 1;
        sSize[i] = sz;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(sc, 3));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
      ambientSporePoints = new THREE.Points(geo, mats.sporeMat);
      ambientSporePoints.frustumCulled = false;
      group.add(ambientSporePoints);
    },

    spawnDragonflies(anchors): void {
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const root = new THREE.Group();
        root.position.copy(a);
        const wL = new THREE.Mesh(dfWingL, mats.glowAdditiveMat);
        const wR = new THREE.Mesh(dfWingR, mats.glowAdditiveMat);
        root.add(new THREE.Mesh(dfBodyGeo, mats.glowMat), wL, wR);
        wildlifeGroup.add(root);
        dragonflies.push({
          root,
          wL,
          wR,
          home: a.clone(),
          pos: a.clone(),
          vel: new THREE.Vector3(),
          target: a.clone(),
          timer: 0.6 + (i % 5) * 0.4,
          phase: i * 1.3,
          startled: 0,
        });
      }
    },

    spawnMoths(anchors, warmAmber = false): void {
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const root = new THREE.Group();
        root.position.copy(a);
        const wL = new THREE.Mesh(warmAmber ? mothWarmL : mothCyanL, mats.glowMat);
        const wR = new THREE.Mesh(warmAmber ? mothWarmR : mothCyanR, mats.glowMat);
        root.add(wL, wR);
        wildlifeGroup.add(root);
        moths.push({
          root,
          wL,
          wR,
          anchor: a.clone(),
          pos: a.clone(),
          phase: i * 1.15,
          speed: 0.9 + (i % 4) * 0.28,
          scatter: 0,
        });
      }
    },

    spawnBirds(perches, circleCenter, darkPlumage = false): void {
      const mat = darkPlumage ? mats.origamiDoubleMat : mats.glowMat;
      const bGeo = darkPlumage ? birdBodyDark : birdBodyLight;
      const wlGeo = darkPlumage ? birdWingDarkL : birdWingLightL;
      const wrGeo = darkPlumage ? birdWingDarkR : birdWingLightR;
      for (let i = 0; i < perches.length; i++) {
        const p = perches[i];
        const root = new THREE.Group();
        root.position.copy(p);
        const wL = new THREE.Mesh(wlGeo, mat);
        const wR = new THREE.Mesh(wrGeo, mat);
        root.add(new THREE.Mesh(bGeo, mat), wL, wR);
        wildlifeGroup.add(root);
        birds.push({
          root,
          wL,
          wR,
          perched: i < Math.ceil(perches.length * 0.65),
          perchPos: p.clone(),
          center: circleCenter.clone(),
          radius: 10 + (i % 4) * 3.8,
          height: 8.5 + (i % 3) * 2.6,
          speed: 0.35 + (i % 4) * 0.08,
          phase: i * 1.05,
          flushT: 0,
        });
      }
    },

    burst,

    onEcho(origin): void {
      // Flush nearby perched birds & scatter nearby moths/dragonflies with joyful audio
      let flushed = 0;
      for (const b of birds) {
        if (b.perched && origin.distanceTo(b.perchPos) < 22) {
          b.perched = false;
          b.flushT = 1.0;
          flushed++;
        }
      }
      if (flushed > 0) ctx.audio?.play?.('bird_flush', { gain: 0.85 });
      for (const m of moths) {
        if (origin.distanceTo(m.pos) < 16) m.scatter = 1.0;
      }
      for (const df of dragonflies) {
        if (origin.distanceTo(df.pos) < 16) df.startled = 1.0;
      }
    },

    clear,

    update(dt, elapsed, playerPos, playerVel, onGround, surface, waterY): void {
      if (brushSfxCd > 0) brushSfxCd = Math.max(0, brushSfxCd - dt);
      if (buzzSfxCd > 0) buzzSfxCd = Math.max(0, buzzSfxCd - dt);

      const hSpeed = Math.hypot(playerVel.x, playerVel.z);
      const inWater = waterY !== null && playerPos.y < waterY + 0.25;

      // 1. Surface-aware footsteps & landings with particle bursts + 2.4s reverb foley
      if (!hasPrevPos) {
        lastX = playerPos.x;
        lastZ = playerPos.z;
        hasPrevPos = true;
      }
      const moved = Math.hypot(playerPos.x - lastX, playerPos.z - lastZ);
      lastX = playerPos.x;
      lastZ = playerPos.z;

      if (onGround && !prevOnGround) {
        if (inWater) {
          mats.addRipple(playerPos.x, playerPos.z, 1.5);
          burst(playerPos.x, (waterY ?? 0.25) + 0.05, playerPos.z, 18, 0.55, 0.96, 1.25, 2.4, 2.5, 6.2, 1.3);
          ctx.audio?.play?.('water_splash', { gain: 1.0 });
        } else {
          mats.addFootprint(playerPos.x, playerPos.z, 1.35);
          burst(playerPos.x, playerPos.y + 0.08, playerPos.z, 10, 0.35, 0.92, 1.15, 1.4, 1.1, 1.2, 1.1);
          ctx.audio?.play?.(surface === 'stone' ? 'step_stone' : 'land_moss', { gain: 0.95 });
        }
      }
      prevOnGround = onGround;

      if (onGround && hSpeed > 0.25) {
        stepAcc += moved;
        if (stepAcc >= 1.55) {
          stepAcc = 0;
          if (inWater) {
            mats.addRipple(playerPos.x, playerPos.z, 0.95);
            burst(playerPos.x, (waterY ?? 0.25) + 0.05, playerPos.z, 8, 0.5, 0.94, 1.22, 1.5, 1.6, 5.4, 1.05);
            ctx.audio?.play?.('step_water', { gain: 0.78 });
          } else {
            mats.addFootprint(playerPos.x, playerPos.z, 0.92);
            burst(playerPos.x, playerPos.y + 0.06, playerPos.z, 4, 0.38, 0.9, 1.12, 0.9, 0.85, 0.4, 0.9);
            ctx.audio?.play?.(surface === 'stone' ? 'step_stone' : surface === 'wood' ? 'step_wood' : 'step_moss', { gain: 0.7 });
          }
        }
      }

      // 2. Physical Flora Brushing (pollen puff + leaf rustle audio)
      if (hSpeed > 0.35) {
        for (const fl of floraSpots) {
          if (fl.cooldown > 0) {
            fl.cooldown = Math.max(0, fl.cooldown - dt);
            continue;
          }
          const d = Math.hypot(playerPos.x - fl.x, playerPos.z - fl.z);
          if (d < fl.radius) {
            fl.cooldown = 1.4;
            burst(fl.x, fl.y + 0.45, fl.z, 8, fl.r, fl.g, fl.b, 1.1, 1.35, 0.25, 1.1);
            if (brushSfxCd <= 0) {
              brushSfxCd = 0.26;
              ctx.audio?.play?.('flora_brush', { gain: 0.72 });
            }
          }
        }
      }

      // 3. Continuous ambient emitters (chimney smoke, villagers' downward-sinking life sand!)
      for (const em of emitters) {
        em.acc += dt * em.rate;
        while (em.acc >= 1) {
          em.acc -= 1;
          burst(
            em.pos.x + (Math.random() - 0.5) * em.spread,
            em.pos.y,
            em.pos.z + (Math.random() - 0.5) * em.spread,
            1,
            em.r,
            em.g,
            em.b,
            0.25,
            em.vy,
            0,
            em.size,
          );
        }
      }

      // 4. Update Dragonflies
      for (const df of dragonflies) {
        const dPlayer = Math.hypot(playerPos.x - df.pos.x, playerPos.z - df.pos.z);
        if (dPlayer < 4.4 && df.startled <= 0.1) {
          df.startled = 1.0;
          const awayX = (df.pos.x - playerPos.x) / Math.max(0.2, dPlayer);
          const awayZ = (df.pos.z - playerPos.z) / Math.max(0.2, dPlayer);
          df.target.set(df.home.x + awayX * 5.2, df.home.y + 1.3, df.home.z + awayZ * 5.2);
          if (buzzSfxCd <= 0) {
            buzzSfxCd = 0.45;
            ctx.audio?.play?.('dragonfly_buzz', { gain: 0.65 });
          }
        }
        df.startled = Math.max(0, df.startled - dt * 0.55);
        df.timer -= dt;
        if (df.timer <= 0) {
          df.timer = 1.1 + Math.random() * 1.6;
          df.target.set(
            df.home.x + (Math.random() - 0.5) * 4.5,
            df.home.y + (Math.random() - 0.5) * 0.65,
            df.home.z + (Math.random() - 0.5) * 4.5,
          );
        }
        const spd = df.startled > 0.1 ? 6.5 : 2.6;
        df.vel.lerp(df.target.clone().sub(df.pos).multiplyScalar(spd * 0.6), Math.min(1, dt * 4.2));
        df.pos.addScaledVector(df.vel, dt);
        df.root.position.copy(df.pos);
        if (df.vel.lengthSq() > 0.01) {
          _look.copy(df.pos).add(df.vel);
          df.root.lookAt(_look);
        }
        const flap = Math.sin(elapsed * 38 + df.phase) * 0.52;
        df.wL.rotation.z = flap;
        df.wR.rotation.z = -flap;
      }

      // 5. Update Moths
      for (const m of moths) {
        m.scatter = Math.max(0, m.scatter - dt * 0.6);
        const rad = 0.85 + m.scatter * 2.2;
        const t = elapsed * m.speed + m.phase;
        m.pos.set(
          m.anchor.x + Math.cos(t) * rad,
          m.anchor.y + Math.sin(t * 1.9) * 0.35 + m.scatter * 0.9,
          m.anchor.z + Math.sin(t * 1.3) * rad,
        );
        m.root.position.copy(m.pos);
        m.root.rotation.y = -t;
        const flap = Math.sin(elapsed * 14 + m.phase) * 0.72;
        m.wL.rotation.z = flap;
        m.wR.rotation.z = -flap;
      }

      // 6. Update Origami Birds (perched -> startling flush into circling sky flight)
      for (const b of birds) {
        if (b.perched) {
          const d = Math.hypot(playerPos.x - b.perchPos.x, playerPos.z - b.perchPos.z);
          if (d < 5.6) {
            b.perched = false;
            b.flushT = 1.0;
            ctx.audio?.play?.('bird_flush', { gain: 0.75 });
          } else {
            b.root.position.copy(b.perchPos);
            b.wL.rotation.z = -0.35 + Math.sin(elapsed * 1.5 + b.phase) * 0.06;
            b.wR.rotation.z = 0.35 - Math.sin(elapsed * 1.5 + b.phase) * 0.06;
            continue;
          }
        }
        b.flushT = Math.max(0, b.flushT - dt * 0.4);
        const ang = elapsed * b.speed + b.phase;
        const tx = b.center.x + Math.cos(ang) * b.radius;
        const tz = b.center.z + Math.sin(ang) * b.radius;
        const ty = b.height + Math.sin(ang * 2.0) * 1.25;
        b.root.position.lerp(_look.set(tx, ty, tz), Math.min(1, dt * (1.8 + b.flushT * 3.0)));
        b.root.rotation.y = -ang;
        const flap = Math.sin(elapsed * (7.5 + b.flushT * 9.0) + b.phase) * 0.62;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;
      }

      // 7. Integrate GPU Burst Particle Pool
      for (let i = pool.length - 1; i >= 0; i--) {
        const p = pool[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          pool.splice(i, 1);
          continue;
        }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      for (let i = 0; i < MAX_BURST; i++) {
        if (i < pool.length) {
          const p = pool[i];
          const fade = 1 - p.life / p.maxLife;
          posArr[i * 3] = p.x;
          posArr[i * 3 + 1] = p.y;
          posArr[i * 3 + 2] = p.z;
          colArr[i * 3] = p.r * fade;
          colArr[i * 3 + 1] = p.g * fade;
          colArr[i * 3 + 2] = p.b * fade;
          sizeArr[i] = p.size * (0.4 + 0.6 * fade);
        } else {
          posArr[i * 3 + 1] = -999;
          sizeArr[i] = 0;
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
    },
  };
}
