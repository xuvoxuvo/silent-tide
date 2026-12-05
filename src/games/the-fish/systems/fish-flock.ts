/**
 * Luminous White Origami Light-Fish Flock & Echo Guide Fish powered by `yuka` Boids + Steering.
 *  - Ambient spirit-fish flocks orbiting the Prologue Silver Spirit Tree / silhouette of "You"
 *  - Cast Echo Guide Fish swimming out 12m along gaze (or curving gently toward the chapter goal)
 *  - Finale dispersal flight toward the northern golden bell mountain peak
 *
 * 基于 yuka 的白色折纸光鱼群流与轻唤引导鱼系统（Boids 集群 + Seek 导向 + 尾鳍摆动）。
 */

import * as THREE from 'three';
import {
  AlignmentBehavior,
  CohesionBehavior,
  EntityManager,
  SeekBehavior,
  SeparationBehavior,
  Vector3 as YukaVec3,
  Vehicle,
  WanderBehavior,
} from 'yuka';
import { hexRgb, OrigamiMeshBuilder } from '../../fe/geo/fe-geo.js';
import type { FeMaterialSystem } from '../../fe/materials/fe-materials.js';

interface EchoFishInstance {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  goal: THREE.Vector3 | null;
  age: number;
  maxAge: number;
}

export interface FishFlockHandle {
  group: THREE.Group;
  spawnFlock(center: THREE.Vector3, count: number, radius?: number): void;
  setFlockTarget(target: THREE.Vector3, speedMult?: number): void;
  spawnEchoFish(origin: THREE.Vector3, dir: THREE.Vector3, guideTarget?: THREE.Vector3 | null): void;
  clear(): void;
  update(dt: number, elapsed: number, waterY?: number | null): void;
}

function createOrigamiLightFishGeometry(scale = 1): THREE.BufferGeometry {
  const b = new OrigamiMeshBuilder();
  const pearl = hexRgb(0xffffff, 1.35);
  const cyan = hexRgb(0x7ff6ff, 1.2);
  const gold = hexRgb(0xffe69c, 1.15);

  const nose = new THREE.Vector3(0, 0, 0.34 * scale);
  const dorsal = new THREE.Vector3(0, 0.11 * scale, 0.04 * scale);
  const ventral = new THREE.Vector3(0, -0.09 * scale, 0.04 * scale);
  const left = new THREE.Vector3(-0.08 * scale, 0, 0.06 * scale);
  const right = new THREE.Vector3(0.08 * scale, 0, 0.06 * scale);
  const tailBase = new THREE.Vector3(0, 0, -0.22 * scale);
  const tailTop = new THREE.Vector3(0, 0.15 * scale, -0.44 * scale);
  const tailBot = new THREE.Vector3(0, -0.14 * scale, -0.42 * scale);

  // Sculpted origami fish hull
  b.addTri(nose, dorsal, right, pearl, pearl, cyan, 0, 0.06, 0.06);
  b.addTri(nose, left, dorsal, pearl, cyan, pearl, 0, 0.06, 0.06);
  b.addTri(nose, right, ventral, pearl, cyan, gold, 0, 0.06, 0.06);
  b.addTri(nose, ventral, left, pearl, gold, cyan, 0, 0.06, 0.06);
  b.addTri(dorsal, tailBase, right, pearl, cyan, cyan, 0.06, 0.25, 0.08);
  b.addTri(dorsal, left, tailBase, pearl, cyan, cyan, 0.06, 0.08, 0.25);
  b.addTri(ventral, right, tailBase, gold, cyan, cyan, 0.06, 0.08, 0.25);
  b.addTri(ventral, tailBase, left, gold, cyan, cyan, 0.06, 0.25, 0.08);
  // Forked translucent origami tail fin
  b.addTri(tailBase, tailTop, tailBot, cyan, pearl, gold, 0.28, 0.65, 0.65);

  return b.buildGeometry();
}

