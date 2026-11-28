/**
 * Distant industrial quarry crane towers & cliff silhouettes framing Direction C horizons.
 * 远景矿区巨型吊机塔架与矿山轮廓背景。
 */

import * as THREE from 'three';
import { bevelBox, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { BackdropModule, GameContext, ShowcaseResult } from '../../../engine/core/types.js';

export function createMineBackdrop(ctx: GameContext): BackdropModule {
  const root = new THREE.Group();
  root.name = 'mine-backdrop';
  ctx.scene.add(root);

  const g = new THREE.Group();
  const matSteel = ctx.mats.get('steel_dark');
  const matOrange = ctx.mats.get('paint_orange');
  const matGlow = ctx.mats.emissive(0xff5a40, 14);

  const towers: Array<[number, number, number]> = [
    [-44, -22, 30],
    [-40, 18, 26],
    [36, -18, 34],
  ];
  for (const [tx, tz, h] of towers) {
    const mast = new THREE.Mesh(bevelBox(1.8, h, 1.8, 0.05), matSteel);
    mast.position.set(tx, h * 0.5, tz);
    g.add(mast);

    const boom = new THREE.Mesh(bevelBox(18, 1.2, 1.4, 0.04), matOrange);
    boom.position.set(tx + (tx < 0 ? 7 : -7), h - 1.5, tz);
    g.add(boom);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), matGlow);
    beacon.position.set(tx, h + 0.5, tz);
    g.add(beacon);
  }

  root.add(mergeStaticGroup(g, { castShadow: false, receiveShadow: false }));
  return { root, update() {} };
}

export function showcaseMineBackdrop(ctx: GameContext): ShowcaseResult {
  createMineBackdrop(ctx);
  return { cam: [-12, 8, 22], target: [-36, 14, -8] };
}
