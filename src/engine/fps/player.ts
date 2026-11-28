/**
 * First-person movement, sprint/crouch/ADS, coyote/buffered jump, head-bob, split recoil & tri-sine screen shake.
 * 第一人称角色控制器（移动/冲刺/蹲伏/ADS、跳跃、晃动、分离式后坐与震屏）。
 */

import * as THREE from 'three';
import { PLAYER_DIMS, WORLD } from '../core/config.js';
import { clamp, damp, lerp, saturate, smoothstep } from '../core/rng.js';
import type { GameContext, PlayerModule, PlayerTuning, PostState } from '../core/types.js';

export const PLAYER_TUNE: PlayerTuning = {
  walk: 3.8,
  sprint: 6.4,
  crouch: 1.9,
  ads: 2.4,
  accelGround: 34,
  decelGround: 26,
  accelAir: 9,
  gravity: 21,
  jumpApex: 1,
  coyote: 0.12,
  jumpBuffer: 0.13,
  standHeight: PLAYER_DIMS.height,
  crouchHeight: 1.15,
  eyeRate: 11,
  stride: {
    walk: 1.55,
    sprint: 2.1,
    crouch: 1.05,
  },
  bobY: 0.024,
  bobX: 0.013,
  bobSprint: 1.9,
  bobAds: 0.22,
  rollStrafe: 0.02,
  landDip: 0.36,
  landDipMax: 0.2,
  fovSprint: 6,
  fovAds: 52,
  adsLook: 0.6,
  regenDelay: 4,
  regenRate: 25,
  recoilKeep: 0.35,
  recoilApply: 34,
  recoilRecover: 6.5,
  recoilHold: 0.09,
  shakeDecay: 1.7,
  shakePitch: 0.03,
  shakeYaw: 0.03,
  shakeRoll: 0.045,
  pitchLimit: 1.5,
};

const JUMP_VELOCITY = Math.sqrt(2 * PLAYER_TUNE.gravity * PLAYER_TUNE.jumpApex);

