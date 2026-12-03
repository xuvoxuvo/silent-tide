/**
 * Breakwater-09 Wave 1 game state machine:
 *  - Cinematic title camera orbit sweeping dam deck, lighthouse beam & turbine hall facade
 *  - Playable 3-Act vertical progression: Valve-01 -> Turbine Hall Blackbox + 2-choice Protocol Modal -> 45s Pier Extraction
 *  - Seamless bilingual (`zh-CN` / `en`) live runtime switching
 *
 * 断潮 09 Wave 1 主状态机：电影感标题运镜、三幕可漫游闭环（外闸阀门 → 涡轮大厅黑匣子与双协议抉择 → 45 秒北侧登艇撤离）。
 */

import type { GameContext, GameModule, GameState } from '../../../engine/core/types.js';
import { createMenus } from '../../../engine/ui/menus.js';
import { getBwDict } from '../config/i18n.js';
import { BW_MENU_CONTENT } from '../config/menus-content.js';
import type { DamLevelModule } from '../level/dam-level.js';

export function createDamGame(ctx: GameContext): GameModule {
  const player = ctx.player;
  const hud = ctx.hud;
  const input = ctx.input;
  const level = ctx.level as DamLevelModule;
  const weapon = ctx.weapon;

  let state: GameState = 'title';
  let act: 1 | 2 | 3 = 1;
  let choice: 'none' | 'seal' | 'flood' = 'none';
  let elapsed = 0;
  let extractTimer = 45;
  let retries = 0;
  let insidePlayed = false;
  let choiceOpen = false;
  let titleAngle = 0;

  // Compact Wave 1 dual-protocol choice overlay
  const uiRoot = document.getElementById('ui') || document.body;
  const choiceModal = document.createElement('div');
  choiceModal.id = 'bw-choice-modal';
  choiceModal.style.cssText =
    'display:none;position:absolute;inset:0;background:rgba(5,8,12,.82);pointer-events:auto;align-items:center;justify-content:center;z-index:30;font-family:"IBM Plex Mono","PingFang SC","Microsoft YaHei",monospace;';
  uiRoot.appendChild(choiceModal);

  const styleHideRelays = document.createElement('style');
  styleHideRelays.textContent = '.h-relays { display: none !important; }';
  uiRoot.appendChild(styleHideRelays);

  function renderChoiceModal(): void {
    const g = getBwDict(ctx.i18n.locale).game;
    choiceModal.innerHTML = `
      <div style="background:#10161e;border:1px solid #ffb347;border-radius:10px;padding:24px;max-width:660px;width:90%;color:#e8e4da;box-shadow:0 18px 48px rgba(0,0,0,.68);">
        <h2 style="margin:0 0 8px;font-size:20px;color:#fff;">${g.choiceTitle}</h2>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.5;color:#a5b4c4;">${g.choiceSub}</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <button type="button" data-pick="seal" style="text-align:left;background:#0f202c;border:1px solid #22d3ee;border-radius:8px;padding:14px;color:#e0f7ff;cursor:pointer;font-family:inherit;">
            <div style="font-size:15px;font-weight:700;margin-bottom:6px;color:#38bdf8;">${g.choiceSealTitle}</div>
            <div style="font-size:12px;line-height:1.45;color:#a7d5e8;">${g.choiceSealDesc}</div>
          </button>
          <button type="button" data-pick="flood" style="text-align:left;background:#261116;border:1px solid #ff453a;border-radius:8px;padding:14px;color:#ffe6e6;cursor:pointer;font-family:inherit;">
            <div style="font-size:15px;font-weight:700;margin-bottom:6px;color:#ff6961;">${g.choiceFloodTitle}</div>
            <div style="font-size:12px;line-height:1.45;color:#e8b3b3;">${g.choiceFloodDesc}</div>
          </button>
        </div>
      </div>
    `;
    for (const btn of choiceModal.querySelectorAll('button')) {
      btn.addEventListener('click', () => {
        pickProtocol((btn as HTMLButtonElement).dataset.pick as 'seal' | 'flood');
      });
    }
  }

  function pickProtocol(picked: 'seal' | 'flood'): void {
    const g = getBwDict(ctx.i18n.locale).game;
    choice = picked;
    choiceOpen = false;
    choiceModal.style.display = 'none';
    act = 3;
    extractTimer = 45;
    level.setAlarmMode(picked);
    ctx.audio?.play?.('alarm_klaxon', { gain: 0.75 });
    hud.warn?.(picked === 'seal' ? 'SEAL PROTOCOL' : 'SPILLWAY BREACH', 3.4);
    hud.radio?.(picked === 'seal' ? g.radioSealAlarm : g.radioFloodAlarm, 5.0);
    hud.setObjective(picked === 'seal' ? g.objAct3Seal : g.objAct3Flood);
    input.setGameplay?.(true);
    input.requestLock();
  }

  const menus = createMenus(
    ctx,
    {
      deploy() {
        ctx.audio?.resume?.();
        input.requestLock();
        startRun();
      },
      resume() {
        if (state !== 'paused') return;
        setState('playing');
        input.requestLock();
      },
      restart() {
        retries++;
        input.requestLock();
        startRun();
      },
      retry() {
        retries++;
        input.requestLock();
        startRun();
      },
      redeploy() {
        input.requestLock();
        startRun();
      },
    },
    BW_MENU_CONTENT,
  );
  menus.applySettings();

  ctx.events.on('i18n:change', () => {
    const dict = getBwDict(ctx.i18n.locale);
    document.title = dict.gameTitle;
    if (choiceOpen) renderChoiceModal();
    if (state === 'playing') {
      const obj =
        act === 1
          ? dict.game.objAct1
          : act === 2
            ? dict.game.objAct2
            : choice === 'flood'
              ? dict.game.objAct3Flood
              : dict.game.objAct3Seal;
      hud.setObjective(obj);
    }
  });

  function setState(next: GameState): void {
    state = next;
    const playing = next === 'playing';
    input.setGameplay?.(playing);
    ctx.audio?.setPaused?.(next === 'paused' || next === 'title');
    if (playing) {
      menus.show('none');
      hud.show(true);
      weapon.setVisible?.(true);
    } else {
      hud.show(false);
      weapon.setVisible?.(false);
      menus.show(next === 'complete' ? 'complete' : next);
      input.exitLock();
    }
  }

  function startRun(): void {
    const dict = getBwDict(ctx.i18n.locale);
    act = 1;
    choice = 'none';
    elapsed = 0;
    extractTimer = 45;
    insidePlayed = false;
    choiceOpen = false;
    choiceModal.style.display = 'none';
    level.setAlarmMode('normal');
    player.reset(level.playerStart);
    ctx.combat.reset();
    hud.setMarkers?.(level.objectives);
    hud.setObjective(dict.game.objAct1);
    hud.radio?.(dict.game.radioIntro, 5.0);
    setState('playing');
  }

  function isInsideHall(): boolean {
    const b = level.interiorBoxes[0];
    if (!b) return false;
    const p = player.pos;
    return p.x >= b.min.x && p.x <= b.max.x && p.z >= b.min.z && p.z <= b.max.z && p.y <= b.max.y;
  }

  function update(dt: number): boolean {
    const dict = getBwDict(ctx.i18n.locale);

    if (state === 'title') {
      titleAngle += dt * 0.14;
      const r = 24;
      ctx.camera.position.set(Math.sin(titleAngle) * r * 0.65, 5.2 + Math.sin(titleAngle * 1.4) * 1.2, 16 + Math.cos(titleAngle) * 10);
      ctx.camera.lookAt(3, 4.5, -6);
      ctx.audio?.setInterior?.(0);
      return false;
    }

    if (input.pressed('pause') && (state === 'playing' || state === 'paused')) {
      setState(state === 'playing' ? 'paused' : 'playing');
      return false;
    }

    if (choiceOpen) {
      if (input.pressed('weapon1')) pickProtocol('seal');
      else if (input.pressed('weapon2')) pickProtocol('flood');
      return false;
    }

    if (state !== 'playing') return false;

    elapsed += dt;
    const inside = isInsideHall();
    ctx.audio?.setInterior?.(inside ? 1 : 0);

    if (inside && !insidePlayed) {
      insidePlayed = true;
      hud.radio?.(dict.game.radioEnteredHall, 4.5);
    }

    if (act === 3) {
      extractTimer = Math.max(0, extractTimer - dt);
      if (extractTimer <= 0) {
        menus.setDead({ time: elapsed, relays: act - 1, total: 3 });
        setState('dead');
        return false;
      }
    }

    // Proximity prompts across the 3 Acts
    const dValve = player.pos.distanceTo(level.valvePos);
    const dConsole = player.pos.distanceTo(level.consolePos);
    const dBoat = player.pos.distanceTo(level.boatPos);

    if (act === 1 && dValve < 3.6) {
      hud.setPrompt?.(dict.game.promptValve, 0);
      if (input.pressed('interact')) {
        act = 2;
        ctx.audio?.play?.('objective', { gain: 0.85 });
        hud.radio?.(dict.game.radioValveDone, 4.2);
        hud.setObjective(dict.game.objAct2);
      }
    } else if (act === 2 && dConsole < 3.4) {
      hud.setPrompt?.(dict.game.promptConsole, 0);
      if (input.pressed('interact')) {
        choiceOpen = true;
        hud.radio?.(dict.game.radioBlackbox, 5.5);
        renderChoiceModal();
        choiceModal.style.display = 'flex';
        input.setGameplay?.(false);
        input.exitLock();
      }
    } else if (act === 3 && dBoat < 4.5) {
      hud.setPrompt?.(dict.game.promptExtract, 0);
      if (input.pressed('interact')) {
        ctx.audio?.play?.('complete', { gain: 0.9 });
        hud.radio?.(dict.game.radioExtracted, 4.0);
        menus.setDebrief({
          time: elapsed,
          accuracy: null,
          kills: ctx.combat.stats.kills,
          retries,
          rating: choice === 'flood' ? dict.game.ratingFlood : dict.game.ratingSeal,
        });
        setState('complete');
        return false;
      }
    } else {
      hud.setPrompt?.(null, 0);
    }

    return true;
  }

  (window as any).__bwState = () => ({
    state,
    act,
    choice,
    elapsed,
    extractTimer,
    insideHall: isInsideHall(),
    locale: ctx.i18n.locale,
    langSetting: ctx.i18n.setting,
  });

  setState('title');

  return {
    get state() {
      return state;
    },
    start: startRun,
    update,
  };
}
