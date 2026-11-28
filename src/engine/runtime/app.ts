/**
 * Generic WebGL2 game engine application runner, ?show= showcase router, ?bench=1 profiler, and main loop.
 * 通用 WebGL2 游戏引擎运行时启动器、?show= 展台路由、?bench=1 性能面板与主循环。
 */

import * as THREE from 'three';
import { PLAYER_DIMS, pickQuality } from '../core/config.js';
import { createEventBus as createEvents } from '../core/events.js';
import { makeMesh } from '../core/geometry.js';
import { createI18n } from '../core/i18n.js';
import { createRng } from '../core/rng.js';
import { STUBS } from '../core/stubs.js';
import type {
  GameContext,
  GameDefinition,
  InputModule,
  PlayerModule,
  ShowcaseRegistryEntry,
  ShowcaseResult,
} from '../core/types.js';
import { createCombat } from '../fps/combat.js';
import { createPlayer } from '../fps/player.js';
import { createFx, showcase as showcaseFx } from '../fx/index.js';
import { createInput } from '../input/index.js';
import { createMaterials, showcase as showcaseMats } from '../materials/index.js';
import { createPhysics } from '../physics/index.js';
import { createRenderer, showcase as showcaseRender } from '../render/index.js';
import { createHud } from '../ui/hud.js';

declare global {
  interface Window {
    __frames: number;
    __ready: boolean;
    __fatal: string | null;
    __errors: string[];
    __G: GameContext;
    __setShot: (spec: Record<string, any>) => void;
    __stats: () => Record<string, any>;
  }
}

const ENGINE_SHOWCASES: Record<string, ShowcaseRegistryEntry> = {
  mats: { create: createMaterials, showcase: showcaseMats },
  fx: { create: createFx, showcase: showcaseFx },
  render: { create: createRenderer, showcase: showcaseRender },
};

