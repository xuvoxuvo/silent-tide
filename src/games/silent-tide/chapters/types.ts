/**
 * Unified Chapter contract for all 8 chapters of 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Every chapter owns its own scene group, terrain height query, colliders, lighting/fog palette,
 * and clean `dispose()` so transitioning between chapters has zero leaks.
 *
 * 8 章统一关卡契约：确保每一章独立管理地貌、光照色板、碰撞与清理，支持无缝顺畅切章。
 */

import type * as THREE from 'three';
import type { CollisionBox, GameContext } from '../../../engine/core/types.js';
import type { FeMaterialSystem } from '../../fe/materials/fe-materials.js';
import type { FishEcsWorld } from '../core/ecs.js';
import type { ChapterId, FishEventBus } from '../core/events.js';
import type { FishMachineActor } from '../core/machine.js';
import type { SeededSimplex } from '../core/noise.js';
import type { BreathSystemHandle } from '../systems/breath-system.js';
import type { FishFlockHandle } from '../systems/fish-flock.js';
import type { PoemSystemHandle } from '../systems/poem-system.js';
import type { TactileWorldHandle } from '../systems/tactile-world.js';

export interface ChapterRuntime {
  ctx: GameContext;
  mats: FeMaterialSystem;
  ecs: FishEcsWorld;
  bus: FishEventBus;
  machine: FishMachineActor;
  simplex: SeededSimplex;
  poems: PoemSystemHandle;
  flock: FishFlockHandle;
  breath: BreathSystemHandle;
  tactile: TactileWorldHandle;
  registerCollider(min: number[], max: number[], opts?: Record<string, any>): CollisionBox;
  removeCollider(box: CollisionBox): void;
  setWaterMirror(mesh: THREE.Mesh | null, waterY: number | null): void;
}

export interface ChapterInstance {
  id: ChapterId;
  index: number;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  group: THREE.Group;
  playerStart: { pos: THREE.Vector3; yaw: number };
  cinematicCam: { pos: THREE.Vector3; look: THREE.Vector3 };
  waterY: number | null;
  terrainHeight(x: number, z: number): number;
  groundSurfaceAt(x: number, z: number): string;
  getGuideTarget(playerPos: THREE.Vector3): THREE.Vector3 | null;
  onEcho(origin: THREE.Vector3, dir: THREE.Vector3): void;
  onPulse(active: boolean): void;
  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void;
  dispose(): void;
}
