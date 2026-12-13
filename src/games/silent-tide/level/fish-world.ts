/**
 * Chapter Manager & World Assembler for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Unifies:
 *  - Shared Ori × Fe stylized shader pipeline + real planar mirror reflection Pre-Pass
 *  - `miniplex` ECS + `xstate` v5 narrative state machine + `mitt` typed event bus
 *  - `simplex-noise` terrain generator + `yuka` light-fish flocks + Edith Finch 3D poems + 6s Breath/Pulse
 *  - Clean hot-swappable chapter loading (`prologue` <-> `ch1_departure`, ready for Ch.2..Ch.7)
 *
 * 《无声之潮》（`silent-tide`）章节总装器与共享渲染/ECS/物理运行时。
 */

import * as THREE from 'three';
import type { CollisionBox, GameContext, LevelModule } from '../../../engine/core/types.js';
import { createFeMaterialSystem, type FeMaterialSystem } from '../../fe/materials/fe-materials.js';
import { buildChapter1Departure } from '../chapters/ch1-departure.js';
import { buildPrologueDream } from '../chapters/prologue-dream.js';
import type { ChapterInstance, ChapterRuntime } from '../chapters/types.js';
import { createFishEcsWorld, type FishEcsWorld } from '../core/ecs.js';
import { createFishEventBus, type ChapterId, type FishEventBus } from '../core/events.js';
import { createFishMachineActor, type FishMachineActor } from '../core/machine.js';
import { createSeededSimplex } from '../core/noise.js';
import { createBreathSystem, type BreathSystemHandle } from '../systems/breath-system.js';
import { createFishFlockSystem, type FishFlockHandle } from '../systems/fish-flock.js';
import { createPoemSystem, type PoemSystemHandle } from '../systems/poem-system.js';
import { createTactileWorldSystem, type TactileWorldHandle } from '../systems/tactile-world.js';

export interface FishLevelModule extends LevelModule {
  materials: FeMaterialSystem;
  ecs: FishEcsWorld;
  bus: FishEventBus;
  machine: FishMachineActor;
  poems: PoemSystemHandle;
  flock: FishFlockHandle;
  breath: BreathSystemHandle;
  tactile: TactileWorldHandle;
  readonly currentChapter: ChapterInstance;
  loadChapter(id: ChapterId): ChapterInstance;
  castEcho(origin: THREE.Vector3, dir: THREE.Vector3): void;
  setPulse(active: boolean): void;
}

