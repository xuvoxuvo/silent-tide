/**
 * Ground module orchestrator: wet apron, planar puddle reflection, ocean waves & GPU rain.
 * 地面系统总装：湿沥青、水洼平面反射、海面波浪与雨滴/水花系统。
 */

import * as THREE from 'three';
import { WORLD } from '../../../engine/core/config.js';
import type { GameContext, GroundModule, ShowcaseResult } from '../../../engine/core/types.js';
import { createApronMesh, createPlanarReflector } from './asphalt.js';
import {
  buildApronMarkingsTexture,
  buildDetailMaps,
  buildMaskData,
  makeDataTexture,
  MASK_RECT,
  sampleMaskBilinear,
} from './heightfield.js';
import { createOceanMesh, sampleSeaHeight } from './ocean.js';
import { createRainSystem } from './rain.js';

export async function createGround(ctx: GameContext): Promise<GroundModule> {
  const highTex = (ctx.quality.tex || 512) >= 1024;
  const maxAniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy?.() ?? 1);

  const maskRes = highTex ? 1024 : 512;
  const maskData = buildMaskData(maskRes);
  const maskTex = makeDataTexture(maskData, maskRes, { repeat: false, aniso: 2 });

  const detRes = highTex ? 512 : 256;
  const { det, nrm } = buildDetailMaps(detRes);
  const detailTex = makeDataTexture(det, detRes, { aniso: maxAniso });
  const detailNTex = makeDataTexture(nrm, detRes, { aniso: maxAniso });

  try {
    if (document.fonts?.load) {
      await Promise.race([
        document.fonts.load('900 40px "Big Shoulders Display"'),
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);
    }
  } catch {
    // Font fallback is acceptable
  }

  const marksTex = buildApronMarkingsTexture(highTex ? 2048 : 1024, maxAniso);
  const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blackTex.needsUpdate = true;

  const textures = {
    mask: maskTex,
    detail: detailTex,
    detailN: detailNTex,
    marks: marksTex,
    black: blackTex,
  };

  const group = new THREE.Group();
  group.name = 'ground';

  const apron = createApronMesh(ctx, textures);
  const ocean = createOceanMesh(ctx, textures);
  const rain = createRainSystem(ctx, maskTex);

  group.add(apron.mesh, ocean.mesh, ocean.skirt, rain.rain, rain.splash);
  ctx.scene.add(group);

  const planar = createPlanarReflector(ctx, apron.uniforms, [apron.mesh, ocean.mesh, rain.rain, rain.splash]);
  ctx.render?.addPrePass?.(planar.pass);

  const insideShed = (x: number, z: number): boolean => {
    const boxes = ctx.level?.interiorBoxes;
    if (!boxes) return false;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b?.min && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) return true;
    }
    return false;
  };

  const inMaskBounds = (x: number, z: number): boolean =>
    x > MASK_RECT.x0 && x < MASK_RECT.x0 + MASK_RECT.size && z > MASK_RECT.z0 && z < MASK_RECT.z0 + MASK_RECT.size;

  let elapsed = 0;

  const api: GroundModule = {
    root: group,
    apron: apron.mesh,
    sea: ocean.mesh,
    rain: rain.rain,
    planar,
    reflectionTarget: planar.target,
    reflectionCamera: planar.camera,
    maskTexture: maskTex,
    uniforms: apron.uniforms,

    puddleDepth(x: number, z: number) {
      return x > WORLD.quayX || !inMaskBounds(x, z) || insideShed(x, z)
        ? -0.2
        : 0.5 - sampleMaskBilinear(maskData, maskRes, x, z, 0);
    },

    isPuddle(x: number, z: number) {
      return api.puddleDepth(x, z) > 0.015;
    },

    wetnessAt(x: number, z: number) {
      if (x > WORLD.quayX) return 1;
      if (insideShed(x, z)) return 0.12;
      if (!inMaskBounds(x, z)) return 0.6;
      const depth = 0.5 - sampleMaskBilinear(maskData, maskRes, x, z, 0);
      if (depth > 0.015) return 1;
      const smooth = THREE.MathUtils.smoothstep;
      const soak = smooth(depth, -0.11, 0);
      const fringe = smooth(depth, -0.65, -0.02);
      const dry = 1 - smooth(sampleMaskBilinear(maskData, maskRes, x, z, 1) + fringe * 0.55, 0.2, 0.42);
      return Math.min(0.95, 0.25 + (1 - dry) * 0.4 + soak * 0.3);
    },

    seaHeight(x: number, z: number) {
      return sampleSeaHeight(x, z, elapsed);
    },

    setRain(v: number) {
      rain.setRain(v);
    },

    get rainLevel() {
      return rain.rainLevel;
    },

    setReflections(enabled: boolean) {
      planar.enabled = Boolean(enabled);
    },

    update(dt: number) {
      elapsed += dt;
      rain.update(dt);
      apron.uniforms.uTime.value = elapsed;
      apron.uniforms.uRain.value = rain.rainLevel;
      ocean.uniforms.uTime.value = elapsed;
    },
  };

  return api;
}

