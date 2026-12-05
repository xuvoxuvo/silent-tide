/**
 * First-Person Narrative Game Controller for 《The Fish · 黄金之钟》.
 * Coordinates:
 *  - XState v5 chapter/puzzle progression (`level.machine`)
 *  - Mitt typed event bus (`level.bus`)
 *  - GSAP white-fade seamless transitions (`Prologue: The Dream` -> `Chapter 1: Departure`)
 *  - Scoped poetic minimal HUD (chapter title card, subtle toast, pulse vignette, F clean view, 1/2 quick chapter switch)
 *
 * 《The Fish · 黄金之钟》主状态与演出控制器（xstate + mitt + gsap 无缝白光切章）。
 */

import gsap from 'gsap';
import * as THREE from 'three';
import type { GameContext, GameModule, GameState } from '../../../engine/core/types.js';
import { createMenus } from '../../../engine/ui/menus.js';
import { getFishDict } from '../config/i18n.js';
import { FISH_MENU_CONTENT } from '../config/menus-content.js';
import type { ChapterId } from '../core/events.js';
import type { FishLevelModule } from '../level/fish-world.js';

export function createFishGame(ctx: GameContext): GameModule {
  const player = ctx.player;
  const hud = ctx.hud;
  const input = ctx.input;
  const level = ctx.level as FishLevelModule;
  const { bus, machine } = level;

  let state: GameState = 'title';
  let titleTime = 0;
  let echoCooldown = 0;
  let hideHint = false;
  let transitioning = false;
  let pulseKeyDown = false;

  document.body.dataset.game = 'fish';

  // Scoped Nordic Twilight Indigo + Golden Bell minimal poetic styling
  const styleEl = document.createElement('style');
  styleEl.id = 'fish-ui-style';
  styleEl.textContent = `
    body[data-game="fish"] #hud { display: none !important; }
    body[data-game="fish"] .m-veil {
      background: linear-gradient(90deg, rgba(6,9,24,.82) 0%, rgba(12,18,42,.48) 50%, rgba(6,9,24,.12) 100%);
    }
    body[data-game="fish"] .m-bars i {
      background: linear-gradient(180deg, rgba(4,7,18,.68), transparent);
    }
    body[data-game="fish"] .m-tag {
      background: rgba(245, 196, 81, .14);
      border-color: rgba(245, 196, 81, .52);
      color: #fde08d;
    }
    html body[data-game="fish"] .m-word {
      color: #f6f0dc;
      font-size: clamp(2.1rem, 4.4vw, 3.8rem) !important;
      letter-spacing: 0.08em;
      text-shadow: 0 0 34px rgba(245, 196, 81, .35), 0 4px 24px rgba(4, 7, 22, .9);
    }
    body[data-game="fish"] .btn.primary {
      background: linear-gradient(135deg, #f5c451, #38e8ff);
      border-color: rgba(255, 240, 190, .7);
      color: #060918;
      font-weight: 700;
    }
    #fish-hint-bar {
      position: absolute;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      padding: 7px 18px;
      border-radius: 999px;
      background: rgba(6, 9, 24, 0.56);
      border: 1px solid rgba(56, 232, 255, 0.28);
      color: #d9ecff;
      font: 12px/1.3 "IBM Plex Mono", "PingFang SC", "Microsoft YaHei", sans-serif;
      letter-spacing: 0.04em;
      pointer-events: none;
      backdrop-filter: blur(8px);
      z-index: 15;
      display: none;
      white-space: nowrap;
    }
    #fish-crosshair {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 6px;
      height: 6px;
      margin: -3px 0 0 -3px;
      border-radius: 50%;
      border: 1px solid rgba(255, 242, 200, 0.72);
      box-shadow: 0 0 10px rgba(56, 232, 255, 0.55);
      pointer-events: none;
      z-index: 14;
      display: none;
      transition: transform 0.2s ease, border-color 0.2s ease;
    }
    #fish-crosshair.pulse {
      transform: scale(2.2);
      border-color: #38e8ff;
      box-shadow: 0 0 18px rgba(56, 232, 255, 0.95);
    }
    #fish-chapter-card {
      position: absolute;
      top: 11%;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: none;
      z-index: 22;
      opacity: 0;
      text-align: center;
      padding: 12px 24px;
    }
    #fish-chapter-card h2 {
      margin: 0 0 6px;
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
      font-size: clamp(1.45rem, 2.8vw, 2.3rem);
      font-weight: 600;
      letter-spacing: 0.16em;
      color: #fff6dc;
      text-shadow: 0 0 26px rgba(245, 196, 81, 0.55), 0 4px 18px rgba(4, 7, 22, 0.92);
    }
    #fish-chapter-card p {
      margin: 0;
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
      font-size: clamp(0.92rem, 1.25vw, 1.08rem);
      color: #cfe8ff;
      letter-spacing: 0.08em;
      text-shadow: 0 2px 14px rgba(4, 7, 22, 0.95);
    }
    #fish-toast {
      position: absolute;
      bottom: 34px;
      left: 50%;
      transform: translateX(-50%);
      max-width: min(680px, 90vw);
      padding: 10px 22px;
      border-radius: 12px;
      background: rgba(6, 10, 26, 0.72);
      border: 1px solid rgba(245, 196, 81, 0.36);
      color: #f8ecd0;
      font-family: "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei", serif;
      font-size: 15px;
      letter-spacing: 0.05em;
      pointer-events: none;
      backdrop-filter: blur(8px);
      z-index: 18;
      opacity: 0;
      text-align: center;
    }
    #fish-white-veil {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at 50% 45%, #fffef7, #e4f4ff);
      pointer-events: none;
      z-index: 30;
      opacity: 0;
    }
    #fish-pulse-ring {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 12;
      opacity: 0;
      background: radial-gradient(circle at 50% 50%, transparent 48%, rgba(16, 46, 118, 0.42) 86%, rgba(8, 16, 48, 0.75) 100%);
      transition: opacity 0.25s ease;
    }
  `;
  document.head.appendChild(styleEl);

  const uiRoot = document.getElementById('ui') || document.body;
  const hintBar = document.createElement('div');
  hintBar.id = 'fish-hint-bar';
  uiRoot.appendChild(hintBar);

  const crosshair = document.createElement('div');
  crosshair.id = 'fish-crosshair';
  uiRoot.appendChild(crosshair);

  const chapterCard = document.createElement('div');
  chapterCard.id = 'fish-chapter-card';
  chapterCard.innerHTML = '<h2></h2><p></p>';
  uiRoot.appendChild(chapterCard);

  const toastEl = document.createElement('div');
  toastEl.id = 'fish-toast';
  uiRoot.appendChild(toastEl);

  const whiteVeil = document.createElement('div');
  whiteVeil.id = 'fish-white-veil';
  uiRoot.appendChild(whiteVeil);

  const pulseVignette = document.createElement('div');
  pulseVignette.id = 'fish-pulse-ring';
  uiRoot.appendChild(pulseVignette);

  // Expanding luminous echo wave ring in 3D space
  const ringGeo = new THREE.RingGeometry(0.68, 1.0, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const posAttr = ringGeo.attributes.position;
  const rCol = new Float32Array(posAttr.count * 3);
  const rSway = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    rCol[i * 3] = 0.45;
    rCol[i * 3 + 1] = 0.96;
    rCol[i * 3 + 2] = 1.18;
  }
  ringGeo.setAttribute('aColor', new THREE.BufferAttribute(rCol, 3));
  ringGeo.setAttribute('aSway', new THREE.BufferAttribute(rSway, 1));
  const echoRing = new THREE.Mesh(ringGeo, level.materials.glowAdditiveMat);
  echoRing.visible = false;
  ctx.scene.add(echoRing);
  let echoRingAge = -1;

  function showChapterCard(title: string, subtitle: string): void {
    const h2 = chapterCard.querySelector('h2')!;
    const p = chapterCard.querySelector('p')!;
    h2.textContent = title;
    p.textContent = subtitle;
    gsap.killTweensOf(chapterCard);
    gsap.fromTo(
      chapterCard,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 1.0,
        ease: 'power2.out',
        onComplete: () => {
          gsap.to(chapterCard, { opacity: 0, y: -10, delay: 2.4, duration: 1.2, ease: 'power2.in' });
        },
      },
    );
  }

  function showToast(text: string, duration = 4.6): void {
    toastEl.textContent = text;
    gsap.killTweensOf(toastEl);
    gsap.fromTo(
      toastEl,
      { opacity: 0, y: 10 },
      {
        opacity: 1,
        y: 0,
        duration: 0.45,
        ease: 'power2.out',
        onComplete: () => {
          gsap.to(toastEl, { opacity: 0, delay: duration, duration: 0.85, ease: 'power2.in' });
        },
      },
    );
  }

  function refreshHud(): void {
    const dict = getFishDict(ctx.i18n.locale);
    document.title = dict.gameTitle;
    hintBar.textContent = level.currentChapter.id === 'prologue' ? dict.hud.prologueHint : dict.hud.ch1Hint;
    const showHud = state === 'playing' && !hideHint && !ctx.params?.shot;
    hintBar.style.display = showHud ? 'block' : 'none';
    crosshair.style.display = showHud ? 'block' : 'none';
  }

  function switchChapter(target: ChapterId, immediate = false): void {
    if (transitioning) return;
    gsap.killTweensOf(toastEl);
    toastEl.style.opacity = '0';
    if (immediate) {
      level.loadChapter(target);
      machine.send({ type: 'ENTER_CHAPTER', chapter: target });
      player.reset(level.currentChapter.playerStart);
      refreshHud();
      const chap = level.currentChapter;
      showChapterCard(
        ctx.i18n.locale === 'zh-CN' ? chap.titleZh : chap.titleEn,
        ctx.i18n.locale === 'zh-CN' ? chap.subtitleZh : chap.subtitleEn,
      );
      return;
    }

    transitioning = true;
    gsap.killTweensOf(whiteVeil);
    gsap.to(whiteVeil, {
      opacity: 1,
      duration: 1.6,
      ease: 'power2.inOut',
      onComplete: () => {
        level.loadChapter(target);
        machine.send({ type: 'ENTER_CHAPTER', chapter: target });
        player.reset(level.currentChapter.playerStart);
        refreshHud();
        const chap = level.currentChapter;
        showChapterCard(
          ctx.i18n.locale === 'zh-CN' ? chap.titleZh : chap.titleEn,
          ctx.i18n.locale === 'zh-CN' ? chap.subtitleZh : chap.subtitleEn,
        );
        gsap.to(whiteVeil, {
          opacity: 0,
          duration: 1.6,
          delay: 0.35,
          ease: 'power2.out',
          onComplete: () => {
            transitioning = false;
          },
        });
      },
    });
  }

  // Subscribe to Mitt gameplay events
  bus.on('puzzle:progress', ({ step, detail }) => {
    const dict = getFishDict(ctx.i18n.locale);
    const msg = detail || dict.toast[step as keyof typeof dict.toast];
    if (msg) showToast(msg, step === 'ch1Complete' ? 7.5 : 4.8);
  });

  bus.on('chapter:completed', ({ chapter, next }) => {
    if (chapter === 'prologue' && next) {
      // Wait 2.2s so player watches the 32 white light-fish stream toward the Golden Peak before white fade!
      gsap.delayedCall(2.2, () => switchChapter(next, false));
    }
  });

  bus.on('chapter:request', ({ chapter, immediate }) => {
    switchChapter(chapter, !!immediate);
  });

  const _camDir = new THREE.Vector3();
  function castEchoNow(): void {
    if (echoCooldown > 0 || transitioning) return;
    echoCooldown = 0.5;
    ctx.camera.getWorldDirection(_camDir);
    level.castEcho(player.pos.clone(), _camDir.clone());
    echoRing.position.set(player.pos.x, player.pos.y + 0.32, player.pos.z);
    echoRing.scale.set(1, 1, 1);
    echoRing.visible = true;
    echoRingAge = 0;
  }

  const menus = createMenus(
    ctx,
    {
      deploy() {
        ctx.audio?.resume?.();
        input.requestLock();
        startPlaying();
      },
      resume() {
        if (state !== 'paused') return;
        setState('playing');
        input.requestLock();
      },
      restart() {
        input.requestLock();
        switchChapter(level.currentChapter.id, true);
        setState('playing');
      },
      retry() {
        input.requestLock();
        switchChapter(level.currentChapter.id, true);
        setState('playing');
      },
      redeploy() {
        input.requestLock();
        switchChapter('prologue', true);
        setState('playing');
      },
    },
    FISH_MENU_CONTENT,
  );
  menus.applySettings();

  ctx.events.on('i18n:change', refreshHud);

  window.addEventListener('pointerdown', () => {
    if (state === 'playing') ctx.audio?.resume?.();
  });

  window.addEventListener('keydown', (ev) => {
    if (state !== 'playing') return;
    if (ev.code === 'KeyE') castEchoNow();
    if (ev.code === 'KeyQ') pulseKeyDown = true;
    if (ev.code === 'Digit1') switchChapter('prologue', true);
    if (ev.code === 'Digit2') switchChapter('ch1_departure', true);
    if (ev.code === 'KeyF') {
      hideHint = !hideHint;
      refreshHud();
    }
    if (ev.code === 'Escape') {
      if (menus.panelOpen) menus.closePanel();
      else setState('paused');
    }
  });

  window.addEventListener('keyup', (ev) => {
    if (ev.code === 'KeyQ') pulseKeyDown = false;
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
      level.setPulse(false);
    } else {
      menus.show('title');
      player.enabled = false;
      input.setGameplay?.(false);
      level.setPulse(false);
    }
    hud.show(false);
    refreshHud();
  }

  function startPlaying(): void {
    const chap = level.currentChapter;
    machine.send({ type: 'START_GAME', chapter: chap.id });
    player.reset(chap.playerStart);
    player.invulnerable = true;
    setState('playing');
    showChapterCard(
      ctx.i18n.locale === 'zh-CN' ? chap.titleZh : chap.titleEn,
      ctx.i18n.locale === 'zh-CN' ? chap.subtitleZh : chap.subtitleEn,
    );
  }

  // Expose live state & verification hooks for Playwright automated regression
  (window as unknown as { __fishState?: () => any; __fishApi?: any }).__fishState = () => {
    const snap = machine.getSnapshot();
    return {
      state,
      machineValue: snap.value,
      chapter: level.currentChapter.id,
      echoCount: snap.context.echoCount,
      stonesRaised: snap.context.stonesRaised,
      pulseActive: level.breath.active,
      pulseSeenInVillage: snap.context.pulseSeenInVillage,
      ch1ArchLit: snap.context.ch1ArchLit,
      ecsEntities: level.ecs.entities.length,
      pos: [player.pos.x, player.pos.y, player.pos.z],
      errors: window.__errors.length,
    };
  };
  (window as unknown as { __fishApi?: any }).__fishApi = {
    startPlaying,
    switchChapter: (id: ChapterId) => switchChapter(id, true),
    castEcho: () => castEchoNow(),
    setPulse: (on: boolean) => {
      pulseKeyDown = on;
      level.setPulse(on);
    },
    teleport: (x: number, z: number, yaw = 0) => {
      const y = level.currentChapter.terrainHeight(x, z);
      player.reset({ pos: new THREE.Vector3(x, y, z), yaw });
    },
  };

  setState('title');

  return {
    get state() {
      return state;
    },
    menus,
    start(opts?: { skipIntro?: boolean }) {
      if (opts?.skipIntro) startPlaying();
      else setState('title');
    },
    pause() {
      if (state === 'playing') setState('paused');
    },
    resume() {
      if (state === 'paused') setState('playing');
    },
    update(dt: number): boolean {
      if (echoCooldown > 0) echoCooldown = Math.max(0, echoCooldown - dt);

      if (echoRingAge >= 0) {
        echoRingAge += dt;
        if (echoRingAge >= 1.55) {
          echoRingAge = -1;
          echoRing.visible = false;
        } else {
          const s = 0.8 + echoRingAge * 17;
          echoRing.scale.set(s, 1, s);
          echoRing.position.y = player.pos.y + 0.3 + echoRingAge * 0.35;
        }
      }

      if (state === 'title') {
        titleTime += dt;
        const c = level.currentChapter.cinematicCam;
        const cx = c.pos.x + Math.sin(titleTime * 0.16) * 2.8;
        const cz = c.pos.z + Math.cos(titleTime * 0.12) * 0.9;
        ctx.camera.position.set(cx, c.pos.y, cz);
        ctx.camera.lookAt(c.look);
        return false;
      }

      if (state === 'playing') {
        if (input.pressed('fire')) castEchoNow();
        if (input.pressed('pause')) setState('paused');

        const pulseHeld = pulseKeyDown || input.down('ads') || input.down('alt');
        level.setPulse(pulseHeld);
        crosshair.classList.toggle('pulse', pulseHeld);
        pulseVignette.style.opacity = String(level.breath.intensity * 0.92);
        return true;
      }

      return false;
    },
  };
}