export async function runGameApp(game: GameDefinition): Promise<void> {
  window.__frames = 0;
  window.__ready = false;
  window.__fatal = null;
  window.__errors = [];

  const bootEl = document.getElementById('boot');
  const bootMsgEl = document.getElementById('boot-msg');
  const bootFillEl = document.getElementById('boot-fill');
  const params = Object.fromEntries(new URLSearchParams(location.search));
  const ctx = {
    THREE,
    params,
    events: createEvents(),
    rng: createRng(+(params.seed || 4207)),
    time: { t: 0, dt: 0, frame: 0, real: 0 },
    quality: pickQuality(params.q || (params.shot ? 'test' : '')),
  } as unknown as GameContext;
  ctx.i18n = createI18n(ctx, { gameId: game.id, storageKey: `${game.id}.lang.v1` });

  const displayTitle = game.localizedNames?.[ctx.i18n.locale] || game.name;
  if (game.id !== 'saltline' || ctx.i18n.locale !== 'en') {
    const bootMark = bootEl?.querySelector('.boot-mark');
    if (bootMark) bootMark.textContent = displayTitle.toUpperCase();
    document.title = displayTitle;
  }

  function failBoot(err: unknown): void {
    window.__fatal = String(err);
    console.error('[fatal] ' + err);
    let fatalEl = document.getElementById('fatal');
    if (!fatalEl) {
      fatalEl = document.createElement('div');
      fatalEl.id = 'fatal';
      document.getElementById('app')!.appendChild(fatalEl);
    }
    fatalEl.textContent = ctx.i18n.t('boot.failed', { name: displayTitle, err: String(err) });
  }

  window.addEventListener('error', (ev) => {
    window.__errors.push(String(ev.message));
  });

  {
    const origErr = console.error.bind(console);
    console.error = (...args: any[]) => {
      try {
        window.__errors.push(args.map((a) => (a && a.stack) || String(a)).join(' ').slice(0, 400));
      } catch {
        // Ignore error capture failure
      }
      origErr(...args);
    };
  }

  const nextTick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  async function setBootStep(msg: string, progress: number): Promise<void> {
    if (bootMsgEl) bootMsgEl.textContent = msg;
    if (bootFillEl) bootFillEl.style.width = Math.round(progress * 100) + '%';
    await nextTick();
  }

  const showcases: Record<string, ShowcaseRegistryEntry> = {
    ...ENGINE_SHOWCASES,
    ...game.showcases,
  };

  try {
    const benchOn = !!params.bench || location.hash === '#bench';
    if (benchOn) {
      params.noaudio = '1';
      params.autostart = '1';
    }

    window.__G = ctx;
    const showTarget = params.show && showcases[params.show] ? params.show : null;
    ctx.showcase = showTarget;

    let cameraOverride: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;

    function applyShotConfig(spec: Record<string, any>): void {
      if (spec.cam) {
        const c = String(spec.cam).split(',').map(Number);
        cameraOverride = {
          pos: new THREE.Vector3(c[0], c[1], c[2]),
          look: new THREE.Vector3(c[3] ?? 0, c[4] ?? 1, c[5] ?? 0),
        };
      }
      if (spec.cam === '') cameraOverride = null;
      if (spec.fov) {
        ctx.camera.fov = +spec.fov;
        ctx.camera.updateProjectionMatrix();
      }
      if (spec.exposure) ctx.render.exposure = +spec.exposure;
    }
    window.__setShot = applyShotConfig;

    async function mountModule<T>(key: keyof GameContext, _label: string, factory: () => Promise<T> | T, required = false): Promise<void> {
      const t0 = performance.now();
      try {
        (ctx as any)[key] = await factory();
      } catch (err: any) {
        console.error(`[boot] module "${String(key)}" failed: ${(err && err.stack) || err}`);
        const stubFn = (STUBS as Record<string, (() => any) | undefined>)[String(key)];
        if (required || !stubFn) throw err;
        (ctx as any)[key] = stubFn();
      }
      const elapsed = performance.now() - t0;
      if (elapsed > 150) console.log(`[boot] ${String(key)} ${elapsed.toFixed(0)}ms`);
    }

    await setBootStep(ctx.i18n.t('boot.waking'), 0.04);
    await mountModule('render', 'render', () => createRenderer(ctx), true);
    ctx.renderer = ctx.render.renderer;
    ctx.scene = ctx.render.scene;
    ctx.camera = ctx.render.camera;
    ctx.viewCamera = ctx.render.viewCamera;

    await setBootStep(ctx.i18n.t('boot.materials'), 0.12);
    await mountModule('mats', 'materials', () => createMaterials(ctx));
    ctx.physics = createPhysics(ctx);
    ctx.props = game.modules.createProps(ctx);
    ctx.input = showTarget ? createShowcaseInputStub() : createInput(ctx);

    const steps = game.bootStepsByLocale?.[ctx.i18n.locale] || game.bootSteps || {};
    const defaultSurface = game.defaultSurface || 'concrete';

    if (showTarget) {
      const floor = makeMesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), ctx.mats.get(defaultSurface), {
        cast: false,
      });
      ctx.scene.add(floor);
      ctx.level = {
        stub: true,
        playerStart: { pos: new THREE.Vector3(0, 0, 4), yaw: 0 },
        objectives: [],
        enemySpawns: [],
        zones: [],
        interiorBoxes: [],
        cinematicPath: [],
        extraction: { pos: new THREE.Vector3(), radius: 2 },
        groundSurfaceAt: () => defaultSurface,
        update() {},
      };
      ctx.backdrop = STUBS.backdrop();
      ctx.ground = STUBS.ground();
      ctx.physics.build();

      if (showTarget === 'fx') {
        await mountModule('fx', 'fx', () => createFx(ctx));
      } else {
        try {
          ctx.fx = await createFx(ctx);
        } catch {
          ctx.fx = STUBS.fx();
        }
      }

      ctx.audio = STUBS.audio();
      ctx.hud = STUBS.hud();
      ctx.player = createShowcasePlayerStub();
      ctx.combat = createCombat(ctx);
      ctx.weapon = STUBS.weapon();
      ctx.enemies = STUBS.enemies();
      ctx.game = { state: 'showcase', update: () => false, start() {} };

      let info: ShowcaseResult | null = null;
      try {
        info = await showcases[showTarget].showcase(ctx);
      } catch (err: any) {
        failBoot(`showcase "${showTarget}" threw: ${(err && err.stack) || err}`);
      }
      ctx.showcaseInfo = info || {};
      if (info && info.cam) {
        applyShotConfig({ cam: [...info.cam, ...(info.target || [0, 1, 0])].join(',') });
      }
    } else {
      await setBootStep(steps.level || ctx.i18n.t('boot.level'), 0.34);
      await mountModule('level', 'level', () => game.modules.createLevel(ctx), true);
      await setBootStep(steps.backdrop || ctx.i18n.t('boot.backdrop'), 0.5);
      await mountModule('backdrop', 'backdrop', () => game.modules.createBackdrop(ctx));
      await setBootStep(steps.ground || ctx.i18n.t('boot.ground'), 0.58);
      await mountModule('ground', 'ground', () => game.modules.createGround(ctx));

      if (ctx.ground.stub) {
        const floor = makeMesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), ctx.mats.get('asphalt'), {
          cast: false,
        });
        ctx.scene.add(floor);
      }

      ctx.physics.build();
      await setBootStep(steps.fx || ctx.i18n.t('boot.fx'), 0.66);
      await mountModule('fx', 'fx', () => createFx(ctx));
      await mountModule('audio', 'audio', () => (params.noaudio ? STUBS.audio() : game.modules.createAudio(ctx)));
      ctx.player = createPlayer(ctx);
      ctx.combat = createCombat(ctx);
      await setBootStep(steps.weapon || ctx.i18n.t('boot.weapon'), 0.74);
      await mountModule('weapon', 'weapon', () => game.modules.createWeapon(ctx));
      await setBootStep(steps.enemies || ctx.i18n.t('boot.enemies'), 0.82);
      await mountModule('enemies', 'enemies', () => game.modules.createEnemies(ctx));
      await mountModule('hud', 'hud', () => createHud(ctx));
      ctx.game = game.modules.createGame(ctx);
    }

    await setBootStep(steps.ready || ctx.i18n.t('boot.ready'), 0.92);
    try {
      await ctx.render.onLevelReady();
    } catch (err: any) {
      console.error('[boot] render.onLevelReady failed: ' + ((err && err.stack) || err));
    }

    let avgDt = 0;
    window.__stats = () => ({
      ...(ctx.render.stats ? ctx.render.stats() : {}),
      fps: avgDt ? +(1 / avgDt).toFixed(1) : 0,
      state: ctx.game && ctx.game.state,
    });

    if (params.cam) applyShotConfig(params);
    if (params.fov) applyShotConfig({ fov: params.fov });
    if (!showTarget && (params.shot || params.autostart)) {
      try {
        ctx.game.start({ skipIntro: true });
      } catch (err) {
        console.error('[boot] game.start failed', err);
      }
    }

    if (params.noweapon && ctx.weapon.setVisible) ctx.weapon.setVisible(false);
    if (benchOn) attachBenchOverlay(ctx, displayTitle.toUpperCase());

    await setBootStep(steps.ready || ctx.i18n.t('boot.ready'), 1);
    bootEl?.classList.add('done');
    setTimeout(() => {
      if (bootEl) bootEl.hidden = true;
    }, 700);

    let prevMs = performance.now();
    const outdoorWetness = game.wetnessControl?.outdoor ?? 1;
    const indoorWetness = game.wetnessControl?.indoor ?? 0.3;
    let weaponWetness = outdoorWetness;
    const loggedErrs: Record<string, number> = {};

    const stepSub = (name: keyof GameContext, dt: number): void => {
      const mod = ctx[name] as { update?: (dt: number) => void } | undefined;
      if (mod && mod.update) {
        try {
          mod.update(dt);
        } catch (err: any) {
          if (!loggedErrs[String(name)]) {
            loggedErrs[String(name)] = 1;
            console.error(`[loop] ${String(name)}.update threw: ${(err && err.stack) || err}`);
          }
        }
      }
    };

    ctx.renderer.setAnimationLoop(() => {
      const nowMs = performance.now();
      const rawDt = (nowMs - prevMs) / 1000;
      prevMs = nowMs;
      avgDt = avgDt ? avgDt * 0.95 + rawDt * 0.05 : rawDt;

      let dt = Math.min(rawDt, 0.05);
      if (params.dt) dt = +params.dt;
      ctx.time.dt = dt;
      ctx.time.t += dt;
      ctx.time.real = nowMs / 1000;
      ctx.time.frame++;

      stepSub('input', dt);

      let activeGameplay = false;
      try {
        activeGameplay = ctx.game.update(dt) !== false && ctx.game.state !== 'title' && ctx.game.state !== 'paused';
      } catch (err: any) {
        if (!loggedErrs.game) {
          loggedErrs.game = 1;
          console.error('[loop] game.update threw: ' + ((err && err.stack) || err));
        }
      }

      if (showTarget) {
        if (ctx.showcaseInfo?.update) {
          try {
            ctx.showcaseInfo.update(dt);
          } catch (err: any) {
            if (!loggedErrs.sc) {
              loggedErrs.sc = 1;
              console.error('[loop] showcase update threw: ' + ((err && err.stack) || err));
            }
          }
        }
      } else if (activeGameplay) {
        stepSub('player', dt);
        stepSub('weapon', dt);
        stepSub('enemies', dt);
      }

      if (ctx.weapon && ctx.weapon.setWetness && ctx.level && ctx.level.interiorBoxes && ctx.level.interiorBoxes[0]) {
        const box = ctx.level.interiorBoxes[0];
        const p = ctx.camera.position;
        const inside = p.x > box.min.x && p.x < box.max.x && p.z > box.min.z && p.z < box.max.z && p.y < box.max.y;
        weaponWetness +=
          ((inside ? indoorWetness : outdoorWetness) - weaponWetness) * Math.min(1, dt * (inside ? 0.25 : 0.6));
        try {
          ctx.weapon.setWetness(weaponWetness);
        } catch {
          // Ignore weapon wetness failure
        }
      }

      if (ctx.game.state !== 'paused') {
        stepSub('fx', dt);
        stepSub('ground', dt);
        stepSub('level', dt);
        stepSub('backdrop', dt);
        stepSub('mats', dt);
      }

      stepSub('audio', dt);
      stepSub('hud', dt);

      if (cameraOverride) {
        ctx.camera.position.copy(cameraOverride.pos);
        ctx.camera.lookAt(cameraOverride.look);
      }
      if (ctx.bench) ctx.bench.frame(rawDt);

      try {
        ctx.render.frame(dt);
      } catch (err: any) {
        if (!loggedErrs.render) {
          loggedErrs.render = 1;
          console.error('[loop] render.frame threw: ' + ((err && err.stack) || err));
        }
      }

      if (ctx.input.endFrame) ctx.input.endFrame();
      window.__frames++;
      if (window.__frames === 2) window.__ready = true;
    });
  } catch (err: any) {
    failBoot((err && err.stack) || err);
  }
}