export async function showcase(ctx: GameContext): Promise<ShowcaseResult> {
  const placeholder = ctx.scene.children.find(
    (c: any) => c.isMesh && c.geometry?.type === 'PlaneGeometry' && c.geometry?.parameters?.width === 80
  );
  if (placeholder) ctx.scene.remove(placeholder);
  ctx.ground = await createGround(ctx);

  const group = new THREE.Group();
  const put = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    ry = 0
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const mat = (name: string) => ctx.mats.get(name);

  put(new THREE.BoxGeometry(6.06, 2.59, 2.44), mat('paint_red'), 3, 1.295, -0.2);
  put(new THREE.BoxGeometry(6.06, 2.59, 2.44), mat('paint_blue'), 9.4, 1.295, -0.2);
  put(new THREE.BoxGeometry(6.06, 2.59, 2.44), mat('paint_teal'), 9.4, 3.885, -0.2);
  put(new THREE.BoxGeometry(12.19, 2.59, 2.44), mat('paint_yellow'), 3, 1.295, 11.2);
  put(new THREE.BoxGeometry(6.06, 2.59, 2.44), mat('paint_white'), 12.4, 1.295, 11.2);
  put(new THREE.BoxGeometry(1.1, 1.1, 1.1), mat('paint_orange'), 5.6, 0.55, 4.7, 0.4);
  put(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), mat('plastic_blue'), 3.9, 0.44, 6.3);
  put(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), mat('steel_rust'), 4.6, 0.44, 6.6);
  put(new THREE.CylinderGeometry(0.06, 0.06, 5, 10), mat('steel_galv'), 12.5, 2.5, 6.2);
  put(new THREE.BoxGeometry(0.08, 1.6, 0.08), ctx.mats.emissive(0xff3a1c, 6), 6.6, 0.82, 2.6);
  put(new THREE.BoxGeometry(0.08, 1.6, 0.08), ctx.mats.emissive(0x35c8ff, 5), 2.2, 0.82, 3.2);
  put(new THREE.BoxGeometry(2.4, 0.08, 0.06), ctx.mats.emissive(0xfff0d0, 6), 9.4, 2.2, 1.06);
  put(new THREE.BoxGeometry(0.3, 0.12, 0.3), ctx.mats.emissive(0xffc070, 12), 12.5, 5, 6.2);
  put(new THREE.BoxGeometry(0.06, 1.2, 0.06), ctx.mats.emissive(0x58ff7a, 5), 23, 0.62, 8.2);
  put(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat('steel_dark'), 22.4, 0.6, 9.6, 0.3);

  ctx.scene.add(group);
  return {
    cam: [-9, 1.65, 5.6],
    target: [14, 0.4, 5],
  };
}

export { createGround as O1, showcase as BR };
