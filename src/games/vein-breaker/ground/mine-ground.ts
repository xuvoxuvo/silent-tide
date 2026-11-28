/**
 * Wet basalt quarry floor & cavern reflective floor surface with showcase support.
 * 湿润玄武岩露天地面与矿洞反射地表（复用引擎 PBR 材质并支持暴雨水洼反光与展台预览）。
 */

import * as THREE from 'three';
import { WORLD } from '../../../engine/core/config.js';
import { bevelBox, makeMesh } from '../../../engine/core/geometry.js';
import type { GameContext, GroundModule, ShowcaseResult } from '../../../engine/core/types.js';

export function createMineGround(ctx: GameContext): GroundModule {
  const root = new THREE.Group();
  root.name = 'mine-ground';
  ctx.scene.add(root);

  // Main wet basalt apron surface aligned with WORLD.groundY (y = 0)
  const apronMat = ctx.mats.get('asphalt', { triplanar: true });
  apronMat.roughness = 0.24;
  const apron = makeMesh(new THREE.PlaneGeometry(110, 96).rotateX(-Math.PI / 2), apronMat, {
    cast: false,
    recv: true,
  });
  apron.position.set(2, WORLD.groundY, 0);
  root.add(apron);

  // Flooded cavern floor shimmer layer & quarry storm puddles (planar sheen accents)
  const puddleMat = ctx.mats.get('floor_epoxy');
  puddleMat.roughness = 0.08;
  puddleMat.metalness = 0.35;
  const puddles: Array<[number, number, number, number]> = [
    [-8, 2, 12, 9],
    [-2, -7, 10, 7],
    [15, 0, 16, 15],
    [18, -6, 9, 8],
  ];
  for (const [px, pz, sx, sz] of puddles) {
    const p = makeMesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), puddleMat, {
      cast: false,
      recv: true,
    });
    p.position.set(px, 0.015, pz);
    root.add(p);
  }

  // Storm sea backdrop plane beyond quarry cliff (x > WORLD.quayX)
  const seaMat = ctx.mats.get('paint_blue');
  seaMat.roughness = 0.14;
  const sea = makeMesh(new THREE.PlaneGeometry(240, 260).rotateX(-Math.PI / 2), seaMat, {
    cast: false,
    recv: false,
  });
  sea.position.set(-70, WORLD.seaY, 0);
  root.add(sea);

  return {
    root,
    isPuddle: (x, z) => (x > 7 && x < 25 && Math.abs(z) < 11) || (Math.hypot(x + 8, z - 2) < 6),
    wetnessAt: (x, z) => {
      const box = ctx.level?.interiorBoxes?.[0];
      if (box && x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z) return 0.35;
      return 1.0;
    },
    update(dt: number) {
      // Gentle storm surface wetness shimmer while outdoors
      const inside =
        ctx.level?.interiorBoxes?.[0] &&
        ctx.camera.position.x > ctx.level.interiorBoxes[0].min.x &&
        ctx.camera.position.x < ctx.level.interiorBoxes[0].max.x &&
        Math.abs(ctx.camera.position.z) < 11;
      if (!inside && ctx.mats.uniforms.wet) {
        ctx.mats.uniforms.wet.value = 0.96 + 0.04 * Math.sin(ctx.time.t * 1.4 + dt * 0);
      }
    },
  };
}

export function showcaseMineGround(ctx: GameContext): ShowcaseResult {
  const rock = makeMesh(bevelBox(3, 1.5, 3, 0.06, 'bottom'), ctx.mats.get('steel_dark'));
  rock.position.set(0, 0, -4);
  ctx.scene.add(rock);
  return { cam: [-10, 2.6, 8], target: [8, 0.6, 0] };
}