export function createFishLevel(ctx: GameContext): FishLevelModule {
  document.body.dataset.game = 'fish';
  const mats = createFeMaterialSystem(ctx.renderer.getPixelRatio());
  const ecs = createFishEcsWorld();
  const bus = createFishEventBus();
  const machine = createFishMachineActor();
  const simplex = createSeededSimplex(ctx.rng.fork());

  const enforcePostConfig = (): void => {
    ctx.quality.volSteps = 0;
  };
  enforcePostConfig();

  // Mount custom Ori × Fe twilight aurora sky dome
  ctx.render.sky.visible = false;
  const skyMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mats.skyMat);
  skyMesh.name = 'fish-sky-dome';
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -999;
  skyMesh.matrixAutoUpdate = false;
  ctx.scene.add(skyMesh);

  // Align directional moonlight & shadow frustum
  const sun = ctx.render.sun;
  sun.color.setHex(0x8ed4ff);
  sun.intensity = 1.65;
  sun.target.position.set(0, 0, -4);
  sun.position.copy(sun.target.position).addScaledVector(mats.moonDir, 68);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46;
  sun.shadow.camera.bottom = -46;
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 148;
  sun.shadow.camera.updateProjectionMatrix();
  sun.updateMatrixWorld(true);
  sun.target.updateMatrixWorld(true);

  ctx.scene.environmentIntensity = 0.18;
  Object.assign(ctx.render.tune, {
    bloom: 0.17,
    bloomMix: 0.72,
    streak: 0.04,
    streakThreshold: 1.5,
    flare: 0,
    dirt: 0.025,
    vignette: 0.3,
    grain: 0.01,
    key: 0.135,
    minExposure: 0.88,
    maxExposure: 1.55,
    agxMix: 0.36,
  });

  // Shared global systems mounted once across chapters
  const poems = createPoemSystem(ecs, bus, ctx.i18n.locale);
  const flock = createFishFlockSystem(mats);
  const breath = createBreathSystem(ctx, ecs, bus);
  const tactile = createTactileWorldSystem(ctx, mats);
  ctx.scene.add(poems.group, flock.group, tactile.group);

  // Subtle crystalline chime when any 3D Edith Finch poem materializes
  bus.on('poem:revealed', () => {
    ctx.audio?.play?.('bud_bloom', { gain: 0.42, pitch: 1.15 });
  });

  ctx.events.on('i18n:change', () => poems.setLocale(ctx.i18n.locale));

  // Real Planar Mirror Reflection Pre-Pass (auto-enables whenever active chapter registers a water plane)
  let activeWaterMesh: THREE.Mesh | null = null;
  let activeWaterY: number | null = null;

  const reflCam = new THREE.PerspectiveCamera();
  reflCam.layers.set(0);
  const reflTarget = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
    depthBuffer: true,
    samples: 0,
  });
  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const rotMat = new THREE.Matrix4();
  const bufSize = new THREE.Vector2();
  const clipPlane = new THREE.Plane();
  const clipVec = new THREE.Vector4();
  const cornerVec = new THREE.Vector4();
  const reflMatrix = new THREE.Matrix4();
  const texBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  if (ctx.render?.addPrePass) {
    ctx.render.addPrePass((renderer, _scene, mainCam) => {
      if (!activeWaterMesh || activeWaterY === null) {
        mats.setReflection(null, null, false);
        return;
      }
      const scale = Math.max(0.35, ctx.quality?.planar || 0.5);
      camPos.setFromMatrixPosition(mainCam.matrixWorld);
      if (camPos.y <= activeWaterY + 0.03) {
        mats.setReflection(null, null, false);
        return;
      }
      const res = ctx.render?.resolution;
      if (res && res.x > 8) bufSize.copy(res);
      else renderer.getDrawingBufferSize(bufSize);

      const w = Math.max(96, Math.round((bufSize.x * scale) / 16) * 16);
      const h = Math.max(54, Math.round((bufSize.y * scale) / 8) * 8);
      if (reflTarget.width !== w || reflTarget.height !== h) reflTarget.setSize(w, h);

      rotMat.extractRotation(mainCam.matrixWorld);
      lookPos.set(0, 0, -1).applyMatrix4(rotMat).add(camPos);
      reflCam.position.set(camPos.x, 2 * activeWaterY - camPos.y, camPos.z);
      reflCam.up.set(0, 1, 0).applyMatrix4(rotMat);
      reflCam.up.y = -reflCam.up.y;
      lookPos.y = 2 * activeWaterY - lookPos.y;
      reflCam.lookAt(lookPos);
      reflCam.near = mainCam.near;
      reflCam.far = mainCam.far;
      reflCam.updateMatrixWorld(true);
      reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
      reflCam.projectionMatrix.copy(mainCam.projectionMatrix);
      reflMatrix.copy(texBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);

      clipPlane.normal.set(0, 1, 0);
      clipPlane.constant = -activeWaterY + 0.01;
      clipPlane.applyMatrix4(reflCam.matrixWorldInverse);
      clipVec.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);
      const m = reflCam.projectionMatrix.elements;
      cornerVec.x = (Math.sign(clipVec.x) + m[8]) / m[0];
      cornerVec.y = (Math.sign(clipVec.y) + m[9]) / m[5];
      cornerVec.z = -1;
      cornerVec.w = (1 + m[10]) / m[14];
      clipVec.multiplyScalar(2 / clipVec.dot(cornerVec));
      m[2] = clipVec.x;
      m[6] = clipVec.y;
      m[10] = clipVec.z + 1;
      m[14] = clipVec.w;
      reflCam.projectionMatrixInverse.copy(reflCam.projectionMatrix).invert();

      const wasVis = activeWaterMesh.visible;
      activeWaterMesh.visible = false;
      try {
        ctx.render.renderWorld(reflCam, reflTarget);
      } finally {
        activeWaterMesh.visible = wasVis;
      }
      mats.setReflection(reflTarget.texture, reflMatrix, true);
    });
  }

  const runtime: ChapterRuntime = {
    ctx,
    mats,
    ecs,
    bus,
    machine,
    simplex,
    poems,
    flock,
    breath,
    tactile,
    registerCollider(min, max, opts) {
      return ctx.physics.addBox(min, max, opts);
    },
    removeCollider(box: CollisionBox) {
      ctx.physics.removeBox(box);
    },
    setWaterMirror(mesh, waterY) {
      activeWaterMesh = mesh;
      activeWaterY = waterY;
      if (!mesh) mats.setReflection(null, null, false);
    },
  };

  let currentChapter: ChapterInstance | null = null;
  const triggerQuery = ecs.with('triggerZone');
  const zeroVel = new THREE.Vector3();
  const prevFootPos = new THREE.Vector3();
  let footDistAcc = 0;

  function loadChapter(id: ChapterId): ChapterInstance {
    if (currentChapter) {
      breath.setActive(false);
      poems.clearChapterPoems();
      tactile.clear();
      currentChapter.dispose();
      currentChapter = null;
    }

    const built = id === 'ch1_departure' ? buildChapter1Departure(runtime) : buildPrologueDream(runtime);
    currentChapter = built;
    ctx.scene.add(built.group);
    prevFootPos.copy(built.playerStart.pos);
    footDistAcc = 0;

    levelApi.playerStart = built.playerStart;
    levelApi.cinematicPath = [
      {
        pos: [built.cinematicCam.pos.x, built.cinematicCam.pos.y, built.cinematicCam.pos.z],
        look: [built.cinematicCam.look.x, built.cinematicCam.look.y, built.cinematicCam.look.z],
      },
    ];

    bus.emit('chapter:entered', {
      chapter: built.id,
      title: ctx.i18n.locale === 'zh-CN' ? built.titleZh : built.titleEn,
      subtitle: ctx.i18n.locale === 'zh-CN' ? built.subtitleZh : built.subtitleEn,
    });
    return built;
  }

  const params = new URLSearchParams(location.search);
  const initialChapter: ChapterId = params.get('chapter') === '1' ? 'ch1_departure' : 'prologue';

  const levelApi: FishLevelModule = {
    materials: mats,
    ecs,
    bus,
    machine,
    poems,
    flock,
    breath,
    tactile,
    get currentChapter() {
      return currentChapter!;
    },
    loadChapter,

    castEcho(origin: THREE.Vector3, dir: THREE.Vector3): void {
      mats.triggerPulse(origin);
      // Lush 2.4s reverb Ori × Fe pentatonic harp & vocal resonance wave!
      ctx.audio?.play?.('sing', { gain: 0.92 });
      tactile.onEcho(origin);
      tactile.burst(origin.x, origin.y + 0.9, origin.z, 18, 0.48, 0.96, 1.25, 2.6, 1.4, 0.35, 1.25);
      machine.send({ type: 'CAST_ECHO' });
      bus.emit('echo:cast', { origin, direction: dir });
      currentChapter?.onEcho(origin, dir);
    },

    setPulse(active: boolean): void {
      breath.setActive(active);
      currentChapter?.onPulse(active);
    },

    playerStart: { pos: new THREE.Vector3(0, 2, 21.5), yaw: 0 },
    objectives: [],
    enemySpawns: [],
    zones: [],
    interiorBoxes: [],
    cinematicPath: [],
    extraction: { pos: new THREE.Vector3(0, 1, -21), radius: 4 },
    groundSurfaceAt: (x: number, z: number) => currentChapter?.groundSurfaceAt(x, z) ?? 'moss',

    update(dt: number): void {
      enforcePostConfig();
      const t = ctx.time.t;
      const chap = currentChapter;
      if (!chap) return;

      mats.syncShadow(ctx.render.sun);
      mats.update(dt, t);

      const pPos = ctx.player?.pos || chap.playerStart.pos;
      const pVel = ctx.player?.vel || zeroVel;
      const onGround = ctx.player?.onGround ?? true;
      const hSpeed = Math.hypot(pVel.x, pVel.z);

      // Update wading wake & tactile living world (surface footsteps, flora brush, bursts, wildlife)
      const inWater = chap.waterY !== null && pPos.y < chap.waterY + 0.25 && hSpeed > 0.2 ? Math.min(1, hSpeed / 3.2) : 0;
      mats.setPlayerState(pPos, pVel, inWater);
      tactile.update(dt, t, pPos, pVel, onGround, chap.groundSurfaceAt(pPos.x, pPos.z), chap.waterY);

      breath.update(dt, t);
      poems.update(dt, t, pPos, ctx.camera.position, breath.intensity);
      flock.update(dt, t, chap.waterY);
      chap.update(dt, t, pPos);

      // Evaluate ECS spatial trigger zones
      for (const ent of triggerQuery) {
        const tz = ent.triggerZone;
        if (tz.once && tz.triggered) continue;
        const d = Math.hypot(pPos.x - tz.position.x, pPos.z - tz.position.z);
        if (d <= tz.radius) {
          tz.triggered = true;
          tz.onEnter();
        }
      }
    },
  };

  // Boot directly into initial chapter (Prologue by default, or ?chapter=1)
  loadChapter(initialChapter);

  return levelApi;
}

export async function showcaseFishLevel(ctx: GameContext) {
  const lvl = createFishLevel(ctx);
  const c = lvl.currentChapter.cinematicCam;
  return {
    cam: [c.pos.x, c.pos.y, c.pos.z] as [number, number, number],
    target: [c.look.x, c.look.y, c.look.z] as [number, number, number],
  };
}
