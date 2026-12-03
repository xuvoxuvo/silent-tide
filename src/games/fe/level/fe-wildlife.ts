/**
 * Living Ambient Origami Wildlife for LUMENWOOD · 萤林:
 *  1. 14 Brook Dragonflies (4 rapid-fluttering origami wings, zipping & darting away when player approaches water!)
 *  2. 12 Luminous Forest Moths / Spirit Butterflies (fluttering around bell-flowers & Rune Arch, scattering on proximity/sing)
 *  3. 8 Underwater Brook Spirit Fish (swimming beneath translucent water, darting away with tiny ripples when player wades in)
 *
 * 萤林折纸环境生态生物系统：溪畔荧光蜻蜓、花间灵蝶、溪底游鱼。
 */

import * as THREE from 'three';
import type { GameContext } from '../../../engine/core/types.js';
import { hexRgb, lerpRgb, OrigamiMeshBuilder } from '../geo/fe-geo.js';
import type { FeMaterialSystem } from '../materials/fe-materials.js';
import { FE_PAL } from '../props/fe-props-lib.js';
import { brookCenterX, feTerrainHeight, WATER_Y } from './fe-terrain.js';

interface Dragonfly {
  root: THREE.Group;
  wL: THREE.Mesh;
  wR: THREE.Mesh;
  homeZ: number;
  homeOffsetX: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  dartTimer: number;
  target: THREE.Vector3;
  phase: number;
  startled: number;
}

interface SpiritMoth {
  root: THREE.Group;
  wL: THREE.Mesh;
  wR: THREE.Mesh;
  anchor: THREE.Vector3;
  pos: THREE.Vector3;
  scatter: number;
  phase: number;
  speed: number;
}

interface BrookFish {
  root: THREE.Group;
  tail: THREE.Mesh;
  z: number;
  offsetX: number;
  dirZ: number;
  speed: number;
  spooked: number;
  phase: number;
}

export interface FeWildlifeHandle {
  group: THREE.Group;
  startledCount: () => number;
  onSing(origin: THREE.Vector3): void;
  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void;
}

