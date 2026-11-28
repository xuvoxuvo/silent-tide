/**
 * Vein Breaker GameDefinition manifest mounting Direction C world, 3 mining weapons,
 * crystal-corrupted machines, and DSP audio runtime onto the generic engine.
 * Vein Breaker 游戏定义清单（阶段二 S1 垂直切片）。
 */

import type { GameDefinition } from '../../engine/core/types.js';
import { createMineAudio } from './audio/mine-audio.js';
import { createMineBackdrop, showcaseMineBackdrop } from './backdrop/mine-backdrop.js';
import { createCrystalMachines, showcaseCrystalMachines } from './enemies/crystal-machines.js';
import { createVeinGame } from './game/vein-game.js';
import { createMineGround, showcaseMineGround } from './ground/mine-ground.js';
import { createQuarryCavern, showcaseQuarryCavern } from './level/quarry-cavern.js';
import { createMineProps, showcaseMineProps } from './props/mine-props.js';
import { createMiningArsenal, showcaseMiningArsenal } from './weapon/mining-arsenal.js';

export const veinBreakerGame: GameDefinition = {
  id: 'vein-breaker',
  name: 'Vein Breaker',
  defaultSurface: 'concrete',
  wetnessControl: { outdoor: 1, indoor: 0.32 },
  bootSteps: {
    level: 'Carving quarry & crystal cavern',
    backdrop: 'Raising quarry cranes',
    ground: 'Flooding basalt apron',
    fx: 'Arming crystal debris pools',
    weapon: 'Calibrating jackhammer, cannon & cutter',
    enemies: 'Waking crystal-corrupted machines',
    ready: 'Ready to breach',
  },
  showcases: {
    level: { create: createQuarryCavern, showcase: showcaseQuarryCavern },
    backdrop: { create: createMineBackdrop, showcase: showcaseMineBackdrop },
    ground: { create: createMineGround, showcase: showcaseMineGround },
    weapon: { create: createMiningArsenal, showcase: showcaseMiningArsenal },
    enemies: { create: createCrystalMachines, showcase: showcaseCrystalMachines },
    props: { create: createMineProps, showcase: showcaseMineProps },
  },
  modules: {
    createLevel: createQuarryCavern,
    createBackdrop: createMineBackdrop,
    createGround: createMineGround,
    createProps: createMineProps,
    createWeapon: createMiningArsenal,
    createEnemies: createCrystalMachines,
    createAudio: createMineAudio,
    createGame: createVeinGame,
  },
};