function attachBenchOverlay(ctx: GameContext, titlePrefix: string): void {
  const pre = document.createElement('pre');
  pre.id = 'bench';
  pre.style.cssText =
    'position:absolute;left:12px;top:12px;z-index:90;margin:0;padding:10px 12px;font:12px/1.45 "IBM Plex Mono",ui-monospace,monospace;color:#d8f0d0;background:rgba(0,0,0,.72);white-space:pre-wrap;max-width:min(560px,90vw);pointer-events:none';
  document.getElementById('app')!.appendChild(pre);

  let gpuName = 'unknown';
  try {
    const gl = ctx.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpuName = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch {
    // Ignore WebGL query failure
  }

  const path =
    ctx.level.cinematicPath && ctx.level.cinematicPath.length >= 2
      ? ctx.level.cinematicPath
      : [
          { pos: [-32, 1.7, 6] as [number, number, number], look: [0, 2, 5] as [number, number, number] },
          { pos: [10, 1.7, 6] as [number, number, number], look: [30, 6, 0] as [number, number, number] },
        ];
  const samples: number[] = [];
  let elapsed = 0;
  let lastPrint = 0;
  const period = 30;
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const lA = new THREE.Vector3();
  const lB = new THREE.Vector3();

  if (ctx.player) ctx.player.enabled = false;
  ctx.bench = {
    frame(rawDt: number): void {
      elapsed += rawDt;
      const u = ((elapsed / period) % 1) * (path.length - 1);
      const idx = Math.min(path.length - 2, Math.floor(u));
      const f = u - idx;
      const t = f * f * (3 - 2 * f);

      pA.fromArray(path[idx].pos);
      pB.fromArray(path[idx + 1].pos);
      lA.fromArray(path[idx].look);
      lB.fromArray(path[idx + 1].look);
      ctx.camera.position.lerpVectors(pA, pB, t);
      ctx.camera.lookAt(lA.lerp(lB, t));

      if (elapsed > 2) samples.push(rawDt * 1000);
      if (samples.length > 3000) samples.shift();

      if (elapsed - lastPrint > 1 && samples.length > 10) {
        lastPrint = elapsed;
        const sorted = samples.slice().sort((a, b) => a - b);
        const avg = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
        const p99 = sorted[Math.floor(sorted.length * 0.99)];
        const med = sorted[sorted.length >> 1];
        const stats = ctx.render.stats ? ctx.render.stats() : {};
        const buf = ctx.renderer.getDrawingBufferSize(new THREE.Vector2());
        pre.textContent =
          `${titlePrefix} BENCH  t=${elapsed.toFixed(0)}s\n` +
          `GPU: ${gpuName}\n` +
          `buffer ${buf.x}x${buf.y}  quality ${ctx.quality.name}  dpr ${window.devicePixelRatio}\n` +
          `frame ms avg ${avg.toFixed(1)}  median ${med.toFixed(1)}  p99 ${p99.toFixed(1)}  => ${(1000 / avg).toFixed(0)} fps\n` +
          `stats ${JSON.stringify(stats)}\n` +
          `errors ${window.__errors.length}${window.__errors.length ? '\n - ' + window.__errors.slice(0, 6).join('\n - ') : ''}`;
      }
    },
  };
}

function createShowcaseInputStub(): InputModule {
  const noop = () => {};
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    fire: false,
    ads: false,
    sprint: false,
    crouch: false,
    locked: false,
    touch: false,
    sensitivity: 1,
    down: () => false,
    pressed: () => false,
    update: noop,
    endFrame: noop,
    requestLock: noop,
    exitLock: noop,
  };
}

function createShowcasePlayerStub(): PlayerModule {
  return {
    pos: new THREE.Vector3(0, 0, 4),
    vel: new THREE.Vector3(),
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
    eye: new THREE.Vector3(0, PLAYER_DIMS.eye, 4),
    forward: new THREE.Vector3(0, 0, -1),
    enabled: false,
    reset() {},
    damage() {},
    heal() {},
    addRecoil() {},
    addShake() {},
    update() {},
  };
}
