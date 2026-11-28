/**
 * Vein Breaker S1 main game loop with full zh-CN / en live i18n support:
 *  - Hybrid Pressure: Surface Seismic Threat escalation + Cavern interior O2 countdown
 *  - 3-Choice Relic Upgrades (`弹射晶刺` / `同频传导` / `动能磁环` / `赤热超载`)
 *  - Drill Beacon [E] finale + Boss encounter + Victory / Extraction debrief
 *
 * Vein Breaker S1 主状态机与混合压力/遗物构筑/信标决战闭环（全双语实时切换）。
 */

import * as THREE from 'three';
import type { GameContext, GameModule, GameState } from '../../../engine/core/types.js';
import { createMenus } from '../../../engine/ui/menus.js';
import { getVbDict } from '../config/i18n.js';
import { VB_MENU_CONTENT } from '../config/menus-content.js';
import type { QuarryCavernLevel } from '../level/quarry-cavern.js';
import { createMineHudOverlay, type RelicOptionView } from '../ui/mine-hud.js';
import type { MiningArsenalModule } from '../weapon/mining-arsenal.js';

export function createVeinGame(ctx: GameContext): GameModule {
  const player = ctx.player;
  const hud = ctx.hud;
  const input = ctx.input;
  const level = ctx.level as QuarryCavernLevel;
  const weapon = ctx.weapon as MiningArsenalModule;
  const vein = level.veinField;
  const mineHud = createMineHudOverlay(ctx);

  let state: GameState = 'title';
  let elapsed = 0;
  let retries = 0;
  let o2 = 100;
  let o2HurtAccum = 0;
  let podCost = 15;
  let waveTimer = 4.0;
  let beaconActive = false;
  let beaconTimer = 25;
  let bossSpawned = false;
  let bossAlive = false;
  let oreCooledTotal = 0;

  const relicStacks: Record<string, number> = {
    shard_burst: 0,
    resonant_chain: 0,
    kinetic_orbit: 0,
    thermal_overdrive: 0,
  };

  const getStacks = (id: string) => relicStacks[id] || 0;
  vein.setRelicProvider(getStacks);
  weapon.setRelicProvider(getStacks);

  ctx.events.on('vb:ore', () => {
    ctx.audio.play('ore_chime', { gain: 0.7 });
    if (getStacks('kinetic_orbit') > 0) {
      weapon.cool(0.14);
      oreCooledTotal++;
    }
  });

  ctx.events.on('enemy:killed', (ev: { elite?: boolean } | null) => {
    if (ev?.elite) bossAlive = false;
  });

  ctx.events.on('i18n:change', () => {
    const dict = getVbDict(ctx.i18n.locale);
    document.title = dict.gameTitle;
    if (state === 'playing') {
      hud.setObjective(dict.game.objective);
    }
  });

  const menus = createMenus(
    ctx,
    {
      deploy() {
        ctx.audio?.resume?.();
        input.requestLock();
        startRun({});
      },
      resume() {
        if (state !== 'paused') return;
        setState('playing');
        input.requestLock();
      },
      restart() {
        retries++;
        input.requestLock();
        startRun({ skipIntro: true });
      },
      retry() {
        retries++;
        input.requestLock();
        startRun({ skipIntro: true });
      },
      redeploy() {
        input.requestLock();
        startRun({ skipIntro: true });
      },
    },
    VB_MENU_CONTENT,
  );
  menus.applySettings();

  function setState(next: GameState): void {
    state = next;
    const playing = next === 'playing';
    input.setGameplay?.(playing);
    ctx.audio?.setPaused?.(next === 'paused' || next === 'title');
    if (playing) {
      menus.show('none');
      hud.show(true);
    } else if (next === 'paused' || next === 'dead' || next === 'complete' || next === 'title') {
      hud.show(false);
      menus.show(next === 'complete' ? 'complete' : next);
      input.exitLock();
    }
  }

  function startRun(_opts: { skipIntro?: boolean; quick?: boolean } = {}): void {
    const dict = getVbDict(ctx.i18n.locale);
    elapsed = 0;
    o2 = 100;
    o2HurtAccum = 0;
    podCost = 15;
    waveTimer = 3.5;
    beaconActive = false;
    beaconTimer = 25;
    bossSpawned = false;
    bossAlive = false;
    for (const k of Object.keys(relicStacks)) relicStacks[k] = 0;

    mineHud.hideUpgradeChoices();
    vein.reset();
    weapon.reset();
    ctx.combat.reset();
    ctx.enemies.clear();
    player.reset(level.playerStart);

    for (const sp of level.enemySpawns) {
      ctx.enemies.spawn(sp.type, sp.pos, sp);
    }
    hud.setMarkers?.(level.objectives);
    hud.setObjective(dict.game.objective);
    setState('playing');
  }

  function openSupplyPod(): void {
    const dict = getVbDict(ctx.i18n.locale);
    if (vein.stats.oreCollected < podCost || mineHud.isUpgradeOpen()) return;
    vein.stats.oreCollected -= podCost;
    podCost += 10;
    input.setGameplay?.(false);
    input.exitLock();
    const picks: RelicOptionView[] = dict.relics.slice(0, 3).map((r) => ({
      id: r.id,
      name: r.name,
      desc: r.desc,
      stacks: getStacks(r.id),
    }));
    mineHud.showUpgradeChoices(picks, (pickedId) => {
      relicStacks[pickedId] = getStacks(pickedId) + 1;
      input.setGameplay?.(true);
      input.requestLock();
      const picked = dict.relics.find((r) => r.id === pickedId)?.name || pickedId;
      hud.message(dict.game.relicInstalledMsg(picked), 2.4);
    });
  }

  function activateBeacon(): void {
    const dict = getVbDict(ctx.i18n.locale);
    if (beaconActive) return;
    beaconActive = true;
    beaconTimer = 25;
    bossSpawned = true;
    bossAlive = true;
    ctx.enemies.spawn('drill_hound', new THREE.Vector3(2, 0, 0), { elite: true });
    ctx.enemies.spawn('saw_gull', new THREE.Vector3(0, 3.6, -4), {});
    hud.message(dict.game.beaconActivatedMsg, 3.5);
    ctx.audio.play('objective', { gain: 0.9 });
  }

  function isInsideCavern(): boolean {
    const box = level.interiorBoxes[0];
    if (!box) return false;
    const p = player.pos;
    return p.x >= box.min.x && p.x <= box.max.x && p.z >= box.min.z && p.z <= box.max.z && p.y <= box.max.y;
  }

  function update(dt: number): boolean {
    const dict = getVbDict(ctx.i18n.locale);

    if (input.pressed('pause') && (state === 'playing' || state === 'paused')) {
      setState(state === 'playing' ? 'paused' : 'playing');
      return false;
    }

    if (mineHud.isUpgradeOpen()) {
      const cardButtons = Array.from(document.querySelectorAll('#vb-upgrade-cards button')) as HTMLButtonElement[];
      if (input.pressed('weapon1') && cardButtons[0]) cardButtons[0].click();
      else if (input.pressed('weapon2') && cardButtons[1]) cardButtons[1].click();
      else if (input.pressed('weapon3') && cardButtons[2]) cardButtons[2].click();
      return false;
    }

    if (state !== 'playing') {
      mineHud.update({
        visible: false,
        weaponIndex: weapon.activeIndex,
        weaponName: dict.hud.weaponNames[weapon.activeIndex] || weapon.name,
        heat: weapon.heat,
        overheated: weapon.overheated,
        ore: vein.stats.oreCollected,
        podCost,
        o2,
        insideCavern: false,
        threatName: dict.hud.threatNames[0],
        threatPct: 0,
        brokenBlocks: vein.stats.brokenBlocks,
        totalBlocks: vein.stats.totalBlocks,
        beaconText: '',
        relicSummary: '',
      });
      return false;
    }

    elapsed += dt;

    if (!player.alive) {
      menus.setDead({ time: elapsed, relays: vein.stats.oreCollected, total: vein.stats.brokenBlocks });
      setState('dead');
      return false;
    }

    const threatLevel = Math.min(3, Math.floor(elapsed / 60));
    const threatPct = Math.min(1, elapsed / 240);
    ctx.audio?.setIntensity?.(threatPct);

    waveTimer -= dt;
    if (waveTimer <= 0 && ctx.enemies.aliveCount() < 5 + threatLevel * 2) {
      waveTimer = Math.max(4.5, 11 - threatLevel * 2);
      const sx = Math.random() < 0.5 ? -4 : 18;
      const sz = (Math.random() - 0.5) * 14;
      const kind = Math.random() < 0.65 ? 'drill_hound' : 'saw_gull';
      ctx.enemies.spawn(kind, new THREE.Vector3(sx, kind === 'saw_gull' ? 3.2 : 0, sz));
    }

    const inside = isInsideCavern();
    ctx.audio?.setInterior?.(inside ? 1 : 0);
    if (inside) {
      o2 = Math.max(0, o2 - 2.2 * dt);
      if (o2 <= 0) {
        o2HurtAccum += dt;
        if (o2HurtAccum >= 1) {
          o2HurtAccum -= 1;
          player.damage(8, null);
        }
      }
    } else {
      o2 = Math.min(100, o2 + 18 * dt);
      o2HurtAccum = 0;
    }

    const distPod = player.pos.distanceTo(level.supplyPodPos);
    const distBeacon = player.pos.distanceTo(level.beaconPos);
    if (distPod < 3.4) {
      hud.setPrompt?.(dict.game.podPrompt(vein.stats.oreCollected, podCost), 0);
      if (input.pressed('interact')) openSupplyPod();
    } else if (distBeacon < 4.2 && !beaconActive) {
      hud.setPrompt?.(dict.game.beaconPrompt, 0);
      if (input.pressed('interact')) activateBeacon();
    } else {
      hud.setPrompt?.(null, 0);
    }

    let beaconText = dict.game.beaconIdle;
    if (beaconActive) {
      beaconTimer = Math.max(0, beaconTimer - dt);
      beaconText = bossAlive
        ? dict.game.beaconFight(Math.ceil(beaconTimer))
        : dict.game.beaconHold(Math.ceil(beaconTimer));
      if (beaconTimer <= 0 && !bossAlive) {
        const acc = ctx.combat.stats.shots > 0 ? ctx.combat.stats.hits / ctx.combat.stats.shots : 0;
        menus.setDebrief({
          time: elapsed,
          accuracy: acc,
          kills: ctx.combat.stats.kills,
          retries,
          rating: vein.stats.brokenBlocks >= 15 ? dict.game.ratingMaster : dict.game.ratingClear,
        });
        ctx.audio.play('complete', { gain: 0.9 });
        setState('complete');
        return false;
      }
    }

    const activeRelics = dict.relics
      .filter((r) => getStacks(r.id) > 0)
      .map((r) => `${r.shortName}x${getStacks(r.id)}`)
      .join(' · ');

    mineHud.update({
      visible: true,
      weaponIndex: weapon.activeIndex,
      weaponName: dict.hud.weaponNames[weapon.activeIndex] || weapon.name,
      heat: weapon.heat,
      overheated: weapon.overheated,
      ore: vein.stats.oreCollected,
      podCost,
      o2,
      insideCavern: inside,
      threatName: dict.hud.threatNames[threatLevel],
      threatPct,
      brokenBlocks: vein.stats.brokenBlocks,
      totalBlocks: vein.stats.totalBlocks,
      beaconText,
      relicSummary: activeRelics ? dict.hud.relicList(activeRelics) : dict.hud.relicNone,
    });

    return true;
  }

  (window as any).__vbState = () => ({
    state,
    locale: ctx.i18n.locale,
    langSetting: ctx.i18n.setting,
    elapsed,
    o2,
    insideCavern: isInsideCavern(),
    weaponIndex: weapon.activeIndex,
    weaponName: weapon.name,
    heat: weapon.heat,
    oreCollected: vein.stats.oreCollected,
    brokenBlocks: vein.stats.brokenBlocks,
    remainingBlocks: vein.stats.remainingBlocks,
    shardsFired: vein.stats.shardsFired,
    stalactitesDropped: vein.stats.stalactitesDropped,
    enemiesAlive: ctx.enemies.aliveCount(),
    relics: { ...relicStacks },
    oreCooledTotal,
    bossSpawned,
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
