/**
 * Distant industrial quarry lattice cranes & stepped basalt silhouette peaks.
 * 远景矿区桁架巨型吊机、储矿筒仓与玄武岩远山剪影背景。
 */

import * as THREE from 'three';
import { bevelBox, mergeStaticGroup } from '../../../engine/core/geometry.js';
import type { BackdropModule, GameContext, ShowcaseResult } from '../../../engine/core/types.js';

export function createMineBackdrop(ctx: GameContext): BackdropModule {
  const root = new THREE.Group();
  root.name = 'mine-backdrop';
  ctx.scene.add(root);

  const g = new THREE.Group();
  const matSteel = ctx.mats.get('steel_dark', { triplanar: true });
  const matOrange = ctx.mats.get('paint_orange', { triplanar: true });
  const matConcrete = ctx.mats.get('concrete_dirty', { triplanar: true });
  const matGlow = ctx.mats.emissive(0xff5a40, 14);
  const matCyan = ctx.mats.emissive(0x22d3ee, 8);

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rz = 0): void => {
    const m = new THREE.Mesh(bevelBox(w, h, d, 0.05), mat);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    g.add(m);
  };

  // Trussed mining cranes with counterweights, lattice jibs & red aviation beacons
  const cranes: Array<[number, number, number, number]> = [
    [-46, -24, 32, 1],
    [-42, 20, 27, 1],
    [38, -20, 36, -1],
  ];
  for (const [tx, tz, h, dir] of cranes) {
    // 4-leg tapered lattice mast
    for (const sx of [-1.1, 1.1]) {
      for (const sz of [-1.1, 1.1]) {
        addBox(0.32, h, 0.32, tx + sx, h * 0.5, tz + sz, matSteel);
      }
    }
    for (let y = 4; y < h; y += 5) {
      addBox(2.4, 0.25, 2.4, tx, y, tz, matSteel);
    }
    // Rotating turret cab + extended boom + cable + counterweight
    addBox(4.2, 2.6, 3.2, tx, h - 1.2, tz, matOrange);
    addBox(24, 1.1, 1.3, tx + dir * 8.5, h + 0.3, tz, matOrange, dir * 0.08);
    addBox(5.5, 2.2, 2.6, tx - dir * 5.2, h - 0.6, tz, matSteel);
    addBox(0.18, 12, 0.18, tx + dir * 18, h - 5.2, tz, matSteel);
    addBox(1.4, 1.0, 1.4, tx + dir * 18, h - 11.4, tz, matOrange);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), matGlow);
    beacon.position.set(tx, h + 1.6, tz);
    g.add(beacon);
    const tipBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), matGlow);
    tipBeacon.position.set(tx + dir * 20.2, h + 1.1, tz);
    g.add(tipBeacon);
  }

  // Distant basalt mesa silhouettes framing horizon
  const peaks: Array<[number, number, number, number]> = [
    [-58, -42, 9, 26],
    [-64, 0, 11, 32],
    [-55, 42, 8, 28],
    [48, -36, 12, 34],
    [52, 28, 10, 30],
  ];
  for (const [px, pz, r, ph] of peaks) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, ph, 6), matConcrete);
    col.position.set(px, ph * 0.45, pz);
    g.add(col);
  }

  // Industrial ore storage silos on horizon ridge
  for (const sz of [-12, -5, 2]) {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 13, 14), matSteel);
    silo.position.set(-48, 6.5, sz);
    g.add(silo);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.4, 14), matCyan);
    ring.position.set(-48, 11.5, sz);
    g.add(ring);
  }

  root.add(mergeStaticGroup(g, { castShadow: false, receiveShadow: false }));
  return { root, update() {} };
}

export function showcaseMineBackdrop(ctx: GameContext): ShowcaseResult {
  createMineBackdrop(ctx);
  return { cam: [-12, 8, 22], target: [-36, 14, -8] };
}