export function createPlayer(ctx: GameContext): PlayerModule {
  const camera = ctx.camera;
  const dummyPost: Partial<PostState> = {};
  const getPost = (): Partial<PostState> => (ctx.render && ctx.render.post) || dummyPost;

  let curEyeHeight = PLAYER_DIMS.eye;
  let capsuleHeight = PLAYER_TUNE.standHeight;
  let coyoteTimer = 0;
  let jumpBufferTimer = 0;
  let prevOnGround = true;
  let airTime = 0;
  let maxFallSpeed = 0;
  let stridePhase = 0;
  let bobAmount = 0;
  let bobOffsetX = 0;
  let bobOffsetY = 0;
  let strafeRoll = 0;
  const landSpring = { x: 0, v: 0 };

  let recPitch = 0;
  let recYaw = 0;
  let recSmoothP = 0;
  let recSmoothY = 0;
  let recoilHoldTimer = 0;

  let shakeAmount = 0;
  let shakeTime = 0;
  let timeSinceHit = 99;
  let hurtPulse = 0;
  let lowHealthSmooth = 0;
  let deathTimer = 0;
  let curFov = PLAYER_DIMS.fov;
  let fallbackAds = 0;
  let lastSurface = 'concrete';

  const moveWish = new THREE.Vector3();
  const aimEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const lastSafe = new THREE.Vector3();

  const api: PlayerModule = {
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    forward: new THREE.Vector3(0, 0, -1),
    yaw: 0,
    pitch: 0,
    health: 100,
    maxHealth: 100,
    alive: true,
    onGround: true,
    sprinting: false,
    crouching: false,
    ads: 0,
    speed: 0,
    eye: new THREE.Vector3(),
    enabled: true,
    invulnerable: false,
    baseFov: PLAYER_DIMS.fov,
    hurtPulse: 0,
    lookScale: 1,
    lastSafe,
    tuning: PLAYER_TUNE,

    reset(start) {
      const spawn = start || (ctx.level && ctx.level.playerStart) || { pos: new THREE.Vector3(), yaw: 0 };
      api.pos.copy(spawn.pos);
      api.yaw = spawn.yaw || 0;
      api.pitch = 0;
      api.vel.set(0, 0, 0);
      api.health = api.maxHealth;
      api.alive = true;
      api.onGround = true;
      api.sprinting = false;
      api.crouching = false;
      api.invulnerable = false;
      api.speed = 0;
      curEyeHeight = PLAYER_DIMS.eye;
      capsuleHeight = PLAYER_TUNE.standHeight;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      prevOnGround = true;
      airTime = 0;
      maxFallSpeed = 0;
      stridePhase = 0;
      bobAmount = 0;
      bobOffsetX = bobOffsetY = 0;
      strafeRoll = 0;
      landSpring.x = landSpring.v = 0;
      recPitch = recYaw = recSmoothP = recSmoothY = 0;
      recoilHoldTimer = 0;
      shakeAmount = 0;
      timeSinceHit = 99;
      hurtPulse = 0;
      lowHealthSmooth = 0;
      deathTimer = 0;
      api.hurtPulse = 0;
      lastSafe.copy(api.pos);

      const post = getPost();
      post.damage = 0;
      post.lowHealth = 0;
      post.ads = 0;
      updateCamera(0);
    },

    damage(amount: number, fromPos?: THREE.Vector3 | null) {
      if (!api.alive || api.invulnerable || !(amount > 0)) return;
      api.health = Math.max(0, api.health - amount);
      timeSinceHit = 0;
      hurtPulse = Math.min(1, hurtPulse + 0.35 + amount / 40);
      api.addShake(0.22 + amount / 70);
      ctx.events.emit('player:hit', { amount, fromPos });
      if (api.health <= 0) {
        api.alive = false;
        deathTimer = 0;
        api.sprinting = false;
        ctx.events.emit('player:dead', {});
      }
    },

    heal(amount: number) {
      if (api.alive) api.health = Math.min(api.maxHealth, api.health + amount);
    },

    addRecoil(pitchDelta = 0, yawDelta = 0) {
      const keep = PLAYER_TUNE.recoilKeep;
      api.pitch = clamp(api.pitch + pitchDelta * keep, -PLAYER_TUNE.pitchLimit, PLAYER_TUNE.pitchLimit);
      api.yaw += yawDelta * keep;
      recPitch += pitchDelta * (1 - keep);
      recYaw += yawDelta * (1 - keep);
      recPitch = clamp(recPitch, -0.3, 0.3);
      recYaw = clamp(recYaw, -0.2, 0.2);
      recoilHoldTimer = PLAYER_TUNE.recoilHold;
    },

    addShake(amount = 0.3) {
      shakeAmount = Math.min(1, shakeAmount + amount);
    },

    setFov(fov: number) {
      api.baseFov = clamp(+fov || PLAYER_DIMS.fov, 55, 100);
    },

    update,
  };

  ctx.events.on('explosion', (ev: { pos?: THREE.Vector3; size?: number } | null) => {
    if (!ev || !ev.pos) return;
    const d = api.eye.distanceTo(ev.pos);
    const sz = ev.size || 1;
    const shake = saturate(1 - d / (14 + sz * 10)) * (0.35 + 0.35 * sz);
    if (shake > 0.01) api.addShake(shake);
  });

  function canStandUp(): boolean {
    const boxes = ctx.physics && ctx.physics.boxes;
    if (!boxes) return true;
    const r = PLAYER_DIMS.radius * 0.9;
    const y0 = api.pos.y + PLAYER_TUNE.crouchHeight - 0.05;
    const y1 = api.pos.y + PLAYER_TUNE.standHeight;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (
        !b.bulletOnly &&
        !(api.pos.x + r < b.min.x || api.pos.x - r > b.max.x || api.pos.z + r < b.min.z || api.pos.z - r > b.max.z) &&
        b.min.y < y1 &&
        b.max.y > y0
      ) {
        return false;
      }
    }
    return true;
  }

  function currentSurface(): string {
    const x = api.pos.x;
    const z = api.pos.z;
    try {
      if (ctx.ground && ctx.ground.isPuddle && api.pos.y < 0.05 && ctx.ground.isPuddle(x, z)) return 'water';
    } catch {
      // Ignore ground query failure
    }
    if (lastSurface && lastSurface !== 'concrete') return lastSurface;
    try {
      return (ctx.level && ctx.level.groundSurfaceAt && ctx.level.groundSurfaceAt(x, z)) || lastSurface || 'concrete';
    } catch {
      return lastSurface || 'concrete';
    }
  }

  function update(dt: number): void {
    const inp = ctx.input;
    const weap = ctx.weapon || ({} as Record<string, any>);
    if (weap.stub || typeof weap.ads !== 'number') {
      fallbackAds = damp(fallbackAds, api.enabled && inp.ads ? 1 : 0, 14, dt);
      api.ads = fallbackAds;
    } else {
      api.ads = saturate(weap.ads);
    }

    if (!api.alive) {
      deathTimer += dt;
      updateDead(dt);
      updateCamera(dt);
      updatePostEffects(dt);
      return;
    }

    const enabled = api.enabled;
    api.lookScale = lerp(1, PLAYER_TUNE.adsLook, api.ads);
    if (enabled) {
      api.yaw -= inp.look.dx * api.lookScale!;
      api.pitch = clamp(api.pitch - inp.look.dy * api.lookScale!, -PLAYER_TUNE.pitchLimit, PLAYER_TUNE.pitchLimit);
      if (api.yaw > Math.PI * 4 || api.yaw < -Math.PI * 4) api.yaw %= Math.PI * 2;
    }

    if (enabled && inp.crouch) api.crouching = true;
    else if (api.crouching && canStandUp()) api.crouching = false;
    capsuleHeight = api.crouching ? PLAYER_TUNE.crouchHeight : PLAYER_TUNE.standHeight;

    const mx = enabled ? inp.move.x : 0;
    const my = enabled ? inp.move.y : 0;
    const hasMove = mx * mx + my * my > 0.01;
    const wantsSprint =
      enabled && inp.sprint && my > 0.55 && Math.abs(mx) < 0.6 && !api.crouching && api.ads < 0.35 && !inp.fire;
    api.sprinting =
      (wantsSprint && api.onGround && api.speed > PLAYER_TUNE.walk * 0.6) ||
      (wantsSprint && !api.onGround && api.sprinting);

    let moveSpeed = PLAYER_TUNE.walk;
    if (api.crouching) moveSpeed = PLAYER_TUNE.crouch;
    else if (wantsSprint) moveSpeed = PLAYER_TUNE.sprint;
    moveSpeed = lerp(moveSpeed, Math.min(moveSpeed, PLAYER_TUNE.ads), api.ads);
    if (my < 0) moveSpeed *= lerp(1, 0.82, -my);

    const sinY = Math.sin(api.yaw);
    const cosY = Math.cos(api.yaw);
    moveWish.set(mx * cosY - my * sinY, 0, -mx * sinY - my * cosY).multiplyScalar(moveSpeed);

    const accel = api.onGround
      ? hasMove
        ? PLAYER_TUNE.accelGround
        : PLAYER_TUNE.decelGround
      : hasMove
        ? PLAYER_TUNE.accelAir
        : 0.6;
    let dvx = moveWish.x - api.vel.x;
    let dvz = moveWish.z - api.vel.z;
    if (!api.onGround && !hasMove) {
      dvx = -api.vel.x;
      dvz = -api.vel.z;
    }
    const dvLen = Math.hypot(dvx, dvz);
    const maxDv = accel * dt;
    if (dvLen <= maxDv || dvLen < 1e-6) {
      if (api.onGround || hasMove) {
        api.vel.x = moveWish.x;
        api.vel.z = moveWish.z;
      }
    } else {
      api.vel.x += (dvx / dvLen) * maxDv;
      api.vel.z += (dvz / dvLen) * maxDv;
    }

    coyoteTimer = api.onGround ? PLAYER_TUNE.coyote : Math.max(0, coyoteTimer - dt);
    jumpBufferTimer = enabled && inp.pressed('jump') ? PLAYER_TUNE.jumpBuffer : Math.max(0, jumpBufferTimer - dt);
    if (jumpBufferTimer > 0 && coyoteTimer > 0 && (!api.crouching || canStandUp())) {
      api.vel.y = JUMP_VELOCITY;
      jumpBufferTimer = 0;
      coyoteTimer = 0;
      api.onGround = false;
      api.crouching = false;
      capsuleHeight = PLAYER_TUNE.standHeight;
      ctx.events.emit('player:jump', { pos: api.pos });
    }

    api.vel.y -= PLAYER_TUNE.gravity * dt * 0.5;
    if (api.vel.y < -40) api.vel.y = -40;
    const midVelY = api.vel.y;
    const moveRes = ctx.physics.moveCapsule(api.pos, api.vel, dt, PLAYER_DIMS.radius, capsuleHeight, prevOnGround);
    if (!moveRes.onGround) api.vel.y -= PLAYER_TUNE.gravity * dt * 0.5;

    const bounds = ctx.physics.bounds;
    if (bounds) {
      api.pos.x = clamp(api.pos.x, bounds.min.x + 0.4, bounds.max.x - 0.4);
      api.pos.z = clamp(api.pos.z, bounds.min.z + 0.4, bounds.max.z - 0.4);
    }

    api.onGround = !!moveRes.onGround;
    if (moveRes.surface) lastSurface = moveRes.surface;

    if (api.onGround) {
      if (!prevOnGround && airTime > 0.12) {
        const impactSpeed = Math.max(0, -midVelY, maxFallSpeed);
        landSpring.v -= Math.min(impactSpeed * PLAYER_TUNE.landDip, 3.2);
        if (impactSpeed > 7.5) api.addShake(Math.min(0.5, (impactSpeed - 7.5) * 0.06));
        ctx.events.emit('player:land', {
          speed: impactSpeed,
          surface: currentSurface(),
          pos: api.pos,
        });
        if (impactSpeed > 13) api.damage((impactSpeed - 13) * 7, null);
        stridePhase = 0.35;
      }
      airTime = 0;
      maxFallSpeed = 0;
      if (api.pos.x <= WORLD.quayX - 1.2 && api.pos.y > -0.5) lastSafe.copy(api.pos);
    } else {
      airTime += dt;
      maxFallSpeed = Math.max(maxFallSpeed, -api.vel.y);
    }
    prevOnGround = api.onGround;

    if (api.pos.y < WORLD.seaY - 2.2) {
      api.pos.copy(lastSafe);
      api.vel.set(0, 0, 0);
      api.onGround = true;
      prevOnGround = true;
      shakeAmount = 0.6;
      api.yaw += Math.PI;
      api.damage(12, null);
      ctx.events.emit('player:rescued', {});
    }

    api.speed = Math.hypot(api.vel.x, api.vel.z);
    const stride = api.crouching
      ? PLAYER_TUNE.stride.crouch
      : api.sprinting
        ? PLAYER_TUNE.stride.sprint
        : PLAYER_TUNE.stride.walk;
    if (api.onGround && api.speed > 0.5) {
      const prevPhase = stridePhase;
      stridePhase += (api.speed * dt) / stride;
      if (Math.floor(stridePhase) > Math.floor(prevPhase)) {
        ctx.events.emit('player:step', {
          surface: currentSurface(),
          sprint: api.sprinting,
          pos: api.pos,
        });
      }
    } else if (api.onGround) {
      stridePhase = damp(stridePhase, Math.round(stridePhase), 8, dt);
    }

    const targetBob = api.onGround
      ? saturate(api.speed / PLAYER_TUNE.walk) *
        (api.sprinting ? PLAYER_TUNE.bobSprint : 1) *
        lerp(1, PLAYER_TUNE.bobAds, api.ads) *
        (api.crouching ? 0.7 : 1)
      : 0;
    bobAmount = damp(bobAmount, targetBob, 9, dt);
    bobOffsetY = -Math.cos(stridePhase * Math.PI * 2) * PLAYER_TUNE.bobY * bobAmount;
    bobOffsetX = Math.sin(stridePhase * Math.PI) * PLAYER_TUNE.bobX * bobAmount;

    const strafeVel = api.vel.x * cosY - api.vel.z * sinY;
    strafeRoll = damp(
      strafeRoll,
      (-strafeVel / PLAYER_TUNE.sprint) * PLAYER_TUNE.rollStrafe * lerp(1, 0.4, api.ads),
      8,
      dt
    );

    timeSinceHit += dt;
    if (timeSinceHit > PLAYER_TUNE.regenDelay && api.health < api.maxHealth) {
      api.health = Math.min(api.maxHealth, api.health + PLAYER_TUNE.regenRate * dt);
    }

    updateCamera(dt);
    updatePostEffects(dt);
  }

  function updateDead(dt: number): void {
    api.vel.x = damp(api.vel.x, 0, 5, dt);
    api.vel.z = damp(api.vel.z, 0, 5, dt);
    api.vel.y -= PLAYER_TUNE.gravity * dt;
    try {
      const res = ctx.physics.moveCapsule(api.pos, api.vel, dt, PLAYER_DIMS.radius, 0.6, prevOnGround);
      prevOnGround = !!res.onGround;
    } catch {
      // Ignore ragdoll fallback error
    }
    if (api.pos.y < WORLD.seaY - 1) {
      api.pos.y = WORLD.seaY - 1;
      api.vel.y = 0;
    }
    api.speed = 0;
    api.sprinting = false;
    bobAmount = damp(bobAmount, 0, 10, dt);
    bobOffsetX *= 0.9;
    bobOffsetY *= 0.9;
  }

  function updateCamera(dt: number): void {
    let targetEye = api.crouching ? PLAYER_DIMS.crouchEye : PLAYER_DIMS.eye;
    let deathRoll = 0;
    let deathPitch = 0;
    if (api.alive) {
      curEyeHeight = dt > 0 ? damp(curEyeHeight, targetEye, PLAYER_TUNE.eyeRate, dt) : targetEye;
    } else {
      const s = smoothstep(0, 0.85, deathTimer);
      const s2 = s * s;
      targetEye = lerp(PLAYER_DIMS.eye, 0.22, s2);
      curEyeHeight = damp(curEyeHeight, targetEye, 18, dt);
      deathRoll = 1.15 * s2;
      deathPitch = -0.25 * s + 0.12 * Math.sin(s * Math.PI);
    }

    if (dt > 0) {
      const accel = -landSpring.x * 150 - landSpring.v * 17;
      landSpring.v += accel * dt;
      landSpring.x += landSpring.v * dt;
      landSpring.x = clamp(landSpring.x, -PLAYER_TUNE.landDipMax, 0.05);

      recoilHoldTimer -= dt;
      if (recoilHoldTimer <= 0) {
        recPitch = damp(recPitch, 0, PLAYER_TUNE.recoilRecover, dt);
        recYaw = damp(recYaw, 0, PLAYER_TUNE.recoilRecover, dt);
      }
      recSmoothP = damp(recSmoothP, recPitch, PLAYER_TUNE.recoilApply, dt);
      recSmoothY = damp(recSmoothY, recYaw, PLAYER_TUNE.recoilApply, dt);
      shakeAmount = Math.max(0, shakeAmount - PLAYER_TUNE.shakeDecay * dt);
      shakeTime += dt;
    }

    const sinY = Math.sin(api.yaw);
    const cosY = Math.cos(api.yaw);
    api.eye.set(api.pos.x + bobOffsetX * cosY, api.pos.y + curEyeHeight + bobOffsetY + landSpring.x, api.pos.z - bobOffsetX * sinY);

    const viewPitch = clamp(api.pitch + recSmoothP, -1.55, 1.55);
    const viewYaw = api.yaw + recSmoothY;
    aimEuler.set(viewPitch, viewYaw, 0, 'YXZ');
    api.forward.set(0, 0, -1).applyEuler(aimEuler);

    const shakeSq = shakeAmount * shakeAmount;
    const t = shakeTime;
    const sp = shakeSq * PLAYER_TUNE.shakePitch * (Math.sin(t * 43.1) + 0.6 * Math.sin(t * 71.7 + 1.3));
    const sy = shakeSq * PLAYER_TUNE.shakeYaw * (Math.sin(t * 37.3 + 2.1) + 0.6 * Math.sin(t * 83.9));
    const sr = shakeSq * PLAYER_TUNE.shakeRoll * (Math.sin(t * 29.7 + 0.7) + 0.5 * Math.sin(t * 61.3 + 4));

    camera.position.copy(api.eye);
    camera.rotation.set(viewPitch + sp + deathPitch + landSpring.x * 0.12, viewYaw + sy, strafeRoll + sr + deathRoll + bobOffsetX * 0.35, 'YXZ');

    if (!ctx.params || !ctx.params.fov) {
      const targetFov = lerp(api.baseFov! + (api.sprinting ? PLAYER_TUNE.fovSprint : 0), PLAYER_TUNE.fovAds, api.ads);
      curFov = dt > 0 ? damp(curFov, targetFov, api.ads > 0.02 && api.ads < 0.98 ? 30 : 7, dt) : targetFov;
      if (Math.abs(camera.fov - curFov) > 0.01) {
        camera.fov = curFov;
        camera.updateProjectionMatrix();
      }
    }
  }

  function updatePostEffects(dt: number): void {
    hurtPulse = Math.max(0, hurtPulse - dt * 1.9);
    api.hurtPulse = hurtPulse;
    const lowTarget = api.alive ? smoothstep(0.55, 0.12, api.health / api.maxHealth) : 1;
    lowHealthSmooth = damp(lowHealthSmooth, lowTarget, 4, dt);
    const post = getPost();
    post.damage = hurtPulse;
    post.lowHealth = lowHealthSmooth;
    post.ads = api.ads;
  }

  return api;
}

export { PLAYER_TUNE as Mt, createPlayer as x_ };
