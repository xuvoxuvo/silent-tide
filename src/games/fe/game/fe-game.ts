/**
 * Walkable exploration state machine for LUMENWOOD · 萤林 visual benchmark:
 *  - Sweeping Nordic twilight title camera overlooking valley & Spirit Tree
 *  - Smooth WASD / Sprint / Jump / Mouse look exploration
 *  - Singing Luminous Resonance Wave (Left Click / E)
 *  - Scoped twilight HUD & F-key clean sightseeing toggle
 *
 * 萤林可漫步样板间状态机：标题巡航运镜、自由林间漫步、左键/E 鸣唱荧光声波涟漪与 F 纯净观景模式。
 */

import * as THREE from 'three';
import type { GameContext, GameModule, GameState } from '../../../engine/core/types.js';
import { createMenus } from '../../../engine/ui/menus.js';
import { getFeDict } from '../config/i18n.js';
import { FE_MENU_CONTENT } from '../config/menus-content.js';
import { feTerrainHeight, type FeLevelModule } from '../level/fe-world-bridge.js';

export function createFeGame(ctx: GameContext): GameModule {
  const player = ctx.player;
  const hud = ctx.hud;
  const input = ctx.input;
  const level = ctx.level as FeLevelModule;

  let state: GameState = 'title';
  let titleTime = 0;
  let singCooldown = 0;
  let singCount = 0;
  let hideHint = false;

  document.body.dataset.game = 'fe';

  // Scoped styling for Fe twilight aesthetic without touching shared engine CSS or Saltline
  const styleEl = document.createElement('style');
  styleEl.id = 'fe-ui-style';
  styleEl.textContent = `
    body[data-game="fe"] #hud { display: none !important; }
    body[data-game="fe"] .m-veil {
      background: linear-gradient(90deg, rgba(8,4,24,.78) 0%, rgba(16,8,44,.42) 48%, rgba(8,4,24,.12) 100%);
    }
    body[data-game="fe"] .m-bars i {
      background: linear-gradient(180deg, rgba(6,3,20,.65), transparent);
    }
    body[data-game="fe"] .m-tag {
      background: rgba(36, 240, 255, .14);
      border-color: rgba(75, 224, 255, .55);
      color: #70f4ff;
    }
    html body[data-game="fe"] .m-word {
      color: #f0f4ff;
      font-size: clamp(2.4rem, 5.2vw, 4.4rem) !important;
      letter-spacing: 0.08em;
      text-shadow: 0 0 32px rgba(72, 224, 255, .36), 0 4px 24px rgba(10, 5, 32, .85);
    }
    body[data-game="fe"] .btn.primary {
      background: linear-gradient(135deg, #24d8f0, #8a4fff);
      border-color: rgba(145, 245, 255, .65);
      color: #060318;
      font-weight: 700;
    }
    #fe-hint-bar {
      position: absolute;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      padding: 7px 16px;
      border-radius: 999px;
      background: rgba(10, 6, 28, 0.56);
      border: 1px solid rgba(72, 224, 255, 0.32);
      color: #d7ecff;
      font: 12px/1.3 "IBM Plex Mono", "PingFang SC", "Microsoft YaHei", sans-serif;
      letter-spacing: 0.04em;
      pointer-events: none;
      backdrop-filter: blur(6px);
      z-index: 15;
      display: none;
    }
    #fe-crosshair {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 6px;
      height: 6px;
      margin: -3px 0 0 -3px;
      border-radius: 50%;
      border: 1px solid rgba(112, 244, 255, 0.65);
      box-shadow: 0 0 8px rgba(72, 224, 255, 0.55);
      pointer-events: none;
      z-index: 14;
      display: none;
    }
  `;
  document.head.appendChild(styleEl);

  const uiRoot = document.getElementById('ui') || document.body;
  const hintBar = document.createElement('div');
  hintBar.id = 'fe-hint-bar';
  uiRoot.appendChild(hintBar);

  const crosshair = document.createElement('div');
  crosshair.id = 'fe-crosshair';
  uiRoot.appendChild(crosshair);

  // Visible expanding golden-cyan geometric voice ring mesh spawned on Sing
  const ringGeo = new THREE.RingGeometry(0.72, 1.0, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const posAttr = ringGeo.attributes.position;
  const rCol = new Float32Array(posAttr.count * 3);
  const rSway = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    rCol[i * 3] = 0.35;
    rCol[i * 3 + 1] = 0.95;
    rCol[i * 3 + 2] = 1.15;
  }
  ringGeo.setAttribute('aColor', new THREE.BufferAttribute(rCol, 3));
  ringGeo.setAttribute('aSway', new THREE.BufferAttribute(rSway, 1));
  const waveRing = new THREE.Mesh(ringGeo, level.materials.glowAdditiveMat);
  waveRing.visible = false;
  ctx.scene.add(waveRing);
  let waveRingAge = -1;

  function triggerSing(): void {
    if (singCooldown > 0) return;
    singCooldown = 0.45;
    singCount++;
    level.triggerSing(player.pos);
    waveRing.position.set(player.pos.x, player.pos.y + 0.35, player.pos.z);
    waveRing.scale.set(1, 1, 1);
    waveRing.visible = true;
    waveRingAge = 0;
  }

  function refreshHint(): void {
    const dict = getFeDict(ctx.i18n.locale);
    document.title = dict.gameTitle;
    hintBar.textContent = dict.hud.hint;
    const showHud = state === 'playing' && !hideHint && !ctx.params?.shot;
    hintBar.style.display = showHud ? 'block' : 'none';
    crosshair.style.display = showHud ? 'block' : 'none';
  }

  const menus = createMenus(
    ctx,
    {
      deploy() {
        ctx.audio?.resume?.();
        input.requestLock();
        startExplore();
      },
      resume() {
        if (state !== 'paused') return;
        setState('playing');
        input.requestLock();
      },
      restart() {
        input.requestLock();
        startExplore();
      },
      retry() {
        input.requestLock();
        startExplore();
      },
      redeploy() {
        input.requestLock();
        startExplore();
      },
    },
    FE_MENU_CONTENT,
  );
  menus.applySettings();

  ctx.events.on('i18n:change', refreshHint);

  window.addEventListener('pointerdown', () => {
    if (state === 'playing') ctx.audio?.resume?.();
  });

  window.addEventListener('keydown', (ev) => {
    if (state !== 'playing') return;
    if (ev.code === 'KeyE') triggerSing();
    if (ev.code === 'KeyF') {
      hideHint = !hideHint;
      refreshHint();
    }
    if (ev.code === 'Escape') {
      if (menus.panelOpen) menus.closePanel();
      else setState('paused');
    }
  });

  function setState(next: GameState): void {
    state = next;
    if (next === 'playing') {
      menus.show('none');
      player.enabled = true;
      input.setGameplay?.(true);
    } else if (next === 'paused') {
      menus.show('paused');
      player.enabled = false;
      input.setGameplay?.(false);
      input.exitLock();
    } else {
      menus.show('title');
      player.enabled = false;
      input.setGameplay?.(false);
    }
    hud.show(false);
    refreshHint();
  }

  function startExplore(): void {
    player.reset(level.playerStart);
    player.invulnerable = true;
    setState('playing');
  }

  (window as unknown as { __feState?: () => any }).__feState = () => ({
    state,
    singCount,
    interactions: level.interactions.stats,
    pos: [player.pos.x, player.pos.y, player.pos.z],
    errors: window.__errors.length,
  });

  setState('title');

  return {
    get state() {
      return state;
    },
    menus,
    start(opts?: { skipIntro?: boolean }) {
      if (opts?.skipIntro) startExplore();
      else setState('title');
    },
    pause() {
      if (state === 'playing') setState('paused');
    },
    resume() {
      if (state === 'paused') setState('playing');
    },
    update(dt: number): boolean {
      if (singCooldown > 0) singCooldown = Math.max(0, singCooldown - dt);
      if (waveRingAge >= 0) {
        waveRingAge += dt;
        if (waveRingAge >= 1.6) {
          waveRingAge = -1;
          waveRing.visible = false;
        } else {
          const s = 0.8 + waveRingAge * 18;
          waveRing.scale.set(s, 1, s);
          waveRing.position.y = player.pos.y + 0.35 + waveRingAge * 0.4;
        }
      }

      if (state === 'title') {
        titleTime += dt;
        const cx = Math.sin(titleTime * 0.14) * 3.8;
        const cz = 24.4 + Math.cos(titleTime * 0.11) * 1.1;
        const cy = feTerrainHeight(cx, cz) + 1.85;
        ctx.camera.position.set(cx, cy, cz);
        ctx.camera.lookAt(0.5, 5.4, -22);
        return false;
      }

      if (state === 'playing') {
        if (input.pressed('fire')) triggerSing();
        if (input.pressed('pause')) setState('paused');
        return true;
      }

      return false;
    },
  };
}
