/**
 * Miniplex ECS world & typed component definitions for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Pure data entities (poems, stepping stones, villagers, pulse veins, rune arches, trigger zones)
 * allow all 8 chapters to share unified systems without bloated OOP hierarchies.
 *
 * 基于 miniplex 的轻量 ECS 实体世界：统一管理浮空诗句、浮石、村民低语、隐形鱼脉与符文拱门。
 */

import { World } from 'miniplex';
import type * as THREE from 'three';
import type { CollisionBox } from '../../../engine/core/types.js';

export interface PoemComponent {
  id: string;
  zh: string;
  en: string;
  position: THREE.Vector3;
  triggerRadius: number;
  fadeDistance: number;
  fontSize?: number;
  tintHex?: number;
  requiresPulse?: boolean;
  /** Keep visible permanently once triggered or dissolve gently after reading */
  persist?: boolean;
  revealed: boolean;
  dissolved: boolean;
  readTimer: number;
  mesh?: THREE.Object3D;
}

export interface RisingStoneComponent {
  index: number;
  mesh: THREE.Object3D;
  restY: number;
  raisedY: number;
  raised: boolean;
  halfW: number;
  halfD: number;
  collider?: CollisionBox;
}

export interface PulseVeinComponent {
  mesh: THREE.Mesh;
  baseOpacity: number;
  phaseOffset: number;
}

export interface VillagerComponent {
  id: string;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  whisperZh: string;
  whisperEn: string;
  whispered: boolean;
}

export interface RuneArchComponent {
  id: string;
  position: THREE.Vector3;
  radius: number;
  glowMesh: THREE.Mesh;
  vineBarrierMesh?: THREE.Object3D;
  barrierCollider?: CollisionBox;
  lit: boolean;
  requiresPulseSeen: boolean;
}

export interface TriggerZoneComponent {
  id: string;
  position: THREE.Vector3;
  radius: number;
  once: boolean;
  triggered: boolean;
  onEnter: () => void;
}

export interface FishEntity {
  id: string;
  tag?: string;
  poem?: PoemComponent;
  risingStone?: RisingStoneComponent;
  pulseVein?: PulseVeinComponent;
  villager?: VillagerComponent;
  runeArch?: RuneArchComponent;
  triggerZone?: TriggerZoneComponent;
}

export type FishEcsWorld = World<FishEntity>;

export function createFishEcsWorld(): FishEcsWorld {
  return new World<FishEntity>();
}
