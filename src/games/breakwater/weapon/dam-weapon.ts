/**
 * Wave 1 clean weapon slot stub (full BR-14 Rifle + optical ADS + gloved arms + [G] EMP lands in Wave 2).
 * Wave 1 轻量武器接口占位（Wave 2 将替换为带全息镜与战术手套的 BR-14 步枪 + EMP 雷）。
 */

import * as THREE from 'three';
import { LAYER_VIEW } from '../../../engine/core/config.js';
import { bevelBox } from '../../../engine/core/geometry.js';
import type { GameContext, ShowcaseResult, WeaponModule } from '../../../engine/core/types.js';

export function createDamWeapon(ctx: GameContext): WeaponModule {
  const root = new THREE.Group();
  root.name = 'bw-weapon-w1';
  const gun = new THREE.Mesh(bevelBox(0.068, 0.085, 0.42, 0.008), ctx.mats.get('gunmetal'));
  gun.position.set(0.22, -0.22, -0.45);
  gun.layers.set(LAYER_VIEW);
  root.add(gun);
  ctx.scene.add(root);

  let visible = false;

  return {
    root,
    ammo: 30,
    magSize: 30,
    reserve: 120,
    state: 'ready',
    name: 'BR-14',
    ads: 0,
    spread: 0.01,
    setVisible(v: boolean) {
      visible = v;
    },
    setWetness() {},
    reset() {},
    update() {
      root.visible = visible && ctx.game.state === 'playing';
      root.position.copy(ctx.camera.position);
      root.quaternion.copy(ctx.camera.quaternion);
    },
  };
}

export function showcaseDamWeapon(ctx: GameContext): ShowcaseResult {
  const mesh = new THREE.Mesh(bevelBox(0.08, 0.1, 0.55, 0.01), ctx.mats.get('gunmetal'));
  mesh.position.set(0, 1.35, 2.7);
  mesh.rotation.y = 0.65;
  ctx.scene.add(mesh);
  return { cam: [0, 1.45, 3.8], target: [0, 1.35, 2.7] };
}
