/**
 * Prop registry, bounding-size catalog, fallback box builder, and showcase layout.
 * 道具尺寸表、注册表、降级占位构建器与展台布局。
 */

import * as THREE from 'three';
import { worldUvBox, makeMesh } from '../../../engine/core/geometry.js';
import type { GameContext, PropsModule, PropSizeSpec, ShowcaseResult } from '../../../engine/core/types.js';

export type PropBuilderFn = (ctx: GameContext, opts?: Record<string, any>) => THREE.Group | null | undefined;

export const PROP_SIZES: Record<string, PropSizeSpec> = {
  container20: [6.06, 2.59, 2.44, 'paint_red', 'metal'],
  container40: [12.19, 2.59, 2.44, 'paint_blue', 'metal'],
  container40hc: [12.19, 2.9, 2.44, 'paint_green', 'metal'],
  jersey_barrier: [3, 0.81, 0.6, 'concrete', 'concrete'],
  light_mast: [0.5, 14, 0.5, 'steel_galv', 'metal'],
  fence_panel: [3, 2.4, 0.08, 'chainlink', 'metal'],
  guard_booth: [2.6, 2.7, 2.2, 'paint_white', 'metal'],
  gate_arm: [5, 1.1, 0.3, 'hazard_stripes', 'metal'],
  bollard_mooring: [0.7, 0.6, 0.7, 'steel_dark', 'metal'],
  bollard_post: [0.17, 1, 0.17, 'paint_yellow', 'metal'],
  relay_node: [1.2, 2.4, 0.8, 'paint_grey', 'metal'],
  shelf_rack: [2.7, 4.2, 1.1, 'paint_orange', 'metal'],
  stairs_metal: [3, 2.6, 1, 'diamond_plate', 'metal'],
  catwalk: [3, 1.1, 1.2, 'diamond_plate', 'metal'],
  reefer_unit: [0.5, 2.3, 2.3, 'paint_white', 'metal'],
  barrel: [0.6, 0.9, 0.6, 'paint_blue', 'metal'],
  pallet: [1.2, 0.144, 1, 'wood_pallet', 'wood'],
  pallet_stack: [1.2, 1.15, 1, 'wood_pallet', 'wood'],
  crate_wood: [1.1, 1, 0.9, 'wood_pallet', 'wood'],
  crate_stack: [1.2, 1.9, 1, 'wood_pallet', 'wood'],
  ibc_tote: [1.2, 1.16, 1, 'plastic_grey', 'metal'],
  forklift: [3.4, 2.2, 1.25, 'paint_yellow', 'metal'],
  cable_reel: [1.3, 1.3, 0.8, 'wood_dark', 'wood'],
  tire_stack: [0.8, 1, 0.8, 'tire', 'rubber'],
  dumpster: [1.9, 1.35, 1.1, 'paint_green', 'metal'],
  generator: [2.2, 1.4, 1, 'paint_yellow', 'metal'],
  jerry_can: [0.35, 0.47, 0.17, 'paint_green', 'metal'],
  traffic_cone: [0.36, 0.7, 0.36, 'plastic_red', 'rubber'],
  gas_cylinders: [0.9, 1.6, 0.5, 'steel_dark', 'metal'],
  tarp_cargo: [2.4, 1.5, 1.4, 'tarp', 'dirt'],
  sandbags: [2, 0.9, 0.6, 'tarp', 'dirt'],
  toolbox_cart: [0.9, 0.95, 0.5, 'plastic_red', 'metal'],
  floodlight_stand: [1, 2.2, 1, 'paint_yellow', 'metal'],
  cardboard_boxes: [1, 0.8, 0.8, 'cardboard', 'wood'],
  pipe_stack: [6, 0.9, 1.2, 'steel_rust', 'metal'],
  sign_post: [0.6, 2.4, 0.08, 'paint_white', 'metal'],
};

const PROP_REGISTRY: Record<string, PropBuilderFn> = {};

export function registerProp(name: string, builder: PropBuilderFn): void {
  PROP_REGISTRY[name] = builder;
}

export function createProps(ctx: GameContext): PropsModule {
  return {
    names: () => Object.keys(PROP_SIZES),
    has: (name: string) => !!PROP_SIZES[name],
    sizeOf: (name: string) => PROP_SIZES[name] || null,
    build(name: string, opts: Record<string, any> = {}): THREE.Group {
      const fn = PROP_REGISTRY[name];
      if (fn) {
        try {
          const group = fn(ctx, opts);
          if (group) {
            group.userData.prop = name;
            return group;
          }
        } catch (err) {
          console.error(`[props] builder "${name}" threw`, err);
        }
      }

      const spec = PROP_SIZES[name] || [1, 1, 1, 'concrete', 'concrete'];
      if (!PROP_SIZES[name]) {
        console.warn(`[props] unknown prop "${name}"`);
      }

      const fallback = new THREE.Group();
      fallback.add(makeMesh(worldUvBox(spec[0], spec[1], spec[2], 'bottom'), ctx.mats.get(spec[3])));
      fallback.userData.colliders = [
        {
          min: [-spec[0] / 2, 0, -spec[2] / 2],
          max: [spec[0] / 2, spec[1], spec[2] / 2],
          surface: spec[4],
        },
      ];
      fallback.userData.size = [spec[0], spec[1], spec[2]];
      fallback.userData.prop = name;
      return fallback;
    },
  };
}

export function showcase(ctx: GameContext): ShowcaseResult {
  const names = ctx.params.names ? String(ctx.params.names).split(',') : Object.keys(PROP_SIZES);
  let cursorX = 0;
  let cursorZ = 0;
  let rowDepth = 0;
  let maxRowX = 0;

  for (const name of names) {
    const group = ctx.props.build(name, {
      seed: 7,
      doors: name.startsWith('container') ? 0.6 : 0,
    });
    const size = (group.userData.size as [number, number, number] | undefined) || PROP_SIZES[name] || [1, 1, 1];
    if (cursorX + size[0] > 26) {
      cursorX = 0;
      cursorZ += rowDepth + 1.5;
      rowDepth = 0;
    }
    group.position.set(cursorX + size[0] / 2, 0, cursorZ);
    ctx.scene.add(group);
    cursorX += size[0] + 1;
    rowDepth = Math.max(rowDepth, size[2]);
    maxRowX = Math.max(maxRowX, cursorX);
  }

  const centerX = Math.min(maxRowX, 26) / 2;
  return {
    cam: [centerX - 4, 2.2, cursorZ + rowDepth + 6],
    target: [centerX, 1, cursorZ / 2],
  };
}

export { PROP_SIZES as Gi, registerProp as _i, createProps as Yg, showcase as AA };
