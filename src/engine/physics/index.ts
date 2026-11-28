/**
 * Spatial-hash AABB collision world, player capsule sweep/resolution, and raycasting.
 * 空间哈希 AABB 碰撞世界、玩家胶囊体碰撞解算与射线检测。
 */

import * as THREE from 'three';
import { WORLD } from '../core/config.js';
import type { CapsuleMoveResult, CollisionBox, GameContext, PhysicsModule, RaycastHit } from '../core/types.js';
import { createNavGrid } from './nav-grid.js';

const STEP_HEIGHT = 0.42;

function toVector3(v: THREE.Vector3 | number[]): THREE.Vector3 {
  return (v as THREE.Vector3).isVector3
    ? (v as THREE.Vector3).clone()
    : new THREE.Vector3((v as number[])[0], (v as number[])[1], (v as number[])[2]);
}

export function createPhysics(ctx: GameContext): PhysicsModule {
  const boxes: CollisionBox[] = [];
  const losDir = new THREE.Vector3();
  const nav = createNavGrid(boxes);

  const api: PhysicsModule = {
    boxes,
    bounds: {
      min: WORLD.min.clone(),
      max: WORLD.max.clone(),
    },

    addBox(min: THREE.Vector3 | number[], max: THREE.Vector3 | number[], opts: Record<string, any> = {}): CollisionBox {
      const a = toVector3(min);
      const b = toVector3(max);
      const box: CollisionBox = {
        min: new THREE.Vector3(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z)),
        max: new THREE.Vector3(Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)),
        surface: opts.surface || 'concrete',
        tag: opts.tag || '',
        noNav: !!opts.noNav,
        bulletOnly: !!opts.bulletOnly,
        playerOnly: !!opts.playerOnly,
      };
      boxes.push(box);
      nav.markDirty();
      return box;
    },

    removeBox(box: CollisionBox): void {
      const idx = boxes.indexOf(box);
      if (idx >= 0) {
        boxes.splice(idx, 1);
        nav.markDirty();
      }
    },

    build(): void {
      nav.rebuild();
    },

    raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 500): RaycastHit | null {
      let bestDist = maxDist;
      let hitBox: CollisionBox | null = null;
      let hitAxis = -1;
      let hitSign = 0;
      let planeHit = 0; // 1 = apron ground, 2 = ocean water

      const ox = origin.x;
      const oy = origin.y;
      const oz = origin.z;
      const dx = dir.x;
      const dy = dir.y;
      const dz = dir.z;

      if (dy < -1e-6) {
        const tGround = (WORLD.groundY - oy) / dy;
        if (tGround > 0 && tGround < bestDist) {
          if (ox + dx * tGround <= WORLD.quayX) {
            bestDist = tGround;
            planeHit = 1;
          } else {
            const tSea = (WORLD.seaY - oy) / dy;
            if (tSea > 0 && tSea < bestDist) {
              bestDist = tSea;
              planeHit = 2;
            }
          }
        }
      }

      const invX = dx === 0 ? Infinity : 1 / dx;
      const invY = dy === 0 ? Infinity : 1 / dy;
      const invZ = dz === 0 ? Infinity : 1 / dz;

      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.playerOnly) continue;

        let tMin = 0;
        let tMax = bestDist;
        let axis = -1;
        let sign = 0;

        if (dx !== 0) {
          let t1 = (box.min.x - ox) * invX;
          let t2 = (box.max.x - ox) * invX;
          let s = -1;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
            s = 1;
          }
          if (t1 > tMin) {
            tMin = t1;
            axis = 0;
            sign = s;
          }
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) continue;
        } else if (ox < box.min.x || ox > box.max.x) {
          continue;
        }

        if (dy !== 0) {
          let t1 = (box.min.y - oy) * invY;
          let t2 = (box.max.y - oy) * invY;
          let s = -1;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
            s = 1;
          }
          if (t1 > tMin) {
            tMin = t1;
            axis = 1;
            sign = s;
          }
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) continue;
        } else if (oy < box.min.y || oy > box.max.y) {
          continue;
        }

        if (dz !== 0) {
          let t1 = (box.min.z - oz) * invZ;
          let t2 = (box.max.z - oz) * invZ;
          let s = -1;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
            s = 1;
          }
          if (t1 > tMin) {
            tMin = t1;
            axis = 2;
            sign = s;
          }
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) continue;
        } else if (oz < box.min.z || oz > box.max.z) {
          continue;
        }

        if (axis >= 0) {
          bestDist = tMin;
          hitBox = box;
          hitAxis = axis;
          hitSign = sign;
          planeHit = 0;
        }
      }

      if (!hitBox && !planeHit) return null;
      const point = new THREE.Vector3(ox + dx * bestDist, oy + dy * bestDist, oz + dz * bestDist);
      if (planeHit) {
        return {
          dist: bestDist,
          point,
          normal: new THREE.Vector3(0, 1, 0),
          surface:
            planeHit === 2
              ? 'water'
              : ctx.level && ctx.level.groundSurfaceAt
                ? ctx.level.groundSurfaceAt(point.x, point.z)
                : 'concrete',
          box: null,
        };
      }

      const normal = new THREE.Vector3();
      normal.setComponent(hitAxis as 0 | 1 | 2, hitSign);
      return {
        dist: bestDist,
        point,
        normal,
        surface: hitBox!.surface,
        box: hitBox,
      };
    },

    lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean {
      losDir.subVectors(b, a);
      const len = losDir.length();
      if (len < 1e-4) return true;
      losDir.multiplyScalar(1 / len);
      return !api.raycast(a, losDir, len - 0.05);
    },

    groundHeight(x: number, z: number, maxY = 50): number {
      let best = x <= WORLD.quayX ? WORLD.groundY : WORLD.seaY;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (
          !box.bulletOnly &&
          x >= box.min.x &&
          x <= box.max.x &&
          z >= box.min.z &&
          z <= box.max.z &&
          box.max.y <= maxY &&
          box.max.y > best
        ) {
          best = box.max.y;
        }
      }
      return best;
    },

    moveCapsule(
      pos: THREE.Vector3,
      vel: THREE.Vector3,
      dt: number,
      radius = 0.32,
      height = 1.8,
      stepUp = true
    ): CapsuleMoveResult {
      const res: CapsuleMoveResult = {
        onGround: false,
        hitWall: false,
        hitCeil: false,
        surface: 'concrete',
      };

      const stepX = vel.x * dt;
      const stepZ = vel.z * dt;
      const substeps = Math.max(1, Math.ceil(Math.hypot(stepX, stepZ) / (radius * 0.6)));
      const startY = pos.y;

      for (let step = 0; step < substeps; step++) {
        pos.x += stepX / substeps;
        pos.z += stepZ / substeps;

        for (let iter = 0; iter < 3; iter++) {
          let moved = false;
          for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            if (box.bulletOnly || box.max.y <= pos.y + (stepUp ? STEP_HEIGHT : 0.08) || box.min.y >= pos.y + height) {
              continue;
            }
            const cx = Math.max(box.min.x, Math.min(box.max.x, pos.x));
            const cz = Math.max(box.min.z, Math.min(box.max.z, pos.z));
            let dx = pos.x - cx;
            let dz = pos.z - cz;
            const d2 = dx * dx + dz * dz;
            if (d2 >= radius * radius) continue;

            if (d2 > 1e-10) {
              const d = Math.sqrt(d2);
              const push = radius - d;
              dx /= d;
              dz /= d;
              pos.x += dx * push;
              pos.z += dz * push;
              const vn = vel.x * dx + vel.z * dz;
              if (vn < 0) {
                vel.x -= dx * vn;
                vel.z -= dz * vn;
              }
            } else {
              const penLeft = pos.x - box.min.x;
              const penRight = box.max.x - pos.x;
              const penBack = pos.z - box.min.z;
              const penFront = box.max.z - pos.z;
              const minPen = Math.min(penLeft, penRight, penBack, penFront);
              if (minPen === penLeft) {
                pos.x = box.min.x - radius;
                if (vel.x > 0) vel.x = 0;
              } else if (minPen === penRight) {
                pos.x = box.max.x + radius;
                if (vel.x < 0) vel.x = 0;
              } else if (minPen === penBack) {
                pos.z = box.min.z - radius;
                if (vel.z > 0) vel.z = 0;
              } else {
                pos.z = box.max.z + radius;
                if (vel.z < 0) vel.z = 0;
              }
            }
            moved = true;
            res.hitWall = true;
          }
          if (!moved) break;
        }
      }

      const nextY = pos.y + vel.y * dt;
      const footRadius = radius * 0.7;
      let floorY = pos.x <= WORLD.quayX + footRadius ? WORLD.groundY : -50;
      let floorSurface: string | null = null;
      let ceilY = Infinity;
      const maxStepY = startY + (stepUp ? STEP_HEIGHT : 0.08) + 1e-4;

      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (
          box.bulletOnly ||
          pos.x + footRadius < box.min.x ||
          pos.x - footRadius > box.max.x ||
          pos.z + footRadius < box.min.z ||
          pos.z - footRadius > box.max.z
        ) {
          continue;
        }
        if (box.max.y <= maxStepY && box.max.y > floorY) {
          floorY = box.max.y;
          floorSurface = box.surface;
        }
        if (box.min.y >= startY + height - 0.05 && box.min.y < ceilY) {
          ceilY = box.min.y;
        }
      }

      if (vel.y > 0 && nextY + height > ceilY) {
        pos.y = ceilY - height;
        vel.y = 0;
        res.hitCeil = true;
      } else if (nextY <= floorY) {
        pos.y = floorY;
        if (vel.y < 0) vel.y = 0;
        res.onGround = true;
      } else if (stepUp && vel.y <= 0 && nextY - floorY < STEP_HEIGHT) {
        pos.y = floorY;
        vel.y = 0;
        res.onGround = true;
      } else {
        pos.y = nextY;
      }

      if (res.onGround) {
        res.surface =
          floorSurface ||
          (ctx.level && ctx.level.groundSurfaceAt ? ctx.level.groundSurfaceAt(pos.x, pos.z) : 'concrete');
      }
      return res;
    },

    nav,
  };

  return api;
}

export { createPhysics as d3 };
