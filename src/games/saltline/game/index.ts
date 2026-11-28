/**
 * Core game state machine, uplink relay interaction, enemy wave spawning, radio cues, and extraction logic.
 * 核心游戏状态机、继电器交互、波次调度、无线电对白与撤离结算。
 */

import * as THREE from 'three';
import { clamp, damp, saturate, smoothstep } from '../../../engine/core/rng.js';
import type { EnemySpawnSpec, GameContext, GameModule, GameState, ObjectiveSpec } from '../../../engine/core/types.js';
import { createMenus } from '../../../engine/ui/menus.js';
import { SALTLINE_MENU_CONTENT } from '../config/menus-content.js';
import { COMPASS_SECTORS, GAME_FLOW, RADIO_LINES } from './mission-config.js';

interface RelayState {
  o: ObjectiveSpec;
  id: string;
  short: string;
  t: number;
  cut: boolean;
  cutting: boolean;
}

interface SpawnQueueEntry {
  type: 'gull' | 'hound';
  pos: THREE.Vector3;
  at: number;
  tries?: number;
}

export function createGame(ctx: GameContext): GameModule {
  const post = (ctx.render && ctx.render.post) || ({} as Record<string, any>);
  const baseSaturation = typeof post.saturation === 'number' ? post.saturation : 1;
  const player = ctx.player;
  const level = ctx.level;
  const hud = ctx.hud;
  const input = ctx.input;

  const safeCall = (target: any, method: string, ...args: any[]): unknown => {
    try {
      if (target && typeof target[method] === 'function') return target[method](...args);
    } catch (err) {
      console.error(`[game] ${method} threw`, err);
    }
    return undefined;
  };

  const menus = createMenus(ctx, {
    deploy() {
      safeCall(ctx.audio, 'resume');
      input.requestLock();
      startRun({});
    },
    resume() {
      resumeGame();
    },
    restart() {
      safeCall(ctx.audio, 'resume');
      input.requestLock();
      run.retries++;
      startRun({ quick: true, keepRetries: true });
    },
    retry() {
      safeCall(ctx.audio, 'resume');
      input.requestLock();
      run.retries++;
      startRun({ quick: true, keepRetries: true });
    },
    redeploy() {
      safeCall(ctx.audio, 'resume');
      input.requestLock();
      startRun({ quick: true });
    },
  }, SALTLINE_MENU_CONTENT);
  menus.applySettings();

  const run = {
    time: 0,
    retries: 0,
    relays: [] as RelayState[],
    cut: 0,
    allCut: false,
    queue: [] as SpawnQueueEntry[],
    waveHot: 0,
    alertT: 0,
    pursuitT: 0,
    pursuitLeft: 0,
    contactSaid: false,
    lowSaid: false,
    extractHint: 0,
    intensity: 0.15,
    used: new Map<EnemySpawnSpec, number>(),
  };

  let stateTime = 0;
  let introDuration = GAME_FLOW.introSeconds;
  let introCardShown = false;
  let introRadioShown = false;
  let pauseLockout = 0;
  let unlockMsgTimer = 0;
  let hadPointerLock = false;
  let lastLookDesc = '';
  let lockNoticeTimer = 0.8;

  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const getObjectives = (): ObjectiveSpec[] => (level && level.objectives) || [];

  const api: GameModule = {
    state: 'title',
    flow: GAME_FLOW,
    run,
    menus,
    start(opts = {}) {
      startRun({ skipIntro: !!opts.skipIntro, quick: !!opts.quick });
    },
    pause() {
      pauseGame();
    },
    resume() {
      resumeGame();
    },
    update: stepState,
    debugCut() {
      const next = run.relays.find((r) => !r.cut);
      if (next) completeRelay(next);
    },
  };

  function setState(next: GameState): void {
    const prev = api.state;
    if (next !== prev) {
      api.state = next;
      stateTime = 0;
      ctx.events.emit('game:state', { state: next, prev });
    }
  }

  const titleTour: {
    pos: THREE.Vector3[];
    look: THREE.Vector3[];
    len: number;
    t: number;
  } = {
    pos: [],
    look: [],
    len: 1,
    t: 0,
  };

  function buildTitleTour(): void {
    const raw = (level && level.cinematicPath) || [];
    titleTour.pos = raw.map((wp) => new THREE.Vector3(...wp.pos));
    titleTour.look = raw.map((wp) => new THREE.Vector3(...wp.look));
    if (titleTour.pos.length < 2) {
      const start = (level && level.playerStart && level.playerStart.pos) || new THREE.Vector3();
      titleTour.pos = [new THREE.Vector3(start.x, 2.2, start.z), new THREE.Vector3(start.x + 8, 2, start.z)];
      titleTour.look = [
        new THREE.Vector3(start.x + 30, 2.5, start.z - 2),
        new THREE.Vector3(start.x + 40, 3, start.z - 2),
      ];
    }
    let len = 0;
    for (let i = 1; i < titleTour.pos.length; i++) len += titleTour.pos[i].distanceTo(titleTour.pos[i - 1]);
    titleTour.len = Math.max(len, 4);
  }

  function evalCatmullRom(pts: THREE.Vector3[], u: number, out: THREE.Vector3): THREE.Vector3 {
    const segs = pts.length - 1;
    const scaled = clamp(u, 0, 1) * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const t = scaled - idx;
    const p0 = pts[Math.max(0, idx - 1)];
    const p1 = pts[idx];
    const p2 = pts[idx + 1];
    const p3 = pts[Math.min(segs, idx + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    const c = (a: number, b: number, cVal: number, d: number): number =>
      0.5 * (2 * b + (-a + cVal) * t + (2 * a - 5 * b + 4 * cVal - d) * t2 + (-a + 3 * b - 3 * cVal + d) * t3);
    return out.set(c(p0.x, p1.x, p2.x, p3.x), c(p0.y, p1.y, p2.y, p3.y), c(p0.z, p1.z, p2.z, p3.z));
  }

  function stepTitleCamera(dt: number): void {
    const dur = Math.max(26, titleTour.len / GAME_FLOW.titleSpeed);
    titleTour.t += dt;
    if (titleTour.t >= dur) titleTour.t = 0;
    const u = titleTour.t / dur;
    const eased = u * u * (3 - 2 * u) * 0.25 + u * 0.75;
    const cam = ctx.camera;
    const time = ctx.time.t;

    evalCatmullRom(titleTour.pos, eased, tmpPos);
    evalCatmullRom(titleTour.look, eased, tmpLook);
    tmpPos.x += Math.sin(time * 0.31) * 0.05;
    tmpPos.y += Math.sin(time * 0.43 + 1.7) * 0.035;
    tmpPos.z += Math.sin(time * 0.27 + 0.6) * 0.05;
    tmpLook.y += Math.sin(time * 0.19) * 0.12;
    tmpLook.x += Math.sin(time * 0.13 + 2) * 0.2;

    cam.position.copy(tmpPos);
    cam.lookAt(tmpLook);
    cam.rotation.z += Math.sin(time * 0.21) * 0.006;
    if (!ctx.params.fov && Math.abs(cam.fov - GAME_FLOW.titleFov) > 0.01) {
      cam.fov = GAME_FLOW.titleFov;
      cam.updateProjectionMatrix();
    }
    post.fade = Math.max(1 - smoothstep(0, 1.8, titleTour.t), smoothstep(dur - 1.6, dur, titleTour.t));
  }

  function setRelayVisualState(objSpec: ObjectiveSpec, state: string): void {
    try {
      const ud = objSpec && objSpec.object && objSpec.object.userData;
      if (ud && typeof ud.setState === 'function') ud.setState(state);
    } catch (err) {
      console.error('[game] relay setState threw', err);
    }
  }

  function resetWorldRun(): void {
    safeCall(ctx.enemies, 'clear');
    safeCall(ctx.fx, 'clear');
    safeCall(ctx.combat, 'reset');
    safeCall(ctx.weapon, 'reset');

    run.time = 0;
    run.cut = 0;
    run.allCut = false;
    run.queue.length = 0;
    run.waveHot = 0;
    run.alertT = 0;
    run.pursuitT = 0;
    run.pursuitLeft = 0;
    run.contactSaid = false;
    run.lowSaid = false;
    run.extractHint = 0;
    run.used.clear();

    run.relays = getObjectives().map((obj, idx) => {
      const shortMatch = /([a-z0-9])$/i.exec(String(obj.id || ''));
      const short = (shortMatch ? shortMatch[1] : String.fromCharCode(65 + idx)).toUpperCase();
      setRelayVisualState(obj, 'live');
      return { o: obj, id: obj.id || 'relay_' + idx, short, t: 0, cut: false, cutting: false };
    });

    player.reset(level.playerStart);
    if (hud.reset) hud.reset();
    post.saturation = baseSaturation;
    post.flash = 0;
    syncHudMarkers();
    if (hud.setRelays) hud.setRelays(0, run.relays.length);
    spawnInitialPatrols();
  }

  function syncHudMarkers(): void {
    if (!hud.setMarkers) return;
    const markers = run.relays
      .filter((r) => !r.cut)
      .map((r) => ({
        id: r.id,
        short: r.short,
        label: r.o.label || 'Relay ' + r.short,
        pos: r.o.pos,
        kind: 'relay',
      }));
    if (run.allCut && level.extraction) {
      markers.push({
        id: 'extract',
        short: 'EX',
        label: 'Boat',
        pos: level.extraction.pos,
        kind: 'extract',
      });
    }
    hud.setMarkers(markers);
  }

  function startRun({
    skipIntro = false,
    quick = false,
    keepRetries = false,
  }: { skipIntro?: boolean; quick?: boolean; keepRetries?: boolean } = {}): void {
    if (!keepRetries) run.retries = 0;
    menus.show('none');
    menus.locationCard(false);
    safeCall(ctx.audio, 'setPaused', false);
    resetWorldRun();
    safeCall(ctx.weapon, 'setVisible', true);
    hadPointerLock = false;

    if (skipIntro) {
      post.fade = 0;
      enterPlaying();
      return;
    }

    introDuration = quick ? GAME_FLOW.retryIntroSeconds : GAME_FLOW.introSeconds;
    introCardShown = quick;
    introRadioShown = quick;
    player.enabled = false;
    if (input.setGameplay) input.setGameplay(false);
    hud.show(false);
    post.fade = 1;
    safeCall(ctx.audio, 'setIntensity', 0.15);
    setState('intro');
  }

  function enterPlaying(): void {
    player.enabled = true;
    hud.show(true);
    if (input.setGameplay) input.setGameplay(true);
    hud.setObjective(currentObjectiveText());
    setState('playing');
    syncLookModeHint(true);
  }

  function currentObjectiveText(): string {
    if (run.allCut) return 'Get to the boat';
    const left = run.relays.length - run.cut;
    if (run.cut === 0) return 'Cut the three uplink relays';
    if (left === 1) return 'Cut the last relay';
    return `Cut the remaining ${left} relays`;
  }

  function syncLookModeHint(force: boolean): void {
    const desc = input.describeMode ? input.describeMode() : '';
    menus.setLookMode(desc);
    if (!force && desc === lastLookDesc) return;
    lastLookDesc = desc;
    if (
      api.state === 'playing' &&
      (input.mode === 'drag' || (input.mode === 'lock' && !input.locked && !ctx.params.shot && !ctx.params.autostart))
    ) {
      hud.message(desc, input.mode === 'drag' ? 7 : 4);
    } else if (api.state === 'playing' && input.locked) {
      hud.message('', 0);
    }
  }

  if (input.onModeChange) input.onModeChange(() => syncLookModeHint(false));
  ctx.events.on('input:lock', (ev: { locked?: boolean }) => {
    if (ev.locked) {
      hadPointerLock = true;
      syncLookModeHint(false);
      return;
    }
    if (api.state === 'playing' && hadPointerLock) pauseGame();
    hadPointerLock = false;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && api.state === 'playing') pauseGame();
  });

  addEventListener('keydown', (ev) => {
    if (
      api.state === 'title' &&
      !menus.panelOpen &&
      (ev.code === 'Enter' || ev.code === 'NumpadEnter') &&
      (!ev.target || (ev.target as HTMLElement).tagName !== 'BUTTON')
    ) {
      safeCall(ctx.audio, 'resume');
      input.requestLock();
      startRun({});
    }
  });

  function pauseGame(): void {
    if (api.state !== 'playing') return;
    if (input.setGameplay) input.setGameplay(false);
    input.exitLock();
    safeCall(ctx.audio, 'setPaused', true);
    menus.setLookMode(
      input.mode === 'drag'
        ? input.describeMode!()
        : input.touch
          ? ''
          : 'Resume recaptures the mouse.'
    );
    hud.show(false);
    menus.show('paused');
    pauseLockout = 0.35;
    setState('paused');
  }

  function resumeGame(): void {
    if (api.state !== 'paused') return;
    menus.show('none');
    safeCall(ctx.audio, 'setPaused', false);
    hud.show(true);
    if (input.setGameplay) input.setGameplay(true);
    hadPointerLock = false;
    input.requestLock();
    setState('playing');
    setTimeout(() => syncLookModeHint(true), 700);
  }

  function getSpawnsFor(type: 'gull' | 'hound'): EnemySpawnSpec[] {
    const kind = type === 'gull' ? 'air' : 'ground';
    const all = (level && level.enemySpawns) || [];
    const matching = all.filter((sp) => sp.type === kind);
    return matching.length ? matching : all;
  }

  function pickSpawnPos(
    type: 'gull' | 'hound',
    {
      minDist = GAME_FLOW.spawnFar,
      from = player.pos,
      preferHidden = true,
    }: { minDist?: number; from?: THREE.Vector3; preferHidden?: boolean } = {}
  ): THREE.Vector3 {
    const list = getSpawnsFor(type);
    let chosen: EnemySpawnSpec | null = null;
    let bestScore = -1e9;

    for (const sp of list) {
      const dist = Math.hypot(sp.pos.x - from.x, sp.pos.z - from.z);
      let score = ctx.rng() * 1.5;
      score += dist >= minDist ? 2 + Math.min(1, (dist - minDist) / 30) * 0.5 : -(minDist - dist) / 4;
      if (preferHidden) {
        tmpPos.copy(sp.pos);
        tmpPos.y += type === 'gull' ? 0 : 1;
        let hasLos = true;
        try {
          hasLos = ctx.physics.lineOfSight(tmpPos, player.eye);
        } catch {
          // Ignore ray error
        }
        if (!hasLos) score += 2.5;
      }
      const lastUsed = run.used.get(sp);
      if (lastUsed !== undefined && run.time - lastUsed < 6) score -= 3;
      if (score > bestScore) {
        bestScore = score;
        chosen = sp;
      }
    }

    const out = new THREE.Vector3();
    if (chosen) {
      run.used.set(chosen, run.time);
      out.copy(chosen.pos);
      const jx = (ctx.rng() - 0.5) * 2.4;
      const jz = (ctx.rng() - 0.5) * 2.4;
      let canOffset = type === 'gull';
      try {
        if (!canOffset) canOffset = ctx.physics.nav.isWalkable(out.x + jx, out.z + jz);
      } catch {
        canOffset = false;
      }
      if (canOffset) {
        out.x += jx;
        out.z += jz;
      }
    } else {
      const ang = ctx.rng() * Math.PI * 2;
      out.set(clamp(from.x + Math.cos(ang) * 26, -34, 26), 0, clamp(from.z + Math.sin(ang) * 26, -26, 24));
    }
    if (type === 'gull' && out.y < 2.5) out.y = 6 + ctx.rng() * 3;
    return out;
  }

  function spawnEnemy(type: 'gull' | 'hound', pos: THREE.Vector3, opts: Record<string, any>) {
    try {
      return ctx.enemies.spawn(type, pos, opts);
    } catch (err) {
      console.error('[game] enemies.spawn threw', err);
      return null;
    }
  }

  function spawnInitialPatrols(): void {
    const startPos = (level.playerStart && level.playerStart.pos) || player.pos;
    for (const type of ['gull', 'hound'] as const) {
      for (let i = 0; i < GAME_FLOW.patrol[type]; i++) {
        spawnEnemy(type, pickSpawnPos(type, { minDist: 32, from: startPos, preferHidden: true }), { state: 'patrol' });
      }
    }
  }

  function queueWave(waveIdx: number): void {
    const wave = GAME_FLOW.waves[Math.min(waveIdx, GAME_FLOW.waves.length - 1)];
    const queueTypes: Array<'gull' | 'hound'> = [];
    for (let i = 0; i < wave.gull; i++) queueTypes.push('gull');
    for (let i = 0; i < wave.hound; i++) queueTypes.splice(Math.min(queueTypes.length, 1 + i * 2), 0, 'hound');

    let sumDx = 0;
    let sumDz = 0;
    queueTypes.forEach((type, idx) => {
      const pos = pickSpawnPos(type);
      sumDx += pos.x - player.pos.x;
      sumDz += pos.z - player.pos.z;
      run.queue.push({ type, pos, at: run.time + 1.6 + idx * GAME_FLOW.spawnStagger });
    });

    run.waveHot = 30;
    const bearingDeg = (((Math.atan2(sumDx, -sumDz) * 180) / Math.PI) + 360) % 360;
    if (hud.warn) hud.warn('Contact \u2014 ' + COMPASS_SECTORS[Math.round(bearingDeg / 45) % 8], 3.4);
  }

  function stepWaves(dt: number): void {
    const alive = countAlive();
    for (let i = 0; i < run.queue.length; i++) {
      const item = run.queue[i];
      if (run.time < item.at) continue;
      if (alive >= GAME_FLOW.maxAlive) {
        item.at = run.time + 1;
        continue;
      }
      if (!spawnEnemy(item.type, item.pos, { state: 'alert', target: player.pos }) && !ctx.enemies.stub && (item.tries = (item.tries || 0) + 1) < 6) {
        item.at = run.time + 1.5;
        continue;
      }
      run.queue.splice(i, 1);
      safeCall(ctx.enemies, 'alert', player.pos, 60);
      break;
    }

    if (run.allCut) {
      run.pursuitT -= dt;
      if (run.pursuitT <= 0 && run.pursuitLeft > 0 && !run.queue.length && alive < GAME_FLOW.pursuitMinAlive) {
        run.pursuitT = GAME_FLOW.pursuitEvery;
        run.pursuitLeft--;
        const type: 'gull' | 'hound' = ctx.rng() < 0.6 ? 'gull' : 'hound';
        run.queue.push({ type, pos: pickSpawnPos(type), at: run.time + 0.5 });
      }
      if (run.pursuitT <= 0) {
        run.pursuitT = 4;
        safeCall(ctx.enemies, 'alert', player.pos, 90);
      }
    }
  }

  function countAlive(): number {
    try {
      return ctx.enemies.aliveCount ? ctx.enemies.aliveCount() : ctx.enemies.list.filter((e) => e.alive).length;
    } catch {
      return 0;
    }
  }

  function hasEnemyWithin(dist: number): boolean {
    const list = (ctx.enemies && ctx.enemies.list) || [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e && e.alive && e.pos && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < dist) return true;
    }
    return false;
  }

  ctx.events.on('enemy:alert', () => {
    run.alertT = 10;
    if (api.state === 'playing' && !run.contactSaid) {
      run.contactSaid = true;
      if (hud.radio) hud.radio(RADIO_LINES.contact, 3.2);
    }
  });
  ctx.events.on('player:hit', () => {
    run.alertT = Math.max(run.alertT, 8);
  });
  ctx.events.on('player:rescued', () => {
    if (api.state === 'playing') hud.message('Hauled out of the water', 2.5);
  });

  function findInteractableRelay(): RelayState | null {
    let best: RelayState | null = null;
    let bestDist = GAME_FLOW.interactRange;
    for (const r of run.relays) {
      if (r.cut) continue;
      const dx = r.o.pos.x - player.pos.x;
      const dz = r.o.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist || Math.abs((r.o.pos.y || 0) - player.pos.y) > 2.5) continue;
      if (
        dist > 0.9 &&
        (dx * player.forward.x + dz * player.forward.z) / (dist * Math.max(0.2, Math.hypot(player.forward.x, player.forward.z))) <
          GAME_FLOW.interactFacing
      ) {
        continue;
      }
      best = r;
      bestDist = dist;
    }
    return best;
  }

  function stepObjectives(dt: number): void {
    const target = player.alive ? findInteractableRelay() : null;
    for (const r of run.relays) {
      if (r.cut) continue;
      if (r === target && input.down('interact')) {
        if (!r.cutting) {
          r.cutting = true;
          setRelayVisualState(r.o, 'cutting');
        }
        r.t += dt / GAME_FLOW.cutSeconds;
        ctx.events.emit('objective:progress', { id: r.id, t: Math.min(1, r.t) });
        if (r.t >= 1) completeRelay(r);
      } else if (r.t > 0) {
        r.t = Math.max(0, r.t - dt * 1.6);
        if (r.cutting) {
          r.cutting = false;
          setRelayVisualState(r.o, 'live');
          ctx.events.emit('objective:progress', { id: r.id, t: 0 });
        }
      }
    }

    if (hud.setPrompt) {
      hud.setPrompt(target && !target.cut ? 'Cut relay ' + target.short : null, target ? saturate(target.t) : 0);
    }

    const extract = level.extraction;
    if (extract && extract.pos) {
      const d = Math.hypot(extract.pos.x - player.pos.x, extract.pos.z - player.pos.z);
      const inZone = d < (extract.radius || 2.5) && Math.abs(extract.pos.y - player.pos.y) < 3.5;
      if (inZone && run.allCut && player.alive) {
        completeExtraction();
      } else if (inZone && !run.allCut && run.extractHint <= 0) {
        run.extractHint = 8;
        hud.message('Relays still live \u2014 the boat will not wait under fire', 3.5);
      }
      run.extractHint = Math.max(0, run.extractHint - dt);
    }
  }

  function completeRelay(relay: RelayState): void {
    relay.cut = true;
    relay.cutting = false;
    relay.t = 1;
    run.cut++;
    setRelayVisualState(relay.o, 'cut');

    const total = run.relays.length;
    ctx.events.emit('objective:done', { id: relay.id, index: run.cut, total });
    if (hud.setRelays) hud.setRelays(run.cut, total);
    if (hud.setPrompt) hud.setPrompt(null);
    player.addShake(0.18);
    queueWave(run.cut - 1);

    if (run.cut >= total) {
      run.allCut = true;
      run.pursuitLeft = GAME_FLOW.pursuitExtra;
      run.pursuitT = 12;
      ctx.events.emit('objective:all', {});
      if (hud.radio) hud.radio(RADIO_LINES.all, 4.5);
    } else if (hud.radio) {
      hud.radio(RADIO_LINES.cut[Math.min(run.cut - 1, RADIO_LINES.cut.length - 1)], 3.6);
    }
    hud.setObjective(currentObjectiveText());
    syncHudMarkers();
  }

  ctx.events.on('player:dead', () => {
    if (api.state !== 'playing' && api.state !== 'paused') return;
    if (input.setGameplay) input.setGameplay(false);
    input.exitLock();
    if (hud.setPrompt) hud.setPrompt(null);
    hud.show(false);
    if (hud.clearRadio) hud.clearRadio();
    menus.setDead({ time: run.time, relays: run.cut, total: run.relays.length });
    setState('dead');
  });

  function completeExtraction(): void {
    player.invulnerable = true;
    player.enabled = false;
    if (input.setGameplay) input.setGameplay(false);
    input.exitLock();
    if (hud.setPrompt) hud.setPrompt(null);
    hud.show(false);
    ctx.events.emit('extraction:reached', {});
    if (hud.clearRadio) hud.clearRadio();
    if (hud.radio) hud.radio(RADIO_LINES.done, 2.2);

    const stats = (ctx.combat && ctx.combat.stats) || { shots: 0, hits: 0, kills: 0 };
    const acc = stats.shots > 0 ? clamp(stats.hits / stats.shots, 0, 1) : null;
    const score =
      (run.time < 270 ? 2 : run.time < 400 ? 1 : 0) +
      (acc !== null && acc >= 0.5 ? 2 : acc !== null && acc >= 0.3 ? 1 : 0) +
      (run.retries === 0 ? 1 : 0);
    const rating = ['Messy', 'Loud', 'Steady', 'Clean', 'Sharp', 'Surgical'][score];
    menus.setDebrief({ time: run.time, accuracy: acc, kills: stats.kills || 0, retries: run.retries, rating });
    setState('complete');
  }

  function stepState(dt: number): boolean {
    stateTime += dt;
    switch (api.state) {
      case 'title':
        stepTitleCamera(dt);
        return false;
      case 'intro':
        post.fade = 1 - smoothstep(0.25, Math.min(introDuration, 2.6), stateTime);
        if (!introCardShown && stateTime > 0.5) {
          introCardShown = true;
          menus.locationCard(true);
        }
        if (!introRadioShown && stateTime > 1.3) {
          introRadioShown = true;
          if (hud.radio) hud.radio(RADIO_LINES.intro, 4.2);
        }
        if (stateTime > introDuration - 0.6 && !hud.root?.classList.contains('on')) {
          hud.show(true);
          hud.setObjective(currentObjectiveText());
        }
        if (stateTime >= introDuration) {
          menus.locationCard(false);
          post.fade = 0;
          enterPlaying();
        }
        return true;
      case 'playing': {
        run.time += dt;
        post.fade = damp(post.fade || 0, 0, 6, dt);
        if (unlockMsgTimer > 0) unlockMsgTimer -= dt;
        if (input.pressed('pause')) {
          pauseGame();
          return false;
        }
        stepObjectives(dt);
        if (api.state !== 'playing') return true;
        stepWaves(dt);
        run.alertT = Math.max(0, run.alertT - dt);
        run.waveHot = Math.max(0, run.waveHot - dt);
        const alive = countAlive();
        if (run.waveHot > 0 && alive === 0 && !run.queue.length && run.waveHot < 24) run.waveHot = 0;

        const targetIntensity =
          run.allCut || run.queue.length || (run.waveHot > 0 && alive > 0)
            ? 1
            : run.alertT > 0 || (alive > 0 && hasEnemyWithin(26))
              ? 0.6
              : 0.15;
        if (targetIntensity !== run.intensity) {
          run.intensity = targetIntensity;
          safeCall(ctx.audio, 'setIntensity', targetIntensity);
        }

        if (input.mode === 'lock' && !input.locked && !input.touch && !ctx.params.shot && !ctx.params.autostart) {
          lockNoticeTimer -= dt;
          if (lockNoticeTimer <= 0) {
            lockNoticeTimer = 2;
            hud.message(input.describeMode!(), 2.6);
          }
        } else {
          lockNoticeTimer = 0.8;
        }

        if (!run.lowSaid && player.alive && player.health < 30) {
          run.lowSaid = true;
          if (hud.radio) hud.radio(RADIO_LINES.low, 3);
        }
        return true;
      }
      case 'paused':
        if (pauseLockout > 0) pauseLockout -= dt;
        else if (input.pressed('pause')) menus.closePanel() || resumeGame();
        return false;
      case 'dead':
        post.saturation = damp(post.saturation ?? 1, 0.12, 2.2, dt);
        post.fade = damp(post.fade || 0, 0.55, 1.4, dt);
        if (stateTime > 1.5 && menus.screen !== 'dead') {
          menus.show('dead');
          safeCall(ctx.audio, 'setIntensity', 0.15);
        }
        return true;
      case 'complete':
        post.fade = damp(post.fade || 0, 0.72, 0.9, dt);
        post.saturation = damp(post.saturation ?? 1, baseSaturation * 0.7, 1, dt);
        if (stateTime > 3.3 && menus.screen !== 'complete') {
          menus.show('complete');
          safeCall(ctx.audio, 'setIntensity', 0.15);
        }
        return true;
    }
    return false;
  }

  buildTitleTour();
  player.enabled = false;
  hud.show(false);
  safeCall(ctx.weapon, 'setVisible', false);
  if (input.setGameplay) input.setGameplay(false);
  safeCall(ctx.audio, 'setIntensity', 0.15);
  if (!ctx.params.shot && !ctx.params.autostart) menus.show('title');
  return api;
}

export { createGame as mM };
