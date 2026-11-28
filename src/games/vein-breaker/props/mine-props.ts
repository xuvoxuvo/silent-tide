/**
 * Vein Breaker industrial mining props built atop engine procedural builders.
 * Vein Breaker 采矿工业道具与展台：灯柱、拱架、补给终端与共振钻井信标。
 */

import * as THREE from 'three';
import { bevelBox, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { GameContext, PropsModule, PropSizeSpec, ShowcaseResult } from '../../../engine/core/types.js';

export const MINE_PROP_SIZES: Record<string, PropSizeSpec> = {
  light_mast: [0.6, 10, 0.6, 'steel_dark', 'metal'],
  supply_pod: [1.4, 2.2, 1.4, 'paint_yellow', 'metal'],
  drill_beacon: [1.8, 3.6, 1.8, 'paint_orange', 'metal'],
  mine_arch: [8.0, 6.2, 0.8, 'steel_dark', 'metal'],
  ore_crate: [1.2, 1.1, 1.0, 'paint_grey', 'metal'],
};

export function createMineProps(ctx: GameContext): PropsModule {
  const matDark = ctx.mats.get('steel_dark');
  const matYellow = ctx.mats.get('paint_yellow');
  const matOrange = ctx.mats.get('paint_orange');
  const matAmberGlow = ctx.mats.emissive(0xffb347, 10);
  const matCyanGlow = ctx.mats.emissive(0x22d3ee, 8);

  function addBox(
    g: THREE.Group,
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number
  ): void {
    const m = new THREE.Mesh(bevelBox(w, h, d, 0.02), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  function build(name: string): THREE.Group {
    const g = new THREE.Group();
    if (name === 'supply_pod') {
      addBox(g, matDark, 1.4, 0.25, 1.4, 0, 0.125, 0);
      addBox(g, matYellow, 1.1, 1.7, 1.1, 0, 1.1, 0);
      addBox(g, matCyanGlow, 0.72, 0.5, 1.16, 0, 1.35, 0);
      addBox(g, matDark, 1.3, 0.22, 1.3, 0, 2.06, 0);
    } else if (name === 'drill_beacon') {
      addBox(g, matDark, 1.8, 0.32, 1.8, 0, 0.16, 0);
      addBox(g, matOrange, 0.7, 2.6, 0.7, 0, 1.5, 0);
      addBox(g, matAmberGlow, 0.9, 0.35, 0.9, 0, 3.0, 0);
      addBox(g, matDark, 0.28, 3.4, 0.28, -0.58, 1.7, 0);
      addBox(g, matDark, 0.28, 3.4, 0.28, 0.58, 1.7, 0);
    } else if (name === 'light_mast') {
      addBox(g, matDark, 0.65, 0.35, 0.65, 0, 0.175, 0);
      addBox(g, matDark, 0.24, 9.6, 0.24, 0, 5.0, 0);
      addBox(g, matYellow, 0.9, 0.3, 0.5, 0, 9.8, 0.18);
      addBox(g, matAmberGlow, 0.75, 0.18, 0.28, 0, 9.62, 0.32);
    } else if (name === 'mine_arch') {
      addBox(g, matDark, 0.65, 6.0, 0.75, -3.7, 3.0, 0);
      addBox(g, matDark, 0.65, 6.0, 0.75, 3.7, 3.0, 0);
      addBox(g, matDark, 8.1, 0.65, 0.85, 0, 6.1, 0);
      addBox(g, matAmberGlow, 0.38, 0.45, 0.38, 0, 5.55, 0);
    } else {
      const spec = MINE_PROP_SIZES[name] || [1, 1, 1, 'paint_grey', 'metal'];
      addBox(g, matDark, spec[0], spec[1], spec[2], 0, spec[1] * 0.5, 0);
    }

    const spec = MINE_PROP_SIZES[name] || [1, 1, 1, 'paint_grey', 'metal'];
    g.userData.size = [spec[0], spec[1], spec[2]];
    g.userData.colliders = [
      {
        min: [-spec[0] / 2, 0, -spec[2] / 2],
        max: [spec[0] / 2, spec[1], spec[2] / 2],
        surface: spec[4] || 'metal',
      },
    ];
    return mergeStaticGroup(g, { castShadow: true, receiveShadow: true }) as THREE.Group;
  }

  return {
    names: () => Object.keys(MINE_PROP_SIZES),
    has: (name) => !!MINE_PROP_SIZES[name],
    sizeOf: (name) => MINE_PROP_SIZES[name] || null,
    build,
  };
}

export function showcaseMineProps(ctx: GameContext): ShowcaseResult {
  const names = ctx.props.names();
  let x = -6;
  for (const name of names) {
    const obj = ctx.props.build(name);
    obj.position.set(x, 0, 0);
    ctx.scene.add(obj);
    x += 3.5;
  }
  return { cam: [0, 3.5, 13], target: [1, 2, 0] };
}
