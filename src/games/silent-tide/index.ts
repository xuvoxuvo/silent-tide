/**
 * 《无声之潮 / The Silent Tide》 (`silent-tide`) GameDefinition manifest.
 * Mounts the Miniplex ECS + XState v5 + Mitt + GSAP + Yuka + ez-tree + three-mesh-bvh + Troika/Edith Finch
 * first-person narrative puzzle runtime onto the shared WebGL2 HDR engine.
 *
 * 《无声之潮》（项目代号 `silent-tide`）游戏定义入口：接入序章·梦与第一章·起点完整闭环。
 */

import * as THREE from 'three';
import type {
  BackdropModule,
  EnemiesModule,
  GameContext,
  GameDefinition,
  GroundModule,
  PropsModule,
  WeaponModule,
} from '../../engine/core/types.js';
import { createFeAudio } from '../fe/audio/fe-audio.js';
import { getFishDict } from './config/i18n.js';
import { createFishGame } from './game/fish-game.js';
import { createFishLevel, showcaseFishLevel } from './level/fish-world.js';

const enBoot = getFishDict('en').boot;
const zhBoot = getFishDict('zh-CN').boot;

function createFishGround(_ctx: GameContext): GroundModule {
  return { update() {}, wetnessAt: () => 0, isPuddle: () => false };
}

function createFishBackdrop(_ctx: GameContext): BackdropModule {
  return { update() {} };
}

function createFishProps(_ctx: GameContext): PropsModule {
  return { names: () => [], has: () => false, build: () => new THREE.Group() };
}

function createFishWeapon(_ctx: GameContext): WeaponModule {
  return {
    ammo: 0,
    magSize: 0,
    reserve: 0,
    state: 'idle',
    name: 'echo',
    ads: 0,
    spread: 0,
    update() {},
    reset() {},
    setVisible() {},
  };
}

function createFishEnemies(_ctx: GameContext): EnemiesModule {
  return {
    list: [],
    update() {},
    spawn: () => null,
    raycast: () => null,
    aliveCount: () => 0,
    clear() {},
    alert() {},
  };
}

export const silentTideGame: GameDefinition = {
  id: 'silent-tide',
  name: 'THE SILENT TIDE',
  localizedNames: {
    en: 'The Silent Tide',
    'zh-CN': '无声之潮',
  },
  defaultSurface: 'moss',
  wetnessControl: { outdoor: 0, indoor: 0 },
  bootSteps: enBoot,
  bootStepsByLocale: {
    en: enBoot,
    'zh-CN': zhBoot,
  },
  showcases: {
    level: { create: createFishLevel, showcase: showcaseFishLevel },
  },
  modules: {
    createLevel: createFishLevel,
    createBackdrop: createFishBackdrop,
    createGround: createFishGround,
    createProps: createFishProps,
    createWeapon: createFishWeapon,
    createEnemies: createFishEnemies,
    createAudio: createFeAudio,
    createGame: createFishGame,
  },
};
