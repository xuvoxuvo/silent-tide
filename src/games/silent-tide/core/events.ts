/**
 * Strongly-typed Mitt event bus for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Decouples chapter puzzles, 3D floating poems, audio cues, flock AI, and HUD overlays.
 *
 * 基于 mitt 的类型安全事件总线：解耦章节解谜、3D 空间浮空诗句、光鱼集群、音效与极简 HUD。
 */

import mitt, { type Emitter } from 'mitt';
import type * as THREE from 'three';

export type ChapterId = 'prologue' | 'ch1_departure';

export type FishEventMap = {
  'echo:cast': { origin: THREE.Vector3; direction: THREE.Vector3 };
  'pulse:change': { active: boolean };
  'breath:beat': { phase: number; beatIndex: number };
  'poem:revealed': { id: string; text: string };
  'chapter:request': { chapter: ChapterId; immediate?: boolean };
  'chapter:entered': { chapter: ChapterId; title: string; subtitle: string };
  'chapter:completed': { chapter: ChapterId; next?: ChapterId };
  'puzzle:progress': { chapter: ChapterId; step: string; detail?: string };
  'hint:flash': { text: string; duration?: number };
};

export type FishEventBus = Emitter<FishEventMap>;

export function createFishEventBus(): FishEventBus {
  return mitt<FishEventMap>();
}
