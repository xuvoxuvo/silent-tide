/**
 * Tactile Living Forest Interactions for LUMENWOOD · 萤林:
 *  1. Strong physical water waves + continuous wading wake + big jump/land splashes + water foley
 *  2. Surface-aware footsteps & landings (glowing moss footprints + rising spore puffs, hollow log timber knocks,
 *     wet stone clicks, brook water sloshes & bubbling droplets)
 *  3. Physical flora brush detection (~240 recorded flora clusters): elastic shader parting + touch bioluminescence
 *     + pollen/dewdrop particle bursts + leafy rustle & crystalline dewdrop chimes
 *  4. Cascading harmonic Singing Resonance awakening (blooming buds + chimes, rune arch & totems, flushing perched
 *     birds + wing-flaps/trill, firefly aura gathering, sky aurora pulse)
 *  5. Canopy pine needle shedding on sprint/sing & Silent Ones watchpost proximity dread tension
 *
 * 萤林物理级环境触感交互中枢。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import type { FeMaterialSystem } from '../materials/fe-materials.js';
import type { FeLandmarksHandle } from './fe-landmarks.js';
import { brookCenterX, brookHalfWidth, WATER_Y } from './fe-terrain.js';

export interface FloraClusterSpot {
  x: number;
  y: number;
  z: number;
  radius: number;
  glowing: boolean;
  r: number;
  g: number;
  b: number;
  cooldown: number;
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

interface ScheduledEcho {
  delay: number;
  onFire: () => void;
}

export interface FeInteractionStats {
  ripples: number;
  footprints: number;
  floraBrushes: number;
  awakenedBuds: number;
  flushedBirds: number;
  singCount: number;
}

export interface FeInteractionsHandle {
  group: THREE.Group;
  stats: FeInteractionStats;
  triggerSing(origin: THREE.Vector3): void;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    onGround: boolean,
  ): void;
}

const MAX_BURST = 260;
const ECHO_PITCHES = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0];

export function createFeInteractions(
  ctx: GameContext,
  mats: FeMaterialSystem,
  landmarks: FeLandmarksHandle,
  pinePositions: ReadonlyArray<THREE.Vector3>,
  floraSpots: FloraClusterSpot[],
  steppingStones: ReadonlyArray<THREE.Vector3>,
  logBridgeStart: THREE.Vector3,
  logBridgeEnd: THREE.Vector3,
): FeInteractionsHandle {
  const group = new THREE.Group();
  group.name = 'fe-interactions';

  const stats: FeInteractionStats = {
    ripples: 0,
    footprints: 0,
    floraBrushes: 0,
    awakenedBuds: 0,
    flushedBirds: 0,
    singCount: 0,
  };

  // Pooled splash droplets, moss spore puffs, flora pollen & canopy needles
  const pool: BurstParticle[] = [];
  const posArr = new Float32Array(MAX_BURST * 3);
  const colArr = new Float32Array(MAX_BURST * 3);
  const sizeArr = new Float32Array(MAX_BURST);
  for (let i = 0; i < MAX_BURST; i++) {
    posArr[i * 3 + 1] = -999;
    sizeArr[i] = 0;
  }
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
    name: 'fe-burst-particles',
    vertexShader: `
      precision highp float;
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mv.z, 0.5);
        gl_PointSize = clamp(aSize * uPixelRatio * (120.0 / dist), 0.0, 15.0);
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
        float a = exp(-r2 * 26.0);
        gl_FragColor = vec4(vColor * a * 2.0, a);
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

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    count: number,
    opts: { speedY: number; spread: number; r: number; g: number; b: number; size: number; life: number; gravity?: number },
  ): void => {
    const grav = opts.gravity ?? (opts.speedY > 0 ? 4.4 : 0.4);
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_BURST) pool.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.25 + Math.random() * 0.75) * opts.spread;
      pool.push({
        x: x + (Math.random() - 0.5) * 0.28,
        y,
        z: z + (Math.random() - 0.5) * 0.28,
        vx: Math.cos(ang) * spd,
        vy: opts.speedY * (0.55 + Math.random() * 0.75),
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: opts.life * (0.75 + Math.random() * 0.5),
        r: opts.r,
        g: opts.g,
        b: opts.b,
        size: opts.size * (0.7 + Math.random() * 0.6),
        gravity: grav,
      });
    }
  };

  // Detect exact tactile surface under player feet
  const detectSurface = (pos: THREE.Vector3): 'water' | 'wood' | 'stone' | 'moss' => {
    // Check Fallen Hollow Log Bridge deck
    const vx = logBridgeEnd.x - logBridgeStart.x;
    const vz = logBridgeEnd.z - logBridgeStart.z;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, ((pos.x - logBridgeStart.x) * vx + (pos.z - logBridgeStart.z) * vz) / lenSq)) : 0;
    const lx = logBridgeStart.x + t * vx;
    const lz = logBridgeStart.z + t * vz;
    if (Math.hypot(pos.x - lx, pos.z - lz) < 0.85 && pos.y > WATER_Y + 0.35) return 'wood';

    // Check stepping stones
    for (const s of steppingStones) {
      if (Math.hypot(pos.x - s.x, pos.z - s.z) < 0.7 && pos.y >= s.y - 0.12) return 'stone';
    }

    // Check shallow wading brook channel
    if (pos.z > -19 && pos.z < 16.5) {
      const bx = brookCenterX(pos.z);
      const bw = brookHalfWidth(pos.z);
      if (Math.abs(pos.x - bx) < bw && pos.y <= WATER_Y + 0.28) return 'water';
    }

    return 'moss';
  };

  // Seed 2 gentle ambient ripples on boot so brook surface is immediately alive
  mats.addRipple(brookCenterX(4.8) + 0.3, 4.8, 0.85);
  mats.addRipple(brookCenterX(9.2) - 0.4, 9.2, 0.78);
  stats.ripples += 2;

  const echoes: ScheduledEcho[] = [];
  const lastStepPos = new THREE.Vector3(999, 0, 999);
  const prevPos = new THREE.Vector3(0, 2, 25);
  let strideAccum = 0;
  let wasOnGround = true;
  let peakFallVel = 0;
  let inWaterSmooth = 0;
  let waterWakeTimer = 0;
  let ambientDropTimer = 1.8;
  let shedCooldown = 0;
  let brushAudioCooldown = 0;
  let threatSmooth = 0;

  const triggerStepFeedback = (pos: THREE.Vector3, surface: 'water' | 'wood' | 'stone' | 'moss', heavy: boolean): void => {
    const scale = heavy ? 1.45 : 1.0;
    if (surface === 'water') {
      mats.addRipple(pos.x, pos.z, heavy ? 1.55 : 1.25);
      if (heavy) {
        // Double concentric splash ring on water jump landing!
        mats.addRipple(pos.x + 0.18, pos.z - 0.14, 1.15);
        stats.ripples++;
      }
      stats.ripples++;
      ctx.audio?.play?.(heavy ? 'land_water' : 'step_water', { gain: scale });
      spawnBurst(pos.x, WATER_Y + 0.05, pos.z, heavy ? 28 : 16, {
        speedY: heavy ? 2.8 : 1.95,
        spread: heavy ? 2.1 : 1.35,
        r: 0.45,
        g: 0.98,
        b: 1.25,
        size: heavy ? 1.2 : 0.95,
        life: 0.95,
        gravity: 6.2,
      });
    } else if (surface === 'wood') {
      ctx.audio?.play?.(heavy ? 'land_wood' : 'step_wood', { gain: scale });
      spawnBurst(pos.x, pos.y - 0.1, pos.z, heavy ? 14 : 6, {
        speedY: 0.4,
        spread: 1.0,
        r: 0.28,
        g: 0.92,
        b: 1.05,
        size: 0.85,
        life: 1.1,
        gravity: 1.8,
      });
    } else if (surface === 'stone') {
      ctx.audio?.play?.(heavy ? 'land_stone' : 'step_stone', { gain: scale });
      spawnBurst(pos.x, pos.y + 0.04, pos.z, heavy ? 12 : 5, {
        speedY: 1.2,
        spread: 1.0,
        r: 0.42,
        g: 0.95,
        b: 1.18,
        size: 0.78,
        life: 0.75,
        gravity: 4.5,
      });
    } else {
      // Glowing moss footprint + rising bioluminescent spore puffs!
      mats.addFootprint(pos.x, pos.z, heavy ? 1.45 : 1.0);
      stats.footprints++;
      ctx.audio?.play?.(heavy ? 'land_moss' : 'step_moss', { gain: scale });
      spawnBurst(pos.x, pos.y + 0.06, pos.z, heavy ? 18 : 7, {
        speedY: heavy ? 1.35 : 0.85,
        spread: heavy ? 1.45 : 0.75,
        r: 0.25,
        g: 0.94,
        b: 1.15,
        size: heavy ? 1.05 : 0.82,
        life: 1.25,
        gravity: 0.65,
      });
    }
  };

  return {
    group,
    stats,

    triggerSing(origin: THREE.Vector3): void {
      stats.singCount++;
      mats.triggerPulse(origin);
      ctx.audio?.play?.('sing');

      const bx = brookCenterX(origin.z);
      if (origin.z > -20 && origin.z < 18 && Math.abs(origin.x - bx) < 14) {
        mats.addRipple(bx, origin.z, 1.35);
        stats.ripples++;
      }

      const flushed = landmarks.flushBirdsNear(origin, 24);
      if (flushed > 0) {
        stats.flushedBirds += flushed;
        ctx.audio?.play?.('bird_flush');
      }

      for (const bud of landmarks.buds) {
        const dist = bud.pos.distanceTo(origin);
        if (dist < 32) {
          echoes.push({
            delay: dist / 24,
            onFire: () => {
              bud.glowTimer = 14.0;
              bud.targetBloom = 1.0;
              stats.awakenedBuds++;
              ctx.audio?.play?.('bud_bloom');
              spawnBurst(bud.pos.x, bud.pos.y + 0.25, bud.pos.z, 9, {
                speedY: 1.45,
                spread: 0.85,
                r: 0.35,
                g: 0.96,
                b: 1.18,
                size: 1.0,
                life: 1.45,
                gravity: 0.5,
              });
            },
          });
        }
      }

      let chimeStep = 0;
      const sortedNodes = landmarks.runeNodes
        .map((n) => ({ node: n, dist: n.pos.distanceTo(origin) }))
        .filter((e) => e.dist < 38)
        .sort((a, b) => a.dist - b.dist);

      for (const { node, dist } of sortedNodes) {
        const pitch = ECHO_PITCHES[chimeStep % ECHO_PITCHES.length];
        chimeStep++;
        echoes.push({
          delay: dist / 24,
          onFire: () => {
            node.energy = 1.0;
            ctx.audio?.play?.('echo', { pitch });
            spawnBurst(node.pos.x, node.pos.y + 0.4, node.pos.z, 10, {
              speedY: 1.85,
              spread: 1.05,
              r: 0.45,
              g: 0.95,
              b: 1.22,
              size: 1.1,
              life: 1.5,
              gravity: 0.5,
            });
          },
        });
      }

      let shaken = 0;
      for (const p of pinePositions) {
        if (shaken >= 4) break;
        if (Math.hypot(p.x - origin.x, p.z - origin.z) < 13) {
          spawnBurst(p.x, p.y + 4.8, p.z, 8, {
            speedY: -0.45,
            spread: 1.45,
            r: 0.35,
            g: 0.92,
            b: 1.15,
            size: 1.05,
            life: 2.2,
            gravity: 0.35,
          });
          shaken++;
        }
      }
    },

    update(
      dt: number,
      elapsed: number,
      playerPos: THREE.Vector3,
      playerVel: THREE.Vector3,
      onGround: boolean,
    ): void {
      const surface = detectSurface(playerPos);
      const inWaterTarget = surface === 'water' ? 1 : 0;
      inWaterSmooth += (inWaterTarget - inWaterSmooth) * Math.min(1, dt * 8);
      mats.setPlayerState(playerPos, playerVel, inWaterSmooth);

      const moveDist = Math.hypot(playerPos.x - prevPos.x, playerPos.z - prevPos.z);
      prevPos.copy(playerPos);

      // Track fall velocity for heavy landing impacts (ground spore ring / big water splash!)
      if (!onGround) {
        peakFallVel = Math.min(peakFallVel, playerVel.y);
      } else if (!wasOnGround && peakFallVel < -2.6) {
        triggerStepFeedback(playerPos, surface, true);
        peakFallVel = 0;
        strideAccum = 0;
      } else {
        peakFallVel = 0;
      }
      wasOnGround = onGround;

      // Stride-synced tactile footsteps (shorter stride interval in water for crisp ripples!)
      if (onGround && moveDist > 0.001 && moveDist < 3.0) {
        strideAccum += moveDist;
        const stepThresh = surface === 'water' ? 0.36 : 0.95;
        if (strideAccum >= stepThresh) {
          strideAccum = 0;
          lastStepPos.copy(playerPos);
          triggerStepFeedback(playerPos, surface, false);
        }
      }

      // Gentle standing wading ripples when idling inside the brook
      if (surface === 'water') {
        waterWakeTimer -= dt;
        if (waterWakeTimer <= 0) {
          waterWakeTimer = 0.72;
          mats.addRipple(playerPos.x + (Math.random() - 0.5) * 0.2, playerPos.z + (Math.random() - 0.5) * 0.2, 0.78);
        }
      }

      // Subtle ambient brook water-drop ripples
      ambientDropTimer -= dt;
      if (ambientDropTimer <= 0) {
        ambientDropTimer = 1.9;
        const rz = -12 + ((elapsed * 7.3) % 24);
        const rx = brookCenterX(rz) + Math.sin(elapsed * 3.1) * 1.1;
        mats.addRipple(rx, rz, 0.65);
      }

      // Physical Flora Brush Detection: rustle SFX + crystalline dewdrop chime + pollen cloud!
      brushAudioCooldown = Math.max(0, brushAudioCooldown - dt);
      const speedH = Math.hypot(playerVel.x, playerVel.z);
      for (let i = 0; i < floraSpots.length; i++) {
        const fl = floraSpots[i];
        if (fl.cooldown > 0) {
          fl.cooldown -= dt;
          continue;
        }
        if (speedH < 0.35) continue;
        const dx = playerPos.x - fl.x;
        const dz = playerPos.z - fl.z;
        const r = fl.radius + 0.68;
        if (dx * dx + dz * dz < r * r && Math.abs(playerPos.y - fl.y) < 1.8) {
          fl.cooldown = 0.95;
          stats.floraBrushes++;
          spawnBurst(fl.x, fl.y + 0.45, fl.z, fl.glowing ? 12 : 7, {
            speedY: 1.25,
            spread: 1.1,
            r: fl.r,
            g: fl.g,
            b: fl.b,
            size: fl.glowing ? 1.05 : 0.85,
            life: 1.45,
            gravity: 0.45,
          });
          if (brushAudioCooldown <= 0) {
            brushAudioCooldown = 0.22;
            ctx.audio?.play?.('brush_foliage', { glowing: fl.glowing, gain: Math.min(1.2, 0.6 + speedH * 0.1) });
          }
        }
      }

      // Bird proximity flush sound check
      const proxFlushed = landmarks.flushBirdsNear(playerPos, 5.5);
      if (proxFlushed > 0) {
        stats.flushedBirds += proxFlushed;
        ctx.audio?.play?.('bird_flush');
      }

      // Sprinting past pine trees shakes loose glowing canopy spores
      shedCooldown = Math.max(0, shedCooldown - dt);
      if (speedH > 4.2 && shedCooldown <= 0) {
        for (const p of pinePositions) {
          if (Math.hypot(p.x - playerPos.x, p.z - playerPos.z) < 4.8) {
            shedCooldown = 0.55;
            spawnBurst(p.x, p.y + 4.2, p.z, 8, {
              speedY: -0.35,
              spread: 1.2,
              r: 0.42,
              g: 0.94,
              b: 1.18,
              size: 0.95,
              life: 2.0,
              gravity: 0.32,
            });
            break;
          }
        }
      }

      // Scheduled harmonic echoes
      for (let i = echoes.length - 1; i >= 0; i--) {
        echoes[i].delay -= dt;
        if (echoes[i].delay <= 0) {
          echoes[i].onFire();
          echoes.splice(i, 1);
        }
      }

      // Silent Ones watchpost proximity tension
      const distSilent = playerPos.distanceTo(landmarks.sentinelCenter);
      const targetThreat = Math.max(0, Math.min(1, (16 - distSilent) / 11));
      threatSmooth += (targetThreat - threatSmooth) * Math.min(1, dt * 2.5);
      mats.setThreat(threatSmooth);

      // Advance burst particle pool
      for (let i = pool.length - 1; i >= 0; i--) {
        const pt = pool[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          pool.splice(i, 1);
          continue;
        }
        pt.vy -= pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
      }

      for (let i = 0; i < MAX_BURST; i++) {
        if (i < pool.length) {
          const pt = pool[i];
          const fade = 1 - pt.life / pt.maxLife;
          posArr[i * 3] = pt.x;
          posArr[i * 3 + 1] = pt.y;
          posArr[i * 3 + 2] = pt.z;
          colArr[i * 3] = pt.r * fade;
          colArr[i * 3 + 1] = pt.g * fade;
          colArr[i * 3 + 2] = pt.b * fade;
          sizeArr[i] = pt.size * fade;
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