export function buildFeWildlife(
  ctx: GameContext,
  mats: FeMaterialSystem,
  mothAnchors: ReadonlyArray<THREE.Vector3>,
): FeWildlifeHandle {
  const group = new THREE.Group();
  group.name = 'fe-wildlife';
  const rng = ctx.rng.fork();

  let totalStartled = 0;
  let buzzCooldown = 0;

  // =====================================================================
  // 1. 14 Brook Dragonflies (iridescent cyan-gold needle body + 4 wings)
  // =====================================================================
  const dfBodyB = new OrigamiMeshBuilder();
  dfBodyB.addCrystalShard({
    base: new THREE.Vector3(0, 0, -0.34),
    dir: new THREE.Vector3(0, 0, 1),
    length: 0.56,
    radius: 0.032,
    sides: 4,
    colBase: FE_PAL.glowCyan,
    colTip: FE_PAL.glowGold,
  });
  const dfBodyGeo = dfBodyB.buildGeometry();

  const makeDfWing = (sign: -1 | 1): THREE.BufferGeometry => {
    const wb = new OrigamiMeshBuilder();
    const tip = lerpRgb(FE_PAL.glowCyan, FE_PAL.glowPearl, 0.6);
    // Forewing + hindwing pair on one side
    wb.addTri(
      new THREE.Vector3(0, 0.01, 0.07),
      new THREE.Vector3(sign * 0.36, 0.03, 0.14),
      new THREE.Vector3(sign * 0.28, 0.01, 0.01),
      FE_PAL.glowPearl,
      tip,
      FE_PAL.glowCyan,
    );
    wb.addTri(
      new THREE.Vector3(0, 0.01, -0.02),
      new THREE.Vector3(sign * 0.30, 0.02, -0.01),
      new THREE.Vector3(sign * 0.22, 0.0, -0.14),
      FE_PAL.glowPearl,
      tip,
      FE_PAL.glowCyan,
    );
    return wb.buildGeometry();
  };
  const dfWingL = makeDfWing(-1);
  const dfWingR = makeDfWing(1);

  const dragonflies: Dragonfly[] = [];
  for (let i = 0; i < 14; i++) {
    const homeZ = -13 + (i / 13) * 26 + rng.range(-0.6, 0.6);
    const homeOffsetX = rng.range(-1.9, 1.9);
    const startPos = new THREE.Vector3(brookCenterX(homeZ) + homeOffsetX, WATER_Y + rng.range(0.35, 1.15), homeZ);
    const root = new THREE.Group();
    root.position.copy(startPos);
    root.add(new THREE.Mesh(dfBodyGeo, mats.glowMat));
    const wL = new THREE.Mesh(dfWingL, mats.glowAdditiveMat);
    const wR = new THREE.Mesh(dfWingR, mats.glowAdditiveMat);
    root.add(wL, wR);
    group.add(root);

    dragonflies.push({
      root,
      wL,
      wR,
      homeZ,
      homeOffsetX,
      pos: startPos.clone(),
      vel: new THREE.Vector3(),
      dartTimer: rng.range(0.6, 2.2),
      target: startPos.clone(),
      phase: rng() * Math.PI * 2,
      startled: 0,
    });
  }

  // =====================================================================
  // 2. 12 Luminous Origami Forest Moths / Spirit Butterflies
  // =====================================================================
  const makeMothWing = (sign: -1 | 1, isMag: boolean): THREE.BufferGeometry => {
    const wb = new OrigamiMeshBuilder();
    const c0 = isMag ? FE_PAL.glowMagenta : FE_PAL.glowCyan;
    const c1 = isMag ? hexRgb(0xff9cf0) : FE_PAL.glowPearl;
    wb.addQuad(
      new THREE.Vector3(0, 0, 0.08),
      new THREE.Vector3(0, 0, -0.10),
      new THREE.Vector3(sign * 0.24, 0.04, -0.13),
      new THREE.Vector3(sign * 0.28, 0.06, 0.12),
      c0,
      c0,
      c1,
      c1,
    );
    return wb.buildGeometry();
  };
  const mothCyanL = makeMothWing(-1, false);
  const mothCyanR = makeMothWing(1, false);
  const mothMagL = makeMothWing(-1, true);
  const mothMagR = makeMothWing(1, true);

  const moths: SpiritMoth[] = [];
  for (let i = 0; i < 12; i++) {
    const anchor = mothAnchors[i % mothAnchors.length] || new THREE.Vector3(0, 1.5, 5);
    const isMag = i % 3 === 0;
    const root = new THREE.Group();
    const wL = new THREE.Mesh(isMag ? mothMagL : mothCyanL, mats.glowMat);
    const wR = new THREE.Mesh(isMag ? mothMagR : mothCyanR, mats.glowMat);
    root.add(wL, wR);
    const pos = anchor.clone().add(new THREE.Vector3(0, 0.85, 0));
    root.position.copy(pos);
    group.add(root);

    moths.push({
      root,
      wL,
      wR,
      anchor: anchor.clone(),
      pos,
      scatter: 0,
      phase: rng() * Math.PI * 2,
      speed: rng.range(0.75, 1.3),
    });
  }

  // =====================================================================
  // 3. 8 Underwater Brook Spirit Fish (visible beneath translucent sapphire water!)
  // =====================================================================
  const fishBodyB = new OrigamiMeshBuilder();
  fishBodyB.addCrystalShard({
    base: new THREE.Vector3(0, 0, -0.16),
    dir: new THREE.Vector3(0, 0, 1),
    length: 0.36,
    radius: 0.065,
    sides: 4,
    colBase: hexRgb(0x1680c4),
    colTip: FE_PAL.glowCyan,
  });
  const fishBodyGeo = fishBodyB.buildGeometry();
  const fishTailB = new OrigamiMeshBuilder();
  fishTailB.addTri(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.075, -0.16),
    new THREE.Vector3(0, -0.075, -0.16),
    FE_PAL.glowCyan,
    FE_PAL.glowPearl,
    FE_PAL.glowPearl,
  );
  const fishTailGeo = fishTailB.buildGeometry();

  const fishes: BrookFish[] = [];
  for (let i = 0; i < 8; i++) {
    const z = -14 + (i / 7) * 26;
    const offsetX = rng.range(-1.35, 1.35);
    const root = new THREE.Group();
    root.add(new THREE.Mesh(fishBodyGeo, mats.glowMat));
    const tail = new THREE.Mesh(fishTailGeo, mats.glowMat);
    tail.position.set(0, 0, -0.15);
    root.add(tail);
    root.position.set(brookCenterX(z) + offsetX, WATER_Y - 0.09, z);
    group.add(root);

    fishes.push({
      root,
      tail,
      z,
      offsetX,
      dirZ: i % 2 === 0 ? 1 : -1,
      speed: rng.range(0.55, 0.95),
      spooked: 0,
      phase: rng() * Math.PI * 2,
    });
  }

  const _tmp = new THREE.Vector3();

  return {
    group,
    startledCount: () => totalStartled,

    onSing(origin: THREE.Vector3): void {
      for (const df of dragonflies) {
        if (df.pos.distanceTo(origin) < 16) {
          df.startled = 2.6;
          df.target.set(df.pos.x + (rng() - 0.5) * 4.5, WATER_Y + 2.2 + rng() * 1.4, df.pos.z + (rng() - 0.5) * 5.0);
        }
      }
      for (const m of moths) {
        if (m.pos.distanceTo(origin) < 18) m.scatter = 3.2;
      }
    },

    update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
      buzzCooldown = Math.max(0, buzzCooldown - dt);

      // 1. Update Brook Dragonflies (hover -> agile dart -> startle upward when player nears water!)
      for (const df of dragonflies) {
        const distP = df.pos.distanceTo(playerPos);
        if (distP < 5.2 && df.startled <= 0.1) {
          df.startled = 2.8;
          totalStartled++;
          const awayX = df.pos.x - playerPos.x;
          const awayZ = df.pos.z - playerPos.z;
          const len = Math.hypot(awayX, awayZ) || 1;
          df.target.set(
            df.pos.x + (awayX / len) * (3.5 + Math.random() * 2.5),
            WATER_Y + 1.8 + Math.random() * 1.6,
            df.pos.z + (awayZ / len) * (3.5 + Math.random() * 2.5),
          );
          if (buzzCooldown <= 0) {
            buzzCooldown = 0.45;
            ctx.audio?.play?.('dragonfly_buzz');
          }
          // Skimming tail briefly kisses brook surface as it darts away
          if (df.pos.y < WATER_Y + 0.75) {
            mats.addRipple(df.pos.x, df.pos.z, 0.55);
          }
        }

        if (df.startled > 0) {
          df.startled = Math.max(0, df.startled - dt);
        } else {
          df.dartTimer -= dt;
          if (df.dartTimer <= 0) {
            df.dartTimer = 0.9 + Math.random() * 1.8;
            const nz = Math.max(-15, Math.min(14, df.homeZ + (Math.random() - 0.5) * 3.8));
            df.target.set(brookCenterX(nz) + df.homeOffsetX + (Math.random() - 0.5) * 1.6, WATER_Y + 0.35 + Math.random() * 0.95, nz);
          }
        }

        _tmp.subVectors(df.target, df.pos);
        const pull = df.startled > 0 ? 5.2 : 2.6;
        df.vel.lerp(_tmp.multiplyScalar(pull), Math.min(1, dt * 4.5));
        df.pos.addScaledVector(df.vel, dt);
        df.pos.y += Math.sin(elapsed * 5.2 + df.phase) * 0.004;

        df.root.position.copy(df.pos);
        if (df.vel.lengthSq() > 0.04) {
          df.root.rotation.y = Math.atan2(df.vel.x, df.vel.z);
        }
        const wingAng = Math.sin(elapsed * (df.startled > 0 ? 54 : 36) + df.phase) * 0.58;
        df.wL.rotation.z = wingAng;
        df.wR.rotation.z = -wingAng;
      }

      // 2. Update Luminous Origami Moths / Spirit Butterflies
      for (const m of moths) {
        if (m.pos.distanceTo(playerPos) < 3.4 && m.scatter <= 0.1) {
          m.scatter = 2.6;
          totalStartled++;
        }
        if (m.scatter > 0) m.scatter = Math.max(0, m.scatter - dt);
        const a = elapsed * m.speed + m.phase;
        const lift = m.scatter > 0 ? Math.sin(Math.min(1, m.scatter / 2.6) * Math.PI) * 2.1 : 0;
        const spread = m.scatter > 0 ? 1.8 : 0.95;
        const tx = m.anchor.x + Math.sin(a) * spread;
        const tz = m.anchor.z + Math.sin(a * 2.0) * spread * 0.6;
        const ty = Math.max(feTerrainHeight(tx, tz) + 0.45, m.anchor.y + 0.8 + Math.cos(a * 1.7) * 0.35 + lift);
        const dx = tx - m.pos.x;
        const dz = tz - m.pos.z;
        m.pos.set(tx, ty, tz);
        m.root.position.copy(m.pos);
        if (dx * dx + dz * dz > 1e-6) m.root.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin(elapsed * (m.scatter > 0 ? 18 : 11) + m.phase) * 0.72;
        m.wL.rotation.z = flap;
        m.wR.rotation.z = -flap;
      }

      // 3. Update Underwater Darting Brook Spirit Fish
      for (const f of fishes) {
        const fx = brookCenterX(f.z) + f.offsetX;
        const distP = Math.hypot(playerPos.x - fx, playerPos.z - f.z);
        if (distP < 3.4 && f.spooked <= 0.1) {
          f.spooked = 2.0;
          f.dirZ = f.z >= playerPos.z ? 1 : -1;
          mats.addRipple(fx, f.z, 0.52);
        }
        if (f.spooked > 0) f.spooked = Math.max(0, f.spooked - dt);
        const spd = f.speed * (f.spooked > 0 ? 3.8 : 1.0);
        f.z += f.dirZ * spd * dt;
        if (f.z > 14.5) f.dirZ = -1;
        if (f.z < -16.0) f.dirZ = 1;
        const nx = brookCenterX(f.z) + f.offsetX + Math.sin(elapsed * 1.4 + f.phase) * 0.25;
        const dx = nx - f.root.position.x;
        const dz = f.z - f.root.position.z;
        f.root.position.set(nx, WATER_Y - 0.09, f.z);
        if (dx * dx + dz * dz > 1e-7) f.root.rotation.y = Math.atan2(dx, dz);
        f.tail.rotation.y = Math.sin(elapsed * (f.spooked > 0 ? 22 : 9) + f.phase) * 0.45;
      }
    },
  };
}
