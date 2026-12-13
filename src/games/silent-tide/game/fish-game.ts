/**
 * First-Person Narrative Game Controller for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Coordinates:
 *  - XState v5 chapter/puzzle progression (`level.machine`)
 *  - Mitt typed event bus (`level.bus`)
 *  - GSAP white-fade seamless transitions (`Prologue: The Dream` -> `Chapter 1: Departure`)
 *  - Scoped poetic minimal HUD (chapter title card, subtle toast, pulse vignette, F clean view, 1/2 quick chapter switch)
 *
 * 《无声之潮》（`silent-tide`）主状态与演出控制器（xstate + mitt + gsap 无缝白光切章）。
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

  // Scoped Nordic Twilight Indigo + Golden Bell poetic art-house styling
  const styleEl = document.createElement('style');
  styleEl.id = 'fish-ui-style';
  styleEl.textContent = `
    body[data-game="fish"] #hud { display: none !important; }

    /* ---- Boot Screen ---- */
    body[data-game="fish"] #boot {
      background: radial-gradient(circle at 50% 42%, #0e1638 0%, #060918 75%);
    }
    body[data-game="fish"] .boot-mark {
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
      font-weight: 400;
      font-size: clamp(28px, 5vw, 54px);
      letter-spacing: 0.28em;
      margin-right: -0.28em;
      color: #fbf4e2;
      text-shadow: 0 0 28px rgba(245, 204, 112, 0.35);
    }
    body[data-game="fish"] .boot-sub {
      color: rgba(188, 214, 255, 0.72);
      letter-spacing: 0.2em;
    }
    body[data-game="fish"] .boot-bar {
      height: 1px;
      background: rgba(155, 192, 255, 0.18);
    }
    body[data-game="fish"] .boot-bar i {
      background: linear-gradient(90deg, #38e8ff, #f5c451);
      box-shadow: 0 0 10px rgba(245, 196, 81, 0.65);
    }

    /* ---- Poetic Art-House Title Screen (No FPS bars / briefing card / orange rectangles) ---- */
    body[data-game="fish"] .m-bars { display: none !important; }
    body[data-game="fish"] .menu[data-screen="title"] .m-veil {
      background:
        radial-gradient(ellipse at 50% 46%, rgba(6, 9, 24, 0) 34%, rgba(4, 7, 20, 0.54) 100%),
        linear-gradient(180deg, rgba(4, 7, 20, 0.48) 0%, rgba(4, 7, 20, 0) 24%, rgba(4, 7, 20, 0) 68%, rgba(4, 7, 20, 0.68) 100%);
    }
    body[data-game="fish"] .menu[data-screen="paused"] .m-veil,
    body[data-game="fish"] .menu[data-screen="dead"] .m-veil,
    body[data-game="fish"] .menu[data-screen="complete"] .m-veil {
      background: rgba(5, 8, 22, 0.56);
      backdrop-filter: blur(6px);
    }

    @keyframes fishFadeDown {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes fishFadeUp {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }

    body[data-game="fish"] .fish-title {
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      padding: clamp(14px, 2.8vh, 36px) 24px clamp(18px, 3.8vh, 42px);
    }
    body[data-game="fish"] .fish-title-head {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      animation: fishFadeDown 1.1s ease both;
    }
    body[data-game="fish"] .fish-emblem {
      width: 44px;
      height: 22px;
      opacity: 0.9;
      filter: drop-shadow(0 0 10px rgba(245, 204, 108, 0.55));
    }
    body[data-game="fish"] .fish-overline {
      font: 400 11px/1 var(--f-mono);
      letter-spacing: 0.52em;
      padding-left: 0.52em;
      color: rgba(245, 218, 146, 0.78);
      text-transform: uppercase;
    }
    body[data-game="fish"] .fish-title-word {
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
      font-weight: 400;
      font-size: clamp(28px, 4.2vw, 56px);
      line-height: 1.15;
      letter-spacing: 0.34em;
      padding-left: 0.34em;
      color: #fbf4e2;
      text-shadow: 0 0 32px rgba(245, 204, 112, 0.32), 0 3px 22px rgba(4, 7, 22, 0.85);
    }
    body[data-game="fish"] .fish-rule {
      display: block;
      width: 112px;
      height: 1px;
      margin-top: 6px;
      background: linear-gradient(90deg, transparent, rgba(245, 214, 138, 0.72), transparent);
    }
    body[data-game="fish"] .fish-title-spacer {
      flex: 1 1 auto;
    }
    body[data-game="fish"] .fish-title-dock {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      animation: fishFadeUp 1.15s ease 0.15s both;
    }
    body[data-game="fish"] .fish-epigraph {
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
      font-size: clamp(12.5px, 1.15vw, 15px);
      line-height: 1.6;
      letter-spacing: 0.1em;
      color: rgba(232, 240, 255, 0.82);
      text-shadow: 0 2px 14px rgba(4, 7, 22, 0.92);
      max-width: 42em;
    }
    body[data-game="fish"] .fish-start-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      border-radius: 999px;
      min-height: 44px;
      padding: 0 34px;
      background: rgba(8, 13, 34, 0.36);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(248, 224, 158, 0.48);
      color: #fcf4df;
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
      font-size: 16px;
      font-weight: 500;
      letter-spacing: 0.34em;
      padding-left: calc(34px + 0.17em);
      text-transform: none;
      box-shadow: 0 0 24px rgba(56, 232, 255, 0.12), inset 0 0 18px rgba(245, 196, 81, 0.08);
      transition: background 0.28s ease, border-color 0.28s ease, box-shadow 0.28s ease, transform 0.28s ease;
    }
    body[data-game="fish"] .fish-start-btn::before,
    body[data-game="fish"] .fish-start-btn::after {
      content: '✦';
      font-size: 9px;
      letter-spacing: 0;
      color: rgba(245, 214, 138, 0.8);
      line-height: 1;
    }
    body[data-game="fish"] .fish-start-btn:hover {
      background: rgba(245, 204, 108, 0.16);
      border-color: rgba(252, 230, 170, 0.85);
      box-shadow: 0 0 30px rgba(245, 204, 108, 0.28), inset 0 0 18px rgba(245, 196, 81, 0.14);
      color: #fffaf0;
      transform: translateY(-1px);
    }
    body[data-game="fish"] .fish-start-btn:focus:not(:focus-visible) {
      outline: none;
    }
    body[data-game="fish"] .fish-start-btn:focus-visible {
      outline: none;
      border-color: rgba(252, 232, 176, 0.85);
      box-shadow: 0 0 28px rgba(245, 204, 108, 0.24), inset 0 0 18px rgba(245, 196, 81, 0.12);
    }
    body[data-game="fish"] .fish-subnav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 10px 14px;
      margin-top: 2px;
    }
    body[data-game="fish"] .fish-link {
      background: none;
      border: 0;
      padding: 4px 6px;
      cursor: pointer;
      font-family: "Songti SC", "STSong", "PingFang SC", serif;
      font-size: 13px;
      letter-spacing: 0.14em;
      color: rgba(216, 230, 255, 0.72);
      text-shadow: 0 1px 10px rgba(4, 7, 22, 0.9);
      transition: color 0.2s ease, text-shadow 0.2s ease;
    }
    body[data-game="fish"] .fish-link:hover,
    body[data-game="fish"] .fish-link:focus-visible {
      color: #fde5a8;
      text-shadow: 0 0 14px rgba(245, 204, 108, 0.55);
      outline: none;
    }
    body[data-game="fish"] .fish-dot {
      color: rgba(245, 214, 138, 0.38);
      font-size: 12px;
    }
    body[data-game="fish"] .fish-sep {
      width: 1px;
      height: 11px;
      background: rgba(216, 230, 255, 0.24);
      margin: 0 4px;
    }

    /* ---- Frosted Twilight Pause Card & Settings Drawer ---- */
    body[data-game="fish"] .m-card {
      background: rgba(7, 11, 28, 0.84);
      backdrop-filter: blur(18px);
      border: 1px solid rgba(155, 192, 255, 0.22);
      border-top: 1px solid rgba(245, 204, 112, 0.55);
      border-radius: 16px;
      box-shadow: 0 24px 64px rgba(2, 4, 16, 0.72);
    }
    body[data-game="fish"] .m-k {
      color: rgba(245, 214, 138, 0.75);
      letter-spacing: 0.26em;
    }
    body[data-game="fish"] .m-h {
      font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif !important;
      font-weight: 400 !important;
      font-size: 32px !important;
      letter-spacing: 0.22em;
      color: #fbf4e2;
      text-transform: none;
    }
    body[data-game="fish"] .m-card .btn {
      border-radius: 999px;
      background: rgba(18, 26, 56, 0.52);
      border: 1px solid rgba(155, 192, 255, 0.24);
      color: #e6efff;
      font-family: "Songti SC", "STSong", "PingFang SC", serif;
      letter-spacing: 0.16em;
      text-transform: none;
    }
    body[data-game="fish"] .m-card .btn:hover {
      background: rgba(56, 232, 255, 0.12);
      border-color: rgba(155, 224, 255, 0.55);
    }
    body[data-game="fish"] .m-card .btn.primary {
      background: rgba(245, 204, 108, 0.18);
      border-color: rgba(248, 224, 158, 0.62);
      color: #fff6dc;
      font-weight: 500;
    }
    body[data-game="fish"] .m-card .btn.primary:hover {
      background: rgba(245, 204, 108, 0.3);
      border-color: #fde5a8;
    }
    body[data-game="fish"] .panel {
      background: rgba(7, 11, 28, 0.9);
      backdrop-filter: blur(20px);
      border-left: 1px solid rgba(155, 192, 255, 0.22);
    }
    body[data-game="fish"] .panel-h {
      border-bottom-color: rgba(155, 192, 255, 0.18);
    }
    body[data-game="fish"] .tab {
      font-family: "Songti SC", "STSong", "PingFang SC", serif;
      letter-spacing: 0.14em;
      text-transform: none;
      color: rgba(188, 210, 245, 0.62);
    }
    body[data-game="fish"] .tab[aria-selected="true"] {
      color: #fbf4e2;
      border-bottom-color: #f5c451;
    }
    body[data-game="fish"] .panel .btn.small {
      border-radius: 999px;
      border-color: rgba(155, 192, 255, 0.32);
      background: rgba(18, 26, 56, 0.55);
      color: #e6efff;
    }
    body[data-game="fish"] .row {
      border-bottom-color: rgba(155, 192, 255, 0.14);
    }
    body[data-game="fish"] .row label,
    body[data-game="fish"] .panel-b h3 {
      color: rgba(226, 238, 255, 0.88);
      border-bottom-color: rgba(155, 192, 255, 0.16);
    }
    body[data-game="fish"] .seg button {
      border-color: rgba(155, 192, 255, 0.28);
      color: rgba(206, 224, 255, 0.72);
    }
    body[data-game="fish"] .seg button[aria-pressed="true"] {
      background: rgba(245, 204, 108, 0.22);
      border-color: rgba(248, 224, 158, 0.72);
      color: #fff6dc;
    }
    body[data-game="fish"] .slider input::-webkit-slider-runnable-track {
      background: rgba(155, 192, 255, 0.28);
    }
    body[data-game="fish"] .slider input::-moz-range-track {
      background: rgba(155, 192, 255, 0.28);
    }
    body[data-game="fish"] .slider input::-webkit-slider-thumb {
      width: 14px;
      height: 14px;
      margin-top: -6px;
      border-radius: 50%;
      background: #f5c451;
      box-shadow: 0 0 10px rgba(245, 196, 81, 0.75);
    }
    body[data-game="fish"] .slider input::-moz-range-thumb {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #f5c451;
      box-shadow: 0 0 10px rgba(245, 196, 81, 0.75);
    }
    body[data-game="fish"] .toggle i {
      border-radius: 999px;
      border-color: rgba(155, 192, 255, 0.38);
    }
    body[data-game="fish"] .toggle i::after {
      border-radius: 50%;
      width: 14px;
      height: 14px;
      top: 3px;
    }
    body[data-game="fish"] .toggle[aria-pressed="true"] i {
      border-color: #f5c451;
    }
    body[data-game="fish"] .toggle[aria-pressed="true"] i::after {
      background: #f5c451;
    }
    body[data-game="fish"] .menu button:focus-visible,
    body[data-game="fish"] .menu input:focus-visible {
      outline-color: rgba(248, 224, 158, 0.78);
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
      'chapter-prologue'() {
        ctx.audio?.resume?.();
        input.requestLock();
        switchChapter('prologue', true);
        setState('playing');
      },
      'chapter-ch1'() {
        ctx.audio?.resume?.();
        input.requestLock();
        switchChapter('ch1_departure', true);
        setState('playing');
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
        const cx = c.pos.x + Math.sin(titleTime * 0.11) * 1.8;
        const cy = c.pos.y + Math.sin(titleTime * 0.22) * 0.14;
        const cz = c.pos.z + Math.cos(titleTime * 0.09) * 0.6;
        ctx.camera.position.set(cx, cy, cz);
        ctx.camera.lookAt(c.look.x, c.look.y + 1.85, c.look.z);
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
