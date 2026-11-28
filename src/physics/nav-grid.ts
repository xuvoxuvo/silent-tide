/**
 * 2D spatial navigation grid, Octile A* pathfinding, and Bresenham LOS string-pulling.
 * 二维可通行栅格、Octile A* 寻路与 Bresenham 视线拉直平滑。
 */

import * as THREE from 'three';
import { WORLD } from '../core/config.js';
import type { CollisionBox, NavGrid } from '../core/types.js';

const STEP_HEIGHT = 0.42;
const CELL_SIZE = 0.5;
const MIN_X = -40;
const MAX_X = 31;
const MIN_Z = -32;
const MAX_Z = 30;
const COLS = Math.round((MAX_X - MIN_X) / CELL_SIZE);
const ROWS = Math.round((MAX_Z - MIN_Z) / CELL_SIZE);
const PAD_RADIUS = 0.5;

export interface NavGridController extends NavGrid {
  markDirty(): void;
  rebuild(): void;
}

export function createNavGrid(boxes: CollisionBox[]): NavGridController {
  let dirty = true;
  let blocked = new Uint8Array(COLS * ROWS);

  const gScore = new Float32Array(COLS * ROWS);
  const cameFrom = new Int32Array(COLS * ROWS);
  const seenGen = new Uint32Array(COLS * ROWS);
  const closedGen = new Uint32Array(COLS * ROWS);
  let searchGen = 0;
  const heapNodes: number[] = [];
  const heapF: number[] = [];

  function ensureBuilt(): void {
    if (dirty) rebuild();
  }

  function rebuild(): void {
    blocked = new Uint8Array(COLS * ROWS);
    dirty = false;
    for (const box of boxes) {
      if (box.noNav || box.bulletOnly || box.max.y < STEP_HEIGHT + 0.05 || box.min.y > 1.5) continue;
      const x0 = Math.max(0, Math.floor((box.min.x - PAD_RADIUS - MIN_X) / CELL_SIZE));
      const x1 = Math.min(COLS - 1, Math.floor((box.max.x + PAD_RADIUS - MIN_X) / CELL_SIZE));
      const z0 = Math.max(0, Math.floor((box.min.z - PAD_RADIUS - MIN_Z) / CELL_SIZE));
      const z1 = Math.min(ROWS - 1, Math.floor((box.max.z + PAD_RADIUS - MIN_Z) / CELL_SIZE));
      for (let gz = z0; gz <= z1; gz++) {
        for (let gx = x0; gx <= x1; gx++) blocked[gz * COLS + gx] = 1;
      }
    }
    for (let gz = 0; gz < ROWS; gz++) {
      for (let gx = 0; gx < COLS; gx++) {
        if (
          MIN_X + (gx + 0.5) * CELL_SIZE > WORLD.quayX - PAD_RADIUS ||
          gx === 0 ||
          gz === 0 ||
          gx === COLS - 1 ||
          gz === ROWS - 1
        ) {
          blocked[gz * COLS + gx] = 1;
        }
      }
    }
  }

  function cellAt(x: number, z: number): number {
    const gx = Math.floor((x - MIN_X) / CELL_SIZE);
    const gz = Math.floor((z - MIN_Z) / CELL_SIZE);
    return gx < 0 || gz < 0 || gx >= COLS || gz >= ROWS ? -1 : gz * COLS + gx;
  }

  function worldCenter(idx: number): THREE.Vector3 {
    return new THREE.Vector3(
      MIN_X + ((idx % COLS) + 0.5) * CELL_SIZE,
      0,
      MIN_Z + (Math.floor(idx / COLS) + 0.5) * CELL_SIZE
    );
  }

  function nearestWalkableCell(x: number, z: number): number {
    let gx = Math.floor((x - MIN_X) / CELL_SIZE);
    let gz = Math.floor((z - MIN_Z) / CELL_SIZE);
    gx = Math.max(0, Math.min(COLS - 1, gx));
    gz = Math.max(0, Math.min(ROWS - 1, gz));
    if (!blocked[gz * COLS + gx]) return gz * COLS + gx;

    for (let ring = 1; ring <= 12; ring++) {
      let best = -1;
      let bestD2 = 1e9;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const cx = gx + dx;
          const cz = gz + dz;
          if (cx < 0 || cz < 0 || cx >= COLS || cz >= ROWS) continue;
          if (!blocked[cz * COLS + cx]) {
            const d2 = dx * dx + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = cz * COLS + cx;
            }
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  function lineClearCells(a: number, b: number): boolean {
    let x0 = a % COLS;
    let z0 = Math.floor(a / COLS);
    const x1 = b % COLS;
    const z1 = Math.floor(b / COLS);
    const dx = Math.abs(x1 - x0);
    const dz = Math.abs(z1 - z0);
    const sx = x0 < x1 ? 1 : -1;
    const sz = z0 < z1 ? 1 : -1;
    let err = dx - dz;

    for (let iter = 0; iter < 600; iter++) {
      if (blocked[z0 * COLS + x0]) return false;
      if (x0 === x1 && z0 === z1) return true;
      const e2 = 2 * err;
      if (e2 > -dz && e2 < dx) {
        if (blocked[z0 * COLS + x0 + sx] || blocked[(z0 + sz) * COLS + x0]) return false;
        err += dx - dz;
        x0 += sx;
        z0 += sz;
      } else if (e2 > -dz) {
        err -= dz;
        x0 += sx;
      } else {
        err += dx;
        z0 += sz;
      }
    }
    return false;
  }

  function heapPush(node: number, fVal: number): void {
    let i = heapNodes.length;
    heapNodes.push(node);
    heapF.push(fVal);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heapF[parent] <= fVal) break;
      heapNodes[i] = heapNodes[parent];
      heapF[i] = heapF[parent];
      i = parent;
    }
    heapNodes[i] = node;
    heapF[i] = fVal;
  }

  function heapPop(): number {
    const top = heapNodes[0];
    const lastN = heapNodes.pop()!;
    const lastF = heapF.pop()!;
    const len = heapNodes.length;
    if (len) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= len) break;
        if (child + 1 < len && heapF[child + 1] < heapF[child]) child++;
        if (heapF[child] >= lastF) break;
        heapNodes[i] = heapNodes[child];
        heapF[i] = heapF[child];
        i = child;
      }
      heapNodes[i] = lastN;
      heapF[i] = lastF;
    }
    return top;
  }

  function findAStarPath(start: number, goal: number): number[] | null {
    searchGen++;
    heapNodes.length = 0;
    heapF.length = 0;
    const goalX = goal % COLS;
    const goalZ = Math.floor(goal / COLS);
    const heuristic = (idx: number): number => {
      const dx = Math.abs((idx % COLS) - goalX);
      const dz = Math.abs(Math.floor(idx / COLS) - goalZ);
      return dx + dz + (1.4142 - 2) * Math.min(dx, dz);
    };

    gScore[start] = 0;
    seenGen[start] = searchGen;
    cameFrom[start] = -1;
    heapPush(start, heuristic(start));

    let expansions = 0;
    while (heapNodes.length) {
      const cur = heapPop();
      if (cur === goal) break;
      if (closedGen[cur] === searchGen) continue;
      closedGen[cur] = searchGen;
      if (++expansions > 9000) return null;

      const cx = cur % COLS;
      const cz = Math.floor(cur / COLS);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nz < 0 || nx >= COLS || nz >= ROWS) continue;
          const nb = nz * COLS + nx;
          if (blocked[nb] || closedGen[nb] === searchGen) continue;
          if (dx && dz && (blocked[cz * COLS + nx] || blocked[nz * COLS + cx])) continue;
          const tentative = gScore[cur] + (dx && dz ? 1.4142 : 1);
          if (seenGen[nb] !== searchGen || tentative < gScore[nb]) {
            gScore[nb] = tentative;
            seenGen[nb] = searchGen;
            cameFrom[nb] = cur;
            heapPush(nb, tentative + heuristic(nb));
          }
        }
      }
    }

    if (seenGen[goal] !== searchGen) return null;
    const path: number[] = [];
    for (let cur = goal; cur !== -1; cur = cameFrom[cur]) path.push(cur);
    path.reverse();
    return path;
  }

  return {
    cell: CELL_SIZE,
    markDirty() {
      dirty = true;
    },
    rebuild,
    isWalkable(x: number, z: number): boolean {
      ensureBuilt();
      const idx = cellAt(x, z);
      return idx >= 0 && !blocked[idx];
    },
    findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] | null {
      ensureBuilt();
      const start = nearestWalkableCell(from.x, from.z);
      const goal = nearestWalkableCell(to.x, to.z);
      if (start < 0 || goal < 0) return null;
      if (start === goal) return [new THREE.Vector3(to.x, 0, to.z)];
      const raw = findAStarPath(start, goal);
      if (!raw) return null;

      const smooth: THREE.Vector3[] = [];
      let anchor = 0;
      while (anchor < raw.length - 1) {
        let next = anchor + 1;
        for (let probe = raw.length - 1; probe > anchor + 1; probe--) {
          if (lineClearCells(raw[anchor], raw[probe])) {
            next = probe;
            break;
          }
        }
        smooth.push(worldCenter(raw[next]));
        anchor = next;
      }
      if (cellAt(to.x, to.z) === goal && smooth.length) {
        smooth[smooth.length - 1].set(to.x, 0, to.z);
      }
      return smooth;
    },
    randomPoint(center: THREE.Vector3, radius: number): THREE.Vector3 {
      ensureBuilt();
      for (let attempt = 0; attempt < 24; attempt++) {
        const ang = Math.random() * 6.2832;
        const dist = Math.sqrt(Math.random()) * radius;
        const x = center.x + Math.cos(ang) * dist;
        const z = center.z + Math.sin(ang) * dist;
        const idx = cellAt(x, z);
        if (idx >= 0 && !blocked[idx]) return new THREE.Vector3(x, 0, z);
      }
      const fallback = nearestWalkableCell(center.x, center.z);
      return fallback >= 0 ? worldCenter(fallback) : new THREE.Vector3(center.x, 0, center.z);
    },
    clearLine(a: THREE.Vector3, b: THREE.Vector3): boolean {
      ensureBuilt();
      const ca = cellAt(a.x, a.z);
      const cb = cellAt(b.x, b.z);
      return ca >= 0 && cb >= 0 && lineClearCells(ca, cb);
    },
    _grid() {
      ensureBuilt();
      return {
        blocked,
        w: COLS,
        h: ROWS,
        minX: MIN_X,
        minZ: MIN_Z,
        cell: CELL_SIZE,
      };
    },
  };
}
