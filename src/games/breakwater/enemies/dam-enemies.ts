/**
 * Wave 1 enemy module stub (3 story-bound hydraulic enemies BUOY-EYE, SEAM-WELDER, BULKHEAD-09 arrive in Wave 2).
 * Wave 1 敌人模块占位（Wave 2 将实装与剧情绑定的浮标探漏器、背罐焊工犬与零号封闸机）。
 */

import * as THREE from 'three';
import type { EnemiesModule, GameContext, ShowcaseResult } from '../../../engine/core/types.js';

export function createDamEnemies(_ctx: GameContext): EnemiesModule {
  return {
    list: [],
    spawn: () => null,
    raycast: () => null,
    aliveCount: () => 0,
    clear: () => {},
    alert: () => {},
    update: () => {},
  };
}

export function showcaseDamEnemies(ctx: GameContext): ShowcaseResult {
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), ctx.mats.get('paint_orange'));
  box.position.set(0, 0.4, 0);
  ctx.scene.add(box);
  return { cam: [2.2, 1.8, 4.5], target: [0, 0.6, 0] };
}
