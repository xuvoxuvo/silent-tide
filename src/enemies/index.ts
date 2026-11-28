/**
 * Enemy manager, instanced plasma projectiles, shared searchlight proxy & showcase scenes.
 * 敌人系统总控：对象池、警觉协同令牌、等离子弹道实例化、动态探照灯池与展台路由。
 */

import * as THREE from 'three';
import { sa } from '../core/geometry.js';
import { il } from '../core/rng.js';
import type { EnemiesModule, EnemyInstance, EnemyRaycastHit, GameContext, ShowcaseResult } from '../core/types.js';
import {
  type EnemyManagerHandle,
  type EnemyMaterials,
  HC,
  type InternalEnemyInstance,
  type RayHitAccum,
} from './rig-core.js';
import { Kv, Q_, Z_, Zv, iM, j_ } from './assets/saltline-units.js';

export const Ui = {
  gull: Zv,
  hound: Kv,
  sightRange: 45,
  sightCone: 200,
  loseSight: 4,
  searchTime: 8,
  hearRadius: 45,
  maxTokens: 2,
  maxTokensCrowd: 3,
  tokenGap: 1.25,
  exposureUp: 0.1,
  exposureDown: 0.45,
  poolGulls: 10,
  poolHounds: 8,
  maxWrecks: 5,
  maxBolts: 32,
};

const BC = Math.cos(((Ui.sightCone / 2) * Math.PI) / 180);
const oM = new THREE.Vector3();
const Qv = new THREE.Vector3();
const rM = new THREE.Quaternion();
const aM = new THREE.Matrix4();
const lM = new THREE.Vector3(1, 1, 1);
const OC = new THREE.Vector3(0, 0, 1);
const cM = new THREE.Vector3();
const uM = new THREE.Vector3();

interface BoltSlot {
  on: boolean;
  life: number;
  len: number;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  from: THREE.Vector3;
}

