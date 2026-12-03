/**
 * LUMENWOOD · 萤林 (`Fe`-inspired Nordic Bioluminescent Origami Forest) GameDefinition manifest.
 * Mounts custom stylized shaders, walkable origami valley & minimal showcase modules onto the WebGL2 HDR engine.
 * 注意：createGround 返回非 stub 实例，避免 app.ts 生成 Saltline 默认沥青地面切割山谷。
 *
 * 《Fe》灵感北欧荧光折纸森林游戏清单定义。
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
import { createFeAudio } from './audio/fe-audio.js';
import { getFeDict } from './config/i18n.js';
import { createFeGame } from './game/fe-game.js';
import { createFeLevel, showcaseFeLevel } from './level/fe-world.js';

const enBoot = getFeDict('en').boot;
const zhBoot = getFeDict('zh-CN').boot;

function createFeGround(_ctx: GameContext): GroundModule {
  // Non-stub GroundModule prevents app.ts from spawning a 400x400 Saltline asphalt slab
  return {
    update() {},
    wetnessAt: () => 0,
    isPuddle: () => false,
  };
}

function createFeBackdrop(_ctx: GameContext): BackdropModule {
  return { update() {} };
}

function createFeProps(_ctx: GameContext): PropsModule {
  return {
    names: () => [],
    has: () => false,
    build: () => new THREE.Group(),
  };
}

function createFeWeapon(_ctx: GameContext): WeaponModule {
  return {
    ammo: 0,
    magSize: 0,
    reserve: 0,
    state: 'idle',
    name: 'voice',
    ads: 0,
    spread: 0,
    update() {},
    reset() {},
    setVisible() {},
  };
}

function createFeEnemies(_ctx: GameContext): EnemiesModule {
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

export const feForestGame: GameDefinition = {
  id: 'lumenwood',
  name: 'LUMENWOOD',
  localizedNames: {
    en: 'LUMENWOOD · Fe-Style Forest',
    'zh-CN': 'LUMENWOOD · 萤林',
  },
  defaultSurface: 'moss',
  wetnessControl: { outdoor: 0, indoor: 0 },
  bootSteps: enBoot,
  bootStepsByLocale: {
    en: enBoot,
    'zh-CN': zhBoot,
  },
  showcases: {
    level: { create: createFeLevel, showcase: showcaseFeLevel },
  },
  modules: {
    createLevel: createFeLevel,
    createBackdrop: createFeBackdrop,
    createGround: createFeGround,
    createProps: createFeProps,
    createWeapon: createFeWeapon,
    createEnemies: createFeEnemies,
    createAudio: createFeAudio,
    createGame: createFeGame,
  },
};
