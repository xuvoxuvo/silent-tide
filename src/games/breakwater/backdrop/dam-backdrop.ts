/**
 * Breakwater-09 coastal skyline & rotating 32m lighthouse tower with volumetric sweeping dual beams.
 * 断潮 09 远景架构：32m 旋转灯塔与双束暖琥珀体积光柱 + 离岸防浪堤与航空警灯塔架。
 */

import * as THREE from 'three';
import { bevelBox, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { BackdropModule, GameContext, ShowcaseResult } from '../../../engine/core/types.js';
import BEAM_FRAG_RAW from '../shaders/lighthouse-beam.frag.glsl?raw';
import BEAM_VERT_RAW from '../shaders/lighthouse-beam.vert.glsl?raw';

export function createDamBackdrop(ctx: GameContext): BackdropModule {
  const root = new THREE.Group();
  root.name = 'dam-backdrop';
  ctx.scene.add(root);

  const g = new THREE.Group();
  const matConcrete = ctx.mats.get('concrete_dirty', { triplanar: true });
  const matSteel = ctx.mats.get('steel_dark', { triplanar: true });
  const matOrange = ctx.mats.get('paint_orange', { triplanar: true });
  const matAmberGlow = ctx.mats.emissive(0xffb85c, 16);
  const matRedBeacon = ctx.mats.emissive(0xff453a, 14);

  // ---- 32m Iconic Breakwater-09 Lighthouse on East offshore caisson (20, 0, -10) ----
  const lx = 20;
  const lz = -10;
  const addCyl = (rt: number, rb: number, h: number, y: number, seg: number, mat: THREE.Material, x = lx, z = lz) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    g.add(m);
  };
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(bevelBox(w, h, d, 0.05), mat);
    m.position.set(x, y, z);
    g.add(m);
  };

  // Concrete caisson foundation in surf + stepped lighthouse shaft
  addCyl(4.8, 5.4, 4.2, -0.3, 12, matConcrete);
  addCyl(3.0, 4.0, 14.0, 8.8, 14, matConcrete);
  addCyl(2.4, 3.0, 9.0, 20.3, 14, matOrange);
  addCyl(3.2, 2.5, 1.2, 25.4, 14, matSteel);
  addCyl(1.75, 1.75, 2.8, 27.4, 12, matAmberGlow); // Glowing lantern room
  addCyl(2.2, 2.2, 0.6, 29.1, 14, matSteel); // Roof cap
  addCyl(0.14, 0.25, 3.2, 31.0, 8, matSteel);
  addCyl(0.28, 0.28, 0.3, 32.6, 8, matRedBeacon);

  // Connecting steel truss catwalk bridge from Turbine Hall roof to Lighthouse caisson
  addBox(10.0, 0.6, 2.2, 15.0, 2.2, -10, matSteel);

  // Distant offshore tidal barrier pylons & dark breakwater seawalls
  const seaStructures: Array<[number, number, number, number, number]> = [
    [-42, -26, 28, 12, 8],
    [-48, 18, 22, 16, 10],
    [42, 20, 20, 14, 12],
    [44, -36, 34, 10, 8],
  ];
  for (const [sx, sz, w, h, d] of seaStructures) {
    addBox(w, h, d, sx, h * 0.5 - 2, sz, matConcrete);
    addBox(1.2, h + 14, 1.2, sx, (h + 14) * 0.5 - 2, sz, matSteel);
    const mastTop = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), matRedBeacon);
    mastTop.position.set(sx, h + 12.2, sz);
    g.add(mastTop);
  }

  root.add(mergeStaticGroup(g, { castShadow: false, receiveShadow: false }));

  // Rotating dual volumetric warm-amber lighthouse beams at y = 27.4
  const beaconHead = new THREE.Group();
  beaconHead.position.set(lx, 27.4, lz);
  root.add(beaconHead);

  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffc97a) },
      uOpacity: { value: 0.42 },
    },
    vertexShader: BEAM_VERT_RAW,
    fragmentShader: BEAM_FRAG_RAW,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    fog: false,
  });

  const makeCone = (dirSign: number) => {
    const c = new THREE.ConeGeometry(4.2, 46, 24, 1, true);
    c.translate(0, -23, 0);
    c.rotateX(dirSign * (Math.PI * 0.5 - 0.14));
    const mesh = new THREE.Mesh(c, beamMat);
    mesh.frustumCulled = false;
    return mesh;
  };
  beaconHead.add(makeCone(1), makeCone(-1));

  // Subtle sweeping warm point halo near lantern head
  const lanternLight = new THREE.PointLight(0xffb85c, 22, 48, 1.4);
  lanternLight.position.set(0, 0, 0);
  beaconHead.add(lanternLight);

  return {
    root,
    update(dt: number) {
      beaconHead.rotation.y += dt * 0.48;
    },
  };
}

export function showcaseMineBackdrop(ctx: GameContext): ShowcaseResult {
  const b = createDamBackdrop(ctx);
  return {
    cam: [-14, 7, 22],
    target: [18, 16, -10],
    update: (dt: number) => b.update(dt),
  };
}