export async function Em(ctx: GameContext): Promise<EnemiesModule> {
  const rng = il(+(ctx.params && ctx.params.eseed ? ctx.params.eseed : 9001));
  const activeList: InternalEnemyInstance[] = [];
  const wrecks: InternalEnemyInstance[] = [];
  const group = new THREE.Group();
  group.name = 'enemies';
  ctx.scene.add(group);

  const glowSrc = ctx.mats.emissive(16777215, 1);
  const glowMat = glowSrc && glowSrc.isMeshBasicMaterial ? glowSrc.clone() : new THREE.MeshBasicMaterial();
  glowMat.color.setRGB(1, 1, 1);
  glowMat.vertexColors = true;
  glowMat.needsUpdate = true;

  const lensSrc = ctx.mats.emissive(16752704, 6);
  const lensBase = lensSrc && lensSrc.isMeshBasicMaterial ? lensSrc : new THREE.MeshBasicMaterial({ color: 16752704 });
  const toneMapped = glowSrc && glowSrc.toneMapped !== undefined ? glowSrc.toneMapped : true;

  const mats: EnemyMaterials = {
    shell: ctx.mats.get('armor_white', { triplanar: true, vertexColors: true }),
    metal: ctx.mats.get('gunmetal', { triplanar: true, vertexColors: true }),
    glow: glowMat,
    lensBase,
    disc: new THREE.MeshBasicMaterial({
      color: 789775,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped,
    }),
    cone: new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(1, 0.9, 0.74) },
        uGain: { value: 0.085 },
      },
      vertexShader: `
    #include <common>
    #include <skinning_pars_vertex>
    varying float vT; varying vec3 vN; varying vec3 vV;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
      vN = normalMatrix * objectNormal; vV = -mv.xyz; vT = 1.0 - uv.y;
      gl_Position = projectionMatrix * mv;
    }`,
      fragmentShader: `
    uniform vec3 uColor; uniform float uGain;
    varying float vT; varying vec3 vN; varying vec3 vV;
    void main() {
      float f = abs(dot(normalize(vN), normalize(vV)));
      f = f * f * (3.0 - 2.0 * f);
      float t = clamp(vT, 0.0, 1.0);
      float k = pow(1.0 - t, 1.7) * (0.35 + 0.65 * smoothstep(0.0, 0.06, t));
      gl_FragColor = vec4(uColor * (uGain * f * k), 1.0);
    }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  };

  const bolts: BoltSlot[] = [];
  for (let i = 0; i < Ui.maxBolts; i++) {
    bolts.push({
      on: false,
      life: 0,
      len: 0,
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      from: new THREE.Vector3(),
    });
  }

  const mgr: EnemyManagerHandle = {
    G: ctx,
    rng,
    list: activeList,
    t: 0,
    playerSpeed: 0,
    tokens: 0,
    tokenT: -9,
    lastType: '',
    wantT: { gull: -9, hound: -9 },
    mergeSimple: (geos) => sa(geos, false)!,
    requestToken(enemy) {
      if (enemy.hasToken) return true;
      let alive = 0;
      for (const e of activeList) if (e.alive) alive++;
      const maxTok = alive > 5 ? Ui.maxTokensCrowd : Ui.maxTokens;
      const gap = mgr.t - mgr.tokenT;
      const other = enemy.type === 'gull' ? 'hound' : 'gull';
      const yieldOther = mgr.lastType === enemy.type && mgr.t - mgr.wantT[other] < 0.5 && gap < Ui.tokenGap * 2.2;
      if (mgr.tokens >= maxTok || gap < Ui.tokenGap || yieldOther) {
        mgr.wantT[enemy.type] = mgr.t;
        return false;
      }
      mgr.tokens++;
      mgr.tokenT = mgr.t;
      mgr.lastType = enemy.type;
      enemy.hasToken = true;
      return true;
    },
    releaseToken(enemy) {
      if (enemy.hasToken) {
        enemy.hasToken = false;
        mgr.tokens = Math.max(0, mgr.tokens - 1);
      }
    },
    think(enemy, dt, spotTime) {
      const player = ctx.player;
      if (enemy.passive || !player) {
        enemy.los = false;
        return;
      }
      enemy.senseT -= dt;
      if (enemy.senseT <= 0) {
        enemy.senseT = 0.11 + rng() * 0.08;
        let los = false;
        if (player.alive !== false) {
          const eye = player.eye || player.pos;
          const dx = eye.x - enemy.sensor.x;
          const dy = eye.y - enemy.sensor.y;
          const dz = eye.z - enemy.sensor.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < Ui.sightRange) {
            const horiz = Math.hypot(dx, dz) || 1e-4;
            const dotFwd = (dx * enemy.fwd.x + dz * enemy.fwd.z) / horiz;
            if (enemy.mode === 'engage' || dotFwd > BC || dist < 3.5) {
              los = ctx.physics.lineOfSight(enemy.sensor, eye);
            }
          }
        }
        enemy.los = los;
      }
      if (enemy.los) {
        enemy.seeT += dt;
        enemy.noSeeT = 0;
        enemy.lastKnown.copy(player.pos);
        enemy.exposure = Math.min(1, enemy.exposure + dt * Ui.exposureUp);
      } else {
        enemy.noSeeT += dt;
        enemy.seeT = Math.max(0, enemy.seeT - dt * 0.6);
        enemy.exposure = Math.max(0, enemy.exposure - dt * Ui.exposureDown);
      }

      if (enemy.mode === 'engage') {
        if (enemy.noSeeT > Ui.loseSight || player.alive === false) {
          enemy.mode = 'search';
          enemy.modeT = Ui.searchTime + rng() * 3;
          mgr.releaseToken(enemy);
        }
      } else if (enemy.los && enemy.seeT > (enemy.mode === 'patrol' ? spotTime : spotTime * 0.45)) {
        enemy.mode = 'engage';
        enemy.noSeeT = 0;
        ctx.events.emit('enemy:alert', { enemy });
        mgr.rally(enemy.pos, 18, player.pos, enemy);
      } else if (enemy.mode !== 'patrol') {
        enemy.modeT -= dt;
        if (enemy.modeT <= 0) {
          enemy.mode = 'patrol';
          enemy.home.x = enemy.pos.x;
          enemy.home.z = enemy.pos.z;
        }
      }
    },
    rally(center, radius, target, source) {
      for (const e of activeList) {
        if (e === source || !e.alive || e.passive || e.mode === 'engage' || e.pos.distanceToSquared(center) > radius * radius) {
          continue;
        }
        e.lastKnown.copy(target);
        e.mode = 'investigate';
        e.modeT = 9 + rng() * 4;
      }
    },
    provoke(enemy) {
      const player = ctx.player;
      if (!player || enemy.passive || !enemy.alive) return;
      if (enemy.mode !== 'engage') {
        enemy.lastKnown.copy(player.pos);
        enemy.mode = 'investigate';
        enemy.modeT = 10;
        enemy.seeT = 1;
        enemy.senseT = 0;
      }
      mgr.rally(enemy.pos, 20, player.pos, enemy);
    },
    fireBolt(pos, dir) {
      let slot: BoltSlot | null = null;
      for (let i = 0; i < bolts.length; i++) {
        if (!bolts[i].on) {
          slot = bolts[i];
          break;
        }
      }
      if (slot) {
        slot.on = true;
        slot.life = 1.3;
        slot.pos.copy(pos);
        slot.dir.copy(dir);
        slot.from.copy(pos);
        slot.len = 0;
      }
    },
    addWreck(enemy) {
      wrecks.push(enemy);
      while (wrecks.length > Ui.maxWrecks) {
        const oldest = wrecks.shift()!;
        if (oldest.active) oldest.sink = 0.001;
      }
    },
    retire(enemy) {
      enemy._deactivate();
      let idx = activeList.indexOf(enemy);
      if (idx >= 0) activeList.splice(idx, 1);
      idx = wrecks.indexOf(enemy);
      if (idx >= 0) wrecks.splice(idx, 1);
    },
  };

  const gullDef = j_();
  const houndDef = Z_();
  const gullPool: InternalEnemyInstance[] = [];
  const houndPool: InternalEnemyInstance[] = [];

  for (let i = 0; i < Ui.poolGulls; i++) {
    const unit = Q_(mgr, gullDef, mats, i);
    gullPool.push(unit);
    group.add((unit as any).rig.group);
  }
  for (let i = 0; i < Ui.poolHounds; i++) {
    const unit = iM(mgr, houndDef, mats, i);
    houndPool.push(unit);
    group.add((unit as any).rig.group);
  }

  const boltGeo = new THREE.CylinderGeometry(0.016, 0.03, 1, 6, 1);
  boltGeo.rotateX(Math.PI / 2);
  boltGeo.translate(0, 0, -0.5);
  const boltEmissive = ctx.mats.emissive(16738858, 14);
  const boltMat =
    boltEmissive && boltEmissive.isMeshBasicMaterial
      ? boltEmissive
      : new THREE.MeshBasicMaterial({ color: new THREE.Color(16738858).multiplyScalar(14) });
  const boltMesh = new THREE.InstancedMesh(boltGeo, boltMat, Ui.maxBolts);
  boltMesh.frustumCulled = false;
  boltMesh.castShadow = false;
  boltMesh.receiveShadow = false;
  boltMesh.count = 0;
  boltMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(boltMesh);

  const boltImpact = {
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    dist: 0,
    surface: 'concrete',
    enemy: null as EnemyInstance | null,
    part: undefined as string | undefined,
    dir: new THREE.Vector3(),
    from: 'enemy' as const,
  };

  function updateBolts(dt: number): void {
    const player = ctx.player;
    let count = 0;
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      if (!b.on) continue;
      const step = Ui.gull.boltSpeed * dt;
      b.life -= dt;
      const worldHit = ctx.physics.raycast(b.pos, b.dir, step);
      const maxLen = worldHit ? worldHit.dist : step;
      let hitPlayer = false;
      if (player && player.alive !== false) {
        oM.copy(b.pos).addScaledVector(b.dir, maxLen);
        cM.set(player.pos.x, player.pos.y + 0.35, player.pos.z);
        uM.set(player.pos.x, player.pos.y + (player.crouching ? 1 : 1.5), player.pos.z);
        if (HC(b.pos, oM, cM, uM) < 0.36 * 0.36) hitPlayer = true;
      }
      if (hitPlayer) {
        player.damage(Ui.gull.boltDamage, b.from);
        b.on = false;
        continue;
      }
      if (worldHit) {
        boltImpact.point.copy(worldHit.point);
        boltImpact.normal.copy(worldHit.normal);
        boltImpact.dist = worldHit.dist;
        boltImpact.surface = worldHit.surface;
        boltImpact.dir.copy(b.dir);
        ctx.events.emit('impact', boltImpact);
        b.on = false;
        continue;
      }
      if (b.life <= 0) {
        b.on = false;
        continue;
      }
      b.pos.addScaledVector(b.dir, step);
      b.len = Math.min(1.5, b.len + step);
      rM.setFromUnitVectors(OC, b.dir);
      lM.set(1, 1, Math.max(0.2, b.len));
      aM.compose(b.pos, rM, lM);
      boltMesh.setMatrixAt(count++, aM);
    }
    if (count || boltMesh.count) {
      boltMesh.count = count;
      boltMesh.instanceMatrix.needsUpdate = true;
    }
  }

  let searchLight: { light?: THREE.PointLight } | null = null;
  let searchInit = false;
  let searchTick = 0;
  const searchPos = new THREE.Vector3();
  let searchGain = 0;

  function updateSearchLight(dt: number): void {
    if (!searchInit) {
      searchInit = true;
      try {
        searchLight = ctx.render && ctx.render.lightPool && ctx.render.lightPool.acquire ? ctx.render.lightPool.acquire() : null;
      } catch {
        searchLight = null;
      }
      if (searchLight && searchLight.light) {
        searchLight.light.color.setRGB(1, 0.9, 0.75);
        searchLight.light.distance = 9;
      }
    }
    if (!searchLight || !searchLight.light) return;
    let best: InternalEnemyInstance | null = null;
    let bestD2 = 3600;
    const camPos = ctx.camera ? ctx.camera.position : null;
    for (const e of activeList) {
      if (e.type !== 'gull' || !e.alive) continue;
      const d2 = camPos ? e.pos.distanceToSquared(camPos) : 0;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    let intensity = 0;
    if (best) {
      searchTick -= dt;
      if (searchTick <= 0) {
        searchTick = 0.1;
        const yaw = best.yaw + (best.gy || 0);
        const gp = best.gp || 0;
        const cp = Math.cos(gp);
        Qv.set(Math.sin(yaw) * cp, -Math.sin(gp), Math.cos(yaw) * cp).normalize();
        const hit = ctx.physics.raycast(best.sensor, Qv, 14);
        searchPos.copy(best.sensor).addScaledVector(Qv, (hit ? hit.dist : 8) - 0.6);
        searchGain = hit ? 1 : 0.3;
      }
      intensity = 26 * searchGain;
      searchLight.light.position.lerp(searchPos, 1 - Math.exp(-12 * dt));
    }
    searchLight.light.intensity += (intensity - searchLight.light.intensity) * (1 - Math.exp(-8 * dt));
  }

  let nextId = 1;
  let hearCd = 0;
  const api: EnemiesModule = {
    list: activeList,
    TUNE: Ui,
    spawn(type: string, pos: THREE.Vector3, opts: Record<string, any> = {}) {
      const pool = type === 'gull' ? gullPool : type === 'hound' ? houndPool : null;
      if (!pool) return null;
      let chosen: InternalEnemyInstance | null = null;
      for (const u of pool) {
        if (!u.active) {
          chosen = u;
          break;
        }
      }
      if (!chosen && type === 'hound' && wrecks.length) {
        const w = wrecks[0];
        mgr.retire(w);
        chosen = w;
      }
      if (!chosen) return null;
      chosen.id = nextId++;
      activeList.push(chosen);
      chosen._activate(pos, opts);
      ctx.events.emit('enemy:spawn', { enemy: chosen });
      return chosen;
    },
    raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 300): EnemyRaycastHit | null {
      let best: RayHitAccum | null = null;
      for (let i = 0; i < activeList.length; i++) {
        const e = activeList[i];
        if (!e.alive) continue;
        const dx = e.pos.x - origin.x;
        const dy = e.pos.y + (e.type === 'hound' ? 0.6 : 0) - origin.y;
        const dz = e.pos.z - origin.z;
        const proj = dx * dir.x + dy * dir.y + dz * dir.z;
        if (proj < -1.5 || proj > maxDist + 1.5 || dx * dx + dy * dy + dz * dz - proj * proj > 1.7) continue;
        if (!best) {
          best = {
            dist: Infinity,
            point: new THREE.Vector3(),
            normal: new THREE.Vector3(),
            enemy: null,
            part: 'body',
          };
        }
        e._raycast(origin, dir, maxDist, best);
      }
      return best && best.enemy ? (best as unknown as EnemyRaycastHit) : null;
    },
    aliveCount() {
      let n = 0;
      for (const e of activeList) if (e.alive) n++;
      return n;
    },
    clear() {
      for (const u of gullPool) if (u.active) u._deactivate();
      for (const u of houndPool) if (u.active) u._deactivate();
      activeList.length = 0;
      wrecks.length = 0;
      mgr.tokens = 0;
      for (const b of bolts) b.on = false;
      boltMesh.count = 0;
      if (searchLight && searchLight.light) searchLight.light.intensity = 0;
    },
    alert(pos: THREE.Vector3, radius = 40) {
      for (const e of activeList) {
        if (!e.alive || e.passive || e.mode === 'engage' || e.pos.distanceToSquared(pos) > radius * radius) continue;
        e.lastKnown.copy(pos);
        e.lastKnown.y = Math.max(0, pos.y - 1.6);
        if (e.mode === 'patrol') ctx.events.emit('enemy:alert', { enemy: e, noise: true });
        e.mode = 'investigate';
        e.modeT = 9 + rng() * 4;
      }
    },
    update(dt: number) {
      if (dt <= 0) return;
      if (dt > 0.05) dt = 0.05;
      mgr.t += dt;
      hearCd -= dt;
      const player = ctx.player;
      if (player) {
        const spd = player.vel ? Math.hypot(player.vel.x, player.vel.z) : player.speed || 0;
        mgr.playerSpeed += (spd - mgr.playerSpeed) * (1 - Math.exp(-6 * dt));
      }
      for (let i = activeList.length - 1; i >= 0; i--) activeList[i]._update(dt);
      updateBolts(dt);
      updateSearchLight(dt);
    },
    debug: {
      ctx: mgr,
      gulls: gullPool,
      hounds: houndPool,
      wrecks,
      bolts,
      mats,
      tris: {
        gull: gullDef.tris + (gullDef.extra ? gullDef.extra.tris : 0),
        hound: houndDef.tris,
      },
    },
  };

  ctx.events.on('weapon:fire', (ev) => {
    if (hearCd > 0) return;
    hearCd = 0.3;
    const pos = (ev && (ev.origin || ev.muzzle)) || (ctx.player && ctx.player.pos);
    if (pos) api.alert(pos, Ui.hearRadius);
  });
  ctx.events.on('explosion', (ev) => {
    if (ev && ev.pos) api.alert(ev.pos, 30);
  });
  ctx.events.on('game:state', (ev) => {
    if (ev && ev.state === 'title') api.clear();
  });

  return api;
}

export async function VC(ctx: GameContext): Promise<ShowcaseResult> {
  const enemies = await Em(ctx);
  ctx.enemies = enemies;
  const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const mode = ctx.params.eshow || 'both';
  let cam: [number, number, number] = [3, 1.45, 3.9];
  let target: [number, number, number] = [0.5, 0.95, 0];
  let preTime = 2.6;

  if (mode === 'gull') {
    enemies.spawn('gull', v3(0, 1.6, 0), { passive: true, hover: 1.6, patrolRadius: 0.02, yaw: 0.7 });
    cam = [1.25, 1.95, 1.45];
    target = [0, 1.52, 0];
    preTime = 1.2;
  } else if (mode === 'hound') {
    enemies.spawn('hound', v3(0, 0, 0), { passive: true, yaw: 0.9, patrolLine: [v3(1.6, 0, 1.3), v3(-1.6, 0, -1.3)] });
    cam = [2.1, 1, 2.3];
    target = [0.5, 0.62, 0.4];
    preTime = 1.25;
  } else if (mode === 'fight') {
    enemies.spawn('hound', v3(-7, 0, -9), { state: 'alert' });
    enemies.spawn('hound', v3(8, 0, -7), { state: 'alert' });
    enemies.spawn('hound', v3(0, 0, -14), { state: 'alert' });
    enemies.spawn('gull', v3(-5, 6, -13), { state: 'alert' });
    enemies.spawn('gull', v3(9, 6, -11), { state: 'alert' });
    cam = [5, 2.6, 10];
    target = [0, 2.2, -5];
    preTime = 7;
  } else if (mode === 'dead') {
    const hound = enemies.spawn('hound', v3(0, 0, 0), { passive: true, yaw: 0.8 })!;
    const gull = enemies.spawn('gull', v3(-1.6, 3.4, -0.5), { passive: true, hover: 3.4, patrolRadius: 0.02 })!;
    enemies.spawn('hound', v3(2.2, 0, -1.6), {
      passive: true,
      yaw: -0.6,
      patrolLine: [v3(2.2, 0, -1.6), v3(3.4, 0, -3)],
    });
    for (let i = 0; i < 30; i++) enemies.update(1 / 60);
    hound.damage(999, hound.pos, v3(0.6, 0, -0.8), 'body');
    for (let i = 0; i < 110; i++) enemies.update(1 / 60);
    gull.damage(999, gull.pos, v3(0, 0, 1), 'body');
    cam = [2.6, 1.3, 3.2];
    target = [0, 0.5, 0];
    preTime = 0.42;
  } else {
    enemies.spawn('gull', v3(-0.9, 2.2, -0.2), { passive: true, hover: 2.2, patrolRadius: 0.25, yaw: 0.5 });
    enemies.spawn('hound', v3(0.2, 0, 0.6), { passive: true, yaw: 1.2, patrolLine: [v3(2.6, 0, 1.2), v3(-1.8, 0, 0.2)] });
  }

  if (ctx.params.epre != null) preTime = +ctx.params.epre;
  for (let i = 0, steps = Math.round(preTime * 60); i < steps; i++) enemies.update(1 / 60);
  const freeze = !!ctx.params.efreeze;
  return {
    cam,
    target,
    update(dt: number) {
      if (!freeze) enemies.update(dt);
    },
  };
}

export { Ui as ENEMY_TUNE, Em as createEnemies, VC as showcase };
