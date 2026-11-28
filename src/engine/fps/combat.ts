/**
 * Hitbox registry, raycast hit resolution, damage dispatch, and hitmarker events.
 * 命中判定箱注册表、伤害分发与命中反馈事件。
 */

import * as THREE from 'three';
import type { CombatModule, CombatStats, GameContext, ShotResult } from '../core/types.js';

const tmpEnemyPos = new THREE.Vector3();
const tmpDiff = new THREE.Vector3();

export function createCombat(ctx: GameContext): CombatModule {
  const stats: CombatStats = {
    shots: 0,
    hits: 0,
    kills: 0,
  };

  ctx.events.on('enemy:killed', () => {
    stats.kills++;
  });

  return {
    stats,
    reset() {
      stats.shots = 0;
      stats.hits = 0;
      stats.kills = 0;
    },

    playerShot(origin: THREE.Vector3, dir: THREE.Vector3, opts: { damage?: number; range?: number; impulse?: number } = {}): ShotResult | null {
      const { damage = 28, range = 300 } = opts;
      stats.shots++;

      const worldHit = ctx.physics.raycast(origin, dir, range);
      const enemyHit = ctx.enemies.raycast(origin, dir, worldHit ? worldHit.dist : range);

      if (enemyHit) {
        stats.hits++;
        const mult = enemyHit.part === 'weak' ? 2.2 : 1;
        const killed = enemyHit.enemy.damage(damage * mult, enemyHit.point, dir, enemyHit.part) === true;
        const result: ShotResult = {
          point: enemyHit.point,
          normal: enemyHit.normal || dir.clone().negate(),
          dist: enemyHit.dist,
          surface: 'enemy',
          enemy: enemyHit.enemy,
          part: enemyHit.part,
          dir,
          from: 'player',
          killed,
        };
        ctx.events.emit('impact', result);
        ctx.events.emit('player:hitEnemy', {
          enemy: enemyHit.enemy,
          part: enemyHit.part,
          killed,
          weak: enemyHit.part === 'weak',
        });
        return result;
      }

      if (worldHit) {
        const result: ShotResult = {
          point: worldHit.point,
          normal: worldHit.normal,
          dist: worldHit.dist,
          surface: worldHit.surface,
          box: worldHit.box,
          enemy: null,
          dir,
          from: 'player',
        };
        ctx.events.emit('impact', result);
        return result;
      }

      return null;
    },

    enemyShot(origin: THREE.Vector3, dir: THREE.Vector3, opts: { damage?: number; range?: number } = {}): boolean {
      const { damage = 6, range = 200 } = opts;
      const worldHit = ctx.physics.raycast(origin, dir, range);
      const maxDist = worldHit ? worldHit.dist : range;
      const player = ctx.player;

      if (player && player.alive) {
        const toPlayer = tmpEnemyPos.copy(player.pos);
        toPlayer.y += 1;
        const proj = toPlayer.sub(origin).dot(dir);
        if (proj > 0 && proj < maxDist) {
          tmpDiff.copy(origin).addScaledVector(dir, proj);
          const dy = Math.abs(tmpDiff.y - (player.pos.y + 0.95));
          if (Math.hypot(tmpDiff.x - player.pos.x, tmpDiff.z - player.pos.z) < 0.38 && dy < 0.95) {
            player.damage(damage, origin);
            return true;
          }
        }
      }

      if (worldHit) {
        ctx.events.emit('impact', {
          point: worldHit.point,
          normal: worldHit.normal,
          dist: worldHit.dist,
          surface: worldHit.surface,
          enemy: null,
          dir,
          from: 'enemy',
        });
      }
      return false;
    },

    explode(center: THREE.Vector3, radius = 5, damage = 80, _source = 'player') {
      for (const enemy of ctx.enemies.list) {
        if (!enemy.alive) continue;
        const d = enemy.pos.distanceTo(center);
        if (d < radius && ctx.physics.lineOfSight(center, tmpEnemyPos.copy(enemy.pos).setY(enemy.pos.y + 0.5))) {
          enemy.damage(damage * (1 - d / radius), enemy.pos, tmpDiff.copy(enemy.pos).sub(center).normalize(), 'body');
        }
      }
      const player = ctx.player;
      if (player && player.alive) {
        const d = tmpEnemyPos.copy(player.pos).setY(player.pos.y + 1).distanceTo(center);
        if (d < radius && ctx.physics.lineOfSight(center, tmpEnemyPos.copy(player.pos).setY(player.pos.y + 1))) {
          player.damage(damage * 0.5 * (1 - d / radius), center);
        }
      }
    },
  };
}

export { createCombat as zv };