export function createFishFlockSystem(mats: FeMaterialSystem): FishFlockHandle {
  const group = new THREE.Group();
  group.name = 'fish-yuka-flock';

  const entityManager = new EntityManager();
  const fishGeo = createOrigamiLightFishGeometry(1.0);
  const echoFishGeo = createOrigamiLightFishGeometry(1.55);

  const flockMeshes: THREE.Mesh[] = [];
  const flockSeekBehaviors: SeekBehavior[] = [];
  const flockTarget = new YukaVec3(0, 3, -24);
  let flockCenter = new THREE.Vector3(0, 3, -24);
  let flockOrbitRadius = 3.2;

  const echoFishList: EchoFishInstance[] = [];
  const _dir = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _toGoal = new THREE.Vector3();

  function clear(): void {
    entityManager.clear();
    for (const m of flockMeshes) group.remove(m);
    flockMeshes.length = 0;
    flockSeekBehaviors.length = 0;
    for (const ef of echoFishList) group.remove(ef.mesh);
    echoFishList.length = 0;
  }

  return {
    group,

    spawnFlock(center: THREE.Vector3, count: number, radius = 3.2): void {
      flockCenter.copy(center);
      flockOrbitRadius = radius;
      flockTarget.set(center.x, center.y, center.z);

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(fishGeo, i % 3 === 0 ? mats.glowStrongMat : mats.glowMat);
        mesh.scale.setScalar(0.65 + (i % 5) * 0.14);
        group.add(mesh);
        flockMeshes.push(mesh);

        const vehicle = new Vehicle();
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const r = radius * (0.4 + ((i * 37) % 10) / 14);
        vehicle.position.set(
          center.x + Math.cos(ang) * r,
          center.y + Math.sin(i * 1.7) * 1.4,
          center.z + Math.sin(ang) * r,
        );
        vehicle.maxSpeed = 3.2 + (i % 4) * 0.45;
        vehicle.maxForce = 5.5;
        vehicle.neighborhoodRadius = 4.0;
        vehicle.updateNeighborhood = true;

        const sep = new SeparationBehavior();
        sep.weight = 1.6;
        const ali = new AlignmentBehavior();
        ali.weight = 0.9;
        const coh = new CohesionBehavior();
        coh.weight = 0.85;
        const wander = new WanderBehavior(1.4, 2.5, 1.2);
        wander.weight = 0.7;
        const seek = new SeekBehavior(flockTarget);
        seek.weight = 1.25;
        flockSeekBehaviors.push(seek);

        vehicle.steering.add(sep);
        vehicle.steering.add(ali);
        vehicle.steering.add(coh);
        vehicle.steering.add(wander);
        vehicle.steering.add(seek);

        vehicle.setRenderComponent(mesh, (ent, comp: THREE.Mesh) => {
          comp.position.set(ent.position.x, ent.position.y, ent.position.z);
          comp.quaternion.set(ent.rotation.x, ent.rotation.y, ent.rotation.z, ent.rotation.w);
        });

        entityManager.add(vehicle);
      }
    },

    setFlockTarget(target: THREE.Vector3, speedMult = 1): void {
      flockCenter.copy(target);
      flockTarget.set(target.x, target.y, target.z);
      for (const ent of entityManager.entities) {
        ent.maxSpeed = 3.6 * speedMult;
      }
      for (const seek of flockSeekBehaviors) {
        seek.weight = speedMult > 1.2 ? 2.6 : 1.25;
      }
    },

    spawnEchoFish(origin: THREE.Vector3, dir: THREE.Vector3, guideTarget?: THREE.Vector3 | null): void {
      const mesh = new THREE.Mesh(echoFishGeo, mats.glowStrongMat);
      const start = origin.clone().addScaledVector(dir, 1.2);
      start.y = Math.max(start.y - 0.15, 0.55);
      mesh.position.copy(start);
      group.add(mesh);

      const vel = dir.clone().normalize().multiplyScalar(5.8);
      vel.y *= 0.25;
      echoFishList.push({
        mesh,
        pos: start,
        vel,
        goal: guideTarget ? guideTarget.clone() : null,
        age: 0,
        maxAge: 2.8,
      });
    },

    clear,

    update(dt: number, elapsed: number, waterY?: number | null): void {
      // Gently orbit flock target around anchor so white fish swirl gracefully like a living silhouette
      const orbitX = flockCenter.x + Math.cos(elapsed * 0.65) * (flockOrbitRadius * 0.42);
      const orbitY = flockCenter.y + Math.sin(elapsed * 0.9) * 0.55;
      const orbitZ = flockCenter.z + Math.sin(elapsed * 0.65) * (flockOrbitRadius * 0.42);
      flockTarget.set(orbitX, orbitY, orbitZ);

      entityManager.update(Math.min(dt, 0.05));

      // Update Cast Echo Guide Fish
      for (let i = echoFishList.length - 1; i >= 0; i--) {
        const ef = echoFishList[i];
        ef.age += dt;
        if (ef.age >= ef.maxAge) {
          group.remove(ef.mesh);
          echoFishList.splice(i, 1);
          continue;
        }

        // After 0.45s, gently curve toward the chapter's dream direction / goal beacon
        if (ef.goal && ef.age > 0.35) {
          _toGoal.subVectors(ef.goal, ef.pos);
          const d = _toGoal.length();
          if (d > 0.8) {
            _toGoal.multiplyScalar(1 / d);
            ef.vel.lerp(_toGoal.multiplyScalar(6.2), Math.min(1, dt * 2.4));
          }
        }

        // Undulating swim wave
        ef.pos.addScaledVector(ef.vel, dt);
        ef.pos.y += Math.sin(elapsed * 7.5 + i) * 0.012;
        ef.mesh.position.copy(ef.pos);

        // Emit water ripples when skimming near the lake surface
        if (waterY !== null && waterY !== undefined && Math.abs(ef.pos.y - waterY) < 1.1 && Math.floor(ef.age * 8) !== Math.floor((ef.age - dt) * 8)) {
          mats.addRipple(ef.pos.x, ef.pos.z, 0.72);
        }

        _dir.copy(ef.vel);
        if (_dir.lengthSq() > 1e-4) {
          _look.copy(ef.pos).add(_dir);
          ef.mesh.lookAt(_look);
        }

        const fade = ef.age < 0.25 ? ef.age / 0.25 : ef.age > ef.maxAge - 0.75 ? (ef.maxAge - ef.age) / 0.75 : 1;
        ef.mesh.scale.setScalar(Math.max(0.05, fade));
      }
    },
  };
}
