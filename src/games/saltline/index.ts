/**
 * Saltline game manifest wiring domain modules, showcases, and boot flavor into the reusable engine.
 * Saltline 游戏清单元：将领域模块、独立展台和启动流程注入可复用引擎。
 */

import type { GameDefinition } from '../../engine/core/types.js';
import { createSaltlineAudio } from './audio/index.js';
import { createBackdrop, showcase as showcaseBackdrop } from './backdrop/index.js';
import { createEnemies, showcase as showcaseEnemies } from './enemies/index.js';
import { createGame } from './game/index.js';
import { createGround, showcase as showcaseGround } from './ground/index.js';
import { createLevel, showcase as showcaseLevel } from './level/index.js';
import { createProps, showcase as showcaseProps } from './props/index.js';
import { createWeapon, showcase as showcaseWeapon } from './weapon/index.js';

export const saltlineGame: GameDefinition = {
  id: 'saltline',
  name: 'Saltline',
  defaultSurface: 'concrete',
  wetnessControl: { outdoor: 1, indoor: 0.3 },
  bootSteps: {
    level: 'Stacking containers',
    backdrop: 'Raising the cranes',
    ground: 'Flooding the apron',
    fx: 'Loading tracers and smoke',
    weapon: 'Checking the rifle',
    enemies: 'Waking the Harbormaster',
    ready: 'Ready',
  },
  showcases: {
    level: { create: createLevel, showcase: showcaseLevel },
    backdrop: { create: createBackdrop, showcase: showcaseBackdrop },
    ground: { create: createGround, showcase: showcaseGround },
    weapon: { create: createWeapon, showcase: showcaseWeapon },
    enemies: { create: createEnemies, showcase: showcaseEnemies },
    props: { create: createProps, showcase: showcaseProps },
  },
  modules: {
    createLevel,
    createBackdrop,
    createGround,
    createProps,
    createWeapon,
    createEnemies,
    createAudio: createSaltlineAudio,
    createGame,
  },
};
